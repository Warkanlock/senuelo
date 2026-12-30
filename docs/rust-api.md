# Reference interfaces

The [alpha specification](../SPEC.md) defines wire formats v1 and v2. The tagged release is v1.0.0. Additions on `main` are marked below. Replace package hyphens with underscores in Rust imports.

Start with a field you can locate by ID. The [billing example](implementation-guide.md) explains why the application keeps a random reference and how the worker recovers a single value from a record with [decoys](decoys.md).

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

## Key backup and recovery on main

Add [`senuelo-recovery`](../crates/senuelo-recovery/README.md) from the same revision as `senuelo` to use the optional [R1 profile](../protocol/recovery.md). The tagged v1.0.0 libraries do not include this crate.

1. Call `backup` while you still have the master key. Give each of three custodians one package and a separate wrapping key. Pin the manifest outside those stores with rollback protection.
2. After authorization, each custodian calls `release` for a file or `release_with` for a consistent database read. Protect the returned bytes in transit and at rest.
3. Call `restore` with two distinct releases, the trusted manifest and the expected scope. Verify the restored key against an existing field before returning it to service.

The [SQLite drill](../crates/senuelo-recovery/examples/stores.rs) simulates one unavailable custodian. Ordinary field reads still use the full master key. The decoy count changes the storage cost of each backup package. The threshold stays at two.

## Database adapters

The table below covers packed v1 records. Both crates re-export their driver. SQLite functions take `&rusqlite::Connection`, including a borrowed transaction through deref. PostgreSQL functions take `&mut impl postgres::GenericClient`, including a transaction. Each function below takes the connection first. All return `Result<_, senuelo::Error>`.

| Function and remaining arguments | Result |
| --- | --- |
| `init(db)` | Create the relation if absent. Return unit. |
| `insert(db, &Sealed)` | Insert the complete pair. Return unit. Report conflicts. |
| `resolve(db, &MasterKey, context: &[u8], code: &[u8; 32])` | Read one complete record and return verified bytes as `Vec<u8>`. |
| `remove(db, &token: &[u8; 32])` | Delete exactly one matching record. Return unit. |

Keep the application row and the protected record in one transaction. A key change uses the rotation procedure in the specification.

## C binding

The [C header](../crates/senuelo-ffi/include/senuelo.h) declares the v1 functions under `senuelo_v1_`. On `main`, use `senuelo_v1_generate_key` for either version. Use `senuelo_v2_record_len`, `senuelo_v2_seal`, `senuelo_v2_lookup` and `senuelo_v2_open` for packed v2 records. With a complete record in hand, `senuelo_open_any` selects its reader by version.

The caller owns the buffers. Pass explicit lengths and capacities, including for fixed-size inputs. Follow the header’s pointer validity and non-aliasing rules. Calls return 0 on success and 1 on failure. See the [C example](../crates/senuelo-ffi/).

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

Use `senuelo_sqlite::v2` or `senuelo_postgres::v2` for packed v2 storage. The [SQLite migration](../crates/senuelo-sqlite/examples/migrate_v2.rs) switches the version and reference in one transaction. [Measured costs](benchmarks.md#decoy-counts) include the complete in-memory seal and open operations.

### Separate value rows

Use [`senuelo::v2::rows::Policy`](../crates/senuelo/src/v2/rows.rs) with one public decoy count per field policy. `Policy::seal` returns a reference and one row per candidate. `Policy::resolve_with` requests all expected IDs in a single callback. Return the rows in any order. Preserve duplicates so the reader can [reject ambiguous or incomplete sets](../crates/senuelo/tests/rows.rs). A successful call returns only the original value.

For SQL, use `senuelo_sqlite::rows` or `senuelo_postgres::rows`. The [SQLite example](../crates/senuelo-sqlite/examples/separate_rows.rs) shows the transaction boundaries.
