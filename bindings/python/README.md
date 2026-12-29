# Señuelo for Python

Protect one application field through the [v1 C ABI](../../crates/senuelo-ffi/include/senuelo.h).
The [alpha specification](../../SPEC.md) defines the bytes. Rust handles key
generation and cryptography. The binding uses only Python 3.11+ and `ctypes`.

## Run the example

From the repository root, build the shared library and pass its path explicitly.
Load only a library you trust. On macOS, replace `.so` with `.dylib`.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.so"
python3 -B bindings/python/example.py "$lib"
python3 -B bindings/python/test_senuelo.py "$lib"
```

The example prints `Verified a 1,188-byte record.` To check both directions
with the [Unix command](../../cmd/senuelo/), run the following after installation.

```sh
python3 -B bindings/python/test_cli.py "$lib" "$(command -v senuelo)"
```

## Protect a field

Put [senuelo.py](senuelo.py) on your Python import path and use
`from senuelo import Senuelo`. The [example](example.py) generates a key for
one run. In an application, generate it once with `generate_key()` and keep
the 32 bytes outside the database.

1. Create `Senuelo(path)`. Choose a stable, unambiguous context from the
   authorized tenant, row and field. Use 1 to 65,535 bytes.
2. Call `seal(key, context, value, decoys)` with one value and a list or tuple
   of exactly three decoys from the same domain. V1 fixes this count.
   Each value accepts 0 to 253 bytes.
   Every field is a Python `bytes` object. Embedded zero bytes are preserved.
3. Store `sealed.code` in the application row and index `sealed.record` by
   `sealed.token` in one transaction. Enforce uniqueness for both the code
   and token. Roll back on any error.
4. Read the code and the record in one consistent snapshot. Fetch the entire
   record by `lookup(key, context, code)`. Call `open(key, context, code, record)`
   to authenticate it and recover the original bytes.

Invalid inputs and failed field operations raise `senuelo.Error`. Give callers
the same failure for a missing record. Library loading errors surface during
construction. Python can retain copies of immutable keys and plaintext.
The binding cannot guarantee their erasure.
