import { useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { Button } from "./ui/button"

type RustExample = "field" | "in_place" | "seat" | "quickstart" | "pickup"
declare const PROGRAMS: Record<RustExample, {command: string, output: string, source: string}> &
  {cli: string, python: string}

export const programs = PROGRAMS

export function Snippet({label, code}: {label: string, code: string}) {
  const ref = useRef<HTMLElement>(null)
  const [status, setStatus] = useState("")
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setStatus("Copied")
    } catch {
      if (ref.current) window.getSelection()?.selectAllChildren(ref.current)
      setStatus("Use the copy shortcut")
    }
  }
  return <div className="snippet">
    <div><span>{label}</span>
      <Button variant="ghost" type="button" onClick={copy} aria-label={"Copy code (" + label + ")"}>
        <span role="status">{status || "Copy"}</span>
        {status === "Copied" ? <Check size={15}/> : <Copy size={15}/>}
      </Button>
    </div>
    <pre tabIndex={0}><code ref={ref}>{code}</code></pre>
  </div>
}

export function RustProgram({name}: {name: RustExample}) {
  const example = programs[name]
  return <>
    <Snippet label="Run from the repository root" code={example.command}/>
    <samp>{example.output}</samp>
    <details><summary>View {name}.rs</summary>
      <Snippet label={name+".rs"} code={example.source}/>
    </details>
  </>
}
