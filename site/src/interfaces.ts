import { useMemo } from "react"
import { contextFor, sampleDecoys, type Field } from "./demo"
import { recordBytes } from "./fixture"
import { runC, runPython } from "./commands"
import type { SnippetLanguage } from "./snippet"

type Native = "python" | "rust" | "shell" | "c" | "sqlite" | "postgresql" | "buffer"
type Template = Native | "packed" | "configurable" | "rows"
declare const SOURCE_TEMPLATES: Record<Template,string>
const templates = SOURCE_TEMPLATES

export type Example = {
  id:Native | "javascript", name:string, language:SnippetLanguage, label:string, source:string,
  title:string, summary:string, command:string, output:string, directory?:string
}

// Only repository fixtures can become executable text. Never interpolate a draft,
// recovered plaintext, live reference or browser key into a program or command.
function generate(field:Field, count:number) {
  const context = contextFor(field,field.id)
  const dynamicContext = contextFor(field,0).replace("/0/", '/${id}/')
  const [table,column] = field.column.split(".")
  const decoys = sampleDecoys(field,count)
  const {row,id,value,messageKey} = field
  const name = "sample_"+row
  const worker = field.worker.toLowerCase()
  if (![value,...decoys,field.extra(299)].every(item=>/^[a-zA-Z0-9@+_.-]+$/.test(item))) {
    throw Error("Unsafe example literal")
  }
  const strings = decoys.map(d=>`"${d}"`).join(", ")
  const slots:Record<string,string|number> = {
    context, table, column, id, value, name, count, strings, second:field.extra(299),
    words:decoys.join(" "), bytes:decoys.map(d=>`b"${d}"`).join(", "),
    texts:decoys.map(d=>`TEXT("${d}")`).join(", ")
  }
  function fill(template:Template) {
    return templates[template].replace(/@(\w+)@/g,(_,key:string)=>{
      if (!Object.hasOwn(slots,key)) throw Error("Unknown example placeholder")
      return String(slots[key])
    })
  }
  function js(kind:string, source:string) {
    const label = name+"_"+kind+".mjs"
    return {label, source, command:"node "+label}
  }
  const separate = js("rows",`import { generateKey, encrypt, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "${context}"
const decoys = [${strings}]
const { reference, rows } = encrypt(key, field, "${value}", decoys)

console.log(recover(key, field, reference, decoys.length, rows))`)
  const lookup = js("lookup",`import { generateKey, sealV2, lookupV2, openV2 } from "./senuelo.mjs"

const key = generateKey()
const field = id => \`${dynamicContext}\`
const decoys = [${strings}]
const { reference, token, record } = sealV2(key, field(${id}), "${value}", decoys)

const index = bytes => Buffer.from(bytes).toString("hex")
const ${table} = new Map([[${id}, { ${column}: reference }]])
const records = new Map([[index(token), record]])
const job = { ${messageKey}: ${id} }

// The ${worker} has authorized this job.
const row = ${table}.get(job.${messageKey})
if (!row) throw new Error("Field operation failed")
const context = field(job.${messageKey})
const search = lookupV2(key, context, row.${column})
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(openV2(key, context, row.${column}, saved))`)

  function rust(kind:"rust"|"sqlite"|"postgresql"|"buffer", pkg:string) {
    const stem = name+"_"+kind
    return {
      label:stem+".rs", source:fill(kind), directory:"crates/"+pkg+"/examples/",
      command:`cargo run --locked --quiet -p ${pkg} --example ${stem}`
    }
  }
  const size = recordBytes(count+1)
  const buffer:Example = {
    id:"buffer", name:"In place", language:"rust", ...rust("buffer","senuelo"),
    title:"Reuse a record buffer",
    summary:`The record needs ${size.toLocaleString("en-US")} bytes. A rejected write clears the buffer. Reload the input before retrying.`,
    output:`Rejected empty context. Cleared all ${size} bytes.\nVerified two writes using one record buffer.`
  }
  const examples:Example[] = [
    {
      id:"javascript", name:"JavaScript", language:"javascript", ...js("packed",fill("packed")), output:value,
      title:"Recover the "+field.name.toLowerCase(),
      summary:"Save both files together. Run the example with Node.js 22 or later. The "+worker+" checks the entire record before returning the original."
    },
    {
      id:"python", name:"Python", language:"python", label:name+".py", source:fill("python"), output:value,
      title:"Use the Python binding", command:runPython(name+".py"),
      summary:"Use Python 3.11 or later on Linux or macOS. The script loads the native library through ctypes."
    },
    {
      id:"rust", name:"Rust", language:"rust", ...rust("rust","senuelo"), output:value,
      title:"Encrypt the "+field.name.toLowerCase()+" in Rust",
      summary:"Open the record in memory with the same field name, key and reference."
    },
    {
      id:"shell", name:"Shell", language:"bash", label:name+".sh", source:fill("shell"), output:value,
      title:"Run the CLI from a shell", command:`PATH="$HOME/.local/bin:$PATH" sh ${name}.sh`,
      summary:"On macOS or Linux, the script writes one file per decoy and removes the temporary directory on exit."
    },
    {
      id:"c", name:"C", language:"c", label:name+".c", source:fill("c"), output:value,
      title:"Link the C library", command:runC(name+".c"),
      summary:"Use a C11 compiler on Linux or macOS. Check each return code before reading the output buffer."
    },
    {
      id:"sqlite", name:"SQLite", language:"rust", ...rust("sqlite","senuelo-sqlite"),
      title:"Read from SQLite", output:`Input  ${value}\nRead   ${value}`,
      summary:`Install a C compiler. The Rust adapter reads ${field.column} and the encrypted record in one transaction in an in-memory database.`
    },
    {
      id:"postgresql", name:"PostgreSQL", language:"rust", ...rust("postgresql","senuelo-postgres"),
      title:"Read from PostgreSQL", output:value,
      summary:`Set SENUELO_POSTGRES_URL to a disposable database on a loopback IP. Both queries use one repeatable read transaction.`
    }
  ]
  return {examples, buffer, separate, lookup, rows:js("table",fill("rows")), configurable:js("count",fill("configurable")), size}
}

export function usePrograms(field:Field,count:number) {
  return useMemo(()=>generate(field,count),[field,count])
}
