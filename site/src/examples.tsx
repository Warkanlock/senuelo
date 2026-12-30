import { SampleControls } from "./guide-sample"
import { useState, type CSSProperties } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { UseCases } from "./use-cases"
import { RustProgram } from "./snippet"

type Mode = "write" | "read" | "open"
declare const DIAGRAMS: Record<Mode, {id: string, label: string, style: CSSProperties}[]>

const examples = [
  {
    id: "billing", title: "Billing email", field: "billing@example.org", ref: "customers.email_ref",
    heading: "Send an invoice by customer ID",
    write: "Encrypt the billing address with three invented addresses. Commit the reference on the customer row and the record in the second table together.",
    read: "A report can include the customer row without copying the email address. The billing service recovers it by customer ID when it sends an invoice.",
    context: "tenant/7/customer/42/billing-email",
    program: "quickstart"
  },
  {
    id: "pickup", title: "Pickup phone", field: "+12025550142", ref: "orders.pickup_phone_ref",
    heading: "Keep phone numbers out of the queue",
    write: "Save the reference on order 84 and commit it with the encrypted phone number. Put only the order ID in the queue.",
    read: "The worker retrieves the number for order 84. The same reference fails with the context for order 85. This example sends no messages.",
    context: "tenant/7/order/84/pickup-phone",
    program: "pickup"
  },
  {
    id: "seat", title: "Seat draw", field: "A2", ref: "sealed.code",
    heading: "Check a simulated seat draw",
    write: "Draw the assigned seat and three decoys independently from the same 64 labels. Repeats are allowed. The encrypted label identifies the assignment even if two seats match.",
    read: "The simulator draws from 64 labels and checks that opening the record returns the assigned seat. At a real event, a public list of occupied seats could rule out some decoys.",
    context: "simulation/7/draw/42/seat",
    program: "seat"
  }
] as const

function Diagram({mode, example}: {mode: Mode, example: typeof examples[number]}) {
  const [active, choose] = useState("")
  const memory = example.id === "seat"
  const details: Record<string, string> = {
    A: "The reference in " + example.ref + " holds 32 random bytes. It gives no permission to read the field.",
    K: "Supply the master key and the original context, " + example.context + ".",
    L: "Derive the lookup token from the key, reference and context. Keep all 32 bytes of the HMAC-SHA-256 result.",
    R: "Fetch all 1,189 bytes by token in the same snapshot as the application row. The query asks for all four slots together.",
    V: mode === "write"
      ? "Supply " + example.field + " and three decoys of the same kind. Each can hold up to 253 bytes."
      : "Verify all four slots and return the value marked real. A damaged decoy makes the whole read fail.",
    S: "Pick a random position for the original. Encrypt each value and its label together using XChaCha20-Poly1305. Each encrypted slot takes 296 bytes.",
    B: memory
      ? "The simulator keeps the record in memory. MasterKey::open_v2 needs no SQL query."
      : "Insert the token and encrypted record in senuelo_records_v2 in the same transaction as the reference."
  }
  return <>
    <div className="diagram" role="group" aria-label={mode === "write" ? "Write path" : "Read path"}>
      <img src={"./" + mode + ".svg"} alt="" />
      {DIAGRAMS[mode].map(({id, label, style}) =>
        <button key={id} aria-label={label} aria-pressed={active === id}
          style={style} onClick={() => choose(id === active ? "" : id)}/>
      )}
    </div>
    <p role="status" className="hint">{active ? details[active] : "Select a step to trace this field through a packed record."}</p>
  </>
}

export function Examples() {
  const [read, setRead] = useState(true)
  return <section id="uses">
    <h2>Trace a field from write to read</h2>
    <SampleControls/>
    <details className="practice">
      <summary>Test a queue message</summary>
      <UseCases/>
    </details>
    <Tabs defaultValue="billing" className="scenarios">
      <TabsList aria-label="Choose an application">
        {examples.map(({id, title}) => <TabsTrigger key={id} value={id}>{title}</TabsTrigger>)}
      </TabsList>
      {examples.map(example =>
        <TabsContent key={example.id} value={example.id} className="spread">
          <div>
            <h3>{example.heading}</h3>
            <p className="case-text">{read ? example.read : example.write}</p>
            <dl className="field-pair">
              <div><dt>{example.id === "seat" ? "Possible draw" : "Sample value"}</dt><dd>{example.field}</dd></div>
              <div><dt>{example.id === "seat" ? "Rust field" : "Reference column"}</dt><dd>{example.ref}</dd></div>
            </dl>
            <p className="hint">Run from the repository root on <code>main</code>.</p>
            <RustProgram name={example.program}/>
          </div>
          <figure className="flow">
            <Tabs value={read ? "read" : "write"} onValueChange={v => setRead(v === "read")}>
              <TabsList aria-label="Trace the field">
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="read">Read</TabsTrigger>
              </TabsList>
              <TabsContent value="write"><Diagram mode="write" example={example}/></TabsContent>
              <TabsContent value="read"><Diagram mode={example.id === "seat" ? "open" : "read"} example={example}/></TabsContent>
            </Tabs>
          </figure>
        </TabsContent>)}
    </Tabs>
  </section>
}
