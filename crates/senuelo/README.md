# Señuelo for Rust

Use `senuelo` to protect a field that the caller can already locate by row ID. For wire format v1, supply the value, exactly three decoys and the field context. The [alpha specification](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md) defines both wire formats. For 1 to 255 decoys, use `MasterKey::seal_v2` and pass a slice. The count is public. `open_any` accepts either format. Run `cargo run --locked -p senuelo --example configurable` from `main` to try two decoys.

## Try a field in memory

From this crate or the workspace root, run the [email example](examples/field.rs). It generates a temporary key, seals four addresses and checks the recovered value byte for byte.

```sh
cargo run --locked -p senuelo --example field
cargo test --locked -p senuelo
```

The tests compare writes with the [v1](tests/v1.json) and [v2](tests/v2.json) fixtures. They also verify the [v2 row IDs](tests/rows-v2.json). Run `cargo run --locked -p senuelo --example in_place` on `main` to see how a failed write clears a reusable record buffer.

## Store and recover a value

The following steps use v1. The random reference is the code word. The three decoys are synthetic values you supply for encryption alongside the original.

1. Keep the 32-byte master key outside the database. Derive the field context from the authorized tenant, row and field.
2. Call `MasterKey::seal`. Store the random 32-byte reference on the application row and the 32-byte token with the 1,188-byte record in a separate table. Commit both rows together.
3. Read the reference and record from one snapshot. With a custom store, use `MasterKey::resolve_with` to fetch the record by token. If the caller already has the record, use `MasterKey::open`.

For packed v2 records use `seal_v2`, `resolve_with_v2` and `open_v2`. To [store each v2 slot separately](https://github.com/Warkanlock/senuelo/blob/main/SPEC.md#108-separate-value-rows), use `senuelo::v2::rows::Policy` with a fixed public decoy count for the field.

See the [Rust API](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md) for buffer ownership, key rotation and SQL adapters. A search by plaintext needs a separate index.
