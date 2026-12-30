import type { programs, SnippetLanguage } from "./snippet"
import { installCLI, runC, runPython } from "./commands"

declare const EXAMPLE: string
declare const INTERFACE_EXAMPLES: Pick<typeof programs, "pickupExamples" | "sqlite" | "billing"> & {sqliteOutput:string}
const {pickupExamples, sqlite, billing, sqliteOutput} = INTERFACE_EXAMPLES
export const phoneOutput = pickupExamples.output

export type Example = {
  id:"javascript" | "python" | "rust" | "shell" | "c" | "sqlite" | "postgresql",
  name:string, language:SnippetLanguage, label:string, source:string,
  title:string, summary:string, command?:string, output?:string
}

export const examples = [
  {
    id:"javascript", name:"JavaScript", language:"javascript", label:"example.mjs", source:EXAMPLE,
    title:"Recover the phone number for order 84",
    summary:"Save both files in one folder. Run the example with Node.js 22 or later. It encrypts four fictional numbers and returns the one assigned to the order."
  },
  {
    id:"python", name:"Python", language:"python", label:"pickup.py", source:pickupExamples.python,
    title:"Use the Python binding",
    summary:"Use Python 3.11 or later on Linux or macOS. Pass the native library path to the script to recover the pickup number through ctypes.",
    command:runPython
  },
  {
    id:"rust", name:"Rust", language:"rust", label:"pickup_phone.rs", source:pickupExamples.rust,
    title:"Encrypt the pickup number in Rust",
    summary:"Seal the phone number with three decoys, then open the record for order 84. The core crate runs in memory.",
    command:"cargo run --locked --quiet -p senuelo --example pickup_phone"
  },
  {
    id:"shell", name:"Shell", language:"bash", label:"pickup.sh", source:pickupExamples.cli,
    title:"Install the CLI and run the pickup script",
    summary:"Install Rust with Cargo on macOS or Linux. The script encrypts a pickup number with three decoys and reads it back using a temporary key.",
    command:installCLI
  },
  {
    id:"c", name:"C", language:"c", label:"pickup.c", source:pickupExamples.c,
    title:"Link the C library",
    summary:"Compile with a C11 compiler on Linux or macOS. The caller provides the buffers. Check each return code before reading the output.",
    command:runC
  },
  {
    id:"sqlite", name:"SQLite", language:"rust", label:"quickstart.rs · Read transaction", source:sqlite,
    title:"Read from SQLite",
    summary:"The Rust adapter stores a billing email in an in-memory database. This excerpt reads the reference and the encrypted record in one transaction.",
    command:"cargo run --locked -p senuelo-sqlite --example quickstart", output:sqliteOutput
  },
  {
    id:"postgresql", name:"PostgreSQL", language:"rust", label:"billing.rs · Read transaction", source:billing,
    title:"Read from PostgreSQL",
    summary:"Set SENUELO_POSTGRES_URL to a disposable local database. This Rust excerpt uses a repeatable read transaction so both queries see the same snapshot.",
    command:"cargo run --locked -p senuelo-postgres --example billing", output:"Verified the billing email after commit."
  }
] satisfies Example[]
