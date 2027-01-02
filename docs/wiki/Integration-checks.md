# Check a field implementation

Start with [configurable decoys](#check-configurable-decoys) and [separate rows](#check-separate-rows). Use a checkout of `main` for the [Rust](#check-the-rust-implementation), [C](#call-the-c-interface) and [Python](#use-the-python-binding) checks. For independent implementations, use the [offline kit](#build-the-offline-protocol-kit).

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

## Check configurable decoys

The [record fixtures](https://blog.ignaciobrasca.com/senuelo/spec/v2.json) include 1, 2, 3 and 7 decoys. The `retry` case rejects 255 before accepting 254 for a three-slot record. Run the two independent fixture tests and the edge cases from `main`.

```sh
cargo test --locked -p senuelo --lib independent_
cargo test --locked -p senuelo --test configurable
```

Even with three decoys, the configurable and fixed-count formats have different headers, lookup tokens and record lengths. A fixed-count reader must reject a configurable record. A multi-version reader selects one format by prefix and fails if authentication fails. The [offline kit](#build-the-offline-protocol-kit) includes both sets of fixtures.

## Follow a supplier payment

1. Choose **Supplier payments** in the [field explorer](https://blog.ignaciobrasca.com/senuelo/lab.html#when) and select **Test message**. Check that the invoice register omits the account number. The payment service gets `ACCT-4827`.
2. Select **Try ID 43**. Expect zero matches. **Retry ID 42** returns the account. **Omit one row** stops the worker after three matches. Select **Fetch all 4 rows** to recover.
3. Select **Edit the sample** or **Return to demo** if the sample is already open. Note the reference for supplier 42 and the account number `ACCT-4827`.
4. Select **Recover value**. Open **See how the key finds your value** and check that the payment service reads `suppliers.account_ref` and uses `tenant/7/supplier/42/account`.
5. Select **Continue in guides** in the same tab. Compare the reference and decoys, then open [Try a different ID](https://blog.ignaciobrasca.com/senuelo/guides.html#use-cases). Supplier 43 should return no value. Supplier 42 should return `ACCT-4827`.
6. Choose **Field explorer**. The reference should match. Change **Use case** to **Credential rotation**. Expect an integration token, new decoys and a different reference. The rotation worker waits for **Recover value**.

## Check separate rows

In a fresh tab, enter `Testing` in the [field editor](https://blog.ignaciobrasca.com/senuelo/lab.html#demo). Look for three variations such as `Tes-7B21C` and `C91D2-ing`. The demo uses fragments of your input to make the rows easy to follow. The library generates decoys independently.

Before you select **Recover value**, confirm the service shows **Ready to recover** and the graph hides the labels. Select **Recover value** to see the result. Choose **Replay** to follow the read. Select **Find rows** to pause on the matches. **Open rows** shows which values are decoys after verification. **Return** sends only `Testing` to the app. Replay the read and confirm the same rows match. With reduced motion enabled, choose **View steps** after recovery. The walkthrough starts at **Reference** and waits for you to choose each step.

At **Return**, open **See how the key finds your value** below the result. The service combines the reference, order ID and field name with its key to find four rows. Open **Trace the encrypted rows** and choose **Key lookup** to match the highlighted rows. Only the service view shows which row holds `Testing`. It checks all four rows and returns only `Testing`.

In **Database copy**, check that the labels disappear. Note order 84's reference and the eight encrypted rows, then select **Continue in guides**. The tab's `sessionStorage` holds the encrypted sample and its temporary key. Scripts from the same origin can read both. The URL contains neither the value nor the key.

Open the [storage comparison](https://blog.ignaciobrasca.com/senuelo/guides.html#value-rows) in the same tab and refresh. Check that the reference and all eight encrypted rows match the demo. All five interactive guides share the same value and three generated decoys.

Choose **Save and compare** if prompted. Select **Separate rows** and then **Read field**. With three decoys, the service fetches four of eight rows and returns one value. Choose **Show database copy** to remove the service annotations. Then select **Try a missing row**. Expect `Incomplete record. No value returned.`

In [Choose decoys](https://blog.ignaciobrasca.com/senuelo/guides.html#sample), select **Change decoy count** and increase the count to five. The guide keeps the value and the first three decoys, adds two more and writes a new reference. Select **Field explorer** in the same tab. Check that the new reference matches and the two records share a table of 12 encrypted rows. In **Trace the encrypted rows**, select **Decoys** to compare all five values.

To switch fields, select **Reset sample** in any interactive guide. Choose **API token**, enter `demo_8142` and select **Encrypt**. Return to the demo and check the reference again. If you return with a valid draft before selecting **Encrypt**, the demo creates its first reference.

Repeat the test in your integration. Read the [reference and rows in one snapshot](Storage.md#separate-value-rows). Omit a decoy from a synthetic example and require the same public failure as for a missing original. Keep all stored rows intact.

Match the [row IDs](https://blog.ignaciobrasca.com/senuelo/spec/rows-v2.json) to the configurable cases by name. Each entry gives the full IDs in slot order. Reversing the database results must yield identical authenticated bytes. Omitting a row or changing its tag must prevent recovery.

```sh
cargo test --locked -p senuelo --lib reverse_scan
cargo test --locked -p senuelo --test rows
cargo test --locked -p senuelo-sqlite --test rows
```

## Check a record without the library

The [public verifier](https://blog.ignaciobrasca.com/senuelo/verify-email.zip) checks the fixed-count email fixture. Extract `verify-email.zip`. Run these commands from the parent directory of `verify-email` with Rust 1.93.1 or later.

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

For fixed-count compatibility, run this test from the repository root.

```sh
cargo test --locked -p senuelo --lib independent_v1_fixtures
```

Expect one passing test, [`vectors::independent_v1_fixtures`](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/src/vectors.rs). The fixtures cover all four positions of the original field. The test compares every byte of the token and record against the fixtures, checks the recovered value and verifies that malformed inputs fail.

## Call the C interface

On Linux or macOS, install a C11 compiler, Bash and Python 3 alongside Rust. Run the script from the repository root.

```sh
./crates/senuelo-ffi/tests/smoke.sh
```

The [script](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/tests/smoke.sh) builds debug and release libraries. It runs a round trip and checks fixtures against each library. Wait for the script to exit with status 0.

Use the [header](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/include/senuelo.h) from the same revision as your library. The caller owns every buffer. The key generator retains its original name for both formats.

| Call | Supply | On success |
| --- | --- | --- |
| `senuelo_v1_generate_key` | A writable 32-byte buffer | [Provision the key](Key-management.md) once for persistent data |
| `senuelo_v2_record_len` | Decoy count and a pointer to `size_t` | Allocate the returned number of record bytes |
| `senuelo_v2_seal` | Key, context, value and 1 to 255 decoys | Store the code word, token, and record [atomically](Storage.md) |
| `senuelo_v2_lookup` | Key, context, and code word | Fetch a full record by the 32-byte token |
| `senuelo_v2_open` | Key, context, code word, and record | Read exactly `value_len` bytes from the output buffer |

The C caller manages the database transaction. Read the code word and fetch the record by token from [one snapshot](Storage.md#read-one-version-of-a-field). Roll back the entire transaction if any operation fails.

Give `senuelo_v2_open` at least 253 writable bytes and a separate `size_t` for the length. Keep each output separate from all inputs and other outputs. Lengths count bytes. A field can contain a zero byte, so use the returned length instead of `strlen`.

Read the result only after `SENUELO_V2_OK`. On failure the library leaves the buffer and length unchanged. A reused buffer can still contain the previous customer's address. Clear sensitive buffers when you finish with them.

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

The example prints `Verified a 1,189-byte record.` That example uses three decoys. The tests cover both formats, binary data and invalid inputs. Expect `OK`.

For your application, put [`senuelo.py`](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/senuelo.py) on the import path. Run `from senuelo import Senuelo`, then call `Senuelo(path)` with the location of a trusted shared library. For new fields use `seal_v2`, `lookup_v2` and `open_v2`. Use [one snapshot](Storage.md#read-one-version-of-a-field) for both reads. Python may retain copies of keys and plaintext.

## Build the offline protocol kit

[Download the public kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-spec.zip) or build it from the root of a `main` checkout with Python 3.11 or later. Building the kit requires no Rust toolchain.

```sh
python3 scripts/check-protocol.py --output target/senuelo-spec.zip
```

Extract the ZIP and open `senuelo-spec/README.md`. Follow the [kit guide](https://github.com/Warkanlock/senuelo/tree/main/protocol) for the exact byte checks. The kit includes the specification, [integration guide](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide), [fixtures](https://blog.ignaciobrasca.com/senuelo/spec/#fixtures), threat model, prior art and license.

Start with `retry` in the configurable fixtures. Verify all 893 record bytes and the lookup token. Reassemble the separate rows in their derived order and check that they produce the same record.

For each fixed-count fixture, verify all 32 token bytes, reproduce the 1,188-byte record and open the supplied record independently. Each case in `reject` must fail without releasing plaintext. Use the fixed keys and random draws only in the test harness. See [section 9 of the specification](https://blog.ignaciobrasca.com/senuelo/spec/#9-conformance).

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
