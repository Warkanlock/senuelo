# Store and retrieve a protected field

To store customer 42's billing email, write the reference and public [key epoch](Key-management.md) to `customers` and the token and encrypted record to `senuelo_records`. Use one transaction for both writes in [SQLite](#sqlite) or [PostgreSQL](#postgresql).

## Plan the two writes

Create `customers` in your application migration. These examples add an `epoch` column beside the [quickstart](Getting-started.md) reference. The adapter's `init` creates `senuelo_records` if it's missing. Check the schema of any existing tables because neither adapter migrates them.

```mermaid
sequenceDiagram
    participant App as Application
    participant DB as SQLite or PostgreSQL
    App->>App: Seal email and three decoys
    App->>DB: BEGIN
    App->>DB: Insert token and record into senuelo_records
    App->>DB: Insert ID, reference and epoch into customers
    alt Both writes succeed
        App->>DB: COMMIT
    else Either write fails
        App->>DB: ROLLBACK
    end
```

| Column | What to store | Constraint |
| --- | --- | --- |
| `customers.email_ref` | Code word from `sealed.code` | Unique, 32 bytes |
| `customers.epoch` | Version of the master key, initially `1` | Required integer |
| `senuelo_records.token` | Lookup token from `sealed.token` | Primary key, 32 bytes |
| `senuelo_records.record` | All four encrypted slots from `sealed.record` | 1,188 bytes including the header |

Build the context `tenant/7/customer/42/billing-email` from the authorized tenant, customer ID and field name. Keep the email and [three decoys](Choosing-decoys.md) out of SQL. Pass the same transaction to the adapter's `insert` and the customer write.

To read the email, fetch the code word and epoch together. Pass the epoch's key, original context and code word to `resolve`. The adapter [derives the token](How-it-works.md) locally and fetches the entire record by token. A SQL join on `email_ref = token` cannot recover the email.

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

Run `cargo run --locked`. The program exits without output if the email matches after commit. The [key rotation example](Key-management.md#rotate-one-field) uses this schema.

For a new database dedicated to protected records, try `PRAGMA page_size = 8192` before creating the first table. In a [test with 4,000 protected records](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#sqlite-file-size), median file size was 6.45 MB with 8 KiB pages and 18.76 MB with 4 KiB pages. The test excluded customer rows, journals and other indexes. Page size affects every table, so measure file size and latency with your own workload.

## PostgreSQL

The [billing example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs) requires `main`. Start a [disposable PostgreSQL instance](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) on loopback and set `SENUELO_POSTGRES_URL`.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

The example writes to temporary tables, commits the transaction and reads the email back. On success it prints `Verified the billing email after commit.`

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

This function reads the record before commit. `RETURNING email_ref` supplies the stored reference, and `resolve` uses the same transaction to read the uncommitted record. Check that the returned bytes match your input. A second call for customer 42 would conflict with the existing customer ID.

## Replace or delete a field

1. Start a transaction. Read the current reference and epoch, then verify the field with `resolve`.
2. For a replacement, seal the new value with fresh decoys and insert its protected record. For a deletion, skip this step.
3. Update the customer reference and epoch, or delete the customer row in this example. Match the ID, old reference, and old epoch in the `WHERE` clause. Require exactly one changed row.
4. Derive the old token with `old_key.lookup(context, &old_code)?`. Pass the token and transaction to `remove`. Commit only after removal succeeds.

Roll back on any error. If a write conflicts, read the current state before retrying. Call `seal` again for each new attempt. Never overwrite a conflicting token.

In the [two-connection test](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/tests/database.rs), another writer commits first. The stale update matches zero rows. Rolling back discards the stale writer's new record and preserves the committed value.

The SQLite example exposes driver errors locally. In a service, return one failure to callers and check timing separately. A missing row and failed verification may take different amounts of time. Keep plaintext, keys, tokens and candidate details out of logs. [Troubleshoot with synthetic data](Troubleshooting.md).
