<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Keep secrets out of reports and queues.**

[Try the demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Install Señuelo](https://blog.ignaciobrasca.com/senuelo/#start) · [Find a use case](https://blog.ignaciobrasca.com/senuelo/guides.html#when) · [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/) · [Wiki](https://github.com/Warkanlock/senuelo/wiki)

</div>

Support can request a pickup text for **order 84**. Finance can add **$120** to the day's sales. Neither needs the customer's phone number. The order carries a random reference. The messaging service recovers the number with a key kept outside the database.

**Alpha.** The [protocol](SPEC.md) awaits independent review.

## Try one field

Choose **Run order 84** on the [homepage](https://blog.ignaciobrasca.com/senuelo/). In the [queue test](https://blog.ignaciobrasca.com/senuelo/#when), select **Include phone** to see the app reject an extra field. Compare the finance export with the queue and the notification worker’s result. Your app checks permission before the worker starts. The example runs locally and sends no texts.

To reproduce it in an empty folder, use Node.js 22 or later and curl.

```sh
curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs &&
  curl -fsSLO https://blog.ignaciobrasca.com/senuelo/workflow.mjs &&
  node workflow.mjs order
```

```text
Report  {"order_id":84,"amount_usd":120}
Queue   {"order_id":84}
Notification worker  +12025550142
Wrong ID 85  No value returned
Missing row  No value returned
```

The [program](site/src/workflow.ts) creates a fresh key and four encrypted rows, then repeats the lookup with a different order ID and with one row missing. Try `node workflow.mjs supplier` for an invoice or `node workflow.mjs integration` for a rotation job. The other presets are `member`, `deploy` and `alert`.

[Edit the pickup phone](https://blog.ignaciobrasca.com/senuelo/#demo), [run a language example](https://blog.ignaciobrasca.com/senuelo/#start) or [test separate PostgreSQL logins](docs/architecture.md#separate-postgresql-permissions).

| What you use | Version | Record support |
| --- | --- | --- |
| [Current source](https://github.com/Warkanlock/senuelo/tree/main) and browser module | `main` | v1 and v2. These examples use v2. |
| [Tagged libraries](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) | `v1.0.0` | v1 with three decoys |
| [Command line](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.2) | `1.0.0-alpha.2` | `seal` writes v1, `seal-v2` writes v2, `open` reads both |

## How it works

1. **At checkout**, the writer receives the phone number. Señuelo creates a fresh 32-byte reference, independent of the number. The order stores that reference. There is no phone number encoded in it.
2. **In the same transaction**, the writer stores four encrypted entries in a second table. One holds the number. Three hold fictional numbers called *decoys*. Señuelo shuffles the original into a random position and encrypts each number with its “real” or “decoy” label.
3. **To send the text**, the messaging service authorizes the request and reads the reference. It computes the four row IDs from its key, the reference, the [order and field details](SPEC.md#23-field-context) and the configured decoy count. It checks all four entries and uses only the real number.

The [original proposal](docs/prior-art.md#from-three-tables-to-a-computed-lookup) called the reference a *code word*. It grants no access. The second table has no matching reference column. The service computes the connection when it needs it. [Follow the lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup) or [see the architecture](docs/architecture.md).

## Try separate PostgreSQL permissions

Install Rust with Cargo and start Docker. Run the [local example](scripts/permissions.sh) from the root of a checkout of `main`.

```sh
bash scripts/permissions.sh
```

The script starts a temporary PostgreSQL database. Three processes connect with different logins. The [example](crates/senuelo-postgres/examples/permissions.rs) fails if PostgreSQL allows a forbidden query.

| Login | What it can do | What PostgreSQL denies |
| --- | --- | --- |
| Writer | Save order 84 and four encrypted rows | Reading either table |
| Reporter | Read the order ID and $120 amount | Reading the reference or encrypted rows |
| Messenger | Read the ID, reference and encrypted rows to recover the number | Reading the amount or deleting rows |

Only the writer and messenger receive the temporary key. The messenger also checks that using order 84’s reference for order 85 fails. The script sends no texts and removes the container on exit.

## Why does this protect the number?

**A copy of the orders table** exposes the public order details and a random reference. **A copy of both tables** adds encrypted entries. Assume someone can group the four entries by order and knows all the decoys. The key stays outside the database. [Authenticated encryption](https://developers.google.com/tink/aead) protects the numbers and their labels and binds each entry to its order and field. If even one decoy is missing or damaged, the service [gets no number](SPEC.md#63-failure-behavior).

## How safe is it?

The [security goal](docs/threat-model.md) covers one database copy without the key. Counts, sizes and public fields remain visible. Live queries can reveal which rows belong together. Restoring a complete older backup can bring back a valid old number.

Anyone with the key, the data and the same field details can recover the number. Limit who can use the service and which keys it can access. The [automated checks](SECURITY.md#check-a-build) cover specific examples. They cannot establish that a deployment is safe.

## Why decoys?

Decoys hide which equal-size encrypted entry the service uses. With three decoys, a random guess has a [1 in 4 chance](SPEC.md#105-scope-and-limits) of picking the right entry. Even a correct guess leaves the number encrypted.

### Is it stronger than encrypting one column?

If you only need to keep the number private, you can encrypt it once. Padding hides its length and authenticated encryption detects changes. Decoys add [storage and work](docs/benchmarks.md#decoy-counts) without a [proven gain in confidentiality](SPEC.md#84-limits).

| Approach | What the order holds | How the service gets the number |
| --- | --- | --- |
| Column encryption | One encrypted number | Check and decrypt one value. |
| Token vault | A reference | Ask a separate vault to authorize and resolve it. |
| Señuelo | A reference | Compute the lookup locally and verify every encrypted entry in the second table. |

## One report across two databases

A retailer has two branches. Each branch has a customer numbered 42. North needs to email a $120 invoice. South needs to email an $80 invoice. Finance needs the $200 total. A single customer ID cannot tell the two addresses apart.

```mermaid
flowchart LR
    N[("North database")] -->|"$120"| F["Finance · $200"]
    S[("South database")] -->|"$80"| F
    N -->|"Reference and encrypted rows"| NW["North billing worker"]
    S -->|"Reference and encrypted rows"| SW["South billing worker"]
    NK["North key"] --> NW
    SK["South key"] --> SW
```

Each branch stores its own references and complete encrypted groups. The billing worker builds the context from the authorized branch, customer and field. Each worker can access only its branch key. Finance adds the amounts without either key. Decoys hide the position of each address within its group. Separate key permissions limit which branch can read it.

Run [the example](site/branches.mjs) in a new folder with Node.js 22.13 or later. It uses two in-memory SQLite databases, prints the total and both workers’ results, and checks that swapping keys fails in both directions.

```sh
curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs
curl -fsSLO https://blog.ignaciobrasca.com/senuelo/branches.mjs
node branches.mjs
```

```text
Total (USD) 200
billing@example.org
accounts@example.org
```

The example simulates both workers in one process with temporary keys. In deployment, grant each worker access to its own key outside the database. Keep each write local to its branch. A replica needs the original key for reads. See [independent databases](SPEC.md#75-independent-databases) and [key recovery](#recover-a-lost-key).

## Getting started

**The current wire format is [v2](SPEC.md#10-configurable-records).** Choose 1 to 255 decoys and store a packed record or separate encrypted rows. Use the [JavaScript module](site/src/sdk/), [download the CLI](#install-the-cli) for packed records or [build from source](#install). The [v1.0.0 libraries](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) support fixed-count records only.

For a single field, save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`phone.mjs`](https://blog.ignaciobrasca.com/senuelo/phone.mjs) in one directory. Run `node phone.mjs` on Node.js 22 or later. It recovers `+12025550142` from four encrypted rows.

```js
import { generateKey, encryptAuto, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const phone = "+12025550142"

const { reference, rows } = encryptAuto(key, field, phone, { profile: "phone" })
const value = recover(key, field, reference, 3, rows)
console.log(value)
```

Here `encryptAuto` generates three fictional numbers. Omit the options to get three opaque strings. Use `{ profile: "email", count: 7 }` for seven fictional addresses. Pass the same configured count to `recover`. The reader never needs the generator.

[Choose a generator](docs/decoys.md#automatic-decoys) or pass your own list to `encrypt` for field-specific rules. The built-in profiles allow repeats and make no claim about how realistic the plaintexts look.

For a persistent field, load the same key after a restart. The reference and all four rows must remain available. [Choose a layout](#choose-how-to-store-a-field), [install the CLI](#install-the-cli) or [select another interface](#install).

### Install the CLI

The [standalone CLI](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.2) runs on macOS (Apple silicon or Intel) and Linux (arm64 or x86_64) without Rust or a database. It can generate decoys, read both record formats and [recover a key with two custodians](cmd/senuelo/#recover-a-key-with-two-custodians).

The installer checks the binary against `SHA256SUMS` and installs it as `~/.local/bin/senuelo` without `sudo`. To upgrade, check the existing executable with `"$HOME/.local/bin/senuelo" --version` and move it aside first. The installer refuses to overwrite a different file.

Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. In a new directory, run these commands.

```sh
gh release download cli-v1.0.0-alpha.2 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The CLI installation check prints `demo_8142`. [Run the order 84 example](#command-line) to check the pickup workflow. Use the new command in this shell and check that `--version` reports `1.0.0-alpha.2`.

```sh
export PATH="$HOME/.local/bin:$PATH"
senuelo --version
senuelo --help
```

[Encrypt one value](cmd/senuelo/#encrypt-one-value) with generated decoys, [try a seat assignment](#command-line) with decoy files or [build the CLI from source](cmd/senuelo/#build-from-source-instead).

## Choose a decoy count

For a packed record, pass **1 to 255 decoys** to `sealV2`. Each write picks a random position for the real value. Anyone with the record can see the count. Choose the same count for fields that should look alike.

Save [senuelo.mjs](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [configurable.mjs](site/configurable.mjs) together. Run `node configurable.mjs` with Node.js 22 or later.

```js
import { generateKey, sealV2, openAny } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const decoys = ["+12025550173", "+12025550126"]
const { reference, record } = sealV2(key, field, "+12025550142", decoys)

console.log(openAny(key, field, reference, record))
```

Two decoys give this number three possible positions. The packed record takes 893 bytes and each extra decoy adds 296 bytes. A larger group costs more to read and write. There is no established confidentiality gain. [Try a different count](https://blog.ignaciobrasca.com/senuelo/guides.html#sample) or [compare measurements](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs).

| Interface on `main` | Write a packed record | Read either format |
| --- | --- | --- |
| [CLI](cmd/senuelo/) | `seal-v2` with one file per decoy | `open` |
| [JavaScript](site/src/sdk/) | `sealV2` | `openAny` |
| [Rust](crates/senuelo/examples/configurable.rs) and [Python](bindings/python/) | `seal_v2` | `open_any` |
| [C](crates/senuelo-ffi/) | `senuelo_v2_seal` | `senuelo_open_any` |

For SQL, select the format from trusted policy or store the wire identifier with each reference so the worker can compute the lookup before fetching the record. [Migrate fixed-count data in SQLite](crates/senuelo-sqlite/examples/migrate_v2.rs) in one transaction. Changing an existing count also requires opening and sealing again.

## Choose how to store a field

Each order carries one reference, regardless of how many decoys you use. With three decoys the layouts have these costs.

| Layout | What a database copy shows | Bytes per field |
| --- | --- | ---: |
| Packed | One token and one record containing four slots | 1,253 |
| [Separate value rows](SPEC.md#108-separate-value-rows) | Four independent row IDs and four slots, mixed with other fields in a shared table | 1,344 |

Both totals include the reference and exclude database overhead. Neither layout stores a readable role. The shared table has no group column. A query log, physical layout or a small dataset can still reveal the group. This optional alpha profile makes no claim of stronger encryption.

[Trace a lookup](https://blog.ignaciobrasca.com/senuelo/#key-lookup) to see four of eight rows checked for one customer.
The service keeps its key outside the database. It calculates all four row IDs from the key, the reference, the field context and the decoy count.
Only after every row passes verification does it return the original value. The demo remembers the original position to illustrate the read. The database stores no such pointer.

[Compare the layouts](https://blog.ignaciobrasca.com/senuelo/guides.html#value-rows). Choose **Read field** to highlight the rows the worker fetched, then **Try a missing row**. The worker needs every row, including the decoys.

A packed record includes the public count in its header. For separate rows, set one public count per [field policy](GLOSSARY.md) so the worker knows how many rows to fetch. [Compare SQLite measurements](docs/benchmarks.md#separate-value-rows-in-sqlite) before choosing.

Run the [SQLite example](crates/senuelo-sqlite/examples/separate_rows.rs) from source.

```sh
cargo run --locked -p senuelo-sqlite --example separate_rows
```

See the [JavaScript example](site/src/sdk/README.md#store-each-value-in-a-separate-row), [PostgreSQL adapter](crates/senuelo-postgres/) and [transaction guide](docs/wiki/Storage.md#separate-value-rows).

## Examples by language

[Choose a use case](https://blog.ignaciobrasca.com/senuelo/#demo), then open [Install Señuelo](https://blog.ignaciobrasca.com/senuelo/#start) in the same tab. For example, select **Supplier payments** to recover `ACCT-4827` in JavaScript, Python, Rust, the CLI, C, SQLite or PostgreSQL. The installer and guides remember your interface in this tab. Each program uses the selected field’s preset and decoy count. It generates a fresh key and reference. Text you type in the demo stays out of the downloaded files.

Follow order 84 in [JavaScript](site/example.mjs), [Python](bindings/python/pickup.py), [Rust](crates/senuelo/examples/pickup_phone.rs), [C](crates/senuelo-ffi/examples/pickup.c) or the [CLI](cmd/senuelo/examples/pickup.sh).

The [packed record examples](https://blog.ignaciobrasca.com/senuelo/guides.html#packed-examples) follow your selected case. The pickup scripts below use three decoys and recover `+12025550142` for order 84. No texts are sent.

For Python, Rust, shell and C, [clone the repository](#install) and run the commands from its root.

<details>
<summary>JavaScript · Node.js</summary>

Save [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) and [`example.mjs`](https://blog.ignaciobrasca.com/senuelo/example.mjs) in the same folder. Run the example there with Node.js 22 or later. The module includes its dependencies.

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
    sealed = client.seal_v2(key, field, b"+12025550142", decoys)

    value = client.open_v2(key, field, sealed.code, sealed.record)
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
    let sealed = key.seal_v2(field, b"+12025550142", &decoys)?;

    let value = key.open_v2(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
```

</details>

<details>
<summary>Shell · Unix CLI</summary>

[Install the CLI](#install-the-cli), then run the script below or save it as [`pickup.sh`](cmd/senuelo/examples/pickup.sh) and run `sh pickup.sh`. It uses a temporary directory and removes it on exit.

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

</details>

The [examples guide](docs/wiki/Examples.md) covers setup for each language.
To retrieve a stored record by reference, use [lookup](site/src/sdk/README.md#find-the-pickup-number-by-order-id).
Keep persistent keys outside the database.

## Store and retrieve

The packed layout stores one reference on the order and one encrypted record in a second table. This example uses three decoys.

```mermaid
flowchart TB
    Input["Pickup phone + 3 decoys"] --> Seal["sealV2"]
    Key["Key + field context"] --> Seal
    Seal -->|"32-byte reference"| Row
    Seal -->|"32-byte lookup token + 1,189-byte record"| Records
    subgraph DB["SQLite or PostgreSQL"]
        Row[("orders.pickup_phone_ref")]
        Records[("senuelo_records_v2")]
    end
    Row -->|"reference"| Read["lookupV2"]
    Key --> Read
    Read -->|"derived lookup token"| Fetch["Fetch one record"]
    Records --> Fetch
    Fetch -->|"full record"| Open["openV2"]
    Row -->|"reference"| Open
    Key --> Open
    Open -->|"Phone number"| App["Notification worker"]
```

1. Authorize the operation. Supply the field and generate or supply three [decoys](docs/decoys.md), each at most 253 bytes.
   Use a stable field context that identifies the tenant, logical row and field.
2. Store the reference on the application row. Insert the lookup token and record in `senuelo_records_v2`.
   Commit together or roll back on any error. The three binary columns occupy 1,253 bytes before indexes.
3. Read the reference and fetch the encrypted record in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field).
   Use the same key and context for `lookupV2` and `openV2`. The application receives the field only after all four slots pass verification.

See the [current SQL schemas](docs/implementation-guide.md) for SQLite and PostgreSQL. The runnable examples below use the same transaction rules.

The [SQLite pickup worker](crates/senuelo-sqlite/examples/pickup.rs) retrieves the number for order 84.
It checks that the same reference fails with the [field context](SPEC.md#23-field-context) for order 85.

```sh
cargo run --locked -p senuelo-sqlite --example pickup
```

Both adapters can also store a billing email.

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
let email = v2::resolve(&read, &key, context, &code)?;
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
let recovered = v2::resolve(&mut read, &key, context, code)?;
read.commit()?;
```

</details>

<details>
<summary>Watch the fixed-count email fixture move through the two tables</summary>

<img src="docs/assets/field-flow.gif" width="760" alt="A billing service reads a reference, finds the encrypted record by its lookup token and opens the email address.">

</details>

### Limits

**Can someone copy the decoys from my code?** Yes. Anyone can read the fictional numbers in these examples.
The [snapshot model](SPEC.md#81-observer) allows known examples. A reader still needs the key to open the record.
See how the [worker example](site/lookup.mjs) generates decoys at runtime. Keep [values, slot positions and keys](SPEC.md#1-scope) out of source and logs.

**Could I just hash the number?** A worker needs the original number to send a text.
A [hash](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) can check a proposed number. It cannot supply the destination.

**When would I use one encrypted field?** If you only need to recover a value, a single padded,
authenticated ciphertext is simpler. See [the limits](SPEC.md#84-limits).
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
| Use Python 3.11 or later | [Python binding](bindings/python/) and [first example](bindings/python/README.md#run-the-example) |
| Link from C or another runtime | [C ABI](crates/senuelo-ffi/) and [locker example](crates/senuelo-ffi/examples/roundtrip.c) |
| Keep branch data separate | [Try two keys](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) and [run the SQLite example](https://blog.ignaciobrasca.com/senuelo/guides.html#independent-stores) |
| Back up a master key | [Run the two-of-three drill](#recover-a-lost-key) or [check the R1 fixture](https://blog.ignaciobrasca.com/senuelo/spec/recovery.json) |
| Implement the protocol independently | [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-spec.zip), [conformance checklist](https://blog.ignaciobrasca.com/senuelo/spec/#94-conformance-checklist), [current vectors](vectors/v2.json), [row IDs](vectors/rows-v2.json) and [fixed-count cases](vectors/v1.json) |

For the Python, Rust, C and database examples, install [Rust with Cargo](https://rustup.rs/),
Git and a C compiler, then clone the repository.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
```

Open the cloned `senuelo` directory in your terminal to run the [examples](#getting-started).

For a Rust project, pin the revision you tested. Run `git rev-parse HEAD` inside the Señuelo checkout. In your application, use that revision for all Señuelo dependencies and commit `Cargo.lock`. Replace `senuelo-sqlite` with `senuelo-postgres` for PostgreSQL. Omit the adapter for in-memory use.

```sh
revision=$(git -C /path/to/senuelo rev-parse HEAD) &&
  cargo add --git https://github.com/Warkanlock/senuelo.git --rev "$revision" senuelo senuelo-sqlite
```

<details>
<summary>Reproduce a fixed-count deployment</summary>

The [tagged libraries](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) include Rust, SQL and C. For compatibility with these libraries, use [`senuelo seal`](cmd/senuelo/#exchange-a-field) with three decoy files. Check the Git revision when comparing builds. The workspace and the tagged libraries report the same package version.

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
```

</details>

## Command line

Use the [CLI](#install-the-cli) to protect a seat assignment in a temporary directory. The example writes a packed v2 record. For older readers, use the [fixed-count seat script](cmd/senuelo/examples/seat.sh).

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
    printf B3 | senuelo seal-v2 key booking/42/seat field one two three
    senuelo open key booking/42/seat field
)
```

The last command prints `B3` without a trailing newline. See the [command reference](cmd/senuelo/)
for file permissions and input limits.

The command writes raw `code`, `token` and `record` files together so you can exchange them
with another implementation. **This directory reveals the mapping.** Use the storage adapters
to keep the reference separate from the record.

## Recover a lost key

North needs to resend its $120 invoice. The billing database is intact, but the worker has lost its key. South’s key cannot open North’s email.

The [recovery drill](crates/senuelo-recovery/examples/stores.rs) starts before the outage. It backs up North’s key across three independent custodians. Each keeps one genuine share among three encrypted decoys. If a row disappears, that custodian cannot release a share. The other two can still restore the key.

Run from a [checkout of `main`](#install).

```sh
cargo run --locked -p senuelo-recovery --example stores
```

```text
Custodians 2 and 3 restored the key and verified the original field.
```

The drill rejects two copies of the same release. [Shamir sharing](protocol/recovery.md#release-and-restore) requires two distinct shares here. Decoys hide each share’s position. A lost billing record still needs a database backup. One process simulates all three custodians.

The [CLI](cmd/senuelo/#recover-a-key-with-two-custodians) also supports `backup`, `release` and `restore`. The [alpha recovery profile](protocol/recovery.md) requires a trusted manifest and separate wrapping keys. Ordinary reads still use one master key.

## Protect a field in Rust

Run the [configurable example](crates/senuelo/examples/configurable.rs) to write a record and open it with the Rust library.

```sh
cargo run --locked -p senuelo --example configurable
```

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let field = b"orders/84/pickup";
    let sealed = key.seal_v2(field, b"503176", &[b"941086", b"172506"])?;
    let value = key.open_any(field, &sealed.code, &sealed.record)?;
    assert_eq!(value, b"503176");
    Ok(())
}
```

<details>
<summary>Billing email example with three decoys</summary>

Run `cargo run --locked -p senuelo --example field` from the checkout to try the [billing example](crates/senuelo/examples/field.rs) without SQL.

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let field = key.seal_v2(
        context,
        b"billing@example.org",
        &[
            b"orders@example.org",
            b"support@example.org",
            b"sales@example.org",
        ],
    )?;
    let value = key.open_v2(context, &field.code, &field.record)?;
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

Use [`MasterKey::seal_in_place_v2`](docs/rust-api.md#in-place-encryption-on-main) with a buffer of exactly `5 + 296 × (decoys.len() + 1)` bytes. Put the input at the beginning. A failed write clears the buffer. Reload the input before retrying.

The example uses three decoys. It checks that an error clears all 1,189 bytes before reusing the buffer.

```sh
cargo run --locked -p senuelo --example in_place
```

## Applications

[Search use cases](https://blog.ignaciobrasca.com/senuelo/guides.html#when) by task or field. A warehouse can export a packing list with shipment IDs and items. The label service recovers the delivery address only when it prints a label. A retry carries just the shipment ID.

Share IDs or references with systems that only need to track work. Keep each [master key](docs/wiki/Key-management.md) in an external key manager and grant access only to authorized writers and readers. With [SQLite or PostgreSQL](docs/wiki/Storage.md), commit the reference and all encrypted entries in one database transaction.

For [independent databases](#one-report-across-two-databases), try the [two-branch report](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) and [check branch isolation in Rust](crates/senuelo-sqlite/examples/independent_stores.rs). Then [restore North’s billing key](#recover-a-lost-key) with one custodian unavailable.

Try a [worked example](docs/wiki/Use-cases.md) from a checkout of `main`.

| Task | Run from the repository root |
| --- | --- |
| [Read a billing email by customer ID](crates/senuelo-sqlite/examples/quickstart.rs) | `cargo run --locked -p senuelo-sqlite --example quickstart` |
| [Queue an order ID and look up its pickup phone later](crates/senuelo-sqlite/examples/pickup.rs) | `cargo run --locked -p senuelo-sqlite --example pickup` |
| [Restore a branch key after a storage failure](crates/senuelo-recovery/examples/stores.rs) | `cargo run --locked -p senuelo-recovery --example stores` |
| [Check a seat drawn from 64 labels](crates/senuelo/examples/seat.rs) | `cargo run --locked -p senuelo --example seat` |

For PostgreSQL, [start a disposable server](CONTRIBUTING.md#postgresql) and run the [billing example](crates/senuelo-postgres/examples/billing.rs).
The guides show the source and output for the [field examples](https://blog.ignaciobrasca.com/senuelo/guides.html#uses) and the [key recovery drill](https://blog.ignaciobrasca.com/senuelo/guides.html#recovery).

## Time and storage per field

[Compare decoy counts](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) for a 19-byte email. Moving from three to seven decoys in a packed record increases total bytes from 1,253 to 2,437 and measured median open time from 5.20 to 11.81 µs on the [benchmark machine](docs/benchmarks.md#decoy-counts).

[Compare Rust workloads](https://blog.ignaciobrasca.com/senuelo/guides.html#workloads) for the fixed-count format.
The timings exclude SQL, key setup and decoy generation. See [database benchmarks](docs/benchmarks.md#database-reads)
for adapter costs.

## References

Two essays by Ignacio Brasca shaped Señuelo’s design.

- [Information Encryption Using Temporary Decoy Key Generation](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) (2018) introduced the *palabra código*. Señuelo implements that idea as the [random reference](SPEC.md#24-randomness) a service can pass around in place of a sensitive value.
- [Polynomial Methods for Ensuring Data Integrity in Financial Systems](https://arxiv.org/abs/2409.07490) (2024) describes how to recover missing data from points kept in separate stores. That idea guides [branch key recovery](#recover-a-lost-key). Señuelo uses Shamir secret sharing to restore a key from two of three custodians.

[Design sources](docs/prior-art.md#design-foundations) · [Citation metadata](CITATION.cff)

[Architecture](docs/architecture.md) · [Key rotation](docs/wiki/Key-management.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)
