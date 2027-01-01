import { LessonHeader, LessonPath } from "./lesson"
import { useEffect, useEffectEvent, useRef } from "react"
import { ArrowRightIcon, CheckCircleIcon, LockKeyIcon, QueueIcon, XCircleIcon } from "@phosphor-icons/react/ssr"
import { contextFor, fields, short } from "./demo"
import { useGuideSample } from "./guide-sample"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

// A fresh bookmark selects its workflow. Returning to the same history entry
// should show the current sample, even if the reader changed fields elsewhere.
function markWorkflow(row:string) {
  const history = window.history
  const prefix = location.hash.startsWith("#run-") ? "#run-" : "#workflow-"
  const hash = prefix+row
  history.replaceState({...history.state,guideWorkflow:hash},"",hash)
}

export function UseCases() {
  const {field, current, changeField, saved, count, result, error, viewStored, run:attempt, ready, continueExample} = useGuideSample()
  const sample = saved?.sample
  const slotCount = count+1
  const workflow=fields[field]
  const {row,id,worker,column,messageKey}=current
  const requestedId=result?.id ?? id
  const label=row==="deploy" ? "deployment" : row
  const opened=result?.opened
  const missed=result?.opened===null
  const outcome=opened ? "opened" : missed ? "miss" : sample ? "stored" : "idle"
  const output=useRef<HTMLDivElement>(null)
  const followWorkflow = useEffectEvent(()=>{
    const index = fields.findIndex(item=>location.hash==="#workflow-"+item.row || location.hash==="#run-"+item.row)
    if (index<0) return
    if (window.history.state?.guideWorkflow===location.hash) {
      if (index!==field) markWorkflow(workflow.row)
      return
    }
    markWorkflow(fields[index].row)
    if (index!==field) changeField(index)
    else continueExample()
  })
  useEffect(()=>{
    // Let the sample restore before marking a fresh bookmark as visited.
    if (!ready) return
    const follow = ()=>followWorkflow()
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[ready])
  function chooseWorkflow(value:string) {
    if (location.hash.startsWith("#workflow-")) markWorkflow(value)
    changeField(fields.findIndex(item=>item.row===value))
  }
  function run(action:"match"|"other") {
    attempt(action)
    // Reveal the result on narrow screens without moving focus from the action.
    requestAnimationFrame(()=>output.current?.scrollIntoView?.({block:"nearest"}))
  }

  return <section id="use-cases" className="exercise" aria-labelledby="uses-title">
    <LessonHeader at="use-cases"/>
    <div className="section-head">
      <h3 id="uses-title">Try a different ID</h3>
      <a className="text-link" href="#storage">How it works <ArrowRightIcon size={16}/></a>
    </div>
    <p className="use-lead">This exercise uses one packed v2 record. Change the ID in the queue message. The same reference only works with the original ID. Switching workflows resets the example. <a href="#when">Search more use cases</a>.</p>
    <Tabs value={workflow.row} onValueChange={chooseWorkflow}>
      <TabsList aria-label="Choose a workflow">
        {fields.map(item=><TabsTrigger key={item.row} value={item.row}><span id={"workflow-"+item.row}>{item===workflow ? current.scenario : item.scenario}</span></TabsTrigger>)}
      </TabsList>
      {fields.map(item=><TabsContent key={item.row} value={item.row} className="job">
        <div className="job-story">
          <h3>{current.heading}</h3>
          <p>{current.use}</p>
          <div className="job-controls">
            <p>Use the same reference for {label} {id} and {label} {id+1}.</p>
            <div>
              <Button type="button" data-attempt="match" onClick={()=>run("match")}>Open for {label} {id}</Button>
              <Button type="button" variant="outline" data-attempt="other" onClick={()=>run("other")}>Try {label} {id+1}</Button>
            </div>
            {error ? <p role="alert">{error} <a href="#sample">Edit sample</a></p> :
              <p className="hint">Runs in this tab. No jobs or messages are sent.</p>}
            {sample && <a href="#slots" className="text-link" onClick={viewStored}>What if someone copies both tables? <ArrowRightIcon size={16}/></a>}
          </div>
        </div>
        <div className="job-trace">
          <div className="queue-line">
            <span><QueueIcon size={21} aria-hidden="true"/>Queue message</span>
            <code className="queue-payload">{'{ "'+messageKey+'": '}<b>{requestedId}</b>{' }'}</code>
          </div>
          <dl className="stores">
            <div>
              <dt>Stored reference<code>{column}</code></dt>
              <dd>{sample ? short(sample.code) : "32-byte reference"}</dd>
            </div>
            <div>
              <dt>Stored lookup token<code>senuelo_records_v2.token</code></dt>
              <dd><span className="stored-token">{sample ? short(sample.token) : "32-byte token"}</span><small>{slotCount} encrypted slots</small></dd>
            </div>
          </dl>
          <div ref={item===workflow ? output : undefined} className="worker-result" role="status" aria-atomic="true" data-outcome={outcome}>
            <div>
              {opened ? <CheckCircleIcon size={22}/> : missed ? <XCircleIcon size={22}/> : <LockKeyIcon size={22}/>}
              <strong>{worker}</strong>
              <code className="worker-value">{opened?.value ?? (missed ? "No value returned" : "Waiting for lookup")}</code>
            </div>
            <p>{missed ? <>The key and reference stayed the same. Using ID {requestedId} produced a different token, so no record matched.</> :
              opened ? <>The token matched. Señuelo checked all {slotCount} slots and returned only the original value for {label} {requestedId}.</> :
              <>Your app authorizes the request. The worker uses its key, the reference and the field details to calculate a lookup token. That token identifies the entire record.</>}</p>
            <div className="job-context">
              <span>Field context</span><code>{result?.context ?? contextFor(current,id)}</code>
              {result && <><span>Calculated token</span><code className="calculated">{short(result.token)}</code></>}
            </div>
          </div>
        </div>
      </TabsContent>)}
    </Tabs>
    <p><a href="#javascript">Run the packed lookup in JavaScript</a> or <a href="#quickstart">compare the separate rows workflow</a>.</p>
    <LessonPath at="use-cases"/>
  </section>
}
