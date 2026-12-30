import { useMemo, useRef, useState, type ReactNode } from "react"
import { CheckIcon, CopyIcon } from "@phosphor-icons/react/ssr"
import { createLowlight } from "lowlight"
import type { RootContent } from "hast"
import bash from "highlight.js/lib/languages/bash"
import c from "highlight.js/lib/languages/c"
import javascript from "highlight.js/lib/languages/javascript"
import python from "highlight.js/lib/languages/python"
import rust from "highlight.js/lib/languages/rust"
import { Button } from "./ui/button"

type RustExample = "field" | "in_place" | "seat" | "quickstart" | "pickup" | "independent_stores"
declare const PROGRAMS: Record<RustExample, {command: string, output: string, source: string}> &
  {cli: string, python: string, billing: string, sqlite: string, pickupExamples: Record<"python" | "rust" | "c" | "cli" | "output", string>}

export const programs = PROGRAMS

// The Bash grammar knows shell built-ins, but these examples also run external tools.
const shell: typeof bash = hljs => {
  const grammar = bash(hljs)
  grammar.contains.unshift({
    match: [/(?:^|\|)[ \t]*/, /(?:cargo|cc|git|node|python3|senuelo|sh)\b/],
    scope: {2:"title"}
  })
  return grammar
}
const languages = {javascript, python, rust, bash:shell, c}
const highlighter = createLowlight(languages)
export type SnippetLanguage = keyof typeof languages

// Keep source text in React text nodes. Only token classes become markup.
function token(node: RootContent, index: number): ReactNode {
  if (node.type === "text") return node.value
  if (node.type !== "element") throw Error("Unexpected syntax token")
  const classes = node.properties.className
  return <span key={index} className={Array.isArray(classes) ? classes.join(" ") : undefined}>
    {node.children.map(token)}
  </span>
}

type SnippetProps = {label: string, code: string, language: SnippetLanguage}

export function Snippet({label, code, language}: SnippetProps) {
  const content = useMemo(() => highlighter.highlight(language, code).children.map(token), [code, language])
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
  return <div className="snippet" data-language={language}>
    <div><span>{label}</span>
      <Button variant="ghost" type="button" onClick={copy} aria-label={"Copy code (" + label + ")"}>
        <span role="status">{status || "Copy"}</span>
        {status === "Copied" ? <CheckIcon size={15}/> : <CopyIcon size={15}/>}
      </Button>
    </div>
    <pre tabIndex={0}><code ref={ref} className={"language-" + language}>{content}</code></pre>
  </div>
}

export function RustProgram({name}: {name: RustExample}) {
  const example = programs[name]
  return <>
    <Snippet language="bash" label="Run from the repository root" code={example.command}/>
    <samp>{example.output}</samp>
    <details><summary>View {name}.rs</summary>
      <Snippet language="rust" label={name+".rs"} code={example.source}/>
    </details>
  </>
}
