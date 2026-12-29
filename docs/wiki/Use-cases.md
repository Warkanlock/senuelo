# When to use Señuelo

Use a reference when the application already knows the row and field. Each field requires a stable context, an external [master key](Key-management.md) and [three decoys](Choosing-decoys.md). Each candidate can hold up to 253 bytes.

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

Build the context `tenant/7/customer/42/billing-email` from the authorized request. Store the reference in `customers.email_ref` and [commit both rows together](Storage.md). To send an invoice, load that reference and call `resolve` with the original context and key.

The [SQLite quickstart](Getting-started.md) runs on `v1.0.0` and `main`. The [PostgreSQL billing example](Storage.md#postgresql) requires `main`.

## Notify a customer about a pickup

1. Store the reference in `orders.pickup_phone_ref`. Use `tenant/7/order/84/pickup-phone` and apply the same country and format rules to all four phone numbers.
2. Place only order ID 84 in the pickup queue.
3. Authorize the worker, load the reference and reconstruct the context before resolving the number. Keep the number out of logs.

Run the [SQLite pickup example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/pickup.rs) from `main`.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The worker verifies the number for order 84 and rejects the same reference under order 85's context. It sends no messages. In a delivery system, both the worker and the provider receive the phone number.

## Replay a simulated seat assignment

The [seat example](Choosing-decoys.md#try-the-64-seat-example) draws four seats independently from 64 labels. To persist the result, store the reference in `draws.seat_ref` and use `simulation/7/draw/42/seat` as context. Fetch the reference by simulation and draw IDs to recover the assigned seat.

Draws can repeat. A booking service needs a separate inventory constraint to prevent duplicate sales.

## Account for storage and access

Each field occupies **1,252 bytes** before indexes and database overhead. The application stores a 32-byte reference. The protected table stores a 32-byte token and a 1,188-byte record. Each [read](How-it-works.md) fetches one complete record. A live observer can detect repeated token lookups. See the [database benchmarks](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md#database-reads) for query costs.

## When to choose another design

| Requirement | Design consideration |
| --- | --- |
| Encrypt one field without decoys or a reference | Direct authenticated encryption can store a single ciphertext on the row. |
| Keep keys and access decisions outside the application | A token vault can enforce authorization on each request. Señuelo requires an application-held key. |
| Search by value or enforce uniqueness | A separate index or registry can enforce these constraints. Assess which repeated values it reveals. |

The [specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#8-security-argument-and-limits) makes no claim that decoys increase confidentiality over one padded, authenticated ciphertext.
