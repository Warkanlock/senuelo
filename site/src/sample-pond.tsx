import { useDuckMotion } from "./duck-motion"
import type { Sample, Stage } from "./fixture"
import { SlotWindow, visibleSlots } from "./slot-window"

export function Duck() {
  return <>
    <use className="ripples" href="#wake"/>
    <use href="#duck"/><use href="#wing"/>
  </>
}

// Show input order before the write. Only a successful read supplies the
// mapping from encrypted positions back to inputs.
type PondProps = {
  stage:Stage, sample:Sample, selected:number, inspect:(index:number)=>void,
  pageSize?:number, showValues?:boolean, candidates?:{role:string,text:string}[], original?:number
}

export function SamplePond(props:PondProps) {
  const {stage,selected,inspect,candidates,sample,original} = props
  const slots = visibleSlots(props)
  const input = stage==="field"
  const pond = useDuckMotion(sample.slots.length,slots[0].index,input)
  const item = candidates?.[selected]
  const label = input ? "Input" : "Slot"
  return <figure className="sample-pond" data-stage={stage}>
    <div className="pond-title">
      <strong>{input ? "Before encryption" : stage==="lookup" ? "After recovery" : "Encrypted values"}</strong>
      {slots.length<sample.slots.length && <span>Showing {slots.length} of {sample.slots.length}</span>}
      <SlotWindow {...props}/>
    </div>
    <div ref={pond} className="pond-ducks" role="group" aria-label={input ? "Inspect an input" : "Inspect a slot"}>
      {slots.map(({index})=>{
        const role = candidates?.[index].role
        const value = props.showValues && candidates?.[index].text
        return <button type="button" key={index} aria-pressed={index===selected}
          onClick={()=>inspect(index)} data-original={original===index || undefined}
          aria-label={label+" "+index+", "+(role ?? "encrypted")+(value ? " "+value : "")}>
          <svg viewBox="-23 -5 254 165" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
            <Duck/>
          </svg>
          <span>{role ?? "Slot "+index}</span>
          {value && <code dir="auto">{value}</code>}
        </button>
      })}
    </div>
    <figcaption aria-live="polite" aria-atomic="true">
      <strong>{label} {selected}</strong>
      {item ? <code dir="auto">{item.text || "Enter a value"}</code> : <><span className="sr-only">Shortened encrypted value</span><code>{sample.slots[selected].preview}</code></>}
    </figcaption>
  </figure>
}
