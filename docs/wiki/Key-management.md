# Manage the master key

Give the master key only to services that need to write or recover protected values. A support queue that passes order IDs needs no key. Anyone who obtains both the key and a database copy can recover the associated values with the field details. [Decoys offer no protection against key compromise](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits).

To read a field after a restart, reload the same key you used to write it. Keep the key in an external key manager. Store its public version number, the **epoch**, beside the [reference](Storage.md). For [separate rows](Storage.md#separate-value-rows), retain each field's layout and decoy count with its trusted policy.

[Rotate a field](#rotate-one-field) while you still have the current key. [Restoring a lost key](#recover-a-lost-master-key) requires a backup made before the loss. These are separate procedures.

## Keep branch keys independent

In the [two-database example](Use-cases.md#report-across-two-databases), North and South each generate a full key. Authorize a worker for its own branch only. Bind that branch to the database, key and field context in trusted configuration. A request cannot choose an arbitrary key or database.

Give Finance only the invoice totals. If North loses its key, South can still read its own addresses. To restore North, prepare a separate backup of its key before a loss.

## Provision the first key

Each call to `MasterKey::generate()?` creates a new key. Calling it on every startup makes previously stored records unreadable unless you retained the old key.

1. Generate 32 uniformly random bytes once with the operating system's cryptographic random source. The API accepts a key. Do not pass a password.
2. Store the bytes under epoch 1 in an external key manager. Restrict access to authorized application instances. Back up the key separately from the database.
3. Map each supported epoch to a key identifier in your application configuration. If the epoch is unknown or its key is unavailable, fail the operation. A replacement key cannot recover existing data.
4. Import the 32 bytes for the selected epoch with `MasterKey::new`.

```rust
use senuelo::MasterKey;

pub fn import_epoch_key(provisioned: [u8; 32]) -> MasterKey {
    MasterKey::new(provisioned)
}
```

`MasterKey` clears its own bytes when dropped. Your application owns the original input, any other copies, and the returned plaintext buffers. Clear those buffers when you finish using them.

Before storing persistent data, write a synthetic field. Restart the application, reload epoch 1, and verify the value with the same context and stored code word.

## Recover a lost master key

Before a loss, use [Shamir secret sharing](https://blog.ignaciobrasca.com/senuelo/spec/#recovery-provision) to give three independent custodians one share each of a branch’s master key. Two verified shares let a trusted process reconstruct the key by polynomial interpolation. Each custodian encrypts its share among decoys to conceal its position. Adding decoys leaves the recovery threshold at two.

```mermaid
flowchart LR
    Dealer["Trusted provisioning"] --> A["Store 1 · unavailable"]
    Dealer --> B["Store 2 · one encrypted share and decoys"]
    Dealer --> C["Store 3 · one encrypted share and decoys"]
    B -->|Holder 2 approves| Combiner["Check both releases"]
    C -->|Holder 3 approves| Combiner
    Manifest["Pinned manifest and epoch"] --> Combiner
    Combiner --> Key["Restored master key"]
```

1. Back up the random master key under a scope such as `tenant/7/store/north/epoch/1`. Provision a separate wrapping key for each custodian. Pin the current manifest in trusted storage outside the three databases.
2. Keep each wrapping key outside its custodian’s database. Save the reference and all [encrypted value rows](Storage.md#separate-value-rows) together. Even a missing decoy blocks release from that custodian.
3. Two custodians authorize the request independently. Each verifies its complete package and sends its secret release through a confidential, authenticated channel.
4. The combiner verifies the releases and restores the key. Verify an existing field before resuming service. The combiner sees the full key. A running service that already has it needs no further approval to read records.

Run the [North billing drill](Use-cases.md#restore-a-branch-key) from `main` or use the [standalone CLI](Command-line.md#install-the-cli) for the [CLI walkthrough](https://github.com/Warkanlock/senuelo/tree/main/cmd/senuelo#recover-a-key-with-two-custodians). Both simulate independent roles on one machine. See the [design rationale](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0012-threshold-recovery.md), [integration checks](Integration-checks.md#check-key-recovery) and [alpha recovery profile](https://blog.ignaciobrasca.com/senuelo/spec/#recovery) for the assumptions, failure and rotation rules.

## Prepare readers and writers

```mermaid
flowchart TD
    Start["Provision epoch 2 alongside epoch 1"] --> Readers["Readers accept both epochs"]
    Readers --> Writers["Writers use epoch 2"]
    Writers --> Migrate["Rotate each epoch 1 field"]
    Migrate --> Check{"Any clients, rows, replicas or backups need epoch 1?"}
    Check -->|Yes| Keep["Retain both keys"]
    Check -->|No| Retire["Retire epoch 1"]
```

1. Provision an independent key for epoch 2. Keep epoch 1 available.
2. Deploy readers that can load either key. Read the epoch, code word and protected record from [one snapshot](Storage.md#read-one-version-of-a-field).
3. Switch all writers to epoch 2 for new values. Then migrate the remaining epoch 1 rows.

## Rotate one field

Add `zeroize` to the application for this example.

```sh
cargo add zeroize@1
```

This rotation example uses the [packed SQLite schema](Storage.md#sqlite) and [fresh decoys](Choosing-decoys.md). Pass the epoch 1 key as `old` and the epoch 2 key as `next`. The context stays the same because the field still belongs to customer 42. A new key epoch keeps the same storage format. For [separate rows](Storage.md#separate-value-rows), replace all encrypted rows and the customer reference together.

```rust
use senuelo::{Error, MasterKey, CODE_LEN};
use senuelo_sqlite::{rusqlite::Connection, v2};
use zeroize::Zeroizing;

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

    let replacement = {
        let value = Zeroizing::new(v2::resolve(&tx, old, context, &code)?);
        next.seal_v2(context, &value, &decoys)?
    };
    v2::insert(&tx, &replacement)?;
    let changed = tx.execute(
        "UPDATE customers SET email_ref = ?1, epoch = 2
         WHERE id = 42 AND email_ref = ?2 AND epoch = 1",
        [replacement.code.as_slice(), code.as_slice()],
    ).map_err(|_| Error)?;
    if changed != 1 {
        return Err(Error);
    }
    v2::remove(&tx, &old.lookup_v2(context, &code)?)?;
    tx.commit().map_err(|_| Error)
}
```

`Zeroizing` clears the recovered email buffer when the inner block ends, even on error. The `UPDATE` matches the old reference and epoch so a stale writer cannot overwrite a concurrent change. An early return drops the uncommitted transaction.

After commit, fetch customer 42 again. Check that the epoch is `2` and that the new code word resolves to the original value under `next`.

## Resume an interrupted rotation

If you lose the connection during commit, read each customer's stored epoch and reference together before retrying.

| Current state | Action |
| --- | --- |
| Epoch 1 | Read the current reference and verify the value again. Retry the full transaction with fresh decoys. |
| Epoch 2 | Verify the current reference under epoch 2. Skip the conversion. |
| Unknown epoch or failed verification | Stop processing that row. Check the [key, context, and stored record](Troubleshooting.md) before writing anything. |

Count the remaining rows by epoch without printing field values or references.

```sql
SELECT epoch, count(*) AS customers
FROM customers
GROUP BY epoch
ORDER BY epoch;
```

For the one-customer example, expect one row with `epoch = 2` and `customers = 1`.

## Retire a key

Check every protected table and replica for epoch 1 references. Wait for reads that still hold an epoch 1 snapshot to finish. Confirm that all running clients use epoch 2. Test a restore of each backup generation you must keep readable.

An older backup may still need epoch 1 after every live row has moved to epoch 2. Keep the old key until the last backup that needs it expires or you replace that backup with a verified copy under epoch 2.

Then remove the retired key from application memory, key storage, and recoverable key backups according to your retention policy. Rotation cannot revoke access to an earlier database copy held with its key.
