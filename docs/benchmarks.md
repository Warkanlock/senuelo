# Field protection benchmarks

For a field you locate by ID, choose a [decoy count](#decoy-counts) and compare [packed records with separate rows](#separate-value-rows-in-sqlite) at that count. A [historical comparison](#fixed-count-records-and-direct-encryption) shows how much work the fixed-count writer added over direct encryption. Timings measure cost per field. They give no measure of confidentiality.

The v2 tables report microseconds per field and bytes of storage for the stated decoy count. The Rust count comparison runs in memory on an Apple M6 with macOS 27.2.1. The SQLite comparison also includes database size in KiB. Check the workload and run ranges under each table before comparing results. The [fixed-count comparison](#fixed-count-records-and-direct-encryption) covers v1.

## Decoy counts

With three decoys, storing a packed record, reference and lookup token takes **1,253 bytes**. Moving to seven decoys doubles the number of slots from four to eight. The extra **1,184 bytes** per field add up to 1.184 GB per million fields before database overhead. [Compare the measured counts](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs).

Choose [1 to 255 decoys](../SPEC.md#10-configurable-records). Each extra decoy adds 296 bytes to a packed record or 328 bytes to the [separate layout](#separate-value-rows-in-sqlite) including a 32-byte row ID. Both layouts encrypt and verify one more slot. The count is public. Choose a common count for records that should have the same length.

The [packed totals](../SPEC.md#101-public-header-and-size) include a 32-byte reference and a 32-byte lookup token. They exclude application metadata, indexes and database overhead. The fixed-count format in the comparison always uses three decoys. It omits the one-byte count.

| Format | Decoys | Record (B) | Stored (B) | Seal (µs) | Open (µs) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Configurable | 1 | 597 | 661 | 5.96 (4.73 to 10.98) | 2.74 (2.58 to 6.81) |
| Configurable | 3 | 1,189 | 1,253 | 8.08 (6.74 to 20.15) | 5.20 (4.52 to 11.27) |
| Configurable | 7 | 2,373 | 2,437 | 13.78 (10.64 to 33.16) | 11.81 (8.54 to 18.66) |
| Configurable | 15 | 4,741 | 4,805 | 24.17 (18.48 to 48.46) | 22.50 (17.61 to 43.01) |
| Configurable | 31 | 9,477 | 9,541 | 47.14 (36.53 to 118.11) | 45.95 (36.07 to 76.17) |
| Configurable | 63 | 18,949 | 19,013 | 81.84 (68.91 to 227.17) | 87.24 (68.70 to 177.95) |
| Configurable | 127 | 37,893 | 37,957 | 175.52 (137.51 to 435.65) | 176.90 (141.44 to 436.87) |
| Configurable | 255 | 75,781 | 75,845 | 347.56 (281.09 to 794.60) | 372.65 (281.67 to 843.54) |
| Fixed-count | 3 | 1,188 | 1,252 | 6.51 (4.81 to 18.21) | 6.05 (4.40 to 13.12) |

Each time is the median of nine run medians in microseconds, with the lowest and highest run medians in parentheses. The [Rust benchmark](../crates/senuelo/benches/counts.rs) collected all [729 batches](../site/decoy-counts.csv) on an Apple M6, macOS 27.2.1 arm64, Rust 1.93.1, with the workspace release profile and ThinLTO. The host was busy. Its one-minute load average went from 34.69 to 39.50 across 12 logical CPUs. At three decoys the ranges overlap for both operations. These timings cannot establish a speed difference between the fixed-count and configurable formats.

The [configurable read and write loops](../crates/senuelo/src/v2.rs) process every slot. In a separate two-second macOS `sample` profile with symbols retained, 840 of 1,627 samples landed in stream cipher processing and 290 in Poly1305 block processing. That profile covers the full count sweep. The table excludes the profiling run.

### Reproduce the count comparison

1. Use one thread with a fresh key per run. Each profile uses the same 19-byte email, 26-byte context and the first required number of distinct, prebuilt 19-byte decoys.
2. Warm up each profile with 128 writes and reads. Rotate the order after each batch. Every profile occupies each of the nine positions once per run.
3. Time 128 seals with fresh randomness, then 128 opens of those records. These calls include allocation and key derivation. They exclude key setup, decoy generation, SQL, network and disk. A database lookup and any transaction costs come on top of the in-memory operation.
4. Check every returned field, token and length outside the timers. Stop on any failure. All 93,312 measured round trips and 10,368 warm-ups passed.
5. Divide each batch duration in nanoseconds by 128. Take the median of nine batch means per run, then report the median and range across nine runs. Batch averages do not estimate tail latency.

```sh
cargo bench --locked -p senuelo --bench counts > /tmp/senuelo-counts.csv
python3 scripts/decoy-costs.py --report /tmp/senuelo-counts.csv
python3 scripts/decoy-costs.py --check
```

The report summarizes a fresh run. The check compares both published tables with the checked-in CSV. To refresh them, replace `site/decoy-counts.csv`, run `python3 scripts/decoy-costs.py --write` and review the host details and interpretation. The site build reads the same data and checks both tables.

## Separate value rows in SQLite

Do you want one indexed row per field or one per encrypted slot? The [separate layout](../SPEC.md#108-separate-value-rows) removes an explicit grouping from the stored columns. The application does more work on every read. The [raw measurements](../site/value-rows.csv) cover one connection to SQLite 3.54.1 in memory on an Apple M6, macOS 27.2.1 arm64, Rust 1.93.1 in the bench profile.

| Decoys | Fields | Layout | Write (µs) | Read (µs) | Delete (µs) | Database (KiB) |
| ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 1 | 512 | Packed | 9.15 | 3.42 | 7.47 | 468 |
| 1 | 512 | Separate | 9.61 | 6.23 | 8.79 | 456 |
| 3 | 512 | Packed | 12.42 | 6.89 | 10.67 | 2,404 |
| 3 | 512 | Separate | 15.12 | 9.84 | 14.34 | 856 |
| 7 | 512 | Packed | 15.82 | 12.44 | 18.80 | 2,400 |
| 7 | 512 | Separate | 24.50 | 16.15 | 24.98 | 1,636 |
| 31 | 256 | Packed | 49.72 | 43.31 | 49.53 | 3,260 |
| 31 | 256 | Separate | 88.00 | 63.81 | 109.81 | 3,192 |
| 255 | 32 | Packed | 281.89 | 304.88 | 314.41 | 2,464 |
| 255 | 32 | Separate | 731.89 | 530.21 | 716.88 | 3,172 |

At three decoys the binary data grows from 1,253 to 1,344 bytes per field. The allocated SQLite database was smaller with separate rows in this run. Page allocation, overflow and indexes can dominate the byte calculation. With 255 decoys the separate table used more pages. Benchmark your own data and page size before committing to a layout.

The [benchmark](../crates/senuelo-sqlite/benches/rows.rs) alternates which layout runs first across five pairs. Each starts with a fresh database, 4 KiB pages and the default statement cache. Both use the same key, context, 19-byte value and decoy inputs per field with independent randomness. Each transaction includes the application row. A write seals and inserts, a read fetches and verifies, and a deletion verifies and removes the rows with a conditional reference change. Keys, decoy generation, setup and durable I/O are excluded. Reads include one warm-up and seven timed passes. Each value is checked after the clock stops. The table shows medians across runs, using one mean per operation for writes and deletes, and the median pass mean for reads. The last column uses SQLite page count × page size after insertion. The two largest cases cap the workload at 8,192 slots per pass.

```sh
cargo bench --locked --quiet -p senuelo-sqlite --bench rows > /tmp/senuelo-rows.csv
python3 scripts/decoy-costs.py --rows --report /tmp/senuelo-rows.csv
```

## Fixed-count records and direct encryption

The [workload comparison](https://blog.ignaciobrasca.com/senuelo/guides.html#workloads) measured the fixed-count writer and reader with three decoys. The host load and batch sizes differ from the count sweep. Compare values within each table.

![Time per operation across four workloads](../site/comparison.svg)

### Time per field

Each cell gives the median in microseconds across 25 runs and the range of run medians. Lower is faster. The [workload measurements](../site/measurements.csv) and [v1.0.0 rerun](benchmarks-v1.csv) contain every batch mean used for this table.

| Workload | Seal | Open | Stored bytes |
| --- | ---: | ---: | ---: |
| Señuelo, fixed count | 3.67 (3.64 to 4.12) | 3.37 (3.35 to 3.60) | 1,252 |
| RustCrypto, four 256-byte buffers | 3.31 (3.27 to 3.66) | 2.57 (2.56 to 2.80) | 1,184 |
| RustCrypto, one 19-byte field | 1.08 (1.08 to 1.20) | 0.35 (0.34 to 0.39) | 59 |
| ring, one 19-byte field | 0.78 (0.77 to 0.87) | 0.04 (0.04 to 0.05) | 47 |
| Señuelo v1.0.0, rerun | 10.52 (10.47 to 12.77) | 9.75 (9.71 to 12.78) | 1,252 |

The four-buffer workload uses the same RustCrypto XChaCha20-Poly1305 implementation as Señuelo. It generates four 24-byte nonces in one OS request and processes 37 bytes of prepared associated data per slot with a preloaded key. Each slot adds a 16-byte authentication tag. The check compares every one of the 1,024 recovered bytes with its expected value.

Señuelo also generates a reference, derives keys and the lookup token, positions the real value and validates the frames. The difference between the two medians was **0.36 µs per write** and **0.80 µs per read** before rounding. The harness returns all four buffers for the direct test and one allocated field for Señuelo. The difference includes copying and allocation.

The fixed-count writer adds a 4-byte header, a 32-byte code word and a 32-byte token to the four slots. The single-field calls store a 19-byte ciphertext, a 16-byte tag and a nonce of 24 bytes for XChaCha20-Poly1305 or 12 bytes for AES-256-GCM. All sizes exclude context, indexes and database overhead.

## What changed

The [implementation decision](adr/0005-v1-performance.md) describes the fixed-count format and its validation strategy. These development trials measured one change at a time using groups of five runs. Host load varied. The table above reports a separate run after the changes.

| Trial | Observation in µs | Decision |
| --- | --- | --- |
| One OS request for all random inputs | Seal fell from 10.25 to 7.07 | Keep |
| One HKDF extraction per operation | Seal fell from 7.07 to 6.28 | Keep |
| RustCrypto SHA-256, HMAC and HKDF updates | Seal fell from 6.28 to 5.16 | Keep |
| Fixed padding scan | Open took 7.99 with the original loop, 5.75 with byte selection and 4.54 with a word scan | Keep the word scan |
| RustCrypto XChaCha20-Poly1305 update | Repeated runs went from 5.11 to 4.40 for seal and 4.49 to 3.99 for open | Keep |
| Alternative optimization barrier and separate input and output buffers | Open varied from 3.84 to 3.90, close to the existing implementation | Keep the default barrier and in-place operations |
| Thin link-time optimization | Open fell from 3.93 to 3.42. Full LTO gave similar results in the final scan | Use ThinLTO |

## In-place writes

This comparison covers only the fixed-count APIs. The [operations benchmark](../crates/senuelo/benches/operations.rs) ran five pairs of release executables, alternating the order of the earlier writer (`206c765`) and the shared writer. Each operation used one warm-up and 20 batches of 1,000 calls. The table gives each run median in nanoseconds per call.

| Writer | Run 1 | Run 2 | Run 3 | Run 4 | Run 5 | Median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous `seal` | 4252.8 | 4112.0 | 4090.0 | 4093.6 | 4080.4 | 4093.6 |
| Shared `seal` | 3877.8 | 3814.6 | 3785.7 | 3779.8 | 3803.2 | 3803.2 |
| Shared `seal_in_place` | 3888.4 | 3804.5 | 3771.5 | 3797.2 | 3745.6 | 3797.2 |

The shared writer encrypts each payload directly in its final slot. Both measured entry points use it. The in-place test includes copying the email into a reused buffer. Its median is within 0.2% of the ordinary write. Choose it for buffer reuse. The [decision](adr/0007-in-place-writes.md) details the failure contract.

## Which interface fits?

![Capability matrix for the three measured interfaces](../site/capabilities.svg)

The matrix covers [Señuelo's Rust interface](rust-api.md), [RustCrypto's XChaCha20-Poly1305](https://docs.rs/chacha20poly1305/0.11.0/chacha20poly1305/type.XChaCha20Poly1305.html), and [ring's AES-256-GCM interface](https://docs.rs/ring/0.17.14/ring/aead/struct.LessSafeKey.html). “App” means that the application would supply the feature itself.

- For a [known record](wiki/Use-cases.md) that needs a separate reference and decoys, Señuelo supplies the format, lookup and SQL adapters. The application supplies the key and can [generate](decoys.md#automatic-decoys) or supply the decoys.
- For [in-place writes](rust-api.md#in-place-encryption-on-main), allocate the exact record length for the chosen count. The fixed-count benchmark uses a 1,188-byte buffer. For fields larger than 253 bytes, the direct interfaces allow a different buffer and storage design. The application owns nonce management, framing and indexes.
- None of these calls implements a search by plaintext. A search index has its own leakage profile. None of these times measures confidentiality.

## Database reads

The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) tests start with a code word for a fixed-count record. They time token derivation, one whole-record query and verification. They exclude connection setup and fetching the application row. Writes time the adapter call with an already sealed record or a known token.

### Cost of checking writes

The [write checks](adr/0008-storage-consistency.md) prevent an ambiguous removal from deleting two records before returning an error. Both adapters also reject inserts without a unique token key. PostgreSQL checks the index and any inherited tables within the same statement, preserving the database error on duplicate inserts. That check added **65 µs per insert** and **55 µs per removal** on this host. SQLite spent **0.61 µs** more per removal checking for a second match.

| Operation | [`f12a890`](https://github.com/Warkanlock/senuelo/commit/f12a890), µs | With checks, µs | Change |
| --- | ---: | ---: | ---: |
| PostgreSQL resolve | 82.43 | 82.75 | +0.4% |
| PostgreSQL insert | 83.61 | 148.60 | +77.7% |
| PostgreSQL remove | 83.52 | 138.96 | +66.4% |
| SQLite resolve | 4.43 | 4.44 | +0.2% |
| SQLite insert | 2.34 | 2.34 | −0.4% |
| SQLite remove | 1.65 | 2.27 | +37.0% |

The [40 run summaries](adapter-write-checks.csv) cover ten pairs per engine on the M6 using the workload below. Each cell uses the median of ten runs. Changes use unrounded medians. The read query stayed the same in both adapters. Differences below 1% are within the variation between runs. This workload excludes opening a snapshot, reading the application row and waiting on concurrent writers.

To repeat the test, build each adapter's `resolve` benchmark in release mode with `cargo bench --locked --bench resolve --no-run` in separate worktrees for `f12a890` and the revised adapters. For each engine run the binaries back to back ten times, with the baseline first on odd pairs. Keep the same local PostgreSQL server for all pairs.

### Earlier statement optimizations

These measurements predate the write checks. The table isolates the changes in [statement handling](adr/0006-database-statements.md).

| Engine and operation | Before, µs | After, µs | Less time |
| --- | ---: | ---: | ---: |
| PostgreSQL resolve | 166.64 | 85.80 | 48.5% |
| PostgreSQL insert | 182.85 | 90.24 | 50.6% |
| PostgreSQL remove | 167.94 | 86.32 | 48.6% |
| SQLite resolve | 5.08 | 4.66 | 8.3% |
| SQLite insert | 3.39 | 2.56 | 24.4% |
| SQLite remove | 2.19 | 1.71 | 21.8% |

The [20 run summaries](adapter-measurements.csv) record nanoseconds per operation in execution order. Each column above uses the median of five runs. Percentages use unrounded medians. The [adapter changes](adr/0006-database-statements.md) compare [78aca94](https://github.com/Warkanlock/senuelo/commit/78aca94) with [b3c7807](https://github.com/Warkanlock/senuelo/commit/b3c7807) on the same M6 and release profile as the field test. Both versions used the updated benchmark workload. Run order alternated between pairs.

Each process used one connection, autocommit and 1,000 distinct 19-byte emails with 28-byte contexts. It timed one insertion pass, warmed up once, timed 20 read passes, then timed one removal pass. Each write result is a batch mean. Each read result is the median of the 20 batch means. The harness compared every returned email with its input outside the timer, including all warm-ups.

SQLite 3.54.1 ran in memory. PostgreSQL 16.16 ran over loopback in a local container with temporary storage and a temporary table. The harness ran `ANALYZE` after loading that table. These numbers exclude durable disk flushes and tell us little about queueing, network latency or concurrent writers.

## SQLite file size

The [fixed-count footprint test](../crates/senuelo-sqlite/benches/footprint.rs) creates a fresh file per configuration and inserts exactly the same sealed rows into each pair in one transaction. It verifies the row count, requested page size and closed file length against the page count. The [five paired trials](sqlite-footprint.csv) gave these median file lengths in bytes.

| Protected records | 4 KiB pages | 8 KiB pages | Reduction |
| ---: | ---: | ---: | ---: |
| 1,000 | 4,694,016 | 1,613,824 | 65.6% |
| 4,000 | 18,763,776 | 6,447,104 | 65.6% |

The table uses `WITHOUT ROWID`. A 32-byte token and 1,188-byte record already exceed the 1,002-byte local payload limit on an [SQLite index B-tree page](https://www.sqlite.org/fileformat.html#b_tree_pages) with 4,096 usable bytes. With 8,192 usable bytes the limit is 2,030 bytes, enough for both columns and their record header.

For a **new, dedicated database**, try [`PRAGMA page_size = 8192`](https://www.sqlite.org/pragma.html#pragma_page_size) before the first table. This affects all tables and the amount of data moved per page. The measurements exclude customer rows, journals and other indexes. Check file size and latency with your own mix. The library leaves page size to the caller.

## How to reproduce

The [comparison harness](../crates/senuelo/benches/comparison.rs) ran on an Apple M6 with 12 logical CPUs, macOS 27.2.1 arm64 and Rust 1.93.1. Measurements used one thread. The main build used `chacha20poly1305` 0.11.0, ring 0.17.14 and the workspace release profile with ThinLTO. An application linking Señuelo sets its own release profile.

1. Use fresh keys per run. For the field workloads, use the same 19-byte email and 26-byte context. The single-field calls authenticate those context bytes directly. Señuelo binds them through the token. The four-buffer workload uses four distinct prepared blocks.
2. Rotate the four workloads between batches. Run one warm-up batch per workload and 20 timed batches of 1,000 operations each.
3. Time sealing and opening separately. Include nonce generation on writes. RustCrypto uses OS randomness. The ring test gives each nonce a unique counter suffix under a fresh key for each run. Exclude key provisioning, decoy generation and SQL.
4. Open each record once and verify every recovered value outside the timer. The `main` data cover 2,000,000 measured round trips plus 100,000 warm-ups.
5. Divide each batch duration by 1,000. Take the median of those 20 means and then the median across the 25 runs. These batch statistics do not measure tail latency.

The `v1.0.0` row comes from a separate, earlier run on the same host with the tagged core and lockfile. That harness used the earlier RustCrypto API. Compare the two releases as historical measurements. Only the four other workloads ran together.

```sh
cargo bench --locked -p senuelo --bench comparison > /tmp/senuelo-comparison.csv
python3 scripts/benchmark-chart.py --report /tmp/senuelo-comparison.csv
python3 scripts/benchmark-chart.py --check
```

To update the graph, replace `site/measurements.csv` with the comparison output and run `python3 scripts/benchmark-chart.py`. Review the host details, tables and site text. On pushes to `main`, CI runs the harness and publishes runner-specific medians in its job summary.

For the database comparison, start a [disposable local PostgreSQL instance](../CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`. Keep the instance running until the loop finishes. The footprint test uses its own temporary SQLite files.

```sh
cargo bench --locked --quiet -p senuelo-sqlite --bench footprint
for run in 1 2 3 4 5; do
  cargo bench --locked -p senuelo-sqlite --bench resolve
  cargo bench --locked -p senuelo-postgres --bench resolve
done
```

For a paired rerun, use separate worktrees at `78aca94` and `b3c7807`. Copy both `benches/resolve.rs` files and `crates/senuelo-postgres/support/local.rs` from the newer tree to the same paths in the older tree. Build each benchmark with `--no-run` in both trees before collecting results. Run SQLite and PostgreSQL once for each tree per pair, starting with the older tree on odd pairs.

Run `cargo bench --locked -p senuelo --bench operations` to isolate token derivation and repeated reads of a single record.
