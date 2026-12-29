# Señuelo developer guide

Señuelo lets a service recover one field by row ID. A billing service can resolve an email address for customer 42 while an invoice report groups rows by customer ID. A pickup queue can carry order IDs while a worker resolves phone numbers.

[Alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) · [Wire format v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#3-binary-objects) · [Software release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0)

## Follow one field

```mermaid
flowchart TB
    Row[("customers")] -->|"email_ref"| Adapter["SQLite or PostgreSQL adapter"]
    Key["Key and field context"] --> Adapter
    Adapter -->|"token"| Store[("senuelo_records")]
    Store -->|"full record"| Adapter
    Adapter -->|"verified email"| Bill["Billing service"]
```

The customer row holds a random 32-byte reference called a **code word**. The adapter uses the key, context and reference to fetch one record. The core checks the field and three encrypted decoys before returning the email.

From a [v1.0.0 checkout](Getting-started.md), run the in-memory SQLite example.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

```text
Input  billing@example.org
Read   billing@example.org
```

## Choose a task

| Task | Guide |
| --- | --- |
| Identify supported access patterns | [Use cases](Use-cases.md) |
| Install the tagged crates or run a new project | [Getting started](Getting-started.md) |
| Trace a lookup or inspect the record format | [How it works](How-it-works.md) |
| Configure SQLite or PostgreSQL transactions | [Storage](Storage.md) |
| Generate three alternatives for a field | [Choosing decoys](Choosing-decoys.md) |
| Reopen a database or rotate keys | [Key management](Key-management.md) |
| Check the standalone example, Rust API or C binding | [Integration checks](Integration-checks.md) |
| Diagnose a build, write or read failure | [Troubleshooting](Troubleshooting.md) |

## Where the design fits

Each candidate holds up to 253 bytes. A fresh reference on each write prevents direct searches and uniqueness checks by plaintext. Keep the master key outside the database.

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) covers a database snapshot without its key. Live queries reveal repeated reads. Restoring a valid older snapshot can restore an older field value.

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/#benchmarks)
