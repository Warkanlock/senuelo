# How Señuelo reads a billing email

The [SQLite example](Getting-started.md) retrieves `billing@example.org` using customer 42's reference, a [master key](Key-management.md) and the field context `tenant/7/customer/42/billing-email`.

## What a write stores

The service calls `seal` with the address and [three decoys](Choosing-decoys.md). Each candidate can occupy 0 to 253 bytes. The service commits the following columns in [one transaction](Storage.md).

| Column | Bytes | Contents |
| --- | ---: | --- |
| `customers.email_ref` | 32 | Fresh random reference, or code word |
| `senuelo_records.token` | 32 | Primary key for one record |
| `senuelo_records.record` | 1,188 | One record, or constellation, containing a header and four slots |

The total is **1,252 bytes** before indexes and database overhead. The four-byte v1 header precedes four 296-byte slots. Each slot contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag. The core selects the real slot at random and encrypts each candidate's role, length, value and padding together.

## Why the two tables have different keys

```mermaid
flowchart LR
    Key["Master key"] --> Lookup["MasterKey::lookup"]
    Ref["customers.email_ref"] --> Lookup
    Field["Tenant, customer and field"] --> Lookup
    Lookup -->|"32-byte token"| Query["SELECT by token"]
    Query --> Record["1,188-byte record"]
```

The service computes the token locally with `key.lookup(context, &code)`. Build the context from authorized IDs and a fixed field name. The encoding must match byte for byte. For example, `42` and `042` yield different contexts.

Joining `email_ref` directly to `token` skips the key derivation and fails to identify the record. Writing the same address twice generates independent references. The token calculation takes no email address as input, so the index cannot identify customers who share an address.

## What a read does

1. Read `email_ref` for customer 42.
2. Pass the key, context and reference to the SQLite adapter's `resolve`. It derives the token and binds it to one query.

   ```sql
   SELECT record FROM senuelo_records WHERE token = ?1
   ```

3. The core authenticates every slot, validates the four plaintexts and requires exactly one real field. It returns `billing@example.org` only after all checks pass.
4. On any failure, including an invalid decoy, return [one error](Troubleshooting.md) without plaintext.

## What remains visible

The [snapshot model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes an observer can associate customer 42 with the encrypted record. The observer sees public IDs, record counts and fixed sizes. A live observer also sees when the same token appears again.

Restoring both tables to an earlier valid state can recover an older email. [Wire format v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) cannot identify the newest valid version.
