# Changes

The [alpha specification](SPEC.md) defines the v1 and v2 record formats. Software releases and wire versions have separate identifiers. [Check current setup and compatibility](README.md#getting-started).

## CLI 1.0.0-alpha.2

- [Download the CLI](cmd/senuelo/#install) for macOS or Linux on ARM64 or x86_64. The installer leaves an existing binary in place. Move it aside before upgrading.
- Use `spawn` to generate decoys or `seal-v2` to supply 1 to 255 files. `open` reads both v1 and v2 records. The original `seal` command still writes v1.
- Rehearse [two-of-three key recovery](cmd/senuelo/#recover-a-key-with-two-custodians) with `backup`, `release` and `restore`.

## CLI 1.0.0-alpha.1

- [Install the standalone command](cmd/senuelo/#install) on macOS or Linux. The CLI release is separate from the v1.0.0 library release.
- Run `senuelo demo` to encrypt and recover a sample token in memory. Use `senuelo --version` to check the installed version.

## Unreleased

- Run the [pickup workflow](https://blog.ignaciobrasca.com/senuelo/#when) in the browser or with Node.js. Edit the queue message, reject extra fields and retry a lookup after a wrong ID or missing row. Follow order 84 from the [field demo](https://blog.ignaciobrasca.com/senuelo/#demo) into the five guide exercises. The specification links directly to the current format, separate rows and the interactive sample.
- Share a guide by its own address, such as [key recovery](https://blog.ignaciobrasca.com/senuelo/recover-a-key.html) or [PostgreSQL permissions](https://blog.ignaciobrasca.com/senuelo/postgresql-permissions.html). Links into `guides.html` still work.

Changes since [`v1.0.0`](https://github.com/Warkanlock/senuelo/compare/v1.0.0...main) retain the v1 test vectors and C ABI. Existing records need no conversion. [Pin one revision](README.md#install) for the core and adapters.

### Command, bindings and protocol

- The CLI explains a mistyped command and exits with status 2 before it reads any file. It never repeats the input. Failed operations keep status 1 and the message `field operation failed`.

- [Automatic decoys](docs/decoys.md#automatic-decoys) let a writer seal one value with a public count and a profile. Rust, JavaScript, Python, C and the source CLI support the same profiles. Existing readers and storage formats work unchanged.

- [R1 recovery](protocol/recovery.md) lets two of three custodians restore an existing master key. Run the [SQLite drill](crates/senuelo-recovery/examples/stores.rs) or use `backup`, `release` and `restore` in the [source CLI](cmd/senuelo/#recover-a-key-with-two-custodians).
- [Wire format v2](SPEC.md#10-configurable-records) supports 1 to 255 application-supplied decoys. Existing writes still produce v1. [Compare measured costs](docs/benchmarks.md#decoy-counts).
- Rust, C, Python, JavaScript and the source CLI read both versions. SQLite and PostgreSQL store packed v2 records in a separate table. See the [transactional SQLite migration](crates/senuelo-sqlite/examples/migrate_v2.rs).
- [V2 fixtures](vectors/v2.json) include a rejected position draw, empty and full-length inputs and a variable number of decoys.

- The [Unix command](cmd/senuelo/) generates a key and seals or opens a synthetic field in raw files.
- The [Python binding](bindings/python/) calls the existing C ABI with `ctypes`. A test exchanges binary fields with the command in both directions.
- The [public specification](https://blog.ignaciobrasca.com/senuelo/spec/) includes a [worked example](https://blog.ignaciobrasca.com/senuelo/spec/#92-worked-example), storage rules, failure behavior and a conformance checklist. Press `/` to search the text.
- The [offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip) packages the same reference documents, SQLite and PostgreSQL integration examples, v1 and v2 fixtures, separate row IDs and the R1 recovery fixture. It needs no Rust toolchain.
- The [homepage demo](https://blog.ignaciobrasca.com/senuelo/#demo) uses separate v2 rows to compare a recovered field with a database copy. In [Choose decoys](https://blog.ignaciobrasca.com/senuelo/guides.html#sample), change the count to compare storage costs for both v2 layouts. The [JavaScript module](site/src/sdk/) supports both versions and separate value rows.
- The [integration guides](https://blog.ignaciobrasca.com/senuelo/guides.html) include JavaScript storage lookup and the native examples.

### Website

- Search the guides for [field maintenance](https://blog.ignaciobrasca.com/senuelo/guides.html#maintenance) to troubleshoot an error, check a key, rotate it or migrate a v1 record.
- [Search use cases](https://blog.ignaciobrasca.com/senuelo/guides.html#when) by task or field. [Test a misrouted invoice](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) to see why a worker checks branch access before selecting a key.
- [Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) to see setup commands, highlighted source and expected output. The JavaScript example uses separate v2 rows. The [examples under Install](https://blog.ignaciobrasca.com/senuelo/guides.html#packed-examples) use packed v2 records.
- The [field demo](https://blog.ignaciobrasca.com/senuelo/#demo) compares a customer export, a database copy and the messaging service. Follow the service as it finds four of eight encrypted rows.

### Rust

- [`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) encrypts a field in a reusable 1,188-byte buffer. A failed call clears the whole buffer.
- The ordinary writer now shares the in-place implementation. See [measurements and workloads](docs/benchmarks.md#in-place-writes).

### Storage

- Run the [PostgreSQL permissions example](docs/architecture.md#separate-postgresql-permissions) to check what the writer, reporter and messenger can read with separate logins.

- The optional [v2 separate row layout](SPEC.md#108-separate-value-rows) stores a single encrypted slot per row under a derived ID. The Rust core, SQLite, PostgreSQL and JavaScript support it. Existing applications keep the packed layout. See the [SQLite measurements](docs/benchmarks.md#separate-value-rows-in-sqlite).

- Both adapters reject inserts without a unique key on the token alone. An ambiguous removal leaves matching rows intact. PostgreSQL requires immediate uniqueness for removals and continues to abort a transaction on duplicate inserts.
- Before upgrading, check existing indexes and [transaction boundaries](docs/wiki/Storage.md). Applications still own migrations. `init` leaves existing tables in place.
- The packed examples read both rows in [one snapshot](docs/adr/0008-storage-consistency.md) during rotation. Keep the previous key available to active readers.
- PostgreSQL checks index metadata on each write. Review the [measured write costs](docs/benchmarks.md#cost-of-checking-writes) for your workload.

### Distribution

- Each Cargo archive includes its README and MIT notice. Core and C tests include the v1 fixtures.
- The [public Rust verifier](https://blog.ignaciobrasca.com/senuelo/verify-email.zip) reproduces the token, ciphertexts and authentication tags of a synthetic record.

## 1.0.0

The [tagged release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) includes the Rust core, SQLite and PostgreSQL adapters, C ABI, v1 fixtures and benchmark sources. See [SQLite upgrade guidance](SECURITY.md#upgrade-the-sqlite-adapter) if you used a preview tag.
