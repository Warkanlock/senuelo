import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react"
import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { Placement, SlotWindow, visibleSlots } from "./placement"
import type { Opened, RowsExample } from "./demo"
import { ValueRows } from "./value-rows"
import type { StackProps } from "./stack"

type Props = StackProps & {
  example?:RowsExample, opened:Opened | null, advance:()=>void, viewStored:()=>void, error:string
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
    const pick=root.querySelector(`.slot-picks [data-slot-index="${index}"]`)!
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
  const {opened,stage,sample,inspect,selected}=props
  const [hover,point] = useState<number|null>(null)
  const slots=visibleSlots(props)
  const index=hover!==null && slots.some(s=>s.index===hover) ? hover : selected
  const count=sample.slots.length
  const slot=sample.slots[index]
  const cell=props.cell ?? 3
  const candidate=opened?.candidates[index]
  const offset=slot.start+24+cell
  return <section id="flow">
    <div className="section-head">
      <h2>Why use decoys?</h2>
      <a className="text-link" href="./spec/#101-public-header-and-size">Record format <ArrowRightIcon size={16}/></a>
    </div>
    <p className="decoy-intro">Suppose someone copies both tables and knows which rows go together. <strong>Can they tell which slot your app will use?</strong></p>
    <p>A decoy is an invented value that fits the field. With {count-1} {count===2?"decoy":"decoys"}, this v2 record has {count} slots and takes {sample.recordBytes.toLocaleString("en-US")} bytes. The count is public. The <a href="./spec/#105-scope-and-limits">design goal</a> is to hide which slot holds your secret from a reader without the key.</p>
    <p><a href="#decoy-costs">How much does each extra decoy cost in v2?</a></p>
    <p><a href="#limits">Could I just hash the value or encrypt one column?</a></p>
    <Placement {...props}/>
    <ValueRows key={stage} count={count-1} example={props.example} save={props.advance} error={props.error}/>
    {stage!=="field" &&
    <div id="bytes" className="hive spread">
      <Thread index={index} cell={cell}/>
      <div>
        <h3>{opened?"Trace a byte to its slot":"Inspect the encrypted slots"}</h3>
        <p>{opened?"Select a slot, then hover over a cell, tap it or use the arrow keys. Each hexagon is one encrypted byte.":
          "Select a slot to explore its encrypted bytes. Hover over a cell, tap it or use the arrow keys."}</p>
        <SlotWindow {...props}/>
        <div className="slot-picks" onPointerLeave={()=>point(null)}>
          {slots.map(({index:i})=><button key={i} type="button" data-slot-index={i} aria-pressed={selected===i}
            data-active={index===i} onPointerEnter={e=>{if(e.pointerType==="mouse") point(i)}}
            onFocus={()=>point(null)} onClick={()=>{point(null);inspect(i,27)}}>
            <small>Slot {i}</small>
            <b>{opened?.candidates[i].role ?? "Encrypted"}</b>
            <code>{opened?.candidates[i].text ?? "296 bytes"}</code>
          </button>)}
        </div>
        <p className="hint">{opened?
          <>The demo remembers the input order and the secret’s position. Your app gets only the secret from <code>openV2()</code>.</> :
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
          "Each hexagon shows one encrypted byte. Open the secret to trace a byte back to its input."}</p>
      </div>
    </div>}
  </section>
}
