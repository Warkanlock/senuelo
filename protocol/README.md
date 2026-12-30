# Implementing Señuelo wire formats v1 and v2

[Alpha specification](../SPEC.md) · [V1 vectors](../vectors/v1.json) · [V2 vectors](../vectors/v2.json) · [Value row IDs](../vectors/rows-v2.json) · [Implementation guide](../docs/implementation-guide.md) · [Threat model](../docs/threat-model.md) · [Prior art](../docs/prior-art.md) · [MIT license](../LICENSE)

**Use synthetic data only.** All keys in this kit are public. Use them only
to reproduce the examples and tests. Never use them to protect application data.

The optional [two of three key recovery profile](../protocol/recovery.md) has a separate [R1 fixture](../vectors/recovery.json). A field reader can implement v1 or v2 without a backup system.

Start with the [billing workflow](../docs/implementation-guide.md#decide-whether-this-fits).
An invoice job carries a customer ID. The billing row keeps a random reference.
The authorized worker uses a key held outside the database to recover the address.
Decoys give the address several possible positions. A [database copy](../docs/threat-model.md#what-a-copy-reveals)
contains the encrypted alternatives without a visible marker for the real one.

A v1 write produces a 32-byte code word (the reference), a 32-byte lookup
token and a 1,188-byte record. Each slot encrypts one value with its role.
On read, the worker derives the token from the reference, master key and
original field context. It fetches one record and verifies all four slots
before releasing the billing address. Damage to any slot, including a decoy,
causes the read to fail.

This guide is informative. The [specification](../SPEC.md) defines the bytes,
validation rules and failure behavior. The wire version identifies the record
layout. Software releases have their own versions.

The general model leaves the group size open. Wire format v1 requires exactly
three decoys and one real value. No setting changes that count. [Wire format v2](../SPEC.md#10-wire-format-v2)
takes 1 to 255 decoys. It authenticates the count and uses distinct labels
for lookup and encryption. Even at three decoys its bytes differ from v1.
The following walkthrough implements v1. For v2, apply the [write](../SPEC.md#103-write)
and [read](../SPEC.md#104-read-and-migration) changes and reproduce the
[v2 cases](../vectors/v2.json), including the retry on a rejected position byte.

For the optional [separate value rows profile](../SPEC.md#108-separate-value-rows),
the field policy supplies the public count. Store one derived ID and one
encrypted slot per row. Keep the token and packed record out of storage.
To test a reader, match cases in the [ID vectors](../vectors/rows-v2.json)
by name to their v2 inputs. Derive the IDs in index order, pair each with its
296-byte slot, reverse the results and reconstruct the exact v2 record.
A failed reconstruction must release no plaintext.

## Implement one operation at a time

Follow the [worked example](../SPEC.md#92-worked-example) with the `email`
case in [vectors/v1.json](../vectors/v1.json). Decode
each byte string from lowercase hexadecimal. Read `position_byte` as an
integer. Keep the fixed keys and draws in the test harness.

1. [Check the layout](../SPEC.md#3-binary-objects). Split the supplied
   `record` into the four-byte header and four 296-byte slots. Each slot
   starts with the corresponding 24-byte entry from `nonces`.
2. [Derive the token](../SPEC.md#4-derivation-and-lookup) from `key`, `code`
   and `context`. Compare all 32 bytes with `token`.
3. [Read the supplied record](../SPEC.md#6-read-and-failures). Expect
   the exact bytes of `billing@example.org`. This check does not require
   a working writer.
4. [Write with the supplied draws](../SPEC.md#5-write). Inject the code
   word, position byte and four nonces into the test harness. The low two
   bits of 170 select slot 2. Put the three decoys in slots 0, 1 and 3 in
   that order. Compare the entire result with `record`.
5. Repeat for the remaining cases. For each case, apply each modification
   listed in [the rejection cases](../SPEC.md#93-rejection-cases) to a fresh
   copy. Test the final byte of each slot separately. Expect 11 failed reads
   per case and no plaintext.

## Coverage

| Case | Position byte | Real slot | What to check |
| --- | ---: | ---: | --- |
| `email` | 170 | 2 | The worked example matches the independent fixture. |
| `binary` | 255 | 3 | The context contains a zero byte. The field and one decoy use all 253 bytes. |
| `empty` | 4 | 0 | An empty value succeeds even when one decoy is empty. |
| `repeat` | 1 | 1 | All four values match. The authenticated role identifies the field. |

A writer and reader can agree on the same encoding mistake. Compare both
directions with the supplied bytes before testing fresh round trips.
The [conformance checklist](../SPEC.md#94-conformance-checklist) covers the checks beyond
these examples.

## Connect a store

Follow the [billing example](../docs/implementation-guide.md) through a
restart and key rotation.
Use the [storage and lifecycle rules](../SPEC.md#7-storage-and-lifecycle) to
commit the reference and all encrypted data atomically. Read them in one
consistent snapshot. Check rollback, duplicate references, duplicate tokens
or row IDs, missing entries and interrupted key rotation. The database can observe
repeated lookups. See [what a copy reveals](../docs/threat-model.md#what-a-copy-reveals)
when choosing a storage profile.

## Use the kit offline

Extract the entire archive. Open `README.md` in a Markdown viewer.
The links above work offline. Use a hex decoder to read the byte strings
in `vectors/v1.json` and compare them with your implementation's output.
