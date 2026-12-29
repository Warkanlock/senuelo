# Reference interfaces

The [alpha specification](../SPEC.md) defines wire formats v1 and v2. The tagged release is v1.0.0. Additions on `main` are marked below. Replace package hyphens with underscores in Rust imports.

## Core

Wire format v1 fixes the decoy count at three. The Rust type expresses that count at compile time. Use [v2](../SPEC.md#10-wire-format-v2) on `main` to choose the count at runtime.

```rust
pub const CODE_LEN: usize = 32;
pub const TOKEN_LEN: usize = 32;
pub const RECORD_LEN: usize = 1188;
pub const MAX_VALUE_LEN: usize = 253;
pub struct Error;
pub struct MasterKey(/* private */);
pub struct Sealed {
    pub code: [u8; CODE_LEN],
    pub token: [u8; TOKEN_LEN],
    pub record: [u8; RECORD_LEN],
}
impl MasterKey {
    pub fn generate() -> Result<Self, Error>;
    pub fn new(bytes: [u8; 32]) -> Self;
    pub fn seal(&self, context: &[u8], value: &[u8], decoys: [&[u8]; 3]) -> Result<Sealed, Error>;
    pub fn lookup(&self, context: &[u8], code: &[u8; 32]) -> Result<[u8; 32], Error>;
    pub fn resolve_with(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
        fetch: impl FnOnce(&[u8; TOKEN_LEN]) -> Result<[u8; RECORD_LEN], Error>,
    ) -> Result<Vec<u8>, Error>;
    pub fn open(&self, context: &[u8], code: &[u8; 32], record: &[u8]) -> Result<Vec<u8>, Error>;
}
```

Use `open` when you have the record. For a synchronous store, `resolve_with` derives a lookup token once and calls `fetch` once. An invalid context fails before any read. Return a complete record or `Err(Error)` from the callback. The core verifies the record against the derived token before releasing the value. See [the storage decision](adr/0004-record-resolution.md).

The application owns its input and returned plaintext buffers. `MasterKey::new` copies the input and clears its copy on drop. `MasterKey::generate` creates a fresh key on each call. For persistent storage, provision a key once and load it from a key manager.

## In-place encryption on `main`

`MasterKey::seal_in_place` encrypts a field in a buffer you supply. It uses the same [v1 record format](../SPEC.md#5-write) as `seal`. The tagged v1.0.0 Rust library and the C binding do not expose this operation.

```rust
pub struct References {
    pub code: [u8; CODE_LEN],
    pub token: [u8; TOKEN_LEN],
}

impl MasterKey {
    pub fn seal_in_place(
        &self,
        context: &[u8],
        record: &mut [u8; RECORD_LEN],
        value_len: usize,
        decoys: [&[u8]; 3],
    ) -> Result<References, Error>;
}
```

1. Put 0 to 253 plaintext bytes at the start of the 1,188-byte buffer. Pass that byte count as `value_len`. The writer ignores the rest of the buffer. Each decoy has the same 253-byte limit.
2. Supply the field context (1 to 65,535 bytes). On success, the buffer holds the complete encrypted record. The return value contains only the code word and token.
3. Read or store the record **before reusing the buffer**. For SQL, commit `code` on the application row and the `token` and record in the same transaction. Use `seal` if you want a `Sealed` value to pass directly to an adapter.

**On `Err(Error)`, the writer clears all 1,188 bytes**, including the input. Reload the original value before retrying. The caller still owns the decoys and any separate copies of the plaintext.

Run the [example](../crates/senuelo/examples/in_place.rs) from the repository root on `main`. It tries an empty context, checks that every byte is zero, then reloads the email and verifies two writes in the same buffer.

```sh
cargo run --locked --quiet -p senuelo --example in_place
```

```text
Rejected empty context. Cleared all 1188 bytes.
Verified two writes using one record buffer.
```

## Database adapters

Both crates re-export their driver. SQLite functions take `&rusqlite::Connection`, including a borrowed transaction through deref. PostgreSQL functions take `&mut impl postgres::GenericClient`, including a transaction. Each function below takes the connection first. All return `Result<_, senuelo::Error>`.

| Function and remaining arguments | Result |
| --- | --- |
| `init(db)` | Create the relation if absent. Return unit. |
| `insert(db, &Sealed)` | Insert the complete pair. Return unit. Report conflicts. |
| `resolve(db, &MasterKey, context: &[u8], code: &[u8; 32])` | Read one complete record and return verified bytes as `Vec<u8>`. |
| `remove(db, &token: &[u8; 32])` | Delete exactly one matching record. Return unit. |

Keep the application row and the protected record in one transaction. A key change uses the rotation procedure in the specification.

## C binding

The C ABI uses a versioned prefix `senuelo_v1_`. It exposes key generation, sealing, lookup and opening. The caller owns all buffers. Pass explicit input lengths and output capacities, including lengths for fixed-size inputs. Check pointers, input bounds and output capacity before writing. Return 0 for success or 1 for any failure. Never expose a partial result on failure. Rust panics must not unwind into C. Use a checked-in C header and a C round-trip smoke test. Document non-aliasing and pointer validity preconditions.

## Configurable decoys on main

[Run the example](../crates/senuelo/examples/configurable.rs) with `cargo run --locked -p senuelo --example configurable`. All v1 methods keep their signatures and their original bytes.

| Operation | Behavior |
| --- | --- |
| `key.seal_v2(context, value, decoys)` | Accepts `&[&[u8]]` with 1 to 255 entries. Returns `v2::Sealed` with a 32-byte code, 32-byte token and a variable-length record. |
| `v2::record_len(count)` | Computes the exact buffer length. Returns `Error` for counts outside 1 to 255. |
| `key.seal_in_place_v2(context, record, value_len, decoys)` | Encrypts the prefix of an exactly sized buffer. Clears the whole buffer on error. |
| `v2::decoy_count(record)` | Checks framing and length only. Treat the result as untrusted until the field opens. |
| `key.lookup_v2(context, code)` | Computes the token from the field and code before the record is available. |
| `key.resolve_with_v2(context, code, fetch)` | Calls the fetch closure once for a valid request. Enforce `v2::MAX_RECORD_LEN` at the storage boundary. |
| `key.open_v2(context, code, record)` | Accepts only v2 and authenticates every slot. |
| `key.open_any(context, code, record)` | Chooses one reader by the exact version prefix. Rejects unknown versions. |

Use `senuelo_sqlite::v2` or `senuelo_postgres::v2` for v2 storage. The [SQLite migration](../crates/senuelo-sqlite/examples/migrate_v2.rs) switches the version and reference in one transaction. [Measured costs](benchmarks.md#decoy-counts) include the complete in-memory seal and open operations.
