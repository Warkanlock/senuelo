import { useState, type ReactNode } from "react"
import { ArrowRightIcon, CheckCircleIcon, DatabaseIcon, LockKeyIcon, TerminalWindowIcon } from "@phosphor-icons/react/ssr"
import { type Field } from "./demo"
import { runWorkflow, reportDetails } from "./workflow"
import { Snippet } from "./snippet"
import { repo, cliTag } from "./commands"

declare const REPO_INFO:{version:string,revision:string|null}

const stories:Record<string,{report:string, action:string, lead:string}> = {
  order:{report:"Finance export",action:"Retry the pickup text",
    lead:"The first text timed out. Support queues the order again. Finance still sees the sale, and the notification worker retrieves the delivery number."},
  supplier:{report:"Invoice register",action:"Prepare a supplier payment",
    lead:"An approver signs off on an $860 invoice. The payment service needs the account number to prepare the transfer. The invoice register only needs the approval."},
  integration:{report:"Change log",action:"Rotate a credential",
    lead:"An engineer requests a rotation. The job history records the integration ID. The worker retrieves the current token just before requesting a replacement."},
  member:{report:"Benefits report",action:"Check a member’s coverage",
    lead:"Benefits staff track a pending check by internal ID. The eligibility service retrieves the member number to contact the provider."},
  deploy:{report:"Deployment history",action:"Retry a deployment",
    lead:"A release timed out. An engineer requeues the deployment by ID. The runner retrieves the token when it reconnects to the deployment service."},
  alert:{report:"Delivery report",action:"Retry an email",
    lead:"After an outage, an operator retries a delivery by alert ID. The mail worker retrieves the recipient’s address when the provider is back."}
}

const base = "https://blog.ignaciobrasca.com/senuelo/"
function LocalRun({field}:{field:Field}) {
  if (field.row==="customer") return null
  const command = "curl -fsSLO "+base+"senuelo.mjs &&\n  curl -fsSLO "+base+"workflow.mjs &&\n  node workflow.mjs "+field.row
  return <details className="local-run">
    <summary><TerminalWindowIcon size={19} aria-hidden="true"/>Run locally with Node.js</summary>
    <p>In an empty folder, use Node.js 22 or later and curl. This runs the {field.scenario.toLowerCase()} preset with three decoys and a fresh key.</p>
    <Snippet label={"Run "+field.scenario.toLowerCase()} language="bash" code={command}/>
    <p>Expect the {field.name.toLowerCase()} for ID {field.id}. Both ID {field.id+1} and an incomplete set of rows return no value.</p>
    <p>Or save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./workflow.mjs" download>workflow.mjs</a> together and run <code>node workflow.mjs {field.row}</code>.</p>
  </details>
}

export function Workflow({field,children}:{field:Field,children?:ReactNode}) {
  const story = stories[field.row]
  const [trace, setTrace] = useState<ReturnType<typeof runWorkflow>|"failed">()
  const [attempt, setAttempt] = useState(0)
  if (!story) return <p>{field.use}</p>
  function execute() {
    try { setTrace(runWorkflow(field)) }
    catch { setTrace("failed") }
    setAttempt(n=>n+1)
  }
  const result = trace==="failed" ? null : trace
  const job = result?.job ?? {[field.messageKey]:field.id}
  const report = result?.report ?? {...job, ...reportDetails(field.row)}
  return <div className="workflow">
    <div className="workflow-story">
      <span className="workflow-kicker">{field.row} {field.id} · v2 · 3 decoys</span>
      <h3>{story.action}</h3>
      <p>{story.lead}</p>
      <div className="workflow-actions">
        <button type="button" className="run-job" onClick={execute}>
          {trace ? "Run again" : "Run workflow"} <ArrowRightIcon size={17} weight="bold" aria-hidden="true"/>
        </button>
        {children}
      </div>
      <p className="workflow-note">Runs in this tab. The worker makes no external requests.</p>
    </div>
    <div className="receipt">
      <div className="receipt-head"><DatabaseIcon size={19} aria-hidden="true"/>{story.report}</div>
      {Object.entries(report).map(([label,value])=>
        <div className="receipt-line" key={label}><span>{label}</span><b>{label==="amount_usd" ? "$"+value : value}</b></div>)}
      <div className="receipt-line"><span>Queue</span><code>{JSON.stringify(job)}</code></div>
      <div className="receipt-worker" role="status" aria-live="polite" aria-atomic="true">
        <div className="receipt-head"><LockKeyIcon size={19} aria-hidden="true"/>{field.worker}</div>
        {trace==="failed" ? <p>Couldn’t run these checks here. Try the Node.js example below.</p> :
        result ? <div key={attempt} className="check-results">
          <span className="sr-only">Run {attempt} complete.</span>
          {[[ "ID "+field.id, result.recovered ],["Wrong ID "+(field.id+1),result.mismatch],["Missing row",result.incomplete]].map(([label,value])=>
            <div className="receipt-line" key={label}><span><CheckCircleIcon size={16} weight="fill" aria-hidden="true"/>{label}</span><b>{value ?? "No value returned"}</b></div>)}
        </div> : <p>Run the job for ID {field.id}, then check what happens with ID {field.id+1} and a missing row.</p>}
      </div>
    </div>
    <LocalRun field={field}/>
  </div>
}

export function Compatibility({guide=false}:{guide?:boolean}) {
  const {version,revision} = REPO_INFO
  return <div className="compatibility" id={guide ? undefined : "compatibility"}>
    <div><strong>Examples</strong><a href={repo+"/tree/"+(revision ?? "main")}>main{revision && " · "+revision.slice(0,7)}</a><span>v2 format · 1–255 decoys</span></div>
    <div><strong>Libraries</strong><a href={repo+"/releases/tag/"+version}>{version}</a><span>v1 format · 3 decoys</span></div>
    <div><strong>CLI</strong><a href={repo+"/releases/tag/"+cliTag}>{cliTag.slice(5)}</a><span>Reads v1 and v2</span></div>
    <details id={guide?"versions":undefined}>
      <summary>Which version should I use?</summary>
      <p>Use the <a href="./senuelo.mjs" download>current JavaScript module</a> or the <a href={repo+"/tree/main"}>main branch</a> for these examples. The v2 label describes the <a href="./spec/#10-configurable-records">record format</a>. The tagged {version} libraries only support v1.</p>
      <p>The CLI has its own releases. Check yours with <code>senuelo --version</code>. Use <code>seal-v2</code> for v2 or <code>seal</code> for v1. The <code>open</code> command reads both.</p>
      <p>Existing v1 records can stay in place. For a reproducible build, pin the same source revision across adapters. <a href={repo+"/blob/main/CHANGELOG.md"}>Release history</a></p>
    </details>
  </div>
}
