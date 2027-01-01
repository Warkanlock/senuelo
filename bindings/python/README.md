# Señuelo for Python

Use Python 3.11 or later on macOS or Linux. The binding loads the [C ABI](../../crates/senuelo-ffi/include/senuelo.h) with `ctypes`. For this checkout of `main`, install Rust with Cargo and a C compiler. The [alpha specification](../../SPEC.md) defines the record formats.

## Run the example

Build the native library from the repository root. Pass the path to a library you trust. This uses Cargo’s debug output and honors `CARGO_TARGET_DIR`.

```sh
cargo build --locked -p senuelo-ffi
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
lib="${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.$ext"
python3 -B bindings/python/pickup.py "$lib"
```

[pickup.py](pickup.py) prints `+12025550142`. It opens the packed v2 field for order 84. Keep [senuelo.py](senuelo.py) beside it.

### Try a locker with two decoys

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

Use `seal_auto_v2` to generate 1 to 255 decoys or pass a list or tuple of them to `seal_v2`. Select the lookup method before fetching a packed record.

| Packed record | Write | Derive a lookup token | Read |
| --- | --- | --- | --- |
| Configurable count | `seal_auto_v2` or `seal_v2` | `lookup_v2` | `open_v2` |
| Fixed-count compatibility, three decoys | `seal` | `lookup` | `open` |

## Write with automatic decoys

In [pickup.py](pickup.py), replace the decoy list and write call with this line.

```python
sealed = client.seal_auto_v2(key, field, b"+12025550142", profile="phone", count=3)
```

The default profile is `"opaque"` and the default count is three. Each
[profile](../../SPEC.md#25-automatic-decoys) uses fresh randomness. Choose
`"opaque"` for 32 lowercase hex characters, `"email"` for that text followed
by `@example.invalid`, or `"phone"` for `+12025550100` through `+12025550199`.
The writer never infers the profile from the value. These alternatives may
repeat or be easy to recognize. Use `seal_v2` when the field needs other
rules, as in the locker example.

Only the usual code, token and record are returned. Readers need no profile.
If the shared library lacks the automatic writer, `seal_auto_v2` raises
`senuelo.Error`. Rebuild the library to use it. Existing methods remain
available on libraries that support them.

## Protect a field

Put [senuelo.py](senuelo.py) on your Python import path and use
`from senuelo import Senuelo`. The locker example generates a key for one run. In an application, generate it once with `generate_key()` and keep
the 32 bytes outside the database.

1. Create `Senuelo(path)`. Choose a stable, unambiguous context from the
   authorized tenant, row and field. Use 1 to 65,535 bytes.
2. Call the selected write method with a key, context and value. Choose a
   compatible profile or supply decoys from the same domain.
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
Check that `senuelo --help` lists `spawn` and `seal-v2`, then run the interoperability test.

```sh
python3 -B bindings/python/test_cli.py "$lib" "$(command -v senuelo)"
```
