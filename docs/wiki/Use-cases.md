# When to use Señuelo

Use Señuelo when one service needs to recover a value and others can work with an ID. Start by identifying who needs the plaintext. If everyone can do their job without that value, consider leaving it out of storage entirely.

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
