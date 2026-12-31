import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowCounterClockwiseIcon, ArrowRightIcon, KeyIcon, LockKeyIcon, XIcon } from "@phosphor-icons/react/ssr"
import { rowName } from "./demo"
import type { Preview } from "./home-demo"

const steps = ["Reference","Find rows","Open rows","Return"]
const durations = [1600,1800,2000]
const last = steps.length-1

// Play a verified read in stages. The database view never receives these labels.
export function KeyPlayback({result,onClose}:{result:Preview,onClose:()=>void}) {
  const {reference,field,rows,checked,recovered} = result
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const positions = useRef(new Map<Element,DOMRect>())
  const [motion] = useState(()=>matchMedia("(prefers-reduced-motion: reduce)"))
  const [step,go] = useState(motion.matches ? last : 0)
  const [playing,run] = useState(!motion.matches)
  const opened = step>=2
  const returned = step===last
  const matches = new Map(checked.map(row=>[row.id,row]))
  const count = checked.length
  const captions = [
    "The reference is a random code. It tells you nothing about the value on its own.",
    `The service uses its key, the reference, the field name and the ${rowName(field).toLowerCase()} ID. It finds ${count} matching rows out of ${rows.length}.`,
    `The service verifies all ${count} rows, then reads the encrypted labels. Only one says “real”.`,
    `The service skips ${count-1} ${count===2?"decoy":"decoys"} and returns the original value. A missing or altered row stops the read.`
  ]

  function select(index:number) {
    run(false)
    go(index)
  }
  useLayoutEffect(()=>{
    const element = dialog.current!
    element.showModal()
    function reduce() {
      if (motion.matches) select(last)
    }
    motion.addEventListener("change",reduce)
    return ()=>{
      motion.removeEventListener("change",reduce)
      element.close()
    }
  },[motion])
  useEffect(()=>{
    if (!playing || returned) return
    const timer = window.setTimeout(()=>{
      if (step===1 && count<=4 && !motion.matches) {
        // Keyed rows keep the same DOM nodes when the other rows drop away.
        for (const cell of list.current!.querySelectorAll('[data-match="true"] code')) {
          positions.current.set(cell,cell.getBoundingClientRect())
        }
      }
      go(step+1)
    },durations[step])
    return ()=>window.clearTimeout(timer)
  },[step,playing,returned,count,motion])
  useLayoutEffect(()=>{
    const container = list.current!
    if (!opened) {
      container.scrollTop = 0
      positions.current.clear()
      return
    }
    // Keep the original in sight even with the largest guide sample.
    const real = container.querySelector<HTMLElement>('[data-role="real"]')!
    container.scrollTop = real.offsetTop-(container.clientHeight-real.offsetHeight)/2
    if (motion.matches || !playing) return
    const moves:Animation[] = []
    function move(element:Element,from:DOMRect) {
      const to = element.getBoundingClientRect()
      const x = from.left-to.left
      const y = from.top-to.top
      moves.push(element.animate([
        {transform:`translate(${x}px,${y}px)`},
        {transform:"translate(0,0)"}
      ],{duration:550,easing:"cubic-bezier(.22,1,.36,1)"}))
    }
    if (returned) {
      move(dialog.current!.querySelector(".film-return code")!,real.querySelector("code:last-of-type")!.getBoundingClientRect())
    } else {
      for (const [cell,from] of positions.current) move(cell,from)
      positions.current.clear()
    }
    return ()=>moves.forEach(animation=>animation.cancel())
  },[motion,opened,playing,returned])

  return <dialog className="key-film" ref={dialog} onClose={onClose} aria-labelledby="film-title">
    <div className="film-head">
      <h2 id="film-title">Follow the reference</h2>
      <button type="button" aria-label="Close walkthrough" onClick={()=>dialog.current?.close()}><XIcon size={20}/></button>
    </div>
    <div className="film-steps" role="group" aria-label="Choose a step">
      {steps.map((label,i)=><button type="button" key={label} aria-current={step===i?"step":undefined}
        data-complete={i<step} onClick={()=>select(i)}>{label}</button>)}
    </div>
    <div className="film-scene" data-step={step} data-playing={playing}>
      <div className="film-source">
        <KeyIcon size={22} weight="bold" aria-hidden="true"/>
        <div><strong>{rowName(field)} {field.id} · Reference</strong><code>{reference}</code></div>
      </div>
      <div className="film-line" aria-hidden="true"/>
      <ol ref={list} aria-label={opened?"Rows opened by the service":"Encrypted rows"} tabIndex={count>4?0:undefined}>
        {(opened ? checked : rows).map(({id,entry})=>{
          const match = step>0 ? matches.get(id) : undefined
          const row = opened && match
          return <li key={id} data-match={step>0?!!match:undefined} data-role={row ? (row.original?"real":"decoy") : undefined}>
            <code>{entry}</code>
            {row ? <>
              <ArrowRightIcon size={16} aria-hidden="true"/>
              <code dir="auto">{row.input}</code>
              <strong>{row.original?"Real":"Decoy"}</strong>
            </> : <>{match && <span className="sr-only">Matched</span>}<LockKeyIcon size={16} aria-hidden="true"/></>}
          </li>
        })}
      </ol>
      <div className="film-gap" aria-hidden="true"/>
      <div className="film-return">
        {returned ? <><strong>Returned to your app</strong><code dir="auto">{recovered}</code></> :
          <span>Waiting for the real value</span>}
      </div>
    </div>
    <p role="status" aria-atomic="true">{captions[step]}{returned && <span className="sr-only"> Returned value {recovered}.</span>}</p>
    <div className="film-controls">
      <span>Step {step+1} of {steps.length}</span>
      <button type="button" onClick={()=>{
        if (!returned) select(last)
        else { go(0); run(!motion.matches) }
      }}>{returned ? <><ArrowCounterClockwiseIcon size={17} aria-hidden="true"/>{motion.matches?"Start over":"Replay"}</> : <>Show result <ArrowRightIcon size={17} aria-hidden="true"/></>}</button>
    </div>
  </dialog>
}
