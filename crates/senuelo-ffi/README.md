# Señuelo for C

The [header](include/senuelo.h) defines the C ABI for [packed records](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#10-configurable-records). Start with `locker` in the [C example](examples/roundtrip.c). It protects the assigned locker `C01` with two fictional lockers. The same program checks the fixed-count interface with an invoice email.

Store a random reference on the application row. The [decoys](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md) give the original several possible positions inside the encrypted record. A successful read verifies every entry and returns only the original bytes.

## Build and run

Use Rust with Cargo and a C11 compiler on Linux or macOS. Run from a checkout of `main`. Point the linker and runtime at Cargo’s release output.

```sh
cargo build --locked --release -p senuelo-ffi
target_dir="${CARGO_TARGET_DIR:-target}"
lib=$(cd "$target_dir/release" && pwd)
cc -std=c11 -Icrates/senuelo-ffi/include crates/senuelo-ffi/examples/roundtrip.c \
    -L"$lib" -Wl,-rpath,"$lib" -lsenuelo_ffi -o "$target_dir/roundtrip"
"$target_dir/roundtrip"
```

Expect `Señuelo C round trip passed`. The example discards its temporary key. For persistent data, provision the key once and keep it in an external key manager.

The caller owns the input and output buffers. Check the return code before using the returned length. See [Integration](#integration) for buffer sizes and the failure contract.

## Choose a wire format

Use the configurable API for new writes. It accepts 1 through 255 decoys. The fixed-count API preserves the original ABI and always uses three. Each additional decoy adds 296 bytes and one slot to encrypt and authenticate. Anyone who can read the record can see the count. Choose one count for similar records. See the [Rust measurements](https://github.com/Warkanlock/senuelo/blob/main/docs/benchmarks.md) for the cost of different counts.

| Operation | Configurable count | Fixed-count compatibility |
| --- | --- | --- |
| Allocate the record | `senuelo_v2_record_len(count, &size)` | `SENUELO_V1_RECORD_LEN` |
| Protect the field | `senuelo_v2_seal_auto` or `senuelo_v2_seal` | `senuelo_v1_seal` |
| Derive the lookup token | `senuelo_v2_lookup` | `senuelo_v1_lookup` |
| Authenticate the record | `senuelo_v2_open` | `senuelo_v1_open` |

## Write with automatic decoys

In [pickup.c](examples/pickup.c), replace the decoy array and `inputs` declaration with the following policy. Change the call from `senuelo_v2_seal` to `senuelo_v2_seal_auto`, keeping its arguments. Allocation and reads stay the same.

```c
const senuelo_v2_auto_fields inputs = {
    .value = TEXT("+12025550142"),
    .profile = SENUELO_V2_PROFILE_PHONE,
    .decoy_count = 3
};
```

Choose a [profile](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#25-automatic-decoys) that fits the field. `SENUELO_V2_PROFILE_OPAQUE` generates 32 lowercase hex characters. `SENUELO_V2_PROFILE_EMAIL` appends `@example.invalid` to that text. `SENUELO_V2_PROFILE_PHONE` generates a number from `+12025550100` through `+12025550199`. Both the profile and count are required. Each draw is independent, so repeats are possible. Only the usual code, token and record leave the writer.

These alternatives may be easy to recognize. Supply your own with `senuelo_v2_seal` when the field needs other rules, as in the locker example. An invalid list always fails.

## Integration

1. Use `senuelo_v1_generate_key` for a fresh 32-byte key or load an existing key from the key manager. Never pass a password.
2. Set `decoy_count` to the number of decoys and check the result of `senuelo_v2_record_len` before allocating. Set `senuelo_v2_auto_fields.profile` for automatic writes or point `senuelo_v2_fields.decoys` at an array of exactly that many input descriptors. Keep all input bytes and descriptors stable until the call returns.
3. Seal the value. Save the version and random reference (code word) in the application row. Save the token and exactly the calculated number of record bytes in the corresponding protected table. Enforce uniqueness for references and tokens. Commit both writes atomically. Roll back on any error.
4. Reconstruct the context from the trusted application identity. Choose the lookup function by the authorized row's version. Treat legacy rows without a version as fixed-count records. Read the reference and retrieve the full record by token in one snapshot.
5. Call the matching open function with room for 253 bytes. For an already fetched record, `senuelo_open_any` selects one parser by prefix. On success, consume exactly the returned length. Empty outputs and embedded zero bytes are valid.

Every function returns 0 on success and 1 on failure. Outputs remain unchanged on failure, so a reused buffer can still contain a previous result. Treat a missing row like any other read failure. Clear sensitive buffers after use.

All memory belongs to the caller. Keep inputs readable and stable until return. Give each output and the aligned length pointer its own writable storage, separate from every input. The binding checks for null pointers, length limits and destination capacities. It cannot validate the lifetime or allocation size of a non-null pointer.

## Check the binding

The smoke test requires Bash and Python 3 in addition to the build tools.

```sh
cargo test --locked -p senuelo-ffi
./crates/senuelo-ffi/tests/smoke.sh
```

The script runs the C example and [conformance checks](tests/conformance.c) against both debug and release builds of the shared library. It translates the [configurable](tests/v2.json) and [fixed-count](tests/v1.json) fixtures into C literals in a temporary directory and compares lookup tokens and recovered bytes.

The checks also round-trip 253-byte binary fields with embedded zeros and a 65,535-byte context. They test invalid keys, code words, contexts and records, plus null and oversized inputs for the value and each decoy. Successful reads must leave bytes beyond the returned length untouched. Failed calls must preserve all outputs, including the result length.
