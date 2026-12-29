# Protect a billing email in SQLite

The [v1.0.0 release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) includes two checks for wire format v1. The first verifies a field in memory. The second commits a reference and encrypted record to SQLite, then reads them back.

```mermaid
flowchart LR
    Input["Billing email + 3 decoys"] --> Seal["seal"]
    Seal -->|"field example"| Open["open"]
    Seal -->|"quickstart"| SQL["Commit both rows"]
    SQL --> Resolve["resolve"]
    Open --> Match["Check recovered bytes"]
    Resolve --> Match
```

Install Git, [Rust via rustup](https://rustup.rs/) and a C compiler. The repository requires read access. The checkout selects Rust 1.93.1 and builds SQLite. The [standalone verifier](Integration-checks.md#check-a-record-without-the-library) runs independently of the repository.

## 1. Run the core example

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo --example field
```

The [field example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo/examples/field.rs) reports the record size after checking the recovered bytes.

```text
Verified one field in a 1188-byte record.
```

## 2. Write and read the customer row

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

```text
Input  billing@example.org
Read   billing@example.org
```

The [SQLite example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-sqlite/examples/quickstart.rs) stores the reference in `customers.email_ref` and the token and record in `senuelo_records`. After commit, it reads the reference for customer 42 and passes it to `resolve` with the original key and context. The database and temporary key expire on exit. Keep real addresses out of logs.

## 3. Install the tagged crates in a new application

From the checkout, run these POSIX shell commands to create a sibling project and replace its generated `main.rs` with the SQLite example.

```sh
cd .. &&
cargo new --bin billing-demo &&
cd billing-demo &&
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite &&
cp ../senuelo/crates/senuelo-sqlite/examples/quickstart.rs src/main.rs &&
cargo run --locked
```

Both lines should show `billing@example.org`. Change `input` in `src/main.rs` to `invoices@example.org` and run `cargo run --locked` again. Verify that both lines change.

For an existing application, run the following command in its directory and commit the updated `Cargo.lock`.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite
```

## Keep data across restarts

Before switching to a database file, [provision a persistent key](Key-management.md) and [define the transaction for both rows](Storage.md). Every call to `MasterKey::generate()` creates a different key.

## Write into a reusable buffer on `main`

The [in-place Rust example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/in_place.rs) requires `main`. Run these commands in the repository checkout.

```sh
git switch main
cargo run --locked -p senuelo --example in_place
```

Place 0 to 253 plaintext bytes at the start of a 1,188-byte buffer. Pass the buffer, input length, context and three decoys to [`MasterKey::seal_in_place`](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md#in-place-encryption-on-main). On success, the buffer holds a v1 record and the method returns the code word and token.

**Failure clears the entire buffer, including the input.** Restore the input before retrying. The tagged `v1.0.0` release and the C binding expose only the regular sealing operation.

[How it works](How-it-works.md) · [Choosing decoys](Choosing-decoys.md) · [Troubleshooting](Troubleshooting.md)
