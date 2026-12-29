import { useState } from "react"
import { ArrowUpRightIcon, ArrowRightIcon, DownloadSimpleIcon } from "@phosphor-icons/react/ssr"
import { Questions } from "./questions"
import { Navigation } from "./navigation"
import { Statement } from "./reveal"
import { Weave } from "./byte-scan"
import type { Stage } from "./weave"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Button } from "./ui/button"
import { samples, type Selection } from "./fixture"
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
      <h2>Verify it in Rust</h2>
      <p>Reproduce the email sample with <a href="https://rustup.rs/">Rust 1.93.1 or later</a>. You can run this example without a database or GitHub account.</p>
      <Button asChild className="download"><a href="./verify-email.zip" download><DownloadSimpleIcon size={18}/> Download Rust verifier</a></Button>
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
          <p>Store an email address in SQLite. The reader fetches the reference and record in one snapshot. Building SQLite requires a C compiler.</p>
          <RustProgram name="quickstart"/>
          <details><summary>Install a database adapter</summary>
            <Snippet label={"Tagged release "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-sqlite`}/>
            <p>For <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>PostgreSQL</a>, replace <code>senuelo-sqlite</code> with <code>senuelo-postgres</code>.</p>
          </details>
        </TabsContent>
        <TabsContent value="buffer">
          <p><code>MasterKey::seal_in_place</code> replaces the plaintext in a buffer of 1,188 bytes with the encrypted record. A rejected write clears the buffer. Reload the input before retrying.</p>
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

type Inspection = {byte:number, revision:number, showProbe:boolean}

function Specification({stage,inspection,probe,...selection}: Selection & {
  stage:Stage, inspection:Inspection, probe:(index:number,byte?:number)=>void
}) {
  return <section id="limits">
    <div className="section-head">
      <h2>Inside the record</h2>
      <a className="text-link" href="./spec/#3-binary-objects">Read the binary format <ArrowUpRightIcon size={16}/></a>
    </div>
    <div className="spread">
      <div id="bytes">
        <p>A header of four bytes precedes four encrypted slots. Select a cell in the <a href="#storage">stack</a> to find the same ciphertext byte here. Each shade represents the first two bits of a byte.</p>
        <RecordViewer {...selection}/>
      </div>
      <Weave showProbe={inspection.showProbe} key={inspection.revision} initialByte={inspection.byte} stage={stage} {...selection} probe={probe}/>
    </div>
    <div className="spread questions">
      <div><h2>Field encryption FAQ</h2><p>Wire format v1 follows the <a href="./spec/">alpha specification</a>. Use synthetic data pending independent review.</p></div>
      <Questions/>
    </div>
  </section>
}

export function App() {
  const [field, changeField] = useState(0)
  const [selected, select] = useState(0)
  const [inspection, setInspection] = useState({byte:148,revision:0,showProbe:false})
  // A stack click restarts the scanner at that byte. Manual movement in
  // the scanner updates the stack without interrupting the current gesture.
  function inspect(index:number,byte?:number) {
    select(index)
    setInspection(previous=>({byte:byte ?? 148,revision:previous.revision+1,showProbe:byte !== undefined}))
  }
  function probe(index:number,byte?:number) {
    select(index)
    setInspection(previous=>({...previous,byte:byte ?? 148,showProbe:byte !== undefined}))
  }
  const cell = inspection.showProbe && inspection.byte >= 24 && inspection.byte < 280 ? inspection.byte-24 : null
  const [stage, setStage] = useState<Stage>("field")
  function setField(index:number) {
    changeField(index)
    setStage("field")
    inspect(0)
  }
  return <>
    <a href="#main" className="skip">Skip to content</a>
    <Navigation/>
    <main id="main">
      <section id="storage" className="hero">
        <Walkthrough sample={samples[field]} field={field} setField={setField} cell={cell} inspect={inspect} selected={selected} stage={stage} setStage={setStage}/>
      </section>
      <Examples/>
      <Statement/>
      <Quickstart/>
      <Specification sample={samples[field]} inspection={inspection} probe={probe} selected={selected} select={select} stage={stage}/>
      <Benchmark/>
      <section className="closing">
        <h2>See what the database stores.</h2>
        <Button asChild><a href="#storage" onClick={()=>{setField(0);setStage("stored")}}>Trace a write <ArrowRightIcon size={18}/></a></Button>
      </section>
    </main>
    <footer id="access">
      <a className="brand" href="#top"><img alt="" width="28" height="28" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Public resources">
        <a href="./spec/">Specification</a><a href="./spec/#implementation-guide">Integration guide</a>
        <a href="./spec/#threat-model">Threat model</a><a href="./spec/v1.json">Test vectors</a>
      </nav>
      <nav aria-label="Private repository links">
        <span>Private</span>
        <a href={repo}>GitHub</a><a href={repo+"/wiki"}>Wiki</a>
        <a href={repo+"/blob/main/crates/senuelo-ffi/README.md"}>C interface</a>
        <a href={repo+"/releases/tag/"+TAG}>Release {TAG}</a>
      </nav>
      <div className="notices">
        <a href="./licenses.txt">Site licenses</a>
        <details><summary>Privacy and terms</summary><p>This page reads a public test record in your browser. It has no analytics or input form. GitHub Pages hosts the site under <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub’s privacy policy</a>. The <a href="./spec/senuelo-v1.zip">protocol kit</a> includes its MIT license.</p></details>
      </div>
    </footer>
  </>
}
