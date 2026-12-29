# Protect a billing email in SQLite

You can [verify a sample record with Rust](Integration-checks.md#check-a-record-without-the-library) without access to the private repository.

The next two examples require access to the [v1.0.0 release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0). Both use wire format v1. The first encrypts and recovers an email in memory. The second commits a reference and an encrypted record to SQLite, then reads the email back.

```mermaid
flowchart LR
    Input["Billing email + 3 decoys"] --> Seal["seal"]
    Seal -->|"field example"| Open["open"]
    Seal -->|"quickstart"| SQL["Commit both rows"]
    SQL --> Resolve["resolve"]
    Open --> Match["Check recovered bytes"]
    Resolve --> Match
```

Install Git, [Rust via rustup](https://rustup.rs/) and a C compiler. The checkout selects Rust 1.93.1. Cargo builds SQLite from source.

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

The [SQLite example](https://github.com/Warkanlock/senuelo/blob/v1.0.0/crates/senuelo-sqlite/examples/quickstart.rs) writes the reference to `customers.email_ref`. It stores the token and record in `senuelo_records`. After the transaction commits, the example reads customer 42's reference and calls `resolve` with the original key and context.

The database and key live in memory for one run. Keep real addresses out of logs.

The tagged example has a single reader and no concurrent writes. If another connection can replace the field, use [one snapshot for both queries](Storage.md#read-one-version-of-a-field), as in the [SQLite example on `main`](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/quickstart.rs).

## 3. Install the tagged crates in a new application

Start in the repository checkout. These POSIX shell commands create a project alongside `senuelo` and replace its generated `main.rs` with the SQLite example.

```sh
cd .. &&
cargo new --bin billing-demo &&
cd billing-demo &&
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite &&
cp ../senuelo/crates/senuelo-sqlite/examples/quickstart.rs src/main.rs &&
cargo run --locked
```

Both lines should show `billing@example.org`. Change `input` in `src/main.rs` to `invoices@example.org` and run `cargo run --locked` again. Verify that both lines change.

To add the crates to an existing application, run this command in its directory and commit the updated `Cargo.lock`.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite
```

## Keep data across restarts

Before switching to a database file, [provision a persistent key](Key-management.md) and [define the transaction for both rows](Storage.md). Load that key on startup. Calling `MasterKey::generate()` again creates a new key that can't open the previous records.

## Write into a reusable buffer on `main`

Return to the `senuelo` checkout and switch to `main` for the [in-place Rust example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/in_place.rs).

```sh
git switch main
cargo run --locked -p senuelo --example in_place
```

Place 0 to 253 plaintext bytes at the start of a 1,188-byte buffer. Pass the buffer, input length, context and three decoys to [`MasterKey::seal_in_place`](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md#in-place-encryption-on-main). On success, the buffer holds a v1 record and the method returns the code word and token.

**If the call fails, it clears the entire buffer, including the input.** Restore the input before retrying. The `v1.0.0` release and the C binding support only the regular sealing operation.

[How it works](How-it-works.md) · [Choosing decoys](Choosing-decoys.md) · [Troubleshooting](Troubleshooting.md)
