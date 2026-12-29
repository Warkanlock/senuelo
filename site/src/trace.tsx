import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react"
import { ArrowRightIcon, DatabaseIcon, KeyIcon, LockKeyIcon, TableIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { short, type Field, type Opened } from "./demo"
import type { StackProps } from "./stack"

type Props = StackProps & {
  field:Field, draft:string, opened:Opened | null, advance:()=>void, error:string
}

// A single selectable hexagon for each of the 256 ciphertext bytes.
// This excludes both the public nonce and the authentication tag.
const cells = Array.from({length:256},(_,i)=>{
  const row=i>>4
  return {x:11+(i%16)*20+(row%2)*10, y:13+row*17.32}
})

function HexMap({slot,cell,choose}:{slot:Props["sample"]["slots"][number],cell:number,choose:(index:number)=>void}) {
  function locate(e:PointerEvent<SVGSVGElement>) {
    const m=e.currentTarget.getScreenCTM()
    if (!m || !e.isPrimary || (e.type==="pointermove" && e.pointerType!=="mouse")) return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
    let best=144, found=-1
    for (const [i,{x,y}] of cells.entries()) {
      const d=(x-p.x)**2+(y-p.y)**2
      if (d<best) {best=d; found=i}
    }
    if (found!==-1 && found!==cell) choose(found)
  }
  function navigate(e:KeyboardEvent) {
    const next: Record<string,number> = {
      ArrowRight:cell+1,ArrowLeft:cell-1,ArrowDown:cell+16,ArrowUp:cell-16,Home:0,End:255
    }
    if (Object.hasOwn(next,e.key)) {
      e.preventDefault()
      choose(Math.min(255,Math.max(0,next[e.key])))
    }
  }
  const start=slot.start+24
  return <svg viewBox="-3 -1 338 288" className="hex-map" role="slider" tabIndex={0}
    aria-label={"Ciphertext bytes in slot "+slot.index} aria-valuemin={start} aria-valuemax={start+255}
    aria-valuenow={start+cell} aria-valuetext={"Byte "+(start+cell)+", 0x"+slot.ciphertext.slice(cell*2,cell*2+2)}
    onPointerMove={locate} onPointerDown={locate} onKeyDown={navigate}>
    <defs><path id="hex" d="M0 -10.35L9 -5.15V5.15L0 10.35L-9 5.15V-5.15Z"/></defs>
    {cells.map(({x,y},i)=><use key={i} x={x} y={y} href="#hex" data-active={cell===i}
      fill={["#dbe5fe","#a6bdff","#6287f5","#2e51d6"][slot.shades[i]]}/>)}
    <circle cx={cells[cell].x} cy={cells[cell].y} r={3.3} fill="white"/>
  </svg>
}

function Route({stage,field,sample,opened,draft}:Props) {
  const active=stage!=="field"
  return <div className="route" data-state={stage}>
    <div className="node">
      <KeyIcon size={22}/><b>Your app</b>
      <code>{active ? field.context : draft || "Enter a sample"}</code>
      <span>{active?"Field context":"1 real value + 3 decoys"}</span>
    </div>
    <svg viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
      <defs><marker id="tip" orient="auto" markerWidth="6" markerHeight="6" refX="5" refY="3">
        <polygon points="0,0 6,3 0,6" fill="#708ad7" stroke="none"/>
      </marker></defs>
      <path markerEnd="url(#tip)" d="M0 100H20C64 100 30 47 76 47H98"/>
      <path markerEnd="url(#tip)" d="M20 100C64 100 30 153 76 153H98"/>
    </svg>
    <div className="stores">
      <div className="node"><TableIcon size={20}/><b>Application row</b>
        <code>{active ? short(sample.code) : field.column}</code>
        <span>32-byte reference</span>
      </div>
      <div className="node"><DatabaseIcon size={20}/><b>Record table</b>
        <code>{active ? short(sample.token) : "Lookup token"}</code>
        <span>Lookup token → four encrypted slots</span>
      </div>
    </div>
    <svg viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
      <path markerEnd="url(#tip)" d="M0 153H22C67 153 36 100 80 100M0 47H22C67 47 36 100 80 100H98"/>
    </svg>
    <div className="node">
      <LockKeyIcon size={22}/><b>{opened?"Opened secret":"Authorized read"}</b>
      <code>{opened?.value ?? "Key + context"}</code>
      <span>{opened?"All four slots verified":"Return one value"}</span>
    </div>
  </div>
}

function meaning(text:string, cell:number) {
  if (cell===0) return "The encrypted role marks this value as a secret or a decoy."
  if (cell<=2) return "This byte covers part of the two-byte length."
  const bytes = new TextEncoder().encode(text)
  if (cell>=3+bytes.length) return "This byte covers padding. Each slot hides the length of its value."
  return "This byte covers byte "+(cell-2)+" of the "+bytes.length+" UTF-8 bytes in this value."
}

// Connect the selected slot to its byte even when the text wraps or fonts load.
function Thread({index, cell}:{index:number,cell:number}) {
  const ref=useRef<SVGSVGElement>(null)
  useEffect(()=>{
    const svg=ref.current!, root=svg.parentElement!
    if (!window.ResizeObserver) return
    const pick=root.querySelectorAll(".slot-picks button")[index]
    const mark=root.querySelector(".hex-map circle")!
    function connect() {
      const area=root.getBoundingClientRect(), a=pick.getBoundingClientRect(), b=mark.getBoundingClientRect()
      const x=a.right-area.left, y=a.top+a.height/2-area.top
      const end=b.left+b.width/2-area.left, top=b.top+b.height/2-area.top
      const bend=(root.querySelector(".hex-map")!.getBoundingClientRect().left-area.left-x)*.55
      svg.querySelector("path")!.setAttribute("d",`M${x} ${y}C${x+bend} ${y},${x+bend} ${top},${x+bend*1.75} ${top}H${end}`)
    }
    connect()
    const observer=new window.ResizeObserver(connect)
    observer.observe(root)
    observer.observe(pick)
    observer.observe(root.querySelector(".hex-map")!)
    return ()=>observer.disconnect()
  },[index,cell])
  return <svg ref={ref} className="thread" aria-hidden="true">
    <g stroke="white" strokeWidth="4"><path id="thread-path" fill="none"/></g>
    <use href="#thread-path" stroke="#142766" strokeWidth="2"/>
  </svg>
}

export function Trace(props:Props) {
  const {field,opened,stage,sample,inspect,selected,advance,error}=props
  const [hover,point] = useState<number|null>(null)
  const index=hover ?? selected
  const slot=sample.slots[index]
  const cell=props.cell ?? 3
  const candidate=opened?.candidates[index]
  const offset=slot.start+24+cell
  return <section id="flow">
    <div className="section-head">
      <h2>Where the secret goes</h2>
      <a className="text-link" href="./spec/#31-record-layout">Record format <ArrowRightIcon size={16}/></a>
    </div>
    <p>{field.use}</p>
    <Route {...props}/>
    <div className="flow-note">
      <p>{stage==="field" ? "Your app supplies these four values. Señuelo picks a random slot for the real value and encrypts each slot separately." :
        opened ? "The app used its key, the field context and the reference to derive the lookup token. It fetched one record and checked all four slots." :
        "The app saved two rows. The reference stays in the application row. The lookup token indexes the encrypted record. The key stays with the app."}</p>
      {opened ? <a href="#storage">Back to the secret ↑</a> :
        <Button onClick={advance}>{stage==="field"?"Add secret":"Open secret"}<ArrowRightIcon size={16}/></Button>}
    </div>
    {error && <p role="alert">{error} <a href="#storage">Edit sample</a></p>}
    {stage==="field" ? <dl className="input-values" aria-label="Values before encryption">
      {props.candidates?.map(({role,text})=><div key={role}>
        <dt>{role}</dt><dd><code>{text || "Enter a sample"}</code></dd>
      </div>)}
    </dl> :
    <div className="hive spread">
      <Thread index={index} cell={cell}/>
      <div>
        <h3>{opened?"Trace a byte to its slot":"What the database sees"}</h3>
        <p>{opened?"Select a slot, then hover over a cell, tap it or use the arrow keys. Each hexagon is one encrypted byte.":
          "All four slots have the same size. Open the secret to see which inputs the demo placed in them."}</p>
        <div className="slot-picks" onPointerLeave={()=>point(null)}>
          {sample.slots.map(({index:i})=><button key={i} type="button" aria-pressed={selected===i}
            data-active={index===i} onPointerEnter={e=>{if(e.pointerType==="mouse") point(i)}}
            onFocus={()=>point(null)} onClick={()=>{point(null);inspect(i,27)}}>
            <small>Slot {i}</small>
            <b>{opened?.candidates[i].role ?? "Encrypted"}</b>
            <code>{opened?.candidates[i].text ?? "296 bytes"}</code>
          </button>)}
        </div>
        <p className="hint">{opened?
          <>The demo remembers where it put each input. Those labels stay out of the database. Only the secret comes back from <code>open()</code>.</> :
          "Each slot contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag."}</p>
      </div>
      <div className="tracer">
        <HexMap slot={slot} cell={cell} choose={i=>inspect(index,i+24)}/>
        <div className="byte-path">
          <span>Byte {offset} <code>0x{slot.ciphertext.slice(cell*2,cell*2+2)}</code></span>
          <span>Slot {index} · {candidate?.role ?? "Encrypted"}</span>
          {candidate && <code>{candidate.text}</code>}
        </div>
        <p className="hint">{candidate ? meaning(candidate.text,cell) :
          "A ciphertext byte identifies a position in the record. It cannot tell you which slot holds the secret."}</p>
      </div>
    </div>}
  </section>
}
