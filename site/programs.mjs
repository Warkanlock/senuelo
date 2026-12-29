// This list is the publication boundary for source examples from the private repository.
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

export function programs() {
  return {
    field: rust("senuelo", "field", "Verified one field in a 1188-byte record."),
    in_place: rust("senuelo", "in_place", "Rejected empty context. Cleared all 1188 bytes.\nVerified two writes using one record buffer."),
    seat: rust("senuelo", "seat", "Verified one synthetic seat assignment."),
    quickstart: rust("senuelo-sqlite", "quickstart", "Input  billing@example.org\nRead   billing@example.org"),
    pickup: rust("senuelo-sqlite", "pickup", "Verified pickup lookup and rejected a different order context."),
    python: source("bindings/python/example.py"),
    cli: source("cmd/senuelo/examples/seat.sh")
  }
}
