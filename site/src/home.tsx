import {
  ArrowDownIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, DatabaseIcon,
  EnvelopeIcon, GithubLogoIcon, IdentificationCardIcon, PackageIcon, PhoneIcon,
  StarIcon, TerminalWindowIcon
} from "@phosphor-icons/react/ssr"
import { repo } from "./commands"
import { Navigation } from "./navigation"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { StorageFigure } from "./storage-map"
import { HomeDemo, useExample } from "./home-demo"
import { Install } from "./install"

declare const REPO_INFO: { stars:number|null, license:string, version:string }

function Intro() {
  const {stars, license, version} = REPO_INFO
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption <span>Alpha</span></span>
      <h1>Give attackers <br/>decoys, not data.</h1>
      <p>Your tables, queues and logs can carry a random reference. The real value sits encrypted among decoys, and only a service with the key can recover it.</p>
      <div className="hero-action">
        <a className="primary-link" href="#demo">Try it in your browser <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        <a className="read-spec" href="./spec/"><BookOpenIcon size={20} aria-hidden="true"/>Read the spec</a>
      </div>
      <a className="repository" href={repo}>
        <span><GithubLogoIcon size={18} weight="fill" aria-hidden="true"/> GitHub</span>
        {stars!==null && <span><StarIcon size={15} aria-hidden="true"/>{stars} {stars===1 ? "star" : "stars"}</span>}
        <span>{license}</span>
        <span>Latest {version}</span>
      </a>
    </div>
    <figure className="habitat"><Ducks/></figure>
  </section>
}

function FieldExample() {
  const example = useExample()
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <p>Attackers know where to look. A column named <code>phone</code> points straight to customer numbers. With Señuelo, a copy of that column gives them only random references.</p>
      <ol className="field-steps">
        <li><h3>Keep a reference</h3>Your app saves a random reference in place of the sensitive value.</li>
        <li><h3>Mix in decoys</h3>Señuelo encrypts the real value alongside fictional ones in a separate table. No row says which value is real.</li>
        <li><h3>Recover the value</h3>A service uses the reference and its key to recover the real value. The key stays outside the database.</li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">Try your own value</h2>
      <p>Type any made-up value and compare the two views.</p>
      <HomeDemo {...example}/>
      <a className="primary-link" href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
      <details className="graph-detail">
        <summary>See how the key finds your rows</summary>
        <p id="graph-intro">The four rows above share a table with four from another customer. <span>Choose <strong>Key lookup</strong> to follow your value. Switch to <strong>Database copy</strong> to see all eight rows without the key.</span></p>
        <StorageFigure example={example}/>
      </details>
    </section>
  </>
}

const tasks = [
  [PhoneIcon, "Retry a text", "Support queues an order ID. Only the messaging service needs the phone number."],
  [PackageIcon, "Print a shipping label", "The warehouse gets a packing list. The printer service looks up the address when the parcel is ready."],
  [EnvelopeIcon, "Send a receipt", "A payment event carries a reference. The mail service recovers the billing email."],
  [IdentificationCardIcon, "Check membership", "A kiosk sends a reference. The service checks the member ID and returns an access decision."],
  [TerminalWindowIcon, "Run a deployment", "The job queue carries a reference. The deployment worker retrieves the API token at run time."],
  [DatabaseIcon, "Report across two databases", <>Finance sees a $200 total. North uses its <a href="./guides.html#store-keys">branch key</a> to resend a $120 invoice without access to South’s addresses.</>]
] as const

function UseCases() {
  return <section id="when" aria-labelledby="when-title">
    <div className="section-head">
      <h2 id="when-title">What do you need to protect?</h2>
      <a className="text-link" href="./guides.html#when">Browse all 21 use cases <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
    </div>
    <ul className="case-cards">
      {tasks.map(([Icon,title,body])=><li key={title}>
        <Icon size={24} aria-hidden="true"/>
        <h3>{title}</h3>
        <p>{body}</p>
      </li>)}
    </ul>
  </section>
}

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>Limits and FAQ</h2>
      <p>Decoys hide where the real value sits among the rows. Encryption protects what it is. We claim no extra confidentiality from decoys.</p>
      <p>A database copy still shows row counts, sizes and fields you leave in plain text. Assume someone can group each customer’s rows.</p>
      <p>The <a href="./spec/#84-limits">alpha specification</a> is open for independent review.</p>
    </div>
    <div className="objections">
      <details>
        <summary>Would encrypting one column be enough?</summary>
        <p>Often, yes. Use a reference when even the encrypted value should stay out of shared tables and queues. <a href="./guides.html#alternatives">Compare alternatives</a>.</p>
      </details>
      <details>
        <summary>What if someone takes the key?</summary>
        <p>Treat every value protected by that key as exposed, including backups. A new key can protect future writes. It can’t protect copies someone already took.</p>
      </details>
      <details>
        <summary>Can I search by the protected value?</summary>
        <p>No. Each save creates a fresh reference, even for the same value. Find the customer by ID first.</p>
      </details>
      <details>
        <summary>How much does one field cost?</summary>
        <p>In this layout, every decoy adds one encrypted row to store and check. The demo uses three decoys. <a href="./guides.html#cost">Compare costs for other counts</a>.</p>
      </details>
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
          <a href="#when">Use cases</a>
          <a href="./guides.html">Guides</a>
          <a href="./explorer.html">Compare storage layouts</a>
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
        <FieldExample/>
        <UseCases/>
        <Limits/>
        <Install/>
      </div>
    </main>
    <Footer/>
  </div>
}
