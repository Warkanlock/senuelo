import type { ReactNode } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

type Topic = {
  id:string, title:string
  questions:[string, ReactNode][]
}

const topics:Topic[] = [
  {
    id:"decoys", title:"Decoys",
    questions:[
      ["If I put decoys in my code, can anyone copy them?", <>
        <p>Yes. Anyone who can read the code can copy every number in it. All four numbers in the example are fictional. Knowing a decoy gives you neither the key nor permission to open the record.</p>
        <p>Take the number from the customer at checkout. <a href="./guides.html#javascript">Generate decoys at write time</a> and keep the master key outside your code and database. Keep all four inputs and their positions out of logs.</p>
      </>],
      ["If the number is encrypted, what do decoys add?", <p>They let the worker select one value without asking the database for a specific slot. All four slots have the same layout and each role is encrypted. Someone reading a database copy sees no label marking the customer’s number. This <a href="./spec/#84-limits">doesn’t establish a gain in confidentiality</a> over encrypting one padded value.</p>],
      ["If I know the three fakes, can I spot the real one?", <>
        <p>If you see all four numbers in plain text and recognize three fakes, the remaining number is obvious. A list of decoys can’t protect leaked plaintext.</p>
        <p>A database copy shows encrypted slots. Each write uses fresh randomness and encrypts the role with the value. The <a href="./spec/#81-observer">snapshot model</a> assumes the reader knows how you make decoys.</p>
      </>],
      ["How do I choose a decoy?", <p>Use invented values that pass the same field checks. Never borrow another customer’s number or use a working credential. Matching the format alone says little about whether the values would look <a href="./spec/#threat-model-plausibility-is-a-separate-claim">plausible in plain text</a>.</p>],
      ["Why three decoys? Can I add more?", <p>Yes. The demo uses <a href="./spec/#95-versioning">v1</a>, which always takes three. In <a href="./guides.html#configurable">v2</a>, pass 1 to 255 decoys. More decoys give the real value more possible positions. Each adds 296 bytes and another slot to check. The count is visible. <a href="#decoy-costs">Compare the costs</a> before choosing a count.</p>],
      ["Does one chance in four mean someone can read my number?", <p>No. One in four is the chance of guessing the <a href="./spec/#52-placement">random position</a>. A correct guess still leaves an encrypted slot. The key protects the number.</p>],
      ["Would a wrong key return a decoy or trigger an alert?", <p>Neither. A failed read gives your app one error. Even a damaged decoy causes the <a href="./spec/#61-open">whole read</a> to fail. Your application handles alerts. A successful read returns only the original value.</p>]
    ]
  },
  {
    id:"tools", title:"Other tools",
    questions:[
      ["Would encrypting one column be enough?", <>
        <p>Often, yes. <a href="https://developers.google.com/tink/aead">Authenticated encryption</a> can bind a value to its row. If you can keep one encrypted value there, that’s simpler.</p>
        <p>Choose Señuelo for a separate record with a keyed lookup and a hidden choice among encrypted slots. There’s <a href="./spec/#84-limits">no established confidentiality gain</a> over one padded, authenticated ciphertext.</p>
      </>],
      ["Why can’t I just hash the phone number?", <p>A hash lets you check a proposed number. It has no operation to recover the destination your SMS provider needs. For password verification, use a <a href="https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html">password hash</a> such as Argon2id.</p>],
      ["I already queue order IDs. What changes?", <p>You can queue IDs with any database. Now consider a support export of the orders table. With Señuelo the phone column holds a random reference. Only a reader with the key, the correct field context and the encrypted record can recover the number through the protocol.</p>],
      ["I already have a secrets manager. Do I need both?", <p>Keep your <a href="https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html">secrets manager</a> for service credentials, key storage and access policy. Señuelo handles a different job, storing a recoverable field for each order. If you only need to share one API key across workers, your manager may cover it.</p>],
      ["How is this different from a token vault?", <p>Both let you replace a value with a reference. With Señuelo you can <a href="./spec/#72-transactions">commit both rows together</a> in your database. The design assumes a copy can include both tables. If you need a separate service to authorize every lookup, a vault can provide that boundary.</p>]
    ]
  },
  {
    id:"access", title:"Access and cost",
    questions:[
      ["What if I have both tables and the source code?", <>
        <p>Assume you even know which record belongs to which order. Without the key, the <a href="./spec/#81-observer">goal</a> is to keep the value and its slot private. Row counts, record sizes and other public columns remain visible.</p>
        <p>Someone watching live queries can see <a href="./spec/#82-leakage">repeated lookups</a>. Restoring a complete older snapshot can also bring back an earlier valid number.</p>
      </>],
      ["Can I use the same reference on another order?", <p>Try it with <a href="#use-cases">two different IDs</a>. The worker derives a different lookup token when the order ID changes. Your app must authorize the request and build the <a href="./spec/#23-field-context">context</a> from trusted tenant, order and field details.</p>],
      ["What if someone takes the key or controls the worker?", <p>Assume they can read the records available to that worker and key. Decoys offer no protection in that case. <a href="./spec/#74-rotation">Rotation</a> cannot revoke copies taken with their key. Losing your last copy of the key also prevents recovery.</p>],
      ["Can I search by phone number?", <p>No. Each write creates a new reference, even for the same number. Find the order by ID first. Read the reference and encrypted record in <a href="./spec/#72-transactions">one consistent snapshot</a>.</p>],
      ["How much does one field cost?", <p>Each value can hold up to 253 bytes. In v1, a 32-byte reference, 32-byte lookup token and <a href="./spec/#31-record-layout">1,188-byte record</a> take 1,252 bytes before database overhead. V2 adds one header byte and lets you vary the number of slots. <a href="#decoy-costs">Compare storage and time.</a></p>]
    ]
  }
]

export function Questions() {
  return <section className="spread questions" id="limits" aria-labelledby="questions-title">
    <div>
      <h2 id="questions-title">Why choose Señuelo?</h2>
      <p>A hash can check a phone number. A worker sending a text needs the original number. If that’s all you need, encrypting one column is simpler.</p>
      <p>Choose Señuelo when the order should carry only a reference to the number. The authorized worker fetches one record, checks all four v1 slots and selects the number locally. The database sees one lookup for the whole group.</p>
      <p className="hint">The <a href="./spec/#84-limits">alpha specification</a> awaits independent review.</p>
    </div>
    <Tabs defaultValue={topics[0].id}>
      <TabsList aria-label="Questions about Señuelo">
        {topics.map(({id,title})=><TabsTrigger key={id} value={id}>{title}</TabsTrigger>)}
      </TabsList>
      {topics.map(({id,questions})=><TabsContent forceMount key={id} value={id}>
        <Accordion type="multiple" defaultValue={[questions[0][0]]}>
          {questions.map(([question,answer])=><AccordionItem key={question} value={question}>
            <AccordionTrigger>{question}</AccordionTrigger>
            <AccordionContent forceMount>{answer}</AccordionContent>
          </AccordionItem>)}
        </Accordion>
      </TabsContent>)}
    </Tabs>
  </section>
}
