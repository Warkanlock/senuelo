# Contributing to Señuelo

Read the [architecture guide](docs/architecture.md) and [specification](SPEC.md) before changing behavior. Keep code, comments and documentation in English.

## Local checks

Install Git, rustup, a C11 compiler, Python 3, the SQLite command line client and ShellCheck. The [toolchain file](rust-toolchain.toml) pins Rust. Run these commands in the repository root.

```sh
cargo fmt --all -- --check
cargo fmt --manifest-path fuzz/Cargo.toml -- --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
cargo doc --locked --workspace --no-deps
shellcheck crates/senuelo-ffi/tests/smoke.sh scripts/verify-build.sh
./crates/senuelo-ffi/tests/smoke.sh
./scripts/verify-build.sh
```

The SQLite suite invokes `sqlite3 .dump`, restores the export and checks database and WAL bytes. The Rust and C checks use the same [v1 fixtures](vectors/v1.json). Their expected records came from a separate implementation using Python cryptography 46.0.5, HMAC-SHA-256 and PyNaCl 1.6.2. Do not regenerate them with the code under test.

The [build check](scripts/verify-build.sh) fetches locked dependencies and runs two frozen release builds in empty target directories. It compares the C static and shared libraries byte for byte and prints SHA-256 digests. This tests repeatability in one checkout with the same compiler, linker and platform. Compiler versions, source paths, SDKs and signing can change the output on another host.

### PostgreSQL

Use an isolated local PostgreSQL 16 instance and a matching or newer `pg_dump`. The test role must have permission to create temporary test databases. Tests accept a single loopback IP and create and drop their own databases. Use disposable credentials only.

```sh
docker run --name senuelo-test --rm -d -p 127.0.0.1:55432:5432 \
  -e POSTGRES_PASSWORD=local-test-only postgres:16-alpine
export SENUELO_POSTGRES_URL=postgresql://postgres:local-test-only@127.0.0.1:55432/postgres
until docker exec senuelo-test pg_isready -U postgres -h 127.0.0.1; do sleep 1; done
cargo test --locked -p senuelo-postgres --test database -- --ignored
docker stop senuelo-test
```

### Codec tests

The public record decoder and private plaintext frame decoder have separate fuzz targets. The frame target checks that generated valid inputs round-trip.

```sh
rustup toolchain install nightly-2026-02-12 --profile minimal
cargo install cargo-fuzz --version 0.13.2 --locked
cargo +nightly-2026-02-12 fuzz run record -- -runs=10000 -max_len=1280 -len_control=0
cargo +nightly-2026-02-12 fuzz run slots -- -runs=10000 -max_len=1024 -len_control=0
```

## Pull requests

Propose specification changes before code. Add a decision record under `docs/adr/` when there is a tradeoff. Include independently produced fixtures for new wire behavior. If the implementation disagrees with the specification, correct the implementation.

Use the title format `<Domain affected>: <concise change>`. Limit the change to 50 characters. Wrap filenames, directories, packages, actions, commands, functions and variables in backticks.

> CI: Run `cargo test` on pull requests

State what changed, link the relevant specification or decision record and list the checks run.
