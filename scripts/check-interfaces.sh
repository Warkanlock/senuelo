#!/usr/bin/env bash
# Check the native examples and their exact output on Linux and macOS.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

cargo build --locked -p senuelo-ffi
target=$(cargo metadata --locked --format-version 1 --no-deps |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["target_directory"])')
suffix=so
if [[ $(uname -s) == Darwin ]]; then
    suffix=dylib
fi
lib="$target/debug/libsenuelo_ffi.$suffix"

# All four native examples must recover the same pickup number as example.mjs.
printf '+12025550142\n' > "$work/expected"
cargo run --locked --quiet -p senuelo --example pickup_phone | cmp - "$work/expected"
"${CC:-cc}" -std=c11 -Wall -Wextra -Wpedantic -Werror \
    -Icrates/senuelo-ffi/include crates/senuelo-ffi/examples/pickup.c \
    -L"$target/debug" -Wl,-rpath,"$target/debug" -lsenuelo_ffi -o "$work/pickup"
"$work/pickup" | cmp - "$work/expected"
python3 -B -Werror bindings/python/pickup.py "$lib" | cmp - "$work/expected"

python3 -B bindings/python/test_senuelo.py "$lib"
python3 -B bindings/python/example.py "$lib" > "$work/example"
printf 'Verified a 1,189-byte record.\n' | cmp - "$work/example"

cargo install --locked --path cmd/senuelo --root "$work"
printf 'demo_8142\n' > "$work/demo-expected"
"$work/bin/senuelo" demo | cmp - "$work/demo-expected"
./scripts/test-cli-install.sh "$work/bin/senuelo"
PATH="$work/bin:$PATH" sh cmd/senuelo/examples/pickup.sh | cmp - "$work/expected"
PATH="$work/bin:$PATH" sh cmd/senuelo/examples/seat.sh > "$work/seat"
printf B3 | cmp - "$work/seat"
PATH="$work/bin:$PATH" sh cmd/senuelo/examples/recovery.sh > "$work/restored"
printf B3 | cmp - "$work/restored"
python3 -B bindings/python/test_cli.py "$lib" "$work/bin/senuelo"
