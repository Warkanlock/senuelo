import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"

export function Questions() {
  return <Accordion type="multiple" defaultValue={["layout"]}>
    <AccordionItem value="layout">
      <AccordionTrigger>How much space does one field use?</AccordionTrigger>
      <AccordionContent>
        <p>The field and each decoy can hold up to 253 bytes. The <a href="./spec/#31-record-layout">record</a> always takes 1,188 bytes. Four bytes form the header, followed by four slots of 296 bytes each.</p>
        <p>The reference and lookup token add 32 bytes each. That brings the total to 1,252 bytes before indexes and database overhead.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="keys">
      <AccordionTrigger>How does a read find the right record?</AccordionTrigger>
      <AccordionContent>
        <p>Señuelo derives separate lookup and encryption keys from the master key and reference. It uses HMAC-SHA-256 to bind the reference to the original field context and produce a <a href="./spec/#43-lookup">lookup token</a>.</p>
        <p>The adapter fetches one record by token. Señuelo authenticates all four slots with XChaCha20-Poly1305 and checks every frame before returning the field.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="search">
      <AccordionTrigger>Can I search by email address?</AccordionTrigger>
      <AccordionContent>
        <p>No. Each write generates a fresh random reference, even for the same address. Find the customer by ID, then read the reference and record in <a href="./spec/#72-transactions">one consistent snapshot</a>.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="scope">
      <AccordionTrigger>What can a database observer see?</AccordionTrigger>
      <AccordionContent>
        <p>A <a href="./spec/#82-leakage">snapshot</a> exposes row counts, record sizes and public metadata. Someone watching live queries can also see repeated lookups. Restoring an older snapshot can bring back a valid earlier value.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="decoys">
      <AccordionTrigger>What do the three decoys add?</AccordionTrigger>
      <AccordionContent>
        <p>Your application supplies three alternatives. Each occupies a slot with the same encrypted format as the field. The <a href="./spec/#84-limits">specification</a> makes no claim of stronger confidentiality than a single padded, authenticated ciphertext.</p>
      </AccordionContent>
    </AccordionItem>
    <AccordionItem value="readiness">
      <AccordionTrigger>Can I use this with production data?</AccordionTrigger>
      <AccordionContent>
        <p>Use synthetic data while the specification is in alpha and awaits independent review. Start with the <a href="./spec/#92-worked-example">worked example</a> and test your implementation against the <a href="./spec/#fixtures">public vectors</a>. Never reuse the test keys or nonces.</p>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
}
