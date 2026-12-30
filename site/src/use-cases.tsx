import { useRef } from "react"
import { ArrowRightIcon, CheckCircleIcon, LockKeyIcon, QueueIcon, XCircleIcon } from "@phosphor-icons/react/ssr"
import { contextFor, fields, short, type Attempt } from "./demo"
import type { Sample } from "./fixture"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

type Props = {
  field:number, changeField:(index:number)=>void, sample?:Sample, slotCount:number, result:Attempt|null,
  error:string, viewStored:()=>void, attempt:(action:"match"|"other")=>void
}

export function UseCases({field,changeField,sample,slotCount,result,error,attempt,viewStored}:Props) {
  const current=fields[field]
  const {row,id,worker,column,messageKey}=current
  const requestedId=result?.id ?? id
  const label=row==="deploy" ? "deployment" : row
  const opened=result?.opened
  const missed=result?.opened===null
  const outcome=opened ? "opened" : missed ? "miss" : sample ? "stored" : "idle"
  const output=useRef<HTMLDivElement>(null)
  function run(action:"match"|"other") {
    attempt(action)
    // Reveal the result on narrow screens without moving focus from the action.
    requestAnimationFrame(()=>output.current?.scrollIntoView?.({block:"nearest"}))
  }

  return <section id="use-cases" aria-labelledby="uses-title">
    <div className="section-head">
      <h2 id="uses-title">Try a different ID</h2>
      <a className="text-link" href="./guides.html#storage">Database guide <ArrowRightIcon size={16}/></a>
    </div>
    <p className="use-lead">Change the ID in the queue message. The same reference only works with the original ID. Switching workflows resets the example. <a href="./guides.html#when">Search more use cases</a>.</p>
    <Tabs value={row} onValueChange={value=>changeField(fields.findIndex(item=>item.row===value))}>
      <TabsList aria-label="Choose a workflow">
        {fields.map(item=><TabsTrigger key={item.row} value={item.row}><span id={"workflow-"+item.row}>{item.scenario}</span></TabsTrigger>)}
      </TabsList>
      {fields.map(item=><TabsContent key={item.row} value={item.row} className="job">
        <div className="job-story">
          <h3>{item.heading}</h3>
          <p>{item.use}</p>
          <div className="job-controls">
            <p>Use the same reference for {label} {id} and {label} {id+1}.</p>
            <div>
              <Button type="button" data-attempt="match" onClick={()=>run("match")}>Open for {label} {id}</Button>
              <Button type="button" variant="outline" data-attempt="other" onClick={()=>run("other")}>Try {label} {id+1}</Button>
            </div>
            {error ? <p role="alert">{error} <a href="#storage">Edit sample</a></p> :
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
          <div ref={item===current ? output : undefined} className="worker-result" role="status" aria-atomic="true" data-outcome={outcome}>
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
  </section>
}
