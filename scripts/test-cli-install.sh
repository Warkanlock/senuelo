#!/bin/sh
# Run the actual installer against local release assets without network access.
set -eu
cd "$(dirname "$0")/.."
bin=${1:?Pass a built senuelo binary}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export HOME="$work/test user" PATH="$work:$PATH"
asset=senuelo-$(uname -s)-$(uname -m)
cp "$bin" "$work/$asset"
(cd "$work" && shasum -a 256 "$asset" > SHA256SUMS)
cat > "$work/gh" <<'GH'
#!/bin/sh
set -eu
name=senuelo-$(uname -s)-$(uname -m)
test "$*" = "release download $CLI_TAG -R Warkanlock/senuelo -p $name -p SHA256SUMS -D ${11}"
cp "$(dirname "$0")/$name" "$(dirname "$0")/SHA256SUMS" "${11}/"
GH
chmod +x "$work/gh"
CLI_TAG=cli-v$("$bin" --version | cut -d' ' -f2)
export CLI_TAG

install_cli() { sh cmd/senuelo/install-senuelo.sh; }
reject_install() {
    if install_cli >"$work/log" 2>&1; then
        echo 'Unexpected install success' >&2
        exit 1
    fi
    grep -q "$1" "$work/log" || { cat "$work/log" >&2; exit 1; }
}

dest=$HOME/.local/bin/senuelo
printf bad >> "$work/$asset"
reject_install 'Checksum mismatch'
test ! -e "$dest"
cp "$bin" "$work/$asset"
ln -s "$work/missing" "$dest"
reject_install 'Move the existing'
test -L "$dest"
test ! -e "$work/missing"
rm "$dest"
printf keep > "$dest"
reject_install 'Move the existing'
test "$(cat "$dest")" = keep
rm "$dest"
install_cli
install_cli
cmp "$bin" "$dest"
test "$("$dest" demo)" = demo_8142
export PATH="$HOME/.local/bin:$PATH"
sh cmd/senuelo/examples/seat.sh > "$work/output"
printf B3 | cmp - "$work/output"
sh cmd/senuelo/examples/recovery.sh > "$work/output"
printf B3 | cmp - "$work/output"
"$dest" keygen "$work/key"
printf %s alex@example.invalid | "$dest" spawn "$work/key" customer/42/email "$work/field" 2 email
"$dest" open "$work/key" customer/42/email "$work/field" > "$work/output"
printf %s alex@example.invalid | cmp - "$work/output"
test -z "$(find "$HOME/.local/bin" -name '.senuelo.*' -print)"
echo "Verified CLI installation and round trips for $asset"
