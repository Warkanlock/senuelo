# Señuelo for PostgreSQL

Start with [three PostgreSQL logins](#try-separate-postgresql-logins) to separate a writer, reporter and messenger. Then switch to a [billing email](#try-a-billing-email). Keep a random reference on the customer row. The `senuelo-postgres` adapter uses a synchronous PostgreSQL client or transaction to fetch the encrypted billing address and its [decoys](../../docs/decoys.md) together. A successful read returns only the address. Use the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) with synthetic data for interoperability testing.

## Try separate PostgreSQL logins

From the repository root, with Docker running and Rust installed, run `bash scripts/permissions.sh`. The [script](../../scripts/permissions.sh) starts a temporary PostgreSQL 16 container and creates three logins. The [example](examples/permissions.rs) saves order 84, reads the $120 sale without a key and recovers its phone number in a separate process. It fails if PostgreSQL lets the reporter read the phone reference or encrypted rows. See the [full grants and limits](../../docs/architecture.md#separate-postgresql-permissions).

The script binds the disposable server to a loopback port and removes the container on exit. PostgreSQL enforces the grants. The application still authorizes each job and chooses which key the worker can use.

## Integrate an application

Use the `senuelo_postgres::postgres` re-export from `main` and a trusted search path. Your application owns migrations and the unique reference column. Keep the reference and every encrypted value in the same PostgreSQL database. For independent branches, give each billing worker its own key and database. Send only totals to Finance. See the [two-branch report](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys).

## Store each value in a separate row

Use the optional [separate rows profile](../../SPEC.md#108-separate-value-rows) when a logical export should omit an explicit grouping of entries by customer. With three decoys per address, the worker fetches four encrypted rows per customer. Missing even one prevents delivery.

Call `senuelo_postgres::rows::init` once per schema. Each value, including each decoy, adds one row to `field_values`. Its 32-byte `id` and 296-byte `slot` take 328 bytes before database overhead. Writes require an immediate unique index on `id` alone.

Choose the layout, key epoch and decoy count from trusted field policy. Use `senuelo::v2::rows::Policy::new(count)` with 1 through 255 decoys. The following operations borrow a mutable PostgreSQL transaction.

- Call `policy.seal` with exactly that many decoys. Pass the result to `rows::insert(&mut tx, &sealed)` and save the unique `sealed.code` on the application row. A duplicate ID aborts the transaction.
- Read the authorized reference and call `rows::resolve(&mut tx, &key, policy, context, &code)` in one `REPEATABLE READ` snapshot. The adapter fetches all expected IDs in one query and authenticates every slot.
- When replacing or deleting a field, guard the application change with the previous reference and policy. Call `rows::remove(&mut tx, &key, policy, context, &code)` to lock and verify the old rows before deleting them. Roll back the whole transaction on any error.

Use a fresh seal for retries and layout changes. Keep the ID list transient. Query logs and physical storage can still reveal which rows belong together.

## Store a packed record

Call `senuelo_postgres::v2::init` once per schema to create `senuelo_records_v2` if absent. Require an immediate unique index on the token alone.

1. Pass 1 to 255 decoys to `MasterKey::seal_v2`. The count is public. Each extra decoy adds 296 bytes and one slot to process on every read and write.
2. Use one transaction for `v2::insert` and the application row write. Duplicate inserts abort the PostgreSQL transaction. Roll back on every error, including a rejected operation on an incompatible table.
3. Read the reference and call `v2::resolve` in one `REPEATABLE READ` transaction so the two queries agree during key rotation.

The [statement handling decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0006-database-statements.md) explains the difference between the two database drivers.

## Migrate a fixed-count record

The top-level functions target `senuelo_records` and require three decoys. The same token uniqueness constraint applies to this table.

Add a format column with a default of `1` for existing rows. Select the reader from the authorized row and reject unknown formats. In one `REPEATABLE READ` transaction, open the old record and seal the value with fresh decoys. Insert the new record, update the application reference and format conditional on both old values, and remove the old record. Roll back if the update affects anything other than one row. Keep the old reader and keys available for legacy rows and backups. See [read and migration rules](../../SPEC.md#104-read-and-migration).

## Try a billing email

Start a [disposable local PostgreSQL server](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL` to a connection string using a single loopback IP.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

The [billing example](examples/billing.rs) packs the address and three decoys into a single record. It creates temporary tables, commits both rows and reads the address back in a read-only repeatable-read transaction. It prints `Verified the billing email after commit.` Closing the connection drops the tables.
