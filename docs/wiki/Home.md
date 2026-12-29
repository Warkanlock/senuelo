# Señuelo developer guide

Señuelo replaces a sensitive field with a random reference. The app encrypts the secret and three decoys in four separate slots of one record. It uses its key, the reference and the field context to recover the secret.

| Start here | What you can do |
| --- | --- |
| [JavaScript](https://blog.ignaciobrasca.com/senuelo/#start) | Add a secret in your browser or run the example with Node.js. [Find a stored record](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) with the same module. |
| [Command line](Command-line.md) | Encrypt a synthetic seat number and read it back on Unix. |
| [Rust library](Getting-started.md) | Store and retrieve an email in SQLite or [use PostgreSQL](Storage.md#postgresql). |
| [Python binding](Integration-checks.md#use-the-python-binding) · [C interface](Integration-checks.md#call-the-c-interface) | Call the Rust implementation from your application. |
| [Protocol](Integration-checks.md#build-the-offline-protocol-kit) | Test an independent implementation with the specification and four fixtures. |

The [alpha specification](https://blog.ignaciobrasca.com/senuelo/spec/), [implementation guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide) and [offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip) are public. You can [verify a sample record](Integration-checks.md#check-a-record-without-the-library) without repository access.

The CLI and Python binding are on `main` in the private repository. Both `main` and [release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) use wire format v1.

## Follow one field

Reports can count invoices by customer ID without reading email addresses. When the billing service needs the address, it reads `customers.email_ref` and calls `resolve` in [one snapshot](Storage.md#read-one-version-of-a-field).

```mermaid
flowchart TB
    Row[("customers")] -->|"email_ref"| Adapter["resolve"]
    Key["Key and field context"] --> Adapter
    Adapter -->|"token"| Store[("senuelo_records")]
    Store -->|"full record"| Adapter
    Adapter -->|"verified email"| Bill["Billing service"]
```

The adapter derives a [lookup token](How-it-works.md) from the 32-byte reference (code word), key and field context. It fetches one record by token. The Rust core verifies all four slots before returning the email.

Run the SQLite example from a [v1.0.0 checkout](Getting-started.md).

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
| Encrypt in a reusable buffer | [In-place encryption](Getting-started.md#write-into-a-reusable-buffer-on-main) |
| Diagnose a build, write or read failure | [Troubleshooting](Troubleshooting.md) |

## Where the design fits

Use Señuelo when you know which row and field to read. The field and each decoy can hold up to 253 bytes. Each write produces a fresh reference, so you can't use the reference to search by email or enforce unique addresses. Keep the master key outside the database.

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes an observer has a database snapshot without the key. Live queries reveal repeated reads. An older address can still pass verification if someone restores a previous snapshot.

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/#benchmarks)
