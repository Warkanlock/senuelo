<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Encrypt a database field and keep a 32-byte reference in its place.**

[Command](cmd/senuelo/) · [Rust](crates/senuelo/) · [Python](bindings/python/) · [C](crates/senuelo-ffi/) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/) · [Protocol kit](protocol/) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

</div>

A billing service knows the customer ID. It needs the email address only when sending an invoice.
Señuelo stores the email and three decoys in one encrypted record. The customer row keeps a random
reference. The service uses the reference, its key and the field context to recover the email.

The [alpha specification](SPEC.md) defines wire format v1. [Trace a complete write and read](https://blog.ignaciobrasca.com/senuelo/spec/#92-worked-example)
or [integrate the two tables](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide) in SQLite or PostgreSQL.
**Use synthetic data for interoperability tests** pending [independent review](SECURITY.md).

## Getting started

With access to the private repository, install [Rust](https://rustup.rs/), Git and a C compiler.
Run the [SQLite example](crates/senuelo-sqlite/examples/quickstart.rs) in memory.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked --quiet -p senuelo-sqlite --example quickstart
```

```text
Input  billing@example.org
Read   billing@example.org
```

The example generates a fresh key, commits both rows and reads them in one snapshot.
Without repository access, [download the standalone Rust verifier](https://blog.ignaciobrasca.com/senuelo/#verify)
to reproduce the lookup token and all four encrypted slots.

## Command line

On Unix, install the [command](cmd/senuelo/) from the checkout above and try a seat assignment.

```sh
cargo install --locked --path cmd/senuelo
sh cmd/senuelo/examples/seat.sh
```

```text
B3
```

The [script](cmd/senuelo/examples/seat.sh) creates a temporary directory, writes three alternative seats
to files and runs these commands there.

```sh
senuelo keygen key
printf B3 | senuelo seal key booking/42/seat field one two three
senuelo open key booking/42/seat field
```

The command writes raw `code`, `token` and `record` files together so you can exchange them
with another implementation. **This directory reveals the mapping.** Use the storage adapters
to keep the reference separate from the record.

## Install

| I want to | Start here |
| --- | --- |
| Embed the library in Rust | [Core crate](crates/senuelo/) and [Rust API](docs/rust-api.md) |
| Store a field in SQL | [SQLite](crates/senuelo-sqlite/) or [PostgreSQL](crates/senuelo-postgres/) |
| Use Python 3.11 or later | [Python binding](bindings/python/) and [example](bindings/python/example.py) |
| Link from C or another runtime | [C ABI](crates/senuelo-ffi/) and [header](crates/senuelo-ffi/include/senuelo.h) |
| Implement the protocol independently | [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip), [conformance checklist](https://blog.ignaciobrasca.com/senuelo/spec/#94-conformance-checklist) and [v1 vectors](vectors/v1.json) |

For Rust, run this in your application. Omit the adapter for in-memory use or replace
`senuelo-sqlite` with `senuelo-postgres`.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

[Release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) includes Rust, SQL and C.
The command, Python binding, in-place API and [additional storage checks](CHANGELOG.md#unreleased)
are on `main`. Both builds report package version `1.0.0`. Pin the same Git revision for every
Señuelo dependency and commit `Cargo.lock`.

<details>
<summary>Check out the release or pin a development snapshot</summary>

To build the original release from source, start in a fresh directory.

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
```

To use in-place writes and storage checks, pin this [Rust snapshot](https://github.com/Warkanlock/senuelo/commit/7979a42b1b5df1f9278e49584a27858c06124f3a) in your application.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --rev 7979a42b1b5df1f9278e49584a27858c06124f3a senuelo senuelo-sqlite
```

</details>

## Protect a field in Rust

Run `cargo run --locked -p senuelo --example field` to try this [program](crates/senuelo/examples/field.rs) without SQL.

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

For persistent data, store the 32-byte key outside the database. Load it with `MasterKey::new`
and reconstruct the context from the authorized tenant, row and field on each read.

### In-place writes on `main`

Put up to 253 input bytes at the start of a 1,188-byte buffer.
[`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) writes the record
into the same buffer and returns the reference and token. A failed write clears the entire buffer.
Reload the input before retrying.

```sh
cargo run --locked -p senuelo --example in_place
```

## Applications

| Task | Run from the repository root |
| --- | --- |
| [Read a billing email by customer ID](crates/senuelo-sqlite/examples/quickstart.rs) | `cargo run --locked -p senuelo-sqlite --example quickstart` |
| [Queue an order ID and look up its pickup phone later](crates/senuelo-sqlite/examples/pickup.rs) | `cargo run --locked -p senuelo-sqlite --example pickup` |
| [Check a seat drawn from 64 labels](crates/senuelo/examples/seat.rs) | `cargo run --locked -p senuelo --example seat` |

For PostgreSQL, [start a disposable server](CONTRIBUTING.md#postgresql) and run the [billing example](crates/senuelo-postgres/examples/billing.rs).
The [interactive guide](https://blog.ignaciobrasca.com/senuelo/#uses) shows the source and output for each example in the table.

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

1. Supply one field and three [decoys](docs/decoys.md), each at most 253 bytes.
2. Store the reference in the application row. Insert the token and record in `senuelo_records`.
   Commit together or roll back on any error. The three binary columns occupy 1,252 bytes before indexes.
3. Read the reference and call `resolve` in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field).
   The adapter fetches one record by token. The core verifies all four slots before returning the field.

<details>
<summary>Watch an email move through the two tables</summary>

<img src="docs/assets/field-flow.gif" width="760" alt="The billing service stores a reference for customer 42, fetches the encrypted record by token and recovers billing@example.org.">

</details>

### Limits

Use Señuelo when you know the row and field. Searching by email requires a separate index.
The [threat model](docs/threat-model.md) covers a database snapshot without the key.
Live queries reveal repeated reads. An earlier value can pass verification after a snapshot restore.
The [specification](SPEC.md#8-security-argument-and-limits) makes no claim that decoys improve
confidentiality over one padded, authenticated ciphertext.

## Speed and flexibility

[Compare field operations](https://blog.ignaciobrasca.com/senuelo/#benchmarks) for a 19-byte email.
The measurements exclude SQL and decoy generation. See [database benchmarks](docs/benchmarks.md#database-reads)
for adapter costs.

[Architecture](docs/architecture.md) · [Key rotation](docs/wiki/Key-management.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE) · [Citation](CITATION.cff)
