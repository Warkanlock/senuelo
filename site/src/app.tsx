import { useEffect, useState } from "react"
import { ArrowUpRightIcon, DownloadSimpleIcon } from "@phosphor-icons/react/ssr"
import { Navigation } from "./navigation"
import { Button } from "./ui/button"
import { inputs } from "./fixture"
import { add, describeValues, fields, type Opened, type Stored } from "./demo"
import { Walkthrough } from "./walkthrough"
import { Trace } from "./trace"
import { Questions } from "./questions"
import { Benchmark } from "./benchmark"
import { Snippet } from "./snippet"

declare const EXAMPLE: string

function GetStarted() {
  return <section id="start" className="spread">
    <div>
      <h2>Use Señuelo in JavaScript</h2>
      <p>To run the default API token example, save both files in one folder. Run <code>node example.mjs</code> with Node.js 22 or later.</p>
      <div className="downloads">
        <Button asChild><a href="./senuelo.mjs" download><DownloadSimpleIcon size={18}/>Download module</a></Button>
        <a href="./example.mjs" download>Download example</a>
      </div>
      <p>This example uses a temporary key and holds the record in memory. In your app, store the key outside the database.</p>
      <a className="text-link" href="./guides.html#javascript">Look up a stored record <ArrowUpRightIcon size={16}/></a>
    </div>
    <div>
      <Snippet label="example.mjs" code={EXAMPLE}/>
      <samp>Output <b>demo_8142</b></samp>
      <p className="hint">Use test data only. The alpha JavaScript module includes its dependencies.</p>
    </div>
  </section>
}

export function App() {
  const [field, setField] = useState(0)
  const [draft, edit] = useState(fields[0].value)
  const [saved, save] = useState<Stored | null>(null)
  const [opened, show] = useState<Opened | null>(null)
  const [error, report] = useState("")
  const [focus, point] = useState<{selected:number,cell:number|null}>({selected:0,cell:null})
  const inspect = (selected:number,byte?:number) => point({selected,cell:byte===undefined?null:byte-24})
  const stage = opened ? "lookup" : saved ? "stored" : "field"

  useEffect(()=>()=>saved?.clear(),[saved])
  function reset(index:number) {
    save(null)
    show(null)
    report("")
    inspect(0)
    setField(index)
    edit(fields[index].value)
  }
  function advance() {
    report("")
    try {
      if (opened) reset(field)
      else if (saved) {
        const result=saved.read()
        show(result)
        inspect(result.position)
      } else {
        if (!draft) return report("Enter a sample secret to continue.")
        if (new TextEncoder().encode(draft).length>253) return report("Shorten the sample to 253 UTF-8 bytes or fewer.")
        save(add(fields[field], draft))
        edit("")
        inspect(0)
      }
    } catch {
      reset(field)
      report("The demo reset after a field operation failed. Try again with the sample.")
    }
  }
  const candidates = saved ? opened?.candidates : describeValues(fields[field],draft,0)
  const selection = {...focus, inspect, sample:saved?.sample ?? inputs, candidates}
  return <>
    <a href="#main" className="skip">Skip to demo</a>
    <Navigation/>
    <main id="main">
      <Walkthrough {...selection} field={field} changeField={reset} draft={draft}
        edit={text=>{edit(text);report("")}} opened={opened} error={error} advance={advance} stage={stage}/>
      <Trace {...selection} field={fields[field]} draft={draft} opened={opened} stage={stage}
        error={error} advance={advance}/>
      <GetStarted/>
      <Benchmark/>
      <section id="limits" className="spread questions">
        <div><h2>Before you integrate</h2>
          <p>Wire format v1 follows the <a href="./spec/">alpha specification</a>. Use test data while the protocol awaits independent review.</p>
        </div>
        <Questions/>
      </section>
    </main>
    <footer id="access">
      <a className="brand" href="#top"><img alt="" width="28" height="28" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Build with Señuelo">
        <a href="#start">Get started</a><a href="./guides.html">Guides</a>
        <a href="./spec/">Specification</a><a href="./spec/#threat-model">Threat model</a>
        <a href="./spec/v1.json">Test vectors</a>
      </nav>
      <nav aria-label="Project">
        <a href="https://github.com/Warkanlock/senuelo">GitHub (private)</a>
        <a href="./licenses.txt">Licenses</a>
      </nav>
      <div className="notices">
        <details><summary>Demo privacy</summary><p>The example runs in this tab. It keeps the key and records in memory and sends no field data to a server. Reload to reset the demo. GitHub Pages hosts the site under <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub’s privacy policy</a>.</p></details>
      </div>
    </footer>
  </>
}
