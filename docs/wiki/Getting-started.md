# Protect a billing email in SQLite

Write a customer row that a reporting job can read without seeing the email address. Then use the billing service's key to recover the address. This walkthrough uses **packed v1**. To try the layout from the [browser demo](Home.md#follow-one-field), follow the [v2 SQLite example](Storage.md#separate-value-rows).

For terminal use, [install the standalone CLI](Command-line.md#install-the-cli) and run `senuelo demo` without Rust or a database. The [JavaScript example](Examples.md#javascript) runs without a source checkout.

The two examples below use [release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0). Run `field` to check the Rust core in memory. Run `quickstart` to write two rows in SQLite and recover the email after commit.

```mermaid
flowchart TB
    Input["Billing email + 3 decoys"] --> Seal["seal"]
    Seal -->|"field example"| Open["open in memory"]
    Seal -->|"quickstart"| SQL["Commit both rows"]
    SQL --> Resolve["resolve in SQLite"]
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

Both lines show the same address because the program prints the input and the recovered value. The customer row contains only the ID and a reference. The database and key live in memory for one run. Keep real addresses out of logs.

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

```text
Rejected empty context. Cleared all 1188 bytes.
Verified two writes using one record buffer.
```

The example passes an empty context to [`MasterKey::seal_in_place`](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md#in-place-encryption-on-main) and checks that all 1,188 bytes become zero. It reloads the email, retries with a valid context and verifies the result. It then reuses the buffer for a second address.

```mermaid
flowchart TB
    Load["Load up to 253 bytes"] --> Seal["seal_in_place"]
    Seal -->|"Success"| Ready["Record replaces plaintext"]
    Ready --> Save["Store or read the result before reuse"]
    Seal -->|"Error"| Clear["All 1,188 bytes cleared"]
    Clear -->|"Correct the error"| Load
```

Copy each value to the start of `record`. A successful call replaces the plaintext with the encrypted v1 record and returns the code word and token in `refs`.

```rust
record[..value.len()].copy_from_slice(value);
let refs = key.seal_in_place(context, &mut record, value.len(), decoys)?;
assert_eq!(key.lookup(context, &refs.code)?, refs.token);
assert_eq!(key.open(context, &refs.code, &record)?, value);
```

**Restore the input before retrying.** Use `seal` to obtain a `Sealed` value for a SQL adapter. The `v1.0.0` release and the C binding support only the regular sealing operation.

[How it works](How-it-works.md) · [Choosing decoys](Choosing-decoys.md) · [Troubleshooting](Troubleshooting.md)
