import { createContext, useContext } from "react"
import { Handle, MarkerType, Position, type Edge, type Node, type NodeProps } from "@xyflow/react"
import {
  CheckCircleIcon, DatabaseIcon, KeyIcon, LockKeyIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import type { Example, CheckedRow } from "./home-demo"

type TracePart = "reference" | "key" | "record" | "open"
export type TraceNode = Node<{part:TracePart, compact:boolean},"trace">
type Trace = {
  result:Example["result"], copy:boolean, selected?:string, select:(id:string)=>void
}
export const TraceView = createContext<Trace | null>(null)

// The lookup and the copy use the same rows in database order. Only the
// service view draws links, and only after the SDK verified the complete set.
export function traceLayout(width:number, copy:boolean, compact:boolean):TraceNode[] {
  const node = (part:TracePart,x:number,y:number,w:number):TraceNode=>({
    id:part,type:"trace",position:{x,y},style:{width:w,pointerEvents:"all"},data:{part,compact}
  })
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

function link(source:TracePart,target:TracePart,port:string,active=true):Edge {
  const color = active ? "#244adc" : "#a4b2d3"
  return {
    id:source+"-"+target+"-"+port,source,target,sourceHandle:port,targetHandle:port,
    animated:active,style:{stroke:color,strokeWidth:active ? 2 : 1.5},
    markerEnd:{type:MarkerType.ArrowClosed,color,width:9,height:9}
  }
}

export function traceEdges(rows:CheckedRow[], compact:boolean, selected?:string):Edge[] {
  if (!rows.length) return []
  const edges = [link("reference","key","ref")]
  if (compact) edges.push(link("key","record","all"))
  for (const {id} of rows) {
    const active = !selected || selected===id
    if (!compact) edges.push(link("key","record",id,active))
    edges.push(link("record","open",id,active))
  }
  return edges
}

function port(type:"target"|"source",id:string,position:Position,top?:string) {
  return <Handle key={type+id} id={id} type={type} position={position} style={{top}}/>
}

function SharedTable({compact}:{compact:boolean}) {
  const {copy,result,selected,select} = useContext(TraceView)!
  return <div className="trace-card trace-table">
    <strong><DatabaseIcon aria-hidden="true"/>Shared table</strong>
    <div className="trace-columns"><span>Row ID</span><span>Encrypted<span className="trace-full"> value</span></span></div>
    {compact && !copy && port("target","all",Position.Top)}
    {result?.rows.map(({id,entry})=>{
      const matched = !copy && result.checked.some(row=>row.id===id)
      const data = {"data-id":id, "data-entry":entry}
      const cells = <>
        <code>{id.slice(0,compact && !copy ? 4 : 7)}</code>
        <span><LockKeyIcon weight="fill" aria-hidden="true"/><code>{compact && !copy ? entry.slice(0,5) : entry}</code></span>
      </>
      if (copy) return <div key={id} className="trace-row" {...data}>{cells}</div>
      return <button key={id} type="button" className="trace-row nodrag" {...data}
        data-matched={matched || undefined} aria-label={"Row "+id+(matched?", fetched":", skipped")}
        aria-pressed={selected===id} onClick={()=>select(id)}>
        {matched && !compact && port("target",id,Position.Left)}
        {cells}
        {matched && port("source",id,Position.Right)}
      </button>
    })}
  </div>
}

export function TraceStep({data:{part,compact}}:NodeProps<TraceNode>) {
  const {result,copy,selected,select} = useContext(TraceView)!
  const rows = result?.checked ?? []
  if (part==="record") return <SharedTable compact={compact}/>
  if (part==="reference") return <div className="trace-card trace-ref">
    <strong><TableIcon aria-hidden="true"/>One customer</strong>
    <span>Reference</span>
    <code>{result?.reference}</code>
    {!copy && port("source","ref",compact ? Position.Right : Position.Bottom)}
  </div>
  if (part==="key") return <div className="trace-card trace-key">
    {port("target","ref",compact ? Position.Left : Position.Top)}
    <strong><KeyIcon aria-hidden="true"/>Service key</strong>
    <span>Outside the database</span>
    <b>Find {rows.length} rows</b>
    {compact ? port("source","all",Position.Bottom) :
      rows.map(({id},i)=>port("source",id,Position.Right,(20+i*20)+"%"))}
  </div>
  return <div className="trace-card trace-checks">
    <strong><CheckCircleIcon aria-hidden="true"/><span>Verified<span className="trace-full"> by service</span></span></strong>
    {rows.map(({id,original})=><button type="button" key={id} className="trace-result nodrag" data-id={id} data-original={original}
      aria-label={(original ? "Original" : "Decoy")+", row "+id}
      aria-pressed={selected===id} onClick={()=>select(id)}>
      {port("target",id,Position.Left)}
      <code>{id.slice(0,7)}</code>
      <span>{original ? "Original" : "Decoy"}</span>
    </button>)}
    <div className="trace-output">
      <span>Returned value</span>
      <code dir="auto">{result?.recovered}</code>
    </div>
  </div>
}

export function TraceInspector() {
  const {result,copy,selected} = useContext(TraceView)!
  const row = result?.rows.find(row=>row.id===selected)
  const checked = result?.checked.find(row=>row.id===selected)
  return <div className="flow-inspector" role="status">
    {copy ? <div>
      <strong>The database gets row IDs. The service keeps the key.</strong>
      <p>Each row holds an ID and an encrypted value. No column links it to a customer or labels it as a decoy. Query logs can still reveal which rows belong together.</p>
    </div> : row ? <div>
      <strong>Row <code>{row.id}</code></strong>
      <p>{!checked ? "This row belongs to the other customer. Its ID falls outside the four the service requested." :
        checked.original ? <>The demo placed your value <code dir="auto">{checked.input}</code> here. The service verified all four rows before returning it.</> :
        <>The demo placed the decoy <code>{checked.input}</code> here. If this row is missing or changed, the service returns nothing.</>}</p>
    </div> : <div>
      <strong>How does the service know which row to use?</strong>
      <p>It calculates four IDs from its key, the reference and the field settings. It checks all four rows and returns only the original. The demo remembers each row’s role so you can select it here.</p>
    </div>}
    {checked && !checked.original ? <a href="./explorer.html#value-rows">Try a missing row</a> :
      <a href="./guides.html#separate-rows">See the code</a>}
  </div>
}
