import { useState } from "react"
import { Navigation } from "./navigation"
import { PageIndex } from "./home-index"
import { ArrowDownIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, CursorClickIcon, DatabaseIcon, IdentificationCardIcon, ReceiptIcon, TruckIcon } from "@phosphor-icons/react/ssr"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { StorageFigure, type Mode } from "./storage-map"
import { HomeDemo, useExample } from "./home-demo"
import { Snippet } from "./snippet"

const install = "curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs"
declare const PHONE_EXAMPLE: string

function Intro() {
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption</span>
      <h1>Give attackers <br/>decoys, not data.</h1>
      <p>Pass a reference between services without sharing a phone number, email address or ID. Señuelo encrypts the value alongside decoys. A service with the key can recover it.</p>
      <div className="hero-action">
        <a className="primary-link" href="#demo">Try it in your browser <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        <a className="read-spec" href="./spec/"><BookOpenIcon size={20} aria-hidden="true"/>Read the spec</a>
      </div>
    </div>
    <figure className="habitat">
      <Ducks/>
      <figcaption><CursorClickIcon size={18} aria-hidden="true"/>Can you find the real duck?</figcaption>
    </figure>
  </section>
}

function FieldExample() {
  const example = useExample()
  const [mode,setMode] = useState<Mode>("flow")
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <p>Support needs to resend a delivery text. Only the messaging service needs the customer’s number.</p>
      <ol className="field-steps">
        <li><h3>Keep a reference</h3>The customer table holds a random reference. Support requests a text by customer ID.</li>
        <li><h3>Mix in decoys</h3>Your app adds fictional numbers. Señuelo places the real one at random, then encrypts each number with its label.</li>
        <li><h3>Recover the number</h3>After authorization, the service uses its key and the reference to check every entry. It gets back only the real number.</li>
      </ol>
      <h3>Why decoys?</h3>
      <p>One encrypted entry tells you where the number is. Decoys give it several possible positions. Even if someone copies the entire record, no visible label identifies the original. Encryption protects the contents either way.</p>
      <p id="graph-intro">Here, two customers share a table of eight encrypted rows. <span>Choose <strong>Key lookup</strong> to follow one number and its three decoys. Switch to <strong>Database copy</strong> to see the same rows without the key.</span></p>
      <a className="skip skip-graph" href="#demo">Skip the graph and try a value</a>
      <StorageFigure example={example} mode={mode} setMode={setMode}/>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">Try your own value.</h2>
      <p>Enter a fictional value. Each edit creates a fresh key and reference. Compare the two views. References and encrypted values are shortened here.</p>
      <HomeDemo {...example}/>
      <div className="hero-action">
        <a className="primary-link" href="#start">Install the module <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        {example.result && <a href="#key-lookup" onClick={()=>setMode("lookup")}>Trace your value in the graph</a>}
      </div>
    </section>
  </>
}

function Fit() {
  return <section id="when">
    <h2 className="benefit">Who needs the original value?</h2>
    <div className="spread fit">
      <div>
        <p>Use a reference when most of your app can work without the original value. Give the key only to the service that needs it.</p>
        <p>Both tables can live in one database. Keep the key elsewhere. The reference alone gives no one permission to read the value.</p>
      </div>
      <dl>
        <div><dt><TruckIcon aria-hidden="true"/>Deliveries</dt><dd>Drivers see the route. The service sending delivery alerts recovers the customer’s phone number.</dd></div>
        <div><dt><ReceiptIcon aria-hidden="true"/>Receipts</dt><dd>Support can resend a receipt by invoice ID. The mail service recovers the email address.</dd></div>
        <div><dt><IdentificationCardIcon aria-hidden="true"/>Membership checks</dt><dd>Staff see an eligibility result. The verification service reads the member’s ID number.</dd></div>
      </dl>
    </div>
  </section>
}

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>What stays visible?</h2>
      <p>A database copy shows row counts, sizes and any fields you leave in plain text. Assume someone can group a customer’s rows. The encrypted labels hide which one is real.</p>
      <p>Decoys cost space and time. We have no evidence they keep a value more private than encrypting it once. <a href="./guides.html#why-decoys">Read the trade-offs</a>.</p>
      <p>The <a href="./spec/#84-limits">alpha specification</a> is open for independent review.</p>
    </div>
    <div className="objections">
      <details>
        <summary>If the value is encrypted, what do decoys add?</summary>
        <p>They hide the original’s position among equal-size entries. A copied database shows encrypted entries, even if the reader knows every fictional number. A wrong key returns an error. Nobody gets a fake number as a fallback.</p>
      </details>
      <details>
        <summary>Would encrypting one column be enough?</summary>
        <p>Often, yes. A single encrypted column can protect a database copy. Choose a reference when the value and its encrypted record should both stay out of the rows you share. <a href="./guides.html#alternatives">Compare alternatives</a>.</p>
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
        <p>Each decoy adds one encrypted entry to store and check. Even a missing decoy stops the read. The demo uses three decoys per number. <a href="./guides.html#cost">Compare costs for other counts</a>.</p>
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
      <p>This example keeps one customer’s rows in memory with a temporary key. <a href="./guides.html#separate-rows">Find the rows in a shared table</a> or <a href="./explorer.html#value-rows">try removing one</a>.</p>
    </div>
  </section>
}

function Footer() {
  return <footer className="shore">
    <div className="shore-inner">
      <div className="signoff">
        <a href="#top" className="brand"><img alt="" src="./senuelo.svg" width="36" height="36"/>Señuelo</a>
        <a className="return-demo" href="#demo">Try it in your browser <ArrowUpIcon aria-hidden="true" size={16}/></a>
      </div>
      <nav id="access" aria-label="Resources">
        <div>
          <h3>Build</h3>
          <a href="#start">Install</a>
          <a href="./guides.html">Guides</a>
          <a href="./explorer.html">Record explorer</a>
        </div>
        <div>
          <h3>Protocol</h3>
          <a href="./spec/">Specification</a>
          <a href="./spec/#threat-model">Threat model</a>
          <a href="./spec/#fixtures">Test vectors</a>
        </div>
        <div>
          <h3>Project</h3>
          <a href="https://github.com/Warkanlock/senuelo">GitHub <ArrowUpRightIcon size={14} aria-hidden="true"/></a>
          <a href="https://github.com/Warkanlock/senuelo/wiki">Wiki</a>
          <a href="https://github.com/Warkanlock/senuelo/security/policy">Security</a>
        </div>
      </nav>
      <div className="marsh-bank"><MarshBank/></div>
      <div className="credits">
        <p>By <a href="https://github.com/Warkanlock">Ignacio Brasca</a></p>
        <a href="./licenses.txt">Licenses</a>
        <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">Hosting privacy</a>
        <a href="https://docs.github.com/en/site-policy/github-terms/github-terms-of-service">Hosting terms</a>
        <a href="#top">Back to top <ArrowUpIcon size={16} aria-hidden="true"/></a>
      </div>
    </div>
  </footer>
}

export function Home() {
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <Navigation home/>
    <main id="main" tabIndex={-1}>
      <Intro/>
      <div className="chapters">
        <PageIndex/>
        <div className="chapters-body">
          <FieldExample/>
          <Fit/>
          <Limits/>
          <Start/>
        </div>
      </div>
    </main>
    <Footer/>
  </div>
}
