export const repo = "https://github.com/Warkanlock/senuelo"
// Keep the JavaScript visible and selectable between the two shell lines.
export const runNode = {
  before:"curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs &&\nnode --input-type=module <<'JS'\n",
  after:"\nJS"
}
export const cloneSource = `git clone --branch main ${repo}.git\ncd senuelo`
const core = `cargo add --git ${repo}.git --branch main senuelo`
export const addCrate = {
  rust: core,
  sqlite: core + " senuelo-sqlite",
  postgresql: core + " senuelo-postgres"
}

export const buildCLI = (file:string) => `cargo install --locked --path cmd/senuelo
export PATH="\${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
sh ${file}`

export const cliTag = "cli-v1.0.0-alpha.2"
export const installCLI = `gh release download ${cliTag} -R Warkanlock/senuelo -p install-senuelo.sh &&
  sh install-senuelo.sh &&
  "$HOME/.local/bin/senuelo" demo`

// Run from a checkout of main. Both bindings load the library built by Cargo.
export const runPython = (file:string) => `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
ext=so
if [ "$(uname)" = Darwin ]; then
  ext=dylib
fi
PYTHONPATH=bindings/python python3 -B ${file} \\
  "$lib/libsenuelo_ffi.$ext"`

export const runC = (file:string) => `cargo build --locked -p senuelo-ffi
lib="\${CARGO_TARGET_DIR:-target}/debug"
cc -std=c11 -Icrates/senuelo-ffi/include \\
  ${file} \\
  -L"$lib" -Wl,-rpath,"$(cd "$lib" && pwd)" \\
  -lsenuelo_ffi -o "$lib/${file}.out"
"$lib/${file}.out"`
