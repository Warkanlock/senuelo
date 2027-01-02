import type { ReactNode } from "react"
import { GuideSubheading } from "./guide-title"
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
      ["What does a decoy do?", <p>Decoys hide which encrypted entry the worker uses. With three fictional numbers, Señuelo puts the pickup number in a <a href="./spec/#103-write">random position</a> among four <a href="#flow">slots</a>. It encrypts each number together with its “real” or “decoy” label.</p>],
      ["Can I supply my own decoys?", <p>Yes. For locker <code>C01</code>, you might pick <code>B23</code> and <code>D19</code>. Only <code>C01</code> gets assigned. You can invent any values that pass the <a href="./spec/#22-input-validation">same field checks</a> and fit in 253 bytes each. Avoid real customer data and working credentials.</p>],
      ["Can Señuelo generate the decoys for me?", <p>Yes. Supply one real value and <a href="#automatic-decoys">choose a profile</a> for fictional US phone numbers, email addresses or random hexadecimal strings. The generator never inspects the original. The worker can read the field later without recreating the list.</p>],
      ["Why do the demo decoys resemble my input?", <p>The demo reuses part of your input so you can recognize it after recovery. The <a href="./spec/#25-automatic-decoys">library generator</a> draws independently. Avoid building decoys from fragments of real secrets.</p>],
      ["What if a decoy matches the original?", <p>Duplicates are allowed. Even if every entry says <code>C01</code>, exactly one encrypted label marks the assigned locker. If your app requires distinct values, <a href="#javascript">generate your own list</a>.</p>],
      ["How many decoys should I use?", <p>Choose 1 to 255 in the <a href="#sample">demo</a> or <a href="#configurable">in code</a>. Each adds storage and another check per read. The count is public, so use the same count for fields that should look alike. The <a href="./spec/#95-versioning">older format</a> always uses three.</p>],
      ["Do more decoys make the number safer?", <p>With three decoys, a random guess has a <a href="./spec/#105-scope-and-limits">1 in 4 chance</a> of picking the right slot. The number stays encrypted even after a correct guess. Decoys offer no proven gain in confidentiality over one padded value protected by authenticated encryption.</p>],
      ["What if someone knows all my decoys?", <p>Anyone who can read your code can copy the examples. Knowing the decoys alone won’t identify their encrypted slots. If the plain text leaks, recognizable decoys can <a href="./spec/#threat-model-plausibility-is-a-separate-claim">give away the original</a>. Keep values and their positions out of logs.</p>],
      ["Could the worker text a decoy?", <p>A successful read returns only the original number. If even one decoy is missing or damaged, the <a href="./spec/#104-read-and-migration">whole read fails</a> and the worker should send nothing. Try <a href="#value-rows">removing a row</a>.</p>],
      ["Does a wrong key return a decoy or trigger an alert?", <p>Neither. A wrong key can’t verify the entries. The app gets the <a href="./spec/#63-failure-behavior">same error</a> as it would for a missing record. Your service decides when to raise an alert.</p>]
    ]
  },
  {
    id:"tools", title:"Other tools",
    questions:[
      ["I already queue order IDs. What changes?", <p>When Support exports the orders table, the phone column holds a random reference. The <a href="#storage">messaging worker</a> uses its key to find the encrypted entries in a second table and recover the number when it sends a text.</p>],
      ["Would encrypting one column be enough?", <p>Often, yes. <a href="https://developers.google.com/tink/aead">Authenticated encryption</a> can bind a number to its order. If the encrypted number can stay on that row, storing and checking one value is simpler and costs less.</p>],
      ["Why can’t I just hash the phone number?", <p>A hash lets you check a proposed number. Your SMS provider needs the original destination, which a hash can’t restore. For password checks, use a <a href="https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html">password hash</a> such as Argon2id.</p>],
      ["I already have a secrets manager. Do I need both?", <p>A <a href="https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html">secrets manager</a> can hold the worker’s master key and control access to it. Señuelo stores a recoverable field for each order. If you only need to share one API key across workers, your manager may cover it.</p>],
      ["How is this different from a token vault?", <p>Both let you replace a value with a reference. A vault can authorize each lookup in a separate service. With Señuelo, your app checks permission and can <a href="./spec/#72-transactions">save the reference and encrypted entries together</a> in one database transaction.</p>]
    ]
  },
  {
    id:"access", title:"Access and cost",
    questions:[
      ["Can anyone with the reference read the number?", <p>No. The <a href="./spec/#11-terminology">reference</a> grants no permission. The worker checks access to the order and needs its key, trusted field details and the encrypted entries to recover the number.</p>],
      ["What if someone copies both tables and the code?", <p>Señuelo aims to keep the number and its position private in <a href="./spec/#81-observer">one database copy without the key</a>. IDs, sizes and counts remain visible. The <a href="./spec/#84-limits">alpha specification</a> awaits independent review.</p>],
      ["Can someone tell which rows belong together?", <p>A packed record groups the entries. <a href="#value-rows">Separate rows</a> have no group ID, but a <a href="./spec/#82-leakage">query log</a> can show which rows the worker reads together. The worker checks every entry and picks the original locally.</p>],
      ["Can I reuse a reference on another order?", <p>No. Changing the order ID changes the lookup token. Build the <a href="./spec/#23-field-context">field context</a> from trusted tenant, order and field details. Try <a href="#use-cases">switching order IDs</a>.</p>],
      ["Can I search by phone number?", <p>No. Each write creates a fresh reference, even for the same number. Find the order by ID first, then read its reference and encrypted entries in <a href="./spec/#72-transactions">one consistent snapshot</a>.</p>],
      ["How do I change the number or the decoy count?", <p>Verify the current field, then encrypt it again with the new number or count. Replace the reference and all the encrypted entries in <a href="./spec/#72-transactions">one transaction</a>. Restoring an older backup can bring the previous number back.</p>],
      ["What if someone steals the key or controls the worker?", <p>Assume they can read whatever that key or worker can open. <a href="./spec/#74-rotation">Changing the key</a> cannot revoke access to copies taken with the old key. Try <a href="#store-keys">separate keys for each branch</a> to see how to limit access.</p>],
      ["What happens if a report includes the reference?", <p>A reader can link repeated appearances of the same reference across reports. Leave it out when the report only needs an internal ID. See the <a href="./spec/#82-leakage">metadata visible in a database copy</a>.</p>],
      ["Can a backup restore an outdated value?", <p>Yes. An old reference and the complete set of rows from the same write can still pass verification. If you need to detect rollback, check a trusted revision that the database restore cannot replace. See the <a href="./spec/#84-limits">limits of the protocol</a>.</p>],
      ["What if I lose the key?", <p>A newly generated key cannot recover earlier fields. Keep a protected backup outside the database. With a <a href="#recovery">backup prepared in advance</a>, two of three custodians can restore the original key.</p>],
      ["How much storage does one field need?", <p>With three decoys, the <a href="./spec/#101-public-header-and-size">packed layout</a> takes 1,253 bytes and <a href="./spec/#108-separate-value-rows">separate rows</a> take 1,344 bytes before database overhead. Each extra decoy adds 296 or 328 bytes respectively. <a href="#decoy-costs">Compare storage and time.</a></p>]
    ]
  }
]

export function QuestionTabs() {
  return <Tabs defaultValue={topics[0].id}>
    <TabsList aria-label="Questions about Señuelo">
      {topics.map(({id,title})=><TabsTrigger key={id} value={id}>{title}</TabsTrigger>)}
    </TabsList>
    {topics.map(({id,questions})=><TabsContent forceMount key={id} value={id}>
      <Accordion type="multiple" defaultValue={[questions[0][0]]}>
        {questions.map(([question,answer])=><AccordionItem key={question} value={question}>
          <AccordionTrigger heading={GuideSubheading}>{question}</AccordionTrigger>
          <AccordionContent forceMount>{answer}</AccordionContent>
        </AccordionItem>)}
      </Accordion>
    </TabsContent>)}
  </Tabs>
}
