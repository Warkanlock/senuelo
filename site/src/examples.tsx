import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TAG: string

const examples = [
  {
    id: "billing", title: "Billing", field: "billing@example.org", ref: "customers.email_ref",
    write: "Store a reference on customer 42’s row. Commit it with the encrypted record so the billing service can retrieve the email after the transaction.",
    read: "A report can count invoices by customer ID without reading email addresses. To retrieve customer 42’s email, the billing service supplies the reference, key and field context.",
    command: "cargo run --locked -p senuelo-sqlite --example quickstart"
  },
  {
    id: "pickup", title: "Pickup", field: "+12025550142", ref: "orders.pickup_phone_ref",
    write: "Save a reference to the pickup number on order 84. Put only the order ID in the notification queue.",
    read: "The worker takes order 84 from the queue and retrieves the pickup number. If it uses order 85’s context with the same reference, the lookup fails. This example sends no messages.",
    command: "cargo run --locked -p senuelo-sqlite --example pickup"
  },
  {
    id: "seat", title: "Seat draw", field: "A2", ref: "sealed.code",
    write: "The simulator draws a seat and three decoys independently from 64 labels. A seat can come up more than once. The simulator keeps the reference and record in memory.",
    read: "The simulator opens the record in memory and checks that the seat matches the original draw. The draw can repeat, so a booking system would still need to check availability.",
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
              <div><dt>{example.id === "seat" ? "Possible draw" : "Sample value"}</dt><dd>{example.field}</dd></div>
              <div><dt>{example.id === "seat" ? "Rust field" : "Reference column"}</dt><dd>{example.ref}</dd></div>
            </dl>
            <details><summary>Show the Cargo command</summary>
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
              <TabsContent value="write">
                <img src="./write.svg" alt="Seal the field with three decoys. Keep the reference and the token-indexed record together in one transaction for SQL storage."/>
              </TabsContent>
              <TabsContent value="read">
                <img src="./read.svg" alt="Derive the lookup token from the key, context and reference. Fetch one record and authenticate all four slots before returning the field."/>
              </TabsContent>
            </Tabs>
            <figcaption>{example.id === "seat"
              ? "The seat example keeps the record in memory and skips the SQL lookup."
              : read ? "The adapter fetches the whole record in one query." : "Commit both rows in the same transaction."}</figcaption>
          </figure>
        </TabsContent>)}
    </Tabs>
  </section>
}
