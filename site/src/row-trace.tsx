import { Dag, type Card, type Link, type GraphSize } from "./dag"
import {
  CheckCircleIcon, DatabaseIcon, KeyIcon, LockKeyIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import { rowName } from "./demo"
import type { Example, Preview } from "./home-demo"

// Render only the visible anchors. Recovery still checks the complete set.
const pageSize = 8
type Result = NonNullable<Example["result"]>
export function tracePage(result:Result,offset:number,read:Preview|null) {
  const start = offset<result.rows.length ? offset : 0
  const rows = result.rows.slice(start,start+pageSize)
  const ids = new Set(rows.map(row=>row.id))
  const checked = read?.checked.filter(row=>ids.has(row.id)) ?? []
  return {result:{...result,checked:read?.checked ?? [],recovered:read?.recovered},start,rows,checked}
}

type TracePart = "reference" | "key" | "record" | "open"
type Trace = ReturnType<typeof tracePage> & {
  copy:boolean, selected?:string, select:(id:string)=>void
}

export function TracePages({result,start,copy,show}:Trace & {show:(offset:number,id?:string)=>void}) {
  const total = result.rows.length
  if (total<=pageSize) return null
  const original = !copy && result.checked.find(row=>row.original)
  return <div className="trace-pages">
    <label>Rows
      <select aria-label="Shared table rows" value={start} onChange={event=>show(Number(event.target.value))}>
        {Array.from({length:Math.ceil(total/pageSize)},(_,i)=>{
          const first = i*pageSize
          return <option key={first} value={first}>{first+1}–{Math.min(first+pageSize,total)}</option>
        })}
      </select>
      of {total}
    </label>
    {original && <button type="button" onClick={()=>{
      const index = result.rows.findIndex(row=>row.id===original.id)
      show(index-index%pageSize,original.id)
    }}>Show real row</button>}
  </div>
}

// The lookup and the copy use the same rows in database order. Only the
// service view draws links, and only after the SDK verified the complete set.
export function RowTrace({width,linear,...trace}:Trace & GraphSize) {
  const compact = width<720
  const links:Link[] = []
  if (!trace.copy) {
    links.push({from:"reference",to:"key",vertical:!compact,active:true})
    if (compact) links.push({from:"key",to:"record",vertical:true,active:true})
    const rows = trace.checked
    rows.forEach(({id},index)=>{
      const active = !trace.selected || trace.selected===id
      if (!compact) links.push({from:"key",to:"row-"+id,start:(index+1)/(rows.length+1),active})
      links.push({from:"row-"+id,to:"verified-"+id,active})
    })
  }
  const node = (id:TracePart,x:number,y:number,width:number):Card=>({
    id,x,y,width,content:<TraceStep {...trace} part={id} compact={compact}/>
  })
  return <Dag linear={linear} cards={layout(width,trace.copy,compact,trace.checked.length>4,node)} links={links}/>
}

function layout(width:number,copy:boolean,compact:boolean,dense:boolean,node:(id:TracePart,x:number,y:number,width:number)=>Card) {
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
      node("record",pad,132,left),node("open",width-pad-right,dense?132:178,right)]
  }
  const w = Math.min(222,Math.floor(width*.248))
  const table = Math.min(312,Math.floor(width*.34))
  const x = (width-table)/2
  if (copy) return [node("reference",x-w+table/2-28,154,w),node("record",x+table/2+28,22,table)]
  return [node("reference",20,74,w),node("key",20,226,w),node("record",x,22,table),
    node("open",width-w-20,dense?22:68,w)]
}

function SharedTable({compact,copy,rows,checked,selected,select}:Trace & {compact:boolean}) {
  return <div className="trace-card trace-table">
    <strong><DatabaseIcon aria-hidden="true"/>Shared table</strong>
    <div className="trace-columns"><span>Row ID</span><span>Encrypted<span className="trace-full"> value</span></span></div>
    {rows.map(({id,entry})=>{
      const matched = !copy && checked.some(row=>row.id===id)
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
  const rows = trace.checked
  if (part==="record") return <SharedTable {...trace}/>
  if (part==="reference") return <div className="trace-card trace-ref">
    <strong><TableIcon aria-hidden="true"/>{rowName(result.field)} {result.field.id}</strong>
    <span>Reference</span>
    <code>{result.reference}</code>
  </div>
  if (part==="key") return <div className="trace-card trace-key">
    <strong><KeyIcon aria-hidden="true"/>Service key</strong>
    <span>Outside the database</span>
    <b>Find {result.checked.length} rows</b>
  </div>
  return <div className="trace-card trace-checks" data-dense={rows.length>4 || undefined}>
    <strong><CheckCircleIcon aria-hidden="true"/><span>Verified<span className="trace-full"> by service</span></span></strong>
    {!rows.length && <span className="trace-none">No matches on this page.</span>}
    {rows.map(({id,original})=><button type="button" key={id} className="trace-result" data-anchor={"verified-"+id} data-id={id} data-original={original}
      aria-pressed={selected===id} onClick={()=>select(id)}>
      <code>{id.slice(0,7)}</code>
      <span>{original ? "Real value" : "Decoy"}</span>
    </button>)}
    <div className="trace-output">
      <span>Returned value</span>
      <code dir="auto">{result.recovered}</code>
    </div>
  </div>
}

export function TraceInspector({result,copy,selected}:Trace) {
  const noun = rowName(result.field).toLowerCase()
  const count = result.checked.length
  const row = result.rows.find(row=>row.id===selected)
  const checked = result.checked.find(row=>row.id===selected)
  return <div className="flow-inspector">
    <div role="status" aria-atomic="true">
      {copy ? <>
        <strong>The service keeps its key outside the database.</strong>
        <p>Each row shows an ID and an encrypted value. No column marks the decoys or links rows to a reference. Query logs can still reveal which rows belong together.</p>
      </> : row ? <>
        <strong>Row <code>{row.id}</code></strong>
        <p>{!checked ? "The service skipped this row because it belongs to another "+noun+"." :
          checked.original ? <>Señuelo encrypted your value <code dir="auto">{checked.input}</code> in this row. The service checked all {count} rows before returning it.</> :
          <>Señuelo encrypted the decoy <code>{checked.input}</code> in this row. If the row changes or goes missing, the service returns nothing.</>}</p>
      </> : <>
        <strong>{count} of {result.rows.length} rows match {noun} {result.field.id}.</strong>
        <p>The key, reference and field details give the service the IDs of all {count} rows. It checks them together, then reads the hidden labels to pick the original. Select a row to see its label.</p>
      </>}
    </div>
    <a href="./guides.html#separate-rows">How separate rows work</a>
  </div>
}
