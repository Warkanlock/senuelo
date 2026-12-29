import { useState } from "react"
import { LockKeyhole, Download, SquareTerminal, BookOpen } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Button } from "./ui/button"
import type { Selection } from "./fixture"
import { Walkthrough } from "./walkthrough"
import { RecordViewer } from "./record"
import { Examples } from "./examples"
import { Benchmark } from "./benchmark"
import { Snippet, RustProgram, programs } from "./snippet"

declare const TAG: string
const repo = "https://github.com/Warkanlock/senuelo"

function Quickstart() {
  return <section id="start" className="spread">
    <div id="verify">
      <h2>Try Señuelo</h2>
      <p>Verify the sample email with <a href="https://rustup.rs/">Rust 1.93.1 or later</a>. You can run this example without a database or GitHub account.</p>
      <Button asChild className="download"><a href="./verify-email.zip" download><Download size={17}/> Download Rust verifier (.zip)</a></Button>
      <p>Extract the archive, then run these commands from the folder containing <code>verify-email</code>.</p>
      <Snippet label="Terminal" code={"cd verify-email\ncargo run --locked --quiet"}/>
      <samp>Verified the v1 email token and all four slots.</samp>
      <p className="hint">The verifier reproduces the ciphertext and tag for each slot. Its key and nonces are public test data. Never reuse them.</p>
    </div>
    <div id="examples">
      <Tabs defaultValue="cli">
        <TabsList aria-label="Choose an interface">
          <TabsTrigger value="cli">CLI</TabsTrigger>
          <TabsTrigger value="field">Rust</TabsTrigger>
          <TabsTrigger value="sqlite">SQLite</TabsTrigger>
          <TabsTrigger value="buffer">In place</TabsTrigger>
          <TabsTrigger value="python">Python</TabsTrigger>
        </TabsList>
        <p className="hint">These examples use <a href={repo}>the private repository</a> on <code>main</code>.</p>
        <TabsContent value="cli">
          <p>Use the <a href={repo+"/tree/main/cmd/senuelo"}>Unix command</a> to encrypt seat B3 with three alternative seats and read it back.</p>
          <Snippet label="Install and run on Unix" code={"cargo install --locked --path cmd/senuelo\nsh cmd/senuelo/examples/seat.sh"}/>
          <samp>B3</samp>
          <details><summary>View seat.sh</summary><Snippet label="seat.sh" code={programs.cli}/></details>
          <p className="hint">Use synthetic data. The command writes the reference and record to the same directory. The script removes it on exit.</p>
        </TabsContent>
        <TabsContent value="field">
          <p>Seal a billing email and three decoys in memory. Open the record with the same key, reference and context.</p>
          <RustProgram name="field"/>
          <details><summary>Install the Rust library</summary>
            <Snippet label={"Tagged release "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo`}/>
          </details>
        </TabsContent>
        <TabsContent value="sqlite">
          <p>Store customer 42’s email in SQLite. The reader fetches the reference and record in one snapshot. Building SQLite requires a C compiler.</p>
          <RustProgram name="quickstart"/>
          <details><summary>Install a database adapter</summary>
            <Snippet label={"Tagged release "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-sqlite`}/>
            <p>For <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>PostgreSQL</a>, replace <code>senuelo-sqlite</code> with <code>senuelo-postgres</code>.</p>
          </details>
        </TabsContent>
        <TabsContent value="buffer">
          <p><code>MasterKey::seal_in_place</code> replaces the plaintext in a 1,188-byte buffer with the encrypted record. A rejected write clears the buffer. Reload the input before retrying.</p>
          <RustProgram name="in_place"/>
        </TabsContent>
        <TabsContent value="python">
          <p>Call the Rust library from Python 3.11 or later through the <a href={repo+"/tree/main/bindings/python"}>ctypes binding</a>. On macOS replace <code>.so</code> with <code>.dylib</code>.</p>
          <Snippet label="Linux" code={'cargo build --locked -p senuelo-ffi\npython3 -B bindings/python/example.py "${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.so"'}/>
          <samp>Verified a 1,188-byte record.</samp>
          <details><summary>View example.py</summary><Snippet label="example.py" code={programs.python}/></details>
        </TabsContent>
      </Tabs>
      <details><summary>Get the source</summary>
        <Snippet label="Clone the private repository" code={`git clone --branch main ${repo}.git\ncd senuelo`}/>
      </details>
    </div>
  </section>
}

function Specification(selection: Selection) {
  return <section className="spread" id="limits">
    <div>
      <h2>Specification</h2>
      <p>The alpha specification defines wire format v1. Use synthetic data for interoperability testing pending independent review.</p>
      <RecordViewer {...selection}/>
    </div>
    <Accordion type="multiple" defaultValue={["layout"]}>
      <AccordionItem value="layout">
        <AccordionTrigger>Record size and field limits</AccordionTrigger>
        <AccordionContent>
          <p>Four header bytes (<code>53 4e 4c 01</code>) precede four 296-byte slots. Each slot contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag.</p>
          <p>Each slot reserves three plaintext bytes for the role and length. The field and each decoy can use up to 253 bytes. The 32-byte reference and 32-byte token bring the total to 1,252 bytes before indexes and database overhead.</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="keys">
        <AccordionTrigger>Lookup by reference</AccordionTrigger>
        <AccordionContent>
          <p>Keep the random 32-byte master key outside the database. Señuelo uses HKDF-SHA-256 with the master key and reference to derive separate lookup and encryption keys.</p>
          <p>Supply the same tenant, row and field context you used on write. Señuelo binds that context to the reference with HMAC-SHA-256. The adapter fetches one record by the resulting token. The core authenticates all four slots with XChaCha20-Poly1305 before returning the field.</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="scope">
        <AccordionTrigger>What a database dump reveals</AccordionTrigger>
        <AccordionContent>
          <p>Even without the key, someone with a dump can see row counts, record sizes and public metadata. Live queries also reveal repeated lookups. If you restore an old snapshot, an earlier value can still pass verification.</p>
          <p>Each write creates a fresh reference, so this index can’t find a customer by email. The specification makes no claim that three decoys offer more confidentiality than one padded, authenticated ciphertext.</p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </section>
}

export function App() {
  const [selected, select] = useState(0)
  return <>
    <a href="#main" className="skip">Skip to content</a>
    <header>
      <a href="#top" className="brand"><img alt="" width="36" height="36" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Sections">
        <a href="#start">Quickstart</a><a href="#uses">Use cases</a>
        <a href="#limits">Specification</a><a href="#benchmarks">Performance</a>
      </nav>
      <a className="repo" href={repo}><LockKeyhole size={15}/> GitHub <span>(private)</span></a>
    </header>
    <main id="main">
      <section id="storage" className="hero">
        <div className="intro">
          <h1>Encrypt a field. <br/>Store a reference.</h1>
          <p>Señuelo encrypts a field and three decoys in one record. Keep a random 32-byte reference in your SQLite or PostgreSQL row. Use the key and field context to read it back.</p>
          <div className="actions">
            <Button asChild><a href="#start" className="primary"><SquareTerminal size={17}/>Run the example</a></Button>
            <Button asChild variant="ghost"><a href="#limits"><BookOpen size={17}/>Alpha specification</a></Button>
          </div>
        </div>
        <Walkthrough selected={selected} select={select}/>
      </section>
      <Quickstart/>
      <Examples/>
      <Specification selected={selected} select={select}/>
      <Benchmark/>
    </main>
    <footer id="access"><span>Private repository</span>
      <nav aria-label="Private GitHub resources">
        <a href={repo+"/wiki"}>Wiki</a><a href={repo+"/tree/main/protocol"}>Protocol and vectors</a>
        <a href={repo+"/blob/main/docs/threat-model.md"}>Threat model</a>
        <a href={repo+"/blob/main/crates/senuelo-ffi/README.md"}>C interface</a>
        <a href={repo+"/releases/tag/"+TAG}>Release {TAG}</a>
      </nav>
      <a href="./licenses.txt">Site licenses</a>
    </footer>
  </>
}
