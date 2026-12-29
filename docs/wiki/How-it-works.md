# How Señuelo reads a billing email

The [pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) retrieves a phone number to retry a text. A billing service follows the same steps to send an invoice. The [SQLite example](Getting-started.md) retrieves `billing@example.org` using customer 42's reference, a [master key](Key-management.md) and the field context `tenant/7/customer/42/billing-email`.

**If I can match a customer to an encrypted record, can I tell which slot holds the email?** The [snapshot model](https://blog.ignaciobrasca.com/senuelo/spec/#81-observer) gives the reader both rows and their relationship. The goal is to keep the real slot hidden even then. All four slots take the same space. Each label sits inside the encrypted data.

**Does each decoy need a customer row?** No. The customer row holds one public reference for this field. The service stores the encrypted email and decoys together in one record. V2 also supports [separate value rows](Storage.md#separate-value-rows) in a shared table. Both layouts require the reader to verify every slot.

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

The two tables have no shared lookup column. The service computes the token locally from the reference with `key.lookup(context, &code)`. A direct join on `email_ref = token` skips that calculation.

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

**Will I get a decoy with the wrong key?** No. A failed read returns no address. The service must never send a message to a decoy.

## What remains visible

The [snapshot model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes an observer can associate customer 42 with the encrypted record. The observer sees public IDs, record counts and fixed sizes. A live observer also sees when the same token appears again.

If someone restores both tables from an older snapshot, the previous address can still pass verification. Neither wire format can identify the newest valid version.

**Do I gain more confidentiality than with a single padded, authenticated ciphertext?** Neither [v1](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) nor [v2](https://blog.ignaciobrasca.com/senuelo/spec/#105-scope-and-limits) makes this claim. [Compare the alternatives](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).
