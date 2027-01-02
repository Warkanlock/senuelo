import { useMemo, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { CheckIcon, CopyIcon } from "@phosphor-icons/react/ssr"
import { createLowlight } from "lowlight"
import type { RootContent } from "hast"
import bash from "highlight.js/lib/languages/bash"
import c from "highlight.js/lib/languages/c"
import javascript from "highlight.js/lib/languages/javascript"
import python from "highlight.js/lib/languages/python"
import rust from "highlight.js/lib/languages/rust"
import { Button } from "./ui/button"
import { runNode } from "./commands"

type RustExample = "field" | "in_place" | "seat" | "quickstart" | "pickup" | "independent_stores" | "stores"
declare const PROGRAMS: Record<RustExample, {command: string, output: string, source: string}> &
  {cli: string, python: string, pickupExamples: Record<"python" | "rust" | "c" | "cli" | "output", string>}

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

// The setup instructions and clipboard must follow the same JavaScript view.
export function useNodeSnippet() {
  const [sourceOnly, setSourceOnly] = useState(false)
  return {sourceOnly, toggle:()=>setSourceOnly(value=>!value)}
}

type SnippetProps = {
  label:string, code:string, language:SnippetLanguage, preview?:string, copyInto?:HTMLElement|null,
  terminal?:ReturnType<typeof useNodeSnippet>}

export function Snippet({label, code, language, preview, terminal, copyInto}: SnippetProps) {
  const [showSource, setShowSource] = useState(false)
  const visible = preview && !showSource ? preview : code
  const content = useMemo(() => highlighter.highlight(language, visible).children.map(token), [visible, language])
  const ref = useRef<HTMLPreElement>(null)
  const request = useRef(0)
  const [status, setStatus] = useState("")
  const commands = terminal && !terminal.sourceOnly ? runNode : undefined
  const action = commands ? "Copy commands" : terminal ? "Copy JavaScript" :
    copyInto ? "Copy example" : preview ? "Copy file" : "Copy code"
  function toggle() {
    request.current++
    setStatus("")
    if (terminal) terminal.toggle()
    else setShowSource(!showSource)
    const block = ref.current
    if (!block) return
    block.scrollTop = 0
    block.scrollLeft = 0
    if (terminal) return
    block.focus()
    block.scrollIntoView({block:"nearest"})
  }
  async function copy() {
    const id = ++request.current
    setStatus("")
    try {
      await navigator.clipboard.writeText(commands ? commands.before+code+commands.after : code)
      if (request.current===id) setStatus("Copied")
    } catch {
      if (request.current!==id) return
      if (preview) setShowSource(true)
      requestAnimationFrame(()=>{
        if (request.current===id && ref.current) window.getSelection()?.selectAllChildren(ref.current)
      })
      setStatus("Use the copy shortcut")
    }
  }
  const copyButton = <Button variant="ghost" type="button" onClick={copy}
    aria-label={action+" ("+label+")"}>
    {status === "Copied" ? <CheckIcon aria-hidden="true" size={15}/> : <CopyIcon aria-hidden="true" size={15}/>}
    <span role="status">{status || (copyInto || terminal ? action : "Copy")}</span>
  </Button>
  return <div className="snippet" data-language={language}>
    <div><span>{commands ? "Bash / Zsh" : label}</span>
      {terminal && <button type="button" className="snippet-toggle" onClick={toggle}>
        {commands ? "Show JavaScript only" : "Show terminal commands"}
      </button>}
      {copyInto ? createPortal(copyButton,copyInto) : copyButton}
    </div>
    <pre ref={ref} tabIndex={0} className={commands && "language-bash"}>
      {commands && <span className="terminal-line">{commands.before}</span>}
      <code className={"language-" + language}>{content}</code>
      {commands && <span className="terminal-line">{commands.after}</span>}
    </pre>
    {preview && <button type="button" className="snippet-toggle" aria-expanded={showSource}
      onClick={toggle}>{showSource ? "Show excerpt" : "Show full program"}</button>}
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
