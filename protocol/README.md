# Implementing Señuelo wire format v1

[Alpha specification](../SPEC.md) · [Test vectors](../vectors/v1.json) · [Implementation guide](../docs/implementation-guide.md) · [Threat model](../docs/threat-model.md) · [Prior art](../docs/prior-art.md) · [MIT license](../LICENSE)

A write produces a 32-byte code word, a 32-byte lookup token and a 1,188-byte
record. The application keeps the code word on its row. To read, it derives the
token from the code word, master key and original field context. It fetches
one record and authenticates all four slots before releasing the field.

This guide is informative. The [specification](../SPEC.md) defines the bytes,
validation rules and failure behavior. The wire version identifies the record
layout. Software releases have their own versions. Use synthetic data for
interoperability testing.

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
commit the application reference and the token-indexed record atomically.
Read both in one consistent snapshot. Check rollback, duplicate references,
duplicate tokens and interrupted key rotation. The database can observe
repeated lookups. See [what a copy reveals](../docs/threat-model.md#what-a-copy-reveals)
when choosing a storage profile.

## Build the offline kit

From the repository root, run the following command with Python 3.11 or later.

```sh
python3 scripts/check-protocol.py --output target/senuelo-v1.zip
```

Extract the ZIP and open `senuelo-v1/README.md`. The seven files include this
index, the specification, the fixtures, the implementation guide, the threat
model, prior art and the license. You can read or assemble the kit without
a Rust toolchain.

Omit `--output` to validate the fixture schema, record layout, rejection
list and local links. The checker performs structural checks only. Run the
known-answer tests in the implementation to verify cryptographic outputs.
