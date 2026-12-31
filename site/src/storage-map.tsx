import { useEffect, useRef, useState } from "react"
import { Dag, type Card, type Link, type GraphSize } from "./dag"
import {
  ArrowRightIcon, ArrowsClockwiseIcon, DatabaseIcon, GraphIcon, KeyIcon,
  LockKeyIcon, PhoneIcon, StackIcon, TableIcon, TextTIcon
} from "@phosphor-icons/react/ssr"
import { rowName, type Field } from "./demo"
import type { Example } from "./home-demo"
import { focusPlayback } from "./key-playback"
import { RowTrace, tracePage, TracePages, TraceInspector } from "./row-trace"

const graphParts = (field:Field)=>({
  input: {
    name:"Input value", icon:field.field.endsWith("phone") ? PhoneIcon : TextTIcon,
    detail:"Edit the value to generate a fresh reference and new encrypted rows."
  },
  decoys: {
    name:"Decoys", icon:StackIcon,
    detail:"These are the fake values before encryption. The service reads them alongside yours so the database sees a group of rows."
  },
  seal: {
    name:"Señuelo", icon:LockKeyIcon,
    detail:`The ${rowName(field).toLowerCase()} table keeps a random reference. The shared table holds one encrypted row for your value and one for each decoy.`
  },
  reference: {
    name:rowName(field)+" table", icon:TableIcon,
    detail:"This random code tells the service which value you need. By itself it cannot tell anyone where the rows are or what they contain."
  },
  record: {
    name:"Shared table", icon:DatabaseIcon, detail:""
  },
  open: {
    name:"Service", icon:KeyIcon,
    detail:`After authorization, the ${field.worker.toLowerCase()} combines its key, the reference and the field details to calculate the row IDs. It opens every match and returns the value labeled real.`
  }
})
type Part = keyof ReturnType<typeof graphParts>
type AppView = {input:string,returned?:string,parts:ReturnType<typeof graphParts>, result:Example["result"], current:Part, select:(part:Part)=>void}

function StepNode({part,parts,result,current,select,input,returned}:AppView & {part:Part}) {
  const {name,icon:Icon} = parts[part]
  const code = result?.reference
  const contents = {
    input:<code dir="auto">{result ? input : "No value"}</code>,
    decoys:<span>{result ? result.decoys.length : 0} fictional {result?.decoys.length===1?"value":"values"}</span>,
    seal:<span>Encrypt with key</span>,
    reference:<><span>Random reference</span><code>{code && code.slice(0,5)+"…"+code.slice(-5)}</code></>,
    record:<>
      <span>{result ? result.rows.length+" encrypted rows" : "No rows"}</span>
      {result && <span className="trace-invite">Trace {result.decoys.length+1} rows <ArrowRightIcon aria-hidden="true"/></span>}
    </>,
    open:returned ? <><span>Recovered with key</span><code dir="auto">{returned}</code></> : <span>Waiting for key</span>
  }
  return <button type="button" aria-pressed={part==="record" ? undefined : current===part}
    className={"flow-step step-"+part} onClick={()=>select(part)}>
    <strong><Icon size={18} weight="bold" aria-hidden="true"/>{name}</strong>
    {contents[part]}
  </button>
}
const views = [
  ["flow","App flow",GraphIcon],["lookup","Key lookup",KeyIcon],["copy","Database copy",DatabaseIcon]
] as const
type Mode = typeof views[number][0]

function AppFlow({width,linear,...view}:AppView & GraphSize) {
  const vertical = width<760
  const link = (from:Part,to:Part,start=.5,end=.5):Link=>({
    from,to,vertical,start,end,active:from===view.current || to===view.current
  })
  const links = [
    link("input","seal",.5,.28),link("decoys","seal",.5,.72),
    link("seal","reference",.28),link("seal","record",.72),
    link("reference","open",.5,.28),link("record","open",.5,.72)
  ]
  const step = (id:Part,x:number,y:number,width:number):Card=>({
    id,x,y,width,content:<StepNode {...view} part={id}/>
  })
  return <Dag linear={linear} cards={layout(width,vertical,step)} links={links}/>
}

function layout(width:number,vertical:boolean,step:(id:Part,x:number,y:number,width:number)=>Card) {
  if(vertical) {
    const w = Math.min(185, Math.floor((width-36)/2))
    const mid = (width-w)/2
    const gap = Math.min((width-2*w)/2-10,58)
    const left = mid-w/2-gap, right = mid+w/2+gap
    return [step("input",left,16,w),step("decoys",right,16,w),step("seal",mid,128,w),
      step("reference",left,240,w),step("record",right,240,w),step("open",mid,372,w)]
  }
  const w = Math.min(186,Math.round((width-172)/4))
  const stride = (width-48-w)/3
  return [
    step("input",24,52,w),step("decoys",24,212,w),step("seal",24+stride,132,w),
    step("reference",24+stride*2,38,w),step("record",24+stride*2,198,w),step("open",width-24-w,118,w)
  ]
}

function Inspector({value,returned,error,update,ready,current,result,select,parts}:Example & AppView) {
  const part = parts[current]
  const data = {
    input:[],decoys:result?.decoys,seal:[],
    reference:[result?.reference],record:[],open:returned ? [returned] : []
  }[current]
  return <div className="flow-inspector">
    <div role="status" aria-atomic="true">
      <strong>{part.name}</strong>
      <p>{part.detail}</p>
    </div>
    {current==="input" && <div className="graph-input">
      <label htmlFor="graph-value">Change input value</label>
      <input id="graph-value" value={value} onChange={e=>update(e.target.value)} disabled={!ready}
        autoComplete="off" spellCheck={false} autoCapitalize="off" aria-invalid={!!error}
        aria-describedby="graph-error"/>
      <span id="graph-error" role="status">{error}</span>
    </div>}
    {current==="seal" && <button type="button" className="primary-link"
      onClick={()=>select("record")}>Trace the lookup <ArrowRightIcon aria-hidden="true" size={18}/></button>}
    {!!data?.length && <div className="inspected-values" tabIndex={data.length>4?0:undefined}>
      {data.map((entry,i)=><code key={i} dir="auto">{entry}</code>)}
    </div>}
  </div>
}

export function StorageFigure({example}:{example:Example}) {
  const {result, update, playback, value} = example
  const returned = playback.returned?.recovered
  const app = {input:value,returned,parts:graphParts(example.field)}
  const {parts} = app
  const canvas = useRef<HTMLDivElement>(null)
  const [mode,setMode] = useState<Mode>("flow")
  const [size,setSize] = useState<GraphSize>({width:0,linear:false})
  const [row,setRow] = useState<string>()
  const [offset,setOffset] = useState(0)
  const [refreshed,setRefreshed] = useState<string>()
  const lookupButton = useRef<HTMLButtonElement>(null)
  const [current,select] = useState<Part>("seal")
  useEffect(()=>{
    function followLookup() {
      if (location.hash!=="#key-lookup") return
      const graph = document.getElementById("key-lookup")!
      const detail = graph.closest("details")
      if (detail) detail.open = true
      show("lookup")
      graph.scrollIntoView()
    }
    followLookup()
    window.addEventListener("hashchange",followLookup)
    const observer = new ResizeObserver(([entry])=>{
      const width = Math.floor(entry.contentRect.width)
      // The diagram uses pixel coordinates. Let enlarged text flow in reading order.
      const linear = parseFloat(getComputedStyle(document.documentElement).fontSize)>16 || width<280
      setSize(size=>size.width===width && size.linear===linear ? size : {width,linear})
    })
    observer.observe(canvas.current!)
    return ()=>{
      observer.disconnect()
      window.removeEventListener("hashchange",followLookup)
    }
  },[])
  const copy = mode==="copy"
  const selected = result?.rows.some(r=>r.id===row) ? row : undefined
  function show(next:Mode) {
    setMode(next)
    setRow(undefined)
    select("seal")
  }
  function inspect(part:Part) {
    if (part!=="record") return select(part)
    show("lookup")
    lookupButton.current?.focus()
  }
  const locked = mode==="lookup" && !returned
  const trace = result && {...tracePage(result,offset,playback.returned),copy:copy || locked,selected,select:(id:string)=>setRow(id===selected ? undefined : id)}
  return <div id="key-lookup" tabIndex={-1} className="storage-graph" role="region" aria-label="Field storage graph" aria-describedby="graph-intro">
    <div className="flow-toolbar">
      <div role="group" aria-label="View">
        {views.map(([id,title,Icon])=><button type="button" key={id}
          ref={id==="lookup" ? lookupButton : undefined} aria-pressed={mode===id} onClick={()=>show(id)}>
          <Icon aria-hidden="true"/>{title}
        </button>)}
      </div>
      <button type="button" aria-label="Encrypt again" title="Encrypt again" disabled={!result}
        onClick={()=>{if(result) setRefreshed(update(value))}}>
        <ArrowsClockwiseIcon aria-hidden="true"/><span>Encrypt again</span>
      </button>
    </div>
    {mode!=="flow" && trace && <TracePages {...trace} show={(start,id)=>{setOffset(start); setRow(id)}}/>}
    <span className="sr-only" role="status">{result && refreshed===result.reference &&
      "Encrypted again. The new reference starts with "+result.reference.slice(0,5)+"."}</span>
    <div className="flow-canvas" ref={canvas} data-view={mode} data-linear={size.linear || undefined}>
      {!size.width ? <img src="./locations.svg" alt={`The ${parts.reference.name.toLowerCase()} holds a reference. A shared table holds a separate encrypted row for each value and decoy. The service needs its key to recover the value.`}/> :
        mode==="flow" ? <AppFlow key={size.width} {...size} {...app} current={current} select={inspect} result={result}/> :
        trace ? <RowTrace key={size.width+mode} {...size} {...trace}/> :
        <div className="flow-empty" role="status">{example.error} <a href="#demo">Edit the value</a></div>}
    </div>
    {mode==="flow" ? <Inspector {...example} {...app} current={current} select={inspect}/> : trace && (locked ?
      <div className="flow-inspector">
        <p>The rows stay encrypted until the service uses its key.</p>
        <button type="button" className="primary-link" onClick={()=>{if (!playback.read) example.play(); focusPlayback()}}>
          {playback.read ? "Follow the lookup" : "Recover value"}
        </button>
      </div> : <TraceInspector {...trace}/>)}
  </div>
}
