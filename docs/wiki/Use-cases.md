# When to use Señuelo

Use Señuelo when you already know which row and field to read. Keep the [master key](Key-management.md) outside the database and use the same field context on reads and writes. Supply [three decoys](Choosing-decoys.md) on each write. The field and each decoy can hold up to 253 bytes.

## Send an invoice by customer ID

A report groups invoices by customer ID. Only the billing service needs the address.

```mermaid
flowchart TB
    Invoices[("Invoices")] -->|"customer ID"| Report["Invoice counts"]
    Invoices -->|"customer ID"| Billing["Billing service"]
    Billing -->|"read reference"| Row[("Customer 42")]
    Row -->|"email_ref"| Read["resolve"]
    Key["Key and context"] --> Read
    Read -->|"verified address"| Send["Invoice delivery"]
```

Build the context `tenant/7/customer/42/billing-email` from the authorized request. Store the reference in `customers.email_ref` and [commit the customer row and encrypted record together](Storage.md). To send an invoice, load that reference and call `resolve` with the original context and key.

The [SQLite quickstart](Getting-started.md) runs on `v1.0.0` and `main`. The [PostgreSQL billing example](Storage.md#postgresql) requires `main`.

## Notify a customer about a pickup

1. Apply the same country and format rules to all four phone numbers. For order 84, use the context `tenant/7/order/84/pickup-phone` and store the reference in `orders.pickup_phone_ref`.
2. Put only the order ID in the pickup queue.
3. After authorization, the worker loads the reference, rebuilds the context and calls `resolve` to get the number. Keep the number out of logs.

Run the [SQLite pickup example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/pickup.rs) from `main`.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The example checks that the worker can recover the number for order 84 and that the same reference fails with order 85's context. It sends no messages. In a delivery system, both the worker and the provider receive the phone number.

## Replay a simulated seat assignment

The [seat example](Choosing-decoys.md#try-the-64-seat-example) draws one assignment and three decoys independently from 64 seat labels. It checks the assignment in memory.

To save the result, use `simulation/7/draw/42/seat` as context and store the reference in `draws.seat_ref` in the same transaction as the encrypted record. Fetch the reference by simulation and draw IDs to recover the assigned seat.

Draws can repeat. A booking service needs a separate inventory constraint to prevent duplicate sales.

## Account for storage and access

Each field takes **1,252 bytes** before indexes and database overhead. The application row holds a 32-byte reference. The protected table holds a 32-byte token and a 1,188-byte record.

Each [read](How-it-works.md) fetches the complete record. Anyone watching the queries can recognize repeated lookups of the same token. The [database benchmarks](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#database-reads) time token derivation, the query and verification together.

## When to choose another design

| If you need to | Consider |
| --- | --- |
| Encrypt one field without decoys or a reference | Direct authenticated encryption can store a single ciphertext on the row. |
| Keep keys and access decisions outside the application | A token vault can enforce authorization on each request. Señuelo requires an application-held key. |
| Search by value or enforce uniqueness | A separate index or registry can enforce these constraints. Assess which repeated values it reveals. |

The [specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#8-security-argument-and-limits) makes no claim that decoys increase confidentiality over one padded, authenticated ciphertext.
