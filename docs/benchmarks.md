# Field protection benchmarks

On one Apple M6, sealing a 19-byte email took **4.05 µs** on `main` and **10.52 µs** with v1.0.0. Opening it took **3.49 µs** and **9.75 µs** respectively. Those are reductions of 61.5% and 64.2% in median elapsed time. Both builds used the same four-slot format.

![Time per operation across four workloads](../site/comparison.svg)

## Time per field

Each cell gives the median in microseconds across 25 runs and the range of run medians. Lower is faster. The [current measurements](../site/measurements.csv) and [v1.0.0 rerun](benchmarks-v1.csv) contain every batch mean used for this table.

| Workload | Seal | Open | Stored bytes |
| --- | ---: | ---: | ---: |
| Señuelo on `main` | 4.05 (4.03 to 4.70) | 3.49 (3.46 to 3.98) | 1,252 |
| RustCrypto, four 256-byte buffers | 3.40 (3.39 to 3.67) | 2.65 (2.63 to 3.36) | 1,184 |
| RustCrypto, one 19-byte field | 1.13 (1.12 to 1.27) | 0.36 (0.36 to 0.39) | 59 |
| ring, one 19-byte field | 0.81 (0.81 to 0.91) | 0.05 (0.05 to 0.07) | 47 |
| Señuelo v1.0.0, rerun | 10.52 (10.47 to 12.77) | 9.75 (9.71 to 12.78) | 1,252 |

The four-buffer workload uses the same RustCrypto XChaCha20-Poly1305 implementation as Señuelo. It generates four 24-byte nonces in one OS request and processes 37 bytes of prepared associated data per slot with a preloaded key. Each slot adds a 16-byte authentication tag. The check compares every one of the 1,024 recovered bytes with its expected value.

Señuelo also generates a reference, derives keys and the lookup token, positions the real value and validates the frames. The difference between the two medians was **0.65 µs per write** and **0.85 µs per read** before rounding. The harness returns all four buffers for the direct test and one allocated field for Señuelo. The difference includes copying and allocation.

Señuelo adds a 4-byte header, a 32-byte code word and a 32-byte token to the four slots. The single-field calls store a 19-byte ciphertext, a 16-byte tag and a nonce of 24 bytes for XChaCha20-Poly1305 or 12 bytes for AES-256-GCM. All sizes exclude context, indexes and database overhead.

## What changed

The [implementation decision](adr/0005-v1-performance.md) describes the v1 invariants and validation strategy. These development trials measured one change at a time using groups of five runs. Host load varied. Use the table above for the final paired comparison.

| Trial | Observation in µs | Decision |
| --- | --- | --- |
| One OS request for all random inputs | Seal fell from 10.25 to 7.07 | Keep |
| One HKDF extraction per operation | Seal fell from 7.07 to 6.28 | Keep |
| RustCrypto SHA-256, HMAC and HKDF updates | Seal fell from 6.28 to 5.16 | Keep |
| Fixed padding scan | Open took 7.99 with the original loop, 5.75 with byte selection and 4.54 with a word scan | Keep the word scan |
| RustCrypto XChaCha20-Poly1305 update | Repeated runs went from 5.11 to 4.40 for seal and 4.49 to 3.99 for open | Keep |
| Alternative optimization barrier and separate input and output buffers | Open varied from 3.84 to 3.90, close to the existing implementation | Keep the default barrier and in-place operations |
| Thin link-time optimization | Open fell from 3.93 to 3.42. Full LTO gave similar results in the final scan | Use ThinLTO |

## Which interface fits?

![Capability matrix for the three measured interfaces](../site/capabilities.svg)

The matrix covers [Señuelo's Rust interface](rust-api.md), [RustCrypto's XChaCha20-Poly1305](https://docs.rs/chacha20poly1305/0.11.0/chacha20poly1305/type.XChaCha20Poly1305.html), and [ring's AES-256-GCM interface](https://docs.rs/ring/0.17.14/ring/aead/struct.LessSafeKey.html). “App” means that the application would supply the feature itself.

- For a [known record](wiki/Use-cases.md) that needs a separate reference and four padded candidates, Señuelo supplies the format, lookup, and SQL adapters. The application supplies the decoys and the key.
- For in-place encryption or fields larger than 253 bytes, the direct interfaces allow a different buffer and storage design. The application owns nonce management, framing, and any indexes.
- None of these calls implements a search by plaintext. A search index has its own leakage profile. None of these times measures confidentiality.

## Database reads

The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) tests start a read with a code word. They time token derivation, one whole-record query and verification. They exclude connection setup and fetching the application row. Writes time the adapter call with an already sealed record or a known token.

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

The [footprint test](../crates/senuelo-sqlite/benches/footprint.rs) creates a fresh file per configuration and inserts exactly the same sealed rows into each pair in one transaction. It verifies the row count, requested page size and closed file length against the page count. The [five paired trials](sqlite-footprint.csv) gave these median file lengths in bytes.

| Protected records | 4 KiB pages | 8 KiB pages | Reduction |
| ---: | ---: | ---: | ---: |
| 1,000 | 4,694,016 | 1,613,824 | 65.6% |
| 4,000 | 18,763,776 | 6,447,104 | 65.6% |

The table uses `WITHOUT ROWID`. A 32-byte token and 1,188-byte record already exceed the 1,002-byte local payload limit on an [SQLite index B-tree page](https://www.sqlite.org/fileformat.html#b_tree_pages) with 4,096 usable bytes. With 8,192 usable bytes the limit is 2,030 bytes, enough for both columns and their record header.

For a **new, dedicated database**, try [`PRAGMA page_size = 8192`](https://www.sqlite.org/pragma.html#pragma_page_size) before the first table. This affects all tables and the amount of data moved per page. The measurements exclude customer rows, journals and other indexes. Check file size and latency with your own mix. The library leaves page size to the caller.

## How to reproduce

The [comparison harness](../crates/senuelo/benches/comparison.rs) ran on an Apple M6 with 12 logical CPUs, macOS 27.2.1 arm64 and Rust 1.93.1. The one-minute load average was 3.93. A five-run rehearsal took 1.72 seconds of wall time and 1.68 CPU seconds. Measurements used one thread. The main build used `chacha20poly1305` 0.11.0, ring 0.17.14 and the workspace release profile with ThinLTO. An application linking Señuelo sets its own release profile.

1. Use fresh keys per run. For the field workloads, use the same 19-byte email and 26-byte context. The single-field calls authenticate those context bytes directly. Señuelo binds them through the token. The four-buffer workload uses four distinct prepared blocks.
2. Rotate the four workloads between batches. Run one warm-up batch per workload and 20 timed batches of 1,000 operations each.
3. Time sealing and opening separately. Include nonce generation on writes. RustCrypto uses OS randomness. The ring test gives each nonce a unique counter suffix under a fresh key for each run. Exclude key provisioning, decoy generation and SQL.
4. Open each record once and verify every recovered value outside the timer. The `main` data cover 2,000,000 measured round trips plus 100,000 warm-ups.
5. Divide each batch duration by 1,000. Take the median of those 20 means and then the median across the 25 runs. These batch statistics do not measure tail latency.

For the paired run, we built the v1.0.0 core and lockfile with the same four workloads, adapting the harness to the earlier RustCrypto API. We alternated the two executables in five groups of five runs each, reversing the order between groups. Run IDs in the CSVs follow collection order within each build. The v1.0.0 CSV retains only the Señuelo workload. The current command collects all 25 runs in one invocation.

```sh
cargo bench --locked -p senuelo --bench comparison > /tmp/senuelo-comparison.csv
python3 scripts/benchmark-chart.py --report /tmp/senuelo-comparison.csv
python3 scripts/benchmark-chart.py --check
```

To update the graph, replace `site/measurements.csv` with the 4,000 new batch means and run `python3 scripts/benchmark-chart.py`. Review the host details, tables and site text. CI runs the harness and publishes runner-specific medians in its job summary.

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
