import { short } from "./demo"
import { useGuideSample } from "./guide-sample"
import { SlotWindow, visibleSlots } from "./placement"

function Duck() {
  return <>
    <use className="ripples" href="#wake"/>
    <use href="#duck"/><use href="#wing"/>
  </>
}

export function FlockArt({rows}:{rows:number}) {
  const visible = Math.min(8,rows)
  return (
    <svg viewBox="0 0 800 165" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <path className="ripples" d="M0 98h34m0 23h48m-24 14h92m24-58h93m-28 55h42m78 5h148m-61 6h29m33-76h68m31 64h62m30-69h96m-43 52h60"/>
      {Array.from({length:visible},(_,i)=>{
        const x=400+(i-(visible-1)/2)*Math.min(192,752/visible)
        const scale=Math.min(.76,3.24/visible)
        return <g key={rows+"-"+i} transform={"translate("+x+" "+(83+(i%2 ? 10 : -10))+") scale("+scale+") translate(-100 -60)"}>
          <Duck/>
        </g>
      })}
    </svg>
  )
}

// An illustration of possible positions. No key or example plaintext is involved.
export function GuideFlock() {
  const {count,changeCount,saved,current} = useGuideSample()
  const rows = count+1
  const visible = Math.min(8,rows)
  const presets = [1,3,7]
  return <figure className="flock">
    <div className="flock-setting">
      <strong>{current.name}</strong>
      <div role="group" aria-label="Number of decoys">
        <span>{saved || !presets.includes(count) ? count+" "+(count===1?"decoy":"decoys") : "Decoys"}</span>
        {saved ? <a href="#sample">View sample</a> :
          presets.map(n=><button key={n} type="button" aria-pressed={n===count}
            onClick={()=>changeCount(n)}>{n}</button>)}
      </div>
    </div>
    <FlockArt rows={rows}/>
    <figcaption aria-live="polite" aria-atomic="true">
      <strong>{rows} encrypted rows</strong>
      <span>{rows>visible && "Showing 8 of "+rows+" rows. "}Each duck represents one value. Only one holds the real value.</span>
    </figcaption>
  </figure>
}

// Show input order before the write. Only a successful read supplies the
// mapping from encrypted positions back to inputs.
export function SamplePond() {
  const {stage,selection,opened} = useGuideSample()
  const {selected,inspect,candidates,sample} = selection
  const slots = visibleSlots(selection)
  const input = stage==="field"
  const item = candidates?.[selected]
  const label = input ? "Input" : "Slot"
  return <figure className="sample-pond" data-stage={stage}>
    <div className="pond-title">
      <strong>{input ? "Before encryption" : opened ? "After recovery" : "Encrypted values"}</strong>
      {slots.length<sample.slots.length && <span>Showing {slots.length} of {sample.slots.length}</span>}
      <SlotWindow {...selection} stage={stage}/>
    </div>
    <div className="pond-ducks" role="group" aria-label={input ? "Inspect an input" : "Inspect a slot"}>
      {slots.map(({index})=>{
        const role = candidates?.[index].role
        return <button type="button" key={index} aria-pressed={index===selected}
          onClick={()=>inspect(index)} data-original={opened?.position===index || undefined}
          aria-label={label+" "+index+", "+(role ?? "encrypted")}>
          <svg viewBox="-23 -5 254 165" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
            <Duck/>
          </svg>
          <span>{role ?? "Slot "+index}</span>
        </button>
      })}
    </div>
    <figcaption aria-live="polite" aria-atomic="true">
      <strong>{label} {selected}</strong>
      {item ? <code>{item.text || "Enter a value"}</code> : <code aria-label="Shortened ciphertext">{short(sample.slots[selected].ciphertext)}</code>}
    </figcaption>
  </figure>
}
