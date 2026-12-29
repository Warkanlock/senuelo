#!/bin/sh
# Install one private release for the current user. No system changes or shell profile edits.
set -eu
umask 077

tag=cli-v1.0.0-alpha.1
platform=$(uname -s)-$(uname -m)
case "$platform" in
    Darwin-arm64|Darwin-x86_64|Linux-aarch64|Linux-x86_64) ;;
    *) echo "No prebuilt Señuelo CLI for $platform." >&2; exit 1 ;;
esac
command -v gh >/dev/null || { echo "Install GitHub CLI and run gh auth login first." >&2; exit 1; }

asset=senuelo-$platform
dir=${HOME:?}/.local/bin
dest=$dir/senuelo
mkdir -p "$dir"
work=$(mktemp -d "$dir/.senuelo.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
trap 'exit 1' HUP INT TERM
gh release download "$tag" -R Warkanlock/senuelo -p "$asset" -p SHA256SUMS -D "$work"

expected=$(awk -v file="$asset" '$2 == file {print $1}' "$work/SHA256SUMS")
if command -v sha256sum >/dev/null; then
    actual=$(sha256sum < "$work/$asset")
else
    actual=$(shasum -a 256 < "$work/$asset")
fi
if [ -z "$expected" ] || [ "${actual%% *}" != "$expected" ]; then
    echo "Checksum mismatch for $asset. Nothing was installed." >&2
    exit 1
fi

# Stage on the same filesystem. Publish only complete bytes and never replace an existing path.
if [ -e "$dest" ] || [ -L "$dest" ]; then
    if [ -L "$dest" ] || [ ! -f "$dest" ] || [ ! -x "$dest" ] || ! cmp -s "$work/$asset" "$dest"; then
        echo "Move the existing $dest before installing Señuelo." >&2
        exit 1
    fi
else
    chmod 755 "$work/$asset"
    ln "$work/$asset" "$dest"
fi
printf 'Señuelo CLI %s is ready at %s\n' "${tag#cli-v}" "$dest"
case ":${PATH:-}:" in
    *":$dir:"*) ;;
    *) echo 'Add ~/.local/bin to PATH to run senuelo from any directory.' ;;
esac
