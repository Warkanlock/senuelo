# Señuelo for PostgreSQL

The `senuelo-postgres` adapter stores encrypted records by token using synchronous PostgreSQL clients and transactions. Use the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) with synthetic data for interoperability testing.

## Try a billing email

Start a [disposable local PostgreSQL server](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL` to a connection string using a single loopback IP.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

The [example](examples/billing.rs) creates temporary tables, commits both rows and reads the address back in a read-only repeatable-read transaction. Closing the connection drops the tables.

## Integrate an application

Use the `senuelo_postgres::postgres` re-export and a trusted search path. Call `init` to create a missing table. An existing table needs an immediate unique index on the token alone. The application owns migrations and the unique reference column.

Use one transaction for `insert` and the application row write. Roll back on any error. For reads that may overlap key rotation, fetch the reference and call `resolve` in one `REPEATABLE READ` snapshot.
