import { useEffect, useState, type ReactNode } from "react"
import { ArrowRightIcon, ArrowUpRightIcon } from "@phosphor-icons/react/ssr"
import { addCrate, buildCLI, cliTag, cloneSource, repo } from "./commands"
import { useInterface } from "./use-interface"
import { usePrograms, type Example } from "./interfaces"
import type { Field } from "./demo"
import { ExampleFile, InstallCLI, NodeFile, SaveFile } from "./example-file"
import { Snippet, programs, useNodeSnippet } from "./snippet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const REPO_INFO:{version:string,revision:string|null}

function Compatibility({guide}:{guide:boolean}) {
  const {version,revision} = REPO_INFO
  const id = guide ? "versions" : "compatibility"
  useEffect(()=>{
    function follow() {
      if (location.hash==="#"+id) document.getElementById(id)?.setAttribute("open","")
    }
    function reopen(event:MouseEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('a[href="#'+id+'"]')) follow()
    }
    follow()
    window.addEventListener("hashchange",follow)
    document.addEventListener("click",reopen)
    return ()=>{
      window.removeEventListener("hashchange",follow)
      document.removeEventListener("click",reopen)
    }
  },[id])
  return <details id={id} className="compatibility">
    <summary>Which version should I use?</summary>
    <dl>
      <div><dt>Examples</dt><dd><a href={repo+"/tree/"+(revision ?? "main")}>main{revision && " · "+revision.slice(0,7)}</a> · v2 · 1–255 decoys</dd></div>
      <div><dt>Libraries</dt><dd><a href={repo+"/releases/tag/"+version}>{version}</a> · v1 · 3 decoys</dd></div>
      <div><dt>CLI</dt><dd><a href={repo+"/releases/tag/"+cliTag}>{cliTag.slice(5)}</a> · reads v1 and v2</dd></div>
    </dl>
    <p>Use the <a href="./senuelo.mjs" download>current JavaScript module</a> or the <a href={repo+"/tree/main"}>main branch</a> for these examples. The v2 label describes the <a href="./spec/#10-configurable-records">record format</a>. The tagged {version} libraries only support v1.</p>
    <p>The CLI has its own releases. Check yours with <code>senuelo --version</code>. Use <code>seal-v2</code> for v2 or <code>seal</code> for v1. The <code>open</code> command reads both.</p>
    <p>Existing v1 records can stay in place. For a reproducible build, pin the same source revision across adapters. <a href={repo+"/blob/main/CHANGELOG.md"}>Release history</a></p>
  </details>
}

function Checkout({children}:{children?:ReactNode}) {
  return <>
    <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>. Clone the <a href={repo}>source repository</a> once, then run the example from its root.</p>
    {children}
    <Snippet language="bash" label="Clone the source" code={cloneSource}/>
  </>
}

function AddDependency({example}:{example:Example}) {
  const {id,name} = example
  if (id!=="sqlite" && id!=="postgresql" && id!=="rust") return null
  return <details><summary>Add {name} to an existing Cargo project</summary>
    <Snippet language="bash" label="Add dependencies" code={addCrate[id]}/>
  </details>
}

function NativeSetup({example,guide}:{example:Example,guide:boolean}) {
  const {id,title,summary,command} = example
  if (!guide && id==="rust") return <>
    <h3>Add the Rust crate</h3>
    <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>. Run this in a new Cargo binary project.</p>
    <Snippet language="bash" label="Add the library" code={addCrate.rust}/>
    <p>Save <ExampleFile file={example}/> as <code>src/main.rs</code> and run <code>cargo run</code>.</p>
  </>
  return <>
    <h3>{title}</h3>
    {id==="shell" ? <InstallCLI/> : <>
      <p>{summary}</p>
      {id==="postgresql" && <p><a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>Set up local PostgreSQL</a> before running the example.</p>}
      {id==="c" && <p>See the <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>C header</a> for buffer sizes and return codes.</p>}
      <div id={guide ? "source-setup" : undefined}>
        <Checkout>{!guide && <AddDependency example={example}/>}</Checkout>
      </div>
    </>}
    <SaveFile example={example}/>
    <Snippet language="bash" label={id==="shell" ? "Run the example" : "Run from the repository root"} code={command}/>
  </>
}

function Output({example}:{example:Example}) {
  return <samp><span>Expected output</span><b>{example.output}</b></samp>
}

function Source({example,copyInto,terminal}:{example:Example,copyInto?:HTMLElement|null,terminal?:ReturnType<typeof useNodeSnippet>}) {
  const {language,label,source} = example
  return <div className="sample-source">
    <Snippet language={language} label={label} code={source} copyInto={copyInto} terminal={terminal}/>
    <Output example={example}/>
  </div>
}

function JavaScriptSetup({example,guide,copyInto}:{example:Example,guide:boolean,copyInto?:HTMLElement|null}) {
  const terminal = useNodeSnippet()
  return <>
    <p className="prerequisites">{terminal.sourceOnly
      ? <>Use Node.js 22+. <NodeFile example={example}/></>
      : "Use Node.js 22+ and curl. Paste into Bash or Zsh in an empty folder."}</p>
    <p className="preset-note">This example uses a fresh key and <code>{example.output}</code>. The code never includes your edits.</p>
    <Source example={example} copyInto={copyInto} terminal={terminal}/>
    {copyInto!==undefined && <p className="field-note">The <code>field</code> string identifies the tenant, alert and email column. The app uses the same string to read the address back.</p>}
    {!terminal.sourceOnly && <p className="file-option"><strong>Run from files</strong> Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <ExampleFile file={example}/> together. Run <code>{example.command}</code>.</p>}
    <div className="next-example">
      <a data-continue href={(guide ? "" : "./guides.html")+"#separate-rows"}>Find the rows in a shared table <ArrowRightIcon size={16} aria-hidden="true"/></a>
      <a data-continue href={(guide ? "" : "./guides.html")+"#javascript"}>Compare packed records <ArrowRightIcon size={16} aria-hidden="true"/></a>
    </div>
  </>
}

function NativeGuide({example}:{example:Example}) {
  const {id,label,source,language} = example
  return <>
    <NativeSetup example={example} guide/>
    <Output example={example}/>
    <Snippet language={language} label={label} code={source}/>
    <AddDependency example={example}/>
    {id==="shell" && <>
      <p>This example supplies decoys to <code>seal-v2</code>. Use <code>spawn</code> to generate them or try the <a href="#recovery">key recovery drill</a>.</p>
      <details>
        <summary>Build the CLI from source instead</summary>
        <p>Save <code>{label}</code> in the repository root and run these commands there.</p>
        <Snippet language="bash" label="Build and run" code={buildCLI(label)}/>
      </details>
      <details>
        <summary>Read and write fixed-count records</summary>
        <p>For compatibility, <code>seal</code> takes three decoys. Save this as <code>seat.sh</code> and run <code>PATH="$HOME/.local/bin:$PATH" sh seat.sh</code>. It prints <code>B3</code>.</p>
        <Snippet language="bash" label="seat.sh" code={programs.cli}/>
        <p className="hint">The script puts the reference and record in one directory, which reveals their association. It deletes the directory on exit.</p>
      </details>
    </>}
    <a className="text-link" href="#separate-rows">Compare separate rows <ArrowRightIcon size={16} aria-hidden="true"/></a>
  </>
}

type InstallerProps = {
  field:Field, count:number, programs:ReturnType<typeof usePrograms>,
  selection:ReturnType<typeof useInterface>, children?:ReactNode, guide?:boolean
}

export function Installer({field,count,programs,selection,children,guide=false}:InstallerProps) {
  const {examples,buffer,separate} = programs
  const active = guide ? selection.selected : selection.language
  const options = guide ? [...examples,buffer] : examples
  const {revision} = REPO_INFO
  return <section id="start" className="install" aria-labelledby="install-title">
    <div className="section-head">
      <h2 id="install-title">Install Señuelo</h2>
      {guide ? <a className="text-link" href="#versions">Versions and compatibility</a> :
        <a className="text-link" data-continue href="./guides.html#start">Integration guides <ArrowUpRightIcon size={16} aria-hidden="true"/></a>}
    </div>
    <Tabs id={guide ? "examples" : undefined} className="interfaces" value={active} onValueChange={id=>selection.choose(id)}>
      <TabsList aria-label={guide ? "Choose an interface" : "Language, CLI or database"}>
        {options.map(({id,name})=><TabsTrigger key={id} value={id}>{id==="shell" ? "CLI" : name}</TabsTrigger>)}
      </TabsList>
      {options.map(item=>{
        const js = item.id==="javascript"
        const example = js ? {...item,...separate} : item
        return <TabsContent key={item.id+field.row+count} value={item.id}>
          <div className="install-meta">
            <strong>{field.scenario}</strong>
            <span>{count} {count===1?"decoy":"decoys"} · {js ? "separate encrypted rows" : "one packed record"} <a href={guide ? "#versions" : "#compatibility"}>main{revision && " "+revision.slice(0,7)} · v2</a></span>
            <a href={guide?"#sample":"#demo"}>Change sample</a>
          </div>
          {js ? <JavaScriptSetup example={example} guide={guide}/> : <>
            <p className="preset-note">Each run uses the preset <code>{field.value}</code> and a fresh key. Your edits stay out of the code.</p>
            {guide ? <NativeGuide example={example}/> : <div className="spread">
              <div className="run-example">
                <NativeSetup example={example} guide={false}/>
                <a className="text-link" data-continue href={"./guides.html#start-"+item.id}>
                  {item.name} guide <ArrowUpRightIcon size={16} aria-hidden="true"/>
                </a>
              </div>
              <Source example={example}/>
            </div>}
          </>}
        </TabsContent>
      })}
    </Tabs>
    <noscript><p><a href={repo+"/blob/main/docs/wiki/Examples.md"}>View all seven examples and install commands</a></p></noscript>
    <Compatibility guide={guide}/>
    {guide && (active==="javascript" || active==="shell") &&
      <details id="source-setup"><summary>Set up the source examples</summary><Checkout/></details>}
    {children}
  </section>
}

// The landing example always uses a public fixture, even after editing the demo.
export function Quickstart({field,count}:{field:Field,count:number}) {
  const {examples,separate} = usePrograms(field,count)
  const {language,choose} = useInterface(examples,()=>{})
  const [copyInto,setCopyInto] = useState<HTMLDivElement|null>(null)
  return <section id="start" className="install" aria-labelledby="install-title">
    <h2 id="install-title">Examples by language</h2>
    <p>Choose a language and copy the code to encrypt and read back the sample email.</p>
    <Tabs id="examples" className="interfaces" value={language} onValueChange={id=>choose(id)}>
      <div className="language-bar">
        <TabsList aria-label="Language, CLI or database">
          {examples.map(({id,name})=><TabsTrigger key={id} value={id}>{id==="shell" ? "Shell" : name}</TabsTrigger>)}
        </TabsList>
        <div className="example-copy" ref={setCopyInto}/>
      </div>
      {examples.map(item=><TabsContent key={item.id} value={item.id}>
        {item.id==="javascript"
          ? <JavaScriptSetup example={{...item,...separate}} guide={false} copyInto={copyInto}/>
          : <>
            <p className="preset-note">This example uses <code>{field.value}</code> and stores the four encrypted entries in one packed v2 record.</p>
            <div className="spread">
              <div className="run-example">
                <NativeSetup example={item} guide={false}/>
                <a className="text-link" href={"./guides.html#start-"+item.id}>
                  {item.name} guide <ArrowUpRightIcon size={16} aria-hidden="true"/>
                </a>
              </div>
              <Source example={item} copyInto={copyInto}/>
            </div>
          </>}
      </TabsContent>)}
    </Tabs>
    <noscript><p><a href={repo+"/blob/main/docs/wiki/Examples.md"}>All seven examples with setup instructions</a></p></noscript>
    <Compatibility guide={false}/>
  </section>
}

export function Install({field,count,onSelect}:{field:Field,count:number,onSelect:()=>void}) {
  const programs = usePrograms(field,count)
  const selection = useInterface(programs.examples,onSelect)
  return <Installer field={field} count={count} programs={programs} selection={selection}/>
}
