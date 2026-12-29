# Señuelo wire format v1

[Alpha specification](../SPEC.md) · [Test vectors](../vectors/v1.json) · [Threat model](../docs/threat-model.md) · [Prior art](../docs/prior-art.md) · [MIT license](../LICENSE)

Señuelo replaces a field with a 32-byte code word. The application uses its
master key, the code word and the field context to look up one 1,188-byte
record. It authenticates all four encrypted slots before returning the field.
The database can observe repeated lookups.

The [specification](../SPEC.md) defines the bytes for every implementation.
The version byte identifies the wire format. A library can ship a new release
without changing it.

## Implement the first test case

Start with `email` in [the fixtures](../vectors/v1.json). Decode byte strings
from hexadecimal. Read `position_byte` as an integer. Keep these public test
keys and fixed random draws inside the test harness.

1. [Derive the lookup token](../SPEC.md#4-derivation-and-lookup) from `key`,
   `code` and `context`. Compare all 32 bytes with `token`.
2. [Write the record](../SPEC.md#5-write) using `value`, `decoys` and the
   supplied nonces in order. The low two bits of 170 select slot 2, counting
   from zero. Compare the entire result with `record`.
3. [Read the fixture record](../SPEC.md#6-read-and-failures) independently of
   the writer. Expect the exact bytes of `billing@example.org`.
4. Repeat for `binary`, `empty` and `repeat`. Apply each change in `reject` to
   a fresh copy. Every invalid read must fail without returning plaintext.

See [conformance](../SPEC.md#9-conformance) for the full requirements and
[storage and lifecycle](../SPEC.md#7-storage-and-lifecycle) before connecting
a database.

## Build the offline kit

From the repository root, run the following command with Python 3.

```sh
python3 scripts/check-protocol.py --output target/senuelo-v1.zip
```

The ZIP contains this guide, the specification, fixtures, threat model,
prior art and license. You can use it without a Rust toolchain. Omit
`--output` to check the files without writing an archive.
