<div align="center">

<img src="docs/assets/senuelo.svg" width="80" height="80" alt="">

# Señuelo

**Field encryption for Rust, SQLite and PostgreSQL**

Señuelo replaces a field such as a billing email with a random 32-byte reference.<br>
Your application stores the encrypted email and three decoys in a separate table.<br>
To read the email, the billing service supplies the reference, key and field context.

The [alpha specification](SPEC.md) defines [wire format v1](SPEC.md#3-binary-objects) for [interoperability testing](SECURITY.md).<br>
Use synthetic data with [release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) and `main`.

[Applications](#applications) · [Getting started](#getting-started) · [Install](#install) · [In-place encryption](#in-place-writes-on-main) · [Architecture](#store-and-retrieve) · [Benchmarks](#speed-and-flexibility) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

<img src="docs/assets/field-flow.gif" width="760" alt="The billing service stores a reference for customer 42, fetches the encrypted record by token and recovers billing@example.org.">

[Trace a field in the interactive guide](https://blog.ignaciobrasca.com/senuelo/)

## Applications

Use Señuelo when you already know which row and field to read. Searching by value requires a separate index.

| Task | What the application stores | What the example checks |
| --- | --- | --- |
| [Look up a billing email](crates/senuelo-sqlite/examples/quickstart.rs) | Customer 42’s reference in `customers.email_ref` | The billing service recovers the email after commit. |
| [Queue a pickup](crates/senuelo-sqlite/examples/pickup.rs) | Order ID 84 in the queue, a phone reference in `orders` | Lookup succeeds for order 84 and fails with order 85’s context. |
| [Simulate a seat draw](crates/senuelo/examples/seat.rs) | A reference and encrypted record in memory | The recovered seat matches the draw from 64 labels. |

Run the [examples](https://github.com/Warkanlock/senuelo/wiki/Use-cases) on `main`. They use synthetic data and send no messages.

## Getting started

### Verify a sample record

Download and extract the [standalone verifier](https://blog.ignaciobrasca.com/senuelo/#verify). With [Rust 1.93.1 or later](https://rustup.rs/), run<br>
`cargo run --locked --quiet` inside `verify-email`. It verifies the token and all four slots,<br>
then reproduces each ciphertext and tag with in-place encryption.<br>
This public test needs no database or repository access.

### Store and read an email in SQLite

The [v1.0.0 SQLite example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-sqlite/examples/quickstart.rs) creates an in-memory database and a fresh key for each run.<br>
You need access to the private repository. Install Git, Rust and a C compiler. Cargo builds SQLite from source.

<table align="center"><tr><td align="left">

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example quickstart
```

```text
Input  billing@example.org
Read   billing@example.org
```

</td></tr></table>

For PostgreSQL, [start a disposable server](CONTRIBUTING.md#postgresql) and run the [billing example](crates/senuelo-postgres/examples/billing.rs) on `main`.

## Install

Choose one Git revision for the core and every adapter. Both builds identify as `1.0.0`.<br>
The Git source in `Cargo.lock` tells you which code you have. Repository access is required.

| Source | Wire format | Rust writes | Storage behavior |
| --- | --- | --- | --- |
| [Release `v1.0.0`](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) | v1 | `seal` | Requires a correctly indexed table |
| [Development snapshot](https://github.com/Warkanlock/senuelo/commit/7979a42b1b5df1f9278e49584a27858c06124f3a) | v1 | `seal`, `seal_in_place` | Checks token uniqueness on insert and prevents ambiguous deletes |

Run the following command in your Rust project for the tagged release. Commit the updated `Cargo.lock`.

<table align="center"><tr><td align="left">

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

</td></tr></table>

For PostgreSQL, replace `senuelo-sqlite` with `senuelo-postgres`. For the core alone, omit the adapter.<br>
Import driver types from `senuelo_sqlite::rusqlite` or `senuelo_postgres::postgres`.

<details>
<summary>Pin the development snapshot for in-place writes and storage checks</summary>

<table align="center"><tr><td align="left">

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --rev 7979a42b1b5df1f9278e49584a27858c06124f3a senuelo senuelo-sqlite
```

</td></tr></table>

Use the same revision for all Señuelo dependencies. Switching branches in a separate checkout leaves your application’s dependencies unchanged.

</details>

For C, run `cargo build --locked --release -p senuelo-ffi` in the checkout.<br>
Include [`senuelo.h`](crates/senuelo-ffi/include/senuelo.h) and [link the C example](crates/senuelo-ffi/README.md#build-and-run).

[New Rust project](https://github.com/Warkanlock/senuelo/wiki/Getting-started) · [Git credentials and build errors](https://github.com/Warkanlock/senuelo/wiki/Troubleshooting) · [Changes](CHANGELOG.md) · [Upgrades](SECURITY.md)

## Protect a field in Rust

Run `cargo run --locked -p senuelo --example field` to check the [core API](docs/rust-api.md) without SQL.

<details>
<summary>Show the complete Rust example</summary>

<table align="center"><tr><td align="left">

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

</td></tr></table>

</details>

`MasterKey::generate()` creates a fresh key on every call. To read the field after a restart,<br>
load the original 32 bytes from your key manager into `MasterKey::new`. Rebuild the exact context on each read.

### In-place writes on `main`

The [in-place example](crates/senuelo/examples/in_place.rs) checks that a failed write clears the buffer, then reuses it for two emails.<br>
Run it from the repository root. This Rust API is available on `main`.

<table align="center"><tr><td align="left">

```sh
git switch main
cargo run --locked -p senuelo --example in_place
```

</td></tr></table>

Place up to 253 plaintext bytes at the start of a 1,188-byte buffer.<br>
[`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) fills it with a v1 record and returns the reference and token.<br>
**Restore the input before retrying.** A failed call clears all 1,188 bytes.

## Store and retrieve

```mermaid
flowchart TB
    Input["Email + 3 decoys"] --> Seal["MasterKey::seal"]
    Seal -->|"32-byte reference"| Row
    Seal -->|"Token + 1,188-byte record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("customers.email_ref")]
        Records[("senuelo_records")]
    end
    Row -->|"reference"| Read["resolve"]
    Key["Key + field context"] --> Read
    Read -->|"derived token"| Records
    Records -->|"full record"| Verify["Verify all four slots"]
    Verify -->|"verified email"| App["Billing service"]
```

Supply the field and three decoys, each up to 253 bytes. Write the reference (code word) to `customers.email_ref`.<br>
Store the token and encrypted record in `senuelo_records`. Commit both rows together or roll back on any error.<br>
The three binary columns take **1,252 bytes** before indexes and database overhead.

Read the reference and call `resolve` in [one snapshot](https://github.com/Warkanlock/senuelo/wiki/Storage#read-one-version-of-a-field), as in the [SQLite example on `main`](crates/senuelo-sqlite/examples/quickstart.rs).<br>
Both queries then see the same field version during key rotation.<br>
The adapter derives the token from the reference, key and field context.<br>
It fetches one record by token. The core verifies all four slots before returning the field.

### Limits

Each write creates a fresh reference. Searching by email or enforcing unique addresses requires a separate index.<br>
The [threat model](docs/threat-model.md) covers a database snapshot without the master key. Live queries reveal repeated reads.<br>
An older value can still pass verification if someone restores an earlier snapshot.

The [specification](SPEC.md#8-security-argument-and-limits) makes no claim that decoys improve confidentiality over one padded, authenticated ciphertext.

[Architecture](docs/architecture.md) · [Storage](https://github.com/Warkanlock/senuelo/wiki/Storage) · [Decoy selection](docs/decoys.md) · [Key rotation](https://github.com/Warkanlock/senuelo/wiki/Key-management) · [Use cases](https://github.com/Warkanlock/senuelo/wiki/Use-cases)

## Speed and flexibility

[Compare seal and open times](https://blog.ignaciobrasca.com/senuelo/#benchmarks) for a 19-byte email on `main`. The measurements exclude SQL and decoy generation.<br>
The [benchmark guide](docs/benchmarks.md) includes the `v1.0.0` results and separate timings for [database reads](docs/benchmarks.md#database-reads).

[Contributing](CONTRIBUTING.md) · [Report a security concern](SECURITY.md#report-a-concern) · [Integration checks](https://github.com/Warkanlock/senuelo/wiki/Integration-checks) · [v1 test vectors](vectors/v1.json) · [CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [MIT license](LICENSE) · [Citation](CITATION.cff)

</div>
