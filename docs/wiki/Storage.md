# Store and retrieve a protected field

[Home](Home.md) · [Getting started](Getting-started.md) · [Key management](Key-management.md)

Store a billing email for customer 42 in [SQLite](#sqlite) or [PostgreSQL](#postgresql). Both examples use synthetic data and start with an empty database.

## Plan the two writes

Your application creates `customers`. Call the adapter's `init` during setup to create `senuelo_records`. If that table already exists, check its schema yourself. Neither adapter migrates existing tables.

| Column | What to store | Constraint |
| --- | --- | --- |
| `customers.email_ref` | Code word from `sealed.code` | Unique, 32 bytes |
| `customers.epoch` | Version of the master key, initially `1` | Required integer |
| `senuelo_records.token` | Lookup token from `sealed.token` | Primary key, 32 bytes |
| `senuelo_records.record` | All four encrypted slots from `sealed.record` | 1,188 bytes including the header |

1. Build the context from the authorized tenant, customer ID, and field name. Here the exact bytes are `tenant/7/customer/42/billing-email`.
2. Call `seal` in the application with the email and [three decoys](Choosing-decoys.md). Keep all four inputs out of SQL.
3. Start a transaction. Pass it to `insert` to store the token and record. Write the code word and epoch to `customers` in that same transaction. Commit only if both writes succeed.
4. To read the email, fetch the code word and epoch. Load the key for that epoch. Pass the key, original context, and code word to `resolve`.

Both `email_ref` and `token` occupy 32 bytes. A SQL join on them cannot resolve the email. The adapter [derives the lookup token](How-it-works.md) in your application and reads the complete record.

## SQLite

Add `senuelo` and `senuelo-sqlite` to a [Rust project](Getting-started.md). Save this example as `src/main.rs`. The adapter bundles SQLite. The in-memory database and its key last for one run.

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

Run `cargo run`. The program exits without output if the email matches after commit. Keep this schema to try [key rotation](Key-management.md#rotate-one-field).

For a new database dedicated to protected records, try `PRAGMA page_size = 8192` before creating the first table. In a [4,000-row test](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#sqlite-file-size), the median file used 6.45 MB with 8 KiB pages and 18.76 MB with 4 KiB pages. The setting affects every table. Measure your own workload before choosing it.

## PostgreSQL

To run the [billing example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs), use the [local PostgreSQL setup](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) on `main`. It uses temporary tables on a loopback connection, commits the two writes and verifies the email with a separate read. Expect `Verified the billing email after commit.`

Add `senuelo` and `senuelo-postgres` to your project. Use a synchronous `Client` with a trusted schema in its search path. Run this migration once.

```sql
CREATE TABLE customers (
    id INTEGER PRIMARY KEY,
    email_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(email_ref) = 32),
    epoch INTEGER NOT NULL
);
```

Call `senuelo_postgres::init(&mut client)?` during setup. Pass the same client, the epoch 1 key, the email, and three decoys to this function.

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

Check that the returned bytes match your input. Here `RETURNING email_ref` reads the reference that PostgreSQL stored. Passing `&mut tx` to `resolve` lets the read see the uncommitted record. A second call for customer 42 would conflict with the existing customer ID.

## Replace or delete a field

1. Start a transaction. Read the current reference and epoch, then verify the field with `resolve`.
2. For a replacement, seal the new value with fresh decoys and insert its protected record. For a deletion, skip this step.
3. Update the customer reference and epoch, or delete the customer row in this example. Match the ID, old reference, and old epoch in the `WHERE` clause. Require exactly one changed row.
4. Derive the old token with `old_key.lookup(context, &old_code)?`. Pass the token and transaction to `remove`. Commit only after removal succeeds.

Roll back on any error. If a write conflicts, read the current state before retrying. Call `seal` again for each new attempt. Never overwrite a conflicting token.

The [two-connection test](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/tests/database.rs) shows what happens when another writer commits first. The stale update matches zero rows. Rolling back discards that writer's new record and preserves the winner's value.

The SQLite example exposes driver errors locally. In a service, return one failure to callers. Check timing separately. A missing row and a failed verification can take different amounts of time in the database, application, and network. Keep plaintext, keys, tokens, and candidate details out of logs. See [Troubleshooting](Troubleshooting.md) for checks you can run with synthetic data.
