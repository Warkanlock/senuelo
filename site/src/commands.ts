export const repo = "https://github.com/Warkanlock/senuelo"
export const cloneSource = `git clone --branch main ${repo}.git\ncd senuelo`
const core = `cargo add --git ${repo}.git --branch main senuelo`
export const addCrate = {
  rust: core,
  sqlite: core + " senuelo-sqlite",
  postgresql: core + " senuelo-postgres"
}

export const installCLI = `cargo install --locked --path cmd/senuelo
export PATH="\${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
sh cmd/senuelo/examples/pickup.sh`

export const installFixedCLI = `gh release download cli-v1.0.0-alpha.1 -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo`

// Run from a checkout of main. Both bindings load the library built by Cargo.
export const runPython = `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
python3 -B bindings/python/pickup.py \\
  "$lib/libsenuelo_ffi.$ext"`

export const runC = `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
cc -std=c11 -Icrates/senuelo-ffi/include \\
  crates/senuelo-ffi/examples/pickup.c \\
  -L"$lib" -Wl,-rpath,"$(cd "$lib" && pwd)" \\
  -lsenuelo_ffi -o "$lib/pickup"
"$lib/pickup"`
