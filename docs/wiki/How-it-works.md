# How Señuelo reads a billing email

A report can count invoices by customer ID. Only the billing service needs the email address. In the [SQLite example](Getting-started.md), the customer row holds a random reference. The billing service uses the reference to recover `billing@example.org`.

## How the service finds the original

1. **Find the group.** The service combines the reference with its [master key](Key-management.md) and the field context `tenant/7/customer/42/billing-email`. The context identifies the tenant, customer and field. Together these inputs let the service calculate where to read.
2. **Check every entry.** Each encrypted entry, or slot, holds one candidate address and its role. Decoys give the original several possible positions. No visible column marks the original, and there is no shortcut to just that slot.
3. **Return one address.** The service verifies the complete group and requires exactly one original. A wrong key or a damaged decoy prevents recovery. The application never gets a decoy as a fallback.

The [browser demo](Home.md#follow-one-field) uses v2 with [separate value rows](Storage.md#separate-value-rows). The billing example below packs all four slots into one v1 record. Both layouts keep one customer row per customer.

## What a write stores

The billing example uses v1. The service calls `seal` with the field context, the address and [exactly three decoys](Choosing-decoys.md). Each value can occupy 0 to 253 bytes. The service writes three columns across two tables in [one transaction](Storage.md).

| Column | Bytes | Contents |
| --- | ---: | --- |
| `customers.email_ref` | 32 | Fresh random reference, or code word |
| `senuelo_records.token` | 32 | Primary key for one record |
| `senuelo_records.record` | 1,188 | A header and four encrypted slots. The slots form a constellation. |

The three columns take **1,252 bytes** before indexes and database overhead. The record starts with a four-byte v1 header followed by four 296-byte slots. Each slot contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag.

The Rust core draws a fresh reference independently of the email and decoy values. It chooses a slot for the email uniformly at random and fills the other slots in the order the service supplied the decoys. In each slot it encrypts the role, length, value and padding together.

## Why the two tables have different keys

```mermaid
flowchart TB
    Key["Master key"] --> Lookup["MasterKey::lookup"]
    Ref["customers.email_ref"] --> Lookup
    Field["Field context"] --> Lookup
    Lookup -->|"32-byte token"| Query["SELECT by token"]
    Query --> Record["1,188-byte record"]
```

The two tables have no shared lookup column. The service computes the token locally from the reference with `key.lookup(context, &code)`. Joining on `email_ref = token` cannot reproduce that calculation. The database never needs the master key.

Build the context from authorized tenant and customer IDs and a fixed field name. Every byte must match on read. Using `042` in place of `42` changes the context.

Writing the same address twice generates independent references. The token calculation never uses the email address, so the index can't tell you which customers share one.

## What a read does

1. Authorize the request and start a [read transaction](Storage.md#read-one-version-of-a-field). Read `email_ref` for customer 42. If you rotate keys, fetch the key epoch in the same query.
2. Pass the transaction, key, context and reference to the SQLite adapter's `resolve`. It derives the token and binds it to `?1` in a single query for the record.

   ```sql
   SELECT record FROM senuelo_records WHERE token = ?1
   ```

3. The core authenticates every slot, validates the four plaintexts and checks that exactly one slot holds the real field. Once `resolve` succeeds, commit the read transaction and return `billing@example.org`.

If any check fails, even for a decoy, return [the same error](Troubleshooting.md) to the caller without releasing plaintext.

## What remains visible

The [snapshot model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes an observer can associate customer 42 with the encrypted record. [The goal](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) is to hide the original slot even then. Public IDs, record counts and fixed sizes remain visible. A live observer also sees when the same token appears again.

If someone restores both tables from an older snapshot, the previous address can still pass verification. Neither wire format can identify the newest valid version.

**Do I gain more confidentiality than with a single padded, authenticated ciphertext?** Neither [v1](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) nor [v2](https://blog.ignaciobrasca.com/senuelo/spec/#105-scope-and-limits) makes this claim. [Compare the alternatives](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).
