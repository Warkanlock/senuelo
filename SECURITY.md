# Security and upgrades

The Señuelo specification is in alpha. Use synthetic fields for interoperability testing. The [implementation review](docs/engineering-review.md) and automated checks cover specific behaviors. The protocol still awaits independent review.

## What the design covers

The [threat model](docs/threat-model.md#what-a-copy-reveals) assumes a reader has one database copy without the key. The reader may know which encrypted entries belong to a customer. The design aims to keep the field and its position private even then. [Decoys](docs/decoys.md) give the field several possible positions. The protocol claims no extra confidentiality over one padded, authenticated ciphertext.

Treat [key or service compromise](docs/threat-model.md#beyond-a-single-copy) as exposure of every field recoverable with that access. Changing the key cannot protect earlier copies made with the compromised key.

## Report a concern

Keep suspected vulnerabilities out of issues, discussions and pull requests. Use [GitHub’s private reporting form](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) if **Report a vulnerability** appears under [Security](https://github.com/Warkanlock/senuelo/security). Otherwise, [email the maintainer](mailto:hello@txxnano.anonaddy.me?subject=Se%C3%B1uelo%20security%20contact) to arrange a private channel. Include only the project name and a reply address in that first message.

In the private report, include the affected tag or Git commit, interface, operating system, expected behavior, observed result and a minimal example using synthetic data. Omit customer records, keys, tokens, database files and unredacted logs.

## Identify your build

Use [`Cargo.lock`](README.md#install) to find the Git revision of each dependency. The [tagged release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) and current development builds both use package version `1.0.0`. See [unreleased changes](CHANGELOG.md#unreleased) for v2 support and newer storage checks. On either build, validate existing schemas before use and roll back on errors.

## Upgrade the SQLite adapter

Use `v1.0.0` for SQLite. Version 0.1.0 bundled an SQLite release affected by [RUSTSEC-2026-0459](https://rustsec.org/advisories/RUSTSEC-2026-0459.html). The advisory applies when a process opens a database and a matching write-ahead log that a less trusted party could have supplied. Keep both files under trusted control.

1. Update all Señuelo dependencies to the [same release](README.md#install). Use the adapter's `senuelo_sqlite::rusqlite` import for connection types.
2. Run `cargo tree -i libsqlite3-sys`. The workspace locks version 0.39.1, which bundles SQLite 3.54.1. The affected range ends before 0.39.0.
3. Rebuild the application and commit its lockfile. Verify a synthetic record before deploying. The v1 record format and key requirements remain unchanged.

## Deployment checklist

- Keep the [master key](docs/wiki/Key-management.md) outside SQL, logs, and database backups. Keep a separate recovery copy. A new key cannot restore existing records.
- With [R1 recovery](protocol/recovery.md), pin the current manifest outside the custodian stores. Treat two released shares as the master key. Never submit a wrapping key, a release or a real recovery package in a bug report.
- Authorize the tenant and record before constructing the field context. Check the exact bytes on both read and write.
- Commit the reference and all encrypted data in one [transaction](docs/wiki/Storage.md). Read them in one consistent snapshot. Authenticate every slot before using plaintext. Never fall back to an unverified value on failure.
- Treat the wire version and decoy count as public. Avoid choosing counts from sensitive attributes. Bound packed v2 record reads at 75,781 bytes. For [separate rows](SPEC.md#108-separate-value-rows), require exactly the IDs derived from the field policy, reference, key and context.
- Keep real values and decoys out of telemetry. Clear application buffers when finished. Check timing and access logs separately from error messages.
- Restore the application references, encrypted data, field policies and matching keys together. The protocol cannot identify a replay of an entire valid snapshot.

See the [decoy guide](docs/wiki/Choosing-decoys.md) for the separate question of whether synthetic values look plausible in your application.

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
| Protocol compatibility | [Rust](crates/senuelo/src/vectors.rs) and [C](crates/senuelo-ffi/tests/conformance.c) check the [v1 fixtures](vectors/v1.json), [v1 rejection cases](SPEC.md#93-rejection-cases) and [v2 fixtures](vectors/v2.json). The [separate row tests](crates/senuelo/src/v2/rows.rs) check the derived IDs against [their own vectors](vectors/rows-v2.json). |
| Storage | [SQLite](crates/senuelo-sqlite/tests/storage.rs) and [PostgreSQL](crates/senuelo-postgres/tests/database.rs) exercise transactions, rotation, and dumps. The tests cover their synthetic records and selected storage representations. |
| Memory handling | The [core](crates/senuelo/src/lib.rs) clears its stored key and guards temporary buffers. The [C caller](crates/senuelo-ffi/include/senuelo.h) owns pointer validity, buffer lifetimes, and cleanup. |
| Distribution | [Two release builds](scripts/verify-build.sh) compare static and shared libraries on one host. The [Pages job](.github/workflows/pages.yml) checks [the exact public file list](scripts/check-docs.py) and the contents of both ZIP archives. The [kit checks](scripts/test_protocol.py) cover fixture structure, the worked example and archive reproducibility. |
