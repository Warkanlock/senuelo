import { useState } from "react"

// Each plane represents 37 columns of eight bytes. Picking a plane changes
// the offset readout only. The wire format reveals no slot's role.
export function RecordViewer() {
  const [index, select] = useState(0)
  const offset = 4 + index * 296
  return <figure className="record" aria-label="Explore the four slots of a v1 record">
    <div className="planes">
      <svg viewBox="0 0 540 356" className="rails" aria-hidden="true">
        <path d="M34 106V268 M218 23V185 M435 104V266 M248 190V352" />
      </svg>
      {[0, 1, 2, 3].map(i => (
        <button key={i} className="plane" style={{zIndex: 4-i, top: (i * 52 / 356 * 100) + "%"}}
          aria-label={"Inspect slot " + i} aria-pressed={i === index} onClick={() => select(i)}>
          <svg viewBox="0 0 540 206" aria-hidden="true">
            <defs>
              <linearGradient id={"face"+i} x1="0" x2="1" y1="1" y2="0">
                <stop stopColor="var(--low)" />
                <stop offset="1" stopColor="var(--high)" />
              </linearGradient>
              <pattern id={"bytes"+i} patternUnits="userSpaceOnUse" width="10" height="10">
                <rect x="1.5" y="1.5" width="7" height="7" rx="2" fill="var(--dot)" />
              </pattern>
            </defs>
            <g className="surface" strokeLinejoin="round">
              <path fill="var(--edge)" d="M34 106l214 84 187-86v9l-187 86L34 115Z"/>
              <path d="M248 190v9M34 106l214 84 187-86" />
              <path className="face" fill={"url(#face"+i+")"} d="M34 106 221 20 435 104 248 190Z"/>
              <g transform="matrix(.5135 .2016 -2.0125 .925 220 30)" stroke="none">
                <rect width="370" height="80" fill={"url(#bytes"+i+")"} />
              </g>
            </g>
            <g className="leader">
              <rect fill="transparent" x="427" y="82" width="111" height="44"/>
              <path d="M435 104h34"/>
              <circle cx="435" cy="104" r="3" />
              <text x="477" y="109">Slot {i}</text>
            </g>
          </svg>
        </button>
      ))}
    </div>
    <figcaption>
      <div className="record-title"><b>Record layout</b><span>1,188 bytes</span></div>
      <p className="hint">Select a slot to inspect its byte offsets.</p>
      <dl aria-live="polite" aria-atomic="true">
        <div><dt>Slot</dt><dd>{index}</dd></div>
        <div><dt>Nonce</dt><dd>{offset}–{offset + 23}</dd></div>
        <div><dt>Ciphertext</dt><dd>{offset + 24}–{offset + 279}</dd></div>
        <div><dt>Tag</dt><dd>{offset + 280}–{offset + 295}</dd></div>
      </dl>
    </figcaption>
  </figure>
}
