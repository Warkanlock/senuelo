<div align="center">

<img src="docs/assets/senuelo.svg" width="80" height="80" alt="">

# Señuelo

**Field encryption for Rust, SQLite and PostgreSQL**

Resolve a billing email by customer ID or a pickup phone number by order ID.<br>
The application row holds a random 32-byte reference. A separate record holds<br>
the encrypted value and three application-supplied decoys.

[Alpha specification](SPEC.md) · [Wire format v1](SPEC.md#3-binary-objects) · [Release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0)

<img src="docs/assets/field-flow.gif" width="760" alt="The billing service stores a reference for customer 42, fetches the encrypted record by token and recovers billing@example.org.">

[Getting started](#getting-started) · [Install](#install) · [Applications](#applications) · [Architecture](#store-and-retrieve) · [Benchmarks](#speed-and-flexibility) · [Wiki](https://github.com/Warkanlock/senuelo/wiki) · [Website](https://blog.ignaciobrasca.com/senuelo/)

## Getting started

Run the [SQLite example](crates/senuelo-sqlite/examples/quickstart.rs) with Git, [Rust via rustup](https://rustup.rs/), a C compiler and repository access.<br>
The adapter builds SQLite. The example uses an in-memory database and a temporary key.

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

The example commits both rows, reads customer 42's reference and verifies the recovered address.<br>
The [standalone verifier](https://blog.ignaciobrasca.com/senuelo/#verify) checks a synthetic v1 record without repository access.

## Install

Add the core and one adapter in your Rust application. Commit the resulting `Cargo.lock`.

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

The [SQLite worker](crates/senuelo-sqlite/examples/pickup.rs) receives order ID 84, resolves the phone number and rejects order 85's context.<br>
It sends no messages. Switch the checkout to `main` for this and the PostgreSQL example.

<table align="center"><tr><td align="left">

```sh
git switch main
cargo run --locked -p senuelo-sqlite --example pickup
```

</td></tr></table>

### Verify a billing address in PostgreSQL

[Start a disposable PostgreSQL instance](CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`.<br>
Run `cargo run --locked -p senuelo-postgres --example billing` on `main`.<br>
The [billing example](crates/senuelo-postgres/examples/billing.rs) verifies the address after commit. Both tables expire with the connection.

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

`MasterKey::generate()` creates a fresh key on every call. For persistent fields, use `MasterKey::new`<br>
with the same 32 bytes from an external key manager. Rebuild the exact context on each read.

### In-place writes on `main`

Run `cargo run --locked -p senuelo --example in_place` to [reuse one record buffer](crates/senuelo/examples/in_place.rs).<br>
[`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) replaces the input with a 1,188-byte v1 record and returns the code word and token.<br>
**Failure clears the entire buffer, including the input.** This Rust API is available only on `main`.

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

Supply the key and trusted field context to both operations. Commit both rows in one transaction.<br>
Each candidate holds up to 253 bytes. The three binary columns occupy **1,252 bytes** before indexes and database overhead.<br>
The adapter fetches one record by token. The core verifies all four slots before releasing the value.

Each write creates a fresh reference. Searching by email or enforcing email uniqueness requires a separate index.<br>
The [threat model](docs/threat-model.md) covers a database snapshot without the master key. Live queries reveal repeated reads.<br>
A restored snapshot can return an older value. The [specification](SPEC.md#8-security-argument-and-limits) claims no confidentiality gain<br>
from adding decoys to a single padded, authenticated ciphertext.

[Architecture](docs/architecture.md) · [Storage](https://github.com/Warkanlock/senuelo/wiki/Storage) · [Decoy selection](docs/decoys.md) · [Key rotation](https://github.com/Warkanlock/senuelo/wiki/Key-management) · [Use cases](https://github.com/Warkanlock/senuelo/wiki/Use-cases)

## Speed and flexibility

[Compare interfaces and timings](https://blog.ignaciobrasca.com/senuelo/#benchmarks) for a 19-byte field. Core timings exclude SQL.<br>
The [benchmark guide](docs/benchmarks.md) compares `main` with `v1.0.0` and reports [database operations](docs/benchmarks.md#database-reads) separately.

[Citation](CITATION.cff) · [Integration checks](https://github.com/Warkanlock/senuelo/wiki/Integration-checks) · [v1 test vectors](vectors/v1.json) · [C binding tests](crates/senuelo-ffi/README.md#check-the-binding) · [Local checks](CONTRIBUTING.md#local-checks) · [CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [MIT license](LICENSE)

</div>
