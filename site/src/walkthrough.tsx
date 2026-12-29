import {
  ArrowRightIcon, ArrowCounterClockwiseIcon, CaretDownIcon, CheckCircleIcon,
  DatabaseIcon, EnvelopeSimpleIcon, IdentificationCardIcon, KeyIcon
} from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Stack, type StackProps } from "./stack"
import type { Stage } from "./weave"

const short = (hex:string) => hex.slice(0,8)+"…"+hex.slice(-8)
const fields = [
  {label:"API token", icon:KeyIcon, description:"A job carries the reference. The worker retrieves the API token just before deployment."},
  {label:"Member ID", icon:IdentificationCardIcon, description:"An enrollment service checks eligibility without copying member IDs into reports."},
  {label:"Email", icon:EnvelopeSimpleIcon, description:"A billing service opens the address only when it sends an invoice."}
]

type WalkthroughProps = StackProps & {
  field:number, setField:(field:number)=>void, setStage:(stage:Stage)=>void
}

export function Walkthrough({stage,setStage,field,setField,...selection}:WalkthroughProps) {
  const {sample} = selection
  const source = fields[field]
  const steps = [
    {id:"field", label:"Input", action:"Trace a write", icon:source.icon,
      value:sample.value, description:source.description},
    {id:"stored", label:"Storage", action:"Trace a read", icon:DatabaseIcon,
      value:short(sample.code), description:"The row holds this reference. The lookup token "+short(sample.token)+" indexes the encrypted record."},
    {id:"lookup", label:"Lookup", action:"Start over", icon:CheckCircleIcon,
      value:sample.value, description:"The app combines the key, reference and field context. It verifies all four slots before returning the value."}
  ] as const
  const index = steps.findIndex(step=>step.id===stage)
  const step = steps[index]
  return <div className="walkthrough">
    <div className="intro">
      <p className="medium"><span aria-hidden="true"/>Rust library for SQLite and PostgreSQL</p>
      <h1>Encrypt sensitive <br/>database fields.</h1>
      <p className="summary">Store API tokens, IDs and emails by reference. Señuelo encrypts each value with three decoys and verifies all four slots on read.</p>
      <div className="trace">
        <div className="chooser">
          <select aria-label="Sample field" value={field} onChange={e=>setField(Number(e.target.value))}>
            {fields.map(({label},i)=><option key={label} value={i}>{label}</option>)}
          </select>
          <CaretDownIcon size={14} weight="bold" aria-hidden="true"/>
        </div>
        <Tabs value={stage} onValueChange={id=>setStage(id as Stage)}>
          <TabsList aria-label="Follow the sample field">
            {steps.map(s=><TabsTrigger key={s.id} value={s.id}>{s.label}</TabsTrigger>)}
          </TabsList>
          <div className="readout" aria-live="polite" aria-atomic="true">
            {steps.map(s=><TabsContent key={s.id} value={s.id} forceMount>
              <div className="field-value"><s.icon size={20} aria-hidden="true"/><code>{s.value}</code></div>
              <p className="hint">{s.description}</p>
            </TabsContent>)}
          </div>
        </Tabs>
        <Button className="advance primary" onClick={()=>setStage(steps[(index + 1) % steps.length].id)}>
          {step.action}
          {stage === "lookup" ? <ArrowCounterClockwiseIcon size={18}/> : <ArrowRightIcon size={18}/>}
        </Button>
      </div>
    </div>
    <Stack key={field} stage={stage} {...selection}/>
  </div>
}
