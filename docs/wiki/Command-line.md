# Use Señuelo from the terminal

[Install the CLI](#install-the-cli) to generate decoys or supply 1 to 255 decoy files. The same command reads older fixed-count records and supports [key recovery](Key-management.md#recover-a-lost-master-key).

## Install the CLI

The [standalone download](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.2) runs on macOS (Apple silicon or Intel) and Linux (arm64 or x86_64). You can also [build from source](#install-from-main).

The installer verifies the binary against `SHA256SUMS` and writes `~/.local/bin/senuelo` without `sudo`. Already have the CLI? [Check the existing installation](#check-an-existing-installation) first.

Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. Start in a new directory.

```sh
gh release download cli-v1.0.0-alpha.2 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

### Verify the download

The in-memory demo prints `demo_8142`. The [order 84 script](Examples.md#shell) is a separate test and prints `+12025550142`. Put the download first on your shell’s search path and check that `--version` reports `1.0.0-alpha.2`.

```sh
export PATH="$HOME/.local/bin:$PATH"
senuelo --version
senuelo --help
```

Look for `spawn`, `seal-v2`, `backup`, `release` and `restore`. Follow the [CLI walkthrough](https://github.com/Warkanlock/senuelo/tree/main/cmd/senuelo#recover-a-key-with-two-custodians) to back up and restore a key.

### Check an existing installation

Run `command -v senuelo` to see which copy the shell will use. Run `"$HOME/.local/bin/senuelo" --version` to check the standalone copy. If the expected version is already there, run its `demo` command.

To upgrade, move the old executable to an unused backup path and rerun the installer in a fresh folder. It refuses to replace a different file. Keep the backup until the new binary passes the version and demo checks.

## Generate decoys automatically

Pass the real value on standard input. In a new directory, run these commands with a temporary key.

```sh
senuelo keygen key
printf '%s' +12025550142 | senuelo spawn key shop/15/phone field 3 phone
senuelo open key shop/15/phone field
```

The command creates a field directory with the reference, lookup token and encrypted record. The reader returns the original phone number. Omit `3 phone` to generate three opaque strings. The [profile guide](Choosing-decoys.md#generate-the-values) covers email, phone and opaque decoys.

## Choose the count

Give `seal-v2` one file per decoy after the destination directory. It accepts 1 to 255 files. This example encrypts a seat with two alternatives. It prints `B3` and checks the 893-byte record.

```sh
(
    set -eu
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    senuelo keygen key
    printf C4 > one
    printf A2 > two
    printf B3 | senuelo seal-v2 key booking/42/seat field one two
    test "$(wc -c < field/record)" -eq 893
    senuelo open key booking/42/seat field
)
```

`open` selects the version from the record. Use `seal` with exactly three files when a fixed-count reader needs to open the result. [Compare the measured costs](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) before choosing a count.

The example keeps its temporary key, decoy files and output in one private directory for one run. Store persistent keys outside the data store. Each field value and decoy can hold up to 253 bytes.

## Write and read one field

Use `seal` for compatibility with fixed-count readers. The file commands keep the random reference (the code word), lookup token and encrypted record in one directory. This makes the group visible. The original seat and all three [decoys](Choosing-decoys.md#what-a-decoy-does) have encrypted roles inside the record. For application storage, follow the [database guide](Storage.md).

The seat is `B3`. The three other seats are decoys. Both operations use the same public UTF-8 context, `booking/42/seat`.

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

Expect exactly `B3` on standard output, with no trailing newline. Each input can contain up to 253 bytes. A newline counts as a byte.

```mermaid
flowchart TB
    Seat["B3 on standard input"] --> Seal["senuelo seal"]
    Seats["Decoy files one, two, three"] --> Seal
    Seal --> Files["field/code, field/token, field/record"]
    Files --> Read["senuelo open"]
    Read --> Result["B3 on standard output"]
```

`keygen` creates a private 32-byte key file. `seal` creates three binary files in `$work/field`. The code word and token each occupy 32 bytes. The record occupies 1,188 bytes. `open` checks the token and authenticates all four slots before writing the seat.

The temporary directory also contains your key and the three input files in plaintext. Keep it private and remove it after the exercise. For persistent data, [store the key separately](Key-management.md). The command refuses to overwrite an existing key or field directory. Use a fresh directory to repeat the example.

## Install from main

To build the development version yourself, install [Rust](https://rustup.rs/) and a C compiler. Run these commands on Unix.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo install --locked --path cmd/senuelo
```

If you already have a checkout of `main`, run the final command from its root. Check the executable you just installed, especially if the standalone CLI is also on your `PATH`.

```sh
export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
senuelo --version
senuelo --help
```

[Check the protocol fixtures](Integration-checks.md#build-the-offline-protocol-kit) · [How it works](How-it-works.md)
