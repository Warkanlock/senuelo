# Señuelo for JavaScript

Use this ES module to keep a UTF-8 field out of routine application queries. A pickup queue can carry an order ID. The order keeps a random reference. The notification worker uses its key to look up and recover the phone number.

Your app supplies fictional numbers as [decoys](../../../docs/decoys.md). Señuelo chooses a random position for the real number and encrypts each number with its role. A copy of the record has no visible marker for the real entry. The worker verifies every entry before returning one number. If a decoy is missing or damaged, the read fails.

The [alpha specification](../../../SPEC.md) defines two wire formats. V1 fixes the count at three decoys. [V2](../../../SPEC.md#10-wire-format-v2) accepts 1 through 255.

## Run the example

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and
[`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) in the same directory.
The module includes its dependencies. In that directory, run the example with Node.js 22 or later.

```sh
node phone.mjs
```

The [homepage example](../../phone.mjs) prints `+12025550142`. It creates a temporary key and four encrypted v2 rows in memory for one contact. No text messages are sent. See [how to retrieve those rows](#store-each-v2-slot-in-a-separate-row) from a shared table.

The field label `shop/15/phone` binds the value to the shop app, contact 15 and the phone field. Build this label from trusted identifiers and use the same label when reading. Keep the key outside the database.

The example uses `encrypt` and `recover`, short names for `sealRowsV2` and `openRowsV2`. They always use separate v2 rows. Pass the configured number of decoys to `recover`, even if the database returns fewer rows than expected.

For the packed v1 equivalent, save [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) alongside the module and run `node example.mjs`. It recovers the same fictional number for order 84 from a single record. The [explorer examples](https://blog.ignaciobrasca.com/senuelo/explorer.html#start) show this pickup workflow in other languages.

## Find the pickup number by order ID

The [short example](../../example.mjs) already has the record in memory.
In this version the worker reads the reference on the order and uses `lookup` to derive the token for the encrypted record.

Save [`lookup.mjs`](https://blog.ignaciobrasca.com/senuelo/lookup.mjs) next to `senuelo.mjs` and run `node lookup.mjs`.
The example generates three distinct decoys at write time from the [reserved fictional range](https://www.nanpa.com/numbering/555-line-numbers).
This rule keeps the example self-contained. It makes no claim about the distribution of actual customer numbers.
The two maps stand in for database tables. The records map uses hex keys because JavaScript maps compare typed arrays by identity.
Use binary parameters for the actual database.

```js
import { randomInt } from "node:crypto"
import { generateKey, seal, lookup, open } from "./senuelo.mjs"

const key = generateKey()
const field = id => `tenant/7/order/${id}/pickup-phone`
const phone = "+12025550142" // Fictional checkout input

// Use the reserved 555-0100 to 555-0199 range for this example.
const decoys = new Set()
while (decoys.size < 3) {
  const candidate = "+12025550" + randomInt(100, 200)
  if (candidate !== phone) decoys.add(candidate)
}
const { reference, token, record } = seal(key, field(84), phone, [...decoys])

const index = bytes => Buffer.from(bytes).toString("hex")
const orders = new Map([[84, { phoneRef: reference }]])
const records = new Map([[index(token), record]])
const job = { order_id: 84 }

// The worker has already authorized this order.
const order = orders.get(job.order_id)
if (!order) throw new Error("Field operation failed")
const context = field(job.order_id)
const search = lookup(key, context, order.phoneRef)
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(open(key, context, order.phoneRef, saved))
```

The example prints the fictional number so you can check the result.
A notification worker would pass the number directly to the messaging service and keep it out of logs.
For persistent storage, keep the key outside the database and retain it for future reads.
Authorize the operation before constructing the field context from trusted tenant, row and field identifiers.
Write the application reference and the indexed record in one transaction.
Read both rows from a consistent snapshot. See the [SQL integration guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide).

## Choose the decoy count in v2

Pass one string per decoy. Run [`configurable.mjs`](https://blog.ignaciobrasca.com/senuelo/configurable.mjs) with Node.js to recover the same pickup number from a packed v2 record with two decoys.

To compare the two v2 layouts, try the same locker assignment in both. Only `C01` is assigned. The two fictional lockers are decoys. The packed record below takes 893 bytes, including the public count and three 296-byte slots.

```js
import { generateKey, sealV2, lookupV2, openV2 } from "./senuelo.mjs"

const key = generateKey()
const field = "warehouse/7/locker"
const { reference, token, record } = sealV2(key, field, "C01", ["B23", "D19"])
const records = new Map([[Buffer.from(token).toString("hex"), record]])
const search = lookupV2(key, field, reference)
const saved = records.get(Buffer.from(search).toString("hex"))
if (!saved) throw new Error("Field operation failed")
console.log(openV2(key, field, reference, saved))
```

Run the snippet with Node.js alongside `senuelo.mjs`. It prints `C01`.
Use a consistent count for rows that should look alike. Each added decoy requires
one more slot to encrypt and authenticate. The [Rust measurements](../../../docs/benchmarks.md)
compare counts from 1 through 255. Measure JavaScript in your target runtime.

Save the wire version with the application reference. Use the authorized row's
version to choose the lookup method. Existing rows without a version use v1.
Changing the count requires a new seal and a fresh reference.

## Store each v2 slot in a separate row

The optional [separate rows profile](../../../SPEC.md#108-separate-value-rows) uses one shared table.
Run [`rows.mjs`](https://blog.ignaciobrasca.com/senuelo/rows.mjs) to recover the same locker from three rows.
The application chooses the layout, key version and decoy count from trusted field policy.
`sealRowsV2` uses the length of the decoy array, so check that it matches policy before writing.
The worker needs the same count before lookup. Never infer it from query results or retry with a different policy.

```js
import { generateKey, sealRowsV2, rowIdsV2, openRowsV2 } from "./senuelo.mjs"

const key = generateKey()
const field = "warehouse/7/locker"
const count = 2
const decoys = ["B23", "D19"]
if (decoys.length !== count) throw new Error("Field operation failed")
const { reference, rows } = sealRowsV2(key, field, "C01", decoys)
const index = id => Buffer.from(id).toString("hex")
const table = new Map(rows.map(row => [index(row.id), row]))

// The authorized worker reads the reference and fetches all rows in one snapshot.
const ids = rowIdsV2(key, field, reference, count)
const found = ids.map(id => table.get(index(id))).reverse()
console.log(openRowsV2(key, field, reference, count, found)) // C01
```

The map stands in for a database that can return rows in any order. Store the unique reference
on the application row. Each value row holds only a unique 32-byte binary `id` and a 296-byte binary `slot`.
Insert all rows and the reference in one transaction. Roll back on any conflict and seal afresh for a retry.
Reject queries that return more than `count + 1` rows and preserve duplicates for the reader to reject.
Keep the keys outside the database and discard the ID list after use.
Query logs and storage order can still reveal which rows belong together.
This layout makes no additional confidentiality claim.

## API

All functions are synchronous. Keys, references, lookup tokens and records are `Uint8Array` values.

| Call | Result |
| --- | --- |
| `generateKey()` | A fresh 32-byte master key from `crypto.getRandomValues`. |
| `encrypt(key, field, value, decoys)` | Alias of `sealRowsV2`. Returns a reference and one encrypted row per value, including decoys. |
| `recover(key, field, reference, count, rows)` | Alias of `openRowsV2`. Verifies all rows and returns the real value. |
| `seal(key, field, value, decoys)` | An object containing a fresh 32-byte `reference`, a 32-byte lookup `token` and a 1,188-byte encrypted `record`. |
| `lookup(key, field, reference)` | The lookup token. Your application fetches one complete record using this token. |
| `open(key, field, reference, record)` | The original string after all four slots authenticate and pass validation. |
| `sealV2(key, field, value, decoys)` | The same three properties with a v2 record of `5 + 296 * (decoys.length + 1)` bytes. |
| `lookupV2(key, field, reference)` | The v2 lookup token. The count is unnecessary for lookup. |
| `openV2(key, field, reference, record)` | The original string after every v2 slot authenticates and passes validation. |
| `sealRowsV2(key, field, value, decoys)` | A fresh 32-byte `reference` and an array `rows` of `{ id, slot }` pairs. Both properties of each pair are `Uint8Array` values. |
| `rowIdsV2(key, field, reference, count)` | An array of `count + 1` binary row IDs. Supply the policy's decoy count, from 1 through 255. |
| `openRowsV2(key, field, reference, count, rows)` | The original string after verifying the exact set of IDs and authenticating and validating every slot. |
| `openAny(key, field, reference, record)` | The original string from a v1 or v2 record already in hand. The prefix selects one reader. |

- `field` is the context string. Use exactly the same UTF-8 bytes for every operation on a given field. Its length must be 1 through 65,535 bytes.
- `value` is the secret string. `decoys` is an array of strings in the same format. Supply three for `seal` or 1 through 255 for `sealV2` and `sealRowsV2`. Each string may occupy 0 through 253 UTF-8 bytes.
- The client preserves embedded zero bytes and performs no normalization. It rejects unpaired surrogates and refuses to decode malformed UTF-8. Use the [Rust interface](../../../crates/senuelo/) for arbitrary binary fields.
- A failed call throws `Error("Field operation failed")`. Roll back any associated write. An empty string is a valid result.

## Limits

Never embed a persistent master key in a web page. Code running in the same page can access secrets used by that page.
The [homepage demo](https://blog.ignaciobrasca.com/senuelo/#key-lookup) uses the v2 separate rows profile. Two contacts each contribute one value and three decoys to a shared table. **Key lookup** traces four rows through a successful read. **Database copy** shows the same eight rows without the annotations.
The [v2 explorer](https://blog.ignaciobrasca.com/senuelo/explorer.html#storage) lets you choose 1 to 255 decoys before saving. Both demos remember the writer's placement in memory to illustrate the result after verification. Never store this mapping.
The downloadable module returns no placement information.

The client uses `@noble/ciphers` and `@noble/hashes`. It scans every frame.
JavaScript engines do not guarantee constant-time execution or erasure of sensitive data from memory.
The [SDK tests](../../checks/sdk.test.mjs) compare the internal byte operations against the v1 and v2 vectors
and exercise the published text interface in Node.js and offline Chrome.
