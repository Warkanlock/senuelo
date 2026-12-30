# Señuelo for SQLite

Keep a random reference on a customer row. The `senuelo-sqlite` adapter uses a borrowed SQLite connection to fetch the encrypted address and its [decoys](../../docs/decoys.md) together. A successful read returns only the address. Use the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) with synthetic data for interoperability testing.

## Try an in-memory database

Run the [email example](examples/quickstart.rs) with Rust and a C compiler. Cargo builds the bundled SQLite library.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

The program stores a reference for customer 42, commits both rows and verifies that the recovered email matches the input. The key and database last for one run.

## Integrate an application

Use the driver's `senuelo_sqlite::rusqlite` re-export. Call `init` to create a missing `senuelo_records` table. The application owns existing schemas, migrations and the unique reference column.

Pass one transaction to `insert` and the application row write. Roll back on any error. Read the reference and call `resolve` in the same read transaction so a concurrent rotation cannot split the read across versions.

The [pickup example](examples/pickup.rs) shows how to use an order ID to retrieve a phone number while keeping it out of a queue.

## Select a version and migrate a field

The top-level functions use v1 and its three decoys. In a checkout of `main`, `senuelo_sqlite::v2::{init, insert, resolve, remove}` operates on `senuelo_records_v2`. Pass 1 through 255 decoy values to `MasterKey::seal_v2` and store the result with `v2::insert`. The count is public. Each additional decoy adds 296 bytes and one slot to process on every read and write.

Run the [migration example](examples/migrate_v2.rs) with an in-memory database.

```sh
cargo run --locked -p senuelo-sqlite --example migrate_v2
```

The example adds a version column with a default of 1 and creates the v2 table. It opens an authorized v1 pickup number, seals it with two new decoys, inserts the v2 record, conditionally updates the reference and version, and removes the old record in one transaction. An error rolls back the transaction.

Select the reader using the authorized row's version. Fail on unknown versions or any lookup error. Keep the v1 reader and old keys available for remaining v1 rows and backups. See [read and migration rules](../../SPEC.md#104-read-and-migration).

## Store v2 slots in separate rows

The [separate rows example](examples/separate_rows.rs) stores two customer references and eight encrypted slots. Each value, including each decoy, adds one row to `field_values`. Its unique 32-byte ID and 296-byte slot take 328 bytes before database overhead. The table has no group column. Physical layout and queries can still reveal which rows belong together.

```sh
cargo run --locked -p senuelo-sqlite --example separate_rows
cargo bench --locked -p senuelo-sqlite --bench rows
```

The example reads one email. With three decoys, `rows::resolve` derives all four IDs for that customer and fetches four rows in one query. It returns no address if any row is missing. [Compare the cost](../../docs/benchmarks.md#separate-value-rows-in-sqlite) with one indexed record per address.

Choose `senuelo::v2::rows::Policy` from trusted application settings before lookup. Keep the policy with the corresponding key epoch available for older records and backups. Use one transaction for the reference and all slots. On failure, roll back without trying another count or layout. For replacement, guard the reference update with its previous value and policy. Call `rows::remove` in the same transaction to verify and retire the old slots. [Changing layouts](../../SPEC.md#108-separate-value-rows) requires a fresh seal.
