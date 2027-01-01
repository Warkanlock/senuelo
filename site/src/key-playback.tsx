import { useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  ArrowCounterClockwiseIcon, ArrowRightIcon, CheckCircleIcon, DatabaseIcon, InfoIcon, KeyIcon, LockKeyIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import { contextFor, memberNumber, rowName } from "./demo"
import type { Example, Preview } from "./home-demo"

const steps = ["Reference","Find rows","Open rows","Return"]
const durations = [1600,1800,2000]
const last = steps.length-1
const reduce = "(prefers-reduced-motion: reduce)"
type Frame = {read:Preview,step:number,playing:boolean}

export function usePlayback() {
  const [frame,set] = useState<Frame|null>(null)
  const [choice,pick] = useState<{opened:boolean,index:number}>()
  const step = frame?.step ?? -1
  const opened = step>=2
  const selected = choice?.opened===opened ? choice.index : opened && frame ? frame.read.opened.position : 0
  function select(index:number) {
    if ((index>=2)!==opened) pick(undefined)
    set(current=>current && {...current,step:index,playing:false})
  }
  useEffect(()=>{
    if (!frame?.playing || frame.step===last) return
    const motion = matchMedia(reduce)
    function stop() { if (motion.matches) select(last) }
    motion.addEventListener("change",stop)
    const timer = window.setTimeout(()=>{
      // An edit or manual step always wins over the previous sample's timer.
      set(current=>current===frame ? {...frame,step:step+1} : current)
    },durations[step])
    return ()=>{
      motion.removeEventListener("change",stop)
      window.clearTimeout(timer)
    }
  },[frame,step])
  return {
    step,select,selected,inspect:(index:number)=>pick({opened,index}),read:frame?.read,playing:frame?.playing,
    returned:frame?.step===last ? frame.read : null,
    reset(index=0) { pick({opened:false,index}); set(null) },
    showResult(read:Preview) {
      pick(undefined)
      set({read,step:last,playing:false})
    },
    replay() {
      if (!frame) return
      pick(undefined)
      set({read:frame.read,step:0,playing:!matchMedia(reduce).matches})
    }
  }
}

// The pond and the graph have the same destination as the inline control.
export function focusPlayback() {
  const action = document.getElementById("use-key")!
  if (action.hasAttribute("disabled")) {
    document.getElementById("demo-value")?.focus()
    return
  }
  action.focus({preventScroll:true})
  const bounds = action.getBoundingClientRect()
  const header = document.querySelector(".mast")?.getBoundingClientRect().bottom ?? 0
  if (bounds.top<header || bounds.bottom>window.innerHeight) {
    const demo = document.getElementById("demo")!
    if (bounds.bottom-demo.getBoundingClientRect().top < window.innerHeight-header-24) {
      demo.scrollIntoView({block:"start"})
    } else action.scrollIntoView({block:"center"})
  }
}

export function KeyButton({example}:{example:Example}) {
  const {playback,play,result} = example
  const {read,returned,select} = playback
  const manual = returned && matchMedia(reduce).matches
  return <button type="button" id="use-key" className={read?"replay":"primary-link"} disabled={!result}
    aria-controls="key-playback" onClick={()=>{
      if (read && !returned) select(last)
      else if (returned) playback.replay()
      else play()
      focusPlayback()
    }}>
    {!read ? <><KeyIcon size={18} aria-hidden="true"/>Recover value</> :
      returned ? <><ArrowCounterClockwiseIcon size={17} aria-hidden="true"/>{manual?"View steps":"Replay"}</> :
      <>Show result <ArrowRightIcon size={17} aria-hidden="true"/></>}
  </button>
}

function Info({id,label,children}:{id:string,label:string,children:React.ReactNode}) {
  const [open,set] = useState<"hover"|"pinned"|null>(null)
  const tip = "tip-"+id
  const control = useRef<HTMLSpanElement>(null)
  useEffect(()=>{
    if (!open) return
    const escape = (event:KeyboardEvent)=>{if(event.key==="Escape") set(null)}
    const outside = (event:PointerEvent)=>{if(!control.current?.contains(event.target as Node)) set(null)}
    document.addEventListener("keydown",escape)
    document.addEventListener("pointerdown",outside)
    return ()=>{
      document.removeEventListener("keydown",escape)
      document.removeEventListener("pointerdown",outside)
    }
  },[open])
  return <span className="lookup-info" ref={control}
    onPointerEnter={e=>{if(e.pointerType==="mouse" && !open) set("hover")}}
    onPointerLeave={()=>{if(open==="hover") set(null)}}
    onBlur={()=>set(null)}>
    <button type="button" aria-label={label} aria-expanded={!!open} aria-controls={tip}
      aria-describedby={open ? tip : undefined}
      onClick={()=>set(open==="pinned"?null:"pinned")}>
      <InfoIcon aria-hidden="true" size={19}/>
    </button>
    <span id={tip} role="tooltip" hidden={!open}>{children}</span>
  </span>
}

export function KeyPlayback({example,children}:{example:Example,children:React.ReactNode}) {
  const {field,count,result,playback} = example
  const {read,step,playing,returned,select,selected} = playback
  const row = rowName(field)
  const label = field.name
  const opened = step>=2
  const checked = read?.checked ?? []
  const inspected = opened ? checked.find(item=>item.index===selected)?.id : undefined
  const matches = new Set(checked.map(item=>item.id))
  const scene = useRef<HTMLDivElement>(null)
  const captions = [
    "The reference is a random code. It tells you nothing about the value on its own.",
    `The ${field.worker.toLowerCase()} uses its key, the reference and the field details for ${row.toLowerCase()} ${field.id} to find ${count+1} rows.`,
    `The service verifies all ${count+1} rows, then reads the hidden labels. Only one says “real”.`,
    `The ${field.worker.toLowerCase()} recovered the ${label.toLowerCase()}. The export still holds the same reference.`
  ]

  // Row order in the database differs from slot order in the pond.
  useLayoutEffect(()=>{
    if (!inspected) return
    for (const item of scene.current!.querySelectorAll<HTMLElement>("[data-inspected]")) {
      const list = item.parentElement!
      if (list.scrollHeight>list.clientHeight) {
        list.scrollTop = item.offsetTop-(list.clientHeight-item.offsetHeight)/2
      }
    }
  },[inspected])

  useLayoutEffect(()=>{
    if (!opened) return
    const root = scene.current!
    const list = root.querySelector<HTMLOListElement>(".film-open")!
    // On short screens bring the result into view only while the reader is
    // still at the control. Never pull someone back after they scroll away.
    const action = document.getElementById("use-key")!
    if (returned && document.activeElement===action) {
      const bounds = action.getBoundingClientRect()
      if (bounds.bottom>0 && bounds.top<window.innerHeight) {
        root.querySelector(".film-return")!.scrollIntoView({block:"nearest"})
        // At high zoom the control and the returned value may not fit together.
        const header = document.querySelector(".mast")?.getBoundingClientRect().bottom ?? 0
        if (action.getBoundingClientRect().top<header) {
          const value = root.querySelector<HTMLOutputElement>(".recovered")!
          value.focus({preventScroll:true})
          value.scrollIntoView({block:"nearest"})
        }
      }
    }
    if (!playing || matchMedia(reduce).matches) return
    const moves:Animation[] = []
    function move(from:Element,to:Element) {
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
      moves.push(to.animate([
        {transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},
        {transform:"translate(0,0)"}
      ],{duration:550,easing:"cubic-bezier(.22,1,.36,1)"}))
    }
    if (returned) {
      moves.push(root.querySelector(".recovered")!.animate([{opacity:.5},{opacity:1}],{duration:180}))
    } else if (count<=3) {
      const sources = root.querySelectorAll('.encrypted [data-match="true"] code')
      list.querySelectorAll("li code:first-child").forEach((code,i)=>move(sources[i],code))
    }
    return ()=>moves.forEach(animation=>animation.cancel())
  },[opened,playing,returned,count])

  return <div id="key-playback" ref={scene} data-step={step}>
    {returned && <div className="film-return">
      <div><strong>{field.worker}</strong>
        <small><CheckCircleIcon size={17} weight="fill" aria-hidden="true"/>Returned to your app</small>
      </div>
      <output className="recovered" tabIndex={-1} htmlFor="demo-value" aria-label={"Recovered "+label.toLowerCase()} dir="auto">{returned.recovered}</output>
      <span>Verified {count+1} rows · Skipped {count} {count===1?"decoy":"decoys"}</span>
    </div>}
    {read && <div className="film-steps" role="group" aria-label="Choose a step">
      {steps.map((name,i)=><button type="button" key={name} aria-current={step===i?"step":undefined}
        data-complete={i<step} onClick={()=>select(i)}>{name}</button>)}
    </div>}
    {children}
    <div className="demo-panels">
      <div role="region" aria-labelledby="demo-export" className="film-source">
        <div className="panel-heading"><h3 id="demo-export"><TableIcon size={21} aria-hidden="true"/>{row} export</h3>
          <Info id="reference" label="About the reference">The app saves a random 32-byte reference in <samp>{field.column}</samp>. It is independent of the {label.toLowerCase()}. This view shortens it.</Info>
        </div>
        {example.error ? <p>No reference to export.</p> : <>
          <dl>
            <dt>{label} reference</dt>
            <dd><code>{result?.reference}</code></dd>
            <dt>{field===memberNumber ? "Internal ID" : row+" ID"}</dt>
            <dd><code>{field.id}</code></dd>
          </dl>
          <small>The export keeps a random code in place of your value. The key stays with the service.</small>
        </>}
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <div className="panel-heading"><h3 id="demo-copy"><DatabaseIcon size={21} aria-hidden="true"/>{step>=1?"Service lookup":"A copied database"}</h3>
          <Info id="rows" label="How rows are found">The lookup token binds the reference to <samp>{contextFor(field,field.id)}</samp>. With a separate address key, HMAC-SHA-256 maps the token, decoy count and position to each row ID.</Info>
        </div>
        {example.error ? <p>No encrypted rows to show.</p> : <>
          <dl>
            <dt>{row} {field.id} · {label} reference</dt>
            <dd><code>{result?.reference}</code></dd>
            <dt>{result?.rows.length ?? 0} encrypted rows for two {row.toLowerCase()}s</dt>
            <dd className="encrypted">
              <ol tabIndex={count>3 ? 0 : undefined} aria-label="Encrypted rows">
                {result?.rows.map(({id,entry})=><li key={id} data-inspected={id===inspected || undefined} data-match={step>=1 ? matches.has(id) : undefined}>
                  <code>{entry}</code>{step>=1 && matches.has(id) && <span className="sr-only">Matched</span>}
                </li>)}
              </ol>
            </dd>
          </dl>
          <small>{step>=1 ? `The service finds ${count+1} matching rows. The database stores no visible labels.` : "The copy hides which row holds your value. Codes are shortened here."}</small>
        </>}
      </div>
      <div role="region" aria-labelledby="demo-app" className="film-service">
        <div className="panel-heading"><h3 id="demo-app"><KeyIcon size={21} aria-hidden="true"/>{field.worker}</h3>
          <Info id="service" label="How the service verifies rows">The {field.worker.toLowerCase()} uses XChaCha20-Poly1305 to verify all {count+1} rows and decrypt their labels. Only the {label.toLowerCase()} marked real is returned.</Info>
        </div>
        {opened ? <ol className="film-open" aria-label="Rows opened by the service" tabIndex={count>3 ? 0 : undefined}>
          {checked.map(item=><li key={item.id} data-inspected={item.id===inspected || undefined} data-role={item.original?"real":"decoy"}>
            <code>{item.entry}</code><code dir="auto">{item.input}</code>
            <strong>{item.original?"Real":"Decoy"}</strong>
          </li>)}
        </ol> : <p className="film-lock"><LockKeyIcon size={20} aria-hidden="true"/>
          {example.error?"No value to recover":step<0?"Ready to recover":step===0?"Reading the reference":"Checking every match"}
        </p>}
      </div>
    </div>
    <p className="step-caption" role="status" aria-atomic="true">{step<0 ? "" : captions[step]}</p>
  </div>
}
