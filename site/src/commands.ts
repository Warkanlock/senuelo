export const installCLI = `gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo`

// Run from a checkout of main. Both bindings load the library built by Cargo.
export const runPython = `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
python3 -B bindings/python/demo_token.py \\
  "$lib/libsenuelo_ffi.$ext"`

export const runC = `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
cc -std=c11 -Icrates/senuelo-ffi/include \\
  crates/senuelo-ffi/examples/token.c \\
  -L"$lib" -Wl,-rpath,"$(cd "$lib" && pwd)" \\
  -lsenuelo_ffi -o "$lib/token"
"$lib/token"`
