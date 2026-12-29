# Security and upgrades

The Señuelo specification is in alpha. Use synthetic fields for interoperability testing. This release has received an implementation review and automated checks. Independent review of the protocol and its use in your application remains open.

## Upgrade the SQLite adapter

Use `v1.0.0` for SQLite. Version 0.1.0 bundled an SQLite release affected by [RUSTSEC-2026-0459](https://rustsec.org/advisories/RUSTSEC-2026-0459.html). The advisory applies when a process opens a database and a matching write-ahead log that a less trusted party could have supplied. Keep both files under trusted control.

1. Update all Señuelo dependencies to the [same release](README.md#install). Use the adapter's `senuelo_sqlite::rusqlite` import for connection types.
2. Run `cargo tree -i libsqlite3-sys`. The workspace locks version 0.39.1, which bundles SQLite 3.54.1. The affected range ends before 0.39.0.
3. Rebuild the application and commit its lockfile. Verify a synthetic record before deploying. The v1 record format and key requirements remain unchanged.

## Deployment checklist

- Keep the [master key](docs/wiki/Key-management.md) outside SQL, logs, and database backups. Keep a separate recovery copy. A new key cannot restore existing records.
- Authorize the tenant and record before constructing the field context. Check the exact bytes on both read and write.
- Use one [transaction](docs/wiki/Storage.md) for both rows. Verify all four slots before using plaintext. Never fall back to an unverified value on failure.
- Keep real values and decoys out of telemetry. Clear application buffers when finished. Check timing and access logs separately from error messages.
- Restore both tables and the matching key epoch together. The protocol cannot identify a replay of an entire valid snapshot.

The [threat model](docs/threat-model.md) lists what a database reader can observe. The [decoy guide](docs/wiki/Choosing-decoys.md) separates the encrypted format from assumptions about a population.

## Check a build

The [CI workflow](.github/workflows/ci.yml) scans the workspace, fuzz and public example lockfiles. To run the same checks from the repository root, use RustSec's `cargo-audit`.

```sh
cargo install cargo-audit --locked --version 0.23.0
cargo audit --deny warnings
cargo audit --deny warnings --no-fetch --file fuzz/Cargo.lock
cargo audit --deny warnings --no-fetch --file site/verify-email/Cargo.lock
```

A clean result covers advisories in the database at the time of the scan. It says nothing about undisclosed problems or your own data pipeline.

| Check | Evidence and scope |
| --- | --- |
| Protocol compatibility | [Rust](crates/senuelo/src/vectors.rs) and [C](crates/senuelo-ffi/tests/conformance.c) check four independent fixtures and the eight rejection cases. The C checks also require unchanged output on error. |
| Storage | [SQLite](crates/senuelo-sqlite/tests/storage.rs) and [PostgreSQL](crates/senuelo-postgres/tests/database.rs) exercise transactions, rotation, and dumps. The tests cover their synthetic records and selected storage representations. |
| Memory handling | The [core](crates/senuelo/src/lib.rs) clears its stored key and guards temporary buffers. The [C caller](crates/senuelo-ffi/include/senuelo.h) owns pointer validity, buffer lifetimes, and cleanup. |
| Distribution | [Two release builds](scripts/verify-build.sh) compare static and shared libraries on one host. The [Pages job](.github/workflows/pages.yml) checks [the exact list of ten public files](scripts/check-docs.py) and compares all five files in `verify-email.zip` with their sources byte for byte. |

## Report a concern

Contact the repository owner privately. Include the tag, operating system, affected interface, and a minimal example with synthetic data. Omit customer data, keys, tokens, logs containing secrets, and database files.
