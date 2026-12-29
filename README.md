<div align="center">

<img src="docs/assets/senuelo.svg" width="80" height="80" alt="">

# Señuelo

**Encrypt database fields in Rust with SQLite or PostgreSQL**

Count invoices by customer ID without reading email addresses.<br>
Keep a random 32-byte reference on the customer row. Señuelo encrypts the email<br>
and three decoys in one record for a separate table. The billing service uses<br>
the reference, key and field context to recover the email.

Use synthetic data for [interoperability tests](SECURITY.md) while the specification is in alpha.

[Alpha specification](SPEC.md) · [Wire format v1](SPEC.md#3-binary-objects) · [Release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0)

<img src="docs/assets/field-flow.gif" width="760" alt="The billing service stores a reference for customer 42, fetches the encrypted record by token and recovers billing@example.org.">

[Getting started](#getting-started) · [Install](#install) · [Applications](#applications) · [Architecture](#store-and-retrieve) · [Benchmarks](#speed-and-flexibility) · [Wiki](https://github.com/Warkanlock/senuelo/wiki) · [Website](https://blog.ignaciobrasca.com/senuelo/)

## Getting started

### Verify a sample record

The [standalone Rust verifier](https://blog.ignaciobrasca.com/senuelo/#verify) checks the lookup token and all four slots in the sample email record.<br>
You can run it with [Rust 1.93.1 or later](https://rustup.rs/) without a database or repository access.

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

After committing both rows, the example reads customer 42's reference from `customers.email_ref`.<br>
It calls `resolve` and checks that the returned email matches the input.

## Install

Run this command in your Rust project to add the core and SQLite adapter. Commit the updated `Cargo.lock`.

<table align="center"><tr><td align="left">

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

</td></tr></table>

For PostgreSQL, replace `senuelo-sqlite` with `senuelo-postgres`. For the core alone, omit the adapter.<br>
Import driver types from `senuelo_sqlite::rusqlite` or `senuelo_postgres::postgres`.

For C, run `cargo build --locked --release -p senuelo-ffi` in the checkout.<br>
Include [`senuelo.h`](crates/senuelo-ffi/include/senuelo.h) and [link the C example](crates/senuelo-ffi/README.md#build-and-run).

[New Rust project](https://github.com/Warkanlock/senuelo/wiki/Getting-started) · [Git credentials and build errors](https://github.com/Warkanlock/senuelo/wiki/Troubleshooting) · [Upgrades](SECURITY.md)

## Applications

### Check a simulated seat assignment

The [seat example](crates/senuelo/examples/seat.rs) draws one assignment and three decoys independently from 64 labels.<br>
Run `cargo run --locked -p senuelo --example seat` on `v1.0.0` or `main`. Draws can repeat.

### Keep phone numbers out of a pickup queue

The [SQLite worker](crates/senuelo-sqlite/examples/pickup.rs) takes order ID 84 from the queue and retrieves the pickup number.<br>
The same reference fails with order 85's context. The example sends no messages.

Switch to `main` for the pickup example.

<table align="center"><tr><td align="left">

```sh
git switch main
cargo run --locked -p senuelo-sqlite --example pickup
```

</td></tr></table>

### Verify a billing email in PostgreSQL

[Start a disposable PostgreSQL instance](CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`.<br>
Run `cargo run --locked -p senuelo-postgres --example billing` on `main`.<br>
The [billing example](crates/senuelo-postgres/examples/billing.rs) reads the email after commit. PostgreSQL drops both temporary tables when the connection closes.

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

Run `cargo run --locked -p senuelo --example in_place` to [reuse one record buffer](crates/senuelo/examples/in_place.rs).<br>
[`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) replaces the input with a 1,188-byte v1 record and returns the reference and token.<br>
**If the call fails, it clears the entire buffer, including the input.** Restore the input before retrying.

## Store and retrieve

```mermaid
flowchart TB
    Seal["MasterKey::seal"] -->|"code word"| Row
    Seal -->|"token + record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("customers.email_ref")]
        Records[("senuelo_records")]
    end
    Row -->|"code word"| Read["resolve"]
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

[Citation](CITATION.cff) · [Integration checks](https://github.com/Warkanlock/senuelo/wiki/Integration-checks) · [v1 test vectors](vectors/v1.json) · [C binding tests](crates/senuelo-ffi/README.md#check-the-binding) · [Local checks](CONTRIBUTING.md#local-checks) · [CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [MIT license](LICENSE)

</div>
