# When to use Señuelo

Start with the read your application needs. If you already know the row and field, you can [resolve a code word](How-it-works.md). If you only know the field value, Señuelo has no index to find the row.

Use synthetic data to evaluate these examples. Each field needs three [application-supplied decoys](Choosing-decoys.md). Each of the four values can occupy up to 253 bytes.

## Send an invoice by customer ID

An invoice identifies customer 42 in tenant 7. The billing service needs the email address. A report only needs to count invoices per customer.

1. Build the context `tenant/7/customer/42/billing-email`.
2. Store the code word in `customers.email_ref`. [Commit both rows together](Storage.md).
3. To send the invoice, fetch customer 42's reference. Pass the reference, context, and [master key](Key-management.md) to `resolve` to recover `billing@example.org`.

The report can group invoices by customer ID without reading an address. The reference cannot enforce unique emails or answer a lookup by email. Try the [SQLite quickstart](Getting-started.md) or [PostgreSQL billing example](Storage.md#postgresql).

## Notify a customer about a pickup

A warehouse display can list ready orders without retrieving a phone number. The pickup queue carries only the order ID.

1. Use the context `tenant/7/order/84/pickup-phone`. Apply the same country and number format rules to each candidate.
2. Store a new code word in `orders.pickup_phone_ref` and commit the protected record in the same transaction.
3. When order 84 becomes ready, authorize the notification worker, load the reference, and resolve it with the matching context. Keep the phone number out of the queue and logs.

The worker still receives the phone number. This design does not hide it from a delivery provider or hide repeated reads from a live observer.

Run the [pickup example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/pickup.rs) from a checkout of `main`. It uses synthetic numbers in an in-memory SQLite database and sends no messages. It verifies that order 84's reference resolves in its own context and fails in order 85's context.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

## Replay a simulated seat assignment

The [seat example](Choosing-decoys.md) draws four seats independently from the same 64 labels. Each draw starts with every seat available. The example runs in memory. To save a result for later, use a row per simulation draw.

1. Build the context `simulation/7/draw/42/seat`.
2. Save the code word in `draws.seat_ref` for simulation 7, draw 42. Keep both IDs public.
3. Fetch the reference by those IDs and call `resolve` to recover the assigned seat.

This lets you review one draw. A booking service that must prevent two sales of seat A2 needs a separate inventory constraint. The simulation permits duplicates.

## Account for storage and access

Each stored field adds a 32-byte reference to the application row. The separate `senuelo_records` row holds a 32-byte token and a 1,188-byte encrypted record. That totals 1,252 bytes per field before indexes and database overhead. A live database observer can see repeated token lookups.

[Compare the measured interfaces](https://blog.ignaciobrasca.com/senuelo/#benchmarks) or [rerun the benchmarks](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md).

## When to choose another design

| Requirement | Consider | Reason |
| --- | --- | --- |
| Encrypt one field without decoys or a separate reference | Direct authenticated encryption with a standard AEAD library | One ciphertext avoids the four-slot record and the second table. |
| Keep key custody and access decisions outside the application | An external token vault with a resolution policy | The vault can authorize each request. Señuelo expects the application to hold the key. |
| Search by value or enforce uniqueness | A separate index or an authoritative registry | Each write creates a fresh reference. Review what the index reveals about repeated values. |

The [protocol](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#8-security-argument-and-limits) makes no claim that decoys improve confidentiality over a single padded, authenticated ciphertext.
