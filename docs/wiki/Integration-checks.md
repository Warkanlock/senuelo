# Check an integration against both formats

Use the public verifier for one sample v1 record. The [v1.0.0 release](Getting-started.md) includes the v1 Rust and C tests. Use [a checkout of `main`](Command-line.md#install-from-main) to check both formats in Rust, C and [Python](#use-the-python-binding). For an independent implementation, start with the [worked example](https://blog.ignaciobrasca.com/senuelo/spec/#92-worked-example).

```mermaid
flowchart TB
    Vectors["vectors/v1.json"] -->|"Email case"| Standalone["Public verifier"]
    Vectors -->|"All cases"| Rust["Rust tests"]
    Vectors -->|"All cases"| ABI["C and Python tests"]
    Vectors --> Kit["Offline kit"]
    Cases["vectors/v2.json"] --> Rust
    Cases --> ABI
    Cases --> Kit
    Rows["vectors/rows-v2.json"] --> Rust
    Rows --> Kit
    Recovery["vectors/recovery.json"] --> Rust
    Recovery --> Kit
    Standalone --> Email["Reproduce all four slots"]
    Rust --> Bytes["Check all record bytes"]
    ABI --> Read["Verify lookup and read"]
```

## Check a record without the library

Download `verify-email.zip` from the [public verifier](https://blog.ignaciobrasca.com/senuelo/verify-email.zip) and extract it. Run these commands from the parent directory of `verify-email` with Rust 1.93.1 or later.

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

Run the remaining examples from the repository root.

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

Use the header that matches the library you build. The [tagged header](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-ffi/include/senuelo.h) covers the v1 calls below. The [header on `main`](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/include/senuelo.h) also declares the [v2 functions](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/README.md#choose-a-wire-format). The caller owns every buffer.

| Call | Supply | On success |
| --- | --- | --- |
| `senuelo_v1_generate_key` | A writable 32-byte buffer | [Provision the key](Key-management.md) once for persistent data |
| `senuelo_v1_seal` | Key, context, value, and three decoys | Store the code word, token, and record [atomically](Storage.md) |
| `senuelo_v1_lookup` | Key, context, and code word | Fetch a full record by the 32-byte token |
| `senuelo_v1_open` | Key, context, code word, and record | Read exactly `value_len` bytes from the output buffer |

The C caller manages the database transaction. Read the code word and fetch the record by token from [one snapshot](Storage.md#read-one-version-of-a-field). Roll back the entire transaction if any operation fails.

Give `senuelo_v1_open` at least 253 writable bytes and a separate `size_t` for the length. Keep each output separate from all inputs and other outputs. Lengths count bytes. A field can contain a zero byte, so use the returned length instead of `strlen`.

Read the result only after `SENUELO_V1_OK`. On failure the library leaves the buffer and length unchanged. A reused buffer can still contain the previous customer's address. Clear sensitive buffers when you finish with them.

## Use the Python binding

On Linux or macOS, use Python 3.11 or later and build the shared library from `main`. The [binding](https://github.com/Warkanlock/senuelo/tree/main/bindings/python) calls the C interface through Python’s built-in `ctypes`.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi"
if [ "$(uname -s)" = Darwin ]
then
    lib="$lib.dylib"
else
    lib="$lib.so"
fi
python3 -B bindings/python/example.py "$lib"
python3 -B bindings/python/test_senuelo.py "$lib"
```

The example prints `Verified a 1,188-byte record.` The tests check the v1 and v2 fixtures, binary data and invalid inputs. Expect `OK`.

For your application, put [`senuelo.py`](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/senuelo.py) on the import path. Run `from senuelo import Senuelo`, then call `Senuelo(path)` with the location of a trusted shared library. Use [one snapshot](Storage.md#read-one-version-of-a-field) for both reads. Python may retain copies of keys and plaintext.

## Build the offline protocol kit

[Download the public kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip) or build it from the root of a `main` checkout with Python 3.11 or later. Building the kit requires no Rust toolchain.

```sh
python3 scripts/check-protocol.py --output target/senuelo-v1.zip
```

Extract the ZIP and open `senuelo-v1/README.md`. The [guide](https://github.com/Warkanlock/senuelo/tree/main/protocol) covers the `email` case first. The kit includes the specification, [integration guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide), [fixtures](https://blog.ignaciobrasca.com/senuelo/spec/#fixtures), threat model, prior art and license.

For each v1 fixture, verify all 32 token bytes, reproduce the 1,188-byte record and open the supplied record independently. Each case in `reject` must fail without releasing plaintext. Use the fixed keys and random draws only in the test harness. See [section 9 of the specification](https://blog.ignaciobrasca.com/senuelo/spec/#9-conformance).

## Check v2 on main

The [v2 fixtures](https://blog.ignaciobrasca.com/senuelo/spec/v2.json) include 1, 2, 3 and 7 decoys. The `retry` case rejects 255 before accepting 254 for a three-slot record. Run the two independent fixture tests and the edge cases from `main`.

```sh
cargo test --locked -p senuelo --lib independent_
cargo test --locked -p senuelo --test configurable
```

V1 and v2 with three decoys have different headers, lookup tokens and record lengths. A strict v1 reader must reject v2. A multi-version reader selects one format by prefix and fails if authentication fails. The [offline kit](#build-the-offline-protocol-kit) keeps its original download URL and contains both wire formats.

## Check separate rows

Start with the [storage comparison](https://blog.ignaciobrasca.com/senuelo/explorer.html#value-rows). Choose **Save and compare** if prompted. Select **Separate rows** and then **Read field**. With three decoys, the service fetches four of eight rows and returns one value. Choose **Show database copy** to remove the service annotations. Then select **Try a missing row**. Expect `Incomplete record. No value returned.`

Repeat the test in your integration. Read the [reference and rows in one snapshot](Storage.md#separate-value-rows). Omit a decoy from a synthetic example and require the same public failure as for a missing original. Keep all stored rows intact.

Match the [row IDs](https://blog.ignaciobrasca.com/senuelo/spec/rows-v2.json) to the v2 cases by name. Each entry gives the full IDs in slot order. Reversing the database results must yield identical authenticated bytes. Omitting a row or changing its tag must prevent recovery.

```sh
cargo test --locked -p senuelo --lib reverse_scan
cargo test --locked -p senuelo --test rows
cargo test --locked -p senuelo-sqlite --test rows
```

## Check key recovery

The optional [R1 profile](https://blog.ignaciobrasca.com/senuelo/spec/#recovery) has a [separate fixture](https://blog.ignaciobrasca.com/senuelo/spec/recovery.json) in the [offline kit](#build-the-offline-protocol-kit). Use the public fixture keys only for tests. From a checkout of `main`, run the Rust and CLI checks, then simulate the loss of one custodian’s data.

```sh
cargo test --locked -p senuelo-recovery -p senuelo-cli
cargo run --locked --quiet -p senuelo-recovery --example stores
```

The tests check all three pairs of custodians. The SQLite example removes a row from the first custodian’s store. The other two restore the master key and open a field written before the backup.

```text
Custodians 2 and 3 restored the key and verified the original field.
```

One process simulates all three roles. For a real integration, [provision the backup](Key-management.md#recover-a-lost-master-key) before the key is lost and keep each wrapping key outside its database.
