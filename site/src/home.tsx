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
import { HomeDemo, customerId, phoneField, useExample } from "./home-demo"
import { Install } from "./install"

declare const REPO_INFO: { stars:number|null, license:string, version:string }

function Intro() {
  const {stars, license, version} = REPO_INFO
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption <span>Alpha</span></span>
      <h1>Use sensitive data without passing it around.</h1>
      <p>Señuelo replaces a phone number with a random reference. Support can request a text without seeing the number. The messaging service recovers it with a key kept outside the database.</p>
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
      <p>Each save creates a fresh reference. The <a href="./spec/#prior-art-from-three-tables-to-a-computed-lookup">original design</a> called it a code word. It contains no part of the phone number and grants no permission to read it.</p>
      <ol className="field-steps">
        <li><h3>Save a reference</h3>Your app saves the reference beside the customer ID. Give support read access to this table alone so they can export customer records without copying phone numbers.</li>
        <li><h3>Encrypt the numbers</h3>In this example, Señuelo shuffles the number among three fictional ones called decoys. It encrypts each number with its “real” or “decoy” label. Your app saves four rows in a second table.</li>
        <li><h3>Send the text</h3>Your app checks who can request a text for this customer. The messaging service reads both tables and uses its key to verify all four rows. It sends the text to the real number.</li>
      </ol>
      <p><strong>Why does this protect the number?</strong> Separate permissions keep the encrypted rows out of a support export. Even if someone copies both tables and knows which four rows belong together, they see four entries of the same size. The numbers and their labels stay encrypted without the key.</p>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">Who can see the number?</h2>
      <p>Try a made-up value for customer {customerId}. Two customers share a table of eight encrypted rows.</p>
      <HomeDemo {...example}/>
      <div className="graph-detail">
        <h3>How does the service find the right rows?</h3>
        <p id="graph-intro">The reference contains no row IDs. The service calculates them from its key, the reference, the field’s full name (<code>{phoneField}</code>) and the decoy count. <span>Choose <strong>Key lookup</strong> to follow the four matches.</span></p>
        <StorageFigure example={example}/>
      </div>
      <div className="demo-links">
        <a className="primary-link" href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        <a className="text-link" href="./guides.html#permissions">Try separate permissions in PostgreSQL <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
      </div>
    </section>
  </>
}

const tasks = [
  [PhoneIcon, "Retry a text", "Support queues a customer ID. Only the messaging service needs the phone number."],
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
      <h2>How safe is Señuelo?</h2>
      <p>Señuelo is in alpha and awaits independent review. Use made-up data to try it.</p>
      <p>The <a href="./guides.html#security">security goal</a> covers one database copy without the key. That copy still shows customer IDs, row counts, sizes and anything you leave in plain text.</p>
      <p>Given the four rows for one customer, a random guess has a 1 in 4 chance of picking the real row. Even a correct guess leaves the number encrypted.</p>
      <p>The service checks that each row belongs to this customer and that nobody changed it. If even one decoy is missing or damaged, the service gets no number.</p>
      <p>Live queries can reveal which rows belong together. Restoring an older backup can bring back a number that still passes every check.</p>
    </div>
    <div className="objections">
      <details open>
        <summary>Is it stronger than encrypting one column?</summary>
        <p>Encrypting one column costs less. A full copy of that table includes the encrypted numbers. Like a token vault, Señuelo lets you store just a reference there. Decoys hide which row holds the real number. They haven’t been shown to make it harder to decrypt. <a href="./guides.html#alternatives">Compare alternatives</a>.</p>
      </details>
      <details>
        <summary>What if someone gets the key or controls the service?</summary>
        <p>Treat every value they can recover as exposed, including copies in backups. A new key can protect future writes. It can’t protect copies someone already took.</p>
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
        <Limits/>
        <UseCases/>
        <Install/>
      </div>
    </main>
    <Footer/>
  </div>
}
