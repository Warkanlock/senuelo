import { ArrowDownIcon, GithubLogoIcon } from "@phosphor-icons/react/ssr"
import { Ducks } from "./ducks"
import { HomeDemo } from "./home-demo"
import { Snippet } from "./snippet"

const install = "curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs"
declare const PHONE_EXAMPLE: string

function Intro() {
  return <section className="hero first-look" id="storage">
    <div>
      <h1>Give attackers <br/>decoys, not data.</h1>
      <p>Your table keeps a random reference. In a database copy, the real value and every decoy are encrypted. A service with the key can recover the original.</p>
      <div className="hero-action">
        <a className="primary-link" href="#demo">Try it in your browser <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        <a href="./spec/">Read the spec</a>
      </div>
    </div>
    <Ducks/>
  </section>
}

function How() {
  return <section id="how" className="spread how">
    <div>
      <h2>Attackers know where to look.</h2>
      <p>The <code>phone</code> column is an obvious target. If you encrypt numbers in that column, every export of the customer table still includes them in encrypted form.</p>
      <ol aria-label="How Señuelo works">
        <li><h3>Swap</h3><p>Save a random reference in place of the number.</p></li>
        <li><h3>Hide</h3><p>Your app supplies fake numbers as decoys. Señuelo encrypts each number separately and keeps them in one record. No visible label identifies the real one.</p></li>
        <li><h3>Recover</h3><p>When it’s time to send a text, your service uses the reference and its key to recover the number.</p></li>
      </ol>
    </div>
    <figure>
      <img src="./locations.svg" alt="The customer table holds a random reference. A separate table holds the encrypted number and its decoys. A service with the key uses both tables to recover the number."/>
    </figure>
  </section>
}

function Demo() {
  return <section id="demo" aria-labelledby="try-title">
    <h2 id="try-title">See what a database copy reveals.</h2>
    <p>Type a number, an email address or an ID. Only the app has the key.</p>
    <HomeDemo/>
    <a className="primary-link" href="#start">Install the module <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
  </section>
}

function Fit() {
  return <section id="when" className="spread fit">
    <div>
      <h2>Who needs the original value?</h2>
      <p>Use Señuelo when one service needs the value back and the rest can work with a reference. You can keep both tables in the same database. Keep the key elsewhere.</p>
    </div>
    <dl>
      <div><dt>Deliveries</dt><dd>Drivers see the route. The service sending delivery alerts recovers the customer’s phone number.</dd></div>
      <div><dt>Receipts</dt><dd>Support can resend a receipt by invoice ID. The mail service recovers the email address.</dd></div>
      <div><dt>Membership checks</dt><dd>Staff see an eligibility result. The verification service reads the member’s ID number.</dd></div>
    </dl>
  </section>
}

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>What stays visible?</h2>
      <p>A database copy still shows record counts, sizes and any fields you leave in plain text. Someone with the key and the database can recover the values.</p>
      <p>The <a href="./spec/#84-limits">alpha specification</a> is open for independent review.</p>
    </div>
    <div className="objections">
      <details>
        <summary>If the value is encrypted, what do decoys add?</summary>
        <p>Decoys hide which entry holds the value your app needs. Even a correct guess leaves that entry encrypted. There’s no evidence that adding decoys protects the value better than encrypting it alone.</p>
      </details>
      <details>
        <summary>Would encrypting one column be enough?</summary>
        <p>Often, yes. Choose a reference when you want to share an entire table without including even the encrypted value. <a href="./guides.html#alternatives">Compare alternatives</a>.</p>
      </details>
      <details>
        <summary>What if someone takes the key?</summary>
        <p>Treat all records protected by that key as exposed, including backups. A new key can protect future writes. It can’t protect copies someone already took.</p>
      </details>
      <details>
        <summary>Can I search by the protected value?</summary>
        <p>No. Each save creates a fresh reference, even for the same value. Find the customer by ID first.</p>
      </details>
      <details>
        <summary>How much does one field cost?</summary>
        <p>Each decoy adds another encrypted entry to store and check. Your service reads the whole record to recover one value. <a href="./guides.html#cost">See storage costs and timings</a>.</p>
      </details>
    </div>
  </section>
}

function Start() {
  return <section id="start" className="spread start-here">
    <div>
      <h2>Install the JavaScript module</h2>
      <p>Download the module in an empty folder.</p>
      <Snippet language="bash" label="Terminal" code={install}/>
      <p>Save <a href="./phone.mjs" download><code>phone.mjs</code></a> in the same folder. Run <code>node phone.mjs</code> with Node.js 22 or later. It prints <code>+12025550142</code>.</p>
      <a href="./guides.html">Read the integration guides</a>
    </div>
    <div>
      <Snippet language="javascript" label="phone.mjs" code={PHONE_EXAMPLE}/>
      <p>This example creates a temporary key and keeps the record in memory.</p>
    </div>
  </section>
}

export function Home() {
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <header className="home-header">
      <a href="#top" className="brand"><img src="./senuelo.svg" width="36" height="36" alt=""/>Señuelo</a>
      <nav aria-label="Main">
        <a href="#how">How it works</a>
        <a href="#start">Install</a>
        <a href="./guides.html">Guides</a>
        <a href="https://github.com/Warkanlock/senuelo"><GithubLogoIcon size={20} weight="fill" aria-hidden="true"/>GitHub</a>
      </nav>
    </header>
    <main id="main">
      <Intro/>
      <How/>
      <Demo/>
      <Fit/>
      <Limits/>
      <Start/>
    </main>
    <footer id="access">
      <p>Señuelo by <a href="https://github.com/Warkanlock">Ignacio Brasca</a></p>
      <nav aria-label="Project">
        <a href="./explorer.html">Record explorer</a>
        <a href="./licenses.txt">Licenses</a>
      </nav>
    </footer>
  </div>
}
