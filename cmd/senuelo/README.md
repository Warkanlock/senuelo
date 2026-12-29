# senuelo

Seal one synthetic field and read it back from the shell. Use the three output files to check that another implementation can read [wire format v1](../../SPEC.md).

**Use test data only.** The directory links a code word to its encrypted record. In a service, use the [library and storage adapters](../../docs/rust-api.md) to keep the two apart.

## Install

On Unix, run this from the root of a checkout of `main` with Rust and Cargo installed.

```sh
cargo install --locked --path cmd/senuelo
```

## Try a seat assignment

Use a fresh private directory. Each decoy file contains one alternative seat.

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

The last command writes `B3` without a trailing newline. Inspect the raw files in `$work/field`. The [runnable script](examples/seat.sh) removes its temporary directory when it exits.

## Exchange a field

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
