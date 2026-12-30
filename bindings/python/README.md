# Señuelo for Python

Protect one application field through the [C ABI](../../crates/senuelo-ffi/include/senuelo.h).
The [alpha specification](../../SPEC.md) defines the bytes. Rust handles key
generation and cryptography. The binding uses only Python 3.11+ and `ctypes`.

## Run the example

From the repository root, build the shared library and pass its path explicitly.
Load only a library you trust. On macOS, replace `.so` with `.dylib`.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.so"
```

This example stores a locker assignment and two fictional alternatives in
one 893-byte record. Only `C01` is assigned. The [decoys](../../docs/decoys.md)
give the assignment three possible positions. The reader verifies all three
entries before returning `C01`. Run it from the repository root after setting
`lib` above.

```sh
PYTHONPATH=bindings/python python3 - "$lib" <<'PY'
import sys
from senuelo import Senuelo

api = Senuelo(sys.argv[1])
key = api.generate_key()
context = b"warehouse/7/locker"
sealed = api.seal_v2(key, context, b"C01", [b"B23", b"D19"])
records = {sealed.token: sealed.record}
token = api.lookup_v2(key, context, sealed.code)
print(api.open_v2(key, context, sealed.code, records[token]).decode("ascii"))
PY
```

The program prints `C01`. Anyone who can read the record can see its decoy count. Pick a consistent
count for similar rows. Each extra decoy adds 296 bytes and one more slot to
encrypt and authenticate. See the [Rust measurements](../../docs/benchmarks.md).

## Choose a wire format

Pass 1 to 255 decoys as a list or tuple to `seal_v2`. Rebuild the shared library from `main` if it only has the fixed-count interface. Select the lookup method before fetching a packed record.

| Packed record | Write | Derive a lookup token | Read |
| --- | --- | --- | --- |
| Configurable count | `seal_v2` | `lookup_v2` | `open_v2` |
| Fixed-count compatibility, three decoys | `seal` | `lookup` | `open` |

## Protect a field

Put [senuelo.py](senuelo.py) on your Python import path and use
`from senuelo import Senuelo`. The locker example generates a key for one run. In an application, generate it once with `generate_key()` and keep
the 32 bytes outside the database.

1. Create `Senuelo(path)`. Choose a stable, unambiguous context from the
   authorized tenant, row and field. Use 1 to 65,535 bytes.
2. Call the selected write method with a key, context, value and a list or tuple
   of decoys from the same domain.
   Each value accepts 0 to 253 bytes.
   Every field is a Python `bytes` object. Embedded zero bytes are preserved.
3. Store the version and `sealed.code` in the application row and index `sealed.record` by
   `sealed.token` in one transaction. Enforce uniqueness for both the code
   and token. Roll back on any error.
4. Read the code and the record in one consistent snapshot. Use the authorized
   row's version to choose the lookup method. Treat unversioned legacy rows as fixed-count records. Fetch the
   entire record and call the matching read method. If you already have the
   record, `open_any(key, context, code, record)` selects one reader by prefix.

Invalid inputs and failed field operations raise `senuelo.Error`. Give callers
the same failure for a missing record. Library loading errors surface during
construction. Python can retain copies of immutable keys and plaintext.
The binding cannot guarantee their erasure.

## Check compatibility

Run the [packed email example](example.py) and the binding tests. The example prints `Verified a 1,189-byte record.`

```sh
python3 -B bindings/python/example.py "$lib"
python3 -B bindings/python/test_senuelo.py "$lib"
```

To exchange both packed formats in both directions, [build the CLI from `main`](../../cmd/senuelo/README.md#build-from-source-instead).
Check that `senuelo --help` lists `seal-v2`, then run the interoperability test.

```sh
python3 -B bindings/python/test_cli.py "$lib" "$(command -v senuelo)"
```
