# Señuelo for Rust

Use `senuelo` to protect a field that the caller can already locate by row ID. For wire format v1, supply the value, exactly three decoys and the field context. The [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) defines both wire formats. For 1 to 255 decoys, use `MasterKey::seal_v2` and pass a slice. The count is public. `open_any` accepts either format. Run `cargo run --locked -p senuelo --example configurable` from `main` to try two decoys.

## Try a field in memory

From this crate or the workspace root, run the [email example](examples/field.rs). It generates a temporary key, seals four addresses and checks the recovered value byte for byte.

```sh
cargo run --locked -p senuelo --example field
cargo test --locked -p senuelo
```

The tests compare both write methods with the [v1 fixtures](tests/v1.json). Run `cargo run --locked -p senuelo --example in_place` on `main` to see how a failed write clears a reusable record buffer.

## Store and recover a value

1. Keep the 32-byte master key outside the database. Derive the field context from the authorized tenant, row and field.
2. Call `MasterKey::seal`. Store the random 32-byte reference on the application row and the 32-byte token with the 1,188-byte record in a separate table. Commit both rows together.
3. Read the reference and record from one snapshot. With a custom store, use `MasterKey::resolve_with` to fetch the record by token. If the caller already has the record, use `MasterKey::open`.

See the [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) for buffer ownership, key rotation and SQL adapters. A search by plaintext needs a separate index.
