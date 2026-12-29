# Señuelo developer guide

Señuelo replaces a database field with a random 32-byte reference called a **code word**. The application stores the value and three decoys in a separate encrypted record. It keeps the master key outside the database.

[Start with SQLite](Getting-started.md) to store a billing email and read it back. You need Git, Rust via rustup, a C compiler, and access to the [private repository](https://github.com/Warkanlock/senuelo). If you already have the checkout, run this from its root.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

```text
Input  billing@example.org
Read   billing@example.org
```

## Follow one field

Customer 42's row contains an `email_ref`. The service that sends invoices needs the actual address. A reporting query can count customers without reading any addresses.

| Step | Billing service | Database |
| --- | --- | --- |
| Write | Calls `seal` with the address, three decoys, and the field context | Stores the reference and the protected record in one transaction |
| Look up | Uses the key, reference, and context to derive a lookup token | Returns the complete 1,188-byte record for that token |
| Open | Checks all four encrypted slots and returns the address | Receives no request for a specific slot |

[Follow the read in detail](How-it-works.md) or [explore the byte layout](https://blog.ignaciobrasca.com/senuelo/).

## Choose a task

| I want to… | Guide |
| --- | --- |
| Decide whether my application needs this format | [Use cases](Use-cases.md) |
| Check one synthetic record without repository access | [Download the standalone Rust example](https://blog.ignaciobrasca.com/senuelo/#verify) |
| Compare speed and flexibility | [Timing and interface charts](https://blog.ignaciobrasca.com/senuelo/#benchmarks) |
| Install a tagged version in my Rust app | [Getting started](Getting-started.md) |
| Use SQLite or PostgreSQL | [Store and retrieve a field](Storage.md) |
| Pick synthetic alternatives that fit my data | [Choose decoys](Choosing-decoys.md) |
| Reopen the database or rotate a key | [Manage the master key](Key-management.md) |
| Call the library from C or check the v1 fixtures | [Verify an integration](Integration-checks.md) |
| Diagnose an install, write, or read failure | [Troubleshooting](Troubleshooting.md) |

## Where the design fits

Use this experimental version with synthetic data. It supports exact reads by reference. Each candidate can hold up to 253 bytes. The token cannot support an email search or a uniqueness constraint on the original address.

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) covers a database snapshot without the master key. A live observer can see repeated reads. Restoring a complete older snapshot can bring an old value back. Decoy plausibility depends on the application's data.

[Protocol v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Benchmarks](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md) · [Release files](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0)
