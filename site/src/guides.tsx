import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { Benchmark } from "./benchmark"
import { CaseFinder } from "./case-finder"
import { Examples } from "./examples"
import { QuestionTabs } from "./questions"
import { Snippet, RustProgram, programs } from "./snippet"
import { StoreKeys } from "./store-keys"
import { addCrate, cloneSource, installCLI, installFixedCLI, repo, runC } from "./commands"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const LOOKUP: string, CONFIGURABLE: string, ROW_EXAMPLE: string

function JavaScript() {
  return <section id="javascript" className="spread">
    <div>
      <h2>Find the pickup number by order ID</h2>
      <p>A support agent queues an order ID. The notification worker uses its key to find the encrypted phone number and recover it. Two JavaScript maps stand in for the database tables.</p>
      <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./lookup.mjs" download>lookup.mjs</a> in one folder. Run <code>node lookup.mjs</code> with Node.js 22 or later. It prints <code>{programs.pickupExamples.output}</code> and sends no texts.</p>
      <ol className="steps" role="list">
        <li><h3>Generate the decoys at checkout</h3><p>This example draws three distinct numbers from a <a href="https://www.nanpa.com/numbering/555-line-numbers">reserved fictional range</a>. Anyone can read the generator. Keep live inputs out of code and logs.</p></li>
        <li><h3>Save the reference on the order</h3><p>Call <code>sealV2()</code> with the number and your chosen decoys. Save the random reference with order 84 in <code>orders</code>. Index the encrypted record by its lookup token in <code>records</code>.</p></li>
        <li><h3>Find the record</h3><p>Authorize the job and read the reference from the order. Call <code>lookupV2()</code> with the key, field context and reference to recreate the token. Converting the token to hex lets the map compare its bytes by value.</p></li>
        <li><h3>Recover the number</h3><p>Pass the full record to <code>openV2()</code>. It checks every slot and returns only the pickup number. Pass it directly to the messaging service. Keep the number out of logs.</p></li>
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
      <p>Support can ask for another pickup text by sending just order 84 to a queue. The order holds a random reference in place of the phone number. The original design calls this a <a href="https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation">code word</a>. It contains no part of the number and grants no permission to read it.</p>
      <p>Your app supplies one phone number. Señuelo can <a href="#automatic-decoys">generate three decoys</a> or use fictional numbers you supply. A second table holds all four encrypted entries in one packed record or in <a href="#separate-rows">separate rows</a>.</p>
      <dl className="locations">
        <div><dt>Order row</dt><dd>32-byte reference</dd></div>
        <div><dt>Packed with three decoys</dt><dd>32-byte lookup token<br/>1,189-byte record</dd></div>
        <div><dt>Outside the database</dt><dd>Master key</dd></div>
      </dl>
      <h3 id="why-decoys">Why decoys?</h3>
      <p>Suppose someone knows which four entries belong to order 84. The entries all have the same size and their labels are encrypted. A random guess has a <a href="./spec/#105-scope-and-limits">1 in 4 chance</a> of picking the original. Even a correct guess leaves the number encrypted.</p>
      <h3 id="security">How safe is Señuelo?</h3>
      <p>The <a href="./spec/#threat-model">security goal</a> covers one database copy without the key. IDs, counts and sizes remain visible. Live queries can reveal which orders the service reads. If someone steals the key or takes over the service, treat every number they can recover as exposed.</p>
      <p>Señuelo is in alpha and awaits independent review. <a href="./#demo">Try it with fictional data</a> or <a href="#alternatives">compare alternatives</a>.</p>
    </div>
    <ol className="steps" role="list">
      <li>
        <h3>Identify the field</h3>
        <p>Authorize the request. Build a stable name from trusted tenant, order and field details, such as <code>tenant/7/order/84/pickup-phone</code>. This is the field context. Use it again on every read.</p>
      </li>
      <li>
        <h3>Write both rows together</h3>
        <p>Choose <a href="#configurable">1 to 255 decoys</a>. Señuelo picks a random position for the real number. It encrypts each number with its “real” or “decoy” label in an equal-size entry called a slot.</p>
        <p>For a packed record, save the reference on the order and index the record by its lookup token in one transaction. Require unique references and tokens. Roll back on any error.</p>
      </li>
      <li>
        <h3>Look up the whole record</h3>
        <p>After authorization, read the reference by order ID. The second table has no matching reference column. The messaging service uses its key, the context and the reference to calculate the token. Fetch the record in the same database snapshot. The service checks every slot before returning the real number.</p>
        <p><strong>Why does this protect the number?</strong> Señuelo uses <a href="./spec/#41-primitives">authenticated encryption</a> to keep each number private and detect changes. It ties each slot to the order and field.</p>
        <p>Try <a href="./explorer.html#use-cases">using order 84’s reference for order 85</a>. The service finds no matching record. A <a href="./explorer.html#value-rows">missing row</a> also stops the read, even if it held a decoy.</p>
        <p>See the table definitions for <a href="./spec/#implementation-guide-sqlite">SQLite</a> and <a href="./spec/#implementation-guide-postgresql">PostgreSQL</a>.</p>
      </li>
    </ol>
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
  return <section id="start" className="spread">
    <div>
      <h2>Install Señuelo</h2>
      <p>Start with the <a href="#javascript">JavaScript module</a> or clone the <a href={repo}>source repository</a> for the CLI, native libraries and database adapters.</p>
      <details open>
        <summary>Set up the examples</summary>
        <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>. Run the commands for your interface from the repository root.</p>
        <Snippet language="bash" label="Clone the source" code={cloneSource}/>
      </details>
      <p className="hint">Compare <a href="./explorer.html#start">all seven examples</a> or read the <a href="./spec/#104-read-and-migration">migration rules</a> for existing fixed-count data.</p>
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
          <h3>Recover a pickup number from the CLI</h3>
          <p>On macOS or Linux, <a href={repo+"/tree/main/cmd/senuelo#build-from-source-instead"}>install the CLI from source</a> and run the pickup script. It passes three decoy files to <code>seal-v2</code>, reads the number back and deletes its temporary directory.</p>
          <Snippet language="bash" label="Install and run pickup.sh" code={installCLI}/>
          <samp>{programs.pickupExamples.output}</samp>
          <Snippet language="bash" label="pickup.sh" code={programs.pickupExamples.cli}/>
          <details>
            <summary>Standalone download for fixed-count records</summary>
            <p>This older CLI requires three decoys and runs without Rust. Sign in with <code>gh auth login</code>. In an empty directory, install the command in <code>~/.local/bin</code> and run the built-in demo.</p>
            <Snippet language="bash" label="Install the fixed-count CLI" code={installFixedCLI}/>
            <samp>demo_8142</samp>
            <Snippet language="bash" label="Use the standalone CLI in this shell" code={'export PATH="$HOME/.local/bin:$PATH"\nsenuelo --help'}/>
            <p>After setting <code>PATH</code>, save this as <code>seat.sh</code> and run <code>sh seat.sh</code>. It prints <code>B3</code>.</p>
            <Snippet language="bash" label="seat.sh" code={programs.cli}/>
            <p className="hint">The script puts the reference and record in one directory, which reveals their association. It deletes the directory on exit.</p>
          </details>
        </TabsContent>
        <TabsContent value="python">
          <h3>Look up an email in Python</h3>
          <p>Build the shared library and pass its path to the <a href={repo+"/tree/main/bindings/python"}>Python binding</a>. Use Python 3.11 or later. On macOS, replace <code>.so</code> with <code>.dylib</code>.</p>
          <Snippet language="bash" label="Linux" code={'cargo build --locked -p senuelo-ffi\npython3 -B bindings/python/example.py "${CARGO_TARGET_DIR:-target}/debug/libsenuelo_ffi.so"'}/>
          <samp>Verified a 1,189-byte record.</samp>
          <details><summary>View example.py</summary><Snippet language="python" label="example.py" code={programs.python}/></details>
          <p className="hint">The example stores one record in a dictionary. In your project, add <code>bindings/python</code> to the Python import path and import <code>Senuelo</code> from <code>senuelo</code>.</p>
        </TabsContent>
        <TabsContent value="c">
          <h3>Call the C API</h3>
          <p>Use a C11 compiler on macOS or Linux. The <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>header</a> defines the buffer sizes and return codes. The example generates a temporary key and prints the pickup number for order 84.</p>
          <p>Both formats use <code>senuelo_v1_generate_key</code>. The call to <code>senuelo_v2_seal</code> selects the configurable format.</p>
          <Snippet language="bash" label="Build and run from the repository root" code={runC}/>
          <samp>{programs.pickupExamples.output}</samp>
          <details><summary>View pickup.c</summary><Snippet language="c" label="pickup.c" code={programs.pickupExamples.c}/></details>
        </TabsContent>
        <TabsContent value="field">
          <h3>Open a field in memory</h3>
          <p>Encrypt a billing email with three decoys. Open the resulting record with the original key, context and reference.</p>
          <RustProgram name="field"/>
          <details><summary>Add the library to a Rust project</summary>
            <Snippet language="bash" label="In your Cargo project" code={addCrate.rust}/>
          </details>
        </TabsContent>
        <TabsContent value="sqlite">
          <h3>Store an address in SQLite</h3>
          <p>Install a C compiler to build SQLite. This example creates an in-memory database, commits both rows and reads them back in one snapshot.</p>
          <RustProgram name="quickstart"/>
          <details><summary>Add SQLite to a Rust project</summary>
            <Snippet language="bash" label="In your Cargo project" code={addCrate.sqlite}/>
          </details>
        </TabsContent>
        <TabsContent value="postgres">
          <h3>Read an email after commit</h3>
          <p>Follow the <a href={repo+"/blob/main/CONTRIBUTING.md#postgresql"}>local database setup</a> to set <code>SENUELO_POSTGRES_URL</code>. Use a disposable database on a loopback IP with test credentials.</p>
          <Snippet language="bash" label="Run from the repository root" code="cargo run --locked -p senuelo-postgres --example billing"/>
          <samp>Verified the billing email after commit.</samp>
          <details><summary>Add PostgreSQL to a Rust project</summary>
            <Snippet language="bash" label="In your Cargo project" code={addCrate.postgresql}/>
          </details>
          <p className="hint">The <a href={repo+"/blob/main/crates/senuelo-postgres/examples/billing.rs"}>billing example</a> uses temporary tables and a read-only <code>REPEATABLE READ</code> transaction.</p>
        </TabsContent>
        <TabsContent value="buffer">
          <h3>Reuse a record buffer</h3>
          <p>Size the buffer with <code>v2::record_len</code>. With three decoys, <code>MasterKey::seal_in_place_v2</code> writes a 1,189-byte record. A rejected write clears the buffer. Reload the input before retrying.</p>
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
      <p>For privacy alone, you can pad one number to a fixed size and use authenticated encryption. Decoys hide which encrypted entry the service uses. Each one adds <a href="#cost">storage and an extra check per read</a> without a <a href="./spec/#84-limits">proven gain in confidentiality</a>.</p>
      <table>
        <thead><tr><th scope="col">Approach</th><th scope="col">When to use it</th></tr></thead>
        <tbody>
          <tr><th scope="row">Hashing</th><td>You only need to check a proposed value. A hash cannot recover the original.</td></tr>
          <tr><th scope="row">Column encryption</th><td>The encrypted number can stay on the order. You only need to store and check one encrypted value.</td></tr>
          <tr><th scope="row">Secrets manager</th><td>Services need a shared credential or a place to keep the master key.</td></tr>
          <tr><th scope="row">Token vault</th><td>A separate service should hold the value and authorize each request to recover it.</td></tr>
          <tr><th scope="row">Señuelo</th><td>Support can export orders with just a reference. The messaging service can read all four encrypted entries in the same database and select the real number locally.</td></tr>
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
        <a href="#when">Use cases</a>
        <a href="./spec/">Specification</a>
      </nav>
    </header>
    <main id="main" tabIndex={-1}>
      <section className="spread guide-title">
        <div>
          <h1>Integration guides</h1>
          <p>Recover a phone number by order ID, or let Finance total invoices across two databases without reading a billing email.</p>
          <a className="text-link" href="#javascript">Try a lookup in JavaScript <ArrowRightIcon size={18} aria-hidden="true"/></a>
        </div>
        <nav aria-label="Guide topics" className="guide-topics">
          <a href="#storage">How it works</a>
          <a href="#permissions">Separate permissions</a>
          <a href="#why-decoys">Why decoys?</a>
          <a href="./spec/#prior-art-from-three-tables-to-a-computed-lookup">Original design</a>
          <a href="#security">How safe is it?</a>
          <a href="#alternatives">Alternatives</a>
          <a href="#configurable">Decoy count</a>
          <a href="#separate-rows">Separate rows</a>
          <a href="#store-keys">Try branch keys</a>
          <a href="#independent-stores">Independent databases</a>
          <a href="#uses">Workflow diagrams</a>
          <a href="#recovery">Key recovery</a>
          <a href="#cost">Cost per field</a>
          <a href="#benchmarks">Benchmarks</a>
          <a href="./explorer.html">Compare storage layouts</a>
          <a href="#faq">FAQ</a>
        </nav>
      </section>
      <Storage/>
      <Permissions/>
      <JavaScript/>
      <section className="spread" id="configurable">
        <div>
          <h2>Choose a decoy count</h2>
          <h3 id="automatic-decoys">Generate decoys from one input</h3>
          <p>The <a href="./#start">phone example</a> calls <code>encryptAuto</code> with one value and a phone profile. For a packed record, use <code>sealAutoV2</code> with the same arguments. Both default to three decoys. Set <code>count</code> to change it.</p>
          <p>Choose <code>phone</code> for fictional US numbers, <code>email</code> for addresses ending in <code>@example.invalid</code> or the default <code>opaque</code> for 32 hexadecimal characters. The <a href="./spec/#25-automatic-decoys">generator</a> draws independently of the input. Repeats are possible. Supply your own list for stricter rules or realistic local distributions.</p>
          <h3>Supply your own decoys</h3>
          <p>Pass 1 to 255 invented values to <code>sealV2</code>. Here two decoys give the pickup number three possible positions. The reference stays 32 bytes. The packed record takes 893 bytes.</p>
          <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./configurable.mjs" download>configurable.mjs</a> together. Run <code>node configurable.mjs</code> with Node.js 22 or later. Add another fictional number to the list to encrypt a fourth slot.</p>
          <p>The count is public. Use one count for orders that should look alike. Choose it by storage and read cost. A higher count has <a href="./spec/#105-scope-and-limits">no established confidentiality benefit</a>.</p>
          <h3 id="cost">Cost per field</h3>
          <p>With three decoys, a packed record takes 1,253 bytes including the reference and lookup token. Separate rows take 1,344 bytes including the reference and four row IDs. Both totals exclude database overhead.</p>
          <p>Each extra decoy adds 296 bytes to a packed record, or 328 bytes with <a href="#separate-rows">separate rows</a>. Both require one more check per read. <a href="#benchmarks">Compare sizes and timings</a> or <a href="#workloads">compare direct encryption</a>.</p>
        </div>
        <div>
          <Snippet language="javascript" label="configurable.mjs" code={CONFIGURABLE}/>
          <p className="hint">If you also have fixed-count records, keep a format identifier with each reference. Use <code>lookupV2</code> for configurable records and <code>lookup</code> for fixed-count records. Once fetched, <code>openAny</code> can read either. <a href="./spec/#104-read-and-migration">Read the migration rules</a>.</p>
        </div>
      </section>
      <section className="spread" id="separate-rows">
        <div>
          <h2>Keep each value in its own row</h2>
          <p>The <a href="./#start">JavaScript quickstart</a> uses <code>encrypt</code> and <code>recover</code> for separate rows. The example here uses their full names, <code>sealRowsV2</code> and <code>openRowsV2</code>.</p>
          <p>A warehouse stores one assigned locker and two fictional codes in a shared table. Each row contains a 32-byte ID and a 296-byte slot. No group ID connects the rows.</p>
          <p>Keep the key with the worker, outside the database. After authorization, the worker uses the key, field details, reference and decoy count to calculate all three IDs. It checks the complete set before returning the assigned locker. A missing decoy fails the read.</p>
          <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./rows.mjs" download>rows.mjs</a> together. Run <code>node rows.mjs</code> with Node.js 22 or later. The example reverses the results to show that row order can change. The worker recovers <code>C01</code>.</p>
          <p>The field policy fixes two decoys here. Retain that policy for future reads. In SQL, enforce unique IDs, commit all rows together and read in one snapshot. Assume someone can still group the rows from a query log or their physical location.</p>
          <p><a href="./explorer.html#value-rows">Try a missing row</a>, <a href="./spec/#109-sqlite-layout-measurements">compare SQLite timings</a> or read the <a href="./spec/#108-separate-value-rows">storage rules</a>.</p>
        </div>
        <Snippet language="javascript" label="rows.mjs" code={ROW_EXAMPLE}/>
      </section>
      <StoreKeys/>
      <section className="spread" id="independent-stores">
        <div>
          <h2>Give each database its own key</h2>
          <p>Give each branch a separate key in an external key manager. Authorize the request before choosing the database and key. Include the branch, customer and field in the context. North and South can both have customer 42 without sharing an identity.</p>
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
          <p>North needs to resend its $120 invoice. Its database still holds the encrypted address, but the billing worker has lost its key. South’s key cannot open it.</p>
          <p>Before the loss, North kept <a href="https://arxiv.org/abs/2409.07490">recovery points in separate stores</a>. Each of three custodians holds one Shamir share encrypted among three decoys. Only the genuine share contributes to recovery.</p>
          <p>The drill removes a row from the first store. That custodian can no longer verify its package. Two copies of the second custodian’s release fail. With releases from custodians 2 and 3, North restores the key and verifies the original email.</p>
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
