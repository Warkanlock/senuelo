import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"

export function Questions() {
  return <Accordion type="multiple" defaultValue={["decoys"]}>
    <AccordionItem value="decoys">
      <AccordionTrigger>What makes a value a decoy?</AccordionTrigger>
      <AccordionContent>
        <p>Your app supplies the one value it needs back and three invented values. All four must pass the same field checks. For an email field, the decoys can use different names and domains.</p>
        <p>Each slot has an encrypted role. After checking all four slots, <code>open()</code> returns only the value marked as real.</p>
        <p>The key protects the data. The <a href="./spec/#84-limits">specification</a> makes no claim that adding decoys improves confidentiality over encrypting one padded value.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="keys">
      <AccordionTrigger>Is the reference enough to read a secret?</AccordionTrigger>
      <AccordionContent>
        <p>No. Your app needs its key and the same field context it used for the write. The context identifies the tenant, row and field. Build it from trusted information after authorizing the request.</p>
        <p>Use <a href="./guides.html#javascript">lookup()</a> to derive the token that finds the encrypted record. Then call <code>open()</code> with the full record.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="layout">
      <AccordionTrigger>How much space does one field use?</AccordionTrigger>
      <AccordionContent>
        <p>The secret and each decoy can hold up to 253 bytes. The <a href="./spec/#31-record-layout">record</a> takes 1,188 bytes. The reference and lookup token add 32 bytes each, for a total of 1,252 bytes before indexes and database overhead.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="search">
      <AccordionTrigger>Can I search by the original value?</AccordionTrigger>
      <AccordionContent>
        <p>No. Each write creates a fresh reference, even for the same value. Find the row by ID, then read the reference and record in <a href="./spec/#72-transactions">one consistent snapshot</a>.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="scope">
      <AccordionTrigger>What can someone see in a database export?</AccordionTrigger>
      <AccordionContent>
        <p>A <a href="./spec/#82-leakage">snapshot</a> shows row counts, record sizes and public metadata. Someone watching live queries can also see repeated lookups. Restoring an older snapshot can bring back a valid earlier value.</p>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
}
