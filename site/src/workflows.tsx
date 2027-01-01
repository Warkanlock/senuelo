import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ArrowRightIcon, TerminalWindowIcon } from "@phosphor-icons/react/ssr"
import { fields, rowName, type Field } from "./demo"
import { prepareWorkflow, reportDetails, formatTranscript, type runWorkflow } from "./workflow"
import { Snippet } from "./snippet"

const stories:Record<string,{report:string, action:string, lead:string, secret:string}> = {
  order:{report:"Finance export",action:"Retry a pickup text",secret:"phone",
    lead:"A failed text leaves its job in the queue. Can the worker retry with just the order ID?"},
  supplier:{report:"Invoice register",action:"Pay an approved invoice",secret:"account",
    lead:"Finance approved $860. Can the payment service find the account using just the supplier ID?"},
  integration:{report:"Change log",action:"Rotate a credential",secret:"token",
    lead:"The change log records every job. Can the worker rotate a token without putting it in that log?"},
  member:{report:"Benefits report",action:"Check a member’s coverage",secret:"member_number",
    lead:"Can the service check coverage while keeping the member number out of the benefits report?"},
  deploy:{report:"Deployment history",action:"Retry a deployment",secret:"token",
    lead:"A failed deployment stays in job history. Can the runner retry without copying its API token there?"},
  alert:{report:"Delivery report",action:"Retry an email",secret:"email",
    lead:"Operators need to retry a failed alert. Can the mail worker find the address using just the alert ID?"}
}
const base = "https://blog.ignaciobrasca.com/senuelo/"
function LocalRun({field,result}:{field:Field,result?:ReturnType<typeof runWorkflow>|null}) {
  if (field.row==="customer") return null
  const command = "curl -fsSLO "+base+"senuelo.mjs &&\n  curl -fsSLO "+base+"workflow.mjs &&\n  node workflow.mjs "+field.row
  return <details className="local-run">
    <summary><TerminalWindowIcon size={19} aria-hidden="true"/>Run locally with Node.js</summary>
    <p>In an empty folder, use Node.js 22 or later and curl. This runs the original {field.scenario.toLowerCase()} job with three decoys and a fresh key. Edits in this tab stay here.</p>
    <Snippet label={"Run "+field.scenario.toLowerCase()} language="bash" code={command}/>
    {result ? <>
      <p>Expected output</p>
      <samp>{formatTranscript(result,field.id)}</samp>
    </> : <p>Expect the {field.name.toLowerCase()} for ID {field.id}. Both ID {field.id+1} and an incomplete set of rows return no value.</p>}
    <p>Or save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./workflow.mjs" download>workflow.mjs</a> together and run <code>node workflow.mjs {field.row}</code>.</p>
  </details>
}

function payload(field:Field,id=field.id) {
  return JSON.stringify({[field.messageKey]:id})
}

type Outcome =
  | {kind:"blocked",title:string,message:string}
  | {kind:"unavailable",title:string,message:string}
  | {kind:"miss",title:string,message:string,id:number,found:number,expected:number}
  | {kind:"verified",result:ReturnType<typeof runWorkflow>}
type Attempt = {number:number, from:"hero"|"inline", outcome:Outcome}

// The example application accepts one integer ID. The SDK never sees raw
// queue input. Build fresh display and lookup values from the validated ID.
function check(field:Field,draft:string,omit:boolean,sample:()=>ReturnType<typeof prepareWorkflow>):Outcome {
  const key = field.messageKey
  let job:unknown
  try { job = JSON.parse(draft) }
  catch { return {kind:"blocked",title:"Check the JSON",message:"Send one JSON object with a quoted field name. Try "+payload(field)+"."} }
  if (!job || typeof job!=="object" || Array.isArray(job) || !Object.hasOwn(job,key)) {
    return {kind:"blocked",title:"Missing "+key,message:"The worker needs a record ID. Try "+payload(field)+"."}
  }
  if (Object.keys(job).length!==1) {
    return {kind:"blocked",title:"The job includes extra fields",
      message:"Failed jobs retain every field. Keep only "+key+" in the message."}
  }
  const id = (job as Record<string,unknown>)[key]
  if (typeof id!=="number" || !Number.isSafeInteger(id) || id<1) {
    return {kind:"blocked",title:"Check "+key,message:"Use a positive whole number without quotes. Try "+payload(field)+"."}
  }
  if (id===field.id && !omit) return {kind:"verified",result:sample().verify()}
  const {value,found,expected} = sample().read(id,omit)
  if (value!==null) throw Error("Unexpected workflow result")
  return {kind:"miss",id,found,expected,
    title:id===field.id ? "Incomplete read" : "Wrong ID "+id,
    message:id===field.id
      ? "Even a missing decoy stops the read. Fetch all rows together before retrying."
      : "The reference belongs to "+rowName(field).toLowerCase()+" "+field.id+". A different ID points to different rows. Retry with the original ID."}
}

export function useWorkflow(sample:Field) {
  const preset = sample.row==="customer" ? fields[0] : sample
  const [field,setField] = useState(preset)
  const [draft,edit] = useState(payload(preset))
  const [last,setLast] = useState<Attempt>()
  const sequence = useRef(0)
  const stored = useRef<ReturnType<typeof prepareWorkflow>|null>(null)
  function clear() {
    stored.current?.clear()
    stored.current = null
  }
  function change(next:Field) {
    clear()
    setField(next)
    edit(payload(next))
    setLast(undefined)
  }
  useLayoutEffect(()=>{
    change(preset)
    return clear
  },[preset])
  function run(next:Field,from:Attempt["from"],input=payload(next),omit=false) {
    if (next!==field || from==="hero") change(next)
    edit(input)
    const attempt = {from,number:++sequence.current}
    try {
      const outcome = check(next,input,omit,()=>stored.current ??= prepareWorkflow(next))
      setLast({...attempt,outcome})
    } catch {
      clear()
      setLast({...attempt,outcome:{kind:"unavailable",title:"Couldn’t run these checks here",message:"Try the Node.js example below."}})
    }
  }
  return {field,last,draft,change,run,update:(text:string)=>{edit(text);setLast(undefined)}}
}

function Receipt({field,attempt}:{field:Field,attempt?:Attempt}) {
  const outcome = attempt?.outcome
  const result = outcome?.kind==="verified" ? outcome.result : null
  const report = result?.report ?? {[field.messageKey]:field.id,...reportDetails(field.row)}
  const blocked = outcome?.kind==="blocked"
  return <div className="receipt" tabIndex={-1} role="group" aria-label={field.scenario+" results"}>
    <div className="receipt-line">
      <span>{stories[field.row].report}</span>
      <b>{rowName(field)} {field.id}
        {Object.entries(report).filter(([key])=>key!==field.messageKey).map(([key,value])=>
          <span key={key}>&nbsp;{key==="amount_usd" ? "$"+value : value}</span>)}
      </b>
    </div>
    <div className="receipt-line">
      <span>Queue</span>
      {blocked ? <b>Rejected by the app</b> : !outcome ? <b>Waiting for a job</b> :
        outcome.kind==="unavailable" ? <b>Unavailable</b> :
        <code>{payload(field,outcome.kind==="miss" ? outcome.id : field.id)}</code>}
    </div>
    <div className="receipt-worker">
      <strong>{blocked ? "Message check" : field.worker}</strong>
      {result ? <div className="check-results">
        {[["ID "+field.id,result.recovered],["Wrong ID "+(field.id+1),result.mismatch],["Missing row",result.incomplete]].map(([label,value],index)=>
          <div className="receipt-line" key={label}>
            <span>{label} <small>{result.counts[index]}/{field.decoys.length+1} rows</small></span>
            <b>{value ?? "No value returned"}</b>
          </div>)}
      </div> : outcome && outcome.kind!=="verified" ? <div className="job-diagnosis" id={"queue-error-"+field.row}>
        <strong>{outcome.title}</strong>
        <p>{outcome.message}</p>
        {outcome.kind==="miss" && <b>{outcome.found} of {outcome.expected} rows · No value returned</b>}
        {blocked && <b>0 lookups · No job queued</b>}
      </div> : <p>After the app checks access, the worker uses the ID to find the reference and checks all {field.decoys.length+1} encrypted rows.</p>}
    </div>
  </div>
}
export function Workflow({field,workflow,ready,children}:{
  field:Field,workflow:ReturnType<typeof useWorkflow>,ready:boolean,children?:ReactNode
}) {
  const {draft,last:attempt,run,update} = workflow
  const story = stories[field.row]
  const outcome = attempt?.outcome
  const result = outcome?.kind==="verified" ? outcome.result : undefined
  const region = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const help = "queue-hint-"+field.row
  const issue = "queue-error-"+field.row
  useLayoutEffect(()=>{
    if (!attempt) return
    const frame = requestAnimationFrame(()=>{
      const block = region.current
      if (!block || !block.getClientRects().length) return
      const hero = attempt.from==="hero"
      if (hero) heading.current?.focus({preventScroll:true})
      const target = block.closest("#when")
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
      if (hero && target && block.getBoundingClientRect().bottom-target.getBoundingClientRect().top+padding+
            parseFloat(getComputedStyle(target).scrollMarginTop)<=window.innerHeight) {
        target.scrollIntoView({block:"start"})
        return
      }
      const receipt = block.querySelector<HTMLElement>(".receipt")!
      if (block.offsetHeight+padding+8<=window.innerHeight) block.scrollIntoView({block:hero ? "start" : "nearest"})
      else receipt.scrollIntoView({block:"start"})
      const focus = document.activeElement?.getBoundingClientRect()
      if (focus && (focus.bottom<=padding || focus.top>=window.innerHeight)) receipt.focus({preventScroll:true})
    })
    return ()=>cancelAnimationFrame(frame)
  },[attempt])
  if (!story) return <p>{field.use}</p>
  const note = !attempt || !outcome ? "" : outcome.kind==="verified"
    ? "Run "+attempt.number+" complete. "+field.worker+" received "+outcome.result.recovered+". Wrong ID and missing row returned no value."
    : outcome.title+". "+outcome.message
  const tryJob = (input:string,missing=false)=>run(field,"inline",input,missing)
  const original = ()=>tryJob(payload(field))
  function action() {
    switch (outcome?.kind) {
      case "verified": return {text:"Try ID "+(field.id+1),run:()=>tryJob(payload(field,field.id+1))}
      case "blocked": return {text:"Retry with ID only",run:original}
      case "miss": return {text:outcome.id===field.id ? "Fetch all "+outcome.expected+" rows" : "Retry ID "+field.id,run:original}
      case "unavailable": return {text:"Try again",run:()=>tryJob(draft)}
      default: return {text:"Test message",run:()=>tryJob(draft)}
    }
  }
  const next = action()
  return <div className="workflow">
    <div className="workflow-run" ref={region}>
      <div className="workflow-story">
        <h3 ref={heading} tabIndex={-1}>{story.action}</h3>
        <p>{result
          ? <>The queue kept only <code>{field.messageKey}</code>. The worker used its key to recover the {field.name.toLowerCase()}.</>
          : story.lead}</p>
        {ready ? <>
          <label className="queue-editor">
            <span>Queue message <small id={help}>Sample data only</small></span>
            <textarea rows={2} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={512}
              aria-label="Queue message" aria-describedby={outcome?.kind==="blocked" ? help+" "+issue : help} aria-invalid={outcome?.kind==="blocked" || undefined}
              value={draft} onChange={event=>update(event.target.value)}
              autoCorrect="off" aria-keyshortcuts="Control+Enter Meta+Enter"
              onKeyDown={event=>{
                if (event.key==="Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault()
                  tryJob(draft)
                }
              }}/>
          </label>
          <div className="workflow-actions">
            <button type="button" className="run-job" onClick={next.run}>
              {next.text} <ArrowRightIcon size={16} aria-hidden="true"/>
            </button>
            <button type="button" onClick={()=>tryJob(JSON.stringify({[field.messageKey]:field.id,[story.secret]:field.value}))}>
              Include {story.secret.replace("_"," ")}</button>
            <button type="button" onClick={()=>tryJob(payload(field),true)}>Omit one row</button>
          </div>
        </> : <p className="queue-static">Queue only <code>{payload(field)}</code>. Run the example with Node.js below.</p>}
      </div>
      <Receipt field={field} attempt={attempt}/>
      <span role="status" className="sr-only" aria-atomic="true">{note}</span>
    </div>
    <div className="workflow-links">{children}</div>
    <LocalRun field={field} result={result}/>
  </div>
}
