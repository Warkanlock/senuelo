# 0005. Reduce the cost of a v1 record

Accepted for `main`. The [wire format and failure rules](../../SPEC.md) stay at v1.

A CPU sample of the release benchmark showed six calls to the operating system random source on a write, repeated HKDF extraction and a comparison inside the padding loop for each candidate byte. The [measurements](../benchmarks.md) include both the full operation and a separate four-slot RustCrypto workload.

## One operation at a time

- Request 129 bytes from the OS CSPRNG. Use disjoint slices for the 32-byte code word, one placement byte and four 24-byte nonces. A failed draw or repeated nonce still rejects the entire write. There is no pool or shared generator.
- Follow [RFC 5869, sections 2 and 3.2](https://www.rfc-editor.org/rfc/rfc5869#section-2). Extract once for the code word. Expand with the original lookup and slot labels separately. The operation owns the HKDF state. No entry survives in a cache, and the database callback receives only the token.
- Use RustCrypto's XChaCha20-Poly1305, HKDF, HMAC and SHA-256 implementations. Enable the available key clearing features for the cipher, HMAC and hash. Keep the explicit zeroizing buffers. This does not guarantee erasure of every compiler temporary.
- Enable thin link-time optimization for workspace release builds. It adds link work. Applications using the library as a dependency choose their own [Cargo profiles](https://doc.rust-lang.org/cargo/reference/profiles.html#lto).

## Check padding without indexing by length

A 256-byte slot has valid padding exactly when every nonzero byte has an offset less than `3 + length`. A separate check requires `length <= 253`. Widening the decoded length to 32 bits before adding three keeps the sum defined for all 65,536 encodings.

Scan all 32 words in order. Use [conditional assignment](https://docs.rs/subtle/2.6.1/subtle/trait.ConditionallySelectable.html) to keep the last nonzero word and its starting offset. Scan its eight bytes in the original byte order to obtain the last nonzero offset. For an all-zero slot the initial offset of zero is always inside the header. No index or loop bound depends on the selected word, length or role. Read and authenticate every slot before releasing the field.

## Evidence and limits

The [frame tests](../../crates/senuelo/src/frame.rs) place one nonzero byte at each of 256 offsets for every valid length. They also cover all four positions, empty and full fields, nonzero padding in decoys, and oversized lengths.

The [slot fuzz target](../../fuzz/fuzz_targets/slots.rs) compares the optimized path against a direct, test-only reading of the byte layout. The separation of an executable specification from optimized code follows the approach in [hacspec](https://www.franziskuskiefer.de/publications/hacspec-ssr18-paper.pdf) and [libcrux](https://docs.rs/crate/libcrux/latest/source/Architecture.md). The simple parser can branch on its synthetic input. It never handles application data.

The [byte fixtures](../../vectors/v1.json) check interoperability. These tests give evidence of functional agreement. A proof of compiled constant-time behavior or formal verification of the protocol would require separate work.
