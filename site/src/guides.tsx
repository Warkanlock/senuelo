import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { Workflow, useWorkflow, Compatibility } from "./workflows"
import { GuideHeader, GuideIndex } from "./guide-index"
import { GuideSample, SampleControls, useGuideSample } from "./guide-sample"
import { contextFor, fields, rowName } from "./demo"
import { storageSizes } from "./fixture"
import { ExampleFile, ExampleNote, InstallCLI, NodeSetup, SaveFile } from "./example-file"
import { Walkthrough } from "./walkthrough"
import { useInterface } from "./use-interface"
import { GetStarted } from "./start"
import { ValueRows } from "./value-rows"
import { Trace } from "./trace"
import { DuckArt } from "./ducks"
import { GuideFlock } from "./guide-flock"
import { Benchmark } from "./benchmark"
import { CaseFinder } from "./case-finder"
import { Examples } from "./examples"
import { QuestionTabs } from "./questions"
import { Snippet, RustProgram, programs } from "./snippet"
import { StoreKeys } from "./store-keys"
import { addCrate, buildCLI, cloneSource, repo, runNode } from "./commands"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

function JavaScript() {
  const {current,count,programs:{lookup}} = useGuideSample()
  const row = rowName(current).toLowerCase()
  return <section id="javascript" className="spread">
    <div>
      <h2>Find the {current.name.toLowerCase()} by {row} ID</h2>
      <p>Here the worker fetches one packed v2 record. For the original flow, <a href="#quickstart">run the separate rows example</a>.</p>
      <ExampleNote field={current} count={count}/>
      <p>{current.use} Two JavaScript maps stand in for the database tables.</p>
      <h3>Run with Node.js 22 or later</h3>
      <NodeSetup example={lookup}>print <code>{current.value}</code> after the lookup</NodeSetup>
      <ol className="steps" role="list">
        <li><h3>Encrypt the field</h3><p>Call <code>sealV2()</code> with the value and its decoys. Keep real values out of code and logs.</p></li>
        <li><h3>Save the reference</h3><p>Store the reference in <code>{current.column}</code> for {row} {current.id}. Index the encrypted record by its lookup token.</p></li>
        <li><h3>Find the record</h3><p>Authorize the job, then read the reference for <code>{current.messageKey}</code>. Call <code>lookupV2()</code> with the key, field context and reference. Converting the token to hex lets the map compare its bytes by value.</p></li>
        <li><h3>Recover the value</h3><p>The {current.worker.toLowerCase()} passes the complete record to <code>openV2()</code>. It checks all {count+1} slots and returns only the original.</p></li>
      </ol>
    </div>
    <div>
      <Snippet language="javascript" key={lookup.source} label={lookup.label} code={lookup.source} terminal={runNode}/>
      <p className="hint">Señuelo accepts UTF-8 strings up to 253 bytes per value. The key, reference, token and record are <code>Uint8Array</code> values. JavaScript runtimes cannot guarantee constant-time execution or complete memory erasure.</p>
      <p className="hint">The demo key lasts for one run. Keep persistent keys outside the database. Never embed them in browser code.</p>
    </div>
  </section>
}

function Storage() {
  const {current,saved,ready} = useGuideSample()
  const workflow = useWorkflow(current)
  return <section id="storage">
    <h2>{current.heading}</h2>
    <div className="guide-route">
      <a href="#quickstart">1. Run the example</a>
      <a href="#sample">2. Edit the field</a>
      <a href="#start">3. Integrate it</a>
    </div>
    <div id="quickstart">
      {fields.map(item=><span key={item.row} id={"run-"+item.row} className="workflow-anchor"/>)}
      <Workflow field={current} workflow={workflow} ready={ready}>
        <a className="inspect-job" href="#use-cases">Compare a packed record</a>
      </Workflow>
    </div>
    <h3>How the lookup works</h3>
    <p>{current.use}</p>
    <GuideFlock/>
    <div className="begin-lesson">
      <a className="doc-action" href="#sample">{saved ? "Continue with your sample" : "Try it step by step"} <ArrowRightIcon aria-hidden="true" size={16}/></a>
      <p>Follow the ducks from input to recovery, then run the example in your language.</p>
    </div>
    <SampleControls/>
    <h3 id="why-decoys">Why add decoys?</h3>
    <p>A decoy is a made-up value. Señuelo puts the original in a random position and encrypts each value with its label. The ducks look alike because a database copy shows no labels. You can store each duck in its own row or pack them together in one record.</p>
    <p>The {current.worker.toLowerCase()} uses its key and the reference to find the rows. It checks all of them and returns only the original. <a href="#configurable">Choose your decoys</a> or <a href="./#demo">open the demo</a>.</p>
    <details className="practice">
      <summary>Follow the original and its decoys</summary>
      <Trace/>
    </details>
    <h3 id="security">What stays private?</h3>
    <p>The <a href="./spec/#81-observer">security goal</a> covers a single database copy without the key. Customer IDs, row counts and sizes remain visible. Watching live queries can reveal which rows belong together. A stolen key and the corresponding records expose the values.</p>
    <p>Señuelo is in alpha and awaits independent review. Decoys have <a href="./spec/#84-limits">no proven advantage for confidentiality</a> over encrypting one padded value. <a href="#alternatives">Compare alternatives</a>.</p>
    <details className="implementation">
      <summary>How the service finds the value</summary>
      <p>The original proposal called the random reference a <a href="https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation">code word</a>. It grants no permission to read the value.</p>
      <ol className="steps">
        <li><h3>Identify the field</h3><p>Build a stable field name from a trusted ID and field details. Use the same name on every read. This sample uses <code>{contextFor(current,current.id)}</code>.</p></li>
        <li><h3>Commit the write together</h3><p>Store the 32-byte reference in <code>{current.column}</code>. In the same transaction, save all <a href="#separate-rows">encrypted rows</a> or one <a href="#javascript">packed record</a>. Enforce unique references and lookup IDs. Roll back on any error.</p></li>
        <li><h3>Check every entry</h3><p>Authorize the request. Use the key, field name, reference and count to find the rows in one consistent database snapshot. With packed records, calculate one lookup token instead. <a href="./spec/#41-primitives">Authenticated encryption</a> binds the entries to this field. A <a href="#value-rows">missing row</a> or <a href="#use-cases">wrong ID</a> stops the read.</p></li>
      </ol>
      <p>See the table definitions for <a href="./spec/#implementation-guide-sqlite">SQLite</a> and <a href="./spec/#implementation-guide-postgresql">PostgreSQL</a>.</p>
    </details>
    <div className="guide-actions"><a href="#start">Install Señuelo</a><a href="#faq">Read the FAQ</a></div>
  </section>
}

function Permissions() {
  return <section id="permissions" className="spread">
    <div>
      <h2>Who can read the phone number?</h2>
      <p>Order 84 is a $120 sale. Finance can count the sale without access to the phone number. The messaging service can send the pickup text without seeing the amount.</p>
      <dl className="locations">
        <div><dt>Writer</dt><dd>Insert the order and four encrypted rows</dd></div>
        <div><dt>Reporter</dt><dd>Read order ID and amount</dd></div>
        <div><dt>Messenger</dt><dd>Read order ID, reference and encrypted rows</dd></div>
      </dl>
      <p>Only the writer and messenger receive the key. The writer sees the number at checkout. Its login cannot read either table, but someone with its key and a database copy could recover the number.</p>
    </div>
    <div>
      <h3>Try separate PostgreSQL logins</h3>
      <p><a href="#start">Install Rust and clone the repository</a>. Start Docker, then run this from the repository root.</p>
      <Snippet language="bash" label="Local PostgreSQL example" code="bash scripts/permissions.sh"/>
      <p>The <a href={repo+"/blob/main/scripts/permissions.sh"}>script</a> starts a temporary PostgreSQL database. Each <a href={repo+"/blob/main/crates/senuelo-postgres/examples/permissions.rs"}>process</a> gets its own login. Expect the reporter to read $120 and PostgreSQL to deny it the reference and encrypted rows.</p>
      <p>The messenger recovers the number for order 84. Using that reference for order 85 fails. The script sends no texts and removes the container on exit.</p>
      <p className="hint">These grants cover whole columns. Your service still has to authorize each order. <a href="./spec/#implementation-guide-separate-postgresql-permissions">Review the checks</a> or <a href={repo+"/blob/main/docs/architecture.md#follow-one-order"}>follow one order through the system</a>.</p>
    </div>
  </section>
}

function Quickstart() {
  const {current,count,continueExample,programs:{examples,buffer,separate}} = useGuideSample()
  const options = [...examples.map(item=>item.id==="javascript" ? {...item,...separate} : item),buffer]
  const selection = useInterface(examples,continueExample,true)
  const native = selection.language!=="javascript" && selection.language!=="shell"
  return <section id="start" className="spread">
    <div>
      <h2>Install Señuelo</h2>
      <Compatibility guide/>
      <SampleControls/>
      <ExampleNote field={current} count={count}/>
      <p>{selection.selected==="javascript" ? <>This is the <a href="#separate-rows">separate row</a> example from the homepage. For a single packed record, follow the <a href="#javascript">JavaScript walkthrough</a>.</> : <>This example stores one packed v2 record per field. <a href="#separate-rows">Compare separate rows</a>.</>}</p>
      <details key={String(native)} open={native}>
        <summary>Set up the source examples</summary>
        <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>. Clone the <a href={repo}>source repository</a> and run the commands for your interface from its root.</p>
        <Snippet language="bash" label="Clone the source" code={cloneSource}/>
      </details>
      <details className="practice">
        <summary>Compare seven runnable examples using packed records</summary>
        <GetStarted selection={selection}/>
      </details>
      <p className="hint">For existing fixed-count data, read the <a href="./spec/#104-read-and-migration">migration rules</a>.</p>
    </div>
    <div id="examples">
      <Tabs value={selection.selected} onValueChange={id=>selection.choose(id)}>
        <TabsList aria-label="Choose an interface">
          {options.map(({id,name})=><TabsTrigger key={id} value={id}>{id==="shell" ? "CLI" : name}</TabsTrigger>)}
        </TabsList>
        {options.map(example=>{
          const {id,label,language,command,source,output} = example
          return <TabsContent key={id+current.row+count} value={id}>
            <h3>{example.title}</h3>
            {id!=="javascript" && <p>{example.summary}</p>}
            {id==="shell" && <InstallCLI/>}
            {id==="postgresql" && <p><a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>Set up a local database</a> before running the program.</p>}
            {id==="c" && <p>The <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>C header</a> defines the buffer sizes and return codes.</p>}
            {id==="javascript" ? <>
              <NodeSetup example={example}>print <code>{output}</code> using Node.js 22 or later</NodeSetup>
              <Snippet language={language} label={label} code={source} terminal={runNode}/>
            </> : <>
              <SaveFile example={example}/>
              <Snippet language="bash" label={id==="shell" ? "Run the example" : "Run from the repository root"} code={command}/>
            </>}
            <samp>{output}</samp>
            {id!=="javascript" && <Snippet language={language} label={label} code={source}/>}
            {(id==="rust" || id==="sqlite" || id==="postgresql") &&
              <details><summary>Add to an existing Cargo project</summary>
                <Snippet language="bash" label="In your Cargo project" code={addCrate[id]}/>
              </details>}
            {id==="shell" && <>
              <p>This example supplies decoys to <code>seal-v2</code>. Use <code>spawn</code> to generate them or try the <a href="#recovery">key recovery drill</a>.</p>
              <details>
                <summary>Build the CLI from source instead</summary>
                <p>Save <code>{label}</code> in the repository root and run these commands there.</p>
                <Snippet language="bash" label="Build and run" code={buildCLI(label)}/>
              </details>
              <details>
                <summary>Read and write fixed-count records</summary>
                <p>For compatibility, <code>seal</code> takes three decoys. Save this as <code>seat.sh</code> and run <code>PATH="$HOME/.local/bin:$PATH" sh seat.sh</code>. It prints <code>B3</code>.</p>
                <Snippet language="bash" label="seat.sh" code={programs.cli}/>
                <p className="hint">The script puts the reference and record in one directory, which reveals their association. It deletes the directory on exit.</p>
              </details>
            </>}
          </TabsContent>
        })}
      </Tabs>
    </div>
  </section>
}

function Alternatives() {
  return <section id="alternatives">
      <h2>Compare alternatives</h2>
      <p>For privacy alone, you can pad one value to a fixed size and use authenticated encryption. Decoys hide which encrypted entry the service uses. Each one adds <a href="#cost">storage and an extra check per read</a> without a <a href="./spec/#84-limits">proven gain in confidentiality</a>.</p>
      <table>
        <thead><tr><th scope="col">Approach</th><th scope="col">When to use it</th></tr></thead>
        <tbody>
          <tr><th scope="row">Hashing</th><td>You only need to check a proposed value. A hash cannot recover the original.</td></tr>
          <tr><th scope="row">Column encryption</th><td>The encrypted value can stay in its original column. You only need to store and check one encrypted value.</td></tr>
          <tr><th scope="row">Secrets manager</th><td>Services need a shared credential or a place to keep the master key.</td></tr>
          <tr><th scope="row">Token vault</th><td>A separate service should hold the value and authorize each request to recover it.</td></tr>
          <tr><th scope="row">Señuelo</th><td>Your app passes a reference between services. An authorized worker with the key checks every encrypted value and returns the original.</td></tr>
        </tbody>
      </table>

  </section>
}

function FieldGuides() {
  const {current,count,programs:{rows,configurable,size}} = useGuideSample()
  const bytes = storageSizes(count+1)
  return <>
    <section className="spread" id="configurable">
      <div>
        <h2>Choose a decoy count</h2>
        <Walkthrough/>
        <h3 id="automatic-decoys">Generate decoys from one input</h3>
        <p>Try typing <code>Testing</code> in the demo. You might see <code>Tes-7B21C</code> or <code>C91D2-ing</code>. The demo keeps part of your input so you can follow each decoy through the rows. Keep real secrets out of decoys.</p>
        <p>The <a href="./phone.mjs" download>standalone phone example</a> calls <code>encryptAuto</code> with one value and a phone profile. For a packed record, use <code>sealAutoV2</code> with the same arguments. Both default to three decoys. Set <code>count</code> to change it.</p>
        <p>Choose <code>phone</code> for fictional US numbers, <code>email</code> for addresses ending in <code>@example.invalid</code> or the default <code>opaque</code> for 32 hexadecimal characters. The <a href="./spec/#25-automatic-decoys">generator</a> draws independently of the input. Repeats are possible. Supply your own list for stricter rules or realistic local distributions.</p>
        <h3>Supply your own decoys</h3>
        <p>Pass 1 to 255 decoys to <code>sealV2</code>. The current count gives the {current.name.toLowerCase()} {count+1} possible positions. The reference stays 32 bytes. The packed record takes {size.toLocaleString("en-US")} bytes.</p>
        <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <ExampleFile file={configurable}/> together. Run <code>{configurable.command}</code> with Node.js 22 or later. Expect <code>{current.value}</code>. The code uses the preset for this field and excludes your edits.</p>
        <p>The count is public. Use one count for fields that should look alike. Choose it by storage and read cost. A higher count has <a href="./spec/#105-scope-and-limits">no established confidentiality benefit</a>.</p>
        <h3 id="cost">Cost per field</h3>
        <p>For {count} {count===1?"decoy":"decoys"}, a packed record takes {bytes.packed.toLocaleString("en-US")} bytes including the reference and lookup token. Separate rows take {bytes.rows.toLocaleString("en-US")} bytes including the reference and {count+1} row IDs. Both totals exclude database overhead.</p>
        <p>Each extra decoy adds 296 bytes to a packed record, or 328 bytes with <a href="#separate-rows">separate rows</a>. Both require one more check per read. <a href="#benchmarks">Compare sizes and timings</a> or <a href="#workloads">compare direct encryption</a>.</p>
      </div>
      <div>
        <Snippet language="javascript" key={configurable.source} label={configurable.label} code={configurable.source}/>
        <p className="hint">If you also have fixed-count records, keep a format identifier with each reference. Use <code>lookupV2</code> for configurable records and <code>lookup</code> for fixed-count records. Once fetched, <code>openAny</code> can read either. <a href="./spec/#104-read-and-migration">Read the migration rules</a>.</p>
      </div>
    </section>
    <section className="spread" id="separate-rows">
      <div>
        <h2>Keep each value in its own row</h2>
        <SampleControls/>
        <p className="guide-intro">A packed record keeps all the values together. Separate rows give each value its own ID. Try both layouts, then remove a row to see why the service checks every decoy.</p>
        <ValueRows/>
        <h3 id="row-example">Save and read separate rows</h3>
        <p>The <a href="./#start">JavaScript quickstart</a> uses <code>encrypt</code> and <code>recover</code>. This version shows how the {current.worker.toLowerCase()} fetches the rows between those calls.</p>
        <p>Store the reference in <code>{current.column}</code>. Each of the {count+1} encrypted rows has a 32-byte ID and a 296-byte slot. No group ID connects them.</p>
        <p>After authorization, the service uses its key, the field details, reference and decoy count to calculate all {count+1} IDs. It checks the complete set before returning the {current.name.toLowerCase()}. A missing decoy fails the read.</p>
        <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <ExampleFile file={rows}/> together. Run <code>{rows.command}</code> with Node.js 22 or later. The example reverses the results and still returns the preset <code>{current.value}</code>.</p>
        <p>Keep the same count for future reads. In SQL, enforce unique IDs, commit all rows together and read in one snapshot. Someone can still group rows from a query log or their physical location.</p>
        <p><a href="./spec/#109-sqlite-layout-measurements">Compare SQLite timings</a> or read the <a href="./spec/#108-separate-value-rows">storage rules</a>.</p>
        <h3 id="locker-example">Open a parcel locker</h3>
        <p>This standalone example stores locker code <code>C01</code> and two decoys in separate rows. The reader uses the same count as the writer.</p>
        <p>Save <a href="./rows.mjs" download>rows.mjs</a> and <a href="./senuelo.mjs" download>senuelo.mjs</a> together. Run <code>node rows.mjs</code> with Node.js 22 or later. It prints <code>C01</code>.</p>
      </div>
      <Snippet language="javascript" key={rows.source} label={rows.label} code={rows.source}/>
    </section>
  </>
}

export function Guides() {
  return <div className="guides">
    <GuideHeader/>
    <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><DuckArt/></svg>
    <GuideSample>
    <div className="guide-book">
      <GuideIndex/>
      <main className="guide-reader" id="main" tabIndex={-1}>
      <Storage/>
      <Permissions/>
      <JavaScript/>
      <FieldGuides/>
      <StoreKeys/>
      <section className="spread" id="independent-stores">
        <div>
          <h2>Give each database its own key</h2>
          <p>Give each branch a separate key in an external key manager. Authorize the request before choosing the database and key. Include the branch, customer and field in the context. A customer ID can appear in both databases and refer to different people.</p>
          <p>Keep each reference and all its encrypted rows in one database. Write them in one transaction and read them in one snapshot. The SQLite and PostgreSQL adapters cannot commit across databases.</p>
          <p>Each worker needs its complete key for normal reads. A <a href="#recovery">split backup</a> lets custodians recover a lost key.</p>
          <p><a href="./spec/#implementation-guide-independent-data-sources">Plan access, rotation and recovery</a> or <a href="#store-keys">try the two keys in your browser</a>.</p>
        </div>
        <div>
          <h3>Run the two-store check</h3>
          <p>The Rust example stores a billing email and three decoys in separate rows in each SQLite database. It verifies both reads, swaps only the keys and requires both reads to fail.</p>
          <RustProgram name="independent_stores"/>
        </div>
      </section>
      <section className="spread" id="recovery">
        <div>
          <h2>Recover a key when one store is offline</h2>
          <p>A billing service has lost its key. Its database still holds the encrypted addresses. A backup prepared in advance lets two of three custodians restore access.</p>
          <p>The service stores <a href="https://arxiv.org/abs/2409.07490">recovery points in separate stores</a>. Each of three custodians holds one Shamir share encrypted among three decoys. Only the genuine share contributes to recovery.</p>
          <p>The drill removes a row from the first store. That custodian can no longer verify its package. Two copies of the second custodian’s release fail. With releases from custodians 2 and 3, the service restores the key and verifies the original email.</p>
          <p>In deployment, keep each custodian’s key outside its database and pin the current manifest separately. The worker uses the full key for ordinary reads.</p>

          <p><a href="./spec/#recovery">Read the alpha recovery profile</a> or <a href={repo + "/tree/main/cmd/senuelo#recover-a-key-with-two-custodians"}>run the CLI drill</a>.</p>
        </div>
        <div>
          <h3>Try three SQLite databases</h3>
          <p>Run from a source checkout with Rust and Cargo. One process simulates the three custodians with temporary keys and in-memory databases.</p>
          <RustProgram name="stores"/>
        </div>
      </section>
      <Quickstart/>
      <CaseFinder/>
      <Examples/>
      <section id="faq" className="questions">
        <h2>Frequently asked questions</h2>
        <QuestionTabs/>
      </section>
      <Alternatives/>
      <Benchmark/>
      </main>
    </div>
    </GuideSample>
    <footer>
      <a href="./">Señuelo</a>
      <a href="./spec/#implementation-guide">Database integration guide</a>
      <a href="./licenses.txt">Site licenses</a>
    </footer>
  </div>
}
