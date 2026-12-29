# Reference interfaces

[Version 1](../SPEC.md) defines byte behavior. All crates are version 0.1.0. Rust callers use these interfaces. The crate name in code replaces each package hyphen with an underscore.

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
    pub fn open(&self, context: &[u8], code: &[u8; 32], record: &[u8]) -> Result<Vec<u8>, Error>;
}
```

The application owns its input and returned plaintext buffers. MasterKey consumes a copy of the bytes and clears its copy at drop. Generate makes an ephemeral key. For persistent storage supply bytes provisioned by the application key manager.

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
