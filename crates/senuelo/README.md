# Señuelo for Rust

Use `senuelo` to read a field by its known row ID. A dispatch queue can carry order 84 while the order holds a random reference to its pickup code. The authorized worker uses its key to recover the code.

## Try a field in memory

From this crate or the workspace root on `main`, run the [pickup example](examples/configurable.rs). It encrypts `503176` alongside two decoys, then checks that the recovered bytes match. A successful run exits silently.

```sh
cargo run --locked -p senuelo --example configurable
cargo test --locked -p senuelo
```

The [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) awaits independent review. It claims no extra confidentiality over one padded, authenticated ciphertext. The tests check the [configurable format](tests/v2.json), [separate row IDs](tests/rows-v2.json), and [fixed-count compatibility](tests/v1.json).

## Generate decoys automatically

Run `cargo run --locked -p senuelo --example automatic`. The [phone example](examples/automatic.rs) uses `key.seal_auto_v2(field, phone, DecoyProfile::Phone, 3)?`. For separate rows, `policy.seal_auto(&key, field, phone, DecoyProfile::Phone)?` uses the count already set in the policy.

Import `senuelo::v2::DecoyProfile`. Choose `Opaque` for hexadecimal strings, `Email` for fictional addresses or `Phone` for fictional US numbers. Each write uses independent draws and permits repeats. Use explicit decoys for stricter field rules. Both paths use the same readers.

## Store and recover a value

1. Keep the 32-byte master key outside the database. Build the field context from the authorized tenant, row, and field.
2. Choose 1 to 255 decoys. Pass them to `MasterKey::seal_v2`. A packed record exposes the count, so use the same count for fields that should look alike.
3. Save the 32-byte reference on the application row. Store the encrypted record under its 32-byte lookup token in a separate table. Commit both rows together.
4. Read the reference and record from one snapshot. For a custom store, use `MasterKey::resolve_with_v2` to fetch the record by token. If the caller already has the record, use `MasterKey::open_v2`.

## Verify a packed v2 billing email

Run `cargo run --locked -p senuelo --example field` from `main`. [field.rs](examples/field.rs) uses three supplied decoys, a temporary key and one packed v2 record. It prints `Verified one field in a 1189-byte record.`

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let field = key.seal_v2(
        context,
        b"billing@example.org",
        &[
            b"orders@example.org",
            b"support@example.org",
            b"sales@example.org",
        ],
    )?;
    let value = key.open_v2(context, &field.code, &field.record)?;
    assert_eq!(value, b"billing@example.org");
    println!(
        "Verified one field in a {}-byte record.",
        field.record.len()
    );
    Ok(())
}
```

For a persistent field, load the same key at the next read. For a reusable buffer, follow [in_place.rs](examples/in_place.rs) and the [original in-place write decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0007-in-place-writes.md).

## Choose a layout on `main`

The [packed lookup decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0004-record-resolution.md) explains why the reader derives a token. For [separate value rows](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#108-separate-value-rows), use `senuelo::v2::rows::Policy` with one public decoy count per field policy. Call `policy.seal` and store all the rows with the reference in one transaction. A single missing decoy prevents recovery.

## Fixed-count v1 compatibility

The [original record profile](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0003-v1-record-profile.md) uses a different header. `MasterKey::seal` still takes exactly three decoys and produces a 1,188-byte packed record. `open_any` accepts either packed format and selects one parser from the prefix.

See the [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) for in-place encryption, key rotation, and SQL adapters. A search by plaintext needs a separate index.
