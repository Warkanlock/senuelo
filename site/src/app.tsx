import { useRef, useState } from "react"
import { Check, Copy, LockKeyhole, Download, SquareTerminal } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Walkthrough } from "./walkthrough"
import { RecordViewer } from "./record"
import { Examples } from "./examples"
import { Benchmark } from "./benchmark"

declare const QUICKSTART: string
declare const IN_PLACE: string
declare const TAG: string
const repo = "https://github.com/Warkanlock/senuelo"

function Snippet({label, code}: {label: string, code: string}) {
  const ref = useRef<HTMLElement>(null)
  const [status, setStatus] = useState("")
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setStatus("Copied")
    } catch {
      if (ref.current) window.getSelection()?.selectAllChildren(ref.current)
      setStatus("Use the copy shortcut")
    }
  }
  return <div className="snippet">
    <div><span>{label}</span>
      <button type="button" onClick={copy} aria-label={"Copy code (" + label + ")"}>
        <span role="status">{status || "Copy"}</span>
        {status === "Copied" ? <Check size={15}/> : <Copy size={15}/>}
      </button>
    </div>
    <pre tabIndex={0}><code ref={ref}>{code}</code></pre>
  </div>
}

function Quickstart() {
  return <section id="start" className="spread">
    <div>
      <h2>Rust quickstart</h2>
      <p>The standalone verifier uses RustCrypto to check the sample email’s lookup token and all four slots. You can run it without a database or GitHub access.</p>
      <p className="hint">Use <a href="https://rustup.rs/">Rust 1.93.1 or later</a>. The SQLite adapter also needs a C compiler.</p>
    </div>
    <div id="verify">
      <Tabs defaultValue="fixture">
        <TabsList aria-label="Choose a Rust example">
          <TabsTrigger value="fixture">Verify a record</TabsTrigger>
          <TabsTrigger value="sqlite">SQLite</TabsTrigger>
          <TabsTrigger value="buffer">In place</TabsTrigger>
        </TabsList>
        <TabsContent value="fixture">
          <a href="./verify-email.zip" className="download" download><Download size={17}/> Download the verifier (.zip)</a>
          <p>Unzip the archive and open a terminal in the folder that contains <code>verify-email</code>.</p>
          <Snippet label="Verify the sample record" code={"cd verify-email\ncargo run --locked --quiet"}/>
          <p className="hint">Expected output</p>
          <samp>Verified the v1 email token and all four slots.</samp>
          <p className="hint">The key and nonces are public test data. Never reuse them.</p>
        </TabsContent>
        <TabsContent value="sqlite">
          <p>Clone {TAG} from the private repository. The example creates a fresh key, stores customer 42’s email in an encrypted record and reads it back. SQLite keeps the database in memory.</p>
          <Snippet label="SQLite quickstart" code={`git clone --branch ${TAG} ${repo}.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example quickstart`}/>
          <details><summary>Read the SQLite source</summary><Snippet code={QUICKSTART} label="quickstart.rs"/></details>
          <details><summary>Add an adapter to your project</summary>
            <Snippet label="Add the SQLite adapter" code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-sqlite`}/>
            <p>For PostgreSQL, replace <code>senuelo-sqlite</code> with <code>senuelo-postgres</code>. The <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>PostgreSQL billing example</a> runs on <code>main</code>.</p>
          </details>
        </TabsContent>
        <TabsContent value="buffer">
          <p>On the private repository’s <code>main</code> branch, the example reuses one 1,188-byte buffer to encrypt two emails in succession.</p>
          <p><code>seal_in_place</code> reads the plaintext at the start of the buffer, overwrites the buffer with the encrypted record and returns the reference and token. An error clears the entire buffer, including the input.</p>
          <Snippet label="Run from the repository root" code={"git switch main\ncargo run --locked -p senuelo --example in_place"}/>
          <details><summary>Read the Rust source</summary><Snippet code={IN_PLACE} label="in_place.rs"/></details>
        </TabsContent>
      </Tabs>
    </div>
  </section>
}

function Specification() {
  return <section className="spread" id="limits">
    <div>
      <h2>Specification</h2>
      <p>The specification is in alpha. Use synthetic data to test compatibility with wire format v1. The protocol still needs independent review.</p>
      <RecordViewer/>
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
  return <>
    <a href="#main" className="skip">Skip to content</a>
    <header>
      <a href="#top" className="brand"><img alt="" width="36" height="36" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Sections">
        <a href="#uses">Use cases</a><a href="#start">Quickstart</a>
        <a href="#limits">Specification</a><a href="#benchmarks">Performance</a>
      </nav>
      <a className="repo" href={repo}><LockKeyhole size={15}/> GitHub <span>(private)</span></a>
    </header>
    <main id="main">
      <section id="storage" className="hero">
        <div className="intro">
          <div>
            <h1>Encrypt database fields</h1>
            <p>Señuelo is a Rust library for SQLite and PostgreSQL. In the billing example, the customer row holds a random 32-byte reference. A separate table holds the email and three decoys in one encrypted record.</p>
          </div>
          <a href="#start" className="primary"><SquareTerminal size={19}/>View Rust examples</a>
        </div>
        <Walkthrough/>
        <div className="caption">
          <p>Each stroke shows one byte from an encrypted slot in the public test record.</p>
          <a href="#limits">Alpha specification</a>
        </div>
      </section>
      <Examples/>
      <Quickstart/>
      <Specification/>
      <Benchmark/>
    </main>
    <footer id="access"><span>Private repository</span>
      <nav aria-label="Private GitHub resources">
        <a href={repo+"/wiki"}>Wiki</a><a href={repo+"/blob/main/SPEC.md"}>Full specification</a>
        <a href={repo+"/blob/main/docs/threat-model.md"}>Threat model</a>
        <a href={repo+"/blob/main/crates/senuelo-ffi/README.md"}>C interface</a>
        <a href={repo+"/releases/tag/"+TAG}>Release {TAG}</a>
      </nav>
      <a href="./licenses.txt">Site licenses</a>
    </footer>
  </>
}
