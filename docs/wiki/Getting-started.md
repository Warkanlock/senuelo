# Protect a billing email in SQLite

Store a synthetic email for customer 42, then read it back using the reference on the customer row. The example runs entirely in memory. It discards the database and the temporary key when it exits.

You need read access to the private repository, Git, [Rust via rustup](https://rustup.rs/), and a C compiler. The adapter builds SQLite for you.

## 1. Run the core example

Clone the `v0.2.0` release and run the [field example](https://github.com/Warkanlock/senuelo/blob/v0.2.0/crates/senuelo/examples/field.rs). The checkout selects Rust 1.93.1.

```sh
git clone --branch v0.2.0 https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo run --locked -p senuelo --example field
```

The example calls `seal` and `open` without a database. After it checks the recovered value, it prints the size of the encrypted record.

```text
Verified one field in a 1188-byte record.
```

## 2. Write and read the customer row

Run the [SQLite example](https://github.com/Warkanlock/senuelo/blob/v0.2.0/crates/senuelo-sqlite/examples/quickstart.rs) in the same checkout.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

The two addresses should match.

```text
Input  billing@example.org
Read   billing@example.org
```

Open `crates/senuelo-sqlite/examples/quickstart.rs` and follow the three operations that produce the second line.

| Operation | What happens to the email |
| --- | --- |
| `key.seal` | Encrypts the email and three decoys. Returns a code word, a lookup token, and a record. |
| `tx.commit` | Saves the code word in `customers.email_ref` and the token and record in `senuelo_records` together. |
| `resolve` | Uses the key, the original context, and the code word to fetch and verify the record. Returns the email. |

The example prints synthetic data so you can check the result. Keep real addresses out of logs.

## 3. Install the tagged crates in a new application

Start in the `senuelo` checkout. These POSIX shell commands create a new `billing-demo` directory beside the checkout. They replace the generated `main.rs` with the SQLite example.

```sh
cd .. &&
cargo new --bin billing-demo &&
cd billing-demo &&
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v0.2.0 senuelo senuelo-sqlite &&
cp ../senuelo/crates/senuelo-sqlite/examples/quickstart.rs src/main.rs &&
cargo run --locked
```

You should see the same two lines. In `src/main.rs`, change the `input` address to `invoices@example.org`. Run `cargo run --locked` again.

```text
Input  invoices@example.org
Read   invoices@example.org
```

For an existing application, add the crates in its own directory. Commit the application's `Cargo.lock` to pin the revision.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v0.2.0 senuelo senuelo-sqlite
```

## Keep data across restarts

Before switching to a file, [provision a persistent key](Key-management.md) and [plan how to store both rows](Storage.md). Each call to `MasterKey::generate()` creates a different key.

[How it works](How-it-works.md) · [Choosing decoys](Choosing-decoys.md) · [Troubleshooting](Troubleshooting.md)
