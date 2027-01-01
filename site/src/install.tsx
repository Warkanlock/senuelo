import { ArrowUpRightIcon, DatabaseIcon, TerminalWindowIcon } from "@phosphor-icons/react/ssr"
import { addCrate, cloneSource, repo } from "./commands"
import { useInterface } from "./use-interface"
import { usePrograms, type Example } from "./interfaces"
import type { Field } from "./demo"
import { ExampleFile, ExampleNote, InstallCLI, SaveFile } from "./example-file"
import { Snippet } from "./snippet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

function Setup({example}:{example:Example}) {
  const {id,name,command} = example
  if (id==="javascript") return <>
    <h3>One file. Runs on Node.js 22 or later.</h3>
    <p>Download <a href="./senuelo.mjs" download>senuelo.mjs</a> or run this command in an empty folder.</p>
    <Snippet language="bash" label="Download the module" code="curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs"/>
    <p>Save <ExampleFile file={example}/> beside the module. Run <code>{command}</code> to recover the original from separate encrypted rows. The reader uses the count from <code>decoys.length</code>.</p>
  </>
  if (id==="rust") return <>
    <h3>Add the Rust crate</h3>
    <p>Run this in a new Cargo binary project.</p>
    <Snippet language="bash" label="Add the library" code={addCrate.rust}/>
    <p>Save <ExampleFile file={example}/> as <code>src/main.rs</code> and run <code>cargo run</code>.</p>
  </>
  if (id==="shell") return <>
    <h3>{example.title}</h3>
    <InstallCLI/>
    <SaveFile example={example}/>
    <Snippet language="bash" label="Run the example" code={command}/>
  </>
  return <>
    <h3>{example.title}</h3>
    <p>{example.summary}</p>
    {id==="postgresql" && <p><a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>Set up local PostgreSQL</a> before running the example.</p>}
    {(id==="sqlite" || id==="postgresql") && <details>
      <summary>Add {name} to an existing Cargo project</summary>
      <Snippet language="bash" label="Add dependencies" code={addCrate[id]}/>
    </details>}
    <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>. Clone the source once.</p>
    <Snippet language="bash" label="Get the source" code={cloneSource}/>
    <SaveFile example={example}/>
    <Snippet language="bash" label="Build and run" code={command}/>
  </>
}

export function Install({field,count,onSelect}:{field:Field,count:number,onSelect:()=>void}) {
  const {examples,separate} = usePrograms(field,count)
  const {language,choose} = useInterface(examples,onSelect)
  return <section id="start" className="install" aria-labelledby="install-title">
    <div className="section-head">
      <h2 id="install-title">Install Señuelo</h2>
      <a className="text-link" data-continue href="./guides.html#start">Integration guides <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
    </div>
    <ExampleNote field={field} count={count} home/>
    <Tabs value={language} onValueChange={id=>choose(id)}>
      <TabsList aria-label="Language, CLI or database">
        {examples.map(({id,name})=><TabsTrigger key={id} value={id}>
          {(id==="sqlite" || id==="postgresql") && <DatabaseIcon size={16} aria-hidden="true"/>}
          {id==="shell" && <TerminalWindowIcon size={16} aria-hidden="true"/>}
          {id==="shell" ? "CLI" : name}
        </TabsTrigger>)}
      </TabsList>
      {examples.map(item=>{
        const js = item.id==="javascript"
        const example = js ? {...item,...separate} : item
        return <TabsContent key={item.id} value={item.id}>
          <div className="spread" key={field.row+count}>
            <div className="run-example">
              <Setup example={example}/>
              {!js && <p className="hint">This example uses one packed record. Its header stores the decoy count.</p>}
              <a className="text-link" data-continue href={js ? "./guides.html#separate-rows" : "./guides.html#start-"+item.id}>
                {js ? "Find the rows in a shared table" : item.name+" guide"} <ArrowUpRightIcon size={16} aria-hidden="true"/>
              </a>
            </div>
            <div className="sample-source">
              <Snippet language={example.language} label={example.label} code={example.source}/>
              <samp><span>Output</span><b>{example.output}</b></samp>
            </div>
          </div>
        </TabsContent>
      })}
    </Tabs>
    <noscript><p><a href={repo+"/wiki/Examples"}>View all seven examples and install commands</a></p></noscript>
  </section>
}
