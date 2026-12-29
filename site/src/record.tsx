import type { Selection } from "./fixture"

export function RecordViewer({sample:{slots,context,code,token}, selected, select}: Selection) {
  const {start, nonce, ciphertext, tag} = slots[selected]
  return <figure className="record" aria-label="Wire format v1">
    <figcaption>Record layout <span>1,188 bytes</span></figcaption>
    <div className="slot-options">
      {slots.map(({index}) =>
        <button key={index} aria-label={"Inspect slot " + index}
          aria-pressed={index === selected} onClick={() => select(index)}>
          Slot {index}
        </button>
      )}
    </div>
    <p className="hint">Byte offsets start at zero. The header occupies bytes 0–3.</p>
    <dl aria-live="polite" aria-atomic="true">
      <div><dt>Slot</dt><dd>{selected}</dd></div>
      <div><dt>Nonce</dt><dd>{start}–{start + 23}</dd></div>
      <div><dt>Ciphertext</dt><dd>{start + 24}–{start + 279}</dd></div>
      <div><dt>Tag</dt><dd>{start + 280}–{start + 295}</dd></div>
    </dl>
    <details className="hex">
      <summary>View slot {selected} in hex</summary>
      <p>Bytes from the selected sample</p>
      <pre tabIndex={0}><code>{`Nonce\n${nonce}\n\nCiphertext\n${ciphertext.match(/.{32}/g)?.join("\n")}\n\nTag\n${tag}`}</code></pre>
    </details>
    <details className="parameters">
      <summary>View reference and lookup token</summary>
      <pre tabIndex={0}><code>{`Field context\n${context}\n\nReference\n${code}\n\nLookup token\n${token}`}</code></pre>
    </details>
  </figure>
}
