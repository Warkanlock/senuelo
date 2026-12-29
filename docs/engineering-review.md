# Engineering review of the v1 implementation

The [follow-up review](adr/0008-storage-consistency.md) covers reads during rotation and ambiguous writes on existing tables. See the [current write costs](benchmarks.md#cost-of-checking-writes) before sizing a deployment. The results below describe the earlier statement changes.

The largest measured cost we could remove was PostgreSQL statement setup. The most important correctness fix was rejecting an ambiguous SQLite lookup. Both fit inside the existing adapters.

Baseline [78aca94](https://github.com/Warkanlock/senuelo/tree/78aca94). The [storage changes](https://github.com/Warkanlock/senuelo/commit/b3c7807) and [C checks](https://github.com/Warkanlock/senuelo/commit/3ec4652) preserve the [v1 bytes](../vectors/v1.json), SQL schemas, Rust signatures and C ABI. The numbers below describe local runs. See the [workloads and raw measurements](benchmarks.md#database-reads) before using them for capacity planning.

## Priorities

Impact reflects the consequence for a caller. Effort and risk refer to the proposed change. Rows are ordered by priority within each group.

| Finding | Impact | Effort | Regression risk | Decision |
| --- | --- | --- | --- | --- |
| 1. Ambiguous SQLite read | High | Low | Low | Fixed |
| 2. PostgreSQL statement setup | High | Low | Medium | Fixed |
| 3. Conflicting writers | High | Low | Low | Tested caller transaction |
| 4. SQLite overflow pages | High for dedicated stores | Low | Medium | Opt in at database creation |
| 5. Repeated SQLite compilation | Medium | Low | Low | Fixed |
| 6. Incomplete measurement checks | Medium | Low | Low | Fixed |
| 7. C output coverage | Medium | Low | Low | Fixed |
| 8. Duplicated setup and examples | Medium | Low | Low | Consolidated and tested |
| 9. Queueing and diagnosis | Workload dependent | Medium | Medium | Measure at integration |
| 10. Output allocation | Unproven | Medium | High | Retain existing API |

## Storage and correctness

**1. Ambiguous SQLite read.** [`resolve`](../crates/senuelo-sqlite/src/lib.rs) took the first matching record. `init` accepts an existing table, even one missing its primary key. Two matching rows could therefore return a value. The [regression test](../crates/senuelo-sqlite/tests/storage.rs) reproduced this behavior before the fix. `query_one` now rejects both zero and multiple matches with the same error. Valid tables still require one lookup. Owners of incompatible tables must correct their schema. A uniqueness check on read cannot repair duplicate data.

**2. PostgreSQL statement setup.** [`insert`, `resolve` and `remove`](../crates/senuelo-postgres/src/lib.rs) sent raw SQL with driver-inferred parameter types on every call. The types are always `BYTEA`. [Explicit parameter types](adr/0006-database-statements.md) remove the extra preparation exchange. Median resolve time fell from 166.64 to 85.80 µs, insert from 182.85 to 90.24 µs and remove from 167.94 to 86.32 µs. The server still parses the statements. The driver minimum rises to 0.19.13 within the existing dependency series. No lockfile change was needed.

**3. Conflicting writers.** The reference belongs to the application, so the adapter cannot prevent a stale application update. Previous [PostgreSQL tests](../crates/senuelo-postgres/tests/database.rs) exercised one writer. The new test interleaves two connections at the default read-committed isolation level. Matching the previous reference and epoch lets exactly one update succeed. The stale update affects zero rows and rolls back its inserted record. A separate test forces a uniqueness failure on the second write. The [transaction guide](wiki/Storage.md#replace-or-delete-a-field) requires rollback on either path. A conflict costs another read and a fresh seal if the application retries. Other isolation levels can report an error instead of zero rows.

**4. SQLite overflow pages.** [`init`](../crates/senuelo-sqlite/src/lib.rs) stores each fixed-width record in a `WITHOUT ROWID` table. A record exceeds the local payload limit on a 4 KiB index page. For fresh files with 4,000 records, 8 KiB pages reduced [median file size](benchmarks.md#sqlite-file-size) from 18,763,776 to 6,447,104 bytes. Larger pages can also increase the amount read or written for unrelated tables. The choice belongs to the database owner. No new schema or automatic migration.

**5. SQLite compilation.** The same [three SQL statements](../crates/senuelo-sqlite/src/lib.rs) were prepared on each call. The driver's per-connection cache lowered median resolve time from 5.08 to 4.66 µs, insert from 3.39 to 2.56 µs and remove from 2.19 to 1.71 µs. These statements can evict application statements. [Tests](../crates/senuelo-sqlite/tests/storage.rs) cover capacities of zero, one and three. The adapter never resizes the cache.

An extra token index would duplicate the existing key. SQLite `EXPLAIN QUERY PLAN` reported `SEARCH senuelo_records USING PRIMARY KEY (token=?)`. PostgreSQL 16.16 `EXPLAIN (ANALYZE, BUFFERS)` reported an index scan on `senuelo_records_pkey`, one row and three local buffer hits on a separate temporary table of 1,000 fixed-width synthetic rows after `ANALYZE`. The timing comparison excludes these plan checks.

## Maintenance and evidence

**6. Measurement quality.** The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) benchmarks reused one email and checked only the warm-up. Returning the same value for every row could pass. Both now use 1,000 distinct values, verify every pass after timing and measure insert and removal separately. The paired run checked 420,000 results including warm-ups. Collecting results retains a batch of synthetic outputs and excludes their destruction from read latency. [CI](../.github/workflows/ci.yml) reports runner times without a hardware-dependent pass threshold.

**7. C output coverage.** [The C harness](../crates/senuelo-ffi/tests/conformance.c) previously sampled only one short seal destination. It now checks null and short buffers at all three positions, unchanged bytes on failure, and untouched tails on successful opens. [The smoke script](../crates/senuelo-ffi/tests/smoke.sh) runs the four fixtures against both debug and optimized libraries. This adds a second build. The caller still owns pointer validity and disjoint buffers.

**8. Setup and documentation.** Tests and benchmarks independently checked PostgreSQL URLs, and readers had to assemble their own PostgreSQL executable. [One helper](../crates/senuelo-postgres/support/local.rs) now enforces one loopback IP for all three local tools. The [billing example](../crates/senuelo-postgres/examples/billing.rs) and six integration tests run in CI. This restriction applies only to development tools. The [Pages job](../.github/workflows/pages.yml) also runs the exact downloadable example before deployment, at the cost of one extra compile. The public project remains independent of private crates.

## Changes that need workload evidence

**9. Queueing and diagnosis.** [`resolve_with`](../crates/senuelo/src/lib.rs) calls a synchronous reader once. A shared connection can serialize callers. The single-connection benchmark cannot size a pool. Keep pooling and retry budgets at the application boundary. Measure throughput, p50 and p95 pool wait, operation duration and aggregate failure counts with 1, 4 and 16 callers before adding concurrency. Accept a larger pool only if throughput rises without worsening the application's latency target. Extra connections consume server resources. Keep one public failure and omit keys, tokens, references, values and per-row labels from metrics. Aggregation limits diagnosis of individual failures.

**10. Memory and API complexity.** [`open_record`](../crates/senuelo/src/lib.rs) handles a 1,188-byte record and a 1,024-byte slot array. [`unpack`](../crates/senuelo/src/frame.rs) returns up to 253 bytes as an owned vector. [The C binding](../crates/senuelo-ffi/src/lib.rs) copies that value once into caller memory and clears the temporary on drop. Peak memory was not measured. A caller-buffer path could save one allocation for a nonempty result, but would add lifetime and partial-output failure cases. No profile isolated that cost. Keep the existing API and require allocation counts and an end-to-end timing improvement before adding another path.

The [workspace boundaries](architecture.md) remain useful. Each adapter owns its driver's SQL and error conversion. A shared storage trait would duplicate the single callback and force unrelated connection lifetimes into the core. The C crate remains the only integration boundary that needs raw pointers.
