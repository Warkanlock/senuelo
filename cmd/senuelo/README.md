# senuelo

Encrypt a field from standard input and read it back in the terminal. The standalone CLI needs no Rust toolchain, application libraries or database.

## Install

The [private CLI prerelease](https://github.com/Warkanlock/senuelo/releases/tag/cli-v1.0.0-alpha.1) supports macOS (Apple silicon or Intel) and Linux (x86_64 or arm64). Sign in to [GitHub CLI](https://cli.github.com/) with `gh auth login` using an account with read access to `Warkanlock/senuelo`. Run these commands in a new directory.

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

With Git credentials for the private repository and [Rust with Cargo](https://rustup.rs/), install the tagged CLI directly.

```sh
CARGO_NET_GIT_FETCH_WITH_CLI=true cargo install --locked --git https://github.com/Warkanlock/senuelo.git --tag cli-v1.0.0-alpha.1 senuelo-cli
```

To build the development version, run this from the root of a checkout of `main`.

```sh
cargo install --locked --path cmd/senuelo
```

## Try a seat assignment

**Use test data only.** The file commands put the code word and encrypted record in the same directory, which reveals their association. For application storage, keep them separate with the [storage adapters](../../docs/rust-api.md).

The example creates a private temporary directory. Each decoy file contains one alternative seat.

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

## Exchange a field

[Wire format v1](../../SPEC.md#95-versioning) requires exactly three decoy files. A different count requires a new wire version.

- `keygen KEYFILE` creates a new 32-byte key using the operating system random source. Keep it outside the field directory. The command rejects key files with group or other permissions.
- `seal KEYFILE CONTEXT DIR DECOY1 DECOY2 DECOY3` reads the field from standard input. Each input may contain 0 to 253 bytes, including any newlines. Use the same public UTF-8 context on both commands. It must contain 1 to 65,535 bytes and fit in one shell argument. Use the library for contexts containing a zero byte.
- `open KEYFILE CONTEXT DIR` checks the lookup token and authenticates all four slots before writing the field to standard output.

The command creates files with mode `0600` and the field directory with mode `0700`, subject to your umask. Use a trusted working directory. The files contain raw bytes.

| File | Bytes | Contents |
| --- | ---: | --- |
| `field/code` | 32 | Application reference |
| `field/token` | 32 | Lookup token |
| `field/record` | 1,188 | Header and four encrypted slots |

An existing key path or output directory stops creation. On failure, check the nonzero exit status and discard any incomplete output. File writes are separate operations.
