<img src="docs/assets/senuelo.svg" alt="" width="76" height="76">

# senuelo

[![CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml/badge.svg)](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [Website](https://blog.ignaciobrasca.com/senuelo/) · [Guide](docs/wiki/Home.md) · [Protocol v1](SPEC.md) · [Rust API](docs/rust-api.md) · [C API](crates/senuelo-ffi/README.md) · [MIT](LICENSE)

Señuelo replaces a database field with a random 32-byte reference. It encrypts the original value and three decoys in a separate record. Your application resolves the reference with a master key it keeps outside the database.

**Experimental.** Use synthetic data while you evaluate the protocol. The [threat model](docs/threat-model.md) covers a database snapshot. Live queries can reveal which records you read.

## Getting started

Try the SQLite example with Git, [Rust via rustup](https://rustup.rs/) and a C compiler. You need read access to this repository. SQLite builds with the adapter.

```sh
git clone --branch v0.2.0 https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example quickstart
```

The [example](crates/senuelo-sqlite/examples/quickstart.rs) creates an in-memory database, writes a billing email in one transaction and reads it back.

```text
Input  billing@example.org
Read   billing@example.org
```

If you see both lines, the transaction committed and the read returned the original email. [Troubleshoot a failed run](docs/wiki/Troubleshooting.md) or [try it in a new project](docs/wiki/Getting-started.md).

## Install

In an existing Rust project, add the core library and the adapter you use. For SQLite, run

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v0.2.0 senuelo senuelo-sqlite
```

For PostgreSQL, replace `senuelo-sqlite` with `senuelo-postgres`. Commit your application's `Cargo.lock` to pin the revision. If Cargo cannot use your existing Git credentials, run the command with `CARGO_NET_GIT_FETCH_WITH_CLI=true`.

Upgrading from 0.1.0? Version 0.2.0 updates the SQLite driver to `rusqlite` 0.41. Use `senuelo_sqlite::rusqlite` to keep connection types compatible. The v1 record format stays the same. See [security and upgrades](SECURITY.md).

## Protect a field

This [runnable example](crates/senuelo/examples/field.rs) uses only the core crate.

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let field = key.seal(
        context,
        b"billing@example.org",
        [
            b"orders@example.org",
            b"support@example.org",
            b"sales@example.org",
        ],
    )?;
    let value = key.open(context, &field.code, &field.record)?;
    assert_eq!(value, b"billing@example.org");
    println!(
        "Verified one field in a {}-byte record.",
        field.record.len()
    );
    Ok(())
}
```

`generate()` creates a new key on every run. For persistent data, load a 32-byte key from an external key manager with `MasterKey::new`. Retain the same context bytes for each read.

## Store and retrieve

1. Call `seal` with the real field and three synthetic candidates. Each value can hold up to 253 bytes. Choose decoys that fit your [application's data model](docs/decoys.md).
2. Store `field.code` on your application row. In the same transaction, insert `field.token` and `field.record` into `senuelo_records`. Each write generates a fresh code word.
3. Call the adapter's `resolve` with the key, context and code word. It derives the lookup token, fetches all 1,188 bytes in one query and authenticates all four slots before returning the field.

[How it works](docs/wiki/How-it-works.md) · [SQLite and PostgreSQL](docs/wiki/Storage.md) · [Key rotation](docs/wiki/Key-management.md) · [Benchmarks](docs/benchmarks.md) · [Contributing](CONTRIBUTING.md) · [Citation](CITATION.cff)
