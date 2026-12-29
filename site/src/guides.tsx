import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { Examples } from "./examples"
import { Snippet, RustProgram, programs } from "./snippet"
import { installCLI, runC } from "./commands"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TAG: string, LOOKUP: string
const repo = "https://github.com/Warkanlock/senuelo"

function JavaScript() {
  return <section id="javascript" className="spread">
    <div>
      <h2>Look up a stored record</h2>
      <p>The <a href="./#start">short example</a> has the encrypted record in hand. Here a worker starts with the reference in a deployment job.</p>
      <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./lookup.mjs" download>lookup.mjs</a> in one folder. Run <code>node lookup.mjs</code> with Node.js 22 or later. You should see <code>demo_8142</code>.</p>
      <ol className="steps">
        <li><h3>Save the reference</h3><p><code>seal()</code> gives you a reference, a lookup token and an encrypted record. Put the reference on the job and index the record by its token.</p></li>
        <li><h3>Find the record</h3><p>Rebuild the lookup token with the same key, field context and reference. The map stands in for a second table. It uses hex keys so equal byte arrays find the same entry.</p></li>
        <li><h3>Open the secret</h3><p>Pass the full record to <code>open()</code>. It checks every slot and returns the original string. Handle a failed operation without exposing details to the caller.</p></li>
      </ol>
    </div>
    <div>
      <Snippet language="javascript" label="lookup.mjs" code={LOOKUP}/>
      <p className="hint">Señuelo accepts UTF-8 strings up to 253 bytes per value. The key, reference, token and record are <code>Uint8Array</code> values. Use test data only. JavaScript runtimes cannot guarantee constant-time execution or complete memory erasure.</p>
      <p className="hint">The demo key lasts for one run. Keep persistent keys outside the database. Never embed them in browser code.</p>
    </div>
  </section>
}

function Storage() {
  return <section id="storage" className="spread">
    <div>
      <h2>Store a field by reference</h2>
      <p>A store sends a text when an order is ready for pickup. Queue only the order ID. The notification worker can retrieve the phone number just before sending the text.</p>
      <dl className="locations">
        <div><dt>Order row</dt><dd>32-byte reference</dd></div>
        <div><dt>Separate table</dt><dd>32-byte lookup token<br/>1,188-byte record</dd></div>
        <div><dt>Outside the database</dt><dd>Master key</dd></div>
      </dl>
      <p>See the table definitions for <a href="./spec/#implementation-guide-sqlite">SQLite</a> and <a href="./spec/#implementation-guide-postgresql">PostgreSQL</a>.</p>
    </div>
    <ol className="steps">
      <li>
        <h3>Choose the context</h3>
        <p>Authorize the request. Use the trusted tenant, order and field to form a stable identifier such as <code>tenant/7/order/84/pickup-phone</code>. Keep the same key and context for reads.</p>
      </li>
      <li>
        <h3>Write both rows together</h3>
        <p>Supply the number and three decoys in the same format. Señuelo encrypts each in its own slot. In one transaction, save the reference on the order and index the record by its lookup token. Require unique references and tokens. Roll back on any error.</p>
      </li>
      <li>
        <h3>Read the number</h3>
        <p>Read the reference by order ID. Use the key, context and reference to derive the token. Fetch the record in the same database snapshot. Señuelo checks all four slots before returning the number.</p>
      </li>
    </ol>
  </section>
}

function Quickstart() {
  return <section id="start" className="spread">
    <div>
      <h2>Install Señuelo</h2>
      <p>For terminal use, install the standalone CLI on macOS (Intel or Apple silicon) or Linux (x86_64 or arm64). You can skip Rust and the source checkout.</p>
      <p>The CLI and native libraries require access to the <a href={repo}>private repository</a>. For a public example, <a href="./#start">use JavaScript</a>.</p>
      <details>
        <summary>Set up the library examples</summary>
        <p>Install Git and <a href="https://rustup.rs/">Rust with Cargo</a>, then run the Python, Rust, C and database examples from the repository root.</p>
        <Snippet language="bash" label="Clone the source" code={`git clone --branch main ${repo}.git\ncd senuelo`}/>
      </details>
      <p className="hint">Use test data while the specification is in alpha.</p>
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
          <p>Sign in to GitHub CLI with access to <code>Warkanlock/senuelo</code>. Run this in an empty directory to install the command in <code>~/.local/bin</code> without <code>sudo</code>.</p>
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
          <p>Use a C11 compiler on macOS or Linux. The <a href={repo+"/blob/main/crates/senuelo-ffi/include/senuelo.h"}>header</a> defines the buffer sizes and return codes. The example generates a temporary key and prints the recovered test token.</p>
          <Snippet language="bash" label="Build and run from the repository root" code={runC}/>
          <samp>demo_8142</samp>
          <details><summary>View token.c</summary><Snippet language="c" label="token.c" code={programs.tokens.c}/></details>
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

export function Guides() {
  return <div className="guides">
    <a href="#main" className="skip">Skip to guides</a>
    <header>
      <a className="brand" href="./"><img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo</a>
      <nav aria-label="Guide sections">
        <a href="#javascript">JavaScript</a>
        <a href="#storage">Storage</a>
        <a href="#start">Install</a>
        <a href="#uses">Use cases</a>
        <a href="./spec/">Specification</a>
      </nav>
    </header>
    <main id="main">
      <section className="guide-title">
        <h1>Integration guides</h1>
        <p>Keep a reference in the application row. Open the encrypted field only when an authorized request needs it.</p>
        <a className="text-link" href="./#start">Choose an example <ArrowRightIcon size={18} aria-hidden="true"/></a>
      </section>
      <JavaScript/>
      <Storage/>
      <Quickstart/>
      <Examples/>
    </main>
    <footer>
      <a href="#top">Back to top</a>
      <a href="./spec/#implementation-guide">Database integration guide</a>
      <a href="./licenses.txt">Site licenses</a>
    </footer>
  </div>
}
