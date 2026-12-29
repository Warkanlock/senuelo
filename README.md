<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Store secrets by reference.**

[Try the demo](https://blog.ignaciobrasca.com/senuelo/) · [Get started](https://blog.ignaciobrasca.com/senuelo/#start) · [JavaScript](site/src/sdk/) · [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

</div>

A deployment job needs an API token. Put a random 32-byte reference in the job row.
The app supplies one real token and three invented values called decoys.
Señuelo encrypts each value in a separate slot of one record.
The worker uses the reference, its key and the field context to find the record.
It checks all four slots and recovers the API token just before deployment.

**Use test data only.** The [alpha specification](SPEC.md) defines wire format v1 and awaits [independent review](SECURITY.md).

## Getting started

[Try it in your browser](https://blog.ignaciobrasca.com/senuelo/). Choose **Add secret** to see the reference.
Choose **Open secret** to recover the original value and trace the decoys.

To run the [JavaScript example](https://blog.ignaciobrasca.com/senuelo/#start) locally, save
[`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and
[`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in one folder.
The module includes its dependencies. Run `node example.mjs` with Node.js 22 or later.

```js
import { generateKey, seal, open } from "./senuelo.mjs"

const key = generateKey()
const field = "demo/deploy/token"
const decoys = ["demo_9583", "demo_2751", "demo_6308"]
const { reference, record } = seal(key, field, "demo_8142", decoys)

console.log(open(key, field, reference, record))
```

The example prints `demo_8142`. It keeps the key and encrypted record in memory.
For persistent data, store the key outside the database. Use the [JavaScript client's lookup function](site/src/sdk/README.md#find-a-stored-record)
to find the record by its 32-byte lookup token.

## Store and retrieve

```mermaid
flowchart TB
    Input["API token + 3 decoys"] --> Seal["seal"]
    Key["Key + field context"] --> Seal
    Seal -->|"32-byte reference"| Row
    Seal -->|"32-byte lookup token + 1,188-byte record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("jobs.token_ref")]
        Records[("senuelo_records")]
    end
    Row -->|"reference"| Read["lookup"]
    Key --> Read
    Read -->|"derived lookup token"| Fetch["Fetch one record"]
    Records --> Fetch
    Fetch -->|"full record"| Open["open"]
    Row -->|"reference"| Open
    Key --> Open
    Open -->|"API token"| App["Deployment worker"]
```

1. Authorize the operation. Supply the field and three [decoys](docs/decoys.md), each at most 253 bytes.
   Use a stable field context that identifies the tenant, logical row and field.
2. Store the reference on the application row. Insert the lookup token and record in `senuelo_records`.
   Commit together or roll back on any error. The three binary columns occupy 1,252 bytes before indexes.
3. Read the reference and fetch the encrypted record in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field).
   Use the same key and context for `lookup` and `open`. The application receives the field only after all four slots pass verification.

See the [table definitions and transaction examples](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide)
for SQLite and PostgreSQL.

<details>
<summary>Watch an email move through the two tables</summary>

<img src="docs/assets/field-flow.gif" width="760" alt="A billing service reads a reference, finds the encrypted record by its lookup token and opens the email address.">

</details>

### Limits

Use Señuelo when you know the row and field. Searching by email requires a separate index.
The [threat model](docs/threat-model.md) covers a database snapshot without the key.
Live queries reveal repeated reads. An earlier value can pass verification after a snapshot restore.
The [specification](SPEC.md#8-security-argument-and-limits) makes no claim that decoys improve
confidentiality over one padded, authenticated ciphertext.

## Install

| I want to | Start here |
| --- | --- |
| Use JavaScript | [Download the module](https://blog.ignaciobrasca.com/senuelo/#start) and [read the API guide](site/src/sdk/) |
| Embed the library in Rust | [Core crate](crates/senuelo/) and [Rust API](docs/rust-api.md) |
| Store a field in SQL | [SQLite](crates/senuelo-sqlite/) or [PostgreSQL](crates/senuelo-postgres/) |
| Use Python 3.11 or later | [Python binding](bindings/python/) and [example](bindings/python/example.py) |
| Link from C or another runtime | [C ABI](crates/senuelo-ffi/) and [header](crates/senuelo-ffi/include/senuelo.h) |
| Implement the protocol independently | [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip), [conformance checklist](https://blog.ignaciobrasca.com/senuelo/spec/#94-conformance-checklist) and [v1 vectors](vectors/v1.json) |

The native examples require access to the private repository. Install [Rust with Cargo](https://rustup.rs/),
Git and a C compiler, then clone the source.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
```

To use the tagged release, run `cargo add` in your Rust application.
Omit the adapter for in-memory use or replace `senuelo-sqlite` with `senuelo-postgres`.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

[Release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) includes Rust, SQL and C.
The command, JavaScript client, Python binding, in-place API and [additional storage checks](CHANGELOG.md#unreleased)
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

## Command line

On Unix, install the [command](cmd/senuelo/) from a checkout of `main` and try a seat assignment.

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

## Protect a field in Rust

Run `cargo run --locked -p senuelo --example field` from the checkout to try the [Rust example](crates/senuelo/examples/field.rs) without SQL.

<details>
<summary>View the source</summary>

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

</details>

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
The [interactive guide](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) shows the source and output for each example in the table.

## Time and storage per field

[Compare Rust workloads](https://blog.ignaciobrasca.com/senuelo/#benchmarks) for a 19-byte email.
The timings exclude SQL, key setup and decoy generation. See [database benchmarks](docs/benchmarks.md#database-reads)
for adapter costs.

[Architecture](docs/architecture.md) · [Key rotation](docs/wiki/Key-management.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)
