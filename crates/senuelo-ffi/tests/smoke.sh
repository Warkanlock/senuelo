#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

target=$(cargo metadata --locked --format-version 1 --no-deps |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["target_directory"])')

# Translate fixture bytes to C literals without deriving any expected results.
for version in 1 2; do
    python3 - "$version" >"$work/cases-v$version.inc" <<'PY'
import json, sys

version = int(sys.argv[1])
with open(f"tests/v{version}.json", encoding="utf-8") as source:
    vectors = json.load(source)
assert vectors["version"] == version and vectors["cases"]
for case in vectors["cases"]:
    print("{")
    for name in ("key", "context", "code", "token", "record", "value"):
        data = bytes.fromhex(case[name])
        literal = "".join(f"\\x{byte:02x}" for byte in data)
        print(f'    .{name} = {{ (const uint8_t *)"{literal}", {len(data)} }},')
    print("},")
PY
done

run_checks() {
    local libdir="$target/$1" source
    for source in examples/roundtrip.c tests/conformance.c; do
        "${CC:-cc}" -std=c11 -Wall -Wextra -Wpedantic -Werror \
            -Iinclude -I"$work" "$source" \
            -L"$libdir" -Wl,-rpath,"$libdir" -lsenuelo_ffi -o "$work/check"
        "$work/check"
    done
}

cargo build --locked -p senuelo-ffi
run_checks debug
cargo build --locked --release -p senuelo-ffi
run_checks release
