#!/usr/bin/env bash
# Check the commands and exact output shown in the guide on Linux and macOS.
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
python3 -B bindings/python/test_senuelo.py "$lib"
python3 -B bindings/python/example.py "$lib" > "$work/example"
printf 'Verified a 1,188-byte record.\n' | cmp - "$work/example"

cargo install --locked --path cmd/senuelo --root "$work"
PATH="$work/bin:$PATH" sh cmd/senuelo/examples/seat.sh > "$work/seat"
printf B3 | cmp - "$work/seat"
python3 -B bindings/python/test_cli.py "$lib" "$work/bin/senuelo"
