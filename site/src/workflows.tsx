import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ArrowRightIcon, CheckCircleIcon, TerminalWindowIcon } from "@phosphor-icons/react/ssr"
import { rowName, type Field } from "./demo"
import { runWorkflow, reportDetails } from "./workflow"
import { Snippet } from "./snippet"
import { repo, cliTag } from "./commands"

declare const REPO_INFO:{version:string,revision:string|null}

const stories:Record<string,{report:string, action:string, lead:string}> = {
  order:{report:"Finance export",action:"Retry the pickup text",
    lead:"The app checks that support can retry this order before queuing the pickup text."},
  supplier:{report:"Invoice register",action:"Prepare a supplier payment",
    lead:"An approver signs off on the invoice before the payment service retrieves the account number."},
  integration:{report:"Change log",action:"Rotate a credential",
    lead:"An engineer requests a rotation by ID and the worker fetches the current token."},
  member:{report:"Benefits report",action:"Check a member’s coverage",
    lead:"Benefits staff approve the check before the service retrieves the member number."},
  deploy:{report:"Deployment history",action:"Retry a deployment",
    lead:"An engineer requeues a timed-out deployment and the runner fetches its token."},
  alert:{report:"Delivery report",action:"Retry an email",
    lead:"Once the provider is back online, an operator requeues an alert by ID."}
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

type Attempt = {
  field:Field, number:number, from:"hero"|"inline", result:ReturnType<typeof runWorkflow>|null
}

export function useWorkflow(sample:Field) {
  const [last,setLast] = useState<Attempt>()
  const sequence = useRef(0)
  useLayoutEffect(()=>setLast(undefined),[sample])
  function run(field:Field,from:Attempt["from"]) {
    const attempt = {field,from,number:++sequence.current}
    try { setLast({...attempt,result:runWorkflow(field)}) }
    catch { setLast({...attempt,result:null}) }
  }
  return {last,run,clear:()=>setLast(undefined)}
}

function Receipt({field,attempt}:{field:Field,attempt?:Attempt}) {
  const result = attempt?.result
  const job = result?.job ?? {[field.messageKey]:field.id}
  const report = result?.report ?? {...job,...reportDetails(field.row)}
  return <div className="receipt" role="group" aria-label={field.scenario+" results"}>
    <div className="receipt-line">
      <span>{stories[field.row].report}</span>
      <b>{rowName(field)} {field.id}
        {Object.entries(report).filter(([key])=>key!==field.messageKey).map(([key,value])=>
          <span key={key}>&nbsp;{key==="amount_usd" ? "$"+value : value}</span>)}
      </b>
    </div>
    <div className="receipt-line"><span>Queue</span><code>{JSON.stringify(job)}</code></div>
    <div className="receipt-worker">
      <strong>{field.worker}</strong>
      {result===null ? <p>Couldn’t run these checks here. Try the Node.js example below.</p> :
      result ? <div className="check-results">
        {[[ "ID "+field.id, result.recovered ],["Wrong ID "+(field.id+1),result.mismatch],["Missing row",result.incomplete]].map(([label,value])=>
          <div className="receipt-line" key={label}><span><CheckCircleIcon size={16} weight="fill" aria-hidden="true"/>{label}</span><b>{value ?? "No value returned"}</b></div>)}
      </div> : <p>Ready to run</p>}
    </div>
  </div>
}

export function Workflow({field,workflow,ready,children}:{
  field:Field,workflow:ReturnType<typeof useWorkflow>,ready:boolean,children?:ReactNode
}) {
  const story = stories[field.row]
  const attempt = workflow.last?.field===field ? workflow.last : undefined
  const region = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // Only a committed run can move the page. Changing the preset cancels a pending reveal.
  useLayoutEffect(()=>{
    if (!attempt) return
    const frame = requestAnimationFrame(()=>{
      const block = region.current
      if (!block || !block.getClientRects().length) return
      const hero = attempt.from==="hero"
      if (hero) heading.current?.focus({preventScroll:true})
      block.scrollIntoView({block:hero ? "start" : "nearest"})
    })
    return ()=>cancelAnimationFrame(frame)
  },[attempt])
  if (!story) return <p>{field.use}</p>
  return <div className="workflow">
    <div className="workflow-run" ref={region}>
      <div className="workflow-story">
        <span className="workflow-kicker">{rowName(field)} {field.id} · v2 · 3 decoys</span>
        <h3 ref={heading} tabIndex={-1}>{story.action}</h3>
        <p>{story.lead}</p>
      </div>
      <Receipt field={field} attempt={attempt}/>
      <div className="workflow-actions">
        {ready && <button type="button" className="run-job" onClick={()=>workflow.run(field,"inline")}>
          {attempt ? "Run again" : "Run workflow"} <ArrowRightIcon size={17} aria-hidden="true"/>
        </button>}
        {children}
      </div>
      <span role="status" className="sr-only" aria-atomic="true">
        {attempt && (attempt.result
          ? "Run "+attempt.number+" complete. "+field.worker+" received "+attempt.result.recovered+". Wrong ID and missing row returned no value."
          : "Run "+attempt.number+" failed. Try the Node.js example below.")}
      </span>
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
