import { useEffect, useState } from "react"
import { GetStarted } from "./start"
import { Navigation } from "./navigation"
import { inputs } from "./fixture"
import { add, describeValues, fields, type Attempt, type Stored } from "./demo"
import { Walkthrough } from "./walkthrough"
import { Trace } from "./trace"
import { UseCases } from "./use-cases"
import { Questions } from "./questions"
import { Benchmark } from "./benchmark"

export function App() {
  const [field, setField] = useState(0)
  const [draft, edit] = useState(fields[0].value)
  const [saved, save] = useState<Stored | null>(null)
  const [result, show] = useState<Attempt | null>(null)
  const opened = result?.opened ?? null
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
  // All three views use one record. Only a new save or a change of sample replaces it.
  function run(action:"save"|"match"|"other") {
    const current = fields[field]
    let record = saved
    report("")
    try {
      if (!record || action==="save") {
        const value=opened?.value ?? draft
        if (!value) return report("Enter a sample secret to continue.")
        if (new TextEncoder().encode(value).length>253) return report("Shorten the sample to 253 UTF-8 bytes or fewer.")
        record=add(current,value)
        save(record)
        edit("")
      }
      if (action==="save") {
        show(null)
        inspect(0)
        return
      }
      const other=action==="other"
      const resolved=record.read(other ? current.id+1 : current.id)
      // Only a lookup miss on the alternate row is the expected demo result.
      if (other ? resolved.opened!==null : resolved.opened===null) throw Error("Unexpected field result")
      show(resolved)
      inspect(resolved.opened?.position ?? 0)
    } catch {
      if (record!==saved) record?.clear()
      reset(field)
      report("The demo reset after a field operation failed. Try again with the sample.")
    }
  }
  const advance = ()=>run(saved && !opened ? "match" : "save")
  const candidates = saved ? opened?.candidates : describeValues(fields[field],draft,0)
  const selection = {...focus, inspect, sample:saved?.sample ?? inputs, candidates}
  return <>
    <a href="#main" className="skip">Skip to demo</a>
    <Navigation/>
    <main id="main">
      <Walkthrough {...selection} field={field} changeField={reset} draft={draft}
        edit={text=>{edit(text);report("")}} opened={opened} error={error}
        advance={opened ? ()=>reset(field) : advance} stage={stage}/>
      <UseCases field={field} changeField={reset} sample={saved?.sample} result={result}
        error={error} attempt={run}/>
      <Trace {...selection} opened={opened} stage={stage}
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
