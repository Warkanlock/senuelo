# Señuelo for Rust

Use `senuelo` when you already know the row ID. A warehouse can put an order ID on the dispatch queue and keep a random reference on the order. The authorized worker uses its key to recover the pickup code.

Your app can generate or supply [decoys](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md). Señuelo picks a random position for the real code and encrypts each value with its role. The reader verifies the whole record before returning the pickup code. The [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) claims no additional confidentiality over a single padded, authenticated ciphertext.

## Try a field in memory

From this crate or the workspace root on `main`, run the [pickup example](examples/configurable.rs). It encrypts `503176` alongside two decoys, then checks that the recovered bytes match. A successful run exits silently.

```sh
cargo run --locked -p senuelo --example configurable
cargo test --locked -p senuelo
```

The tests check the [configurable format](tests/v2.json), [separate row IDs](tests/rows-v2.json), and [fixed-count compatibility](tests/v1.json).

## Generate decoys automatically

Run `cargo run --locked -p senuelo --example automatic`. The [phone example](examples/automatic.rs) uses `key.seal_auto_v2(field, phone, DecoyProfile::Phone, 3)?`. For separate rows, `policy.seal_auto(&key, field, phone, DecoyProfile::Phone)?` uses the count already set in the policy.

Import `senuelo::v2::DecoyProfile`. Choose `Opaque` for hexadecimal strings, `Email` for fictional addresses or `Phone` for fictional US numbers. Each write uses independent draws and permits repeats. Use explicit decoys for stricter field rules. Both paths use the same readers.

## Store and recover a value

1. Keep the 32-byte master key outside the database. Build the field context from the authorized tenant, row, and field.
2. Choose 1 to 255 decoys. Pass them to `MasterKey::seal_v2`. A packed record exposes the count, so use the same count for fields that should look alike.
3. Save the 32-byte reference on the application row. Store the encrypted record under its 32-byte lookup token in a separate table. Commit both rows together.
4. Read the reference and record from one snapshot. For a custom store, use `MasterKey::resolve_with_v2` to fetch the record by token. If the caller already has the record, use `MasterKey::open_v2`.

The [email example](examples/field.rs) seals and verifies an address with three decoys.

## Choose a layout on `main`

For [separate value rows](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#108-separate-value-rows), use `senuelo::v2::rows::Policy` with one public decoy count per field policy. Call `policy.seal` and store all the rows with the reference in one transaction. A single missing decoy prevents recovery.

For compatibility, `MasterKey::seal` still takes exactly three decoys and produces a 1,188-byte packed record. `open_any` accepts either packed format and selects one parser from the prefix.

See the [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) for in-place encryption, key rotation, and SQL adapters. A search by plaintext needs a separate index.
