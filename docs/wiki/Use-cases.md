# When to use Señuelo

Use Señuelo when a service must recover a value later and other systems can work with an ID or a reference. If nobody needs the original, consider leaving it out of storage entirely.

[Search use cases by task or field](https://blog.ignaciobrasca.com/senuelo/guides.html#when) or jump to the [runnable examples](#run-an-example).

## Decide who needs the value

For each workflow, identify what a queue, report or export can carry and which service needs the original. These are application designs. The examples below show the storage and lookup code.

| Task | What other systems can use | Who needs the protected field |
| --- | --- | --- |
| Retry a pickup text | Support queues the order ID | The notification worker reads the phone number. |
| Resend a receipt | Accounting exports invoice IDs and totals | The mail worker reads the billing email. |
| Reprint a shipping label | Warehouse staff see shipment IDs and items | The label service reads the delivery address. |
| Check membership | The front desk sees a pass ID and an eligibility result | The verification service reads the membership number. |
| Reissue a ticket | Support sees the booking ID and event | The ticket service reads the assigned seat. |
| Open a parcel locker | The kiosk submits a pickup ID | The locker controller reads the assigned locker code. |
| Arrange a warranty repair | The help desk tracks a repair ID and status | The repair service reads the device serial number. |

Check the [253-byte limit](Choosing-decoys.md) for every candidate, including the full encoded address. A decoy never creates a shipment or reserves a seat. It occupies another possible position for the real value in the [encrypted record](How-it-works.md).

## Share work across systems

For a label reprint, put the shipment ID on the queue. The label service checks permission, reads the current reference by ID and recovers the address. A retry after key rotation then uses the current reference. If you copy a reference into another system, the same bytes can link those copies and a later write can replace the reference.

Keep the [master key](Key-management.md) in an external key manager. Your application decides which writers and readers can load it. A reporting database, support dashboard and retry queue need no key. A service that sends the original to a printer or provider must also account for copies that recipient keeps.

## Report across two databases

Finance needs the combined invoice total. Each branch needs its own billing email. In the [two-branch demo](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys), start with **No key**. The report shows $120 for North and $80 for South. Choose **North key** or **South key** to reveal only that branch’s email. The total stays at $200.

To run the same report with two in-memory SQLite databases, save [`branches.mjs`](https://blog.ignaciobrasca.com/senuelo/branches.mjs) and [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) together. Use Node.js 22.13 or later for built-in SQLite support.

```sh
node branches.mjs
```

```text
Total (USD) 200
billing@example.org
accounts@example.org
```

The script holds both keys so it can check that each one fails on the other branch. In your app, give each branch worker access to its own key and send only the totals to Finance. Decoys hide the position of each address within its encrypted rows. The separate keys limit access by branch.

To prepare for key loss, [back up each key with three custodians](Key-management.md#recover-a-lost-master-key). The [SQLite and PostgreSQL adapters](Storage.md) each work within one database. Commit the reference and every encrypted entry together and read them in one consistent snapshot. Even [separate value rows](Storage.md#separate-value-rows) belong in the same transaction. The adapters cannot coordinate a write across independent databases.

The [Rust example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/independent_stores.rs) uses two SQLite databases with separate keys. [Follow the setup](https://blog.ignaciobrasca.com/senuelo/guides.html#independent-stores) or run it from a checkout of `main`.

```sh
cargo run --locked -p senuelo-sqlite --example independent_stores
```

## Run an example

Each example uses synthetic data and runs from the [repository root](Getting-started.md). None sends messages.

| Application | Lookup input | Recovered value | Available in |
| --- | --- | --- | --- |
| [Billing service](#send-an-invoice-by-customer-id) | Customer ID 42 | `billing@example.org` | SQLite on `v1.0.0` and `main`, PostgreSQL on `main` |
| [Pickup worker](#notify-a-customer-about-a-pickup) | Order ID 84 | `+12025550142` | SQLite on `main` |
| [Seat simulation](#replay-a-simulated-seat-assignment) | In-memory reference and record | One label from A1 to H8 | Rust core on `v1.0.0` and `main` |

Keep the [master key](Key-management.md) outside the database. Every read requires the original key and field context. These v1 examples use [exactly three decoys](Choosing-decoys.md) on each write. The field and each decoy can hold up to 253 bytes.

## Send an invoice by customer ID

A report groups invoices by customer ID. Only the billing service needs the address.

```mermaid
sequenceDiagram
    participant Report as Reports
    participant DB as Database
    participant App as Billing
    Report->>DB: Group invoices by customer ID
    DB-->>Report: IDs and counts
    App->>DB: Read customer 42
    DB-->>App: email_ref
    App->>App: Derive token with key and context
    App->>DB: Fetch record by token
    DB-->>App: Four encrypted slots
    App->>App: Verify slots and recover email
```

Build the context `tenant/7/customer/42/billing-email` from the authorized request. Store the reference in `customers.email_ref` and [commit the customer row and encrypted record together](Storage.md). When reading, fetch the reference and call `resolve` in [one snapshot](Storage.md#read-one-version-of-a-field).

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

The `Input` and `Read` lines should both show `billing@example.org`.

For PostgreSQL, [start a disposable local server](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql) and set `SENUELO_POSTGRES_URL`. Run the [billing example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs) on `main`.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

The example reads both rows after commit and prints `Verified the billing email after commit.`

## Notify a customer about a pickup

Support can retry the text without displaying a phone number. The order stores a reference. The three decoys live alongside the encrypted number in a separate record. No decoy creates a new order or queues an extra text.

1. Apply the same country and format rules to all four phone numbers. For order 84, use the context `tenant/7/order/84/pickup-phone` and store the reference in `orders.pickup_phone_ref`.
2. Put only the order ID in the pickup queue.
3. After authorization, the worker loads the reference, rebuilds the context and calls `resolve` to get the number. Keep the number out of logs.

Run the [SQLite pickup example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/pickup.rs) from `main`.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The example recovers the number for order 84 and checks that the same reference fails with order 85’s context. It prints `Verified pickup lookup and rejected a different order context.` In a delivery system, both the worker and the provider receive the phone number. Limit what each logs and retains.

## Replay a simulated seat assignment

The [seat example](Choosing-decoys.md#try-the-64-seat-example) draws one assignment and three decoys independently from 64 seat labels. It opens the record directly with `MasterKey::open`.

```sh
cargo run --locked -p senuelo --example seat
```

After comparing the recovered seat with the original draw, the program prints `Verified one synthetic seat assignment.`

To save the result, use `simulation/7/draw/42/seat` as context and store the reference in `draws.seat_ref` in the same transaction as the encrypted record. Fetch the reference by simulation and draw IDs to recover the assigned seat.

Draws can repeat. A booking service needs a separate inventory constraint to prevent duplicate sales.

## Account for storage and access

Storing one field in the v1 examples takes **1,252 bytes** before indexes and database overhead. The application row holds a 32-byte reference. The protected table holds a 32-byte token and a 1,188-byte record. In [v2](Choosing-decoys.md#choose-a-count), the size depends on the decoy count and layout.

Each [read](How-it-works.md) fetches the complete record. Anyone watching the queries can recognize repeated lookups of the same token. The [database benchmarks](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#database-reads) time token derivation, the query and verification together.

## When to choose another design

| If you need to | Consider |
| --- | --- |
| Encrypt one field without decoys or a reference | Direct authenticated encryption can store a single ciphertext on the row. |
| Keep keys and access decisions outside the application | A token vault can enforce authorization on each request. Señuelo requires an application-held key. |
| Search by value or enforce uniqueness | A separate index or registry can enforce these constraints. Assess which repeated values it reveals. |

The [specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#8-security-argument-and-limits) makes no claim that decoys increase confidentiality over one padded, authenticated ciphertext.
