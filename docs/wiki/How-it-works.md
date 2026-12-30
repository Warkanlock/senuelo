# How Señuelo reads a billing email

In the [SQLite example](Getting-started.md), two customers share a table of eight encrypted rows. The billing service needs the address for customer 42. A reporting job can count customers without reading an address.

## What a write stores

The service creates a random 32-byte reference independent of the email. Its [field policy](Choosing-decoys.md#choose-a-count) sets three decoys for each address in this example. The writer chooses a [random position](https://blog.ignaciobrasca.com/senuelo/guides.html#slots) for the real address among four candidates. It encrypts each candidate with its role, length and padding.

The application commits the reference and four encrypted rows in [one transaction](Storage.md#separate-value-rows).

| Column | Stored bytes for one address |
| --- | ---: |
| `customers.email_ref` | 32 |
| `field_values.id` | 4 × 32 |
| `field_values.slot` | 4 × 296 |

That totals **1,344 bytes** before indexes and database metadata. Each [encrypted slot](https://blog.ignaciobrasca.com/senuelo/guides.html#bytes) contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag. No column says which row holds the real address. Even someone who can group the four rows sees four encrypted candidates.

## How the service finds the right rows

```mermaid
flowchart TB
    Key["Billing service key"] --> IDs["Derive four row IDs"]
    Ref["customers.email_ref"] --> IDs
    Field["Trusted field context and count"] --> IDs
    IDs --> Query["Fetch four rows from field_values"]
    Query --> Verify["Authenticate every row"]
    Verify --> Value["One billing address"]
```

The [original proposal](https://blog.ignaciobrasca.com/senuelo/spec/#prior-art-from-three-tables-to-a-computed-lookup) organized code words in a third table. Here the service computes the connection locally with its [master key](Key-management.md), the reference and trusted field settings. The reference contains no row IDs. The protected table has no matching reference column. The database never needs the key.

The context `tenant/7/customer/42/billing-email` identifies the tenant, customer and field. Build it from an authorized request. Every byte must match on read. Using `042` in place of `42` changes the context. [Try a different order ID](https://blog.ignaciobrasca.com/senuelo/guides.html#use-cases) in the pickup example.

## What a read does

1. Authorize the request. Start a [read transaction](Storage.md#read-one-version-of-a-field) and read `email_ref` for customer 42. If you rotate keys, fetch the key epoch in the same query.
2. Pass the transaction, key, policy, context and reference to `rows::resolve`. The adapter fetches all four rows by ID in one query.
3. The service restores the slot order, authenticates every slot and checks that exactly one has the real role. Commit the read transaction before returning `billing@example.org`.

A missing or damaged decoy fails the whole read. Roll back and return [one error](Troubleshooting.md) without releasing any candidate.

The [packed layout](Storage.md#packed-records) follows the same checks. One lookup token selects the complete record instead of four row IDs.

## What remains visible

The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md) allows an observer to group the rows. Public IDs, counts and sizes remain visible. A live observer can see which IDs the service reads together. A consistent restore can bring back an older valid address.

Decoys conceal the real value's position in a database copy without the key. Encryption protects the address itself. The [specification](https://blog.ignaciobrasca.com/senuelo/spec/#105-scope-and-limits) claims no extra confidentiality over a single padded, authenticated ciphertext. [Compare the alternatives](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).
