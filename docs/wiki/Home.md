# Señuelo developer guide

Señuelo replaces a field value with a random reference called a **code word**. Your application supplies the original value and synthetic alternatives called **decoys**. Señuelo encrypts all of them in a separate record. A database copy shows the reference and encrypted bytes. To recover the original, an authorized service needs the key and the same field context.

**What if I can match a reference to its record?** The [snapshot model](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) assumes you can. The goal is to hide which entry holds the original value from a reader without the key. Each entry occupies the same space, and its role is encrypted.

**How many decoys can I use?** Wire format v1 requires exactly three. In v2, [choose 1 to 255 decoys](Choosing-decoys.md#choose-a-count). [Compare time and storage](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) or [upgrade a field](Storage.md#upgrade-a-field-to-v2) in one transaction.

[Compare the app and a database copy](https://blog.ignaciobrasca.com/senuelo/#demo) or [run the pickup example in five interfaces](Examples.md). To run the [shell example](Examples.md#shell) on macOS or Linux, [install the standalone CLI](Command-line.md#install-the-cli) from the CLI prerelease. No Rust toolchain or database is required.

| Start here | What you can do |
| --- | --- |
| [JavaScript](Examples.md#javascript) | Run the example with Node.js or [find a stored record](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) with the same module. |
| [Python](Examples.md#python) | Pass bytes to the shared library with `ctypes`. |
| [Rust](Examples.md#rust) | Seal a field in memory or [install the crates](Getting-started.md#3-install-the-tagged-crates-in-a-new-application). |
| [Shell](Examples.md#shell) | Pipe a field through the [Unix command](Command-line.md). |
| [C](Examples.md#c) | Call the C ABI with buffers you own. |
| [SQLite](Examples.md#sqlite) · [PostgreSQL](Examples.md#postgresql) | Read an email by reference in one transaction. |
| [Protocol](Integration-checks.md#build-the-offline-protocol-kit) | Test an independent implementation against v1, v2 and the separate row IDs. |

The [alpha specification](https://blog.ignaciobrasca.com/senuelo/spec/), [implementation guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide) and [offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip) are public. You can [verify a sample record](Integration-checks.md#check-a-record-without-the-library) without repository access.

The [CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) and [library release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) support v1 only. The JavaScript module and the Rust, CLI, C and Python builds from `main` support both wire formats.

[Compare packed and separate rows](Storage.md#separate-value-rows) to see which relationships each layout exposes. The optional profile uses an application-wide table of encrypted slots. Your customer count stays the same.

## Follow one field

When a pickup text fails, support can retry it by order ID. The queue holds only the ID. In this v1 example, the notification worker builds the field context `tenant/7/order/84/pickup-phone` from the authorized request. It reads `orders.pickup_phone_ref` and calls `resolve` in [one snapshot](Storage.md#read-one-version-of-a-field).

```mermaid
flowchart TB
    Row[("orders")] -->|"pickup_phone_ref"| Adapter["resolve"]
    Key["Key and field context"] --> Adapter
    Adapter -->|"token"| Store[("senuelo_records")]
    Store -->|"full record"| Adapter
    Adapter -->|"verified phone number"| Worker["Notification worker"]
```

The adapter derives a [lookup token](How-it-works.md#why-the-two-tables-have-different-keys) from the 32-byte reference, key and field context. It fetches one record by token. The core checks all four slots before returning the phone number.

Run the [SQLite pickup example](Use-cases.md#notify-a-customer-about-a-pickup) from a [checkout of `main`](Examples.md#native-setup). It checks that the same reference fails for order 85. It sends no text.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

```text
Verified pickup lookup and rejected a different order context.
```

## Choose a task

| Task | Guide |
| --- | --- |
| Keep phone numbers out of a pickup queue | [Pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) |
| Add the Rust crates to an application | [Installation](Getting-started.md#3-install-the-tagged-crates-in-a-new-application) |
| Trace a lookup or inspect the record format | [How it works](How-it-works.md) |
| Configure SQLite or PostgreSQL transactions | [Storage](Storage.md) |
| Choose a decoy count and generate alternatives | [Choosing decoys](Choosing-decoys.md) |
| Reopen a database or rotate keys | [Key management](Key-management.md) |
| Encrypt in a reusable buffer | [In-place encryption](Getting-started.md#write-into-a-reusable-buffer-on-main) |
| Diagnose a build, write or read failure | [Troubleshooting](Troubleshooting.md) |

## Where the design fits

Use Señuelo when you know which row and field to read. Each value can hold up to 253 bytes. Every write produces a fresh reference, so you can't search by phone number using that reference.

**Where do I keep my key?** Keep your [master key](Key-management.md) outside the database. A secrets manager can hold that key. A worker with the key, context and database access can recover the number.

**Would ordinary encryption be enough for me?** A single padded, authenticated ciphertext is simpler if you only need recovery. The [specification](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) makes no claim that decoys improve confidentiality over that choice.

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) covers one snapshot without the key. Live queries reveal repeated reads. An older number can pass verification after a restore. [Read more questions about decoys](https://blog.ignaciobrasca.com/senuelo/guides.html#faq).

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/guides.html#benchmarks)
