import { createContext, useContext, useEffect, useRef, useState } from "react"
import {
  Background, Handle, MarkerType, Position, ReactFlow,
  type Edge, type Node, type NodeProps, type ReactFlowInstance
} from "@xyflow/react"
import {
  ArrowsClockwiseIcon, CornersOutIcon, DatabaseIcon, GraphIcon, KeyIcon,
  LockKeyIcon, MinusIcon, PhoneIcon, PlusIcon, StackIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import { fields } from "./demo"
import type { Example } from "./home-demo"

const parts = {
  input: {
    name:"Input value", icon:PhoneIcon,
    detail:"Edit the number to see the reference and encrypted record change. The demo runs in your browser."
  },
  decoys: {
    name:"Decoys", icon:StackIcon,
    detail:"Your app supplies fictional values. Señuelo puts the real value in a random position and encrypts every entry separately."
  },
  seal: {
    name:"Señuelo", icon:LockKeyIcon,
    detail:"Señuelo encrypts the value and its decoys in one record. Encrypt again to see the reference and record change while the service recovers the same value."
  },
  reference: {
    name:"Customer table", icon:TableIcon,
    detail:"The customer row keeps a random reference. Export this table and the protected value stays in the separate table."
  },
  record: {
    name:"Separate table", icon:DatabaseIcon,
    detail:"One record holds four encrypted entries in this example. Each has the same size. No visible label identifies the real one."
  },
  open: {
    name:"Service", icon:KeyIcon,
    detail:"The service uses the customer ID, the reference and its key to find the record. It checks every entry and returns the original value."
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
  result:Example["result"], copy:boolean, current:Part, select:(part:Part)=>void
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
  const {result,copy,current,select} = useContext(View)!
  const {name,icon:Icon} = parts[part]
  const value = result?.recovered ?? "No value"
  const code = result?.reference
  const contents = {
    input:<code dir="auto">{value}</code>,
    decoys:<span>{fields[0].decoys.length} fictional values</span>,
    seal:<span>Encrypt with key</span>,
    reference:<><span>Random reference</span><code>{copy ? code : code && code.slice(0,5)+"…"+code.slice(-5)}</code></>,
    record:<><span>Encrypted record</span><span className="cipher-list">{result?.entries.map(entry=>copy
      ? <code key={entry}>{entry}</code>
      : <LockKeyIcon key={entry} size={16} weight="fill" aria-hidden="true"/>)}</span></>,
    open:<><span>Recover with key</span><code dir="auto">{value}</code></>
  }
  return <>
    {!copy && <Ports type="target" part={part} vertical={vertical}/>}
    <button type="button" aria-label={name} aria-pressed={current===part} className={"flow-step step-"+part}
      onClick={()=>select(part)}>
      <strong><Icon size={18} weight="bold" aria-hidden="true"/>{name}</strong>
      {contents[part]}
    </button>
    {!copy && <Ports type="source" part={part} vertical={vertical}/>}
  </>
}
const nodeTypes = {step:StepNode}

// Default positions belong to the viewport. React Flow owns user drags until a reset.
function layout(width:number,copy:boolean,vertical:boolean):Step[] {
  const step = (part:Part,x:number,y:number,w:number):Step=>({
    id:part,type:"step",position:{x,y},style:{width:w,pointerEvents:"all"},data:{part,vertical}
  })
  if(copy) {
    const stacked = width<540
    const w = Math.min(300,stacked?width-32:(width-64)/2)
    const x = (width-w)/2
    return stacked
      ? [step("reference",x,20,w),step("record",x,170,w)]
      : [step("reference",x-w/2-16,112,w),step("record",x+w/2+16,70,w)]
  }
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
  const {current,copy,result} = useContext(View)!
  const part = parts[current]
  const data = {
    input:[],decoys:fields[0].decoys,seal:[],
    reference:[result?.reference],record:result?.entries,open:[result?.recovered]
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
    {!copy && !!data?.length && <div className="inspected-values">
      {data.map((entry,i)=><code key={i} dir="auto">{entry}</code>)}
    </div>}
  </div>
}

export function StorageFigure(example:Example) {
  const {result, update} = example
  const canvas = useRef<HTMLDivElement>(null)
  const instance = useRef<ReactFlowInstance<Step> | null>(null)
  const [width,setWidth] = useState(0)
  const [touch,setTouch] = useState(false)
  const [zoomed,setZoomed] = useState(false)
  const [copy,setCopy] = useState(false)
  const [current,select] = useState<Part>("seal")
  const [reset,setReset] = useState(0)
  useEffect(()=>{
    setTouch(matchMedia("(pointer:coarse)").matches)
    const observer = new ResizeObserver(([entry])=>setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(canvas.current!)
    return ()=>observer.disconnect()
  },[])
  const vertical = width<760
  const movable = !touch || zoomed
  function show(database:boolean) {
    setCopy(database)
    select(database?"record":"seal")
  }
  return <div className="storage-graph" role="region" aria-label="Field storage graph">
    <View.Provider value={{current,select,result,copy}}>
      <div className="flow-toolbar">
        <div role="group" aria-label="View">
          <button type="button" aria-pressed={!copy} onClick={()=>show(false)}><GraphIcon aria-hidden="true"/>App flow</button>
          <button type="button" aria-pressed={copy} onClick={()=>show(true)}><DatabaseIcon aria-hidden="true"/>Database copy</button>
        </div>
        <button type="button" aria-label="Encrypt again" title="Encrypt again" disabled={!result}
          onClick={()=>{if(result) update(result.recovered)}}>
          <ArrowsClockwiseIcon aria-hidden="true"/><span>Encrypt again</span>
        </button>
      </div>
      <div className="flow-canvas" ref={canvas} data-copy={copy} data-movable={movable}>
        {width>0 ? <ReactFlow<Step> key={width+"-"+copy+"-"+reset}
          onInit={flow=>{instance.current=flow;setZoomed(false)}}
          onMoveEnd={(_,view)=>setZoomed(view.zoom>1)}
          panOnDrag={movable} nodesDraggable={movable}
          defaultNodes={layout(width,copy,vertical)} nodeTypes={nodeTypes}
          edges={copy?[]:connections(current)}
          nodesConnectable={false} edgesReconnectable={false} elementsSelectable={false}
          nodesFocusable={false} edgesFocusable={false} deleteKeyCode={null}
          zoomOnDoubleClick={false} zoomOnScroll={false} preventScrolling={false}
          autoPanOnNodeDrag={false} minZoom={.55} maxZoom={2.2}>
          <Background gap={18} size={1.1} color="#cbd3e5"/>
        </ReactFlow> : <img src="./locations.svg" alt="A customer table holds a reference. A separate table holds the encrypted value and its decoys. The service needs its key to recover the value."/>}
        <div className="graph-tools" role="group" aria-label="Graph controls">
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>instance.current?.zoomIn()}><PlusIcon/></button>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>instance.current?.zoomOut()}><MinusIcon/></button>
          <button type="button" aria-label="Reset view" title="Reset view" onClick={()=>setReset(n=>n+1)}><CornersOutIcon/></button>
        </div>
      </div>
      <Inspector {...example}/>
    </View.Provider>
  </div>
}
