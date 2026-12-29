import { useEffect, useRef, useState } from "react"
import { ArrowUpRightIcon, CaretLeftIcon, CaretRightIcon, DatabaseIcon, DownloadSimpleIcon,
  PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Snippet, programs, type SnippetLanguage } from "./snippet"
import { installCLI, runC, runPython } from "./commands"

declare const EXAMPLE: string

type Example = {
  id:string, name:string, language:SnippetLanguage, label:string, source:string,
  title:string, summary:string, command?:string, output?:string
}

const examples:Example[] = [
  {
    id:"javascript", name:"JavaScript", language:"javascript", label:"example.mjs", source:EXAMPLE,
    title:"Run with Node.js",
    summary:"Save both files in one folder. Use Node.js 22 or later to encrypt a sample API token and read it back."
  },
  {
    id:"python", name:"Python", language:"python", label:"demo_token.py", source:programs.tokens.python,
    title:"Use the Python binding",
    summary:"Python calls the native library through ctypes. Build it once, then pass its path to the script. Use Python 3.11 or later on Linux or macOS.",
    command:runPython
  },
  {
    id:"rust", name:"Rust", language:"rust", label:"token.rs", source:programs.tokens.rust,
    title:"Encrypt a field in Rust",
    summary:"Generate a temporary key, seal the token with three decoys and open it in memory. The core crate needs no database.",
    command:"cargo run --locked --quiet -p senuelo --example token"
  },
  {
    id:"shell", name:"Shell", language:"bash", label:"token.sh · Optional pipeline", source:programs.tokens.cli,
    title:"Install the standalone CLI",
    summary:"Use macOS (Intel or Apple silicon) or Linux (x86_64 or arm64). The installer puts senuelo in ~/.local/bin without Rust, a repository clone or sudo.",
    command:installCLI
  },
  {
    id:"c", name:"C", language:"c", label:"token.c", source:programs.tokens.c,
    title:"Link the C library",
    summary:"Compile with a C11 compiler on Linux or macOS. The caller provides the buffers. Check each return code before reading the output.",
    command:runC
  },
  {
    id:"sqlite", name:"SQLite", language:"rust", label:"quickstart.rs · Read transaction", source:programs.sqlite,
    title:"Read from SQLite",
    summary:"The Rust adapter stores a billing email in an in-memory database. This excerpt reads the reference and the encrypted record in one transaction.",
    command:"cargo run --locked -p senuelo-sqlite --example quickstart", output:programs.quickstart.output
  },
  {
    id:"postgresql", name:"PostgreSQL", language:"rust", label:"billing.rs · Read transaction", source:programs.billing,
    title:"Read from PostgreSQL",
    summary:"Set SENUELO_POSTGRES_URL to a disposable local database. This Rust excerpt uses a repeatable read transaction so both queries see the same snapshot.",
    command:"cargo run --locked -p senuelo-postgres --example billing", output:"Verified the billing email after commit."
  }
]

function Instructions({example}:{example:Example}) {
  return <div className="run-example">
    <div><h3>{example.title}</h3><p>{example.summary}</p></div>
    <div>
    {example.command ? <>
      {example.id==="shell" ?
        <p className="hint">Sign in to GitHub CLI with access to the private <code>Warkanlock/senuelo</code> repository. Run this in an empty directory.</p> :
        <p className="hint">Run from the <a href="./guides.html#start">private repository</a> root on <code>main</code>.</p>}
      <Snippet language="bash" label="Terminal" code={example.command}/>
      {example.id==="shell" && <p>The built-in demo prints <code>demo_8142</code> without creating files.</p>}
      <a className="text-link" href={"https://github.com/Warkanlock/senuelo/wiki/Examples#"+example.id}>
        {example.name} guide <ArrowUpRightIcon size={16}/>
      </a>
    </> : <>
      <div className="downloads">
        <Button asChild><a href="./senuelo.mjs" download><DownloadSimpleIcon size={18}/>Download module</a></Button>
        <a href="./example.mjs" download>Download example</a>
      </div>
      <Snippet language="bash" label="Terminal" code="node example.mjs"/>
      <a className="text-link" href="./guides.html#javascript">Look up a stored record <ArrowUpRightIcon size={16}/></a>
    </>}
    </div>
  </div>
}

export function GetStarted() {
  const [current,select] = useState(0)
  const [playing,play] = useState(false)
  const start = useRef<HTMLElement>(null)
  function move(index:number) {
    const next = (index + examples.length) % examples.length
    select(next)
    window.history.replaceState(window.history.state, "", "#start-"+examples[next].id)
  }

  useEffect(()=>{
    function follow() {
      play(false)
      const target = examples.findIndex(e=>location.hash==="#start-"+e.id)
      if (target>=0) {
        select(target)
        start.current?.scrollIntoView()
      } else if (location.hash==="#start") select(0)
    }
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[])

  // Only advance on request. Stop if the reader leaves the example or interacts with it.
  useEffect(()=>{
    if (!playing) return
    const stop = ()=>play(false)
    const viewport = new IntersectionObserver(([entry])=>{if (!entry.isIntersecting) stop()})
    viewport.observe(start.current!)
    document.addEventListener("visibilitychange",stop)
    const timer = window.setTimeout(()=>move(current+1),9000)
    return ()=>{
      viewport.disconnect()
      document.removeEventListener("visibilitychange",stop)
      window.clearTimeout(timer)
    }
  },[playing,current])

  return <section id="start" ref={start} className="showcase" aria-labelledby="start-title">
    <div className="section-head">
      <h2 id="start-title">Use Señuelo</h2>
      <div className="cycle">
        <button type="button" aria-label="Previous example" onClick={()=>{play(false);move(current-1)}}><CaretLeftIcon size={18}/></button>
        <button type="button" aria-label={playing?"Pause examples":"Play examples"} onClick={()=>play(!playing)}>
          {playing ? <PauseIcon weight="fill"/> : <PlayIcon weight="fill"/>}
          <span>{playing?"Pause":"Play"} examples</span>
        </button>
        <button type="button" aria-label="Next example" onClick={()=>{play(false);move(current+1)}}><CaretRightIcon size={18}/></button>
      </div>
    </div>
    <Tabs value={examples[current].id} onValueChange={id=>{play(false);move(examples.findIndex(e=>e.id===id))}}>
      <TabsList aria-label="Language or database" onFocus={()=>play(false)}>
        {examples.map(e=><TabsTrigger key={e.id} value={e.id}>
          {e.output && <DatabaseIcon size={16} aria-hidden="true"/>}{e.name}
        </TabsTrigger>)}
      </TabsList>
      {examples.map(e=><TabsContent key={e.id} value={e.id} className="spread" onFocus={()=>play(false)}
        onPointerDown={()=>play(false)} onWheel={()=>play(false)}>
        <Instructions example={e}/>
        <div className="sample-source" data-example={e.id}>
          <Snippet language={e.language} label={e.label} code={e.source}/>
          <samp><span>Output</span><b>{e.output ?? "demo_8142"}</b></samp>
          <p className="hint">{e.id==="shell" ?
            <>To try piping a test token, add <code>~/.local/bin</code> to <code>PATH</code>, save this script as <code>token.sh</code> and run <code>sh token.sh</code>. It removes its temporary files on exit.</> :
            "Use test data only. These examples use a temporary key."}</p>
        </div>
      </TabsContent>)}
    </Tabs>
  </section>
}
