import { useEffect } from "react"
import { ArrowCounterClockwiseIcon, ArrowDownIcon, ArrowUpRightIcon } from "@phosphor-icons/react/ssr"
import { Workflow, useWorkflow } from "./workflows"
import { Navigation } from "./navigation"
import { DuckArt } from "./ducks"
import { StorageFigure } from "./storage-map"
import { HomeDemo, useExample, type Example } from "./home-demo"
import { customerPhone, emailField, fields, integrationToken, memberNumber, rowName, supplierAccount } from "./demo"
import { Install } from "./install"

function FieldExample({example}:{example:Example}) {
  const {field,count} = example
  const task = tasks.find(item=>item.field===field)
  const row = rowName(field).toLowerCase()
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <div className="how-lead">
        <h2 id="how-title">How it works</h2>
        <p>{field===fields[0]
          ? "An online store sends a text when a purchase is ready for pickup. Its orders table holds a reference where the customer’s phone number would normally go."
          : field.use}</p>
      </div>
      <ol className="field-steps" role="list">
        <li><h3>Save a reference</h3>
          <p>The {row} table holds this reference in place of the {field.name.toLowerCase()}.</p>
          <code className="field-reference">{example.result?.reference ?? (example.error ? "Enter a value below" : "Random reference")}</code>
        </li>
        <li><h3>Mix in decoys</h3>
          <p>Señuelo encrypts your value and {count} made-up {count===1?"value":"values"} in separate rows. Each row’s label is encrypted too.</p>
        </li>
        <li><h3>Read with the key</h3>
          <p>The {field.worker.toLowerCase()} uses its key, the reference and the field details to find and check all {count+1} rows. It returns only the original.</p>
        </li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <div className="demo-heading">
        <h2 id="try-title">{task?.heading ?? "Recover a protected value"}</h2>
        {example.ready && <button type="button" className="reset-sample" onClick={example.resetSample}>
          <ArrowCounterClockwiseIcon size={16} aria-hidden="true"/>Reset sample
        </button>}
      </div>
      <p className="demo-field"><strong>Use sample data only.</strong> {field.worker} · <code>{field.column}</code> · {count+1} encrypted rows</p>
      <HomeDemo {...example}>
        <label className="case-picker">Use case
          <select name="scenario" value={field.row} disabled={!example.ready} onChange={event=>{
            const next = fields.find(item=>item.row===event.target.value)
            if (next) example.choose(next)
          }}>
            {field===customerPhone && <option value={field.row}>{field.scenario}</option>}
            {tasks.map(({field})=><option key={field.row} value={field.row}>{field.scenario}</option>)}
          </select>
        </label>
      </HomeDemo>
      <details className="graph-detail">
        <summary>Trace the encrypted rows</summary>
        <p id="graph-intro">Two {row}s share this table. Each has one value and {count} {count===1?"decoy":"decoys"}. <span>After recovery, choose <strong>Key lookup</strong> to trace the {count+1} rows the service checked.</span></p>
        <StorageFigure key={field.row} example={example}/>
      </details>
      <div className="demo-links">
        <a className={example.playback.returned ? "primary-link" : "text-link"} href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
      </div>
    </section>
  </>
}

const tasks = [
  {field:fields[0], heading:"Recover a pickup phone number"},
  {field:supplierAccount, heading:"Recover an account number"},
  {field:integrationToken, heading:"Recover an integration token"},
  {field:memberNumber, heading:"Recover a member number"},
  {field:fields.find(f=>f.row==="deploy")!, heading:"Recover a deployment token"},
  {field:emailField, heading:"Recover an email address"}
]

function QueueTest({example,workflow}:{example:Example,workflow:ReturnType<typeof useWorkflow>}) {
  const {field,change} = workflow
  useEffect(()=>{
    if (!example.ready) return
    function followCase() {
      const match = tasks.find(({field})=>location.hash==="#case-"+field.row)
      if (match) {
        change(match.field)
        document.getElementById("when")?.scrollIntoView()
      }
    }
    followCase()
    window.addEventListener("hashchange",followCase)
    return ()=>window.removeEventListener("hashchange",followCase)
  },[example.ready])
  const active = field===example.field
  const action = active && (example.playback.read || example.value!==field.value || example.count!==3)
    ? "Return to demo" : "Edit the sample"
  function show() {
    example.choose(field)
    if (location.hash==="#demo") {
      const demo = document.getElementById("demo")!
      demo.focus({preventScroll:true})
      demo.scrollIntoView({block:"start"})
    } else location.hash = "demo"
  }
  return <section id="when" aria-labelledby="when-title">
    <div className="section-head">
      <h2 id="when-title">What does the job need?</h2>
      {example.ready && <label className="job-picker">Example
        <select value={field.row} onChange={event=>{
          const task = tasks.find(item=>item.field.row===event.target.value)
          if (task) workflow.change(task.field)
        }}>
          {tasks.map(({field})=><option key={field.row} value={field.row}>{field.scenario}</option>)}
        </select>
      </label>}
    </div>
    <article id={"case-"+field.row} key={field.row} aria-label={field.scenario}>
      <Workflow field={field} workflow={workflow} ready={example.ready}>
        {example.ready && <button type="button" className="inspect-job" aria-controls="demo"
          aria-label={action+", "+field.scenario.toLowerCase()}
          aria-current={active ? "true" : undefined} onClick={show}>
          {action}
        </button>}
        <a className="inspect-job" data-continue={active || undefined} href={"./guides.html#run-"+field.row}>
          Open preset in Guides <ArrowUpRightIcon aria-hidden="true" size={16}/>
        </a>
        <a className="inspect-job" href="./guides.html#when">Browse all 23 use cases <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
      </Workflow>
    </article>
    {!example.ready && <details className="static-jobs">
      <summary>Run another example with Node.js</summary>
      {tasks.map(({field})=><p key={field.row}><a href={"./guides.html#run-"+field.row}>{field.scenario}</a> · <code>node workflow.mjs {field.row}</code></p>)}
    </details>}
  </section>
}

export function Lab() {
  const example = useExample()
  const workflow = useWorkflow(example.field)
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <Navigation lab/>
    <main id="main" tabIndex={-1}>
      <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><DuckArt/></svg>
      <div className="lab-intro">
        <h1>Field explorer</h1>
        <p>Choose a job and test its message. Then <a href="#demo">open the field editor</a> to change the value or decoy count and trace a read.</p>
      </div>
      <div className="chapters">
        <QueueTest example={example} workflow={workflow}/>
        <FieldExample example={example}/>
        <Install field={example.field} count={example.count} onSelect={example.continueExample}/>
      </div>
    </main>
    <footer className="lab-footer">
      <a href="./">Señuelo</a><a href="#when">Jobs</a><a href="#demo">Field editor</a>
      <a href="./guides.html">Guides</a><a href="./spec/">Specification</a>
      <a href="./#limits">Limits</a><a href="#top">Back to top</a>
    </footer>
  </div>
}
