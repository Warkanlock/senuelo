import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

const examples = [
  {
    id: "billing", title: "Billing", field: "billing@example.org", ref: "customers.email_ref",
    write: "A report can count invoices by customer ID. Store a reference on customer 42 and keep the email in a separate encrypted record.",
    read: "Reports can count invoices by customer ID. When billing needs the address, it reads customer 42’s reference and supplies the key and field context to recover the email.",
    command: "cargo run --locked -p senuelo-sqlite --example quickstart"
  },
  {
    id: "pickup", title: "Pickup", field: "+12025550142", ref: "orders.pickup_phone_ref",
    write: "A warehouse queue needs order 84’s ID. Store a reference on the order and leave the customer’s phone number out of the queue.",
    read: "The queue contains only order IDs. A notification worker recovers the number for order 84. The same reference fails when the worker supplies order 85’s context.",
    command: "cargo run --locked -p senuelo-sqlite --example pickup"
  },
  {
    id: "seat", title: "Seat draw", field: "A2", ref: "field.code",
    write: "Draw a seat and three decoys independently from the same 64 labels. A simulation can keep the reference for a later check. Repeated seats are allowed.",
    read: "The simulator opens the in-memory record with the key and draw context. It checks the seat against the original draw. A real booking system needs a separate availability check.",
    command: "cargo run --locked -p senuelo --example seat"
  }
]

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
            <p className="case-text">{read ? example.read : example.write}</p>
            <dl className="field-pair">
              <div><dt>Sample value</dt><dd>{example.field}</dd></div>
              <div><dt>{example.id === "seat" ? "Rust member" : "Reference column"}</dt><dd>{example.ref}</dd></div>
            </dl>
            <details><summary>Run on the main branch</summary><pre tabIndex={0}><code>{example.command}</code></pre></details>
          </div>
          <figure className="flow">
            <Tabs value={read ? "read" : "write"} onValueChange={v => setRead(v === "read")}>
              <TabsList aria-label="Trace the field">
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="read">Read</TabsTrigger>
              </TabsList>
              <TabsContent value="write">
                <img src="./write.svg" alt="Seal the field with three decoys. Keep the reference and the token-indexed record together in one transaction for SQL storage."/>
              </TabsContent>
              <TabsContent value="read">
                <img src="./read.svg" alt="Derive the lookup token from the key, context and reference. Fetch one record and authenticate all four slots before returning the field."/>
              </TabsContent>
            </Tabs>
            <figcaption>{read ? "Verify all four slots before returning the field." : "For SQL storage, commit both rows in one transaction."}</figcaption>
          </figure>
        </TabsContent>)}
    </Tabs>
  </section>
}
