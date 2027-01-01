# Señuelo for JavaScript

Use this ES module to keep a UTF-8 field out of routine application queries. A pickup queue can carry an order ID. The order keeps a random reference. The notification worker uses its key to look up and recover the phone number.

Pass the phone number to `encryptAuto` with the `phone` profile. Señuelo generates fictional numbers as [decoys](../../../docs/decoys.md), chooses a random position for the real number and encrypts each number with its role. A copy of the record has no visible marker for the real entry. The worker verifies every entry before returning one number. If a decoy is missing or damaged, the read fails.

Choose [1 to 255 decoys](../../../SPEC.md#10-configurable-records) for each field policy. The decoys give the real number other encrypted values to sit among. The [alpha specification](../../../SPEC.md) makes no claim of stronger confidentiality than encrypting one padded value.

## Run the example

Start with the [pickup workflow](https://blog.ignaciobrasca.com/senuelo/#when). Save [workflow.mjs](https://blog.ignaciobrasca.com/senuelo/workflow.mjs) and [senuelo.mjs](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) together. With Node.js 22 or later, run `node workflow.mjs order`. Check the $120 report, the order ID in the queue and the result for order 84. Both order 85 and an incomplete read return no value.

### Generate the phone decoys automatically

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and
[`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) in the same directory.
The module includes its dependencies. In that directory, run the example with Node.js 22 or later.

```sh
node phone.mjs
```

The [standalone phone example](../../phone.mjs) prints `+12025550142`. It creates a temporary key and four encrypted rows in memory for order 84. No text messages are sent. See [how to retrieve those rows](#store-each-value-in-a-separate-row) from a shared table.

The field label `tenant/7/order/84/pickup-phone` binds the value to tenant 7, order 84 and the pickup phone field. Build this label from trusted identifiers and use the same label when reading. Keep the key outside the database.

The example uses `encryptAuto` and `recover` for separate rows. Pass the configured number of decoys to `recover`, even if the database returns fewer rows than expected.

## Generate decoys when writing

Choose a [profile](../../../SPEC.md#25-automatic-decoys) that fits your field. Both `encryptAuto` and `sealAutoV2` accept an optional object with `profile` and `count`. Omitting both generates three opaque strings. Set `count` to an integer from 1 through 255.

| Profile | Generated value |
| --- | --- |
| `opaque` | 32 lowercase hexadecimal characters from 16 random bytes. |
| `email` | An opaque string followed by `@example.invalid`. |
| `phone` | A fictional number from `+12025550100` through `+12025550199`. |

```js
import { generateKey, encryptAuto, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const policy = { profile: "phone", count: 3 }
const { reference, rows } = encryptAuto(key, field, "+12025550142", policy)
console.log(recover(key, field, reference, policy.count, rows))
```

Generation uses fresh Web Crypto draws and never inspects the real value. Repeats and matches with the real value are possible. The writers return only the usual storage objects. Readers verify all entries without regenerating decoys or needing the profile.

These values may be recognizable in plaintext. Check that your application accepts them. If your field requires distinct values or specific business rules, supply your own list to `encrypt` or `sealV2` as in the next example.

## Find the pickup number by order ID

A worker can also fetch one packed record containing all the encrypted values. It reads the reference on the order and uses `lookupV2` with its key to find that record.

Save [`lookup.mjs`](https://blog.ignaciobrasca.com/senuelo/lookup.mjs) next to `senuelo.mjs` and run `node lookup.mjs`.
The example generates three distinct decoys at write time from the [reserved fictional range](https://www.nanpa.com/numbering/555-line-numbers).
This rule keeps the example self-contained. It makes no claim about the distribution of actual customer numbers.
The two maps stand in for database tables. The records map uses hex keys because JavaScript maps compare typed arrays by identity.
Use binary parameters for the actual database.

```js
import { randomInt } from "node:crypto"
import { generateKey, sealV2, lookupV2, openV2 } from "./senuelo.mjs"

const key = generateKey()
const field = id => `tenant/7/order/${id}/pickup-phone`
const phone = "+12025550142" // Fictional checkout input

// Use the reserved 555-0100 to 555-0199 range for this example.
const decoys = new Set()
while (decoys.size < 3) {
  const candidate = "+12025550" + randomInt(100, 200)
  if (candidate !== phone) decoys.add(candidate)
}
const { reference, token, record } = sealV2(key, field(84), phone, [...decoys])

const index = bytes => Buffer.from(bytes).toString("hex")
const orders = new Map([[84, { phoneRef: reference }]])
const records = new Map([[index(token), record]])
const job = { order_id: 84 }

// The worker has already authorized this order.
const order = orders.get(job.order_id)
if (!order) throw new Error("Field operation failed")
const context = field(job.order_id)
const search = lookupV2(key, context, order.phoneRef)
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(openV2(key, context, order.phoneRef, saved))
```

The example prints the fictional number so you can check the result.
A notification worker would pass the number directly to the messaging service and keep it out of logs.
For persistent storage, keep the key outside the database and retain it for future reads.
Authorize the operation before constructing the field context from trusted tenant, row and field identifiers.
Write the application reference and the indexed record in one transaction.
Read both rows from a consistent snapshot. See the [SQL integration guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide).

## Choose the decoy count

Run [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) beside the module with `node example.mjs` to try a packed record with three decoys.

Pass one string per decoy. Run [`configurable.mjs`](https://blog.ignaciobrasca.com/senuelo/configurable.mjs) with Node.js to recover the same pickup number from a packed record with two decoys.

To compare the two layouts, try the same locker assignment in both. Only `C01` is assigned. The two fictional lockers are decoys. The packed record below takes 893 bytes, including the public count and three 296-byte slots.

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

In a mixed store, save the wire format with the reference. Pick the lookup method from the authorized row. Use fixed-count lookup for unmarked rows only when the deployment history establishes that format.
Changing the count requires a new seal and a fresh reference.

## Store each value in a separate row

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

## Report across two databases

Save [`branches.mjs`](https://blog.ignaciobrasca.com/senuelo/branches.mjs) beside the module. Run `node branches.mjs` with Node.js 22.13 or later for built-in SQLite support.

North bills $120 and South bills $80. Finance can add the totals without either branch key. The example prints `Total (USD) 200`, then reads both fictional billing addresses with their own keys and checks that swapping the keys fails.

The example runs both branches in one process. In a deployment, give each worker only its own branch key and send Finance just the totals. Each branch commits locally. The report has no shared snapshot across databases.

## API

All functions are synchronous. Keys, references, lookup tokens and records are `Uint8Array` values.

| Call | Result |
| --- | --- |
| `generateKey()` | A fresh 32-byte master key from `crypto.getRandomValues`. |
| `spawnDecoys(options?)` | An array of generated plaintext strings. Keep it out of storage and logs. |
| `encryptAuto(key, field, value, options?)` | Generates decoys and returns the same `{ reference, rows }` shape as `encrypt`. |
| `sealAutoV2(key, field, value, options?)` | Generates decoys and returns the same `{ reference, token, record }` shape as `sealV2`. |
| `encrypt(key, field, value, decoys)` | Alias of `sealRowsV2`. Returns a reference and one encrypted row per value, including decoys. |
| `recover(key, field, reference, count, rows)` | Alias of `openRowsV2`. Verifies all rows and returns the real value. |
| `sealV2(key, field, value, decoys)` | A fresh 32-byte `reference`, a 32-byte lookup `token` and a packed `record` of `5 + 296 * (decoys.length + 1)` bytes. |
| `lookupV2(key, field, reference)` | The token for a packed record. The count is unnecessary for lookup. |
| `openV2(key, field, reference, record)` | The original string after every slot authenticates and passes validation. |
| `sealRowsV2(key, field, value, decoys)` | A fresh 32-byte `reference` and an array `rows` of `{ id, slot }` pairs. Both properties of each pair are `Uint8Array` values. |
| `rowIdsV2(key, field, reference, count)` | An array of `count + 1` binary row IDs. Supply the policy's decoy count, from 1 through 255. |
| `openRowsV2(key, field, reference, count, rows)` | The original string after verifying the exact set of IDs and authenticating and validating every slot. |
| `openAny(key, field, reference, record)` | The original string from either packed format already in hand. The prefix selects one reader. |

- `field` is the context string. Use exactly the same UTF-8 bytes for every operation on a given field. Its length must be 1 through 65,535 bytes.
- `options` accepts only `count` and `profile`. Omit a property to use its default. Invalid options, random source failures and invalid explicit lists all fail the operation.
- `value` is the secret string. `decoys` is an array of strings in the same format. Supply 1 through 255 for `sealV2` and `sealRowsV2`. Each string may occupy 0 through 253 UTF-8 bytes.
- The client preserves embedded zero bytes and performs no normalization. It rejects unpaired surrogates and refuses to decode malformed UTF-8. Use the [Rust interface](../../../crates/senuelo/) for arbitrary binary fields.
- A failed call throws `Error("Field operation failed")`. Roll back any associated write. An empty string is a valid result.

## Fixed-count compatibility

Use these calls for older packed records with exactly three decoys.

| Call | Result |
| --- | --- |
| `seal(key, field, value, decoys)` | An object containing a fresh 32-byte `reference`, a 32-byte lookup `token` and a 1,188-byte encrypted `record`. |
| `lookup(key, field, reference)` | The lookup token. Your application fetches one complete record using this token. |
| `open(key, field, reference, record)` | The original string after all four slots authenticate and pass validation. |

## Limits

Never embed a persistent master key in a web page. Code running in the same page can access secrets used by that page.
Choose a scenario in the [demo](https://blog.ignaciobrasca.com/senuelo/#demo), then open [Install Señuelo](https://blog.ignaciobrasca.com/senuelo/#start) in the same tab. The JavaScript example uses `encrypt` and `recover` for separate rows. The [packed examples](https://blog.ignaciobrasca.com/senuelo/guides.html#packed-examples) use the same field and count. Downloads use the preset values. They exclude your edits and generate a new key and reference each time you run them.

The [homepage demo](https://blog.ignaciobrasca.com/senuelo/#key-lookup) uses the separate rows profile. By default, two members each contribute one value and three decoys to a shared table. **Key lookup** traces four rows through a successful read. **Database copy** shows the same eight rows without the annotations.

Change **Use case** to **Supplier payments** or **Credential rotation** to follow an account number or integration token. Each switch creates a fresh reference and decoys for that field, keeps the decoy count and clears the previous result. Open **See how the key finds your value** after recovery to inspect the service’s column and field context. The examples run locally and stop at recovery.

Try typing `Testing`. The demo adds random text to the beginning or end of part of your input, giving you decoys such as `Tes-7B21C` and `C91D2-ing`. The service panel stays locked until you select **Recover value**. Follow the highlights from the reference to the matching rows in the same demo. Choose **Open rows** to inspect the labels or **Return** to see what reaches the app. Replay keeps the reference. Editing the input generates a new reference and hides the previous result. This is a teaching aid. The module’s automatic generator uses only the profile and count. Keep real secrets out of decoys.

Open the [demo](https://blog.ignaciobrasca.com/senuelo/#demo) and select **Continue in guides**. All five interactive guides keep the same reference, decoys and encrypted rows across refreshes in that tab. The browser stores the encrypted sample and temporary key in `sessionStorage`. **Reset sample** clears the saved data and restores the pickup example.

In [Choose decoys](https://blog.ignaciobrasca.com/senuelo/guides.html#sample), choose a field and 1 to 255 decoys. Select **Encrypt**, then **Try the demo** in the same tab. The demo reuses the value, decoys, reference and encrypted rows. If you return with a valid draft, the demo creates its first reference.

For a saved sample, select **Change decoy count**. Increasing the count adds decoys and decreasing it drops the last ones. Each change creates a new reference. Following a link or refreshing the page keeps that reference.

Both demos illustrate placement after verification. The downloadable module returns no placement information. Never store this mapping in your application.

The client uses `@noble/ciphers` and `@noble/hashes`. It scans every frame.
JavaScript engines do not guarantee constant-time execution or erasure of sensitive data from memory.
The [SDK tests](../../checks/sdk.test.mjs) compare the internal byte operations against both sets of protocol vectors
and exercise the published text interface in Node.js and offline Chrome.
