# senuelo

Encrypt a field from standard input and read it back in the terminal. Once installed, the CLI runs without a Rust toolchain, application libraries or database.

## Install

Build from `main` for automatic decoys, configurable counts and key recovery. The [standalone download](#install-the-fixed-count-binary) supports the fixed-count format only.

### Build from source instead

Install [Rust with Cargo](https://rustup.rs/) and run these commands at the root of a checkout of `main`.

```sh
cargo install --locked --path cmd/senuelo
export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
senuelo --help
```

Check that the help lists `spawn` and `seal-v2`. If you also installed the prebuilt CLI, use the full path to the Cargo binary.

## Encrypt one value

`spawn` reads the value from standard input and generates three [decoys](../../docs/decoys.md) in memory by default. This example chooses the `email` profile. The reader needs only the key, the same field context and the output directory.

Use fictional inputs. The example creates a temporary directory and removes it on exit. Anyone with access during the run can read the inputs and the key.

```sh
(
    set -eu
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    senuelo keygen key
    printf %s alex@example.invalid | senuelo spawn key customer/42/email field 3 email
    senuelo open key customer/42/email field
)
```

The last command writes `alex@example.invalid` without a trailing newline. The file commands place the reference, lookup token and encrypted record together. This reveals their association. Use the [storage adapters](../../docs/rust-api.md) to keep the encrypted record out of the application table.

Choose a profile your field accepts. Omit both options for three `opaque` decoys, or supply a count from 1 through 255 before the profile.

| Profile | Each generated decoy |
| --- | --- |
| `opaque` (default) | 32 lowercase hexadecimal characters |
| `email` | An opaque string followed by `@example.invalid` |
| `phone` | A fictional number from `+12025550100` through `+12025550199` |

The [generator](../../SPEC.md#25-automatic-decoys) never examines the value. Decoys can repeat or match the original. Anyone seeing the plaintext candidates may recognize these patterns. Supply your own decoys for stricter field rules.

## Try a seat assignment

The reservation service assigns `B3`. It supplies `C4` and `A2` as decoys. The writer picks a random position for `B3`, then encrypts each seat with its role. The reader verifies all three entries and returns only `B3`.

```sh
(
    set -eu
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    printf C4 > one
    printf A2 > two
    senuelo keygen key
    printf B3 | senuelo seal-v2 key booking/42/seat field one two
    senuelo open key booking/42/seat field
)
```

## Choose a decoy count

Give `spawn` a count or give `seal-v2` one file per decoy, from 1 through 255. With two decoys, the record has three encrypted slots and occupies 893 bytes. Its header reveals the count. Choose one count for fields that should look alike. Adding a decoy costs 296 bytes and one more slot to encrypt and authenticate. See the [packed record format](../../SPEC.md#10-configurable-records).

## Exchange a field

All writers read the field from standard input. Each field and decoy may contain 0 to 253 bytes, including any newlines. Use the same public UTF-8 context on both commands. It must contain 1 to 65,535 bytes and fit in one shell argument. Use the library for contexts containing a zero byte.

- `keygen KEYFILE` creates a new 32-byte key using the operating system random source. Keep it outside the field directory. The command rejects key files with group or other permissions.
- `spawn KEYFILE CONTEXT DIR [COUNT [PROFILE]]` generates decoys in memory and writes a packed v2 record. It saves no profile or plaintext decoy files.
- `seal-v2 KEYFILE CONTEXT DIR DECOY [DECOY ...]` writes a packed record with a public decoy count.
- `seal KEYFILE CONTEXT DIR DECOY1 DECOY2 DECOY3` writes the older format with exactly three decoy files. The two formats use different headers and lookup tokens, even with three decoys.
- `open KEYFILE CONTEXT DIR` chooses the reader from the record prefix, checks the lookup token and authenticates every slot before writing the field to standard output. Unknown formats and failed checks stop the command.

The command creates files with mode `0600` and the field directory with mode `0700`, subject to your umask. Use a trusted working directory. The files contain raw bytes.

| File | Bytes | Contents |
| --- | ---: | --- |
| `field/code` | 32 | Application reference |
| `field/token` | 32 | Lookup token |
| `field/record` from `spawn` or `seal-v2` | 597 to 75,781 | Five-byte header and one encrypted slot per candidate |
| `field/record` from `seal` | 1,188 | Fixed-count header and four encrypted slots |

An existing key path or output directory stops creation. On failure, check the nonzero exit status and discard any incomplete output. File writes are separate operations.

## Recover a key with two custodians

The source CLI implements [R1](../../protocol/recovery.md). The downloadable binary predates these commands. Build the checkout and rehearse with temporary keys on a Unix filesystem that supports hard links.

```sh
cargo build --locked -p senuelo-cli --target-dir "$PWD/target" &&
PATH="$PWD/target/debug:$PATH" sh cmd/senuelo/examples/recovery.sh
```

The [script](examples/recovery.sh) prints `B3`. It deletes its temporary master key and the first holder's package before reading a seat assignment with the other two holders. It simulates all roles in one private directory.

### Back up one key generation

Use three new, independent wrapping keys from `senuelo keygen`. Use an existing random 32-byte field key as `master`. Choose a public scope that identifies the tenant, store and key epoch. Supply the same 1 to 1,024 UTF-8 bytes on every command.

```sh
senuelo backup master north/epoch/7 3 set a b c
```

The number `3` sets the decoy count per holder. Values from 1 to 255 are valid. The restore threshold stays at two. Pin an authenticated copy of `set/manifest` as `pinned` outside all three stores. Protect it against rollback. Send each `holder-N` package to the corresponding custodian. Deliver the wrapping keys separately through a protected channel. The dealer sees all four keys during provisioning. Retire its wrapping key copies after checking delivery.

### Release two shares

Each custodian authorizes the request independently and uses their own key and copy of the pinned manifest. The commands below run at holders 2 and 3 respectively.

```sh
senuelo release b north/epoch/7 pinned 2 set/holder-2 two
senuelo release c north/epoch/7 pinned 3 set/holder-3 three
```

`two` and `three` are **secret files**. Send them to the authorized combiner over confidential, authenticated channels. Never attach releases to a ticket or store them with the manifest. A pair can recover the key again.

### Restore and verify

At the combiner, save each release as a regular file with exactly 65 raw bytes and mode `0600`. The CLI rejects releases with any group or other permissions.

```sh
senuelo restore north/epoch/7 pinned two three restored
```

The command verifies the releases and the recovered key before creating `restored`. Check a known encrypted field, import the key into the intended epoch and remove the temporary files. Use fresh output paths in a trusted private directory. New files use mode `0600`. An interruption can leave an incomplete set or a private `.senuelo-*` staging file. Inspect and discard incomplete output before retrying. Deleting files does not erase backups or snapshots.

Anyone holding the restored key can read every field it protects. The two approvals apply only to recovery. Use [rotation](../../SPEC.md#74-rotation) to replace an exposed key.

## Install the fixed-count binary

The [CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) runs on macOS with Apple silicon or Intel and Linux on x86_64 or arm64. It supports only records written with `seal`. Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login` and run these commands in a new directory.

```sh
gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The installer checks the binary against the release’s `SHA256SUMS` and installs it as `~/.local/bin/senuelo` without `sudo`. If a different executable already exists there, the installer stops. Check the existing version and move it aside before retrying.

`demo` creates a fresh key in memory, encrypts a sample token with three decoys and prints `demo_8142` after opening the record. It writes no files.

If needed, add the first line below to your shell profile to keep the command on your `PATH`.

```sh
export PATH="$HOME/.local/bin:$PATH"
senuelo --version
senuelo --help
```

The [seat script](examples/seat.sh) uses three decoys with the fixed-count writer. To build the same tagged release with Cargo, run this command.

```sh
cargo install --locked --git https://github.com/Warkanlock/senuelo.git --tag cli-v1.0.0-alpha.1 senuelo-cli
```
