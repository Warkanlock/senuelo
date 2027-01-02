# Protect a billing email in SQLite

This tutorial stores a billing email for a sample customer with ID 42. For a background job, see the [pickup notification example](Home.md#run-the-phone-example). It uses Rust and an in-memory SQLite database. For a persistent service, [plan for restarts](#keep-data-across-restarts).

A finance report can group invoices by customer ID. The billing service also needs an email address. Store a random reference in `customers.email_ref` and encrypt the address with three decoys. Two customers will share eight encrypted rows.

Use [Node.js for the two-branch report](Use-cases.md#report-across-two-databases) or follow the Rust steps below. For terminal commands, see [the CLI guide](Command-line.md).

```mermaid
flowchart TB
    Input["One billing email"] --> Write["Policy::seal_auto generates three email decoys"]
    Write --> Ref["customers.email_ref"]
    Write --> Rows["Four rows in field_values"]
    Ref --> Read["rows::resolve in one snapshot"]
    Rows --> Read
    Read --> Match["Verify all rows and return one address"]
```

## Run the SQLite example

Install Git, [Rust via rustup](https://rustup.rs/) and a C compiler. The checkout selects Rust 1.93.1. Cargo builds SQLite from source.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example separate_rows
```

```text
Verified one billing email from 8 value rows shared by two customers.
```

The [example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/separate_rows.rs) checks the email for customer 42 after committing both customers. Each customer has a separate reference. No decoy becomes a customer. [Follow the read](How-it-works.md) to see how the service finds the right four rows.

## Check the database boundary

```sh
cargo run --locked -p senuelo-sqlite --example independent_stores
```

```text
Verified two independent stores and rejected both cross-store key swaps.
```

The [second example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/independent_stores.rs) uses customer 42 in two branches. It includes the branch name in each field context and gives each database an independent key. It checks that the other branch's key fails in both directions. A deployed worker gets only its own branch's key.

## Install the Rust crates

Start at the root of the checkout. These POSIX shell commands pin the dependency commits to the same revision as the example.

```sh
revision=$(git rev-parse HEAD) &&
cd .. &&
cargo new --bin billing-demo &&
cd billing-demo &&
cargo add --git https://github.com/Warkanlock/senuelo.git --rev "$revision" senuelo senuelo-sqlite &&
cp ../senuelo/crates/senuelo-sqlite/examples/separate_rows.rs src/main.rs &&
cargo run --locked
```

Expect the same eight-row check to pass. For an existing project, use the same `cargo add` command with the revision you tested. Commit the updated `Cargo.lock`.

## Keep data across restarts

The examples use temporary keys and in-memory databases. Before storing real records, [provision a persistent key](Key-management.md) and [define the transaction for the field](Storage.md). Load the same key and field policy on restart. Generating a new key will leave the saved values unreadable.

## Write into a reusable buffer on `main`

From the `senuelo` checkout, run the [in-place Rust example](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/in_place.rs).

```sh
cargo run --locked -p senuelo --example in_place
```

```text
Rejected empty context. Cleared all 1189 bytes.
Verified two writes using one record buffer.
```

The example passes an empty context to [`MasterKey::seal_in_place_v2`](https://github.com/Warkanlock/senuelo/blob/main/docs/rust-api.md#in-place-encryption-on-main) and checks that all 1,189 bytes become zero. It reloads the email, retries with a valid context and verifies the result. It then reuses the buffer for a second address.

```mermaid
flowchart TB
    Load["Load up to 253 bytes"] --> Seal["seal_in_place_v2"]
    Seal -->|"Success"| Ready["Record replaces plaintext"]
    Ready --> Save["Store or read the result before reuse"]
    Seal -->|"Error"| Clear["All 1,189 bytes cleared"]
    Clear -->|"Correct the error"| Load
```

Copy each value to the start of `record`. A successful call replaces the plaintext with the encrypted record and returns the code word and token in `refs`.

```rust
record[..value.len()].copy_from_slice(value);
let refs = key.seal_in_place_v2(context, &mut record, value.len(), &decoys)?;
assert_eq!(key.lookup_v2(context, &refs.code)?, refs.token);
assert_eq!(key.open_v2(context, &refs.code, &record)?, value);
```

**Restore the input before retrying.** Use `seal_v2` to obtain a `v2::Sealed` value for a SQL adapter. The C binding uses separate output buffers.

[How it works](How-it-works.md) · [Choosing decoys](Choosing-decoys.md) · [Troubleshooting](Troubleshooting.md)
