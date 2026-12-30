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

// The landing page shows just the read transaction from each adapter example.
function readTransaction(program) {
  const transaction = program.match(/^    let (?:mut )?read = db[\s\S]*?^    read\.commit\(\)\?;/m)
  if (!transaction) throw Error("Expected a complete read transaction")
  return transaction[0].replace(/^    /gm, "")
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
    billing: readTransaction(source("crates/senuelo-postgres/examples/billing.rs")),
    sqlite: readTransaction(quickstart.source),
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
