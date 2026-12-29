#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."

crate=crates/senuelo-ffi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

cargo build --locked -p senuelo-ffi
libdir=$(cargo metadata --locked --format-version 1 --no-deps |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["target_directory"])')/debug

# Translate fixture bytes to C literals without deriving any expected results.
python3 - vectors/v1.json >"$work/cases.inc" <<'PY'
import json, sys

with open(sys.argv[1], encoding="utf-8") as source:
    vectors = json.load(source)
assert vectors["version"] == 1 and vectors["cases"]
for case in vectors["cases"]:
    print("{")
    for name in ("key", "context", "code", "token", "record", "value"):
        data = bytes.fromhex(case[name])
        literal = "".join(f"\\x{byte:02x}" for byte in data)
        print(f'    .{name} = {{ (const uint8_t *)"{literal}", {len(data)} }},')
    print("},")
PY

for source in examples/roundtrip.c tests/conformance.c; do
    "${CC:-cc}" -std=c11 -Wall -Wextra -Wpedantic -Werror \
        -I"$crate/include" -I"$work" "$crate/$source" \
        -L"$libdir" -Wl,-rpath,"$libdir" -lsenuelo_ffi -o "$work/check"
    "$work/check"
done
