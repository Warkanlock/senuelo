import { useState } from "react"

export function RecordViewer() {
  const [index, select] = useState(0)
  const offset = 4 + index * 296
  return <figure className="record" aria-label="Wire format v1">
    <figcaption>Record layout <span>1,188 bytes</span></figcaption>
    <div className="slot-options">
      {[0, 1, 2, 3].map(i =>
        <button key={i} aria-label={"Inspect slot " + i}
          aria-pressed={i === index} onClick={() => select(i)}>
          <span className="slot-dots" aria-hidden="true"/>
          Slot {i}
        </button>
      )}
    </div>
    <p className="hint">Select a slot to see its byte offsets. The header occupies bytes 0–3.</p>
    <dl aria-live="polite" aria-atomic="true">
      <div><dt>Slot</dt><dd>{index}</dd></div>
      <div><dt>Nonce</dt><dd>{offset}–{offset + 23}</dd></div>
      <div><dt>Ciphertext</dt><dd>{offset + 24}–{offset + 279}</dd></div>
      <div><dt>Tag</dt><dd>{offset + 280}–{offset + 295}</dd></div>
    </dl>
  </figure>
}
