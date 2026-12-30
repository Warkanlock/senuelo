# Señuelo developer guide

Señuelo lets one service recover a sensitive value while others work with a **reference**. For example, support can retry a text by queuing an order ID. The order holds a random reference in place of the phone number. An authorized notification worker uses its **key** to recover the number from a separate encrypted **record**.

[Try the browser demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) · [Run an example](Examples.md) · [Read the alpha specification](https://blog.ignaciobrasca.com/senuelo/spec/)

## Why decoys?

A reference keeps the phone number out of the order. What if someone copies the table with the encrypted records, too?

Your application supplies a few fictional numbers called **decoys**. Señuelo places the original at a random position and encrypts each number together with its role. The entries have the same size. Even if a reader can group the entries for one order, the copy has no visible label identifying the original. The [security goal](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) covers one database copy without the key.

Choose decoys when you want the original to be one of several encrypted candidates with no visible role. Encryption protects the numbers. A single padded, authenticated ciphertext is simpler if all you need is confidentiality. Señuelo [claims no confidentiality gain](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) over that option.

## Follow one field

Try a value in the [demo](https://blog.ignaciobrasca.com/senuelo/#demo). The database panel shows four encrypted rows for that field. Open [Key lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup) in the browser demo. Two contacts share a table of eight encrypted rows. Each contact contributes one phone number and three decoys.

1. Select **Real value** or **Decoy**. The demo remembers the inputs so you can inspect each row. The service uses its key, the reference and the field settings to locate four rows for this contact. It checks all four and returns only the real value.
2. Choose **Database copy**. The same eight rows remain. The demo removes its labels and the links it drew for the service. The database stores no list of rows for the contact.
3. Choose **Encrypt again** and return to **Key lookup**. The reference and row IDs change. The recovered number stays the same.

The demo uses [separate value rows in v2](Storage.md#separate-value-rows). The default layout packs all entries for one field into a single record. [Follow a packed lookup](How-it-works.md) or [compare both layouts](https://blog.ignaciobrasca.com/senuelo/explorer.html#value-rows).

## Where the design fits

- **You know which field to read.** Each value can hold up to 253 bytes. You cannot search these references by phone number. [Compare use cases and alternatives](Use-cases.md).
- **You can restrict access to the key.** Keep the [master key](Key-management.md) outside the database. A compromised service with the key and access to the data can recover values.
- **You can accept the visible information.** Counts and sizes remain visible. Query logs can group rows. An older value can pass verification after a restore. Review the [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) before evaluating the alpha.

## Run the pickup example

Run the [SQLite pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) from a [checkout of `main`](Examples.md#native-setup). It verifies recovery for one order and rejects the same reference for a different order. It sends no text.

```mermaid
flowchart TB
    Row[("orders")] -->|"pickup_phone_ref"| Adapter["resolve"]
    Key["Key and field context"] --> Adapter
    Adapter -->|"lookup token"| Store[("senuelo_records")]
    Store -->|"full record"| Adapter
    Adapter -->|"verified phone number"| Worker["Notification worker"]
```

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

```text
Verified pickup lookup and rejected a different order context.
```

This example uses packed v1 with exactly three decoys. The [CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) and [library release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) support v1 only. The JavaScript module and the Rust, CLI, C and Python builds from `main` also support v2 with [1 to 255 decoys](Choosing-decoys.md#choose-a-count).

| Interface | Try it |
| --- | --- |
| [JavaScript](Examples.md#javascript) | Run the example with Node.js or [find a stored record](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) with the same module. |
| [Python](Examples.md#python) | Pass bytes to the shared library with `ctypes`. |
| [Rust](Examples.md#rust) | Seal a field in memory or [install the crates](Getting-started.md#3-install-the-tagged-crates-in-a-new-application). |
| [Shell](Examples.md#shell) | [Install the standalone CLI](Command-line.md#install-the-cli) on macOS or Linux. No Rust toolchain or database is required. |
| [C](Examples.md#c) | Call the C ABI with buffers you own. |
| [SQLite](Examples.md#sqlite) · [PostgreSQL](Examples.md#postgresql) | Read an email by reference in one transaction. |

## Choose a task

- [Find a use case](https://blog.ignaciobrasca.com/senuelo/guides.html#when) by task or field. Try “shipping”, “invoice” or “recovery”.
- [Compare two branch keys](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) and [run the local example](Use-cases.md#report-across-two-databases).
- [Prepare for key loss](Key-management.md#recover-a-lost-master-key) or [test two-of-three recovery](Integration-checks.md#check-key-recovery).
- [Choose a decoy count](Choosing-decoys.md) and [compare time and storage](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs).
- [Configure database transactions](Storage.md) or [upgrade a field to v2](Storage.md#upgrade-a-field-to-v2).
- [Rotate the key](Key-management.md#rotate-one-field) or [recover from an interrupted rotation](Key-management.md#resume-an-interrupted-rotation).
- [Encrypt in a reusable buffer](Getting-started.md#write-into-a-reusable-buffer-on-main).
- [Diagnose a build, write or read failure](Troubleshooting.md).
- [Verify a sample record](Integration-checks.md#check-a-record-without-the-library) or [test an independent implementation](Integration-checks.md#build-the-offline-protocol-kit) with the [offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip).

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Implementation guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/guides.html#benchmarks) · [FAQ](https://blog.ignaciobrasca.com/senuelo/guides.html#faq)
