# Señuelo key recovery

This optional two-of-three drill uses three independent custodian stores. Back up a random 32-byte master key so any two of three custodians can restore it. This is the [alpha R1 profile](https://github.com/Warkanlock/senuelo/blob/main/protocol/recovery.md). It has no independent security review. The existing field formats stay unchanged.

## Run a recovery drill

From a checkout of `main`, use Rust, Cargo and a C compiler for the bundled SQLite databases. The drill needs no external database.

```sh
cargo run --locked -p senuelo-recovery --example stores
```

Expect `Custodians 2 and 3 restored the key and verified the original field.` Restoring a key still leaves the service responsible for retrieving and checking the encrypted field with its original context. See the [recovery decision](https://github.com/Warkanlock/senuelo/blob/main/docs/adr/0012-threshold-recovery.md).

North must resend an invoice after losing its billing key. The [example](examples/stores.rs) keeps the encrypted address and backs up the key in three in-memory SQLite databases. It drops the key, deletes one row from the first database and checks that the first custodian cannot release a share.

The drill applies [recovery from separately stored points](https://arxiv.org/abs/2409.07490) to the key backup. Two copies of custodian 2’s release fail. Custodians 2 and 3 supply distinct Shamir shares, so the service can restore the key and verify the original billing address. One process simulates all roles. The [design notes](https://github.com/Warkanlock/senuelo/blob/main/docs/prior-art.md#design-foundations) explain the two essays behind this example.

## Integrate with a key manager

1. At provisioning, call `backup` with the master key bytes, a stable scope such as `tenant/7/north/epoch/1`, the decoy count and three independent wrapping keys. The dealer handles all four keys. Use newly provisioned wrapping keys for each set. Retire the dealer's copies after delivery and verification.
2. Pin `backup.manifest.as_bytes()` in trusted storage with rollback protection. Protect this record separately from all three stores. Parsing a manifest only checks its format.
3. Give each custodian one complete package. Use `encode_package` for a file. For a database, persist the reference and encrypted rows together. Keep that custodian's wrapping key in a separate key manager.
4. After authorization, each custodian calls `release` on a file or `release_with` on a consistent database snapshot. Send the 65 secret bytes to the combiner over a confidential authenticated channel. Enforce holder identities and approval in the application.
5. The combiner calls `restore` with the trusted manifest, expected scope and two releases. Import the returned bytes into the correct key manager epoch. Verify an existing field. Remove temporary releases. The combiner can see the full master key.

Each store contains one encrypted Shamir share and 1 to 255 encrypted decoys. The decoys hide the share's position in a single database copy. They do not change the threshold. Each store requires `32 + 328 × (1 + decoys)` bytes before database overhead. At three decoys the three packages total 4,032 bytes. The public manifest adds 165 bytes.

An operator with two complete releases can retain them. Replacing a manifest does not revoke those copies. Rotate the field key and migrate existing records if a key or quorum is exposed. The implementation clears its owned secret buffers where practical. It cannot guarantee erasure of copies made by the caller, dependencies, filesystems or backups.
