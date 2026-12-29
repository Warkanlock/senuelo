# 0007. Encrypt in a reusable Rust record buffer

Accepted on `main` for [wire format v1](../../SPEC.md#5-write).

Applications that already own a writable record buffer can use [`seal_in_place`](../rust-api.md#in-place-encryption-on-main). It accepts plaintext in the prefix of a 1,188-byte destination. The caller supplies the length because all byte strings, including embedded zeros, are valid values.

The existing `seal` copies its input into a fresh record and calls the same writer. The writer moves the prefix to the first payload, initializes all four frames and applies the same fixed sequence of conditional swaps. RustCrypto encrypts each payload in its final location. This removes the separate array of four plaintext frames from the write path. The [paired measurements](../benchmarks.md#in-place-writes) cover both entry points.

An error clears the full borrowed buffer. Keeping the original bytes for retry would require another copy. The C binding keeps its independent input and output buffers and leaves outputs unchanged on failure. SQL adapters still accept `Sealed`. The authenticated read interface stays unchanged.

The [fixture suite](../../crates/senuelo/src/vectors.rs) checks each position against independent expected bytes. [Public interface tests](../../crates/senuelo/tests/behavior.rs) exercise reuse, bounds, clearing and recovery.
