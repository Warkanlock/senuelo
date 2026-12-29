#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "$(uname -s)" in
    Darwin) suffix=dylib ;;
    Linux) suffix=so ;;
    *) echo 'This check supports macOS and Linux.' >&2; exit 2 ;;
esac

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1 CARGO_PROFILE_RELEASE_STRIP=symbols
rustc -Vv
cargo fetch --locked
for dir in first second; do
    CARGO_TARGET_DIR="$work/$dir" cargo build --quiet --frozen --release -p senuelo-ffi
done
for file in libsenuelo_ffi.a "libsenuelo_ffi.$suffix"; do
    cmp "$work/first/release/$file" "$work/second/release/$file"
    (cd "$work/first/release" && shasum -a 256 "$file")
done
