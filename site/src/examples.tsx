import { useState, type CSSProperties } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { RustProgram } from "./snippet"

type Mode = "write" | "read" | "open"
declare const DIAGRAMS: Record<Mode, {id: string, label: string, style: CSSProperties}[]>

const examples = [
  {
    id: "billing", title: "Billing email", field: "billing@example.org", ref: "customers.email_ref",
    heading: "Send an invoice by customer ID",
    write: "Store a reference on the customer row. Commit it and the encrypted email in one transaction.",
    read: "Reports can count invoices without reading any addresses. The billing service opens the address only when it sends an invoice.",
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
    write: "Draw a seat and three decoys independently from 64 labels. Keep the reference and record in memory. Seats can repeat.",
    read: "The simulator opens the record in memory and compares the result with its draw from 64 labels. A booking service would still need to check availability.",
    context: "simulation/7/draw/42/seat",
    program: "seat"
  }
] as const

function Diagram({mode, example}: {mode: Mode, example: typeof examples[number]}) {
  const [active, choose] = useState("")
  const memory = example.id === "seat"
  const details: Record<string, string> = {
    A: "The reference in " + example.ref + " holds 32 random bytes from the write.",
    K: "Supply the master key and the original context, " + example.context + ".",
    L: "Derive the lookup token from the key, reference and context. Keep all 32 bytes of the HMAC-SHA-256 result.",
    R: "Fetch all 1,188 bytes by token in the same snapshot as the application row.",
    V: mode === "write"
      ? "Supply " + example.field + " and three decoys of the same kind. Each can hold up to 253 bytes."
      : "Authenticate all four slots and validate every frame before returning the field.",
    S: "Encode each candidate in a padded frame of 256 bytes. Encrypt each frame with XChaCha20-Poly1305.",
    B: memory
      ? "The simulator keeps the record in memory. MasterKey::open needs no SQL query."
      : "Insert the token and encrypted record in senuelo_records in the same transaction as the reference."
  }
  return <>
    <div className="diagram" role="group" aria-label={mode === "write" ? "Write path" : "Read path"}>
      <img src={"./" + mode + ".svg"} alt="" />
      {DIAGRAMS[mode].map(({id, label, style}) =>
        <button key={id} aria-label={label} aria-pressed={active === id}
          style={style} onClick={() => choose(id === active ? "" : id)}/>
      )}
    </div>
    <p role="status" className="hint">{active ? details[active] : "Select a step to see how it works."}</p>
  </>
}

export function Examples() {
  const [read, setRead] = useState(true)
  return <section id="uses">
    <h2>Use cases</h2>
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
            <p className="hint">Requires the private repository on <code>main</code>.</p>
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
