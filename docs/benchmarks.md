# Field protection benchmarks

For a 19-byte email already in memory, the two direct encryption calls took less time. They each protected one value. Señuelo also created a code word, derived a token, and processed four padded slots. An application that only needs one authenticated ciphertext can skip that work.

![Time per field for three Rust interfaces](../site/comparison.svg)

## Time per field

These figures are microseconds per operation. Each cell shows the median of five runs followed by the lowest and highest run medians. Lower is faster.

| Rust interface | Seal | Open | Stored bytes in this example |
| --- | ---: | ---: | ---: |
| Señuelo 1.0.0 | 13.13 (12.53 to 13.33) | 12.89 (12.12 to 13.27) | 1,252 |
| RustCrypto `chacha20poly1305` 0.10.1 | 1.44 (1.40 to 1.50) | 0.54 (0.50 to 0.58) | 59 |
| ring 0.17.14 | 0.93 (0.90 to 0.94) | 0.07 (0.06 to 0.08) | 47 |

Señuelo stores a 32-byte code word, a 32-byte token, and a 1,188-byte record. The direct calls store the 19-byte ciphertext, a 16-byte tag, and the nonce. The nonce occupies 24 bytes with XChaCha20-Poly1305 and 12 with AES-256-GCM. These totals exclude public context, indexes, and database overhead. The direct ciphertext lengths vary with the input.

## Which interface fits?

![Capability matrix for the three measured interfaces](../site/capabilities.svg)

The matrix covers [Señuelo's Rust interface](rust-api.md), [RustCrypto's XChaCha20-Poly1305](https://docs.rs/chacha20poly1305/0.10.1/chacha20poly1305/type.XChaCha20Poly1305.html), and [ring's AES-256-GCM interface](https://docs.rs/ring/0.17.14/ring/aead/struct.LessSafeKey.html). “App” means that the application would supply the feature itself.

- For a [known record](wiki/Use-cases.md) that needs a separate reference and four padded candidates, Señuelo supplies the format, lookup, and SQL adapters. The application supplies the decoys and the key.
- For in-place encryption or fields larger than 253 bytes, the direct interfaces allow a different buffer and storage design. The application owns nonce management, framing, and any indexes.
- None of these calls implements a search by plaintext. A search index has its own leakage profile. None of these times measures confidentiality.

## Database reads

The [SQLite](../crates/senuelo-sqlite/benches/resolve.rs) and [PostgreSQL](../crates/senuelo-postgres/benches/resolve.rs) measurements begin with a code word and end with the recovered email. They include token derivation, one query, and verification. They exclude loading the customer row, opening a connection, and inserting test data.

| Adapter | Five run medians in µs | Median in µs |
| --- | --- | ---: |
| SQLite 3.54.1 in memory | 16.43, 19.20, 13.26, 13.90, 11.73 | 13.90 |
| PostgreSQL 16.16 over loopback | 319.13, 318.32, 360.36, 247.17, 312.56 | 318.32 |

One caller used one connection to read 1,000 preloaded rows in sequence, with a 28-byte context per row. PostgreSQL ran in a local container with a temporary table. SQLite ran in the same process. Network, concurrency, and storage choices can dominate these numbers. Measure your deployment separately.

## How to reproduce

The [comparison harness](../crates/senuelo/benches/comparison.rs) ran on an Apple M6 with 12 logical CPUs, macOS 27.2.1 arm64, and Rust 1.93.1. The one-minute load average was 5.51 before the run. A separate rehearsal consumed 2.56 CPU seconds over 2.71 seconds of elapsed time. The harness uses a single thread. This measures local operation cost without profiling individual instructions.

1. Use fresh keys per run, the same 19-byte email, and a 26-byte context. The direct calls authenticate those context bytes as associated data. Señuelo binds them through the lookup token.
2. Rotate the order of the three profiles between batches. Run one warm-up batch per profile, then 20 timed batches of 1,000 fields. Repeat five times.
3. Time sealing and opening separately. Include nonce generation on writes. RustCrypto uses an OS nonce. The ring benchmark gives each nonce a unique counter suffix under each fresh key. Both direct calls copy input into owned buffers. Señuelo receives three prepared decoys. Exclude key provisioning, decoy generation, and SQL.
4. Open every sealed record exactly once. Check every recovered value against the input outside the timer. The run stops on the first error. The recorded run verified 300,000 measured round trips and 15,000 warm-ups.
5. Divide each batch duration by 1,000. Take the median of those 20 means, then the median of the five run medians. These are batch statistics. They do not measure tail latency.

From the repository root, run the following commands. The saved [raw CSV](../site/measurements.csv) contains 600 batch means. A new local run will have different timings.

```sh
cargo bench --locked -p senuelo --bench comparison > /tmp/senuelo-comparison.csv
python3 scripts/benchmark-chart.py --check
```

To refresh the chart, replace `site/measurements.csv` with the new CSV and run `python3 scripts/benchmark-chart.py`. Review the host details and summary tables before committing the results.

For the database comparison, start a [disposable local PostgreSQL instance](../CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`. Each command performs one warm-up and 20 measured passes.

```sh
for run in 1 2 3 4 5; do
  cargo bench --locked -p senuelo-sqlite --bench resolve
  cargo bench --locked -p senuelo-postgres --bench resolve
done
```

Run `cargo bench --locked -p senuelo --bench operations` to isolate token derivation and repeated reads of a single record.
