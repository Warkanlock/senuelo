import { Dag, type Card, type Link, type GraphSize } from "./dag"
import {
  CheckCircleIcon, DatabaseIcon, KeyIcon, LockKeyIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import type { Example } from "./home-demo"

type TracePart = "reference" | "key" | "record" | "open"
type Trace = {
  result:NonNullable<Example["result"]>, copy:boolean, selected?:string, select:(id:string)=>void
}

// The lookup and the copy use the same rows in database order. Only the
// service view draws links, and only after the SDK verified the complete set.
export function RowTrace({width,linear,...trace}:Trace & GraphSize) {
  const compact = width<720
  const links:Link[] = []
  if (!trace.copy) {
    links.push({from:"reference",to:"key",vertical:!compact,active:true})
    if (compact) links.push({from:"key",to:"record",vertical:true,active:true})
    const rows = trace.result.checked
    rows.forEach(({id},index)=>{
      const active = !trace.selected || trace.selected===id
      if (!compact) links.push({from:"key",to:"row-"+id,start:(index+1)/(rows.length+1),active})
      links.push({from:"row-"+id,to:"verified-"+id,active})
    })
  }
  const node = (id:TracePart,x:number,y:number,width:number):Card=>({
    id,x,y,width,content:<TraceStep {...trace} part={id} compact={compact}/>
  })
  return <Dag linear={linear} cards={layout(width,trace.copy,compact,node)} links={links}/>
}

function layout(width:number,copy:boolean,compact:boolean,node:(id:TracePart,x:number,y:number,width:number)=>Card) {
  if (compact) {
    const pad = 12
    const gap = Math.min(56,width*.1)
    const left = Math.floor((width-pad*2-gap)*.54)
    const right = width-pad*2-gap-left
    if (copy) {
      const w = Math.min(width-2*pad,410)
      return [node("reference",(width-w)/2,14,w),node("record",(width-w)/2,118,w)]
    }
    return [node("reference",pad,14,left),node("key",width-pad-right,14,right),
      node("record",pad,132,left),node("open",width-pad-right,178,right)]
  }
  const w = Math.min(222,Math.floor(width*.248))
  const table = Math.min(312,Math.floor(width*.34))
  const x = (width-table)/2
  if (copy) return [node("reference",x-w+table/2-28,154,w),node("record",x+table/2+28,22,table)]
  return [node("reference",20,74,w),node("key",20,226,w),node("record",x,22,table),
    node("open",width-w-20,68,w)]
}

function SharedTable({compact,copy,result,selected,select}:Trace & {compact:boolean}) {
  return <div className="trace-card trace-table">
    <strong><DatabaseIcon aria-hidden="true"/>Shared table</strong>
    <div className="trace-columns"><span>Row ID</span><span>Encrypted<span className="trace-full"> value</span></span></div>
    {result.rows.map(({id,entry})=>{
      const matched = !copy && result.checked.some(row=>row.id===id)
      const data = {"data-id":id, "data-entry":entry}
      const cells = <>
        <code>{id.slice(0,compact && !copy ? 4 : 7)}</code>
        <span><LockKeyIcon weight="fill" aria-hidden="true"/><code>{compact && !copy ? entry.slice(0,5) : entry}</code></span>
      </>
      if (copy) return <div key={id} className="trace-row" {...data}>{cells}</div>
      return <button key={id} type="button" className="trace-row" data-anchor={"row-"+id} {...data}
        data-matched={matched || undefined}
        aria-pressed={selected===id} onClick={()=>select(id)}>
        <span className="sr-only">{matched ? "Fetched row" : "Skipped row"}</span>
        {cells}
      </button>
    })}
  </div>
}

function TraceStep({part,...trace}:Trace & {part:TracePart,compact:boolean}) {
  const {result,selected,select} = trace
  const rows = result.checked
  if (part==="record") return <SharedTable {...trace}/>
  if (part==="reference") return <div className="trace-card trace-ref">
    <strong><TableIcon aria-hidden="true"/>One customer</strong>
    <span>Reference</span>
    <code>{result.reference}</code>
  </div>
  if (part==="key") return <div className="trace-card trace-key">
    <strong><KeyIcon aria-hidden="true"/>Service key</strong>
    <span>Outside the database</span>
    <b>Find {rows.length} rows</b>
  </div>
  return <div className="trace-card trace-checks">
    <strong><CheckCircleIcon aria-hidden="true"/><span>Verified<span className="trace-full"> by service</span></span></strong>
    {rows.map(({id,original})=><button type="button" key={id} className="trace-result" data-anchor={"verified-"+id} data-id={id} data-original={original}
      aria-pressed={selected===id} onClick={()=>select(id)}>
      <code>{id.slice(0,7)}</code>
      <span>{original ? "Original" : "Decoy"}</span>
    </button>)}
    <div className="trace-output">
      <span>Returned value</span>
      <code dir="auto">{result.recovered}</code>
    </div>
  </div>
}

export function TraceInspector({result,copy,selected}:Trace) {
  const row = result.rows.find(row=>row.id===selected)
  const checked = result.checked.find(row=>row.id===selected)
  return <div className="flow-inspector">
    <div role="status" aria-atomic="true">
      {copy ? <>
        <strong>The database gets row IDs. The service keeps the key.</strong>
        <p>Each row holds an ID and an encrypted value. No column links it to a customer or labels it as a decoy. Query logs can still reveal which rows belong together.</p>
      </> : row ? <>
        <strong>Row <code>{row.id}</code></strong>
        <p>{!checked ? "This row belongs to the other customer. The service only requested the four IDs for your number." :
          checked.original ? <>The demo placed your value <code dir="auto">{checked.input}</code> here. The service verified all four rows before returning it.</> :
          <>The demo placed the decoy <code>{checked.input}</code> here. If this row is missing or changed, the service returns nothing.</>}</p>
      </> : <>
        <strong>How does the service know which row to use?</strong>
        <p>It calculates four IDs from its key, the reference and the field settings. It checks all four rows and returns only the original. Select a row to see its role. The demo remembers those labels separately.</p>
      </>}
    </div>
    {checked && !checked.original ? <a href="./explorer.html#value-rows">Try a missing row</a> :
      <a href="./guides.html#separate-rows">See the code</a>}
  </div>
}
