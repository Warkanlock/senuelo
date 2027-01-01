# Store and retrieve a protected field

Store a random reference in `customers.email_ref`. Keep the [master key](Key-management.md) outside the database. Choose how to store the encrypted email and decoys in a second table. In [SQLite](#sqlite) and [PostgreSQL](#postgresql), commit the reference and all encrypted entries together.

## Choose a layout

These examples use three decoys. Sizes include the reference and lookup IDs, before database and policy metadata.

| Layout | Protected table | What one read fetches after the reference | Bytes per field |
| --- | --- | --- | ---: |
| [Separate rows](#separate-value-rows) | `field_values` | Four rows in one query | 1,344 |
| [Packed record](#packed-records) | `senuelo_records_v2` | One record with four entries | 1,253 |
| [Fixed-count compatibility](#migrate-a-fixed-count-record) | `senuelo_records` | One record with four entries | 1,252 |

Packed storage keeps each group together. Separate rows let many fields share a table without an explicit group column. The service must verify the entire group in either layout. For new writes, both layouts allow [1 to 255 decoys](Choosing-decoys.md#choose-a-count).

In the [in-memory SQLite comparison](https://blog.ignaciobrasca.com/senuelo/spec/#109-sqlite-layout-measurements) with three decoys, median reads took 6.89 µs for a packed record and 9.84 µs for separate rows. Those times include fetching the reference and verifying the field. They exclude network and disk access.

## Try separate PostgreSQL logins

From a [checkout of main](https://github.com/Warkanlock/senuelo), with Docker running and Rust with Cargo installed, run the [permissions script](https://github.com/Warkanlock/senuelo/blob/main/scripts/permissions.sh).

```sh
bash scripts/permissions.sh
```

The script creates a temporary local PostgreSQL database. The [example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/permissions.rs) runs three processes with different credentials. Expect these results.

```text
Writer saved order 84 and four encrypted rows. Reads denied.
Reporter read order 84 for $120. Reference and encrypted rows denied.
Messenger recovered the phone for order 84. Order 85 failed. Amount and deletes denied.
```

The reporter gets no key. The writer and messenger share a temporary key. The writer sees the number at checkout, but its login can only insert data. The messenger checks that order 84's reference fails for order 85. The script sends no texts and removes the container on exit.

PostgreSQL enforces column access across all orders. In a deployment the messaging service must still check who can request a text for each order. See the [permission matrix](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md#separate-postgresql-permissions).

The [storage consistency decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0008-storage-consistency.md) explains why readers need one snapshot and writers must handle ambiguous changes before rotating keys.

## Separate value rows

**Does the table name matter?** The [threat model](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) assumes the reader knows your schema and which entries belong together. Every entry has an encrypted role. Renaming a table changes neither property.

The [separate-row layout](https://blog.ignaciobrasca.com/senuelo/spec/#108-separate-value-rows) puts a single encrypted entry, called a slot, in each row of `field_values`. Two billing emails with three decoys each create eight value rows. The customer table still has two customers. Your invoice job can count and select customers as usual.

The reference contains no list of IDs. The service derives one ID per slot, including every decoy. [Trace a lookup](Home.md#follow-one-field) in the browser or [run the JavaScript example](https://blog.ignaciobrasca.com/senuelo/guides.html#separate-rows).

```mermaid
sequenceDiagram
    participant W as Authorized worker
    participant DB as Database
    W->>DB: Begin consistent read and fetch application reference
    DB-->>W: Reference
    W->>W: Derive four IDs from the key, context, reference and policy
    W->>DB: Fetch all four IDs in one query
    DB-->>W: Four ID and slot pairs in any order
    W->>W: Restore order and verify every slot
    W->>DB: Finish transaction
```

1. Set the layout and count in trusted field policy. Keep old policies and key epochs available for backups. The count is public.
2. Call `rows::init` on the chosen adapter. Check existing schemas. The shared table holds only a unique 32-byte `id` and a 296-byte `slot`. No customer ID, token, position or role belongs there.
3. Create `senuelo::v2::rows::Policy::new(3)?`. Call `policy.seal_auto` with `DecoyProfile::Email` to generate fresh addresses for each customer, or pass three explicit decoys to `policy.seal`. Write the unique reference on the customer and call `rows::insert` for all four slots in the same transaction. Commit only if both writes succeed.
4. Read the reference and call `rows::resolve` within a single snapshot. Use a SQLite transaction or PostgreSQL repeatable read. A missing or damaged row stops the read, even if it held a decoy.
5. To change layouts, authorize and open the old value. Seal it afresh, guard the update with the prior reference and policy and retire the old storage in the same transaction. For separate rows use `rows::remove`. Roll back on any mismatch.

Run the [SQLite example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/separate_rows.rs) from [a checkout of `main`](Examples.md#native-setup).

```sh
cargo run --locked -p senuelo-sqlite --example separate_rows
```

Expect `Verified one billing email from 8 value rows shared by two customers.` Logs, timing and physical placement can still group the rows. Choose one layout per field. Keeping the same encrypted entries in both layouts lets a reader match the bytes.

See the [separate-row design decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0011-separate-value-rows.md) for the reasons behind this second layout.

## Packed records

For a single record per field, use the `v2` module of the SQLite or PostgreSQL adapter on `main`. Its table, `senuelo_records_v2`, stores a lookup token and the encrypted record. The public header includes the decoy count.

1. Call `v2::init` during schema setup. Keep each token unique.
2. Call `key.seal_v2(context, value, decoys)`. Insert the result with `v2::insert` and store its reference on the customer in one transaction.
3. Read the reference and call `v2::resolve` in [one snapshot](#read-one-version-of-a-field). On any error, roll back and return one failure.

Run the [SQLite](Examples.md#sqlite) or [PostgreSQL](Examples.md#postgresql) example. The [implementation guide](https://github.com/Warkanlock/senuelo/blob/main/docs/implementation-guide.md#prepare-storage) includes both schemas and the write, read and rotation queries. For existing fixed-count records, see [the SQLite migration](#migrate-a-fixed-count-record).

## Plan the two writes

Create `customers` in your application migration. These examples add a public [key epoch](Key-management.md) beside the [customer](Getting-started.md) reference. The adapter's `v2::init` creates `senuelo_records_v2` if it's missing. Check the schema of any existing tables because neither adapter migrates them.

```mermaid
sequenceDiagram
    participant App as Application
    participant DB as SQLite or PostgreSQL
    App->>App: Seal email and three decoys
    App->>DB: BEGIN
    App->>DB: Insert token and record into senuelo_records_v2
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
| `senuelo_records_v2.token` | Lookup token from `sealed.token` | Primary key, 32 bytes |
| `senuelo_records_v2.record` | Five-byte header and four encrypted slots from `sealed.record` | 1,189 bytes with three decoys |

Build the context `tenant/7/customer/42/billing-email` from the authorized tenant, customer ID and field name. Keep the email and [three decoys](Choosing-decoys.md) out of SQL. Pass the same transaction to the adapter's `v2::insert` and the customer write.

Roll back the entire transaction on any error. A duplicate token aborts the PostgreSQL transaction. SQLite can leave earlier writes pending.

Make `token` the primary key in every migration. The adapters check existing tables before writing.

- SQLite requires a unique key on `token` alone for inserts. It checks for a second match before deleting a record.
- PostgreSQL requires an immediate unique index on `token` alone for both inserts and removals. A partial index cannot satisfy this check. For a partitioned table, declare the unique key on the parent. The adapter rejects writes through a parent with ordinary [inheritance](https://www.postgresql.org/docs/16/ddl-inherit.html) because its index excludes child rows.

## Read one version of a field

Authorize the request, then read the code word and epoch together. Pass the same transaction, the epoch's key, the original context and the code word to `v2::resolve`. The adapter [derives the token](#packed-records) locally and fetches the entire record by token.

A rotation can commit between those queries and remove the old record. Keep both queries on one snapshot so the reader can finish with the original value. Close the transaction promptly. A new read after rotation sees the replacement.

- In [SQLite](https://www.sqlite.org/isolation.html), start a transaction with `db.transaction()?` before reading the reference.
- In [PostgreSQL](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-REPEATABLE-READ), use a read-only transaction with `IsolationLevel::RepeatableRead`, as in the [billing example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs). The default `READ COMMITTED` can use a different snapshot for each query.

## SQLite

Add `senuelo` and `senuelo-sqlite` to a [Rust project](Getting-started.md). Save this example as `src/main.rs`. The adapter bundles SQLite. The in-memory database and its key last for one run.

```rust
use senuelo::{MasterKey, CODE_LEN};
use senuelo_sqlite::{rusqlite::Connection, v2};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut db = Connection::open_in_memory()?;
    v2::init(&db)?;
    db.execute_batch(
        "CREATE TABLE customers (
            id INTEGER PRIMARY KEY,
            email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32),
            epoch INTEGER NOT NULL
        ) STRICT",
    )?;
    let key = MasterKey::generate()?;
    let context = b"tenant/7/customer/42/billing-email";
    let sealed = key.seal_v2(
        context,
        b"billing@example.org",
        &[b"orders@example.org", b"support@example.org", b"sales@example.org"],
    )?;
    let tx = db.transaction()?;
    v2::insert(&tx, &sealed)?;
    tx.execute(
        "INSERT INTO customers (id, email_ref, epoch) VALUES (42, ?1, 1)",
        [sealed.code.as_slice()],
    )?;
    tx.commit()?;

    let read = db.transaction()?;
    let code: [u8; CODE_LEN] = read.query_row(
        "SELECT email_ref FROM customers WHERE id = 42 AND epoch = 1",
        [],
        |row| row.get(0),
    )?;
    let email = v2::resolve(&read, &key, context, &code)?;
    read.commit()?;
    assert_eq!(email, b"billing@example.org");
    Ok(())
}
```

Run `cargo run --locked`. The program exits without output if the email matches after commit. The [key rotation example](Key-management.md#rotate-one-field) uses this schema.

For a new database dedicated to protected records, try `PRAGMA page_size = 8192` before creating the first table. In a [test with 4,000 protected records](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#sqlite-file-size), median file size was 6.45 MB with 8 KiB pages and 18.76 MB with 4 KiB pages. The test excluded customer rows, journals and other indexes. Page size affects every table, so measure file size and latency with your own workload.

## PostgreSQL

Run the [billing example](Examples.md#postgresql) to read a packed record after commit. The example below checks the record inside the write transaction.

Add `senuelo` and `senuelo-postgres` to your project. Use a synchronous `Client` with a trusted schema in its search path. Run this migration once.

```sql
CREATE TABLE customers (
    id INTEGER PRIMARY KEY,
    email_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(email_ref) = 32),
    epoch INTEGER NOT NULL
);
```

Call `senuelo_postgres::v2::init(&mut client)?` during setup. Pass the same client, the epoch 1 key, the email, and three decoys to this function.

```rust
use senuelo::{Error, MasterKey, CODE_LEN};
use senuelo_postgres::{postgres::Client, v2};

pub fn store_and_read(
    db: &mut Client,
    key: &MasterKey,
    email: &[u8],
    decoys: [&[u8]; 3],
) -> Result<Vec<u8>, Error> {
    let context = b"tenant/7/customer/42/billing-email";
    let sealed = key.seal_v2(context, email, &decoys)?;
    let mut tx = db.transaction().map_err(|_| Error)?;
    v2::insert(&mut tx, &sealed)?;
    let row = tx.query_one(
        "INSERT INTO customers (id, email_ref, epoch)
         VALUES (42, $1, 1) RETURNING email_ref",
        &[&sealed.code.as_slice()],
    ).map_err(|_| Error)?;
    let bytes: &[u8] = row.try_get(0).map_err(|_| Error)?;
    let code: &[u8; CODE_LEN] = bytes.try_into().map_err(|_| Error)?;
    let verified = v2::resolve(&mut tx, key, context, code)?;
    tx.commit().map_err(|_| Error)?;
    Ok(verified)
}
```

`RETURNING email_ref` supplies the stored reference. `v2::resolve` uses the same transaction to read the uncommitted record. Check that the returned bytes match your input. A second call for customer 42 would conflict with the existing customer ID.

## Replace or delete a field

1. Start a transaction. Read the current reference and epoch, then verify the field with `v2::resolve`.
2. For a replacement, seal the new value with fresh decoys and insert its protected record. For a deletion, skip this step.
3. Update the customer reference and epoch, or delete the customer row in this example. Match the ID, old reference, and old epoch in the `WHERE` clause. Require exactly one changed row.
4. Derive the old token with `old_key.lookup_v2(context, &old_code)?`. Pass the token and transaction to `v2::remove`. Commit only after removal succeeds.

Roll back on any error. If a write conflicts, read the current state before retrying. Call `seal_v2` again for each new attempt. Never overwrite a conflicting token.

In the [two-connection test](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/tests/database.rs), another writer commits first. The stale update matches zero rows. Rolling back discards the stale writer's new record and preserves the committed value.

The SQLite example exposes driver errors locally. In a service, return one failure to callers and check timing separately. A missing row and failed verification may take different amounts of time. Keep plaintext, keys, tokens and candidate details out of logs. [Troubleshoot with synthetic data](Troubleshooting.md).

## Migrate a fixed-count record

Fixed-count readers use `senuelo_records` and expect exactly 1,188 bytes. Deploy readers for both packed formats before the first configurable write. With the SQLite or PostgreSQL adapter on `main`, call `v2::init` to create `senuelo_records_v2` separately. Store the wire version alongside the application reference. Default existing rows to 1. The key epoch remains independent of the format.

```mermaid
flowchart TD
    Read["Read authorized row and reference in one snapshot"] --> Version{"Wire version"}
    Version -->|1| Old["Fixed-count lookup and table"]
    Version -->|2| New["Configurable lookup and table"]
    Version -->|Other| Fail["Reject"]
    Old --> Verify["Authenticate every slot"]
    New --> Verify
    Verify -->|Success| Value["Return one field"]
    Verify -->|Failure| Fail
```

Run the [SQLite migration](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/migrate_v2.rs) from a checkout of `main`.

```sh
cargo run --locked -p senuelo-sqlite --example migrate_v2
```

The example opens a fixed-count record and seals the field again with fresh decoys and a new reference. It inserts the new record, changes the reference and version conditionally, then removes the old record in one transaction. On a mismatch, roll back. Keep the original reader and keys for old rows and backups. [Review the migration rules](https://blog.ignaciobrasca.com/senuelo/spec/#104-read-and-migration).
