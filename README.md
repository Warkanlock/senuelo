<img src="docs/assets/senuelo.svg" alt="" width="76" height="76">

# senuelo

[![CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml/badge.svg)](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [Website](https://blog.ignaciobrasca.com/senuelo/) · [Guide](docs/wiki/Home.md) · [Use cases](#when-to-use-it) · [Benchmarks](#speed-and-flexibility) · [Protocol v1](SPEC.md) · [Rust API](docs/rust-api.md) · [C API](crates/senuelo-ffi/README.md) · [MIT](LICENSE)

Señuelo replaces a database field with a random 32-byte reference. It encrypts the original value and three decoys in a separate record. Your application resolves the reference with a master key it keeps outside the database.

**Experimental.** Use synthetic data while you evaluate the protocol. The [threat model](docs/threat-model.md) covers a database snapshot. Live queries can reveal which records you read.

## Getting started

Try the SQLite example with Git, [Rust via rustup](https://rustup.rs/) and a C compiler. You need read access to this repository. SQLite builds with the adapter.

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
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
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite
```

For PostgreSQL, replace `senuelo-sqlite` with `senuelo-postgres`. Commit your application's `Cargo.lock` to pin the revision. If Cargo cannot use your existing Git credentials, run the command with `CARGO_NET_GIT_FETCH_WITH_CLI=true`.

Import the SQLite driver from `senuelo_sqlite::rusqlite` to keep connection types compatible. See [security and upgrades](SECURITY.md).

## When to use it

Start with the record ID you already have. Each write creates a new reference. A search by email or a uniqueness constraint on a phone number needs a different index.

| Task | What stays on the row | Who resolves the field |
| --- | --- | --- |
| Send an invoice | Customer ID and email reference | The billing service when it sends the invoice |
| Notify a customer about a pickup | Order ID and phone reference | The notification worker when the order is ready |
| Review a simulated draw | Draw ID and seat reference | The simulation runner when it checks the result |

Each field needs three decoys and 1,252 stored bytes before indexes. [Walk through the tradeoffs](docs/wiki/Use-cases.md).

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

## Speed and flexibility

The direct encryption calls were faster for one 19-byte email. Señuelo also creates a reference and lookup token, pads four slots, and verifies all four on read. The direct interfaces give callers more control over payload size and buffer layout.

![Time per field operation in five runs](site/comparison.svg)
![Which tasks the interfaces handle and which the application supplies](site/capabilities.svg)

The measurements use one Apple M6 and exclude database access. [Run the comparison](docs/benchmarks.md), [inspect the raw data](site/measurements.csv), or [compare the database reads](docs/benchmarks.md#database-reads).

[How it works](docs/wiki/How-it-works.md) · [SQLite and PostgreSQL](docs/wiki/Storage.md) · [Key rotation](docs/wiki/Key-management.md) · [Benchmarks](docs/benchmarks.md) · [Contributing](CONTRIBUTING.md) · [Citation](CITATION.cff)
