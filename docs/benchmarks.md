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

The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) measurements begin with a code word and end with the recovered email. They include token derivation, one query, and verification. They exclude loading the customer row, opening a connection, and inserting test data.

| Adapter | Five run medians in µs | Median in µs |
| --- | --- | ---: |
| SQLite 3.54.1 in memory | 4.86, 4.92, 4.91, 4.92, 4.91 | 4.91 |
| PostgreSQL 16.16 over loopback | 158.75, 162.19, 163.28, 162.31, 162.19 | 162.19 |

One caller used one connection to read 1,000 preloaded rows in sequence, with a 28-byte context per row. PostgreSQL ran in a local container with a temporary table. SQLite ran in the same process. Network, concurrency, and storage choices can dominate these numbers. Measure your deployment separately.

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

For the database comparison, start a [disposable local PostgreSQL instance](../CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`. Each command performs one warm-up and 20 measured passes.

```sh
for run in 1 2 3 4 5; do
  cargo bench --locked -p senuelo-sqlite --bench resolve
  cargo bench --locked -p senuelo-postgres --bench resolve
done
```

Run `cargo bench --locked -p senuelo --bench operations` to isolate token derivation and repeated reads of a single record.
