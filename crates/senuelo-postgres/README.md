# Señuelo for PostgreSQL

Keep a random reference on a customer row. The `senuelo-postgres` adapter uses a synchronous PostgreSQL client or transaction to fetch the encrypted billing address and its [decoys](../../docs/decoys.md) together. A successful read returns only the address. Use the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) with synthetic data for interoperability testing.

## Try a billing email

Start a [disposable local PostgreSQL server](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL` to a connection string using a single loopback IP.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

The [example](examples/billing.rs) creates temporary tables, commits both rows and reads the address back in a read-only repeatable-read transaction. Closing the connection drops the tables.

## Integrate an application

Use the `senuelo_postgres::postgres` re-export and a trusted search path. Call `init` to create a missing table. An existing table needs an immediate unique index on the token alone. The application owns migrations and the unique reference column.

Use one transaction for `insert` and the application row write. Roll back on any error. For reads that may overlap key rotation, fetch the reference and call `resolve` in one `REPEATABLE READ` snapshot.

## Store v1 and v2 side by side

The top-level functions use v1 and its three decoys. In a checkout of `main`, `senuelo_postgres::v2::{init, insert, resolve, remove}` targets `senuelo_records_v2`. Call `v2::init` once per schema. Pass 1 through 255 decoys to `MasterKey::seal_v2` and store the result with `v2::insert`. The count is public. Each additional decoy adds 296 bytes and one slot to process on every read and write.

Both tables require an immediate unique index on the token alone. Duplicate inserts abort the PostgreSQL transaction. Roll back on every error, including a rejected operation on an incompatible table.

Add an application version column with a default of 1 for existing rows. Select the reader from the authorized row and reject unknown versions. Use a single `REPEATABLE READ` transaction to open a v1 record, seal it with fresh decoys, insert the v2 pair, update the application reference and version conditional on both old values, and remove the v1 pair. Roll back if the update affects anything other than one row. Keep the v1 reader and keys available for legacy rows and backups. See [read and migration rules](../../SPEC.md#104-read-and-migration).

## Store v2 slots in separate rows

Use the optional [separate rows profile](../../SPEC.md#108-separate-value-rows) when a logical export should omit an explicit grouping of entries by customer. With three decoys per address, the worker fetches four encrypted rows per customer. Missing even one prevents delivery.

Call `senuelo_postgres::rows::init` once per schema. Each value, including each decoy, adds one row to `field_values`. Its 32-byte `id` and 296-byte `slot` take 328 bytes before database overhead. Writes require an immediate unique index on `id` alone.

Choose the layout, key epoch and decoy count from trusted field policy. Use `senuelo::v2::rows::Policy::new(count)` with 1 through 255 decoys. The following operations borrow a mutable PostgreSQL transaction.

- Call `policy.seal` with exactly that many decoys. Pass the result to `rows::insert(&mut tx, &sealed)` and save the unique `sealed.code` on the application row. A duplicate ID aborts the transaction.
- Read the authorized reference and call `rows::resolve(&mut tx, &key, policy, context, &code)` in one `REPEATABLE READ` snapshot. The adapter fetches all expected IDs in one query and authenticates every slot.
- When replacing or deleting a field, guard the application change with the previous reference and policy. Call `rows::remove(&mut tx, &key, policy, context, &code)` to lock and verify the old rows before deleting them. Roll back the whole transaction on any error.

Use a fresh seal for retries and layout changes. Keep the ID list transient. Query logs and physical storage can still reveal which rows belong together.
