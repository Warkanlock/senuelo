import { ArrowUpRightIcon, DatabaseIcon, TerminalWindowIcon } from "@phosphor-icons/react/ssr"
import { addCrate, cloneSource, repo } from "./commands"
import { examples, phoneOutput } from "./interfaces"
import { Snippet } from "./snippet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const PHONE_EXAMPLE: string

// The landing demo uses separate rows. The explorer keeps its single-record example.
const options = examples.map(example => example.id === "javascript" ? {
  ...example, label:"phone.mjs", source:PHONE_EXAMPLE,
  command:"curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs"
} : example)

function Setup({example}:{example:typeof options[number]}) {
  const {id, name, command} = example
  switch (id) {
    case "javascript":
      return <>
        <h3>One file. Runs on Node.js 22 or later.</h3>
        <p>Download <a href="./senuelo.mjs" download>senuelo.mjs</a> or run this command in an empty folder.</p>
        <Snippet language="bash" label="Download the module" code={command}/>
        <p>Save <a href="./phone.mjs" download>phone.mjs</a> beside the module and run <code>node phone.mjs</code>. The example encrypts a value and three decoys in separate rows, then recovers the value with a temporary key.</p>
      </>
    case "shell":
      return <>
        <h3>Use the CLI from a shell</h3>
        <p>On macOS or Linux, sign in with <code>gh auth login</code>. Run the installer in an empty folder. The v1 demo prints <code>demo_8142</code>.</p>
        <Snippet language="bash" label="Install and check" code={command}/>
        <p>Save the phone example as <code>pickup.sh</code>, then run it in the same folder.</p>
        <Snippet language="bash" label="Run the script" code={'export PATH="$HOME/.local/bin:$PATH"\nsh pickup.sh'}/>
        <p>For configurable decoys or key recovery, <a href={repo+"/tree/main/cmd/senuelo#build-from-source-instead"}>build the CLI from source</a>.</p>
      </>
    case "python":
    case "c":
      return <>
        <h3>{id === "python" ? "Use the Python binding" : "Link the C library"}</h3>
        <p>On macOS or Linux, install Git, <a href="https://rustup.rs/">Rust with Cargo</a> and {id === "python" ? "Python 3.11 or later" : "a C11 compiler"}. Run these commands in a new folder.</p>
        <Snippet language="bash" label="Build and run" code={cloneSource+"\n"+command}/>
        {id === "python" ?
          <p>Add <code>bindings/python</code> to your Python path and pass the shared library path to <code>Senuelo</code>.</p> :
          <p>Include <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>senuelo.h</a> and link your application with <code>libsenuelo_ffi</code>.</p>}
      </>
    case "rust":
    case "sqlite":
    case "postgresql":
      return <>
        <h3>{id === "rust" ? "Add the Rust crate" : "Add the "+name+" adapter for Rust"}</h3>
        <p>Run this in your Cargo project.{id === "sqlite" && " You’ll need a C compiler to build SQLite."}</p>
        <Snippet language="bash" label="Add dependencies" code={addCrate[id]}/>
        {id === "rust" ?
          <p>In a new binary project, save the example as <code>src/main.rs</code> and run <code>cargo run</code>.</p> :
          <>
            {id === "postgresql" && <p>Set <code>SENUELO_POSTGRES_URL</code> to a <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>disposable local database</a> on a loopback IP.</p>}
            <p>The snippet shows the read step. Run the <a href={repo+"/blob/main/crates/"+(id==="sqlite" ? "senuelo-sqlite/examples/quickstart.rs" : "senuelo-postgres/examples/billing.rs")}>full example</a> in an empty folder with Git and Cargo installed.</p>
            <Snippet language="bash" label="Run the full example" code={cloneSource+"\n"+command}/>
          </>}
      </>
  }
}

export function Install() {
  return <section id="start" className="install" aria-labelledby="install-title">
    <div className="section-head">
      <h2 id="install-title">Install Señuelo</h2>
      <a className="text-link" href="./guides.html#start">Integration guides <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
    </div>
    <Tabs defaultValue="javascript">
      <TabsList aria-label="Language, CLI or database">
        {options.map(({id,name})=><TabsTrigger key={id} value={id}>
          {(id==="sqlite" || id==="postgresql") && <DatabaseIcon size={16} aria-hidden="true"/>}
          {id==="shell" && <TerminalWindowIcon size={16} aria-hidden="true"/>}
          {id==="shell" ? "CLI" : name}
        </TabsTrigger>)}
      </TabsList>
      {options.map(example=><TabsContent key={example.id} value={example.id}>
        <div className="spread">
          <div className="run-example">
            <Setup example={example}/>
            <a className="text-link" href={example.id==="javascript" ? "./guides.html#separate-rows" : repo+"/wiki/Examples#"+example.id}>
              {example.id==="javascript" ? "Find the rows in a shared table" : example.name+" guide"} <ArrowUpRightIcon size={16} aria-hidden="true"/>
            </a>
          </div>
          <div className="sample-source">
            <Snippet language={example.language} label={example.label} code={example.source}/>
            <samp><span>Output</span><b>{example.output ?? phoneOutput}</b></samp>
          </div>
        </div>
      </TabsContent>)}
    </Tabs>
    <noscript><p><a href={repo+"/wiki/Examples"}>View all seven examples and install commands</a></p></noscript>
  </section>
}
