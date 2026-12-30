import { useState } from "react"
import { DuckArt } from "./ducks"

// An illustration of possible positions. No key or example plaintext is involved.
export function GuideFlock() {
  const [count, setCount] = useState(3)
  const rows = count+1
  return <figure className="flock">
    <div className="flock-setting">
      <strong>One phone number</strong>
      <div role="group" aria-label="Number of decoys">
        <span>Decoys</span>
        {[1,3,7].map(n=><button key={n} type="button" aria-pressed={n===count}
          onClick={()=>setCount(n)}>{n}</button>)}
      </div>
    </div>
    <svg viewBox="0 0 800 165" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <DuckArt/>
      <path className="ripples" d="M0 98h34m0 23h48m-24 14h92m24-58h93m-28 55h42m78 5h148m-61 6h29m33-76h68m31 64h62m30-69h96m-43 52h60"/>
      {Array.from({length:rows},(_,i)=>{
        const x=400+(i-(rows-1)/2)*Math.min(192,752/rows)
        const scale=rows===8 ? .405 : .76
        return <g key={rows+"-"+i} transform={"translate("+x+" "+(83+(i%2 ? 10 : -10))+") scale("+scale+") translate(-100 -60)"}>
          <use className="ripples" href="#wake"/>
          <use href="#duck"/><use href="#wing"/>
        </g>
      })}
    </svg>
    <figcaption aria-live="polite" aria-atomic="true">
      <strong>{rows} encrypted rows</strong>
      <span>A database copy shows no label identifying the real number.</span>
    </figcaption>
  </figure>
}
