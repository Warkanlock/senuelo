# Encrypt a seat number on Unix

Use the `senuelo` command to exchange a synthetic field between implementations. The output directory links the code word to the record, so use test data only. For application storage, follow the [database guide](Storage.md).

## Install from main

Install [Rust](https://rustup.rs/) and a C compiler. With access to the private repository, run these commands on Unix.

```sh
git clone --branch main https://github.com/Warkanlock/senuelo.git
cd senuelo
cargo install --locked --path cmd/senuelo
```

If you already have a checkout of `main`, run the final command from its root. Make sure Cargo’s binary directory is on your `PATH`.

## Write and read one field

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

Keep the key file accessible only to its owner. The command refuses to overwrite an existing key or field directory. Use a fresh directory to repeat the example.

[Check the v1 fixtures](Integration-checks.md#build-the-offline-protocol-kit) · [How it works](How-it-works.md)
