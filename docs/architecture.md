# Architecture

[Protocol v1](../SPEC.md) defines the record layout, lookup and failure behavior. A [Cargo workspace](../Cargo.toml) keeps its Rust implementation independent of SQL drivers and the C ABI.

| Package | Responsibility | Entry point |
| --- | --- | --- |
| `senuelo` | Key handling, lookup, sealing and authenticated reads | [Library](../crates/senuelo/src/lib.rs) |
| `senuelo-sqlite` | SQLite schema and statements on a borrowed connection or transaction | [Adapter](../crates/senuelo-sqlite/src/lib.rs) |
| `senuelo-postgres` | PostgreSQL schema and synchronous calls through a client or transaction | [Adapter](../crates/senuelo-postgres/src/lib.rs) |
| `senuelo-ffi` | Caller-owned buffers, bounds checks and the versioned C ABI | [Header](../crates/senuelo-ffi/include/senuelo.h) |

All three integration crates depend directly on `senuelo`. An application using SQLite does not build the PostgreSQL driver. See [the package decision](adr/0002-package-boundaries.md).

## One write

The application supplies an authoritative context, one field and three same-domain candidates. The core returns a code word, lookup token and complete record. The adapter inserts the pair of binary columns. The application owns the reference, uniqueness constraint and transaction. If either write fails it must roll back both writes. [Storage examples](wiki/Storage.md) show the transaction boundary.

## One read

The application loads its key and reproduces the context. Both adapters call [`MasterKey::resolve_with`](adr/0004-record-resolution.md). The core derives the token once. A driver callback runs one query inside the caller’s connection or transaction and returns the entire record. The core verifies the record against the same token. A custom store can provide this callback without importing either SQL driver. The database receives no candidate-specific read. Timing, row counts, retries and token reuse remain observable. See [the leakage model](threat-model.md).

See [the v1 performance decision](adr/0005-v1-performance.md) for the key schedule, fixed-size padding scan and independent parser checks.

The [engineering review](engineering-review.md) ranks the storage, concurrency and test findings. [ADR 0006](adr/0006-database-statements.md) describes how SQLite and PostgreSQL handle statements and where the connection owner controls resource use.

## Extending the implementation

Keep database drivers, connection management and migrations out of the core. New adapters should exercise insertion, duplicate rejection, atomic replacement, rollback, deletion and a real dump with synthetic input. Bindings should validate all caller sizes before returning data and consume the same [byte fixtures](../vectors/v1.json). Protocol changes require new specification text and independent expected bytes before implementation.

The core and SQLite examples compile as documentation tests. CI also builds the C example against the actual shared library. See [local checks](../CONTRIBUTING.md#local-checks) and [measurement methodology](benchmarks.md).
