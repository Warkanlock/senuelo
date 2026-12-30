import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react"
import { CornersOutIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react/ssr"

type Point = {x:number, y:number}
type Box = Point & {width:number, height:number, owner:string}
export type Card = Point & {id:string, width:number, content:ReactNode}
export type GraphSize = {width:number, linear:boolean}
export type Link = {from:string, to:string, active:boolean, vertical?:boolean, start?:number, end?:number}

const origin = {x:0,y:0}
const initial = {...origin,scale:1}
type Drag = {pointer:number, card?:string, start:Point, offset:Point}

// Anchor measurements are local to each card. Panning and dragging only change
// the transforms, so pointer movement never has to measure text or table rows.
function useAnchors(cards:Card[]) {
  const plane = useRef<HTMLDivElement>(null)
  const [anchors,setAnchors] = useState(new Map<string,Box>())
  useLayoutEffect(()=>{
    const root = plane.current!
    const elements = root.querySelectorAll<HTMLElement>(".dag-node")
    function measure() {
      const scale = root.getBoundingClientRect().width / root.clientWidth
      if (!scale) return
      const next = new Map<string,Box>()
      elements.forEach((el,i)=>{
        const {id,x,y,width} = cards[i]
        const box = el.getBoundingClientRect()
        next.set(id,{owner:id,x,y,width,height:box.height/scale})
        for (const row of el.querySelectorAll<HTMLElement>("[data-anchor]")) {
          const rect = row.getBoundingClientRect()
          next.set(row.dataset.anchor!,{owner:id,x,width,y:y+(rect.top-box.top)/scale,height:rect.height/scale})
        }
      })
      setAnchors(next)
    }
    const observer = new ResizeObserver(measure)
    elements.forEach(el=>observer.observe(el))
    measure()
    return ()=>observer.disconnect()
  },[cards])
  return {plane,anchors}
}

function curve(start:Point, end:Point, vertical:boolean) {
  const {x,y} = start
  const bend = Math.max(12,Math.abs(vertical ? end.y-y : end.x-x)/2)
  const dx = vertical ? 0 : bend, dy = vertical ? bend : 0
  return `M${x} ${y} C${x+dx} ${y+dy} ${end.x-dx} ${end.y-dy} ${end.x} ${end.y}`
}

type Graph = {cards:Card[],links:Link[]}

export function Dag({cards,links,linear}:Graph & {linear:boolean}) {
  if (linear) return <ol className="dag-list" role="list">
    {cards.map(({id,content})=><li key={id}>{content}</li>)}
  </ol>
  return <Canvas cards={cards} links={links}/>
}

function Canvas({cards,links}:Graph) {
  const {plane,anchors} = useAnchors(cards)
  const [view,setView] = useState(initial)
  const [offsets,setOffsets] = useState<Record<string,Point>>({})
  const drag = useRef<Drag | null>(null)
  const moved = useRef(false)
  const arrow = useId()

  function zoom(factor:number) {
    const scale = Math.max(.55,Math.min(2.2,view.scale*factor))
    setView({scale,x:view.x*scale/view.scale,y:view.y*scale/view.scale})
  }
  function reset() {
    setView(initial)
    setOffsets({})
  }
  function begin(e:PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button!==0) return
    moved.current = false
    if (e.pointerType==="touch" && view.scale<=1) return
    const el = e.target as HTMLElement
    const card = el.closest("[data-anchor]") ? undefined : el.closest<HTMLElement>(".dag-node")?.dataset.id
    drag.current = {pointer:e.pointerId,card,start:{x:e.clientX,y:e.clientY},
      offset:card ? offsets[card] ?? origin : view}
    // Keep a tap on the original button, even when the pointer starts on an icon.
    const target = el.closest("button") ?? e.currentTarget
    target.setPointerCapture(e.pointerId)
  }
  function move(e:PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (!gesture || gesture.pointer!==e.pointerId || !(e.buttons&1)) return
    const {card,start,offset} = gesture
    const dx = e.clientX-start.x, dy = e.clientY-start.y
    if (!moved.current && Math.hypot(dx,dy)<4) return
    moved.current = true
    if (card) {
      setOffsets({...offsets,[card]:{x:offset.x+dx/view.scale,y:offset.y+dy/view.scale}})
    } else {
      setView({...view,x:offset.x+dx,y:offset.y+dy})
    }
  }
  function finish(e:PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer===e.pointerId) drag.current = null
  }
  function revealFocus(e:FocusEvent<HTMLDivElement>) {
    if (!e.target.matches(":focus-visible") || drag.current) return
    const frame = e.currentTarget.getBoundingClientRect()
    const item = e.target.getBoundingClientRect()
    if (item.width>frame.width || item.height>frame.height) return reset()
    if (item.left<frame.left || item.right>frame.right || item.top<frame.top || item.bottom>frame.bottom) {
      setView({...view,x:view.x+frame.x-item.x+(frame.width-item.width)/2,
        y:view.y+frame.y-item.y+(frame.height-item.height)/2})
    }
  }
  function point(box:Box,vertical:boolean,at:number,source:boolean) {
    const shift = offsets[box.owner] ?? origin
    const side = source ? 1 : 0
    return {x:box.x+shift.x+box.width*(vertical ? at : side),
      y:box.y+shift.y+box.height*(vertical ? side : at)}
  }

  return <>
    <div className="dag" data-zoomed={view.scale>1} onPointerDown={begin} onPointerMove={move}
      onPointerCancel={finish} onPointerUp={finish} onLostPointerCapture={finish} onFocusCapture={revealFocus}
      onClickCapture={e=>{if (moved.current && e.detail) e.stopPropagation()}}>
      <div className="dag-plane" ref={plane} style={{transform:`translate(${view.x}px,${view.y}px) scale(${view.scale})`}}>
        <svg className="dag-lines" aria-hidden="true">
          <defs>
            {["active","idle"].map(state=><marker key={state} id={arrow+state} orient="auto"
              markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="9" refX="13" refY="4.5">
              <path d="M0 0L8 4.5L0 9Z" className={"dag-arrow "+state}/>
            </marker>)}
          </defs>
          {links.map(({from,to,active,vertical=false,start=.5,end=.5})=>{
            const source = anchors.get(from), target = anchors.get(to)
            if (!source || !target) return null
            const a = point(source,vertical,start,true), b = point(target,vertical,end,false)
            const state = active ? "active" : "idle"
            return <g key={from+"-"+to}>
              <path className={"dag-edge "+state} d={curve(a,b,vertical)} markerEnd={"url(#"+arrow+state+")"}/>
              <circle cx={a.x} cy={a.y} r="4.5"/>
              <circle cx={b.x} cy={b.y} r="4.5"/>
            </g>
          })}
        </svg>
        {cards.map(({id,x,y,width,content})=>{
          const delta = offsets[id] ?? origin
          return <div key={id} data-id={id} className="dag-node"
            style={{width,transform:`translate(${x+delta.x}px,${y+delta.y}px)`}}>{content}</div>
        })}
      </div>
    </div>
    <div className="graph-tools" role="group" aria-label="Graph controls">
      <button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>zoom(1.2)} disabled={view.scale>=2.2}><PlusIcon/></button>
      <button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>zoom(1/1.2)} disabled={view.scale<=.55}><MinusIcon/></button>
      <button type="button" aria-label="Reset view" title="Reset view" onClick={reset}><CornersOutIcon/></button>
    </div>
  </>
}
