# Reference interfaces

Use the Rust workspace on `main` for [configurable decoys](../SPEC.md#10-configurable-records) and separate value rows. The [tagged release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) supports [fixed-count records](#fixed-count-compatibility) only. Replace package hyphens with underscores in Rust imports.

Start with a field you can locate by ID. The [billing example](implementation-guide.md) explains why the application keeps a random reference and how the worker recovers one value among [decoys](decoys.md).

## Core

Use `MasterKey::generate()` for a new key. For persistent storage, provision it once and load its 32 bytes from a key manager with `MasterKey::new(bytes)`. The key clears its own copy on drop. The application owns the input and returned plaintext buffers.

Bind the operation to a trusted context of 1 to 65,535 bytes. Use the same bytes on every read. Each value and decoy can contain 0 to 253 bytes. Choose 1 to 255 decoys per field policy. The writer encrypts their roles and the reader verifies every value before releasing the real one.

### Generate decoys

Import `senuelo::v2::DecoyProfile` and choose [a profile](decoys.md#automatic-decoys) for your field. Run `cargo run --locked -p senuelo --example automatic`. To get a standalone list, use `DecoyProfile::Phone.spawn(3)?`. Most applications can seal in a single call.

### Packed records

[Run the example](../crates/senuelo/examples/configurable.rs) with `cargo run --locked -p senuelo --example configurable`.

| Operation | Behavior |
| --- | --- |
| `key.seal_auto_v2(context, value, profile, count)` | Generates the decoys and returns a normal `v2::Sealed`. |
| `key.seal_v2(context, value, decoys)` | Accepts `&[&[u8]]` with 1 to 255 entries. Returns `v2::Sealed` with a 32-byte code, 32-byte token and a variable-length record. |
| `v2::record_len(count)` | Computes the exact buffer length. Returns `Error` for counts outside 1 to 255. |
| `key.seal_in_place_v2(context, record, value_len, decoys)` | Encrypts the prefix of an exactly sized buffer. Clears the whole buffer on error. |
| `v2::decoy_count(record)` | Checks framing and length only. Treat the result as untrusted until the field opens. |
| `key.lookup_v2(context, code)` | Computes the token from the field and code before the record is available. |
| `key.resolve_with_v2(context, code, fetch)` | Calls the fetch closure once for a valid request. Enforce `v2::MAX_RECORD_LEN` at the storage boundary. |
| `key.open_v2(context, code, record)` | Requires the configurable format and authenticates every slot. |
| `key.open_any(context, code, record)` | Chooses one reader by the exact version prefix. Rejects unknown versions. |

Use `open_v2` when you have the complete record. For a synchronous store, `resolve_with_v2` derives the lookup token once and passes it to `fetch`. An invalid context fails before any read. Return the complete record as `Ok(record)` with a `Vec<u8>` or return `Err(Error)`. The core checks the record against that token before releasing the value. See [record resolution](adr/0004-record-resolution.md) and [measured costs](benchmarks.md#decoy-counts).

### Separate value rows

Use [`senuelo::v2::rows::Policy`](../crates/senuelo/src/v2/rows.rs) to store the same encrypted values in separate rows of one shared table. The worker needs the configured count before it queries the table. Keep the policy used for each existing field until you rewrite it.

| Operation | Behavior |
| --- | --- |
| `Policy::new(count)` | Accepts a public count of 1 to 255 decoys. |
| `policy.seal_auto(&key, context, value, profile)` | Generates exactly the configured count and returns one row per candidate. |
| `policy.seal(&key, context, value, decoys)` | Requires exactly `count` decoys. Returns `code` and exposes `count + 1` encrypted rows through `rows()`. |
| `policy.ids(&key, context, code)` | Derives all expected row IDs. Discard the list after use. Persisting it reveals which rows belong together. |
| `policy.resolve_with(&key, context, code, fetch)` | Requests the full set of IDs in one callback. Returns the real value after verifying the IDs and every encrypted row. |

Bound the query and return all matches in any order. Preserve duplicates so the reader can [reject ambiguous or incomplete sets](../crates/senuelo/tests/rows.rs). The [SQLite example](../crates/senuelo-sqlite/examples/separate_rows.rs) shows the transaction boundaries.

## In-place encryption on `main`

`MasterKey::seal_in_place_v2` encrypts a field in a buffer you supply. It produces the same record format as `seal_v2`. This operation is available in the Rust core only.

```rust
pub struct References {
    pub code: [u8; CODE_LEN],
    pub token: [u8; TOKEN_LEN],
}

impl MasterKey {
    pub fn seal_in_place_v2(
        &self,
        context: &[u8],
        record: &mut [u8],
        value_len: usize,
        decoys: &[&[u8]],
    ) -> Result<References, Error>;
}
```

1. Allocate exactly `v2::record_len(decoys.len())?` bytes. For three decoys, that is 1,189 bytes.
2. Put the plaintext at the start of the buffer. Pass its byte count as `value_len`. The writer ignores the rest.
3. On success, store the record before reusing the buffer. Commit the returned `code` on the application row and the `token` and record in one transaction. Use `seal_v2` if you want a `v2::Sealed` value to pass directly to an adapter.

**On `Err(Error)`, the writer clears the entire buffer**, including the input. Reload the value before retrying. You still own the decoys and any other copies of the plaintext.

Run the [in-place example](../crates/senuelo/examples/in_place.rs) from the repository root on `main`. It tries an empty context, checks that every byte is zero, then reloads the email and verifies two writes in the same buffer.

```sh
cargo run --locked --quiet -p senuelo --example in_place
```

```text
Rejected empty context. Cleared all 1189 bytes.
Verified two writes using one record buffer.
```

## Database adapters

The [SQLite](../crates/senuelo-sqlite/) and [PostgreSQL](../crates/senuelo-postgres/) crates re-export their drivers. Import the `v2` module for packed records or `rows` for separate rows. Both return `Result<_, senuelo::Error>`.

| Operation | Packed record | Separate rows |
| --- | --- | --- |
| Create table if absent | `v2::init(db)` | `rows::init(db)` |
| Insert a complete field | `v2::insert(tx, &sealed)` | `rows::insert(tx, &sealed)` |
| Read verified bytes | `v2::resolve(tx, &key, context, &code)` | `rows::resolve(tx, &key, policy, context, &code)` |
| Remove a field | `v2::remove(tx, &token)` | `rows::remove(tx, &key, policy, context, &code)` |

For `db`, pass `&rusqlite::Connection` or `&mut impl postgres::GenericClient`. For `tx`, pass `&rusqlite::Transaction` or `&mut postgres::Transaction`. Keep the application reference and encrypted data in one local transaction. Read both in [one snapshot](adr/0008-storage-consistency.md). Roll back on any failure.

The [independent stores example](../crates/senuelo-sqlite/examples/independent_stores.rs) gives two branches distinct keys and field contexts. Each worker reads its own database. Applications coordinate any operation spanning multiple databases.

## Key backup and recovery on main

Add [`senuelo-recovery`](../crates/senuelo-recovery/README.md) from the same revision as `senuelo` to use the optional [R1 profile](../protocol/recovery.md). The tagged libraries do not include this crate.

1. Call `backup` while you still have the master key. Give each of three custodians one package and a separate wrapping key. Pin the manifest outside those stores with rollback protection.
2. After authorization, each custodian calls `release` for a file or `release_with` for a consistent database read. Protect the returned bytes in transit and at rest.
3. Call `restore` with two distinct releases, the trusted manifest and the expected scope. Verify the restored key against an existing field before returning it to service.

The [SQLite drill](../crates/senuelo-recovery/examples/stores.rs) simulates one unavailable custodian. Ordinary field reads still use the full master key. The decoy count changes the storage cost of each backup package. The threshold stays at two.

## C binding

Use `senuelo_v1_generate_key` for either packed format. For configurable counts, use `senuelo_v2_record_len`, `senuelo_v2_seal`, `senuelo_v2_lookup` and `senuelo_v2_open`. With a complete record in hand, `senuelo_open_any` selects its reader by prefix.

The caller owns the buffers. Pass explicit lengths and capacities, including for fixed-size inputs. Follow the [header’s](../crates/senuelo-ffi/include/senuelo.h) pointer validity and non-aliasing rules. Calls return 0 on success and 1 on failure. See the [C example](../crates/senuelo-ffi/).

## Fixed-count compatibility

The original `MasterKey::seal` takes exactly three decoys as `[&[u8]; 3]` and returns a `Sealed` with a 1,188-byte record. Use `lookup`, `resolve_with` and `open` for these records. The top-level SQL adapter functions operate on `senuelo_records`. The [SQLite migration](../crates/senuelo-sqlite/examples/migrate_v2.rs) switches the format and reference in one transaction.

`MasterKey::seal_in_place` takes a fixed-size `&mut [u8; RECORD_LEN]` buffer and clears it on failure.
