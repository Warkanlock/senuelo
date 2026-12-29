<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Store secrets by reference.**

[Install the CLI](#install-the-cli) · [Try the demo](https://blog.ignaciobrasca.com/senuelo/) · [Examples by language](https://blog.ignaciobrasca.com/senuelo/#start) · [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

</div>

A deployment job needs an API token. Put a random 32-byte reference in the job row.
The app supplies one real token and three invented values called decoys.
Señuelo encrypts each value in a separate slot of one record.
The worker uses the reference, its key and the field context to find the record.
It checks all four slots and recovers the API token just before deployment.

> [!WARNING]
> Señuelo is still under development and is not ready for production use.

## Getting started

### Install the CLI

Run Señuelo directly on macOS (Apple silicon or Intel) or Linux (x86_64 or arm64).
The standalone command needs no source checkout, Rust toolchain, library setup or database.

Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login` using an account that can read
the private `Warkanlock/senuelo` repository. In a new directory, run these commands.

```sh
gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The installer verifies the binary’s SHA-256 checksum and installs it in `~/.local/bin` without `sudo`.
The demo creates a fresh key, encrypts a sample token with three decoys and prints `demo_8142`.
It runs entirely in memory.

If `senuelo` is missing from your shell’s search path, run `export PATH="$HOME/.local/bin:$PATH"`.
Try `senuelo --help` or [encrypt a field from standard input](#command-line).

### Examples by language

[Try it in your browser](https://blog.ignaciobrasca.com/senuelo/). Choose **Add secret** to see the reference.
Choose **Open secret** to recover the original value and trace the decoys.

[Switch languages online](https://blog.ignaciobrasca.com/senuelo/#start) or expand an example below.
Each program creates a temporary key, seals the synthetic token `demo_8142` with three decoys
and prints `demo_8142` after opening the record. JavaScript and Shell run without a checkout.
For Python, Rust and C, [clone the private repository](#install) and run the commands from its root on `main`.

<details open>
<summary>JavaScript · Node.js</summary>

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same folder. Run the example there with Node.js 22 or later. The module includes its dependencies.

```sh
node example.mjs
```

```js
import { generateKey, seal, open } from "./senuelo.mjs"

const key = generateKey()
const field = "demo/deploy/token"
const decoys = ["demo_9583", "demo_2751", "demo_6308"]
const { reference, record } = seal(key, field, "demo_8142", decoys)

console.log(open(key, field, reference, record))
```

</details>

<details>
<summary>Python · ctypes</summary>

With Python 3.11 or later, [demo_token.py](bindings/python/demo_token.py) loads the shared library through `ctypes`. This command selects the Linux or macOS library.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug"
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
python3 -B bindings/python/demo_token.py \
  "$lib/libsenuelo_ffi.$ext"
```

```python
import sys

from senuelo import Senuelo

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 demo_token.py PATH_TO_LIBRARY")

    client = Senuelo(sys.argv[1])
    key = client.generate_key()
    field = b"demo/deploy/token"
    decoys = [b"demo_9583", b"demo_2751", b"demo_6308"]
    sealed = client.seal(key, field, b"demo_8142", decoys)

    value = client.open(key, field, sealed.code, sealed.record)
    print(value.decode("utf-8"))
```

</details>

<details>
<summary>Rust · library</summary>

Run [token.rs](crates/senuelo/examples/token.rs) in memory with the `senuelo` crate.

```sh
cargo run --locked --quiet -p senuelo --example token
```

```rust
use senuelo::MasterKey;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = MasterKey::generate()?;
    let field = b"demo/deploy/token";
    let decoys: [&[u8]; 3] = [b"demo_9583", b"demo_2751", b"demo_6308"];
    let sealed = key.seal(field, b"demo_8142", decoys)?;

    let value = key.open(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
```

</details>

<details>
<summary>Shell · Unix CLI</summary>

[Install the CLI](#install-the-cli) and make sure `senuelo` is on your `PATH`.
Save the script below as [`token.sh`](cmd/senuelo/examples/token.sh) and run `sh token.sh`.
It writes the field to a temporary directory and removes it on exit.

```sh
#!/bin/sh
(
    set -eu
    work=$(mktemp -d /tmp/senuelo.XXXXXXXX)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    field=demo/deploy/token
    printf demo_9583 > one
    printf demo_2751 > two
    printf demo_6308 > three

    senuelo keygen key
    printf demo_8142 | senuelo seal key "$field" record one two three
    senuelo open key "$field" record
    printf '\n'
)
```

</details>

<details>
<summary>C · shared library</summary>

Build the shared library and link [token.c](crates/senuelo-ffi/examples/token.c) with a C11 compiler on Linux or macOS.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug"
cc -std=c11 -Icrates/senuelo-ffi/include \
  crates/senuelo-ffi/examples/token.c \
  -L"$lib" -Wl,-rpath,"$(cd "$lib" && pwd)" \
  -lsenuelo_ffi -o "$lib/token"
"$lib/token"
```

```c
#include "senuelo.h"
#include <stdio.h>

/* Use arrays and string literals here, never pointers. */
#define IN(a) ((senuelo_v1_input){(a), sizeof(a)})
#define OUT(a) ((senuelo_v1_output){(a), sizeof(a)})
#define TEXT(s) ((senuelo_v1_input){(const uint8_t *)(s), sizeof(s) - 1})

static void clear(volatile uint8_t *data, size_t len) {
    for (size_t i = 0; i < len; ++i) data[i] = 0;
}

int main(void) {
    const senuelo_v1_input field = TEXT("demo/deploy/token");
    const senuelo_v1_fields inputs = {
        .value = TEXT("demo_8142"),
        .decoys = {TEXT("demo_9583"), TEXT("demo_2751"), TEXT("demo_6308")}
    };
    uint8_t key[SENUELO_V1_KEY_LEN], code[SENUELO_V1_CODE_LEN];
    uint8_t token[SENUELO_V1_TOKEN_LEN], record[SENUELO_V1_RECORD_LEN];
    uint8_t value[SENUELO_V1_MAX_VALUE_LEN];
    size_t len;

    int ok = senuelo_v1_generate_key(OUT(key)) == SENUELO_V1_OK &&
        senuelo_v1_seal(IN(key), field, inputs, OUT(code), OUT(token),
                        OUT(record)) == SENUELO_V1_OK &&
        senuelo_v1_open(IN(key), field, IN(code), IN(record),
                        OUT(value), &len) == SENUELO_V1_OK;
    clear(key, sizeof(key));
    if (ok) ok = fwrite(value, 1, len, stdout) == len && putchar('\n') != EOF;
    clear(value, sizeof(value));
    return ok ? 0 : 1;
}
```

</details>

The [examples guide](docs/wiki/Examples.md) covers setup for each language.
To retrieve a stored record by reference, use [lookup](site/src/sdk/README.md#find-a-stored-record).
Keep persistent keys outside the database.

## Store and retrieve

```mermaid
flowchart TB
    Input["API token + 3 decoys"] --> Seal["seal"]
    Key["Key + field context"] --> Seal
    Seal -->|"32-byte reference"| Row
    Seal -->|"32-byte lookup token + 1,188-byte record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("jobs.token_ref")]
        Records[("senuelo_records")]
    end
    Row -->|"reference"| Read["lookup"]
    Key --> Read
    Read -->|"derived lookup token"| Fetch["Fetch one record"]
    Records --> Fetch
    Fetch -->|"full record"| Open["open"]
    Row -->|"reference"| Open
    Key --> Open
    Open -->|"API token"| App["Deployment worker"]
```

1. Authorize the operation. Supply the field and three [decoys](docs/decoys.md), each at most 253 bytes.
   Use a stable field context that identifies the tenant, logical row and field.
2. Store the reference on the application row. Insert the lookup token and record in `senuelo_records`.
   Commit together or roll back on any error. The three binary columns occupy 1,252 bytes before indexes.
3. Read the reference and fetch the encrypted record in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field).
   Use the same key and context for `lookup` and `open`. The application receives the field only after all four slots pass verification.

See the [table definitions and transaction examples](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide)
for SQLite and PostgreSQL.

<details>
<summary>SQLite · Rust adapter</summary>

Run [quickstart.rs](crates/senuelo-sqlite/examples/quickstart.rs) in an in-memory database. The read below fetches the reference and resolves it in one transaction.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

```rust
let read = db.transaction()?;
let code: [u8; CODE_LEN] =
    read.query_row("SELECT email_ref FROM customers WHERE id = 42", [], |row| {
        row.get(0)
    })?;
let email = resolve(&read, &key, context, &code)?;
read.commit()?;
```

</details>

<details>
<summary>PostgreSQL · Rust adapter</summary>

Set `SENUELO_POSTGRES_URL` for a [disposable local database](CONTRIBUTING.md#postgresql). [billing.rs](crates/senuelo-postgres/examples/billing.rs) uses temporary tables and a read-only repeatable-read transaction.

```sh
cargo run --locked -p senuelo-postgres --example billing
```

```rust
let mut read = db
    .build_transaction()
    .isolation_level(IsolationLevel::RepeatableRead)
    .read_only(true)
    .start()?;
let row = read.query_one(
    "SELECT email_ref FROM customers WHERE id = 42 AND epoch = 1",
    &[],
)?;
let bytes: &[u8] = row.try_get(0)?;
let code: &[u8; CODE_LEN] = bytes.try_into()?;
let recovered = resolve(&mut read, &key, context, code)?;
read.commit()?;
```

</details>

<details>
<summary>Watch an email move through the two tables</summary>

<img src="docs/assets/field-flow.gif" width="760" alt="A billing service reads a reference, finds the encrypted record by its lookup token and opens the email address.">

</details>

### Limits

Use Señuelo when you know the row and field. Searching by email requires a separate index.
The [threat model](docs/threat-model.md) covers a database snapshot without the key.
Live queries reveal repeated reads. An earlier value can pass verification after a snapshot restore.
The [specification](SPEC.md#8-security-argument-and-limits) makes no claim that decoys improve
confidentiality over one padded, authenticated ciphertext.

## Install

| I want to | Start here |
| --- | --- |
| Use JavaScript | [Download the module](https://blog.ignaciobrasca.com/senuelo/#start) and [read the API guide](site/src/sdk/) |
| Pipe a field through a Unix command | [Install the CLI](#install-the-cli) and [run the shell example](#command-line) |
| Embed the library in Rust | [Core crate](crates/senuelo/) and [Rust API](docs/rust-api.md) |
| Store a field in SQL | [SQLite](crates/senuelo-sqlite/) or [PostgreSQL](crates/senuelo-postgres/) |
| Use Python 3.11 or later | [Python binding](bindings/python/) and [token example](bindings/python/demo_token.py) |
| Link from C or another runtime | [C ABI](crates/senuelo-ffi/) and [token example](crates/senuelo-ffi/examples/token.c) |
| Implement the protocol independently | [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip), [conformance checklist](https://blog.ignaciobrasca.com/senuelo/spec/#94-conformance-checklist) and [v1 vectors](vectors/v1.json) |

For the Python, Rust, C and database examples, install [Rust with Cargo](https://rustup.rs/),
Git and a C compiler, then clone the private repository.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
```

Open the cloned `senuelo` directory in your terminal to run the [examples](#getting-started).

To use the tagged release, run `cargo add` in your Rust application.
Omit the adapter for in-memory use or replace `senuelo-sqlite` with `senuelo-postgres`.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --tag v1.0.0 senuelo senuelo-sqlite
```

[Release v1.0.0](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) includes Rust, SQL and C.
The [standalone CLI](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) has a separate prerelease.
The JavaScript client, Python binding, in-place API and [additional storage checks](CHANGELOG.md#unreleased)
are on `main`. Both builds report package version `1.0.0`. Pin the same Git revision for every
Señuelo dependency and commit `Cargo.lock`.

<details>
<summary>Check out the release or pin a development snapshot</summary>

To build the original release from source, start in a fresh directory.

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
```

To use in-place writes and storage checks, pin this [Rust snapshot](https://github.com/Warkanlock/senuelo/commit/7979a42b1b5df1f9278e49584a27858c06124f3a) in your application.

```sh
cargo add --git https://github.com/Warkanlock/senuelo.git \
    --rev 7979a42b1b5df1f9278e49584a27858c06124f3a senuelo senuelo-sqlite
```

</details>

## Command line

After [installing the CLI](#install-the-cli), try a seat assignment.
The [script](cmd/senuelo/examples/seat.sh) encrypts `B3` alongside three decoy seats in a temporary directory.

```sh
(
    set -eu
    work=$(mktemp -d "${TMPDIR:-/tmp}/seat.XXXXXXXX")
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    printf C4 > one
    printf A2 > two
    printf D5 > three
    senuelo keygen key
    printf B3 | senuelo seal key booking/42/seat field one two three
    senuelo open key booking/42/seat field
)
```

The last command prints `B3` without a trailing newline. See the [command reference](cmd/senuelo/)
for file permissions and input limits.

The command writes raw `code`, `token` and `record` files together so you can exchange them
with another implementation. **This directory reveals the mapping.** Use the storage adapters
to keep the reference separate from the record.

## Protect a field in Rust

Run `cargo run --locked -p senuelo --example field` from the checkout to try the [Rust example](crates/senuelo/examples/field.rs) without SQL.

<details>
<summary>View the source</summary>

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let field = key.seal(
        context,
        b"billing@example.org",
        [
            b"orders@example.org",
            b"support@example.org",
            b"sales@example.org",
        ],
    )?;
    let value = key.open(context, &field.code, &field.record)?;
    assert_eq!(value, b"billing@example.org");
    println!(
        "Verified one field in a {}-byte record.",
        field.record.len()
    );
    Ok(())
}
```

</details>

For persistent data, store the 32-byte key outside the database. Load it with `MasterKey::new`
and reconstruct the context from the authorized tenant, row and field on each read.

### In-place writes on `main`

Put up to 253 input bytes at the start of a 1,188-byte buffer.
[`MasterKey::seal_in_place`](docs/rust-api.md#in-place-encryption-on-main) writes the record
into the same buffer and returns the reference and token. A failed write clears the entire buffer.
Reload the input before retrying.

```sh
cargo run --locked -p senuelo --example in_place
```

## Applications

| Task | Run from the repository root |
| --- | --- |
| [Read a billing email by customer ID](crates/senuelo-sqlite/examples/quickstart.rs) | `cargo run --locked -p senuelo-sqlite --example quickstart` |
| [Queue an order ID and look up its pickup phone later](crates/senuelo-sqlite/examples/pickup.rs) | `cargo run --locked -p senuelo-sqlite --example pickup` |
| [Check a seat drawn from 64 labels](crates/senuelo/examples/seat.rs) | `cargo run --locked -p senuelo --example seat` |

For PostgreSQL, [start a disposable server](CONTRIBUTING.md#postgresql) and run the [billing example](crates/senuelo-postgres/examples/billing.rs).
The [interactive guide](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) shows the source and output for each example in the table.

## Time and storage per field

[Compare Rust workloads](https://blog.ignaciobrasca.com/senuelo/#benchmarks) for a 19-byte email.
The timings exclude SQL, key setup and decoy generation. See [database benchmarks](docs/benchmarks.md#database-reads)
for adapter costs.

[Architecture](docs/architecture.md) · [Key rotation](docs/wiki/Key-management.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)
