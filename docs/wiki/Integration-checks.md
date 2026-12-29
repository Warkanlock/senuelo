# Verify a Rust or C integration

The public example lets you verify one email record in wire format v1 with Rust alone. To test the Rust library or C interface against the repository's fixtures, use a [v1.0.0 checkout](Getting-started.md).

```mermaid
flowchart TB
    Vectors["vectors/v1.json"] -->|"Email case"| Standalone["Public verifier"]
    Vectors -->|"All cases"| Rust["Rust tests"]
    Vectors -->|"All cases"| ABI["C tests"]
    Standalone --> Email["Reproduce all four slots"]
    Rust --> Bytes["Check all record bytes"]
    ABI --> Read["Verify lookup and read"]
```

## Check a record without the library

Download `verify-email.zip` from the [Rust quickstart](https://blog.ignaciobrasca.com/senuelo/#verify) and extract it. Run these commands from the parent directory of `verify-email` with Rust 1.93.1 or later.

```sh
cd verify-email
cargo run --locked --quiet
```

The verifier uses RustCrypto to recompute the token and authenticate each slot. It compares all 256 plaintext bytes per slot, including the padding. It then encrypts each frame in place and compares the ciphertext and tag with the fixture. Use the published key and nonces only for this test.

```text
Verified the v1 email token and all four slots.
```

To test the Rust library’s [in-place API](Getting-started.md#write-into-a-reusable-buffer-on-main) with a fresh key and random nonces, use the `in_place` example on `main`.

## Check the Rust implementation

```sh
cargo test --locked -p senuelo --lib independent_v1_fixtures
```

Expect one passing test, [`vectors::independent_v1_fixtures`](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo/src/vectors.rs). The fixtures cover all four positions of the original field. The test compares every byte of the token and record against the fixtures, checks the recovered value and verifies that malformed inputs fail.

## Call the C interface

On Linux or macOS, install a C11 compiler, Bash and Python 3 alongside Rust. Run the script from the repository root.

```sh
./crates/senuelo-ffi/tests/smoke.sh
```

The [script](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/tests/smoke.sh) builds the shared library and runs two C programs. The [round-trip example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/examples/roundtrip.c) prints `Señuelo C round trip passed` before the fixture checks start. Wait for the script to exit with status 0 to confirm both passed. On `main`, the [same command](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/tests/smoke.sh) checks both debug and release builds.

Include [senuelo.h](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/include/senuelo.h) and follow the [linker instructions](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/README.md#build-and-run) for your own build. The caller owns every buffer.

| Call | Supply | On success |
| --- | --- | --- |
| `senuelo_v1_generate_key` | A writable 32-byte buffer | [Provision the key](Key-management.md) once for persistent data |
| `senuelo_v1_seal` | Key, context, value, and three decoys | Store the code word, token, and record [atomically](Storage.md) |
| `senuelo_v1_lookup` | Key, context, and code word | Fetch a full record by the 32-byte token |
| `senuelo_v1_open` | Key, context, code word, and record | Read exactly `value_len` bytes from the output buffer |

The C caller manages the database transaction. Read the code word and fetch the record by token from [one snapshot](Storage.md#read-one-version-of-a-field). Roll back the entire transaction if any operation fails.

Give `senuelo_v1_open` at least 253 writable bytes and a separate `size_t` for the length. Keep each output separate from all inputs and other outputs. Lengths count bytes. A field can contain a zero byte, so use the returned length instead of `strlen`.

Read the result only after `SENUELO_V1_OK`. On failure the library leaves the buffer and length unchanged. A reused buffer can still contain the previous customer's address. Clear sensitive buffers when you finish with them.

## Compare another implementation

1. Open the [v1 fixtures](https://github.com/Warkanlock/senuelo/blob/v1.0.0/vectors/v1.json) and decode each hexadecimal string into bytes. Preserve leading zeros.
2. Compute the token from each fixture's key, code word, and context. Compare all 32 bytes.
3. Open the 1,188-byte record. Compare the output length and value with the fixture.
4. For a writer test, supply the fixture's random draws inside the test harness only. Compare every record byte with the fixture. Follow [section 9 of the specification](https://github.com/Warkanlock/senuelo/blob/v1.0.0/SPEC.md#9-conformance).
5. Run every entry in the fixture file's `reject` array. Check that each call returns the same failure without releasing plaintext. A C caller must also see unchanged output bytes and length.

Ordinary calls to `seal` generate fresh randomness. Two successful writes of the same email will usually differ. Keep the fixture keys out of application configuration.
