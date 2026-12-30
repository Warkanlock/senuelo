# Use Señuelo from the terminal

The standalone `senuelo` command works on macOS (Apple silicon or Intel) and Linux (x86_64 or arm64). You can run it without a checkout, Rust, an application library or a database.

The prebuilt CLI supports v1. For configurable decoys or the [key recovery drill](Key-management.md#recover-a-lost-master-key), [install from main](#install-from-main).

## Install the CLI

Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login`. Start in a new directory.

```sh
gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo
```

The installer verifies the binary against `SHA256SUMS` from the [CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1). It installs `~/.local/bin/senuelo` without `sudo` and leaves a different existing executable untouched.

The demo creates a fresh key, encrypts a sample token with the [three decoys required by v1](Choosing-decoys.md), opens it and prints `demo_8142`. Everything stays in memory.

If your shell cannot find `senuelo`, add `~/.local/bin` to your search path. Put the first line in your shell profile to keep it after restarting the terminal.

```sh
export PATH="$HOME/.local/bin:$PATH"
senuelo --version
senuelo --help
```

## Write and read one field

Use fictional values for this exercise. The file commands keep the random reference (the code word), lookup token and encrypted record in one directory. This makes the group visible. The original seat and all three [decoys](Choosing-decoys.md#what-a-decoy-does) have encrypted roles inside the record. For application storage, follow the [database guide](Storage.md).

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
senuelo --help
```

Look for `seal-v2`, `backup`, `release` and `restore`. Follow the [CLI walkthrough](https://github.com/Warkanlock/senuelo/tree/main/cmd/senuelo#recover-a-key-with-two-custodians) to back up and restore a key.

[Check the v1 and v2 fixtures](Integration-checks.md#build-the-offline-protocol-kit) · [How it works](How-it-works.md)

## Choose the count

Use the [source build](#install-from-main) for v2. The prebuilt CLI release only supports v1. Check `senuelo --help` for `seal-v2`. Each file after the destination directory supplies one decoy, from 1 through 255. This example encrypts a seat with two alternatives. It prints `B3` and checks the 893-byte record.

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

`open` selects the version from the record. Use `seal` with exactly three files when a v1 reader needs to open the result. [Compare the measured costs](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) before choosing a count.
