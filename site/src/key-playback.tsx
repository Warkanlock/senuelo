import { useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  ArrowCounterClockwiseIcon, ArrowRightIcon, DatabaseIcon, InfoIcon, KeyIcon, LockKeyIcon, TableIcon
} from "@phosphor-icons/react/ssr"
import { customerPhone, memberNumber, rowName } from "./demo"
import type { Example, Preview } from "./home-demo"

const steps = ["Reference","Find rows","Open rows","Return"]
const durations = [1600,1800,2000]
const last = steps.length-1
const reduce = "(prefers-reduced-motion: reduce)"
type Frame = {read:Preview,step:number,playing:boolean}

export function usePlayback() {
  const [frame,set] = useState<Frame|null>(null)
  const step = frame?.step ?? -1
  function select(index:number) {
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
    step,select,read:frame?.read,playing:frame?.playing,
    returned:frame?.step===last ? frame.read : null,
    reset:()=>set(null),
    start(read:Preview) {
      const reduced = matchMedia(reduce).matches
      set({read,step:reduced ? last : 0,playing:!reduced})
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
  const scene = document.getElementById("key-playback")!
  if (action.getBoundingClientRect().top<96 || scene.getBoundingClientRect().bottom+80>innerHeight) {
    action.scrollIntoView({block:"start"})
  }
}

export function KeyButton({example}:{example:Example}) {
  const {playback,play,result} = example
  const {read,returned,select} = playback
  const manual = returned && matchMedia(reduce).matches
  return <button type="button" id="use-key" className="primary-link" disabled={!result}
    aria-controls="key-playback" onClick={()=>{
      if (read && !returned) select(last)
      else if (manual) select(0)
      else play()
      focusPlayback()
    }}>
    {!read ? <><KeyIcon size={18} aria-hidden="true"/>Recover value</> :
      returned ? <><ArrowCounterClockwiseIcon size={17} aria-hidden="true"/>{manual?"Start over":"Replay"}</> :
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

export function KeyPlayback({example}:{example:Example}) {
  const {field,count,result,playback,value} = example
  const {read,step,playing,returned,select} = playback
  const row = rowName(field)
  const label = field===memberNumber ? field.name : value!==field.value ? "Value" : field===customerPhone ? "Phone" : field.name
  const opened = step>=2
  const checked = read?.checked ?? []
  const matches = new Set(checked.map(item=>item.id))
  const scene = useRef<HTMLDivElement>(null)
  const captions = [
    "The reference is a random code. It tells you nothing about the value on its own.",
    `The service combines the key, reference, field name and ${row.toLowerCase()} ID to find ${count+1} rows.`,
    `The service verifies all ${count+1} rows, then reads the hidden labels. Only one says “real”.`,
    `The service skips ${count} ${count===1?"decoy":"decoys"} and returns your value. A missing or altered row stops the read.`
  ]

  useLayoutEffect(()=>{
    if (!opened) return
    const root = scene.current!
    const list = root.querySelector<HTMLOListElement>(".film-open")!
    const real = list.querySelector<HTMLElement>('[data-role="real"]')!
    list.scrollTop = real.offsetTop-(list.clientHeight-real.offsetHeight)/2
    // On short screens bring the result into view only while the reader is
    // still at the control. Never pull someone back after they scroll away.
    const action = document.getElementById("use-key")!
    if (returned && document.activeElement===action) {
      const bounds = action.getBoundingClientRect()
      if (bounds.bottom>0 && bounds.top<innerHeight) {
        root.querySelector(".film-return")!.scrollIntoView({block:"nearest"})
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
      move(real.querySelector("code:last-of-type")!,root.querySelector(".recovered")!)
    } else if (count<=3) {
      const sources = root.querySelectorAll('.encrypted [data-match="true"] code')
      list.querySelectorAll("li code:first-child").forEach((code,i)=>move(sources[i],code))
    }
    return ()=>moves.forEach(animation=>animation.cancel())
  },[opened,playing,returned,count])

  return <div id="key-playback" ref={scene} data-step={step}>
    <div className="film-steps" role="group" aria-label="Choose a step">
      {steps.map((name,i)=><button type="button" key={name} disabled={!read} aria-current={step===i?"step":undefined}
        data-complete={i<step} onClick={()=>select(i)}>{name}</button>)}
    </div>
    <div className="demo-panels">
      <div role="region" aria-labelledby="demo-export" className="film-source">
        <div className="panel-heading"><h3 id="demo-export"><TableIcon size={21} aria-hidden="true"/>{row} export</h3>
          <Info id="reference" label="About the reference">Each write creates a random 32-byte reference. It is independent of your input. The export shows a shortened copy.</Info>
        </div>
        <dl>
          <dt>{label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{field===memberNumber ? "Internal ID" : row+" ID"}</dt>
          <dd><code>{field.id}</code></dd>
        </dl>
        <small>The export keeps a random code in place of your value. The key stays with the service.</small>
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <div className="panel-heading"><h3 id="demo-copy"><DatabaseIcon size={21} aria-hidden="true"/>{step>=1?"Service lookup":"A copied database"}</h3>
          <Info id="rows" label="How rows are found">The service derives a lookup token and a separate address key. It uses HMAC-SHA-256 with the token, decoy count and position to calculate each row ID. The codes below show shortened encrypted data.</Info>
        </div>
        <dl>
          <dt>{row} {field.id} · {label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{result?.rows.length ?? 0} encrypted rows for two {row.toLowerCase()}s</dt>
          <dd className="encrypted">
            <ol tabIndex={count>3 ? 0 : undefined} aria-label="Encrypted rows">
              {result?.rows.map(({id,entry})=><li key={id} data-match={step>=1 ? matches.has(id) : undefined}>
                <code>{entry}</code>{step>=1 && matches.has(id) && <span className="sr-only">Matched</span>}
              </li>)}
            </ol>
          </dd>
        </dl>
        <small>{step>=1 ? `The service finds ${count+1} matching rows. The database stores no visible labels.` : "The copy hides which row holds your value. Codes are shortened here."}</small>
      </div>
      <div role="region" aria-labelledby="demo-app" className="film-service">
        <div className="panel-heading"><h3 id="demo-app"><KeyIcon size={21} aria-hidden="true"/>{field.worker}</h3>
          <Info id="service" label="How the service verifies rows">The demo generates a separate 32-byte key. The service uses XChaCha20-Poly1305 to verify and decrypt every row, including its label. Exactly one label must say “real”.</Info>
        </div>
        {opened ? <ol className="film-open" aria-label="Rows opened by the service" tabIndex={count>3 ? 0 : undefined}>
          {checked.map(item=><li key={item.id} data-role={item.original?"real":"decoy"}>
            <code>{item.entry}</code><code dir="auto">{item.input}</code>
            <strong>{item.original?"Real":"Decoy"}</strong>
          </li>)}
        </ol> : <p className="film-lock"><LockKeyIcon size={20} aria-hidden="true"/>
          {step<0?"Ready to recover":step===0?"Reading the reference":"Checking every match"}
        </p>}
        {returned && <div className="film-return"><strong>Returned to your app</strong>
          <output className="recovered" htmlFor="demo-value" dir="auto">{returned.recovered}</output>
        </div>}
      </div>
    </div>
    <p role="status" aria-atomic="true">{step<0 ? "" : captions[step]}</p>
  </div>
}
