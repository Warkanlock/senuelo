# Señuelo for JavaScript

Use this ES module to seal one UTF-8 field, look up its record and recover the field.
The [alpha specification](../../../SPEC.md) defines the v1 wire format. V1 requires exactly three decoys. Changing that count requires a [new wire version](../../../SPEC.md#95-versioning).

## Run the example

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and
[`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same directory.
The module includes its dependencies. In that directory, run the example with Node.js 22 or later.

```sh
node example.mjs
```

The example prints the fictional pickup number for order 84, `+12025550142`.
Each run generates a temporary key and a fresh encrypted record. No text messages are sent.
You can also [try the example in your browser](https://blog.ignaciobrasca.com/senuelo/).

## Find the pickup number by order ID

The [short example](../../example.mjs) already has the record in memory.
In a pickup workflow, the notification queue carries only the order ID.
The worker reads the reference on the order and uses `lookup` to derive the token for the encrypted record.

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

## API

All four functions are synchronous. Keys, references, lookup tokens and records are `Uint8Array` values.

| Call | Result |
| --- | --- |
| `generateKey()` | A fresh 32-byte master key from `crypto.getRandomValues`. |
| `seal(key, field, value, decoys)` | An object containing a fresh 32-byte `reference`, a 32-byte lookup `token` and a 1,188-byte encrypted `record`. |
| `lookup(key, field, reference)` | The lookup token. Your application fetches one complete record using this token. |
| `open(key, field, reference, record)` | The original string after all four slots authenticate and pass validation. |

- `field` is the context string. Use exactly the same UTF-8 bytes for every operation on a given field. Its length must be 1 through 65,535 bytes.
- `value` is the secret string. `decoys` is an array of exactly three strings in the same format. Each string may occupy 0 through 253 UTF-8 bytes.
- The client preserves embedded zero bytes and performs no normalization. It rejects unpaired surrogates and refuses to decode malformed UTF-8. Use the [Rust interface](../../../crates/senuelo/) for arbitrary binary fields.
- A failed call throws `Error("Field operation failed")`. Roll back any associated write. An empty string is a valid result.

## Limits

Never embed a persistent master key in a web page. Code running in the same page can access secrets used by that page.
The [browser demo](https://blog.ignaciobrasca.com/senuelo/#flow) keeps the writer's placement in memory to explain the four slots.
The downloadable module returns no placement information.

The client uses `@noble/ciphers` and `@noble/hashes`. It scans all four frames.
JavaScript engines do not guarantee constant-time execution or erasure of sensitive data from memory.
The [SDK tests](../../checks/sdk.test.mjs) compare the internal byte operations against the v1 vectors
and exercise the published text interface in Node.js and offline Chrome.
