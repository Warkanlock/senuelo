# Examples by language

[Run the sample email](https://blog.ignaciobrasca.com/senuelo/#start) to compare the same field across all seven interfaces. The examples below also show how a shop can send a pickup notification without placing a phone number in its job queue.

[JavaScript](#javascript) · [Python](#python) · [Rust](#rust) · [Shell](#shell) · [C](#c) · [SQLite](#sqlite) · [PostgreSQL](#postgresql)

## Run the same case in another language

In the [field explorer](https://blog.ignaciobrasca.com/senuelo/lab.html#when), choose **Pickup alerts** and select **Test message**. The example shop uses order number 84 to look up the customer’s phone just before sending the pickup text. Try a different order number or omit a row. Both reads return no phone number. To run the same job locally, save [workflow.mjs](https://blog.ignaciobrasca.com/senuelo/workflow.mjs) and [senuelo.mjs](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) together and run `node workflow.mjs order` on Node.js 22 or later.

1. In the [field editor](https://blog.ignaciobrasca.com/senuelo/lab.html#demo), choose **Pickup alerts**, then select **Install Señuelo**.
2. In **JavaScript**, save the module and `sample_order_rows.mjs` together. Run `node sample_order_rows.mjs`. The service recovers `+12025550142` from separate rows.
3. Choose **SQLite** and follow the setup commands. Save `sample_order_sqlite.rs` in `crates/senuelo-sqlite/examples/`. Run the displayed command from the repository root. The read returns the same pickup phone from a packed record.
4. Open **Integration guides** in that tab. SQLite stays selected. [Change the count](https://blog.ignaciobrasca.com/senuelo/guides.html#sample) and return to the [language examples](https://blog.ignaciobrasca.com/senuelo/guides.html#packed-examples). Download the updated file before running it again.

With tab storage available, both pages remember your last interface in this tab, including after a refresh or a trip back to the demo. A direct link to a [Python example](https://blog.ignaciobrasca.com/senuelo/guides.html#start-python) selects Python. **Reset sample** clears the saved example and keeps the interface. The guides also offer **In place**. On the homepage and in the field explorer that choice appears as **Rust**.

The homepage keeps the sample in memory. In the field explorer and guides, choosing an interface can save the current example and its temporary key in tab storage. The code uses the selected case’s preset value and decoys. Each run generates a new key and reference. Personal edits, browser keys and stored records stay out of copied code and downloads. The examples below use fixed inputs so they also work offline.

## Choose the writer for new fields

| Task | Entry point |
| --- | --- |
| Store each value in its own row | [JavaScript](#store-each-value-in-its-own-row) `encryptAuto` and `recover` or [Rust](Getting-started.md#run-the-sqlite-example) `Policy::seal_auto` and `rows::resolve` |
| Pack the values into one record | [JavaScript](https://blog.ignaciobrasca.com/senuelo/guides.html#configurable) `sealV2`, [Python](Integration-checks.md#use-the-python-binding) `seal_v2`, [C](Integration-checks.md#call-the-c-interface) `senuelo_v2_seal` or [Rust](Storage.md#packed-records) `MasterKey::seal_v2` |
| Encrypt files from the shell | [Install the CLI](Command-line.md#install-the-cli) and run `senuelo seal-v2` |
| Report across databases | [Run the invoice report](Use-cases.md#report-across-two-databases) with two independent keys |

Each pickup script prints `+12025550142`. These examples use three decoys. Choose [1 to 255 decoys](Choosing-decoys.md#choose-a-count) for your field. With three, a packed record takes 1,189 bytes. The [database examples](#database-adapters) use the same layout for billing emails.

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
    Module --> Format["Encrypted field"]
    Rust --> Format
```

## JavaScript

### Pack the values into one record

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same folder. Run the example there with Node.js 22 or later. The module includes its dependencies. [example.mjs](https://github.com/Warkanlock/senuelo/blob/main/site/example.mjs) prints `+12025550142` from one packed v2 record.

```sh
node example.mjs
```

```js
import { generateKey, sealV2, openV2 } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const decoys = ["+12025550173", "+12025550126", "+12025550191"]
const { reference, record } = sealV2(key, field, "+12025550142", decoys)

console.log(openV2(key, field, reference, record))
```

To retrieve a stored record by reference, follow the [lookup example](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript).

### Store each value in its own row

The [standalone phone example](https://github.com/Warkanlock/senuelo/blob/main/site/phone.mjs) prints `+12025550142` from four separate rows. Save [`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) and [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) together. Run `node phone.mjs` with Node.js 22 or later.

```js
import { generateKey, encryptAuto, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const phone = "+12025550142"

const { reference, rows } = encryptAuto(key, field, phone, { profile: "phone" })
const value = recover(key, field, reference, 3, rows)
console.log(value)
```

The phone profile generates three fictional numbers for each write. The example stores four encrypted rows in memory. `tenant/7/order/84/pickup-phone` binds the field to the pickup phone on order 84. For stored data, load a persistent key, derive the context from trusted IDs and keep the configured decoy count in your field policy. [Fetch the rows by reference](https://blog.ignaciobrasca.com/senuelo/guides.html#separate-rows) in one read transaction.

## Native setup

For Python, Rust, C or either database adapter, install Git, [Rust with Cargo](https://rustup.rs/) and a C compiler. Run these examples from a checkout of `main`.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
```

Open the cloned `senuelo` directory in your terminal. Run the source examples there. All examples use synthetic values and temporary keys. The Python and C commands use `CARGO_TARGET_DIR` if set, otherwise `target`.

## Python

With Python 3.11 or later, [pickup.py](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/pickup.py) loads the shared library through `ctypes`. Run the commands from [native setup](#native-setup) on Linux or macOS. Expect `+12025550142`.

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
    sealed = client.seal_v2(key, field, b"+12025550142", decoys)

    value = client.open_v2(key, field, sealed.code, sealed.record)
    print(value.decode("utf-8"))
```

Keep [`senuelo.py`](https://github.com/Warkanlock/senuelo/blob/main/bindings/python/senuelo.py) alongside `pickup.py`. The binding accepts bytes. Decode the result only if the field contains text.

## Rust

Run [pickup_phone.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/pickup_phone.rs) in memory with the `senuelo` crate from [native setup](#native-setup). Expect `+12025550142`.

```sh
cargo run --locked --quiet -p senuelo --example pickup_phone
```

```rust
use senuelo::MasterKey;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = MasterKey::generate()?;
    let field = b"tenant/7/order/84/pickup-phone";
    let decoys: [&[u8]; 3] = [b"+12025550173", b"+12025550126", b"+12025550191"];
    let sealed = key.seal_v2(field, b"+12025550142", &decoys)?;

    let value = key.open_v2(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
```

For persistent data, load the same key on each run. See [key management](Key-management.md) and [packed records](Storage.md#packed-records).

## Shell

[Install the CLI](Command-line.md#install-the-cli), then run the script below or save [`pickup.sh`](https://github.com/Warkanlock/senuelo/blob/main/cmd/senuelo/examples/pickup.sh) and run `sh pickup.sh`. Put `senuelo` on your `PATH`. The script prints `+12025550142` and deletes its temporary files on exit.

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
    printf '%s' +12025550142 | senuelo seal-v2 key "$field" record one two three
    senuelo open key "$field" record
    printf '\n'
)
```

The command writes the reference, token and record together. This reveals their relationship. Use the [CLI](Command-line.md) for test fixtures and the [storage adapters](Storage.md) for database rows.

## C

Build the shared library and link [pickup.c](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-ffi/examples/pickup.c) with a C11 compiler on Linux or macOS. Run from the [checkout](#native-setup) and expect `+12025550142`.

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
#include <stdlib.h>

/* Use arrays and string literals here, never pointers. */
#define IN(a) ((senuelo_v2_input){(a), sizeof(a)})
#define OUT(a) ((senuelo_v2_output){(a), sizeof(a)})
#define TEXT(s) ((senuelo_v2_input){(const uint8_t *)(s), sizeof(s) - 1})

static void clear(volatile uint8_t *data, size_t len) {
    for (size_t i = 0; i < len; ++i) data[i] = 0;
}

int main(void) {
    const senuelo_v2_input field = TEXT("tenant/7/order/84/pickup-phone");
    const senuelo_v2_input decoys[] = {
        TEXT("+12025550173"), TEXT("+12025550126"), TEXT("+12025550191")
    };
    const senuelo_v2_fields inputs = {
        .value = TEXT("+12025550142"),
        .decoys = decoys,
        .decoy_count = sizeof(decoys) / sizeof(decoys[0])
    };
    uint8_t key[SENUELO_V2_KEY_LEN], code[SENUELO_V2_CODE_LEN];
    uint8_t token[SENUELO_V2_TOKEN_LEN];
    uint8_t value[SENUELO_V2_MAX_VALUE_LEN];
    size_t size, len;
    if (senuelo_v2_record_len(inputs.decoy_count, &size) != SENUELO_V2_OK) return 1;
    uint8_t *record = malloc(size);
    if (record == NULL) return 1;
    const senuelo_v2_output dest = {record, size};
    const senuelo_v2_input saved = {record, size};

    int ok = senuelo_v1_generate_key(OUT(key)) == SENUELO_V2_OK &&
        senuelo_v2_seal(IN(key), field, inputs, OUT(code), OUT(token),
                        dest) == SENUELO_V2_OK &&
        senuelo_v2_open(IN(key), field, IN(code), saved,
                        OUT(value), &len) == SENUELO_V2_OK;
    free(record);
    clear(key, sizeof(key));
    if (ok) ok = fwrite(value, 1, len, stdout) == len && putchar('\n') != EOF;
    clear(value, sizeof(value));
    return ok ? 0 : 1;
}
```

The C key generator retains its original name for both formats. The caller owns the buffers. Read only the returned number of bytes after a successful call. See the [C interface](Integration-checks.md#call-the-c-interface) for conformance checks.

## Database adapters

Run the [pickup worker](Use-cases.md#notify-a-customer-about-a-pickup) from [the checkout](#native-setup) to try the full SQLite lookup. It verifies that the phone reference for order 84 fails with the field context for order 85.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

The two examples below store a billing email by reference. Each command runs the complete program. The excerpts show how to read both rows in [one consistent snapshot](Storage.md#read-one-version-of-a-field).

## SQLite

Run [quickstart.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-sqlite/examples/quickstart.rs) from the [checkout](#native-setup) in an in-memory database. The read below fetches the reference and resolves it in one transaction.

```sh
cargo run --locked -p senuelo-sqlite --example quickstart
```

```rust
let read = db.transaction()?;
let code: [u8; CODE_LEN] =
    read.query_row("SELECT email_ref FROM customers WHERE id = 42", [], |row| {
        row.get(0)
    })?;
let email = v2::resolve(&read, &key, context, &code)?;
read.commit()?;
```

The example prints `billing@example.org` twice, once on input and once after commit. The [SQLite schema](Storage.md#sqlite) adds a key epoch for rotation.

## PostgreSQL

From the [checkout](#native-setup), set `SENUELO_POSTGRES_URL` for a [disposable local database](https://github.com/Warkanlock/senuelo/blob/main/CONTRIBUTING.md#postgresql). [billing.rs](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo-postgres/examples/billing.rs) uses temporary tables and a read-only repeatable-read transaction.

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
let recovered = v2::resolve(&mut read, &key, context, code)?;
read.commit()?;
```

The example prints `Verified the billing email after commit.` See [PostgreSQL storage](Storage.md#postgresql) for the schema and write transaction.
