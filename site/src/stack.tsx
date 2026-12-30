import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type MouseEvent } from "react"
import { ArrowDownRightIcon } from "@phosphor-icons/react/ssr"
import type { Selection } from "./fixture"
import type { Stage } from "./fixture"
import { cells, positions } from "./slot-grid"
import { layout, mountScene } from "./scene"

function engrave(tones:number[]) {
  const shades = ["", "", "", ""]
  cells.forEach(({x,y},i) => {
    const tone = tones[i]
    shades[tone] += `M${x} ${y}h9v9h-9Z`
  })
  return shades
}

function cellAt(e: Pick<MouseEvent,"clientX" | "clientY" | "target">) {
  const face = (e.target as Element | null)?.closest<SVGGElement>("[data-face]")
  const matrix = face?.getScreenCTM()
  if (!matrix) return
  const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
  const x = Math.floor((point.x+99)/11), y = Math.floor((point.y+99)/11)
  if (x >= 0 && x < 18 && y >= 0 && y < 18) return positions.get(18*y+x)
}

function Probe({ciphertext,cell}:{ciphertext:string,cell:number}) {
  const {x,y} = cells[cell]
  const hex = ciphertext.slice(cell*2, cell*2+2)
  return <g transform={`translate(${x-y} ${(x+y+9)/2})`} pointerEvents="none">
    <g className="cell-marker">
      <path d="M-11 0L0 -5.5L11 0L0 5.5Z" fill="#101528" stroke="white" strokeWidth="2"/>
      <path d="M0 0V-18" stroke="#101528" strokeWidth="1.5"/>
      <rect x="-31" y="-50" width="62" height="34" rx="6" fill="#101528"/>
      <text fill="white" textAnchor="middle" y="-27">0x{hex}</text>
    </g>
  </g>
}
const edge = "M-223 -5Q-233 0 -223 5L-10 111.5Q0 116.5 10 111.5L223 5Q233 0 223 -5L10 -111.5Q0 -116.5 -10 -111.5Z"
const rim = "M-228 0Q-228 2.5 -223 5L-10 111.5Q0 116.5 10 111.5L223 5Q228 2.5 228 0"
const pins = Array.from({length:26}, (_,i) => "M"+(i*4)+" 0v7").join("")

export const Surface = memo(function Surface({index,tones}: {index:number,tones:number[]}) {
  return <>
    <path d={edge} transform="translate(0 24)" fill="#203fa8" opacity=".16"/>
    <path d={edge} transform="translate(0 19)" fill="var(--edge)"/>
    <path d={rim+"v16q0 2.5 -5 5L10 127.5Q0 132.5 -10 127.5L-223 21q-5 -2.5 -5 -5Z"} fill="var(--lip)"/>
    <path d="M0 114L10 111.5 223 5Q228 2.5 228 0v16q0 2.5 -5 5L10 127.5 0 130Z" fill="var(--edge)"/>
    <path d={rim} transform="translate(0 13)" fill="none" stroke="white" strokeOpacity=".4"/>
    <g transform="matrix(1 .5 0 1 -210 14)" fill="var(--print)">
      <text fontSize="10" y="8" letterSpacing="1">SNL / {String(index).padStart(2,"0")}</text>
      <path d={pins} transform="translate(76 0)" stroke="currentColor" strokeWidth="1.6" opacity=".65"/>
    </g>
    <g transform="matrix(1 -.5 0 1 22 106)" fill="var(--print)">
      <path d="M0 1h27v5H0zM32 1h7v5h-7zM44 1h7v5h-7z"/>
      <path d={pins} transform="translate(85 0)" stroke="currentColor"/>
    </g>
    <path d={edge} fill="var(--surface)" stroke="var(--keyline)" strokeWidth="1.5"/>
    <path d={edge} transform="scale(.97)" fill="none" stroke="var(--print)" opacity=".58"/>
    <g data-face="" transform="matrix(1 .5 -1 .5 0 0)">
      <rect x="-99" y="-99" width="198" height="198" fill="transparent"/>
      <rect x="-103" y="-103" width="206" height="206" rx="5" fill="none" stroke="var(--inked)" opacity=".48"/>
      {engrave(tones).map((d,i) => <path key={i} data-tone={i} d={d} fill="var(--inked)" opacity={[.08,.22,.46,.86][i]}/>)}
      <path d="M-94 -94h188v188h-188Z" stroke="var(--print)" strokeDasharray="1 10" opacity=".6" fill="none"/>
      {[-94,94].flatMap(x=>[-94,94].map(y=>
        <circle key={x+','+y} cx={x} cy={y} r="3.5" fill="var(--edge)" stroke="var(--print)"/>))}
      <rect x="-42" y="-42" width="84" height="84" rx="10" fill="var(--edge)" stroke="var(--print)" strokeWidth="1"/>
      <rect x="-40" y="-40" width="80" height="80" rx="9" fill="var(--surface)" stroke="var(--inked)" strokeWidth="1"/>
      <g fill="none" stroke="var(--print)" strokeWidth="6.5">
        {[0,1,2,3].map(i=><path key={i} d="M-28 -11C-9 -39 9 0 28 -27" transform={`translate(0 ${i*12})`}/>)}
      </g>
    </g>
  </>
})

// The plates move, but the labels keep the same tap targets in every stage.
function Callout({index, x, y, height}: {index:number, x:number, y:number, height:number}) {
  return <g className="callout">
    <path className="lead" fill="none" stroke="currentColor" strokeWidth="1.5" markerStart="url(#pin)"/>
    <path d={`M${x} ${y}L268 6l12 -12h9`} fill="none" stroke="currentColor" strokeWidth="1.5"/>
    <circle cx={x} cy={y} r="3" fill="currentColor"/>
    <rect x="278" y={-6-height/2} width="68" height={height} rx="8" fill="transparent"/>
    <text x="295" y="0" fill="currentColor">{String(index).padStart(2,"0")}</text>
  </g>
}

function parallax(e: PointerEvent<SVGSVGElement>) {
  if (e.pointerType !== "mouse" || e.currentTarget.parentElement?.dataset.renderer) return
  const bounds = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty("--dx", (20 * ((e.clientX - bounds.left) / bounds.width - .5)) + "px")
  e.currentTarget.style.setProperty("--dy", (14 * ((e.clientY - bounds.top) / bounds.height - .5)) + "px")
}

function layerStyle(local:number, geometry:ReturnType<typeof layout>) {
  const {last,mid,spread,gap,labelY} = geometry
  const x = (local-mid)*spread
  const y = 263.5 + (local-mid)*gap - labelY(local)
  const style = {
    "--level":3*(last-local)/last, "--shift-x":x+"px", "--shift-y":y+"px",
    "--pose":`var(--pose-${local})`, "--counter":`var(--counter-${local})`
  } as CSSProperties
  return {style,transform:`translate(290 ${labelY(local)})`}
}

export type StackProps = Omit<Selection,"select"> & {
  candidates?: {role:string,text:string}[], stage:Stage, cell:number | null, inspect:(index:number,byte?:number)=>void
}

export function Stack({sample:{slots},stage,selected,inspect,cell,candidates}: StackProps) {
  const geometry = layout({slots,stage,selected})
  const {start,end,last,mid,spread,gap,labelY} = geometry
  const [hover,previewCell] = useState<{layer:number,cell:number} | null>(null)
  const preview = hover && hover.layer>=start && hover.layer<end ? hover : null
  const canvas = useRef<HTMLCanvasElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const scene = useRef<ReturnType<typeof mountScene>>(undefined)
  const mouse = useRef<{clientX:number,clientY:number} | null>(null)
  useEffect(()=>{
    // Check the byte again when the plate finishes moving under a still pointer.
    const settled = () => {
      const point = mouse.current
      if (!point) return
      const target = document.elementFromPoint(point.clientX, point.clientY)
      const layer = target?.closest("[data-layer]")?.getAttribute("data-layer")
      const cell = target ? cellAt({...point,target}) : undefined
      previewCell(layer && cell !== undefined ? {layer:Number(layer),cell} : null)
    }
    scene.current = mountScene(canvas.current!, svg.current!, {slots,stage,selected},settled)
    return ()=>scene.current?.dispose()
  },[])
  useEffect(()=>{
    mouse.current = null
    previewCell(null)
  },[slots,start])
  useEffect(()=>scene.current?.update({slots,stage,selected}),[slots,stage,selected])
  const pinned = cell === null ? null : {layer:selected,cell}
  const probe = stage==="field" ? null : preview || pinned
  function choose(layer:number,cell?:number) {
    mouse.current = null
    previewCell(null)
    inspect(layer,stage==="field" || cell === undefined ? undefined : 24+cell)
  }
  const active = preview?.layer ?? selected
  const slot = slots[active]
  const candidate = candidates?.[active]
  const kind = stage==="field" ? "inputs" : "encrypted slots"
  return <figure className="stack" data-stage={stage} aria-label={`Explore ${slots.length} ${kind}`}>
    <div className="blueprint" aria-hidden="true">
      <svg viewBox="0 0 640 544">
        <defs>
          <pattern id="dot-grid" width="24" height="12" patternUnits="userSpaceOnUse">
            <path d="M6 3h1M18 9h1" fill="none" stroke="#849aca" strokeWidth="1.6" strokeLinecap="round"/>
          </pattern>
          <filter id="soft" x="-50%" width="200%" y="-50%" height="200%">
            <feGaussianBlur stdDeviation="14"/>
          </filter>
        </defs>
        <g aria-hidden="true">
          <path fill="url(#dot-grid)" opacity=".36" d="M0 0H640V544H0Z"/>
          <g stroke="#a9bae3" strokeWidth=".85" fill="none">
            <path d="M0 5l640 320M0 293l586-293M0 223l640 320M0 511l640-320"/>
            <path d="M290 0v544M62 148V391M518 148V391M290 27L62 141l228 114 228-114Z" strokeDasharray="3 5"/>
          </g>
          <path className="shadow" d={edge} transform={`translate(290 ${297.5+mid*gap})`} fill="#3762cc" filter="url(#soft)" opacity=".28"/>
          <path d={edge} transform="translate(290 399) scale(1.07)" fill="none" stroke="#97abe3" strokeDasharray="4 6"/>
          {[[62,36],[518,36],[62,507],[518,507]].map(([x,y])=>
            <path key={x+','+y} stroke="#5f79be" strokeWidth="1.5" d={`M${x-5} ${y}h10m-5 -5v10`}/>)}
        </g>
      </svg>
    </div>
    <canvas ref={canvas} width={640} height={544} aria-hidden="true"/>
    <svg ref={svg} viewBox="0 0 640 544" role="group" aria-label="Select a layer"
      onPointerMove={e=>{
        if (e.pointerType==="mouse") mouse.current = {clientX:e.clientX, clientY:e.clientY}
        parallax(e)
      }} onPointerLeave={e => {
        mouse.current = null
        previewCell(null)
        e.currentTarget.style.removeProperty("--dx")
        e.currentTarget.style.removeProperty("--dy")
      }}>
      <defs>
        <marker id="pin" markerWidth="6" markerHeight="6" refX="3" refY="3">
          <circle cx="3" cy="3" r="2" fill="#6880c8"/>
        </marker>
      </defs>
      {slots.slice(start,end).reverse().map(({index:i,shades})=>{
        const local = i-start
        return <g key={i} role="button" tabIndex={0} aria-pressed={selected===i}
          aria-label={(stage==="field"?"Explore input ":"Explore slot ")+String(i).padStart(2,"0")} data-layer={i}
          aria-description={stage==="field"?undefined:"Use the left and right arrows to inspect ciphertext bytes."}
          {...layerStyle(local,geometry)}
          onPointerMove={e=>{
            if (e.pointerType !== "mouse") return
            const cell = cellAt(e)
            if (cell !== preview?.cell || preview?.layer !== i) {
              previewCell(cell === undefined ? null : {layer:i,cell})
            }
          }}
          onPointerLeave={()=>previewCell(null)}
          onClick={e=>choose(i,e.detail ? cellAt(e) : undefined)}
          onKeyDown={e=>{
            const key = e.key
            if (key === "Enter" || key === " ") {
              e.preventDefault()
              choose(i)
            } else if (stage!=="field" && (key === "ArrowRight" || key === "ArrowLeft")) {
              e.preventDefault()
              const delta = key === "ArrowRight" ? 1 : -1
              const cell = pinned?.layer === i ? pinned.cell+delta : 0
              choose(i,Math.max(0,Math.min(cell,255)))
            }
          }}>
          <g className="slab">
            <g className="lift"><Surface index={i} tones={shades}/></g>
          </g>
          <Callout index={i} x={232+(local-mid)*spread} y={269.5+(local-mid)*gap-labelY(local)}
            height={Math.min(64,390/last-2)}/>
        </g>
      })}
      {probe && (probe.layer===start || preview) && <g aria-hidden="true"
        {...layerStyle(probe.layer-start,geometry)} pointerEvents="none">
        <g className="slab">
          <g className="lift" data-active={probe.layer===selected}><Probe ciphertext={slots[probe.layer].ciphertext} cell={probe.cell}/></g>
        </g>
      </g>}
    </svg>
    <figcaption>
      {slots.length>end-start && <label className="stack-scrubber">
        <span>{stage==="field" ? "Inputs" : "Slots"} {start}–{end-1} of {slots.length}</span>
        <input type="range" min={0} max={slots.length-1} value={selected}
          style={{"--progress":selected/(slots.length-1)*100+"%"} as CSSProperties}
          aria-label={stage==="field"?"Select an input":"Select an encrypted slot"}
          aria-valuetext={`${stage==="field"?"Input":"Slot"} ${selected}`}
          onChange={event=>choose(event.currentTarget.valueAsNumber)}/>
      </label>}
      <span aria-live="polite">
        {stage==="field" ? "Preview · Input "+active : "Slot "+active}
        {candidate && <> · {candidate.role} <code>{candidate.text}</code></>}
        {probe && <> · Byte {slot.start+24+probe.cell} · 0x{slot.ciphertext.slice(probe.cell*2,probe.cell*2+2)}</>}
        {!candidate && !probe && " · Encrypted"}
      </span>
      <a href={stage==="field"?"#flow":"#bytes"}>{stage==="field"?"See inputs":"Trace this slot"} <ArrowDownRightIcon size={16} aria-hidden="true"/></a>
    </figcaption>
  </figure>
}
