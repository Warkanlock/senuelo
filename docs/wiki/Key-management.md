# Manage the master key

[Overview](Home.md) · [Storage](Storage.md)

## Choose the lifetime

Use `MasterKey::generate()?` for temporary data. Creating a new key on each process start would leave earlier records unreadable after a restart.

For persistent fields, provision 32 uniformly random bytes from an operating system cryptographic random source. Keep them in an external key manager with restricted application access. Retain a separate key backup for every database backup that must remain readable. Version 1 accepts no human passwords.

Pass the bytes for the selected epoch into the application. A public epoch identifies which key the application should load. It contains no key material.

```rust
use senuelo::MasterKey;

pub fn import_epoch_key(provisioned: [u8; 32]) -> MasterKey {
    MasterKey::new(provisioned)
}
```

`MasterKey` clears its own stored bytes when dropped. The application remains responsible for its original input, any additional copies and buffers returned by reads. Keep those lifetimes short.

## Rotate one field

Provision an independent key for epoch 2. Keep epoch 1 available during the transition. The function below uses the [SQLite schema](Storage.md#sqlite) and takes fresh synthetic candidates supplied by the application. It processes customer 42 only if that row is still at epoch 1.

```rust
use senuelo::{Error, MasterKey, CODE_LEN};
use senuelo_sqlite::{insert, remove, resolve, rusqlite::Connection};

pub fn rotate_email(
    db: &mut Connection,
    old: &MasterKey,
    next: &MasterKey,
    decoys: [&[u8]; 3],
) -> Result<(), Error> {
    let context = b"tenant/7/customer/42/billing-email";
    let tx = db.transaction().map_err(|_| Error)?;
    let code: [u8; CODE_LEN] = tx.query_row(
        "SELECT email_ref FROM customers WHERE id = 42 AND epoch = 1",
        [],
        |row| row.get(0),
    ).map_err(|_| Error)?;

    let value = resolve(&tx, old, context, &code)?;
    let replacement = next.seal(context, &value, decoys)?;
    insert(&tx, &replacement)?;
    let changed = tx.execute(
        "UPDATE customers SET email_ref = ?1, epoch = 2
         WHERE id = 42 AND email_ref = ?2 AND epoch = 1",
        [replacement.code.as_slice(), code.as_slice()],
    ).map_err(|_| Error)?;
    if changed != 1 {
        return Err(Error);
    }
    remove(&tx, &old.lookup(context, &code)?)?;
    tx.commit().map_err(|_| Error)
}
```

An early return drops the uncommitted transaction. On retry, check the current epoch first. Reprocess only unconverted rows and use fresh randomness and decoys. After an uncertain commit, read the committed reference and epoch before deciding whether to retry.

## Retire a key

Confirm all active readers, replicas and required backups can use the new epoch before retiring the old key. Remove retired material from memory, key storage and recoverable backups according to the retention policy. Losing a needed key prevents normal recovery. Removing a row from the current database cannot erase previous snapshots.
