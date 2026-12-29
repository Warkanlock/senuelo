# Señuelo for C

Four C functions implement [wire format v1](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) of the alpha specification. The [header](include/senuelo.h) defines the ABI and the [invoice example](examples/roundtrip.c) shows a complete in-memory round trip.

## Build and run

From the repository root on Linux or macOS, use Cargo and a C11 compiler. The default build emits a shared library and a static archive.

```sh
cargo build --locked --release -p senuelo-ffi
cc -std=c11 -Icrates/senuelo-ffi/include crates/senuelo-ffi/examples/roundtrip.c \
    -Ltarget/release -Wl,-rpath,"$PWD/target/release" -lsenuelo_ffi \
    -o target/roundtrip
./target/roundtrip
```

The example prints a success message and discards its ephemeral key. For persistent data, provision the key once and keep it in an external key manager.

## Integration

1. Use `senuelo_v1_generate_key` for a fresh 32-byte key or load an existing key from the key manager. Never pass a password.
2. Call `senuelo_v1_seal` with the application context, a value and exactly three decoys as required by v1. Save the code word in the application row and the token and record together in the protected table. Commit both writes atomically. Roll back on any error.
3. Reconstruct the context from the trusted application identity. Use `senuelo_v1_lookup` with the stored code word to obtain the token. Read the reference and retrieve the full record by token in one snapshot.
4. Pass the record to `senuelo_v1_open` with room for 253 bytes. On success, consume exactly the returned length. Empty outputs and embedded zero bytes are valid.

Every function returns 0 on success and 1 on failure. Outputs remain unchanged on failure, so a reused buffer can still contain a previous result. Treat a missing row like any other read failure. Clear sensitive buffers after use.

All memory belongs to the caller. Keep inputs readable and stable until return. Give each output and the aligned length pointer its own writable storage, separate from every input. The binding checks for null pointers, length limits and destination capacities. It cannot validate the lifetime or allocation size of a non-null pointer.

## Check the binding

The smoke test requires Bash and Python 3 in addition to the build tools.

```sh
cargo test --locked -p senuelo-ffi
./crates/senuelo-ffi/tests/smoke.sh
```

The script runs the C example and [conformance checks](tests/conformance.c) against both debug and release builds of the shared library. It translates the [committed fixtures](tests/v1.json) into C literals in a temporary directory and compares lookup tokens and recovered bytes.

The checks also round-trip 253-byte binary fields with embedded zeros and a 65,535-byte context. They test invalid keys, code words, contexts and records, plus null and oversized inputs for the value and each decoy. Successful reads must leave bytes beyond the returned length untouched. Failed calls must preserve all outputs, including the result length.
