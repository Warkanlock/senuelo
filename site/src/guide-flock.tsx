import { useGuideSample } from "./guide-sample"
import { DuckArt } from "./ducks"

// An illustration of possible positions. No key or example plaintext is involved.
export function GuideFlock() {
  const {count,changeCount,saved,field} = useGuideSample()
  const rows = count+1
  const visible = Math.min(8,rows)
  const presets = [1,3,7]
  return <figure className="flock">
    <div className="flock-setting">
      <strong>{field===0 ? "One phone number" : "One real value"}</strong>
      <div role="group" aria-label="Number of decoys">
        <span>{saved || !presets.includes(count) ? count+" "+(count===1?"decoy":"decoys") : "Decoys"}</span>
        {saved ? <a href="#sample">View sample</a> :
          presets.map(n=><button key={n} type="button" aria-pressed={n===count}
            onClick={()=>changeCount(n)}>{n}</button>)}
      </div>
    </div>
    <svg viewBox="0 0 800 165" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <DuckArt/>
      <path className="ripples" d="M0 98h34m0 23h48m-24 14h92m24-58h93m-28 55h42m78 5h148m-61 6h29m33-76h68m31 64h62m30-69h96m-43 52h60"/>
      {Array.from({length:visible},(_,i)=>{
        const x=400+(i-(visible-1)/2)*Math.min(192,752/visible)
        const scale=Math.min(.76,3.24/visible)
        return <g key={rows+"-"+i} transform={"translate("+x+" "+(83+(i%2 ? 10 : -10))+") scale("+scale+") translate(-100 -60)"}>
          <use className="ripples" href="#wake"/>
          <use href="#duck"/><use href="#wing"/>
        </g>
      })}
    </svg>
    <figcaption aria-live="polite" aria-atomic="true">
      <strong>{rows} encrypted rows</strong>
      <span>{rows>visible && "Showing 8 of "+rows+" rows. "}A database copy shows no label identifying the real value.</span>
    </figcaption>
  </figure>
}
