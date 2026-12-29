# Señuelo developer guide

Señuelo is a Rust library for SQLite and PostgreSQL. In the billing example, the customer row holds a reference to an encrypted email. Reports can count invoices by customer ID without reading the address. The billing service recovers it when it needs to send an invoice.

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

For customer 42, `customers.email_ref` holds a random 32-byte reference called a **code word**. The adapter uses the reference, key and field context to fetch one encrypted record. The Rust core verifies all four slots, including the three decoys, before returning the email.

You can [verify a sample record](Integration-checks.md#check-a-record-without-the-library) without repository access. To try the in-memory SQLite example, run this command from a [v1.0.0 checkout](Getting-started.md).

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
| Send an invoice or look up a phone number for pickup | [Use cases](Use-cases.md) |
| Add the Rust crates to an application | [Getting started](Getting-started.md) |
| Trace a lookup or inspect the record format | [How it works](How-it-works.md) |
| Configure SQLite or PostgreSQL transactions | [Storage](Storage.md) |
| Generate three alternatives for a field | [Choosing decoys](Choosing-decoys.md) |
| Reopen a database or rotate keys | [Key management](Key-management.md) |
| Check the standalone example, Rust API or C binding | [Integration checks](Integration-checks.md) |
| Diagnose a build, write or read failure | [Troubleshooting](Troubleshooting.md) |

## Where the design fits

Use Señuelo when you know which row and field to read. The field and each decoy can hold up to 253 bytes. Each write produces a fresh reference, so you can't use the reference to search by email or enforce unique addresses. Keep the master key outside the database.

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes an observer has a database snapshot without the key. Live queries reveal repeated reads. An older address can still pass verification if someone restores a previous snapshot.

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/#benchmarks)
