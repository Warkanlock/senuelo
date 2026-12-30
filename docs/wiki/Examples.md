# Examples by language

Support retries a pickup text by order ID. The notification worker needs the phone number for order 84. Choose a language to encrypt and recover that number. Each of the five pickup programs creates a fresh key and prints `+12025550142`. None sends a text.

[JavaScript](#javascript) · [Python](#python) · [Rust](#rust) · [Shell](#shell) · [C](#c) · [SQLite](#sqlite) · [PostgreSQL](#postgresql)

[Choose an interface](https://blog.ignaciobrasca.com/senuelo/#start) for installation commands and expected output. [Browse the packed v1 examples](https://blog.ignaciobrasca.com/senuelo/explorer.html#start) or run a program locally. Shell and JavaScript both run without a source checkout. The [database examples](#database-adapters) show how to store the reference and recover the field after commit.

**Which example matches the browser demo?** Save [`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) and [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) together. Run `node phone.mjs` with Node.js 22 or later. Like the demo, it uses [separate rows in v2](https://blog.ignaciobrasca.com/senuelo/guides.html#separate-rows). The programs on this page use packed v1 with [exactly three decoys](Choosing-decoys.md). To change the count, [run the v2 JavaScript example](https://blog.ignaciobrasca.com/senuelo/guides.html#configurable) or [build the CLI from main](Command-line.md#choose-the-count).

**Can someone copy the numbers from my code?** Yes. All four numbers here are fictional. Anyone who reads this example can tell which one it uses. In your app, supply values at runtime and keep the [master key](Key-management.md) outside the database. Keep the numbers, decoys and slot positions out of source and logs.

**What should I check?** Each run returns the same original number even though the encrypted bytes change. The service checks every entry before returning the number. [Why include decoys?](Choosing-decoys.md#what-a-decoy-does)

```mermaid
flowchart LR
    JS["JavaScript"] --> Module["Standalone module"]
    Python["Python"] --> ABI["C ABI"]
    C["C"] --> ABI
    ABI --> Rust["Rust core"]
    App["Rust app"] --> Rust
    CLI["Shell"] --> Command["CLI"]
    Command --> Rust
    Module --> V1["Wire format v1"]
    Rust --> V1
```

## JavaScript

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

To retrieve a record by reference, follow the [lookup example](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript).

## Native setup

For Python, Rust, C or either database adapter, install Git, [Rust with Cargo](https://rustup.rs/) and a C compiler. Run these examples from a checkout of `main`.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
```

Open the cloned `senuelo` directory in your terminal. Run the source examples there. The Python and C commands use `CARGO_TARGET_DIR` if set, otherwise `target`.

## Python

With Python 3.11 or later, [pickup.py](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/pickup.py) loads the shared library through `ctypes`. This command selects the Linux or macOS library.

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

Keep [`senuelo.py`](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/senuelo.py) alongside `pickup.py`. The binding accepts bytes. Decode the result only if the field contains text.

## Rust

Run [pickup_phone.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/pickup_phone.rs) in memory with the `senuelo` crate.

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

For persistent data, load the same key on each run. See [key management](Key-management.md) and [in-place writes](Getting-started.md#write-into-a-reusable-buffer-on-main).

## Shell

Use the [prebuilt CLI](Command-line.md#install-the-cli) on macOS (Apple silicon or Intel) or Linux (x86_64 or arm64). Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. In a new directory, run these commands.

```sh
gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The built-in demo checks the installation without writing files. To try the file commands, add the CLI to your path with `export PATH="$HOME/.local/bin:$PATH"` if needed. Save the script below as [`pickup.sh`](https://github.com/Warkanlock/senuelo/blob/main/cmd/senuelo/examples/pickup.sh) and run `sh pickup.sh`. It removes its temporary files on exit.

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

The command writes the reference, token and record together. This reveals their relationship. Use the [CLI](Command-line.md) for test fixtures and the [storage adapters](Storage.md) for database rows.

## C

Build the shared library and link [pickup.c](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/examples/pickup.c) with a C11 compiler on Linux or macOS.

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

The caller owns the buffers. Read only the returned number of bytes after a successful call. See the [C interface](Integration-checks.md#call-the-c-interface) for conformance checks.

## Database adapters

Run the [pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) from [the checkout](#native-setup) to try the full SQLite lookup. It verifies that the phone reference for order 84 fails with the field context for order 85.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The two examples below store a billing email by reference. Each command runs the complete program. The excerpts show how to read both rows in [one consistent snapshot](Storage.md#read-one-version-of-a-field).

## SQLite

Run [quickstart.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/quickstart.rs) in an in-memory database. The read below fetches the reference and resolves it in one transaction.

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

The example prints `billing@example.org` twice, once on input and once after commit. See [SQLite storage](Storage.md#sqlite) for the schema and write transaction.

## PostgreSQL

Set `SENUELO_POSTGRES_URL` for a [disposable local database](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql). [billing.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs) uses temporary tables and a read-only repeatable-read transaction.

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

The example prints `Verified the billing email after commit.` See [PostgreSQL storage](Storage.md#postgresql) for the schema and write transaction.
