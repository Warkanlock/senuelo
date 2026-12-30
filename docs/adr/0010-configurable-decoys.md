# 0010. Configurable decoys in a separate wire format

Accepted for the alpha specification.

## Context

V1 fixes a four-slot record and a fixed-size C and Rust representation. Existing applications know the record size before querying. A variable count changes placement, storage bounds, authentication inputs and lookup routing.

## Decision

Keep every v1 entry point and record unchanged. [V2](../../SPEC.md#10-configurable-records) adds a public one-byte decoy count. Taking the length of the decoy list gives the writer one source of truth. The range 1 through 255 permits 2 through 256 slots with one-byte indexes. Select a uniform position with rejection sampling. Authenticate the count with each slot. Use separate derivation labels, lookup functions and tables.

A reader with the entire record can select its decoder by prefix. A database client needs the wire version before lookup. Keep that version with the application reference and use a single snapshot. Re-encrypt when changing counts.

## Consequences

One additional decoy adds 296 bytes and one slot to process. A visible count can disclose the field class. Applications choose the count by policy and account for that leakage. The [benchmarks](../benchmarks.md#decoy-counts) support capacity planning. They provide no evidence for a confidentiality gain from increasing the count.
