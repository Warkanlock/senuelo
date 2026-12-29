# Señuelo for JavaScript

Use this ES module to seal one UTF-8 field, look up its record and recover the field.
It implements the [v1 wire format](../../../SPEC.md) for text. **Use test data only** while the specification is in alpha.

## Run the example

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and
[`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same directory.
The module includes its dependencies. In that directory, run the example with Node.js 22 or later.

```sh
node example.mjs
```

It prints `demo_8142`. Each run generates a temporary key and a fresh encrypted record.
You can also [try the example in your browser](https://blog.ignaciobrasca.com/senuelo/).

## Find a stored record

The [short example](../../example.mjs) already has the record in memory.
When you read a stored field, you typically have only the reference from the application row.
Call `lookup` to derive the index for a second table.

Save this as `lookup.mjs` next to `senuelo.mjs` and run `node lookup.mjs`.
The map plays the part of the second table. It uses hex because JavaScript maps compare typed arrays by identity.
Use binary parameters for the actual database.

```js
import { generateKey, seal, lookup, open } from "./senuelo.mjs"

const key = generateKey()
const field = "demo/deploy/token"
const decoys = ["demo_9583", "demo_2751", "demo_6308"]
const { reference, token, record } = seal(key, field, "demo_8142", decoys)

const job = { tokenRef: reference }
const index = bytes => Buffer.from(bytes).toString("hex")
const records = new Map([[index(token), record]])

const search = lookup(key, field, job.tokenRef)
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(open(key, field, job.tokenRef, saved))
```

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
