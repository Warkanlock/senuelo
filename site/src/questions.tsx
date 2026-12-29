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
      ["Does the table name give away the decoys?", <p>The standard table names tell a reader that you use Señuelo. Each packed record groups one field’s slots, with the role encrypted inside each slot. The optional <a href="./explorer.html#value-rows">shared value table</a> stores one slot per row without an explicit group ID. A query log can still show which rows your worker reads together.</p>],
      ["If I put decoys in my code, can anyone copy them?", <>
        <p>Yes. Anyone who can read the code can copy every number in it. The sample numbers are fictional. Knowing a decoy gives you neither the key nor permission to open the record.</p>
        <p>Take the number from the customer at checkout. <a href="./guides.html#javascript">Generate decoys at write time</a> and keep the master key outside your code and database. Keep the inputs and their positions out of logs.</p>
      </>],
      ["If the number is encrypted, what do decoys add?", <p>They let the worker select one value without asking the database for a specific slot. All slots have the same layout and each role is encrypted. Someone reading a database copy sees no label marking the customer’s number. This <a href="./spec/#105-scope-and-limits">doesn’t establish a gain in confidentiality</a> over encrypting one padded value.</p>],
      ["If I know the decoys, can I spot the real number?", <>
        <p>If you see all the numbers in plain text and recognize every decoy, the remaining number is obvious. A list of decoys can’t protect leaked plaintext.</p>
        <p>A database copy shows encrypted slots. Each write uses fresh randomness and encrypts the role with the value. The <a href="./spec/#81-observer">snapshot model</a> assumes the reader knows how you make decoys.</p>
      </>],
      ["How do I choose a decoy?", <p>Use invented values that pass the same field checks. Never borrow another customer’s number or use a working credential. Matching the format alone says little about whether the values would look <a href="./spec/#threat-model-plausibility-is-a-separate-claim">plausible in plain text</a>.</p>],
      ["How many decoys can I use?", <p>Choose 1 to 255 decoys in the <a href="./explorer.html#storage">demo</a> or pass that many alternatives to <a href="./guides.html#configurable">the v2 writer</a>. Each adds 296 bytes to a packed record and one more slot to check. Anyone with the record can see the count. <a href="#decoy-costs">Compare the costs</a> before choosing. The original <a href="./spec/#95-versioning">v1 format</a> always takes three decoys.</p>],
      ["Can someone read my number by guessing the slot?", <p>No. Even if someone guesses the <a href="./spec/#103-write">random position</a>, the slot is still encrypted. The key protects the number.</p>],
      ["Would a wrong key return a decoy or trigger an alert?", <p>Neither. A failed read gives your app one error. Even a damaged decoy causes the <a href="./spec/#104-read-and-migration">whole read</a> to fail. Your application handles alerts. A successful read returns only the original value.</p>]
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
      ["Can I use the same reference on another order?", <p>Try it with <a href="./explorer.html#use-cases">two different IDs</a>. The worker derives a different lookup token when the order ID changes. Your app must authorize the request and build the <a href="./spec/#23-field-context">context</a> from trusted tenant, order and field details.</p>],
      ["What if someone takes the key or controls the worker?", <p>Assume they can read the records available to that worker and key. Decoys offer no protection in that case. <a href="./spec/#74-rotation">Rotation</a> cannot revoke copies taken with their key. Losing your last copy of the key also prevents recovery.</p>],
      ["Can I search by phone number?", <p>No. Each write creates a new reference, even for the same number. Find the order by ID first. Read the reference and encrypted record in <a href="./spec/#72-transactions">one consistent snapshot</a>.</p>],
      ["How much does one field cost?", <p>The <a href="./spec/#101-public-header-and-size">packed v2 record</a> takes five bytes for the header and 296 bytes per slot. A 32-byte reference and a 32-byte lookup token add 64 bytes. With three decoys, that’s 1,253 bytes before database overhead. <a href="#decoy-costs">Compare storage and time.</a></p>]
    ]
  }
]

export function Questions() {
  return <section className="spread questions" id="limits" aria-labelledby="questions-title">
    <div>
      <h2 id="questions-title">Why choose Señuelo?</h2>
      <p>A hash can check a phone number. A worker sending a text needs the original number. If that’s all you need, encrypting one column is simpler.</p>
      <p>Choose Señuelo when the order should carry only a reference to the number. The authorized worker fetches the whole group, checks every slot and selects the number locally.</p>
      <p className="hint">The <a href="./spec/#84-limits">alpha specification</a> awaits independent review.</p>
    </div>
    <QuestionTabs/>
  </section>
}

export function QuestionTabs() {
  return <Tabs defaultValue={topics[0].id}>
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
}
