# Store and retrieve a protected field

[Overview](Home.md) · [Key management](Key-management.md)

The application owns the customer table and its unique code word constraint. Each adapter creates `senuelo_records` with a 32-byte binary primary key and a 1,188-byte binary record. Call `init` during setup. It creates an absent table and leaves existing tables in place.

Keep the reference and protected record in the same transaction. Treat any conflict as a failed write. A retry must call `seal` again to obtain fresh randomness.

## SQLite

Run `cargo run --locked -p senuelo-sqlite --example quickstart` for a temporary database. The example below adds a public epoch column for [rotation](Key-management.md#rotate-one-field).

```rust
use senuelo::{MasterKey, CODE_LEN};
use senuelo_sqlite::{init, insert, resolve, rusqlite::Connection};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut db = Connection::open_in_memory()?;
    init(&db)?;
    db.execute_batch(
        "CREATE TABLE customers (
            id INTEGER PRIMARY KEY,
            email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32),
            epoch INTEGER NOT NULL
        ) STRICT",
    )?;
    let key = MasterKey::generate()?;
    let context = b"tenant/7/customer/42/billing-email";
    let sealed = key.seal(
        context,
        b"billing@example.org",
        [b"orders@example.org", b"support@example.org", b"sales@example.org"],
    )?;
    let tx = db.transaction()?;
    insert(&tx, &sealed)?;
    tx.execute(
        "INSERT INTO customers (id, email_ref, epoch) VALUES (42, ?1, 1)",
        [sealed.code.as_slice()],
    )?;
    tx.commit()?;

    let code: [u8; CODE_LEN] = db.query_row(
        "SELECT email_ref FROM customers WHERE id = 42 AND epoch = 1",
        [],
        |row| row.get(0),
    )?;
    let email = resolve(&db, &key, context, &code)?;
    assert_eq!(email, b"billing@example.org");
    Ok(())
}
```

## PostgreSQL

Configure a trusted schema in the connection's search path. Create the application table once and call `senuelo_postgres::init` with a mutable client during setup.

```sql
CREATE TABLE customers (
    id INTEGER PRIMARY KEY,
    email_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(email_ref) = 32),
    epoch INTEGER NOT NULL
);
```

The synchronous adapter accepts a mutable client or transaction. This function takes a preconfigured client, an epoch 1 key and fresh decoys for customer 42.

```rust
use senuelo::{Error, MasterKey, CODE_LEN};
use senuelo_postgres::{insert, postgres::Client, resolve};

pub fn store_and_read(
    db: &mut Client,
    key: &MasterKey,
    email: &[u8],
    decoys: [&[u8]; 3],
) -> Result<Vec<u8>, Error> {
    let context = b"tenant/7/customer/42/billing-email";
    let sealed = key.seal(context, email, decoys)?;
    let mut tx = db.transaction().map_err(|_| Error)?;
    insert(&mut tx, &sealed)?;
    let row = tx.query_one(
        "INSERT INTO customers (id, email_ref, epoch)
         VALUES (42, $1, 1) RETURNING email_ref",
        &[&sealed.code.as_slice()],
    ).map_err(|_| Error)?;
    let bytes: &[u8] = row.try_get(0).map_err(|_| Error)?;
    let code: &[u8; CODE_LEN] = bytes.try_into().map_err(|_| Error)?;
    let verified = resolve(&mut tx, key, context, code)?;
    tx.commit().map_err(|_| Error)?;
    Ok(verified)
}
```

## Updates and failures

For a replacement, verify the current value and insert the fresh pair. Update the application reference only if the old code word and epoch still match. Require exactly one updated row. Use `key.lookup(context, &old_code)` to obtain the old token and `remove` to delete its record in the same transaction. For deletion, remove both the reference and the matching record atomically.

Keep plaintext, tokens, keys and candidate details out of logs. Map application query failures and adapter errors to one external failure. The SQLite demo propagates driver errors locally. Services must separately address differences in timing.
