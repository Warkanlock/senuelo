# 0008. Keep field reads consistent during rotation

Accepted for `main`. [Wire format v1](../../SPEC.md), the Rust signatures, C ABI and table definitions stay unchanged.

## A read spans two queries

The first query reads the reference and key epoch. The second fetches the encrypted record. A rotation can commit between them and remove the first token. Two individually correct queries can then miss a valid field.

For a read that may overlap a writer, the application authorizes the request and uses one short snapshot for both queries. It may finish reading the previous value after rotation commits. A new snapshot sees the replacement. Keep the previous epoch's key available until those reads finish. A snapshot alone cannot establish freshness.

Use one [SQLite read transaction](https://www.sqlite.org/isolation.html) or a [PostgreSQL repeatable-read transaction](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-REPEATABLE-READ). PostgreSQL's default read-committed transaction can take a new snapshot for the second query. Adapters continue to borrow a connection or transaction. The application controls transaction length and retries.

## Mutation rules

`init` creates a missing table and leaves existing schemas alone. The caller still validates the schema and owns migrations. The database must enforce token uniqueness even when two writers race.

- An insert needs an unconditional unique key on the token. Missing or partial uniqueness must not admit a row. A duplicate on a valid PostgreSQL table must still raise the database's uniqueness error and abort the transaction.
- Lookups and removals require one matching row. Neither adapter may delete multiple matches and then report failure. Check before mutation in the same SQL statement.
- On PostgreSQL, require an immediate unique index for both writes. A parent index alone cannot enforce [uniqueness across inherited rows](https://www.postgresql.org/docs/16/ddl-inherit.html#DDL-INHERIT-CAVEATS). Reject these writes. Allow [declarative partitions](https://www.postgresql.org/docs/16/ddl-partitioning.html#DDL-PARTITIONING-DECLARATIVE-LIMITATIONS) with a valid unique index on the token at the parent.
- SQLite checks the insert constraint through a named [conflict target](https://www.sqlite.org/lang_upsert.html). On removal, a second match blocks the delete even on a table with no index.
- The caller rolls back the whole transaction on every error. SQLite may leave earlier statements pending after a rejected insert.

Keep one statement per adapter operation. PostgreSQL checks [index metadata](https://www.postgresql.org/docs/16/catalog-pg-index.html) without an extra client round trip. Checking on each write [adds planning and execution time](../benchmarks.md#cost-of-checking-writes). Caching a decision across calls could apply it to a different table after a search path or schema change.

The [PostgreSQL](../../crates/senuelo-postgres/tests/database.rs) and [SQLite](../../crates/senuelo-sqlite/tests/storage.rs) tests check row counts after failed removals. Each suite also commits a rotation between the reader's two queries, verifies the original record and opens a fresh snapshot to check the new reference.
