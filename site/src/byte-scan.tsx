import { useEffect, useMemo, useState, type PointerEvent, type KeyboardEvent } from "react"
import { PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr"
import type { Selection } from "./fixture"
import { bandsFor, nearest, path, slotSize, type Stage } from "./weave"

export function Weave({sample:{slots}, selected, probe, stage, initialByte, showProbe}: Omit<Selection,"select"> & {
  stage: Stage, initialByte:number, showProbe:boolean, probe:(index:number,byte?:number)=>void
}) {
  const [byte, setByte] = useState(initialByte)
  const [preview, setPreview] = useState<{slot: number, byte: number} | null>(null)
  const [pinned, setPinned] = useState(showProbe)
  const [playing, setPlaying] = useState(false)
  const scanning = playing && byte < slotSize - 1
  const slot = preview?.slot ?? selected
  const index = preview?.byte ?? byte
  const {start, nonce, ciphertext, tag} = slots[slot]
  const value = "0x" + (nonce + ciphertext + tag).slice(index * 2, index * 2 + 2)
  const region = index < 24 ? "Nonce" : index < 280 ? "Ciphertext" : "Tag"
  const offset = start + index
  const bands = useMemo(()=>bandsFor(stage,slots), [stage,slots])
  const curve = bands[slot].strokes[index]
  const [ax, ay, bx, by, cx, cy] = curve

  const x = (ax + 2*bx + cx)/4
  const y = (ay + 2*by + cy)/4

  // Playback is opt-in and stops at the last tag byte. Never skip bytes
  // to catch up when a background tab resumes.
  useEffect(() => {
    if (!scanning) return
    const timer = setTimeout(() => setByte(byte + 1), 34)
    return () => clearTimeout(timer)
  }, [scanning, byte])

  function toggleScan() {
    probe(selected, scanning ? byte : undefined)
    if (!pinned || byte === slotSize - 1) setByte(0)
    setPreview(null)
    setPinned(true)
    setPlaying(!scanning)
  }

  function choose(slot: number, i: number) {
    setPlaying(false)
    setPreview(null)
    setPinned(true)
    probe(slot, i)
    setByte(i)
  }

  function inspect(event: PointerEvent<SVGSVGElement>) {
    const svg = event.currentTarget
    const matrix = svg.getScreenCTM()
    if (!matrix || !event.isPrimary) return
    if (scanning && event.type === "pointermove") return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const hit = nearest(bands, point.x, point.y)
    if (event.type === "pointerdown") svg.setPointerCapture(event.pointerId)
    if (svg.hasPointerCapture(event.pointerId)) choose(hit.slot, hit.byte)
    else if (event.pointerType === "mouse") setPreview(hit)
  }

  function navigate(event: KeyboardEvent) {
    const targets: Record<string, number> = {
      ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1,
      PageUp: index + 16, PageDown: index - 16, Home: 0, End: slotSize - 1
    }
    if (!Object.hasOwn(targets, event.key)) return
    event.preventDefault()
    choose(slot, Math.min(slotSize - 1, Math.max(0, targets[event.key])))
  }

  return <figure className="weave" data-stage={stage} data-active={!!preview || pinned}>
    <div className="wave-plot">
      <svg viewBox="0 0 700 350" role="slider" tabIndex={0} aria-label="Inspect record bytes"
        aria-describedby="wave-help" aria-valuemin={start} aria-valuemax={start + slotSize - 1}
        aria-valuenow={offset} aria-valuetext={`Slot ${slot}, ${region}, byte ${offset}, ${value}`}
        onPointerMove={inspect} onPointerDown={inspect} onPointerLeave={() => setPreview(null)}
        onPointerCancel={() => setPreview(null)} onKeyDown={navigate}>
        {bands.map(({shades}, i) => <g key={i} data-slot-index={i} data-selected={slot === i}>
          {shades.map((d, shade) => <path key={shade} className={"shade"+shade} d={d}/>)}
        </g>)}
        <g key={stage} className="probe">
          <path d={path(curve)}/>
          <circle cx={x} cy={y} r="6"/>
        </g>
      </svg>
      <span key={stage} className="wave-label" aria-hidden="true" style={{
        left: `${x / 7}%`, top: `${y / 3.5}%`
      }}>{value}</span>
    </div>
    <figcaption>
      <div className="band-picker" role="group" aria-label="Encrypted slot">
        Slot
        {slots.map(({index: i}) => <button type="button" key={i}
          aria-label={"Select slot "+i} aria-pressed={selected === i}
          data-preview={slot === i} onClick={() => choose(i, byte)}>{i}</button>)}
      </div>
      <div className="byte-value">
        <button type="button" className="scan" onClick={toggleScan}
          aria-label={scanning ? "Pause byte scan" : "Play byte scan"}
          title={scanning ? "Pause byte scan" : "Play byte scan"}>
          {scanning ? <PauseIcon size={14} weight="fill"/> : <PlayIcon size={14} weight="fill"/>}
        </button>
        <span>{region}</span> <span>Byte {offset}</span> <code>{value}</code>
      </div>
      <a href="#bytes" onClick={() => choose(slot, index)}>Inspect slot {slot}</a>
    </figcaption>
    <p className="hint" id="wave-help">Each line represents one byte. Drag across the bands or use the arrow keys to inspect a slot.</p>
  </figure>
}
