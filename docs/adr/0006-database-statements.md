# 0006. Keep statement handling in each database driver

Accepted for `main`. [Protocol v1](../../SPEC.md) and the public Rust and C interfaces stay unchanged.

The adapter receives a borrowed connection or transaction. It uses three fixed parameterized statements. Both engines already use the primary key for a token lookup. The [paired measurements](../benchmarks.md#database-reads) show the cost of preparing those statements repeatedly.

## SQLite

Use [`prepare_cached`](https://docs.rs/rusqlite/0.41.1/rusqlite/struct.Connection.html#method.prepare_cached) for insert, lookup and removal. Drop the statement on return so that the driver can reuse it. The application controls the cache capacity and may disable it. Entries compete with the application's own SQL. The adapter retains no handle across calls.

Use `query_one` for lookup. The schema requires unique tokens, but `CREATE TABLE IF NOT EXISTS` accepts an existing table without validating its constraints. A second match now returns the common error. The caller still owns schema validation and rollback.

## PostgreSQL

Use [`query_typed_one`](https://docs.rs/postgres/0.19.15/postgres/struct.Client.html#method.query_typed_one) and [`execute_typed`](https://docs.rs/postgres/0.19.15/postgres/struct.Client.html#method.execute_typed) with `BYTEA` parameters. The driver can send the operation without a separate exchange to discover the parameter types. This requires `postgres` 0.19.13 or later in the 0.19 series. The lockfile already selects 0.19.15. An application pinned to an older patch must update it.

The server still parses SQL. Caching prepared statements in a new session type would couple the API to connection lifetimes. Revisit that option only if profiles on a target deployment show server planning dominates the remaining cost.

## Boundaries

The core still derives a token once, requests one record and verifies all slots. Transactions, isolation, retries and pooling belong to the application. Neither adapter changes schema, page size, connection limits or transaction boundaries. Run the [database tests](../../CONTRIBUTING.md#postgresql) and [benchmarks](../benchmarks.md#how-to-reproduce) when changing a driver.
