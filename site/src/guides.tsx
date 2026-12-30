import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { Benchmark } from "./benchmark"
import { Examples } from "./examples"
import { QuestionTabs } from "./questions"
import { Snippet, RustProgram, programs } from "./snippet"
import { installCLI, runC } from "./commands"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TAG: string, LOOKUP: string, CONFIGURABLE: string, ROW_EXAMPLE: string
const repo = "https://github.com/Warkanlock/senuelo"

function JavaScript() {
  return <section id="javascript" className="spread">
    <div>
      <h2>Find the pickup number by order ID</h2>
      <p>The <a href="./explorer.html#start">short example</a> starts with a record in memory. Here the notification worker starts with an order ID. Two JavaScript maps stand in for the database tables.</p>
      <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./lookup.mjs" download>lookup.mjs</a> in one folder. Run <code>node lookup.mjs</code> with Node.js 22 or later. It prints <code>{programs.pickupExamples.output}</code> and sends no texts.</p>
      <ol className="steps" role="list">
        <li><h3>Generate the decoys at checkout</h3><p>This example draws three distinct numbers from a <a href="https://www.nanpa.com/numbering/555-line-numbers">reserved fictional range</a>. Anyone can read the generator. Keep live inputs out of code and logs.</p></li>
        <li><h3>Save the reference on the order</h3><p>Call <code>seal()</code> with the number and the three decoys required by <a href="./spec/#95-versioning">wire format v1</a>. Save the random reference with order 84 in <code>orders</code>. Index the encrypted record by its lookup token in <code>records</code>.</p></li>
        <li><h3>Find the record</h3><p>Authorize the job and read the reference from the order. Call <code>lookup()</code> with the key, field context and reference to recreate the token. Converting the token to hex lets the map compare its bytes by value.</p></li>
        <li><h3>Recover the number</h3><p>Pass the full record to <code>open()</code>. It checks all four slots and returns only the pickup number. Pass it directly to the messaging service. Keep the number out of logs.</p></li>
      </ol>
    </div>
    <div>
      <Snippet language="javascript" label="lookup.mjs" code={LOOKUP}/>
      <p className="hint">Señuelo accepts UTF-8 strings up to 253 bytes per value. The key, reference, token and record are <code>Uint8Array</code> values. JavaScript runtimes cannot guarantee constant-time execution or complete memory erasure.</p>
      <p className="hint">The demo key lasts for one run. Keep persistent keys outside the database. Never embed them in browser code.</p>
    </div>
  </section>
}

function Storage() {
  return <section id="storage" className="spread">
    <div>
      <h2>Store a field by reference</h2>
      <p>Suppose support exports the orders table. Each order contains a random reference in place of the phone number. A second table holds the encrypted record. The reference alone cannot open it.</p>
      <dl className="locations">
        <div><dt>Order row</dt><dd>32-byte reference</dd></div>
        <div><dt>Separate table</dt><dd>32-byte lookup token<br/>1,188-byte v1 record</dd></div>
        <div><dt>Outside the database</dt><dd>Master key</dd></div>
      </dl>
      <h3 id="why-decoys">Why decoys?</h3>
      <p>In v1, three invented numbers give the pickup number four possible positions. Each position, or slot, holds an encrypted number and its encrypted label. A copy of both tables shows four equal-sized slots with no visible mark on the real one.</p>
      <p>Encryption protects the number even if someone guesses its position. If you only need to keep that number private in a database copy, <a href="#alternatives">encrypting one column</a> is simpler.</p>
    </div>
    <ol className="steps" role="list">
      <li>
        <h3>Identify the field</h3>
        <p>Authorize the request. Build a stable name from trusted tenant, order and field details, such as <code>tenant/7/order/84/pickup-phone</code>. This is the field context. Use it again on every read.</p>
      </li>
      <li>
        <h3>Write both rows together</h3>
        <p>For v1, supply the number and exactly three decoys. Señuelo picks a random slot for the number. In one transaction, save the reference on the order and index the record by its lookup token. Require unique references and tokens. Roll back on any error.</p>
      </li>
      <li>
        <h3>Look up the whole record</h3>
        <p>After authorization, read the reference by order ID. The worker uses its key, the context and the reference to calculate the token. Fetch the record in the same database snapshot. The worker checks every slot locally. If any check fails, it gets no number.</p>
        <p>See the table definitions for <a href="./spec/#implementation-guide-sqlite">SQLite</a> and <a href="./spec/#implementation-guide-postgresql">PostgreSQL</a>.</p>
      </li>
    </ol>
  </section>
}

function Quickstart() {
  return <section id="start" className="spread">
    <div>
      <h2>Install Señuelo</h2>
      <p>For terminal use, install the standalone CLI on macOS (Intel or Apple silicon) or Linux (x86_64 or arm64). You can skip Rust and the source checkout.</p>
      <p>Clone the <a href={repo}>source repository</a> for the native libraries or <a href="./explorer.html#start">try the JavaScript example</a> with Node.js.</p>
      <details>
        <summary>Set up the library examples</summary>
        <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>, then run the Python, Rust, C and database examples from the repository root.</p>
        <Snippet language="bash" label="Clone the source" code={`git clone --branch main ${repo}.git\ncd senuelo`}/>
      </details>
      <p className="hint">The <a href="./spec/">alpha specification</a> defines both formats. The prebuilt CLI writes v1. Build from <code>main</code> for <code>seal-v2</code>.</p>
    </div>
    <div id="examples">
      <Tabs defaultValue="cli">
        <TabsList aria-label="Choose an interface">
          <TabsTrigger value="cli">CLI</TabsTrigger>
          <TabsTrigger value="python">Python</TabsTrigger>
          <TabsTrigger value="field">Rust</TabsTrigger>
          <TabsTrigger value="c">C</TabsTrigger>
          <TabsTrigger value="sqlite">SQLite</TabsTrigger>
          <TabsTrigger value="postgres">PostgreSQL</TabsTrigger>
          <TabsTrigger value="buffer">In place</TabsTrigger>
        </TabsList>
        <TabsContent value="cli">
          <h3>Run the CLI demo</h3>
          <p>Sign in to GitHub CLI with <code>gh auth login</code>. Run this in an empty directory to install the command in <code>~/.local/bin</code> without <code>sudo</code>.</p>
          <Snippet language="bash" label="Install and run the demo" code={installCLI}/>
          <samp>demo_8142</samp>
          <p>The built-in demo encrypts a sample token and reads it back in memory. It creates no files.</p>
          <Snippet language="bash" label="Use senuelo in this shell" code={'export PATH="$HOME/.local/bin:$PATH"\nsenuelo --help'}/>
          <details>
            <summary>Pipe a seat assignment through the CLI</summary>
            <p>After setting <code>PATH</code>, save this as <code>seat.sh</code> and run <code>sh seat.sh</code>. It prints <code>B3</code>.</p>
            <Snippet language="bash" label="seat.sh" code={programs.cli}/>
            <p className="hint">The script puts the reference and record in one directory, which reveals their association. It deletes the directory on exit.</p>
          </details>
        </TabsContent>
        <TabsContent value="python">
          <h3>Look up an email in Python</h3>
          <p>Build the shared library and pass its path to the <a href={repo+"/tree/main/bindings/python"}>Python binding</a>. Use Python 3.11 or later. On macOS, replace <code>.so</code> with <code>.dylib</code>.</p>
          <Snippet language="bash" label="Linux" code={'cargo build --locked -p senuelo-ffi\npython3 -B bindings/python/example.py "${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.so"'}/>
          <samp>Verified a 1,188-byte record.</samp>
          <details><summary>View example.py</summary><Snippet language="python" label="example.py" code={programs.python}/></details>
          <p className="hint">The example stores one record in a dictionary. In your project, add <code>bindings/python</code> to the Python import path and import <code>Senuelo</code> from <code>senuelo</code>.</p>
        </TabsContent>
        <TabsContent value="c">
          <h3>Call the C API</h3>
          <p>Use a C11 compiler on macOS or Linux. The <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>header</a> defines the buffer sizes and return codes. The example generates a temporary key and prints the pickup number for order 84.</p>
          <Snippet language="bash" label="Build and run from the repository root" code={runC}/>
          <samp>{programs.pickupExamples.output}</samp>
          <details><summary>View pickup.c</summary><Snippet language="c" label="pickup.c" code={programs.pickupExamples.c}/></details>
        </TabsContent>
        <TabsContent value="field">
          <h3>Open a field in memory</h3>
          <p>Encrypt a billing email and three decoys. Open the resulting record with the original key, context and reference.</p>
          <RustProgram name="field"/>
          <details><summary>Add the library to a Rust project</summary>
            <Snippet language="bash" label={"In your project · "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo`}/>
          </details>
        </TabsContent>
        <TabsContent value="sqlite">
          <h3>Store an address in SQLite</h3>
          <p>Install a C compiler to build SQLite. This example creates an in-memory database, commits both rows and reads them back in one snapshot.</p>
          <RustProgram name="quickstart"/>
          <details><summary>Add SQLite to a Rust project</summary>
            <Snippet language="bash" label={"In your project · "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-sqlite`}/>
          </details>
        </TabsContent>
        <TabsContent value="postgres">
          <h3>Read an email after commit</h3>
          <p>Follow the <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>local database setup</a> to set <code>SENUELO_POSTGRES_URL</code>. Use a disposable database on a loopback IP with test credentials.</p>
          <Snippet language="bash" label="Run from the repository root" code="cargo run --locked -p senuelo-postgres --example billing"/>
          <samp>Verified the billing email after commit.</samp>
          <details><summary>Add PostgreSQL to a Rust project</summary>
            <Snippet language="bash" label={"In your project · "+TAG} code={`cargo add --git ${repo}.git --tag ${TAG} senuelo senuelo-postgres`}/>
          </details>
          <p className="hint">The <a href={repo+"/blob/main/crates/senuelo-postgres/examples/billing.rs"}>billing example</a> uses temporary tables and a read-only <code>REPEATABLE READ</code> transaction.</p>
        </TabsContent>
        <TabsContent value="buffer">
          <h3>Reuse a record buffer</h3>
          <p>On <code>main</code>, <code>MasterKey::seal_in_place</code> replaces the input with a 1,188-byte encrypted record. A rejected write clears the buffer. Reload the input before retrying.</p>
          <RustProgram name="in_place"/>
        </TabsContent>
      </Tabs>
    </div>
  </section>
}

function Alternatives() {
  return <section className="spread questions">
    <div id="alternatives">
      <h2>Compare alternatives</h2>
      <p>Start with who needs the original value and where it can live.</p>
      <table>
        <thead><tr><th scope="col">Approach</th><th scope="col">When to use it</th></tr></thead>
        <tbody>
          <tr><th scope="row">Hashing</th><td>You only need to check a proposed value. A hash cannot recover the original.</td></tr>
          <tr><th scope="row">Column encryption</th><td>The encrypted value can stay on the application row. One authenticated ciphertext is simpler.</td></tr>
          <tr><th scope="row">Secrets manager</th><td>Services need a shared credential or a place to keep the master key.</td></tr>
          <tr><th scope="row">Token vault</th><td>A separate service should hold the value and authorize each request to recover it.</td></tr>
          <tr><th scope="row">Señuelo</th><td>You want to share the application table without including the encrypted record. Your worker can fetch all candidates from the same database by reference and select the original locally.</td></tr>
        </tbody>
      </table>
    </div>
    <div id="faq">
      <h2>Frequently asked questions</h2>
      <QuestionTabs/>
    </div>
  </section>
}

export function Guides() {
  return <div className="guides">
    <a href="#main" className="skip">Skip to guides</a>
    <header>
      <a className="brand" href="./"><img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Guide sections">
        <a href="#storage">Storage</a>
        <a href="#start">Install</a>
        <a href="#javascript">JavaScript</a>
        <a href="#uses">Use cases</a>
        <a href="./spec/">Specification</a>
      </nav>
    </header>
    <main id="main" tabIndex={-1}>
      <section className="spread guide-title">
        <div>
          <h1>Integration guides</h1>
          <p>Support can retry a pickup text with just an order ID. The notification worker needs the phone number. See how to keep it out of the orders table and the queue.</p>
          <a className="text-link" href="./explorer.html#start">Browse examples by language <ArrowRightIcon size={18} aria-hidden="true"/></a>
        </div>
        <nav aria-label="Guide topics" className="guide-topics">
          <a href="#why-decoys">Why decoys?</a>
          <a href="#alternatives">Alternatives</a>
          <a href="#configurable">Decoy count</a>
          <a href="#separate-rows">Separate rows</a>
          <a href="#independent-stores">Independent databases</a>
          <a href="./#when">Search use cases</a>
          <a href="#recovery">Key recovery</a>
          <a href="#cost">Cost per field</a>
          <a href="#benchmarks">Benchmarks</a>
          <a href="./explorer.html#flow">Record explorer</a>
          <a href="#faq">FAQ</a>
        </nav>
      </section>
      <Storage/>
      <Quickstart/>
      <JavaScript/>
      <section className="spread" id="configurable">
        <div>
          <h2>Choose a decoy count</h2>
          <p>V1 always uses three decoys. To choose the count, pass 1 to 255 invented values to <code>sealV2</code>. Here two decoys give the pickup number three possible positions. The reference stays 32 bytes. The packed record takes 893 bytes.</p>
          <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./configurable.mjs" download>configurable.mjs</a> together. Run <code>node configurable.mjs</code> with Node.js 22 or later. Add another fictional number to the list to encrypt a fourth slot.</p>
          <p>The count is public. Use one count for orders that should look alike. Choose it by storage and read cost. A higher count has <a href="./spec/#105-scope-and-limits">no established confidentiality benefit</a>.</p>
          <h3 id="cost">Cost per field</h3>
          <p>With three decoys, the packed record, reference and lookup token take 1,252 bytes in v1 and 1,253 bytes in v2. Both totals exclude database overhead.</p>
          <p>Each extra decoy adds 296 bytes to a packed v2 record, or 328 bytes with <a href="#separate-rows">separate rows</a>. Both require one more check per read. <a href="#benchmarks">Compare sizes and timings</a> or <a href="#workloads">compare direct encryption</a>.</p>
        </div>
        <div>
          <Snippet language="javascript" label="configurable.mjs" code={CONFIGURABLE}/>
          <p className="hint"><code>openAny</code> reads either format. For packed database lookups, store the version with the reference and use <code>lookup</code> for v1 or <code>lookupV2</code> for v2. <a href="./spec/#104-read-and-migration">Read the migration rules</a>.</p>
        </div>
      </section>
      <section className="spread" id="separate-rows">
        <div>
          <h2>Keep each value in its own row</h2>
          <p>By default one row holds the entire record. Use the optional v2 layout to keep each encrypted value in its own row, with no group ID. Here a warehouse stores one assigned locker and two invented locker codes in a shared table. Each row contains a 32-byte ID and a 296-byte slot.</p>
          <p>Keep the key with the worker, outside the database. After authorization, the worker uses the key, field details, reference and decoy count to calculate all three IDs. It checks the complete set before returning the assigned locker. A missing decoy fails the read.</p>
          <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./rows.mjs" download>rows.mjs</a> together. Run <code>node rows.mjs</code> with Node.js 22 or later. The example reverses the results to show that row order can change. The worker recovers <code>C01</code>.</p>
          <p>The field policy fixes two decoys here. Retain that policy for future reads. In SQL, enforce unique IDs, commit all rows together and read in one snapshot. Assume someone can still group the rows from a query log or their physical location.</p>
          <p><a href="./explorer.html#value-rows">Try a missing row</a>, <a href="./spec/#109-sqlite-layout-measurements">compare SQLite timings</a> or read the <a href="./spec/#108-separate-value-rows">storage rules</a>.</p>
        </div>
        <Snippet language="javascript" label="rows.mjs" code={ROW_EXAMPLE}/>
      </section>
      <section className="spread" id="independent-stores">
        <div>
          <h2>Give each database its own key</h2>
          <p>Two branches both have a customer with local ID 42. Each branch sends invoices. A central report can show amounts by branch without either billing email.</p>
          <p>Give each branch worker access to its own key in an external key manager. Your application authorizes the request and selects the database, field context and key. The worker loads one complete key for normal reads. It can also use a <a href="#recovery">separate backup for that key</a>.</p>
          <p>Keep the reference and every encrypted entry for one field in the same database. SQLite and PostgreSQL each support local transactions. The adapters cannot commit one field across databases.</p>
          <p><a href="./spec/#implementation-guide-independent-data-sources">Plan access, rotation and recovery</a> or <a href="./#store-keys">try the two keys in your browser</a>.</p>
        </div>
        <div>
          <h3>Run the two-store check</h3>
          <p>This example uses two in-memory SQLite databases. Each holds a billing email and three decoys in separate v2 rows. The program checks both reads, swaps only the keys and requires both reads to fail.</p>
          <RustProgram name="independent_stores"/>
        </div>
      </section>
      <section className="spread" id="recovery">
        <div>
          <h2>Recover a key when one store is offline</h2>
          <p>Before a branch loses its key, it can split a backup among three custodians. Any two can restore the original key. The branch can then read its existing records.</p>
          <p>Each custodian keeps one encrypted share among decoys in a separate database. Decoys hide the share’s position. Only the genuine share counts toward recovery. Each custodian keeps their own key outside the database.</p>
          <p>In this example, one row disappears from the first SQLite database. That custodian can no longer release a share. The other two restore the key and verify the original billing address.</p>
          <p>One process simulates the three custodians. In a deployment, keep their permissions separate and protect the current manifest against replacement. A service that already has the key can still read fields on its own.</p>
          <p><a href="./spec/#recovery">Read the alpha recovery profile</a> or <a href={repo + "/tree/main/cmd/senuelo#recover-a-key-with-two-custodians"}>run the CLI drill</a>.</p>
        </div>
        <div>
          <h3>Try three SQLite databases</h3>
          <p>Use a source checkout with Rust and Cargo. The example creates temporary keys and keeps all data in memory.</p>
          <RustProgram name="stores"/>
        </div>
      </section>
      <Examples/>
      <Alternatives/>
      <Benchmark/>
    </main>
    <footer>
      <a href="#top">Back to top</a>
      <a href="./spec/#implementation-guide">Database integration guide</a>
      <a href="./licenses.txt">Site licenses</a>
    </footer>
  </div>
}
