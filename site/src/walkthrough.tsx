import { useState } from "react"
import { ArrowRight, RotateCcw } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { weave } from "./weave"

declare const SAMPLE: {
  code: string, token: string, context: string, value: string, record: string
}

const slots = Array.from({length: 4}, (_, i) => SAMPLE.record.slice(8 + 592*i, 8 + 592*(i+1)))
const short = (hex: string) => hex.slice(0, 8) + "…" + hex.slice(-8)
const steps = [
  {id: "field", label: "Input", action: "View both tables", graphic: "Four encrypted slots"},
  {id: "stored", label: "Storage", action: "Follow the lookup", graphic: "296 bytes per slot"},
  {id: "lookup", label: "Lookup", action: "Start over", graphic: "One record per lookup"}
]

export function Walkthrough() {
  const [index, select] = useState(0)
  const current = steps[index]
  return <div className="walkthrough">
    <div className="trace">
      <Tabs value={current.id} onValueChange={id => select(steps.findIndex(step => step.id === id))}>
        <TabsList aria-label="Follow a billing email">
          {steps.map(step => <TabsTrigger key={step.id} value={step.id}>{step.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="field" forceMount>
          <p>Customer 42’s billing email</p>
          <h2>{SAMPLE.value}</h2>
          <p>Your application supplies three other email addresses as decoys. Señuelo encrypts each address in its own slot.</p>
        </TabsContent>
        <TabsContent value="stored" forceMount>
          <dl className="stored">
            <div><dt>customers.email_ref</dt><dd>{short(SAMPLE.code)}</dd></div>
            <div><dt>senuelo_records.token</dt><dd>{short(SAMPLE.token)}</dd></div>
          </dl>
          <p>The customer row stores the reference. The records table pairs the lookup token with the encrypted record.</p>
        </TabsContent>
        <TabsContent value="lookup" forceMount>
          <p>Recovered email</p>
          <h2>{SAMPLE.value}</h2>
          <p>Señuelo derives the token from the key, reference and field context below. It checks all four slots before returning the email.</p>
          <code>{SAMPLE.context}</code>
        </TabsContent>
      </Tabs>
      <button className="advance" onClick={() => select((index + 1) % steps.length)}>
        {current.action}
        {index === steps.length - 1 ? <RotateCcw size={16}/> : <ArrowRight size={17}/>}
      </button>
    </div>
    <figure className="weave">
      <svg key={current.id} viewBox="0 0 700 350" fill="none" strokeLinecap="round" strokeWidth="1.04" aria-hidden="true">
        {slots.map((hex, slot) => <g key={slot}>
          {weave(slot, hex, current.id).map((d, level) => <path key={level} d={d}/>)}
        </g>)}
      </svg>
      <figcaption aria-live="polite">
        <span>{current.graphic}</span>
        <a href="#limits">View byte offsets</a>
      </figcaption>
    </figure>
  </div>
}
