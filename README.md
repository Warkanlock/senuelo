<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Store secrets by reference.**

[Install Señuelo](https://blog.ignaciobrasca.com/senuelo/#start) · [Try the demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Find a use case](https://blog.ignaciobrasca.com/senuelo/guides.html#when) · [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

</div>

Señuelo lets one service recover a sensitive value while the rest of your application works with a **reference**.
For example, support can retry a pickup text by order ID. The phone number stays out of the order, the support dashboard and the retry queue.

> [!WARNING]
> Señuelo is still under development and is not ready for production use.

## How it works

1. **Protect the number.** At checkout your app supplies the number and fictional alternatives called **decoys**. Señuelo chooses a random position for the original and encrypts each number together with its role. Every entry has the same size.
2. **Save a reference.** The order gets a random 32-byte reference, also called a code word. Store the encrypted record separately. Commit both writes together.
3. **Read by order ID.** After authorization, the worker uses the reference, its key and the order’s [field context](SPEC.md#23-field-context) to fetch and verify every entry. Only the original goes to the messaging service. A missing or altered entry fails the read, even if it held a decoy.

## Why decoys?

With one encrypted number, anyone who finds the record knows which entry the worker uses.
With decoys, [a database copy without the key](SPEC.md#81-observer) shows several entries with no visible label identifying the original.
The design assumes a reader can know the fictional numbers. A wrong key returns an error. The worker never sends a text to a decoy.

Use a reference to keep the value out of shared rows. Choose decoys if you also want to conceal the original’s position.
For confidentiality alone, one padded, authenticated ciphertext is simpler. There is [no established confidentiality gain](SPEC.md#84-limits) from adding decoys. Each one costs [space and another check](docs/benchmarks.md#decoy-counts).

**Try it in a minute.** In [Key lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup), select a decoy. Switch to **Database copy** and look for the same row ID. The encrypted row remains. Its label and the links to the service disappear.
This demo uses [separate rows in v2](#choose-how-to-store-a-field). The default layout stores one packed record per field.
[V1 requires three decoys](SPEC.md#1-scope). [V2 allows 1 to 255](#choose-a-decoy-count).

## Getting started

[Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) for setup commands, a copyable example and its output. Choose **CLI** for the terminal, **JavaScript**, **Python**, **Rust** or **C** for an application, or **SQLite** or **PostgreSQL** for a Rust database adapter.

The [standalone CLI](#install-the-cli) and [tagged Rust libraries](#install) support v1. Build from [`main`](#install) for configurable decoys. The optional [key recovery drill](#recover-a-lost-key) uses the Rust crate or the CLI built from source.

### Install the CLI

Run Señuelo directly on macOS (Apple silicon or Intel) or Linux (x86_64 or arm64).
The standalone command needs no source checkout, Rust toolchain, library setup or database.

Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. In a new directory, run these commands.

```sh
gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The installer verifies the binary’s SHA-256 checksum and installs it in `~/.local/bin` without `sudo`.
The built-in demo checks the installation in memory. [Run the pickup script](cmd/senuelo/examples/pickup.sh) to recover the phone number for order 84.

If `senuelo` is missing from your shell’s search path, run `export PATH="$HOME/.local/bin:$PATH"`.
Try `senuelo --help` or [encrypt a field from standard input](#command-line).

### Examples by language

[Compare storage layouts in v2](https://blog.ignaciobrasca.com/senuelo/explorer.html). Choose 1 to 255 decoys to see how many rows and bytes one field needs.
Select **Encrypt** to see the reference, then **Recover** to find the original value in the stack.

The [landing page example](https://blog.ignaciobrasca.com/senuelo/#start) runs [`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) with separate v2 rows. The [v1 examples by language](https://blog.ignaciobrasca.com/senuelo/explorer.html#start) and the examples below use one packed record.
Each program generates a temporary key, protects the pickup number for order 84
and prints `+12025550142` after opening the record. No texts are sent.
JavaScript and Shell run without a checkout.
For Python, Rust and C, [clone the repository](#install) and run the commands from its root on `main`.

<details open>
<summary>JavaScript · Node.js</summary>

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same folder. Run the example there with Node.js 22 or later. The module includes its dependencies.

```sh
node example.mjs
```

```js
import { generateKey, seal, open } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const decoys = ["+12025550173", "+12025550126", "+12025550191"]
const { reference, record } = seal(key, field, "+12025550142", decoys)

console.log(open(key, field, reference, record))
```

</details>

<details>
<summary>Python · ctypes</summary>

With Python 3.11 or later, [pickup.py](bindings/python/pickup.py) loads the shared library through `ctypes`. This command selects the Linux or macOS library.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug"
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
python3 -B bindings/python/pickup.py \
  "$lib/libsenuelo_ffi.$ext"
```

```python
import sys

from senuelo import Senuelo

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 pickup.py PATH_TO_LIBRARY")

    client = Senuelo(sys.argv[1])
    key = client.generate_key()
    field = b"tenant/7/order/84/pickup-phone"
    decoys = [b"+12025550173", b"+12025550126", b"+12025550191"]
    sealed = client.seal(key, field, b"+12025550142", decoys)

    value = client.open(key, field, sealed.code, sealed.record)
    print(value.decode("utf-8"))
```

</details>

<details>
<summary>Rust · library</summary>

Run [pickup_phone.rs](crates/senuelo/examples/pickup_phone.rs) in memory with the `senuelo` crate.

```sh
cargo run --locked --quiet -p senuelo --example pickup_phone
```

```rust
use senuelo::MasterKey;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = MasterKey::generate()?;
    let field = b"tenant/7/order/84/pickup-phone";
    let decoys: [&[u8]; 3] = [b"+12025550173", b"+12025550126", b"+12025550191"];
    let sealed = key.seal(field, b"+12025550142", decoys)?;

    let value = key.open(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
```

</details>

<details>
<summary>Shell · Unix CLI</summary>

[Install the CLI](#install-the-cli) and make sure `senuelo` is on your `PATH`.
Save the script below as [`pickup.sh`](cmd/senuelo/examples/pickup.sh) and run `sh pickup.sh`.
It writes the field to a temporary directory and removes it on exit.

```sh
#!/bin/sh
(
    set -eu
    work=$(mktemp -d /tmp/senuelo.XXXXXXXX)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    field=tenant/7/order/84/pickup-phone
    printf '%s' +12025550173 > one
    printf '%s' +12025550126 > two
    printf '%s' +12025550191 > three

    senuelo keygen key
    printf '%s' +12025550142 | senuelo seal key "$field" record one two three
    senuelo open key "$field" record
    printf '\n'
)
```

</details>

<details>
<summary>C · shared library</summary>

Build the shared library and link [pickup.c](crates/senuelo-ffi/examples/pickup.c) with a C11 compiler on Linux or macOS.

```sh
cargo build --locked -p senuelo-ffi
lib="${CARGO_TARGET_DIR:-target}/debug"
cc -std=c11 -Icrates/senuelo-ffi/include \
  crates/senuelo-ffi/examples/pickup.c \
  -L"$lib" -Wl,-rpath,"$(cd "$lib" && pwd)" \
  -lsenuelo_ffi -o "$lib/pickup"
"$lib/pickup"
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
    const senuelo_v1_input field = TEXT("tenant/7/order/84/pickup-phone");
    const senuelo_v1_fields inputs = {
        .value = TEXT("+12025550142"),
        .decoys = {TEXT("+12025550173"), TEXT("+12025550126"), TEXT("+12025550191")}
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
To retrieve a stored record by reference, use [lookup](site/src/sdk/README.md#find-the-pickup-number-by-order-id).
Keep persistent keys outside the database.

## Choose a decoy count

The source examples above use v1. Each v1 record has three decoys. For v2, pass **1 to 255 decoys** to `sealV2`. Each write picks a random position for the real value. Anyone with the record can see the count. Choose the same count for fields that should look alike.

Save [senuelo.mjs](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [configurable.mjs](site/configurable.mjs) together. Run `node configurable.mjs` with Node.js 22 or later.

```js
import { generateKey, sealV2, openAny } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const decoys = ["+12025550173", "+12025550126"]
const { reference, record } = sealV2(key, field, "+12025550142", decoys)

console.log(openAny(key, field, reference, record))
```

Two decoys give this number three possible positions. The packed record takes 893 bytes and each extra decoy adds 296 bytes. A larger group costs more to read and write. There is no established confidentiality gain. [Compare measured counts](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs).

| Interface on `main` | Write v2 | Read either format |
| --- | --- | --- |
| [CLI](cmd/senuelo/) | `seal-v2` with one file per decoy | `open` |
| [JavaScript](site/src/sdk/) | `sealV2` | `openAny` |
| [Rust](crates/senuelo/examples/configurable.rs) and [Python](bindings/python/) | `seal_v2` | `open_any` |
| [C](crates/senuelo-ffi/) | `senuelo_v2_seal` | `senuelo_open_any` |

The prebuilt CLI and tagged libraries support v1. Build from [source](#install) for v2. For SQL, keep the wire version with each reference so the worker can choose the lookup before fetching the record. [Migrate a v1 row in SQLite](crates/senuelo-sqlite/examples/migrate_v2.rs) in one transaction.

## Choose how to store a field

With three decoys, two orders still mean two orders. Each order carries a reference. You can store the encrypted values in either of two ways.

| v2 layout | What a database copy shows | Bytes per field |
| --- | --- | ---: |
| Packed, the default | One token and one record containing four slots | 1,253 |
| [Separate value rows](SPEC.md#108-separate-value-rows) | Four independent row IDs and four slots, mixed with other fields in a shared table | 1,344 |

Both totals include the reference and exclude database overhead. Neither layout stores a readable role. The shared table has no group column. A query log, physical layout or a small dataset can still reveal the group. This optional alpha profile makes no claim of stronger encryption.

[Trace a lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup) to see four of eight rows checked for one customer.
The service keeps its key outside the database. It calculates all four row IDs from the key, the reference, the field context and the decoy count.
Only after every row passes verification does it return the original value. The demo remembers the original position to illustrate the read. The database stores no such pointer.

[Compare the layouts](https://blog.ignaciobrasca.com/senuelo/explorer.html#value-rows). Choose **Read field** to highlight the rows the worker fetched, then **Try a missing row**. The worker needs every row, including the decoys.

Packed v2 stores the public count in each record. For separate rows, set one public count per [field policy](GLOSSARY.md) so the worker knows how many rows to fetch. [Compare SQLite measurements](docs/benchmarks.md#separate-value-rows-in-sqlite) before choosing.

Run the [SQLite example](crates/senuelo-sqlite/examples/separate_rows.rs) from source.

```sh
cargo run --locked -p senuelo-sqlite --example separate_rows
```

See the [JavaScript example](site/src/sdk/README.md#store-each-v2-slot-in-a-separate-row), [PostgreSQL adapter](crates/senuelo-postgres/) and [transaction guide](docs/wiki/Storage.md#separate-value-rows). Existing v1 and packed v2 reads keep their original layouts.

## Store and retrieve

The following example uses v1.

```mermaid
flowchart TB
    Input["Pickup phone + 3 decoys"] --> Seal["seal"]
    Key["Key + field context"] --> Seal
    Seal -->|"32-byte reference"| Row
    Seal -->|"32-byte lookup token + 1,188-byte record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("orders.pickup_phone_ref")]
        Records[("senuelo_records")]
    end
    Row -->|"reference"| Read["lookup"]
    Key --> Read
    Read -->|"derived lookup token"| Fetch["Fetch one record"]
    Records --> Fetch
    Fetch -->|"full record"| Open["open"]
    Row -->|"reference"| Open
    Key --> Open
    Open -->|"Phone number"| App["Notification worker"]
```

1. Authorize the operation. Supply the field and three [decoys](docs/decoys.md), each at most 253 bytes.
   Use a stable field context that identifies the tenant, logical row and field.
2. Store the reference on the application row. Insert the lookup token and record in `senuelo_records`.
   Commit together or roll back on any error. The three binary columns occupy 1,252 bytes before indexes.
3. Read the reference and fetch the encrypted record in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field).
   Use the same key and context for `lookup` and `open`. The application receives the field only after all four slots pass verification.

The [SQLite pickup worker](crates/senuelo-sqlite/examples/pickup.rs) retrieves the number for order 84.
It checks that the same reference fails with the [field context](SPEC.md#23-field-context) for order 85.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The [SQLite and PostgreSQL examples](https://blog.ignaciobrasca.com/senuelo/spec/#implementation-guide)
below apply the same transaction rules to a billing email.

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

**Can someone copy the decoys from my code?** Yes. Anyone can read the fictional numbers in these examples.
The [snapshot model](SPEC.md#81-observer) allows known examples. A reader still needs the key to open the record.
See how the [worker example](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) generates decoys at runtime. Keep [values, slot positions and keys](SPEC.md#1-scope) out of source and logs.

**Could I use more decoys?** The idea allows other group sizes. V1 fixes four slots so every implementation
reads the same record size. Three decoys are a [format choice](docs/adr/0003-v1-record-profile.md).
[V2](SPEC.md#10-wire-format-v2) supports 1 through 255 decoys per write. Changing an existing count requires opening and sealing the field again.

**Could I just hash the number?** A worker needs the original number to send a text.
A [hash](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) can check a proposed number. It cannot supply the destination.

**When would I use one encrypted field?** If you only need to recover a value, a single padded,
authenticated ciphertext is simpler. Neither format claims [stronger confidentiality](SPEC.md#84-limits).
Use Señuelo when you want a separate reference and an encrypted role for each slot.

**What if someone gets my key?** Assume they can read every record protected by it, including backups.
Keep the [master key](SPEC.md#73-key-management) outside the database.

Search by value requires a separate index. [Live queries](SPEC.md#82-leakage) reveal repeated reads.
An earlier value can pass verification after a snapshot restore.
[More questions about decoys](https://blog.ignaciobrasca.com/senuelo/guides.html#faq) · [Threat model](docs/threat-model.md)

## Install

| I want to | Start here |
| --- | --- |
| Use JavaScript | [Download the module](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [read the API guide](site/src/sdk/) |
| Pipe a field through a Unix command | [Install the CLI](#install-the-cli) and [run the shell example](#command-line) |
| Embed the library in Rust | [Core crate](crates/senuelo/) and [Rust API](docs/rust-api.md) |
| Store a field in SQL | [SQLite](crates/senuelo-sqlite/) or [PostgreSQL](crates/senuelo-postgres/) |
| Use Python 3.11 or later | [Python binding](bindings/python/) and [pickup example](bindings/python/pickup.py) |
| Link from C or another runtime | [C ABI](crates/senuelo-ffi/) and [pickup example](crates/senuelo-ffi/examples/pickup.c) |
| Keep branch data separate | [Try two keys](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) and [run the SQLite example](https://blog.ignaciobrasca.com/senuelo/guides.html#independent-stores) |
| Back up a master key | [Run the two-of-three drill](#recover-a-lost-key) or [check the R1 fixture](https://blog.ignaciobrasca.com/senuelo/spec/recovery.json) |
| Implement the protocol independently | [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-v1.zip), [conformance checklist](https://blog.ignaciobrasca.com/senuelo/spec/#94-conformance-checklist) and [v1](vectors/v1.json) and [v2](vectors/v2.json) vectors |

For the Python, Rust, C and database examples, install [Rust with Cargo](https://rustup.rs/),
Git and a C compiler, then clone the repository.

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
Wire format v2, the JavaScript client, Python binding, in-place API and [additional storage checks](CHANGELOG.md#unreleased)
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

## Recover a lost key

Before a branch loses its master key, split a backup among three independent custodians. Any two can restore it. Each custodian holds one encrypted share among decoys. The decoys hide the share's position in a database copy. Only genuine shares count toward recovery.

Run the [SQLite example](crates/senuelo-recovery/examples/stores.rs) from a [checkout of `main`](#install). It removes one row from the first store. The two remaining custodians restore the key and read the original billing address.

```sh
cargo run --locked -p senuelo-recovery --example stores
```

The example prints `Custodians 2 and 3 restored the key and verified the original field.` One process simulates all three custodians.

The [source CLI](cmd/senuelo/#recover-a-key-with-two-custodians) also supports `backup`, `release` and `restore`. The [alpha recovery profile](protocol/recovery.md) requires a trusted manifest and separate wrapping keys. Ordinary reads still use one master key.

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

[Search use cases](https://blog.ignaciobrasca.com/senuelo/guides.html#when) by task or field. A warehouse can export a packing list with shipment IDs and items. The label service recovers the delivery address only when it prints a label. A retry carries just the shipment ID.

Share IDs or references with systems that only need to track work. Keep each [master key](docs/wiki/Key-management.md) in an external key manager and grant access only to authorized writers and readers. With [SQLite or PostgreSQL](docs/wiki/Storage.md), commit the reference and all encrypted entries in one database transaction.

[Try the two-branch report](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys). Finance sees a $200 total. The North key opens only the North billing email. Switch to the South key and the total stays the same.

For separate data sources, your app can assign [a different key to each store](crates/senuelo-sqlite/examples/independent_stores.rs). Each store holds complete records. Use [two-of-three recovery](#recover-a-lost-key) to back up each branch key independently.

Try a [worked example](docs/wiki/Use-cases.md) from a checkout of `main`.

| Task | Run from the repository root |
| --- | --- |
| [Read a billing email by customer ID](crates/senuelo-sqlite/examples/quickstart.rs) | `cargo run --locked -p senuelo-sqlite --example quickstart` |
| [Queue an order ID and look up its pickup phone later](crates/senuelo-sqlite/examples/pickup.rs) | `cargo run --locked -p senuelo-sqlite --example pickup` |
| [Check a seat drawn from 64 labels](crates/senuelo/examples/seat.rs) | `cargo run --locked -p senuelo --example seat` |

For PostgreSQL, [start a disposable server](CONTRIBUTING.md#postgresql) and run the [billing example](crates/senuelo-postgres/examples/billing.rs).
The [interactive guide](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) shows the source and output for each example in the table.

## Time and storage per field

[Compare decoy counts](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) for a 19-byte email. At three decoys, packed v2 adds one byte over v1. Moving from three to seven packed v2 decoys increases total bytes from 1,253 to 2,437 and measured median open time from 5.20 to 11.81 µs on the [benchmark machine](docs/benchmarks.md#decoy-counts).

[Compare Rust workloads](https://blog.ignaciobrasca.com/senuelo/guides.html#workloads) for the original v1 format.
The timings exclude SQL, key setup and decoy generation. See [database benchmarks](docs/benchmarks.md#database-reads)
for adapter costs.

## Reference

The [original proposal, §2](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1791) calls the stand-in for a value a *palabra código*.
Señuelo keeps that idea as the **reference** and generates it with [fresh randomness](SPEC.md#24-randomness).
In this protocol, a **decoy** is a synthetic value encrypted alongside the original. [Citation details](CITATION.cff).

[Architecture](docs/architecture.md) · [Key rotation](docs/wiki/Key-management.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)
