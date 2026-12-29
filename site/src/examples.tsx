import { useState, type CSSProperties } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TAG: string
type Mode = "write" | "read" | "open"
declare const DIAGRAMS: Record<Mode, {id: string, label: string, style: CSSProperties}[]>

const examples = [
  {
    id: "billing", title: "Billing email", field: "billing@example.org", ref: "customers.email_ref",
    heading: "Send an invoice by customer ID",
    write: "Save a reference on customer 42’s row. Commit it with the encrypted record. Reports can still group invoices by customer ID.",
    read: "A report can count invoices without loading email addresses. When it’s time to send an invoice, the billing service resolves customer 42’s reference.",
    context: "tenant/7/customer/42/billing-email",
    command: "cargo run --locked -p senuelo-sqlite --example quickstart"
  },
  {
    id: "pickup", title: "Pickup phone", field: "+12025550142", ref: "orders.pickup_phone_ref",
    heading: "Keep phone numbers out of a queue",
    write: "Store a reference to the pickup number on order 84. Commit the reference and encrypted record together. Queue only the order ID.",
    read: "The worker loads order 84 and resolves its pickup number. The same reference fails with order 85’s context. This example sends no messages.",
    context: "tenant/7/order/84/pickup-phone",
    command: "cargo run --locked -p senuelo-sqlite --example pickup"
  },
  {
    id: "seat", title: "Seat draw", field: "A2", ref: "sealed.code",
    heading: "Verify a simulated seat assignment",
    write: "Draw a seat and three decoys independently from 64 labels. The simulator keeps the reference and record in memory. Seats can repeat.",
    read: "The simulator opens the record in memory and checks that the result matches its draw from 64 labels. A booking system would still need to check availability.",
    context: "simulation/7/draw/42/seat",
    command: "cargo run --locked -p senuelo --example seat"
  }
]

function Diagram({mode, example}: {mode: Mode, example: typeof examples[number]}) {
  const [active, choose] = useState("")
  const memory = example.id === "seat"
  const details: Record<string, string> = {
    A: "The application keeps a random 32-byte reference in " + example.ref + ".",
    K: "Supply the master key and the original context, " + example.context + ".",
    L: "Use the key, reference and context to derive a 32-byte lookup token with HMAC-SHA-256.",
    R: "Fetch the whole 1,188-byte record by token in the same snapshot as the application row.",
    V: mode === "write"
      ? "Supply " + example.field + " and three decoys of the same kind, each up to 253 bytes."
      : "Authenticate all four slots and check their contents before returning the original value.",
    S: "Pad each candidate to 256 bytes and encrypt it with XChaCha20-Poly1305.",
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
    <p role="status" className="hint">{active ? details[active] : "Select a step to see what the application does."}</p>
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
            <details><summary>Run the {example.title.toLowerCase()} example</summary>
              <p>Run this in the private repository on <code>main</code>{example.id !== "pickup" && <> or <code>{TAG}</code></>}.</p>
              <pre tabIndex={0}><code>{example.command}</code></pre>
            </details>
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
