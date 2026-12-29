import { useState } from "react"
import { ArrowRight, RotateCcw } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Button } from "./ui/button"
import { email, slots, type Selection } from "./fixture"

const short = (hex: string) => hex.slice(0, 8) + "…" + hex.slice(-8)
const steps = [
  {id: "field", label: "Input", action: "Show storage", spacing: 70},
  {id: "stored", label: "Storage", action: "Show lookup", spacing: 44},
  {id: "lookup", label: "Lookup", action: "Start over", spacing: 61}
]

// One tile per encrypted byte, grouped by high bits to keep the SVG small.
const tiles = slots.map(({ciphertext}) => {
  const levels = ["", "", "", ""]
  for (let i = 0; i < 256; i++) {
    const byte = parseInt(ciphertext.slice(2*i, 2*i+2), 16)
    levels[byte >> 6] += `M${(i%16)*12} ${Math.floor(i/16)*12}h11v11h-11Z`
  }
  return levels
})

function Stack({selected, select, step}: Selection & {step: typeof steps[number]}) {
  return <figure className="stack">
    <svg viewBox="0 0 540 436" role="group" aria-label="Select an encrypted slot">
      <g className="guides" strokeDasharray="3 5">
        <path d="M33 110V332M228 18V410M423 110V332"/>
        <path d="M7 320L229 426L454 318M9 118L229 10L454 118"/>
      </g>
      {slots.map(({index}) => {
        const dy = 214 + (index - 1.5)*step.spacing
        return <g key={index} role="button" tabIndex={0}
          className="plane" aria-label={`Select slot ${index}`} aria-pressed={selected === index}
          style={{transform: `translate(228px, ${dy}px)`}}
          onClick={() => select(index)}
          onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault()
              select(index)
            }
          }}>
          <g transform="matrix(1 .46 -1 .46 0 -88)">
            <rect x="-6" y="-6" width="204" height="204" rx="5" className="sheet"/>
            {tiles[index].map((d, shade) => <path key={shade} d={d} className={"shade"+shade}/>)}
          </g>
          <path d="M-199 1 0 93 199 1" className="rim"/>
          <path d="M203 0H238" className="leader"/>
          <circle cx="208" cy="0" r="3"/>
          <rect x="230" y="-21" width="80" height="42" rx="6" className="hit"/>
          <text x="244" y="5">Slot {index}</text>
          {step.id === "lookup" && <path className="verified" d="M222 0l4 4 7-9"/>}
        </g>
      }).reverse()}
    </svg>
    <figcaption>
      <span>One tile per ciphertext byte</span>
      <a href="#limits">Inspect slot {selected} <ArrowRight size={14}/></a>
    </figcaption>
  </figure>
}

export function Walkthrough({selected, select}: Selection) {
  const [index, setStep] = useState(0)
  const step = steps[index]
  return <>
    <Stack step={step} selected={selected} select={select}/>
    <div className="walkthrough">
      <Tabs className="trace" value={step.id} onValueChange={id => setStep(steps.findIndex(s => s.id === id))}>
        <TabsList aria-label="Follow a billing email">
          {steps.map(s => <TabsTrigger key={s.id} value={s.id}>{s.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="field" forceMount>
          <strong>{email.value}</strong>
          <p>The app supplies this address and three decoys. Each gets its own encrypted slot.</p>
        </TabsContent>
        <TabsContent value="stored" forceMount>
          <dl className="stored">
            <div><dt>customers.email_ref</dt><dd>{short(email.code)}</dd></div>
            <div><dt>senuelo_records.token</dt><dd>{short(email.token)}</dd></div>
          </dl>
        </TabsContent>
        <TabsContent value="lookup" forceMount>
          <strong>{email.value}</strong>
          <p>Use the reference, key and <code>{email.context}</code> to find the record. Verify all four slots before returning the email.</p>
        </TabsContent>
      </Tabs>
      <Button variant="outline" className="advance" aria-label={step.action}
        onClick={() => setStep((index+1) % steps.length)}>
        {index === 2 ? <RotateCcw size={18}/> : <ArrowRight size={18}/>}
      </Button>
    </div>
  </>
}
