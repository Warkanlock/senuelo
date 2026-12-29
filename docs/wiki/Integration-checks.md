# Verify a Rust or C integration

Anyone can run the standalone record check. The Rust library and C binding checks use a [v1.0.0 checkout](Getting-started.md). Protocol v1 defines the bytes that compatible implementations exchange.

## Check a record without the library

[Download the public example](https://blog.ignaciobrasca.com/senuelo/#verify) and extract it. From the folder containing the extracted project, run these commands with Rust 1.93.1 or later.

```sh
cd verify-email
cargo run --locked --quiet
```

The program prints `Verified the v1 email token and all four slots.` after it recomputes the token, authenticates the four slots, and compares the complete plaintext buffers. Its public test key and nonces are only for this fixture. The example calls RustCrypto directly and uses no database or private repository dependencies.

## Check the Rust implementation

```sh
cargo test --locked -p senuelo --lib independent_v1_fixtures
```

Look for `vectors::independent_v1_fixtures ... ok` and one passed test. The [test](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo/src/vectors.rs) checks all four possible positions of the original field. It compares the token and the entire encrypted record with independent expected bytes. It also verifies that the reader rejects malformed inputs.

## Call the C interface

On Linux or macOS, install a C11 compiler, Bash, and Python 3 alongside Rust. Run the binding checks.

```sh
./crates/senuelo-ffi/tests/smoke.sh
```

The script builds the shared library, compiles the [C example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/examples/roundtrip.c), and runs the fixture checks. Check the exit status after both programs finish. The first program prints `Señuelo C round trip passed`.

Include [senuelo.h](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/include/senuelo.h) and follow the [linker instructions](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/README.md#build-and-run) for your own build. The caller owns every buffer.

| Call | Supply | On success |
| --- | --- | --- |
| `senuelo_v1_generate_key` | A writable 32-byte buffer | [Provision the key](Key-management.md) once for persistent data |
| `senuelo_v1_seal` | Key, context, value, and three decoys | Store the code word, token, and record [atomically](Storage.md) |
| `senuelo_v1_lookup` | Key, context, and code word | Fetch a full record by the 32-byte token |
| `senuelo_v1_open` | Key, context, code word, and record | Read exactly `value_len` bytes from the output buffer |

Give `open` at least 253 writable bytes and a separate `size_t` for the length. Input lengths count bytes. A field can contain a zero byte. Keep inputs and outputs disjoint and use the returned length instead of `strlen`.

Only consume a result after `SENUELO_V1_OK`. A failure leaves output buffers unchanged. A reused buffer can still contain the previous customer's address. Clear sensitive buffers when you finish with them.

## Compare another implementation

1. Open the [v1 fixtures](https://github.com/Warkanlock/senuelo/blob/v1.0.0/vectors/v1.json) and decode each hexadecimal string into bytes. Preserve leading zeros.
2. Compute the token from each fixture's key, code word, and context. Compare all 32 bytes.
3. Open the 1,188-byte record. Compare the output length and value with the fixture.
4. For a writer test, supply the fixture's random draws inside the test harness only. Compare every record byte with the fixture. Follow [section 9 of the specification](https://github.com/Warkanlock/senuelo/blob/v1.0.0/SPEC.md#9-conformance).
5. Run every entry in the fixture file's `reject` array. Check that each call returns the same failure without releasing plaintext. A C caller must also see unchanged output bytes and length.

Ordinary calls to `seal` generate fresh randomness. Two successful writes of the same email will usually differ. Keep the fixture keys out of application configuration.
