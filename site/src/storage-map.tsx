import { createContext, useContext, useEffect, useRef, useState } from "react"
import {
  Background, Handle, MarkerType, Position, ReactFlow,
  type Edge, type Node, type NodeProps, type ReactFlowInstance
} from "@xyflow/react"
import {
  ArrowRightIcon, ArrowsClockwiseIcon, CornersOutIcon, DatabaseIcon, GraphIcon, KeyIcon,
  LockKeyIcon, MinusIcon, PhoneIcon, PlusIcon, StackIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import { fields } from "./demo"
import type { Example } from "./home-demo"
import { TraceInspector, TraceStep, TraceView, traceEdges, traceLayout, type TraceNode } from "./row-trace"

const parts = {
  input: {
    name:"Input value", icon:PhoneIcon,
    detail:"Edit the number to see the reference and encrypted rows change. The demo runs in your browser."
  },
  decoys: {
    name:"Decoys", icon:StackIcon,
    detail:"Your app supplies fictional values. Señuelo puts the real value in a random position and encrypts every entry separately."
  },
  seal: {
    name:"Señuelo", icon:LockKeyIcon,
    detail:"The customer row contains a reference. The service keeps the key outside the database, so a copy of both tables still leaves the phone numbers encrypted."
  },
  reference: {
    name:"Customer table", icon:TableIcon,
    detail:"The reference lets you pass a customer record between systems without copying the phone number. It contains no list of row IDs."
  },
  record: {
    name:"Shared table", icon:DatabaseIcon, detail:""
  },
  open: {
    name:"Service", icon:KeyIcon,
    detail:"The service uses its key, the reference and field settings to find every row for this number. It checks them all before returning the number."
  }
}
type Part = keyof typeof parts
type Step = Node<{part:Part,vertical:boolean},"step">
const links: [Part,Part][] = [
  ["input","seal"],["decoys","seal"],["seal","reference"],
  ["seal","record"],["reference","open"],["record","open"]
]

function connections(current:Part):Edge[] {
  return links.map(([source,target])=>{
    const active = source===current || target===current
    const stroke = active ? "#244adc" : "#8799bd"
    return {
      id:source+"-"+target, source, target, animated:active,
      sourceHandle:target, targetHandle:source,
      style:{stroke,strokeWidth:active?2.4:1.8},
      markerEnd:{type:MarkerType.ArrowClosed, color:stroke, width:11, height:11}
    }
  })
}

const View = createContext<{
  result:Example["result"], current:Part, select:(part:Part)=>void
} | null>(null)

function Ports({part,vertical,type}:{part:Part,vertical:boolean,type:"source"|"target"}) {
  const incoming = type==="target"
  const ports = links.filter(link=>link[incoming?1:0]===part)
  const position = incoming ? (vertical?Position.Top:Position.Left) : (vertical?Position.Bottom:Position.Right)
  return ports.map((link,i)=>{
    const id = link[incoming?0:1]
    const offset = ports.length===1 ? "50%" : i===0 ? "28%" : "72%"
    return <Handle key={id} id={id} type={type} position={position} style={vertical?{left:offset}:{top:offset}}/>
  })
}

function StepNode({data:{part,vertical}}:NodeProps<Step>) {
  const {result,current,select} = useContext(View)!
  const {name,icon:Icon} = parts[part]
  const value = result?.recovered ?? "No value"
  const code = result?.reference
  const contents = {
    input:<code dir="auto">{value}</code>,
    decoys:<span>{fields[0].decoys.length} fictional values</span>,
    seal:<span>Encrypt with key</span>,
    reference:<><span>Random reference</span><code>{code && code.slice(0,5)+"…"+code.slice(-5)}</code></>,
    record:<>
      <span>{result ? result.rows.length+" encrypted rows" : "No rows"}</span>
      <span className="trace-invite">Trace 4 rows <ArrowRightIcon aria-hidden="true"/></span>
    </>,
    open:<><span>Recover with key</span><code dir="auto">{value}</code></>
  }
  return <>
    <Ports type="target" part={part} vertical={vertical}/>
    <button type="button" aria-label={name} aria-pressed={part==="record" ? undefined : current===part} className={"flow-step step-"+part}
      onClick={()=>select(part)}>
      <strong><Icon size={18} weight="bold" aria-hidden="true"/>{name}</strong>
      {contents[part]}
    </button>
    <Ports type="source" part={part} vertical={vertical}/>
  </>
}
type GraphNode = Step | TraceNode
const nodeTypes = {step:StepNode, trace:TraceStep}
const views = [
  ["flow","App flow",GraphIcon],["lookup","Key lookup",KeyIcon],["copy","Database copy",DatabaseIcon]
] as const
type Mode = typeof views[number][0]

// Default positions belong to the viewport. React Flow owns user drags until a reset.
function layout(width:number,vertical:boolean):Step[] {
  const step = (part:Part,x:number,y:number,w:number):Step=>({
    id:part,type:"step",position:{x,y},style:{width:w,pointerEvents:"all"},data:{part,vertical}
  })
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

function Inspector({value,error,update,ready}:Example) {
  const {current,result,select} = useContext(View)!
  const part = parts[current]
  const data = {
    input:[],decoys:fields[0].decoys,seal:[],
    reference:[result?.reference],record:[],open:[result?.recovered]
  }[current]
  return <div className="flow-inspector" role="status" aria-live="polite">
    <div>
      <strong>{part.name}</strong>
      <p>{part.detail}</p>
    </div>
    {current==="input" && <label className="graph-input">
      Change input value
      <input value={value} onChange={e=>update(e.target.value)} disabled={!ready}
        autoComplete="off" spellCheck={false} autoCapitalize="off" aria-invalid={!!error}/>
      {error && <span>{error}</span>}
    </label>}
    {current==="seal" && <button type="button" className="primary-link"
      onClick={()=>select("record")}>Trace the lookup <ArrowRightIcon aria-hidden="true" size={18}/></button>}
    {!!data?.length && <div className="inspected-values">
      {data.map((entry,i)=><code key={i} dir="auto">{entry}</code>)}
    </div>}
  </div>
}

export function StorageFigure(example:Example) {
  const {result, update} = example
  const canvas = useRef<HTMLDivElement>(null)
  const instance = useRef<ReactFlowInstance<GraphNode> | null>(null)
  const [width,setWidth] = useState(0)
  const [touch,setTouch] = useState(false)
  const [zoomed,setZoomed] = useState(false)
  const [mode,setMode] = useState<Mode>("flow")
  const [row,setRow] = useState<string>()
  const lookupButton = useRef<HTMLButtonElement>(null)
  const [current,select] = useState<Part>("seal")
  const [reset,setReset] = useState(0)
  useEffect(()=>{
    function followLookup() {
      if (location.hash==="#key-lookup") setMode("lookup")
    }
    followLookup()
    window.addEventListener("hashchange",followLookup)
    setTouch(matchMedia("(pointer:coarse)").matches)
    const observer = new ResizeObserver(([entry])=>setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(canvas.current!)
    return ()=>{
      observer.disconnect()
      window.removeEventListener("hashchange",followLookup)
    }
  },[])
  const vertical = width<760
  const movable = !touch || zoomed
  const copy = mode==="copy"
  const trace = mode!=="flow"
  const empty = trace && !result
  const compact = width<720
  const selected = result?.rows.some(r=>r.id===row) ? row : undefined
  function show(next:Mode) {
    setMode(next)
    setRow(undefined)
    select("seal")
  }
  function inspect(part:Part) {
    if (part!=="record") return select(part)
    show("lookup")
    lookupButton.current?.focus({preventScroll:true})
  }
  const edges = copy ? [] : trace ? traceEdges(result?.checked ?? [],compact,selected) : connections(current)
  return <div id="key-lookup" className="storage-graph" role="region" aria-label="Field storage graph">
    <View.Provider value={{current,select:inspect,result}}>
      <TraceView.Provider value={{result,copy,selected,select:id=>setRow(id===selected ? undefined : id)}}>
        <div className="flow-toolbar">
          <div role="group" aria-label="View">
            {views.map(([id,title,Icon])=><button type="button" key={id}
              ref={id==="lookup" ? lookupButton : undefined} aria-pressed={mode===id} onClick={()=>show(id)}>
              <Icon aria-hidden="true"/>{title}
            </button>)}
          </div>
          <button type="button" aria-label="Encrypt again" title="Encrypt again" disabled={!result}
            onClick={()=>{if(result) update(result.recovered)}}>
            <ArrowsClockwiseIcon aria-hidden="true"/><span>Encrypt again</span>
          </button>
        </div>
        <div className="flow-canvas" ref={canvas} data-view={mode} data-movable={movable}>
          {empty ? <div className="flow-empty" role="status">{example.error} <a href="#demo">Edit the value</a></div>
          : width>0 ? <ReactFlow<GraphNode> key={width+"-"+mode+"-"+reset+(trace ? result?.reference : "")}
            onInit={flow=>{instance.current=flow;setZoomed(false)}}
            onMoveEnd={(_,view)=>setZoomed(view.zoom>1)}
            panOnDrag={movable} nodesDraggable={movable}
            defaultNodes={trace ? traceLayout(width,copy,compact) : layout(width,vertical)} nodeTypes={nodeTypes}
            edges={edges}
            nodesConnectable={false} edgesReconnectable={false} elementsSelectable={false}
            nodesFocusable={false} edgesFocusable={false} deleteKeyCode={null}
            zoomOnDoubleClick={false} zoomOnScroll={false} preventScrolling={false}
            autoPanOnNodeDrag={false} minZoom={.55} maxZoom={2.2}>
            <Background gap={18} size={1.1} color="#cbd3e5"/>
          </ReactFlow> : <img src="./locations.svg" alt="A customer table holds a reference. A shared table holds a separate encrypted row for each value and decoy. The service needs its key to recover the value."/>}
          {!empty && <div className="graph-tools" role="group" aria-label="Graph controls">
            <button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>instance.current?.zoomIn()}><PlusIcon/></button>
            <button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>instance.current?.zoomOut()}><MinusIcon/></button>
            <button type="button" aria-label="Reset view" title="Reset view" onClick={()=>setReset(n=>n+1)}><CornersOutIcon/></button>
          </div>}
        </div>
        {!trace ? <Inspector {...example}/> : result && <TraceInspector/>}
      </TraceView.Provider>
    </View.Provider>
  </div>
}
