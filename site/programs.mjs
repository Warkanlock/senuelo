// This list is the publication boundary for source examples from the repository.
import { execFileSync } from "node:child_process"
import { readFileSync, realpathSync } from "node:fs"
import { resolve } from "node:path"

function source(file) {
  const path = resolve("..", file)
  if (realpathSync(path) !== path) throw Error("Expected regular source file: " + file)
  return readFileSync(path, "utf8")
}

function rust(pkg, name, expected) {
  const args = ["run", "--locked", "--quiet", "-p", pkg, "--example", name]
  const output = execFileSync("cargo", args, {cwd: "..", encoding: "utf8"})
  // Never publish unexpected output from the build machine.
  if (output !== expected + "\n") throw Error("Unexpected output from " + name)
  return {
    command: ["cargo", ...args].join(" "), output: expected,
    source: source("crates/" + pkg + "/examples/" + name + ".rs")
  }
}

// Replace only the fixture blocks of the checked-in programs. Fail the build
// if a source edit moves a boundary or leaves a literal from another case.
function template(program, changes) {
  for (const [pattern, replacement] of changes) {
    const next = program.replace(pattern, replacement)
    if (next === program) throw Error("Missing example fixture: " + pattern)
    program = next
  }
  if (/12025550|pickup-phone|billing@example|email_ref|tenant\/8\/customer/.test(program)) {
    throw Error("Unconverted example fixture")
  }
  return program
}

export function templates({pickupExamples:pickup, quickstart, in_place}) {
  const context = [/tenant\/7\/order\/84\/pickup-phone/g, "@context@"]
  const value = [/\+12025550142/g, "@value@"]
  const decoys = [/let decoys: \[&\[u8\]; 3\] = \[[^;]+;/, "let decoys: [&[u8]; @count@] = [@bytes@];"]
  const database = [
    [/tenant\/7\/customer\/42\/billing-email/g, "@context@"],
    [/\bcustomers\b/g, "@table@"], [/\bemail_ref\b/g, "@column@"],
    [/\b42\b/g, "@id@"], [/billing@example\.org/g, "@value@"]
  ]
  return {
    packed: template(source("site/example.mjs").trim(), [context,value,[/const decoys = .+/, "const decoys = [@strings@]"]]),
    configurable: template(source("site/configurable.mjs").trim(), [context,value,[/const decoys = .+/, "const decoys = [@strings@]"]]),
    rows: template(source("site/rows.mjs").trim(), [
      ["warehouse/7/locker","@context@"],["const count = 2","const count = @count@"],
      [/const decoys = .+/, "const decoys = [@strings@]"], [/C01/g, "@value@"]
    ]),
    python: template(pickup.python, [context,value,[/decoys = \[.*\]/,"decoys = [@bytes@]"],["pickup.py","@name@.py"]]),
    rust: template(pickup.rust, [context,value,decoys]),
    c: template(pickup.c, [context,value,[/TEXT\("\+12025550173"\).*TEXT\("\+12025550191"\)/,"@texts@"]]),
    shell: template(pickup.cli, [context,value,[/    printf [^]*?> three/, `    set --
    for decoy in @words@; do
        file="decoy-$#"
        printf '%s' "$decoy" > "$file"
        set -- "$@" "$file"
    done`],["record one two three",'record "$@"']]),
    sqlite: template(quickstart.source, [...database,decoys,[/\bemail\b/g,"opened"]]),
    postgresql: template(source("crates/senuelo-postgres/examples/billing.rs"), [
      ...database, [/^\/\/! .+\n/, ""], [/&\[\s*b"orders@example[^]*?\],/,"&[@bytes@],"],
      ['println!("Verified the billing email after commit.");','println!("{}", String::from_utf8(recovered)?);'],
      [/\bemail\b/g, "input"]
    ]),
    buffer: template(in_place.source, [
      ["tenant/8/customer/42/email","@context@"],decoys,["billing@example.org","@value@"],
      ["mail@example.org","@second@"],[/\bbilling\b/g,"input"]
    ])
  }
}

export function programs() {
  const quickstart = rust("senuelo-sqlite", "quickstart", "Input  billing@example.org\nRead   billing@example.org")
  const pickupPhone = rust("senuelo", "pickup_phone", "+12025550142")
  return {
    pickupExamples: {
      output: pickupPhone.output,
      python: source("bindings/python/pickup.py"),
      rust: pickupPhone.source,
      cli: source("cmd/senuelo/examples/pickup.sh"),
      c: source("crates/senuelo-ffi/examples/pickup.c")
    },
    stores: rust("senuelo-recovery", "stores", "Custodians 2 and 3 restored the key and verified the original field."),
    field: rust("senuelo", "field", "Verified one field in a 1189-byte record."),
    in_place: rust("senuelo", "in_place", "Rejected empty context. Cleared all 1189 bytes.\nVerified two writes using one record buffer."),
    seat: rust("senuelo", "seat", "Verified one synthetic seat assignment."),
    quickstart,
    pickup: rust("senuelo-sqlite", "pickup", "Verified pickup lookup and rejected a different order context."),
    independent_stores: rust("senuelo-sqlite", "independent_stores", "Verified two independent stores and rejected both cross-store key swaps."),
    python: source("bindings/python/example.py"),
    cli: source("cmd/senuelo/examples/seat.sh")
  }
}
