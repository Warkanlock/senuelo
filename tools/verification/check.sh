#!/usr/bin/env bash
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd -P)
paper=
replay=false
while (($#)); do
    case "$1" in
        --paper) paper=${2:?provide a path to the proceedings PDF}; shift 2 ;;
        --replay) replay=true; shift ;;
        *) echo 'Usage: check.sh [--paper FILE] [--replay]' >&2; exit 2 ;;
    esac
done

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
# Container users need read access to files below the private work directory.
umask 022
mkdir "$work/input"
input="$work/input"
commit=70f68e09f4aa0d1fe3580190694d1bd256dcf590
source_url=https://github.com/Warkanlock/CifradoInformaci-nBrasca.git
GIT_TERMINAL_PROMPT=0 git clone --quiet --bare "$source_url" "$work/archive"

verify() {
    local digest
    digest=$(shasum -a 256 < "$1")
    if [[ ${digest%% *} != "$2" ]]; then
        echo "SHA-256 mismatch for $1" >&2
        exit 1
    fi
}

extract() {
    git -C "$work/archive" show "$commit:$1" > "$input/$2"
    verify "$input/$2" "$5"
    [[ $(git hash-object --no-filters "$input/$2") == "$3" ]]
    [[ $(wc -c < "$input/$2") -eq $4 ]]
    echo "Verified $1 ($4 bytes)"
}

extract README.md README.md bba0014a8ba463202c0bb3724bbaaa33ff7ebb2c 563 \
    0b6e73e557b74ac8b30f54d4bb2b248b19c972a8da4aa82a8f73704255204115
extract 'Desktop/Python Test/cifrado_informacion_metodotemporal-brasca.py' program.py \
    1031e6a17f3e422b4167a147075f1c51b67716c8 2513 \
    c21cf929d17a340ade2ba0b9790a9bc36dcf84c203536c8898e78e1503b91764
extract 'Desktop/Python Test/informacion_resultado_lorem.txt' transcript.txt \
    e14da02a5e5427dcf3aa319938a686e5611a04ee 20306 \
    83702dc1727c29d82cee04962c52e360f6da305f069825f24d28ad3129cd7d57

if [[ -n $paper ]]; then
    verify "$paper" 9dd05672192b92acd8add370033a9b07664641fa390500ce96fb81ee5a1637f5
    pdftotext -f 1794 -l 1794 -raw -enc UTF-8 "$paper" "$input/1782.txt"
    pdftotext -f 1795 -l 1795 -raw -enc UTF-8 "$paper" "$input/1783.txt"
else
    set -- --skip paper_
fi

root=$(cd "$here/../.." && pwd -P)
set -- test --offline --locked -p senuelo-verification --test transcript -- --ignored "$@"
if command -v cargo >/dev/null; then
    (cd "$root" && SENUELO_FIXTURES="$input" cargo "$@")
else
    docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
        --tmpfs /tmp:rw,exec,nosuid,nodev --user 65534:65534 -v "$input:/input:ro" \
        -v "$root/Cargo.toml:/workspace/Cargo.toml:ro" -v "$root/Cargo.lock:/workspace/Cargo.lock:ro" \
        -v "$root/tools:/workspace/tools:ro" -w /workspace \
        -e SENUELO_FIXTURES=/input -e CARGO_TARGET_DIR=/tmp/target -e CARGO_HOME=/tmp/cargo \
        rust:1.85.1-slim-bookworm@sha256:9f841bbe9e7d8e37ceb96ed907265a3a0df7f44e3737d0b100e7907a679acb36 \
        cargo "$@"
fi

if [[ -n $paper ]]; then
    head -n 23 "$input/1783.txt" | tr -d '\r\n' > "$work/block"
    verify "$work/block" aea1851031431f4eba924caea0c9b64754894dd078eed8787002c3856a6e05ce
fi

if [[ $replay == true ]]; then
    install -m 0644 "$here/replay.sh" "$input/replay.sh"
    python3 -m pip --disable-pip-version-check download --only-binary=:all: --no-deps \
        --python-version 27 --implementation cp --abi cp27mu --platform manylinux1_x86_64 \
        --dest "$work/wheels" --require-hashes -r "$here/wheels.txt"
    docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
        --platform linux/amd64 --user 65534:65534 --pids-limit 64 --memory 512m \
        --tmpfs /tmp:rw,exec,nosuid,nodev,size=256m,mode=1777 \
        -v "$work/wheels:/wheels:ro" -v "$input/program.py:/program.py:ro" \
        -v "$input/replay.sh:/replay.sh:ro" \
        -e HOME=/tmp -e MPLBACKEND=Agg -e OPENBLAS_NUM_THREADS=1 -e PYTHONDONTWRITEBYTECODE=1 \
        python:2.7.18-slim-buster@sha256:6c1ffdff499e29ea663e6e67c9b6b9a3b401d554d2c9f061f9a45344e3992363 sh /replay.sh
fi
