# Señuelo developer guide

Support can request another pickup text for order 84. Finance can include the $120 sale in a report. Both jobs work without the customer's phone number. The messaging service recovers it when it sends the text.

[Try the browser demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) · [Run an example](Examples.md) · [Read the alpha specification](https://blog.ignaciobrasca.com/senuelo/spec/)

## How it works

The order holds a random reference in place of the phone number. This follows the [code word idea](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) in Ignacio Brasca's original proposal. The reference contains no part of the number and grants no permission to read it.

Give Señuelo one phone number. It can [generate three fictional numbers](Choosing-decoys.md#generate-the-values) called **decoys** or use numbers you supply. Señuelo picks a random position for the original. It encrypts each number with a label that says whether the number is real or a decoy. Your app saves the four entries in a second table.

The messaging service checks permission first. It uses its key, the reference and trusted field settings to [find and check every entry](How-it-works.md#how-the-service-finds-the-right-rows). It sends the text only to the number labeled "real".

## Who sees what?

| Access | What is visible |
| --- | --- |
| Sales report | Order ID and amount. The reporter can work without even reading the reference. |
| Orders export | Public order details and a random reference. |
| Full database copy | The orders plus encrypted entries. Counts, sizes and links between rows may be visible. The key lives elsewhere. |
| Messaging service | The number after the service authorizes the job and verifies the whole group. |

[Try separate PostgreSQL logins](Storage.md#try-separate-postgresql-logins) to see the database enforce the column permissions.

## Why decoys?

Imagine someone copies both tables and knows which four entries belong to the order. All four have the same size. Reading the numbers or their labels requires the key. A random guess has a [1 in 4 chance](https://blog.ignaciobrasca.com/senuelo/spec/#105-scope-and-limits) of picking the right entry. Even then the number stays encrypted.

If you only need to keep the number private, encrypting one column costs less. Señuelo keeps even the encrypted number off the order and hides which entry holds it. There is [no evidence](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) that decoys make the number harder to decrypt. [Compare alternatives](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).

## How safe is it?

Señuelo is in alpha and awaits independent review. The [security goal](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) covers one database copy without the key. Keep the key outside the database. If someone gets the key or controls the service, treat every number they can recover as exposed.

[Authenticated encryption](https://developers.google.com/tink/aead) also lets the service check that each entry belongs to this order and field. The service returns no number if even one decoy is missing or damaged.

## Follow one field

[Pick a task](https://blog.ignaciobrasca.com/senuelo/#when) or change **Use case** in the demo. Compare a benefits check, a supplier payment and a credential rotation. Each uses a different value, set of decoys and service. Switching tasks keeps the decoy count and creates a fresh reference. The demo stops at recovery. It sends no payments or requests to providers.

Use **+** or **−** next to the value, or type a count from 1 to 255. Each change keeps your value and remaining decoys, creates a fresh reference and saves the sample and temporary key in this tab. Choose **Reset sample** in the demo or Guides to clear both.

Each duck represents one value. Select a duck to inspect an input, then choose **Recover value**. The ducks now appear in storage order. Select one to highlight its encrypted row and the value the service read. Picking a decoy never changes what the app receives.

Choose **Continue in guides** to inspect the same encrypted rows in this tab. They start with their labels hidden. Select **Recover** to see where the original landed. Choose **Try the demo** to bring your changes back.

In a fresh tab, the [demo](https://blog.ignaciobrasca.com/senuelo/#demo) opens on order 84. The order export shows the ID and a reference. The shared table holds eight encrypted rows for two orders.

1. Select **Recover value**. The service uses a separate key to find the rows and check all four labels. Open **Trace the encrypted rows** and choose [Key lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup). The service calculates four row IDs for order 84. Select **Real value** or **Decoy** to inspect a row. The demo remembers the inputs for this illustration. A normal read returns only the real value.
2. Choose **Database copy**. The same eight rows remain. The demo removes the labels and links it drew for the service. The database stores no list of rows for the order.
3. Choose **Encrypt again**, then **Recover value** and **Key lookup**. The reference and row IDs change. The recovered number stays the same.

The demo uses [separate value rows](Storage.md#separate-value-rows). You can also pack every encrypted value for one field into one record. Both layouts support [1 to 255 decoys](Choosing-decoys.md#choose-a-count). [Compare the layouts](https://blog.ignaciobrasca.com/senuelo/guides.html#value-rows).

## Where the design fits

- **You know which field to read.** Each value can hold up to 253 bytes. You cannot search these references by phone number. [Compare use cases and alternatives](Use-cases.md).
- **You can restrict access to the key.** Keep the [master key](Key-management.md) outside the database. A compromised service with the key and access to the data can recover values.
- **You can accept the visible information.** Counts and sizes remain visible. Query logs can group rows. An older value can pass verification after a restore. Review the [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) before evaluating the alpha.

## Run the phone example

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`workflow.mjs`](https://blog.ignaciobrasca.com/senuelo/workflow.mjs) in one folder. Run the example there with Node.js 22 or later.

```sh
node workflow.mjs order
```

Expect a $120 report, a queue with order ID 84 and a worker result of `+12025550142`. A different ID or a missing row returns no value. The example uses a temporary key and keeps all four rows in memory. It sends no texts.

```mermaid
flowchart LR
    Input["One phone number"] --> Write["encrypt with three phone decoys"]
    Write --> Ref["Random reference"]
    Write --> Rows["Four encrypted rows"]
    Ref --> Read["recover"]
    Rows --> Read
    Key["Service key"] --> Write
    Key --> Read
    Read --> Value["One verified number"]
```

[Read the source](https://github.com/Warkanlock/senuelo/blob/main/site/src/workflow.ts) or [run the two-branch report](Use-cases.md#report-across-two-databases). The report combines invoice totals while each billing service keeps its own database and key.

## Choose an interface

The [examples by language](Examples.md) use three decoys and accept a configurable count. Download the JavaScript module or CLI, or build from `main`. The v1.0.0 libraries support only the older fixed-count format.

| Interface | Try it |
| --- | --- |
| [JavaScript](Examples.md#javascript) | Run the example with Node.js or [find a stored record](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) with the same module. |
| [Python](Examples.md#python) | Pass bytes to the shared library with `ctypes`. |
| [Rust](Examples.md#rust) | Seal a field in memory or [install the crates](Getting-started.md#install-the-rust-crates). |
| [Shell](Examples.md#shell) | [Install the CLI](Command-line.md#install-the-cli) and choose the count per write. |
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
