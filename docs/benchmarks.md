# Performance measurements

These are local measurements of the 0.2.0 Rust implementation on Apple M6, macOS 27.2.1, arm64, Rust 1.93.1. The database runs used one connection and one caller. The PostgreSQL 16.16 instance ran in a local container. SQLite 3.54.1 ran in process.

| Operation | Median time per call | Work measured |
| --- | ---: | --- |
| Seal | 13.19 µs | Fresh randomness, key derivation and four slot encryptions |
| Lookup | 1.82 µs | Derive the index from a code word and context |
| Open | 12.44 µs | Derivation, authentication and selection from a record in memory |
| SQLite resolve | 18.26 µs | Lookup, in-memory SQL query and open |
| PostgreSQL resolve | 543.03 µs | Lookup, loopback SQL query on a temporary table and open |

Each row summarizes 20 batches of 1,000 operations following one warm-up batch. Divide each batch duration by 1,000 and take the median of those means. The unit is elapsed time per operation. This statistic does not describe tail latency. The [0.1.0 run](https://github.com/Warkanlock/senuelo/blob/v0.1.0/docs/benchmarks.md) measured 12.80 µs for SQLite and 175.63 µs for PostgreSQL. The runs used different builds and did not control host load. They cannot isolate the cost of a driver or implementation change.

The payload is a 19-byte email. The [core benchmark](../crates/senuelo/benches/operations.rs) reuses one context. The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) benchmarks read 1,000 preloaded references in sequence with 28-byte contexts. Setup, connection establishment and database inserts fall outside the measured intervals. The server transport and in-process engine have different costs. Use the same topology as your deployment for capacity planning.

## Repeat the measurement

For PostgreSQL start a [disposable local instance](../CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL` before running the final command. Without that variable the PostgreSQL benchmark skips the run.

```sh
cargo bench --locked -p senuelo --bench operations
cargo bench --locked -p senuelo-sqlite --bench resolve
cargo bench --locked -p senuelo-postgres --bench resolve
```
