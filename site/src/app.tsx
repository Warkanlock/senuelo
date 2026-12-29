import { useRef, useState } from "react"
import { Check, Copy, LockKeyhole, Download } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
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
      <button type="button" onClick={copy} aria-label={"Copy " + label}>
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
      <h2>Run an example</h2>
      <p>Start with the public verifier. It calls RustCrypto directly to check a synthetic billing record. The library examples require access to the private repository.</p>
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
          <a href="./verify-email.zip" className="download" download><Download size={17}/> Rust verification example (.zip)</a>
          <p>Extract the archive and run these commands.</p>
          <Snippet label="Verify email" code={"cd verify-email\ncargo run --locked --quiet"}/>
          <p className="hint">Expected output</p>
          <samp>Verified the v1 email token and all four slots.</samp>
          <p className="hint">The key and nonces are public test data. Never reuse them.</p>
        </TabsContent>
        <TabsContent value="sqlite">
          <p>Use Git to check out {TAG}. The example stores and recovers customer 42’s email in memory.</p>
          <Snippet label="SQLite quickstart" code={`git clone --branch ${TAG} ${repo}.git
cd senuelo
cargo run --locked -p senuelo-sqlite --example quickstart`}/>
          <details><summary>Read the SQLite source</summary><Snippet code={QUICKSTART} label="quickstart.rs"/></details>
          <details><summary>Add an adapter to your project</summary>
            <Snippet label="Install SQLite" code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-sqlite`}/>
            <p>For PostgreSQL, replace <code>senuelo-sqlite</code> with <code>senuelo-postgres</code>. See the <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>billing example</a>.</p>
          </details>
        </TabsContent>
        <TabsContent value="buffer">
          <p>On <code>main</code>, <code>seal_in_place</code> replaces the plaintext prefix of a 1,188-byte buffer with a complete record. It returns the reference and token. An error clears the entire buffer.</p>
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
      <p>Alpha draft for interoperability testing. The v1 header identifies the wire format. Use synthetic data while independent review is pending.</p>
    </div>
    <Accordion type="multiple" defaultValue={["layout"]}>
      <AccordionItem value="layout">
        <AccordionTrigger>What occupies 1,188 bytes?</AccordionTrigger>
        <AccordionContent>
          <p>Four header bytes (<code>53 4e 4c 01</code>) precede four 296-byte slots. Each slot contains a 24-byte nonce, 256 bytes of ciphertext and a 16-byte authentication tag.</p>
          <p>The role and length take three bytes inside each encrypted slot. Each value can occupy up to 253 bytes. The separate reference and token bring the total to 1,252 bytes before database overhead.</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="keys">
        <AccordionTrigger>How does a lookup work?</AccordionTrigger>
        <AccordionContent>
          <p>Keep a random 32-byte master key outside the database. HKDF-SHA-256 derives separate keys for lookup and encryption. HMAC-SHA-256 binds the reference to the tenant, row and field context.</p>
          <p>Once the application has the reference, the adapter fetches one record by token. XChaCha20-Poly1305 authenticates all four slots before the application receives the field.</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="scope">
        <AccordionTrigger>What can a database observer see?</AccordionTrigger>
        <AccordionContent>
          <p>The snapshot model assumes an observer without the key. Row counts, record sizes and public metadata remain visible. Live queries reveal repeated lookups. An old snapshot can replay an earlier value.</p>
          <p>Fresh references prevent direct search by the original value. The application supplies three plausible decoys. Their added confidentiality over padded authenticated encryption remains unproven.</p>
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
      <a className="repo" href={repo}><LockKeyhole size={15}/> Private GitHub</a>
    </header>
    <main id="main">
      <section id="storage" className="hero">
        <div>
          <h1>Field encryption<br/>for SQL</h1>
          <p>Señuelo is a Rust library for SQLite and PostgreSQL. Replace a customer’s email with a random 32-byte reference. Encrypt the email and three decoys in a separate record.</p>
          <div className="actions"><a href="#start" className="primary">Run the example</a><a href="#uses">Trace a lookup</a></div>
          <a href="#limits" className="maturity">Alpha specification <span>Wire format v1</span></a>
        </div>
        <RecordViewer/>
      </section>
      <Examples/>
      <Quickstart/>
      <Specification/>
      <Benchmark/>
    </main>
    <footer id="access"><span>Private repository</span>
      <nav aria-label="GitHub resources">
        <a href={repo+"/wiki"}>Wiki</a><a href={repo+"/blob/main/SPEC.md"}>Full specification</a>
        <a href={repo+"/blob/main/docs/threat-model.md"}>Threat model</a>
        <a href={repo+"/blob/main/crates/senuelo-ffi/README.md"}>C interface</a>
        <a href={repo+"/releases/tag/"+TAG}>Release {TAG}</a>
      </nav>
    </footer>
  </>
}
