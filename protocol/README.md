# Implementing Señuelo

[Alpha specification](../SPEC.md) · [Current test cases](../vectors/v2.json) · [Row IDs](../vectors/rows-v2.json) · [Implementation guide](../docs/implementation-guide.md) · [Threat model](../docs/threat-model.md) · [Prior art](../docs/prior-art.md) · [MIT license](../LICENSE)

Start with a [billing email](../docs/implementation-guide.md#decide-whether-this-fits). An invoice job carries a customer ID. An authorized worker uses the reference on the customer row, the original field context and a key held outside the database to recover the address.

Each write puts the address in a random position among 1 to 255 decoys. Each encrypted slot includes its own role. A database copy can show which entries belong together without identifying the original. Encryption protects the contents. The [security argument](../SPEC.md#83-security-argument) makes a separate claim about position.

This guide is informative. Follow the [specification](../SPEC.md) for exact bytes, validation and failure behavior. Keep the public keys and fixed draws in a test harness. Never use them for application data.

## Implement one operation at a time

Start with `retry` in the [current vectors](../vectors/v2.json). Decode byte strings from hexadecimal and read `position_bytes` as a sequence of unsigned integers. Check the [worked example](../SPEC.md#92-worked-example) after each step.

1. [Check the layout](../SPEC.md#31-record-layout). Split the 893-byte record into a five-byte header and three 296-byte slots. Each slot starts with its corresponding 24-byte nonce.
2. [Derive the token](../SPEC.md#4-derivation-and-lookup) from `key`, `code` and `context`. Compare all 32 bytes with `token`. Only the first four header bytes enter the lookup.
3. [Open the supplied record](../SPEC.md#61-open) before implementing a writer. Authenticate the full header and check every slot. Expect the six bytes of `503176`.
4. [Write with the supplied draws](../SPEC.md#53-seal). Discard position byte 255 and accept 254. Place the two decoys in order at indexes 0 and 1 and the real value at index 2. Compare the entire record with the supplied bytes.
5. Run the remaining cases and the [negative checks](../SPEC.md#106-conformance). Altering even a decoy must fail the whole read without returning plaintext.

## Coverage

| Case | Decoys | Real slot | Check |
| --- | ---: | ---: | --- |
| `empty` | 1 | 0 | An empty value is a successful result. |
| `retry` | 2 | 2 | The first position draw falls outside the accepted range. |
| `binary` | 3 | 1 | The reader preserves embedded zero bytes. |
| `many` | 7 | 7 | The final slot holds the original. |

For [separate rows](../SPEC.md#108-separate-value-rows), match each case by name to its [ID vector](../vectors/rows-v2.json). Use the count from the field policy. Pair each derived ID with its slot, reverse the row order and reconstruct the exact record. Repeat with a row missing and require failure.

For fixed-count compatibility, run the [original vectors](../vectors/v1.json) and [rejection cases](../SPEC.md#93-rejection-cases) separately. Even with three decoys the two formats have distinct headers, derivation labels and authenticated inputs. Never retry a different format after failure. See the [conformance checklist](../SPEC.md#94-conformance-checklist).

## Connect a store

Follow the [billing example](../docs/implementation-guide.md) through a
restart and key rotation.
Use the [storage and lifecycle rules](../SPEC.md#7-storage-and-lifecycle) to
commit the reference and all encrypted data atomically. Read them in one
consistent snapshot. Check rollback, duplicate references, duplicate tokens
or row IDs, missing entries and interrupted key rotation. The database can observe
repeated lookups. See [what a copy reveals](../docs/threat-model.md#what-a-copy-reveals)
when choosing a storage profile.

For [independent databases](../SPEC.md#75-independent-databases), repeat the billing workflow with the same local customer ID in two branches. Check that a branch can recover its address after restart and that swapping keys fails. The optional [recovery profile](../protocol/recovery.md) and [custody fixture](../vectors/recovery.json) cover backup of one key.

## Use the kit offline

Extract the entire archive. Open `README.md` in a Markdown viewer.
The links above work offline. Use a hex decoder to read the byte strings
in `vectors/v2.json` and compare them with your implementation's output.
