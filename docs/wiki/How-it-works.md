# How Señuelo reads a billing email

Customer 42 uses `billing@example.org`. In the [SQLite example](Getting-started.md), the customer row holds a random reference called a **code word**. The billing service needs that reference, the field's context, and its [master key](Key-management.md) to recover the address.

## What a write stores

The service calls `seal` with the email and [three decoys](Choosing-decoys.md). The example uses `orders@example.org`, `support@example.org`, and `accounts@example.org`. Each value can occupy up to 253 bytes.

The service commits both rows in [one transaction](Storage.md). These three columns take 1,252 bytes per field before indexes and database overhead.

| Column | Bytes | What the database holds |
| --- | ---: | --- |
| `customers.email_ref` | 32 | The code word, fresh on every write |
| `senuelo_records.token` | 32 | The primary key for the protected record |
| `senuelo_records.record` | 1,188 | One **constellation**, a header and four encrypted slots |

Each slot contains one candidate. Señuelo chooses the real slot at random and encrypts each candidate's role, length, value, and padding together. Every slot occupies 296 bytes, even when the addresses differ in length. The four slots share a four-byte version header.

## Why the two tables have different keys

The code word identifies a write. The token tells the database which record to fetch. The service computes the token locally with `key.lookup(context, &code)`. A SQL join on `email_ref = token` cannot reproduce that calculation.

The context tells the service which field it expects to read. In the example, the exact bytes are `tenant/7/customer/42/billing-email`. The service builds this string from the trusted tenant and customer IDs and a fixed field name. Even changing `42` to `042` changes the input to the lookup.

Writing the same address again draws a fresh code word. The token calculation takes no email address as input, so the index cannot answer "Which customers share this email?"

## What a read does

1. The service reads `email_ref` for customer 42.
2. The SQLite adapter's `resolve` function computes the token and binds it to one query.

   ```sql
   SELECT record FROM senuelo_records WHERE token = ?1
   ```

3. The service calls `open` through the adapter. It verifies all four slots and checks that exactly one contains the real field.
4. The service receives `billing@example.org`. If any slot fails verification, even a decoy, the service receives [one error](Troubleshooting.md) and no value.

## What remains visible

The [snapshot model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) assumes that someone with a database copy can already associate customer 42 with the correct constellation. The reader can see customer IDs, record counts, and the fixed record size. The design aims to keep the email and its slot private without relying on the two tables staying unlinked.

A live database observer can see when the service asks for the same token again. Restoring both tables to an earlier valid state can return an older address. [Protocol v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) provides no way to tell which valid version is newest.
