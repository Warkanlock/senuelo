<div align="center">

<img src="docs/assets/senuelo.svg" width="80" height="80" alt="">

# Señuelo

**Replace a field with a random reference. Recover the value with a key.**

Señuelo is a Rust library for SQLite and PostgreSQL.<br>
It encrypts a value and three decoys you supply in one record.<br>
Your application keeps a 32-byte reference on the original row.

[Get started](#getting-started) · [Install](#install) · [Examples](#applications) · [Benchmarks](#speed-and-flexibility) · [Wiki](https://github.com/Warkanlock/senuelo/wiki) · [Website](https://blog.ignaciobrasca.com/senuelo/)

<img src="docs/assets/field-flow.svg" width="640" alt="Customer 42 keeps an email reference. The senuelo_records table holds a lookup token and one encrypted record with four equal slots.">

A report can count invoices without reading email addresses.<br>
The billing service uses the reference, field context and master key to recover the address.

**Experimental.** Evaluate with synthetic data. Keep the master key outside the database.<br>
[Threat model](docs/threat-model.md) · [Protocol v1](SPEC.md) · [Rust API](docs/rust-api.md) · [C API](crates/senuelo-ffi/README.md)

## Getting started

**No repository access?** [Download the standalone Rust example](https://blog.ignaciobrasca.com/senuelo/#verify).<br>
It uses RustCrypto to verify the lookup token and all four slots of a synthetic email record.

Run the [SQLite quickstart](crates/senuelo-sqlite/examples/quickstart.rs) from [v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0).<br>
You need repository access, Git, [Rust via rustup](https://rustup.rs/) and a C compiler. The adapter builds SQLite.

<table align="center"><tr><td align="left">

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example quickstart
```

</td></tr></table>

The example commits both rows in one transaction, reads customer 42's reference<br>
and checks that the recovered email matches the input. The database lives in memory.

<table align="center"><tr><td align="left">

```text
Input  billing@example.org
Read   billing@example.org
```

</td></tr></table>

[Follow the read](https://github.com/Warkanlock/senuelo/wiki/How-it-works) · [Troubleshoot a failed run](https://github.com/Warkanlock/senuelo/wiki/Troubleshooting)

## Install

Run this command in your Rust application to add the core library and SQLite adapter.

<table align="center"><tr><td align="left">

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

</td></tr></table>

For PostgreSQL, replace `senuelo-sqlite` with `senuelo-postgres`. For the core alone, omit the adapter.<br>
Use the adapter's driver, `senuelo_sqlite::rusqlite` or `senuelo_postgres::postgres`.

Commit your application's `Cargo.lock`. If Cargo cannot use your Git credentials,<br>
retry with `CARGO_NET_GIT_FETCH_WITH_CLI=true`.

For C, run `cargo build --locked --release -p senuelo-ffi` in the checkout.<br>
Include [`senuelo.h`](crates/senuelo-ffi/include/senuelo.h) and follow the [linker instructions](crates/senuelo-ffi/README.md#build-and-run) to run the [C example](crates/senuelo-ffi/examples/roundtrip.c).

[Create a new Rust project](https://github.com/Warkanlock/senuelo/wiki/Getting-started) · [Check the C binding](crates/senuelo-ffi/README.md#check-the-binding) · [Upgrade safely](SECURITY.md)

## Applications

Use Señuelo when you know the row and need to recover one field.<br>
Run these examples from the repository root.

### Check a simulated seat assignment

The [seat example](crates/senuelo/examples/seat.rs) draws a seat and three decoys from the same 64 labels.<br>
It verifies that opening the record returns the assigned seat. Repeated draws can select the same seat.

<table align="center"><tr><td align="left">

```sh
cargo run --locked -p senuelo --example seat
```

```text
Verified one synthetic seat assignment.
```

</td></tr></table>

### Keep phone numbers out of a pickup queue

The [pickup example](crates/senuelo-sqlite/examples/pickup.rs) queues only order ID 84. A worker recovers the synthetic phone number<br>
and checks that the same reference fails with order 85's context. It sends no messages.

The pickup example is available on `main` only. Switch branches in the checkout above.

<table align="center"><tr><td align="left">

```sh
git switch main
cargo run --locked -p senuelo-sqlite --example pickup
```

```text
Verified pickup lookup and rejected a different order context.
```

</td></tr></table>

### Verify a billing address in PostgreSQL

On `main`, [start a disposable PostgreSQL instance](CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`.<br>
Run `cargo run --locked -p senuelo-postgres --example billing`.<br>
The [billing example](crates/senuelo-postgres/examples/billing.rs) commits both rows, reads the reference back and checks the email.<br>
PostgreSQL drops both temporary tables when the connection closes.

[Compare use cases](https://github.com/Warkanlock/senuelo/wiki/Use-cases) · [Choose decoys](docs/decoys.md)

## Protect a field in Rust

The [core example](crates/senuelo/examples/field.rs) seals and opens one billing address without a database.<br>
Run `cargo run --locked -p senuelo --example field` to verify the round trip.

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

`MasterKey::generate()` creates a fresh key on every run. For persistent data, load the same<br>
32-byte key from an external key manager with `MasterKey::new`. Rebuild the exact context on each read.

## Store and retrieve

<table align="center">
<thead>
<tr><th>Operation</th><th>What your application does</th></tr>
</thead>
<tbody>
<tr><td align="center"><code>seal</code></td><td align="center">Supply the field context, one value and three decoys of up to 253 bytes each.</td></tr>
<tr><td align="center"><code>insert</code></td><td align="center">Save <code>field.code</code> on the application row.<br>Commit it with <code>field.token</code> and <code>field.record</code> in <code>senuelo_records</code>.</td></tr>
<tr><td align="center"><code>resolve</code></td><td align="center">Pass the key, context and reference to the adapter.<br>It derives the token, fetches one record and verifies all four slots.</td></tr>
</tbody>
</table>

Each field uses 1,252 bytes before indexes and database overhead.<br>
A fresh reference on each write rules out direct searches and uniqueness checks by email.

The [snapshot model](docs/threat-model.md) assumes the observer has no master key. Live queries reveal repeated reads.<br>
Restoring an older snapshot can restore an older value. The [protocol](SPEC.md#8-security-argument-and-limits) makes no claim<br>
that decoys add confidentiality over a single padded, authenticated ciphertext.

[SQLite and PostgreSQL](https://github.com/Warkanlock/senuelo/wiki/Storage) · [Key rotation](https://github.com/Warkanlock/senuelo/wiki/Key-management) · [Test vectors](vectors/v1.json)

## Speed and flexibility

These charts cover `main`. The [v1.0.0 measurements](https://github.com/Warkanlock/senuelo/blob/v1.0.0/docs/benchmarks.md) cover the tagged release.

The four-slot RustCrypto benchmark isolates authenticated encryption of four 256-byte buffers.<br>
Señuelo also creates the reference, derives keys and a token, and handles slot placement and validation.<br>
The single-value RustCrypto and ring benchmarks protect one 19-byte email. All timings below exclude SQL.

<img src="site/comparison.svg" width="560" alt="Median seal and open times for Señuelo, RustCrypto with four slots, RustCrypto with one value and ring with one value.">

<img src="site/capabilities.svg" width="560" alt="Señuelo supplies references, four slots and SQL adapters. The direct RustCrypto and ring interfaces support in-place encryption and larger fields.">

[Run the benchmarks](docs/benchmarks.md) · [Inspect the measurements](site/measurements.csv) · [Compare database reads](docs/benchmarks.md#database-reads)

[Contributing](CONTRIBUTING.md) · [CI](https://github.com/Warkanlock/senuelo/actions/workflows/ci.yml) · [MIT license](LICENSE) · [Citation](CITATION.cff)

</div>
