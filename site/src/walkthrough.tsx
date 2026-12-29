import { useEffect, useState, type PointerEvent, type KeyboardEvent } from "react"
import { ArrowDown, ArrowRight, ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { email, slots, type Selection } from "./fixture"
import { layouts, nearest, path, slotSize, type Stage } from "./weave"

const short = (hex: string) => hex.slice(0, 8) + "…" + hex.slice(-8)
const steps = [
  {id: "field", label: "Input", action: "See where it’s stored"},
  {id: "stored", label: "Storage", action: "Follow the lookup"},
  {id: "lookup", label: "Lookup", action: "Start over"}
] as const

function Weave({selected, select, stage}: Selection & {stage: Stage}) {
  const [byte, setByte] = useState(148)
  const [preview, setPreview] = useState<{slot: number, byte: number} | null>(null)
  const [pinned, setPinned] = useState(false)
  const [playing, setPlaying] = useState(false)
  const scanning = playing && byte < slotSize - 1
  const slot = preview?.slot ?? selected
  const index = preview?.byte ?? byte
  const {start, nonce, ciphertext, tag} = slots[slot]
  const value = "0x" + (nonce + ciphertext + tag).slice(index * 2, index * 2 + 2)
  const region = index < 24 ? "Nonce" : index < 280 ? "Ciphertext" : "Tag"
  const offset = start + index
  const bands = layouts[stage]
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
    if (!pinned || byte === slotSize - 1) setByte(0)
    setPreview(null)
    setPinned(true)
    setPlaying(!scanning)
  }

  function choose(slot: number, i: number) {
    setPlaying(false)
    setPreview(null)
    setPinned(true)
    select(slot)
    setByte(i)
  }

  function inspect(event: PointerEvent<SVGSVGElement>) {
    const svg = event.currentTarget
    const matrix = svg.getScreenCTM()
    if (!matrix || !event.isPrimary) return
    if (scanning && event.type === "pointermove") return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const hit = nearest(stage, point.x, point.y)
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
          {scanning ? <Pause size={14} fill="currentColor"/> : <Play size={14} fill="currentColor"/>}
        </button>
        <span>{region}</span> <span>Byte {offset}</span> <code>{value}</code>
      </div>
      <a href="#limits" onClick={() => choose(slot, index)}>Inspect slot {slot}</a>
    </figcaption>
  </figure>
}

export function Walkthrough(selection: Selection) {
  const [index, setStep] = useState(0)
  const step = steps[index]
  return <>
    <div className="walkthrough">
      <div className="intro">
        <h1>Field encryption</h1>
        <p>Keep a random <span>32-byte</span> reference in your SQLite or PostgreSQL row. Señuelo encrypts the field and three decoys in a separate record.</p>
        <div className="hero-actions">
          <Button asChild><a href="#start" className="primary">Try an example <ArrowDown size={16}/></a></Button>
          <a className="text-link" href="./spec/#implementation-guide">Integration guide <ArrowUpRight size={16}/></a>
        </div>
      </div>
      <Weave stage={step.id} {...selection}/>
      <div className="trace">
        <Tabs value={step.id} onValueChange={id => setStep(steps.findIndex(s => s.id === id))}>
          <TabsList aria-label="Follow a billing email">
            {steps.map(s => <TabsTrigger key={s.id} value={s.id}>{s.label}</TabsTrigger>)}
          </TabsList>
          <TabsContent value="field" forceMount>
            <p>Customer 42’s billing email</p>
            <h2>{email.value}</h2>
            <p>Your app supplies three decoy addresses. Señuelo encrypts each address in its own slot.</p>
          </TabsContent>
          <TabsContent value="stored" forceMount>
            <dl className="stored">
              <div><dt>customers.email_ref</dt><dd>{short(email.code)}</dd></div>
              <div><dt>senuelo_records.token</dt><dd>{short(email.token)}</dd></div>
            </dl>
            <p>Keep the reference on the customer row. Store the four 296-byte slots together under the token.</p>
          </TabsContent>
          <TabsContent value="lookup" forceMount>
            <p>Recovered email</p>
            <h2>{email.value}</h2>
            <p>Use the key, reference and context to find the record. Señuelo checks all four slots.</p>
            <code>{email.context}</code>
          </TabsContent>
        </Tabs>
        <button type="button" className="advance" aria-label={step.action} title={step.action} onClick={() => setStep((index + 1) % steps.length)}>
          {index === 2 ? <RotateCcw size={17}/> : <ArrowRight size={18}/>}
        </button>
      </div>
    </div>
    <div className="caption">
      <p id="wave-help">One stroke per byte. Drag across a band or use the arrow keys to read the sample record.</p>
      <a href="#limits">Record layout</a>
    </div>
  </>
}
