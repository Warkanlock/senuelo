# Señuelo for SQLite

The `senuelo-sqlite` adapter stores encrypted records by token on a borrowed SQLite connection. Use the [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) with synthetic data for interoperability testing.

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
