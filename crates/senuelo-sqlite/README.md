# Señuelo for SQLite

Store a random reference on the customer row. A billing worker uses its key to recover one email address. A database copy contains equal-size encrypted slots for the address and its [decoys](../../docs/decoys.md). No visible label identifies the real address.

Use the `senuelo_sqlite::rusqlite` re-export from a checkout of `main`. The examples need Rust and a C compiler to build bundled SQLite. See the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md).

## Try an in-memory database

From the workspace root, run `cargo run --locked -p senuelo-sqlite --example quickstart`. The [packed v2 example](examples/quickstart.rs) prints `billing@example.org` on both the `Input` and `Read` lines.

The data disappears when the connection closes. Before using a database file, [plan for a restart](https://github.com/Warkanlock/senuelo/blob/main/docs/wiki/Getting-started.md#keep-data-across-restarts). Keep the key available outside SQLite and retain the field policy. Compare [separate rows](#store-each-value-in-a-separate-row), [packed storage](#store-a-packed-record) and [v1 migration](#migrate-a-fixed-count-record).

### Keep branch data separate

Run the [two-branch example](examples/independent_stores.rs). Both branches have a customer with ID 42. Each branch keeps a different key, field context, and database.

```sh
cargo run --locked -p senuelo-sqlite --example independent_stores
```

The program verifies both addresses and rejects both cross-store key swaps. Each write commits in one database. To combine sales figures while keeping addresses local, see the [branch report](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys).

## Store each value in a separate row

The [separate rows example](examples/separate_rows.rs) stores two customer references and eight encrypted slots. Each value, including each decoy, adds one row to `field_values`. Its unique 32-byte ID and 296-byte slot take 328 bytes before database overhead. The table has no group column. Physical layout and queries can still reveal which rows belong together.

```sh
cargo run --locked -p senuelo-sqlite --example separate_rows
cargo bench --locked -p senuelo-sqlite --bench rows
```

The example reads one email. With three decoys, `rows::resolve` derives all four IDs for that customer and fetches four rows in one query. It returns no address if any row is missing. [Compare the cost](../../docs/benchmarks.md#separate-value-rows-in-sqlite) with one indexed record per address.

Choose `senuelo::v2::rows::Policy` from trusted application settings before lookup. Keep the policy with the corresponding key epoch available for older records and backups. Use one transaction for the reference and all slots. On failure, roll back without trying another count or layout. For replacement, guard the reference update with its previous value and policy. Call `rows::remove` in the same transaction to verify and retire the old slots. [Changing layouts](../../SPEC.md#108-separate-value-rows) requires a fresh seal.

## Store a packed record

Call `senuelo_sqlite::v2::init` to create `senuelo_records_v2` if absent. The application owns the reference column, its uniqueness constraint, and schema migrations.

1. Pass 1 to 255 decoys to `MasterKey::seal_v2`. Each extra decoy adds 296 bytes to the record and one slot to process per read and write. The count is public.
2. Call `v2::insert` with the sealed record and write the application reference in the same transaction. Roll back on any error.
3. Read the reference and call `v2::resolve` in one read transaction. This keeps the two reads consistent during key rotation.

The [email](examples/quickstart.rs) and [pickup](examples/pickup.rs) examples each use three decoys with a configurable packed record.

## Migrate a fixed-count record

The top-level `init`, `insert`, `resolve`, and `remove` functions operate on `senuelo_records`. This compatibility interface requires three decoys. The [v2 design decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0010-configurable-decoys.md) explains the separate format.

Run the [migration example](examples/migrate_v2.rs) with an in-memory database.

```sh
cargo run --locked -p senuelo-sqlite --example migrate_v2
```

The example adds `wire_version` with a default of `1` for existing rows and creates `senuelo_records_v2`. It opens an authorized pickup number, seals it with two fresh decoys, and inserts the new record. The transaction updates the reference and format only if both old values match. It also removes the old record. An error rolls back the transaction.

Choose the reader from the authorized row. Reject unknown formats and failed lookups. Keep the old reader and keys available for remaining records and backups. See the [migration rules](../../SPEC.md#104-read-and-migration).
