# Reference interfaces

The [alpha specification](../SPEC.md) defines wire format v1. The tagged release is v1.0.0. Additions on `main` are marked below. Replace package hyphens with underscores in Rust imports.

## Core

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

`MasterKey::seal_in_place` reuses a caller-owned record buffer. It produces the same [v1 bytes](../SPEC.md#5-write) as `seal`. The tagged v1.0.0 Rust library and the C binding do not expose this operation.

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

Place the plaintext at the start of the 1,188-byte buffer. Pass its length in bytes, from 0 through 253. The initial contents after this prefix are ignored. Each decoy follows the same length limit. The writer packs and encrypts each slot directly in the destination. On success the entire buffer contains the encrypted record. Store the returned `code` on the application row and the `token` with the record in the same transaction. Use `open` for an authenticated read.

**A failed call clears the entire record buffer**, including the input, and returns `Err(Error)`. A retry requires the original input and fresh randomness. The caller owns the decoys and any other copies of the value. Prefer `seal` when you need to retain the plaintext or pass a `Sealed` directly to an SQL adapter.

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
