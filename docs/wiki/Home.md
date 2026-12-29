# Señuelo developer guide

Señuelo is a Rust library for encrypting fields in SQLite and PostgreSQL. The application stores a random reference on the original row. A separate table holds the encrypted field and three decoys in one record.

The [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) defines [wire format v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#3-binary-objects). Both [release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) and `main` use this layout. Use synthetic data for [interoperability tests](Integration-checks.md).

[Run the SQLite example](Getting-started.md) · [Compare use cases](Use-cases.md) · [Encrypt in place](Getting-started.md#write-into-a-reusable-buffer-on-main)

## Follow one field

Reports can count invoices by customer ID without reading email addresses. When the billing service needs customer 42’s address, it reads `customers.email_ref` and calls `resolve`.

```mermaid
flowchart TB
    Row[("customers")] -->|"email_ref"| Adapter["resolve"]
    Key["Key and field context"] --> Adapter
    Adapter -->|"token"| Store[("senuelo_records")]
    Store -->|"full record"| Adapter
    Adapter -->|"verified email"| Bill["Billing service"]
```

The adapter derives a [lookup token](How-it-works.md) from the 32-byte reference (code word), key and field context. It fetches one record by token. The Rust core verifies all four slots before returning the email.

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
| Keep phone numbers out of a pickup queue | [Pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) |
| Add the Rust crates to an application | [Installation](Getting-started.md#3-install-the-tagged-crates-in-a-new-application) |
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
