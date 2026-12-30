# senuelo

Encrypt a field from standard input and read it back in the terminal. The standalone CLI needs no Rust toolchain, application libraries or database.

## Install

The [CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) supports **v1 only** on macOS (Apple silicon or Intel) and Linux (x86_64 or arm64). For configurable decoys, [build from main](#build-from-source-instead). To install the v1 binary, sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login` and run these commands in a new directory.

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

### Build from source instead

To read and write both versions, install [Rust with Cargo](https://rustup.rs/) and run this from the root of a checkout of `main`.

```sh
cargo install --locked --path cmd/senuelo
export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
senuelo --help
```

Check that the help lists `seal-v2`. If the v1 installer is also on your path, use the full path to the Cargo binary. To build the tagged v1 release instead, run the following command.

```sh
cargo install --locked --git https://github.com/Warkanlock/senuelo.git --tag cli-v1.0.0-alpha.1 senuelo-cli
```

## Try a seat assignment

The file commands put the random reference (code word), lookup token and packed encrypted record in the same directory. This reveals their association. For application storage, use the [storage adapters](../../docs/rust-api.md).

The example creates a private temporary directory. The assignment is `B3`. You supply `C4`, `A2` and `D5` as [decoys](../../docs/decoys.md). The writer picks a random position for `B3` and encrypts each label with its role. The reader verifies all four entries before returning `B3`. The input files remain readable in the temporary directory.

```sh
work=$(mktemp -d) && (
    set -e
    cd "$work"
    printf C4 > one
    printf A2 > two
    printf D5 > three
    senuelo keygen key
    printf B3 | senuelo seal key booking/42/seat field one two three
    senuelo open key booking/42/seat field
)
```

The last command writes `B3` without a trailing newline. Inspect the raw [wire format v1](../../SPEC.md) files in `$work/field`. The [runnable script](examples/seat.sh) removes its temporary directory when it exits.

## Choose a decoy count

With the CLI from `main`, use the same working directory and two of the seat files to write **v2**. Each file adds one decoy.

```sh
(
    set -e
    cd "$work"
    printf B3 | senuelo seal-v2 key booking/42/seat field-v2 one two
    senuelo open key booking/42/seat field-v2
)
```

The result is still `B3`. The v2 record has three encrypted slots and occupies 893 bytes. Its header reveals the count. Choose one count for fields that should look alike. Adding a decoy costs 296 bytes and one more slot to encrypt and authenticate. See [wire format v2](../../SPEC.md#10-wire-format-v2).

## Exchange a field

Both writers read the field from standard input. Each field and decoy may contain 0 to 253 bytes, including any newlines. Use the same public UTF-8 context on both commands. It must contain 1 to 65,535 bytes and fit in one shell argument. Use the library for contexts containing a zero byte.

- `keygen KEYFILE` creates a new 32-byte key using the operating system random source. Keep it outside the field directory. The command rejects key files with group or other permissions.
- `seal KEYFILE CONTEXT DIR DECOY1 DECOY2 DECOY3` writes v1 with exactly three decoy files.
- `seal-v2 KEYFILE CONTEXT DIR DECOY [DECOY ...]` writes v2 with 1 through 255 decoy files. Three files still produce v2.
- `open KEYFILE CONTEXT DIR` chooses the reader from the record prefix, checks the lookup token and authenticates every slot before writing the field to standard output. Unknown formats and failed checks stop the command.

The command creates files with mode `0600` and the field directory with mode `0700`, subject to your umask. Use a trusted working directory. The files contain raw bytes.

| File | Bytes | Contents |
| --- | ---: | --- |
| `field/code` | 32 | Application reference |
| `field/token` | 32 | Lookup token |
| `field/record` | 1,188 | v1 header and four encrypted slots |
| `field-v2/record` | 597 to 75,781 | v2 header and one encrypted slot per candidate |

An existing key path or output directory stops creation. On failure, check the nonzero exit status and discard any incomplete output. File writes are separate operations.

## Recover a key with two custodians

The source CLI implements [R1](../../protocol/recovery.md). The downloadable v1 binary predates these commands. Build the checkout and rehearse with temporary keys on a Unix filesystem that supports hard links.

```sh
cargo build --locked -p senuelo-cli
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

```sh
senuelo restore north/epoch/7 pinned two three restored
```

The command verifies the releases and the recovered key before creating `restored`. Check a known encrypted field, import the key into the intended epoch and remove the temporary files. Use fresh output paths in a trusted private directory. New files use mode `0600`. An interruption can leave an incomplete set or a private `.senuelo-*` staging file. Inspect and discard incomplete output before retrying. Deleting files does not erase backups or snapshots.

Anyone holding the restored key can read every field it protects. The two approvals apply only to recovery. Use [rotation](../../SPEC.md#74-rotation) to replace an exposed key.
