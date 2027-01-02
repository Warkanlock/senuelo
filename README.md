<div align="center">

<img src="docs/assets/senuelo.svg" width="72" height="72" alt="">

# Señuelo

**Encrypt database fields with decoys.**

[Try the email demo](https://blog.ignaciobrasca.com/senuelo/#demo) · [Run an example](https://blog.ignaciobrasca.com/senuelo/#start) · [Install](#getting-started) · [Guides](https://blog.ignaciobrasca.com/senuelo/guides.html) · [Specification](https://blog.ignaciobrasca.com/senuelo/spec/)

</div>

Señuelo stores a reference in place of a sensitive field. For an email address, the app can put the original and three made-up addresses in a second table. Each row encrypts both the address and its label. Someone reading the table sees four rows of the same size. The app uses its key to check all four and return the original.

Señuelo is in alpha. Use sample data while you evaluate it. Read the [limits](#how-safe-is-it) and [report concerns privately](SECURITY.md#report-a-concern).

## Try one field

Open the [email demo](https://blog.ignaciobrasca.com/senuelo/#demo). Expand any row to inspect the stored bytes. Choose **Read with app key** to see which row contains `alerts@example.org`. Encrypt the sample again to get a fresh reference and four new rows.

To run the same example locally, paste these commands into Bash or Zsh in an empty folder. You’ll need Node.js 22 or later and curl.

```sh
curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs &&
node --input-type=module <<'JS'
import { generateKey, encrypt, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/alert/31/email"
const decoys = ["lee@example.net", "jobs@example.com", "info@cove.example"]
const { reference, rows } = encrypt(key, field, "alerts@example.org", decoys)

console.log(recover(key, field, reference, decoys.length, rows))
JS
```

The program prints `alerts@example.org`. The `field` string identifies the tenant, alert and email column. Use the same string, key and decoy count to read the address back. This example creates a temporary key and sends no email.

## Getting started

| What you use | Version | Record support |
| --- | --- | --- |
| [Current source](https://github.com/Warkanlock/senuelo/tree/main) and browser module | `main` | v1 and v2. These examples use v2. |
| [Tagged libraries](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) | `v1.0.0` | v1 with three decoys |
| [Command line](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.2) | `1.0.0-alpha.2` | `seal` writes v1, `seal-v2` writes v2, `open` reads both |

Choose a [language](#examples-by-language) or follow the [SQLite billing tutorial](docs/wiki/Getting-started.md). To see what a reporting account can read, [try three PostgreSQL logins](#try-separate-postgresql-permissions).

### Install the CLI

Use macOS (Apple silicon or Intel) or Linux (arm64 or x86_64). Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. Run this in a new folder.

```sh
gh release download cli-v1.0.0-alpha.2 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The install check prints `demo_8142`. Run `"$HOME/.local/bin/senuelo" --version` and expect `1.0.0-alpha.2`. The installer verifies the checksum and refuses to replace a different file. [Check an existing installation](docs/wiki/Command-line.md#check-an-existing-installation) before upgrading.

## Install

For JavaScript, [download the module and a sample](https://blog.ignaciobrasca.com/senuelo/#start). For Python, Rust, C or either database adapter, install Git, [Rust with Cargo](https://rustup.rs/) and a C compiler. Run the native examples from the repository root.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
```

For the **fixed-count v1 libraries only**, use a separate checkout in a new directory.

```sh
git clone --branch v1.0.0 https://github.com/Warkanlock/senuelo.git
```

## Examples by language

To run the email demo in any of the seven languages or interfaces below, use the [browser examples](https://blog.ignaciobrasca.com/senuelo/#start).

The following integration guides use two other examples. The first five programs recover a pickup phone number from a packed v2 record. The two database programs read a billing email. Each link includes the command and the checked program or read transaction.

| Example | What you need | Expected result |
| --- | --- | --- |
| [JavaScript](docs/wiki/Examples.md#javascript) | [ES module](site/src/sdk/README.md) and Node.js 22+ | `+12025550142` |
| [Python](docs/wiki/Examples.md#python) | [Python 3.11+ and the native library](bindings/python/README.md) | `+12025550142` |
| [Rust](docs/wiki/Examples.md#rust) | [Core crate](crates/senuelo/README.md) | `+12025550142` |
| [Shell](docs/wiki/Examples.md#shell) | [CLI](cmd/senuelo/README.md) on your `PATH` | `+12025550142` |
| [C](docs/wiki/Examples.md#c) | [Header and shared library](crates/senuelo-ffi/README.md) | `+12025550142` |
| [SQLite](docs/wiki/Examples.md#sqlite) | [In-memory adapter](crates/senuelo-sqlite/README.md) | `billing@example.org` twice |
| [PostgreSQL](docs/wiki/Examples.md#postgresql) | [Disposable local database](CONTRIBUTING.md#postgresql) | `Verified the billing email after commit.` |

The browser and `workflow.mjs` use **separate rows**. [Compare the two layouts](docs/wiki/Storage.md#choose-a-layout) or [run the separate-row JavaScript example](site/src/sdk/README.md#generate-the-phone-decoys-automatically).

## How it works

1. The app replaces the email address with a random 32-byte [reference](GLOSSARY.md). The reference contains no part of the address.
2. In the same transaction, the app saves four shuffled rows. Each row encrypts an address and a label that identifies it as the original or a decoy.
3. The app checks access. It uses its key, the reference, the [field details](SPEC.md#23-field-context) and the configured count to find all four rows. It returns the original only after checking every entry.

[Follow the email lookup](https://blog.ignaciobrasca.com/senuelo/#how) · [Read the architecture](docs/architecture.md) · [See the design origins](docs/prior-art.md#from-three-tables-to-a-computed-lookup)

### Try a background job

A shop sends a text when a purchase is ready for pickup. In this example, the shop recorded a $120 sale as order 84. A retry needs only that order number. The notification service looks up the phone number when it sends the text.

Choose **Test message** in the [field explorer](https://blog.ignaciobrasca.com/senuelo/lab.html#when). To reproduce the result locally, save [workflow.mjs](https://blog.ignaciobrasca.com/senuelo/workflow.mjs) beside `senuelo.mjs` and run `node workflow.mjs order`. This simulation sends no texts.

```text
Report  {"order_id":84,"amount_usd":120}
Queue   {"order_id":84}
Notification worker  +12025550142
Wrong ID 85  No value returned
Missing row  No value returned
```

[Trace the four rows](https://blog.ignaciobrasca.com/senuelo/lab.html#key-lookup) or run the [program](site/src/workflow.ts) with `supplier`, `member`, `integration`, `deploy` or `alert`.

## Try separate PostgreSQL permissions

From `main` with Docker running, execute `bash scripts/permissions.sh`. The [writer](crates/senuelo-postgres/examples/permissions.rs) saves the order and encrypted rows. The reporter sees only the ID and amount. The messenger recovers the number without seeing the amount. The [script](scripts/permissions.sh) checks denied queries and removes its temporary database. [Inspect the grants](crates/senuelo-postgres/README.md).

## Why does this protect the number?

A copy of the orders table exposes public details and a reference. A copy of both tables adds encrypted entries. [Authenticated encryption](docs/threat-model.md) protects the values and labels even when someone knows the decoys and which rows belong together. The worker [returns no number](SPEC.md#63-failure-behavior) if any entry fails verification.

## How safe is it?

The [security goal](docs/threat-model.md) covers one database copy without the key. Counts, sizes and public fields remain visible. Live queries can reveal groups. Restoring an entire older backup can bring back a valid old value. A service with the key, data and field details can recover the number. [Review the deployment checklist](SECURITY.md#deployment-checklist).

## Why decoys?

Decoys hide the position of the real entry among equal-size encrypted entries. With three decoys, a random guess picks the right position [one time in four](SPEC.md#105-scope-and-limits). The value remains encrypted.

### Is it stronger than encrypting one column?

There is [no proven confidentiality gain](SPEC.md#84-limits) over encrypting one padded value. If one encrypted column meets your needs, it costs less. [Compare column encryption, a vault and Señuelo](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).

## Choose a decoy count

Choose [1 to 255 decoys](docs/wiki/Choosing-decoys.md) for each v2 field policy. Generate them from a profile or supply them yourself. Each extra decoy adds one entry to write, fetch and check. [Compare measured costs](docs/benchmarks.md#decoy-counts).

## Choose how to store a field

Use [separate rows](docs/wiki/Storage.md#separate-value-rows) to put individual entries in a shared table. Choose [packed records](docs/wiki/Storage.md#packed-records) to fetch the whole group with one token. Save the layout, key version and count in trusted policy. [Migrate existing records](docs/wiki/Storage.md#migrate-a-fixed-count-record) explicitly.

## Store and retrieve

The packed JavaScript example saves the reference on the order and one 1,189-byte record under a lookup token. The service uses the same key and field context to find and open it.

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

Commit both writes together. Read both rows in [one snapshot](docs/wiki/Storage.md#read-one-version-of-a-field). See the [SQLite pickup worker](crates/senuelo-sqlite/examples/pickup.rs) and [SQL schemas](docs/implementation-guide.md).

### Limits

Each value and decoy can hold up to 253 bytes. Searching by plaintext needs a separate index. The application owns authorization, [key rotation](docs/wiki/Key-management.md) and backup consistency.

## One report across two databases

North bills $120 and South bills $80. Both have a customer numbered 42. Each worker uses its own branch key and context. Finance can add the amounts without either key. [Test a misrouted invoice](https://blog.ignaciobrasca.com/senuelo/guides.html#store-keys) to see why the app must check the worker’s branch before lookup.

```mermaid
flowchart LR
    N[("North database")] -->|"$120"| F["Finance · $200"]
    S[("South database")] -->|"$80"| F
    N -->|"Reference and encrypted rows"| NW["North billing worker"]
    S -->|"Reference and encrypted rows"| SW["South billing worker"]
    NK["North key"] --> NW
    SK["South key"] --> SW
```

[Run the two-branch example](site/src/sdk/README.md#report-across-two-databases) with Node.js 22.13 or later. It simulates two workers in one process using in-memory SQLite databases. Expect `Total (USD) 200` and two billing addresses. [See the rules for independent databases](SPEC.md#75-independent-databases).

## Command line

After [installing](#install-the-cli), run `export PATH="$HOME/.local/bin:$PATH"`. In a checkout of `main`, `sh cmd/senuelo/examples/pickup.sh` prints `+12025550142`. [Generate decoys](docs/wiki/Command-line.md#generate-decoys-automatically) with `spawn` or [supply two seat alternatives](docs/wiki/Command-line.md#choose-the-count) with `seal-v2`.

## Recover a lost key

The [optional two-of-three drill](crates/senuelo-recovery/README.md) needs a backup prepared in advance. Two custodians restore the key. Reading a field still requires its data and context. [Run the CLI drill](cmd/senuelo/README.md#recover-a-key-with-two-custodians) or [read the R1 profile](protocol/recovery.md).

## Protect a field in Rust

Start with [two decoys and a pickup code](crates/senuelo/README.md#try-a-field-in-memory). To verify a billing email with three decoys, follow the [packed v2 example](crates/senuelo/README.md#verify-a-packed-v2-billing-email). The [Rust API guide](docs/rust-api.md) covers the available readers and writers.

### In-place writes on `main`

[Reuse an output buffer](docs/wiki/Getting-started.md#write-into-a-reusable-buffer-on-main) or run [the in-place example](crates/senuelo/examples/in_place.rs).

## Applications

[Browse use cases](docs/wiki/Use-cases.md) by who needs the value. [Test an integration](docs/wiki/Integration-checks.md) or [diagnose a failed read](docs/wiki/Troubleshooting.md).

## Time and storage per field

[Compare measurements](docs/benchmarks.md) by layout, machine, workload and count. Use the [interactive cost table](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) to estimate the space used by one field.

## References

Ignacio Brasca’s [2018 essay](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) introduced the *palabra código*. His [2024 paper](https://arxiv.org/abs/2409.07490) inspired the separate-store recovery drill.

[Design sources](docs/prior-art.md#design-foundations) · [Citation](CITATION.cff) · [Specification](SPEC.md) · [Offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-spec.zip) · [Test vectors](https://blog.ignaciobrasca.com/senuelo/spec/#fixtures)

[Developer guide](docs/wiki/Home.md) · [Published wiki](https://github.com/Warkanlock/senuelo/wiki) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)
