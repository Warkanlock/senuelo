# Señuelo developer guide

When support retries a pickup text, the queue needs an order ID. The messaging service needs a phone number. Store a **reference** on the order and keep the **key** with the service. Señuelo encrypts the number and its **decoys** in a separate table. The worker recovers the number only after it checks every encrypted value.

[Try the browser demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) · [Run an example](Examples.md) · [Read the alpha specification](https://blog.ignaciobrasca.com/senuelo/spec/)

## Why decoys?

The order holds a random reference in place of the phone number. This follows the [code word idea](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) in Ignacio Brasca’s original proposal. What if someone can still tell which encrypted rows belong to that order?

Your application supplies a few fictional numbers called **decoys**. Señuelo places the original at a random position and encrypts each number together with its role. The entries have the same size. Even if a reader can group the entries for one order, the copy has no visible label identifying the original. The [security goal](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) covers one database copy without the key.

Choose decoys when you want the original to be one of several encrypted candidates with no visible role. Encryption protects the numbers. A single padded, authenticated ciphertext is simpler if all you need is confidentiality. Señuelo [claims no confidentiality gain](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) over that option.

## Follow one field

Try a value in the [demo](https://blog.ignaciobrasca.com/senuelo/#demo). The database panel shows four encrypted rows for that field. Open [Key lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup) in the browser demo. Two contacts share a table of eight encrypted rows. Each contact contributes one phone number and three decoys.

1. Select **Real value** or **Decoy**. The demo remembers the inputs so you can inspect each row. The service uses its key, the reference and the field settings to locate four rows for this contact. It checks all four and returns only the real value.
2. Choose **Database copy**. The same eight rows remain. The demo removes its labels and the links it drew for the service. The database stores no list of rows for the contact.
3. Choose **Encrypt again** and return to **Key lookup**. The reference and row IDs change. The recovered number stays the same.

The demo uses [separate value rows](Storage.md#separate-value-rows). You can also pack every encrypted value for one field into one record. Both layouts support [1 to 255 decoys](Choosing-decoys.md#choose-a-count). [Compare the layouts](https://blog.ignaciobrasca.com/senuelo/explorer.html#value-rows).

## Where the design fits

- **You know which field to read.** Each value can hold up to 253 bytes. You cannot search these references by phone number. [Compare use cases and alternatives](Use-cases.md).
- **You can restrict access to the key.** Keep the [master key](Key-management.md) outside the database. A compromised service with the key and access to the data can recover values.
- **You can accept the visible information.** Counts and sizes remain visible. Query logs can group rows. An older value can pass verification after a restore. Review the [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) before evaluating the alpha.

## Run the phone example

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) in one folder. Run the example there with Node.js 22 or later.

```sh
node phone.mjs
```

Expect `+12025550142`. The example uses a temporary key and keeps all four rows in memory. It sends no texts.

```mermaid
flowchart LR
    Input["Phone and three decoys"] --> Write["encrypt"]
    Write --> Ref["Random reference"]
    Write --> Rows["Four encrypted rows"]
    Ref --> Read["recover"]
    Rows --> Read
    Key["Service key"] --> Write
    Key --> Read
    Read --> Value["One verified number"]
```

[Read the source](Examples.md#store-each-value-in-its-own-row) or [run the two-branch report](Use-cases.md#report-across-two-databases). The report combines invoice totals while each billing service keeps its own database and key.

## Choose an interface

The [examples by language](Examples.md) use three decoys and accept a configurable count. Download the JavaScript module or build from `main`. The prebuilt CLI and tagged libraries support only the older fixed-count format.

| Interface | Try it |
| --- | --- |
| [JavaScript](Examples.md#javascript) | Run the example with Node.js or [find a stored record](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) with the same module. |
| [Python](Examples.md#python) | Pass bytes to the shared library with `ctypes`. |
| [Rust](Examples.md#rust) | Seal a field in memory or [install the crates](Getting-started.md#install-the-rust-crates). |
| [Shell](Examples.md#shell) | [Build the CLI](Command-line.md#install-from-main) and choose the count per write. |
| [C](Examples.md#c) | Call the C ABI with buffers you own. |
| [SQLite](Examples.md#sqlite) · [PostgreSQL](Examples.md#postgresql) | Read an email by reference in one transaction. |

## Choose a task

- [Find a use case](https://blog.ignaciobrasca.com/senuelo/guides.html#when) by task or field. Try “shipping”, “invoice” or “recovery”.
- [Compare two branch keys](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) and [run the local example](Use-cases.md#report-across-two-databases).
- [Restore a branch key with one store unavailable](Use-cases.md#restore-a-branch-key) or [prepare a backup](Key-management.md#recover-a-lost-master-key).
- [Choose a decoy count](Choosing-decoys.md) and [compare time and storage](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs).
- [Configure database transactions](Storage.md) or [migrate a fixed-count record](Storage.md#migrate-a-fixed-count-record).
- [Rotate the key](Key-management.md#rotate-one-field) or [recover from an interrupted rotation](Key-management.md#resume-an-interrupted-rotation).
- [Encrypt in a reusable buffer](Getting-started.md#write-into-a-reusable-buffer-on-main).
- [Diagnose a build, write or read failure](Troubleshooting.md).
- [Verify a sample record](Integration-checks.md#check-a-record-without-the-library) or [test an independent implementation](Integration-checks.md#build-the-offline-protocol-kit) with the [offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-spec.zip).

[Architecture](https://github.com/Warkanlock/senuelo/blob/main/docs/architecture.md) · [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) · [Implementation guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide) · [Benchmarks](https://blog.ignaciobrasca.com/senuelo/guides.html#benchmarks) · [FAQ](https://blog.ignaciobrasca.com/senuelo/guides.html#faq)
