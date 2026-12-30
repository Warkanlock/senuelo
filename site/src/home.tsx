import {
  ArrowDownIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, DatabaseIcon,
  EnvelopeIcon, GithubLogoIcon, PackageIcon, PhoneIcon,
  StarIcon
} from "@phosphor-icons/react/ssr"
import { repo } from "./commands"
import { Navigation } from "./navigation"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { StorageFigure } from "./storage-map"
import { HomeDemo, useExample } from "./home-demo"
import { customerPhone, rowName } from "./demo"
import { Install } from "./install"

declare const REPO_INFO: { stars:number|null, license:string, version:string }

function Intro() {
  const {stars, license, version} = REPO_INFO
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption <span>Alpha</span></span>
      <h1>Use sensitive data without passing it around.</h1>
      <p>Share a reference instead of a phone number, email or address. Señuelo encrypts the value alongside decoys. A service with the key can recover it.</p>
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
  const {field,count} = example
  const customer = field===customerPhone
  const row = rowName(field).toLowerCase()
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <p>{customer ? "Support needs to resend a text. If the phone number sits on the customer record, every export can carry it too." : field.use}</p>
      <ol className="field-steps">
        <li><h3>Keep a reference</h3>Señuelo replaces the value on the {row} record with a random reference.</li>
        <li><h3>Add decoys</h3>Señuelo encrypts the real value and its decoys in separate rows. No visible label identifies the real one.</li>
        <li><h3>{customer ? "Send the text" : "Recover the value"}</h3>Once your app approves the request, the {field.worker.toLowerCase()} uses its key to recover only the real value.</li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">{customer ? "Who can see the number?" : "Who can see the value?"}</h2>
      <p>{customer ? "Type a made-up value and compare the three views." :
        <>{field.name} · {count} {count===1?"decoy":"decoys"}. Editing the value creates a new reference.</>}</p>
      <HomeDemo {...example}/>
      <details className="graph-detail">
        <summary>Trace the encrypted rows</summary>
        <p id="graph-intro">Two {row}s share this table. Each has one value and {count} {count===1?"decoy":"decoys"}. <span>Choose <strong>Key lookup</strong> to see which {count+1} rows the service checks.</span></p>
        <StorageFigure example={example}/>
      </details>
      <div className="demo-links">
        {example.result && <a className="primary-link" data-continue href="./guides.html#slots" aria-describedby="carry-note">Continue in guides <ArrowUpRightIcon weight="bold" size={17} aria-hidden="true"/></a>}
        <a className="text-link" href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        <a className="text-link" href="./guides.html#permissions">Try separate permissions in PostgreSQL <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
      </div>
      {example.result && <p id="carry-note">All five guides use the same sample. This tab keeps the encrypted rows and demo key until you reset the sample or close the tab.</p>}
    </section>
  </>
}

const tasks = [
  [PhoneIcon, "Resend a text", "Support requests a retry by customer ID. The messaging service retrieves the number."],
  [PackageIcon, "Print a shipping label", "The packing list contains a reference. The label printer retrieves the address when the parcel is ready."],
  [EnvelopeIcon, "Send a receipt", "The payment queue carries a reference. The mail service retrieves the billing email."]
] as const

function UseCases() {
  return <section id="when" aria-labelledby="when-title">
    <div className="section-head">
      <h2 id="when-title">Where it helps</h2>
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

const questions = [
  ["Why add decoys if the number is encrypted?", <>Encryption hides the number. Decoys hide which encrypted row holds it. The service checks every row in the group, so it never asks the database for just the real one.</>],
  ["Is this safer than encrypting a column?", <>If support only reads the customer table, its exports leave even the encrypted numbers behind. For a copy of both tables, decoys have no proven advantage over encrypting one fixed-size value. <a href="./guides.html#alternatives">Compare approaches</a>.</>],
  ["Can I choose my own decoys?", <>Yes. Give Señuelo one value and let it generate decoys, or supply 1 to 255 fictional values that fit your field. For a locker code like C01, you could use B23 and D19. <a href="./guides.html#configurable">Choose a count and format</a>.</>],
  ["Do more decoys make the number harder to read?", <>They give the number more possible hiding places. A lucky guess still lands on encrypted data. Each extra decoy costs space and one more check on every read. <a href="./guides.html#cost">See the cost per field</a>.</>],
  ["What if someone knows my decoys?", <>The design assumes the method is public. A database copy contains encrypted values and labels. If the values leak in plain text, anyone who recognizes the decoys may spot the original.</>],
  ["Could a message go to a decoy?", <>A successful read returns only the original. A wrong key or a missing or damaged row makes the read fail. Your app should stop the send.</>],
  ["Can I search by phone number?", <>No. Each save creates a fresh reference, even for the same number. Find the customer by ID first.</>],
  ["What if the key is stolen?", <>Treat every value accessible with that key and its records as exposed. Changing the key protects future writes. It cannot undo a leak.</>]
] as const

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>Limits and FAQ</h2>
      <p>Señuelo is in alpha and awaits independent review.</p>
      <p>The <a href="./guides.html#security">security goal</a> covers one database copy without the key. Counts and sizes stay visible. Live queries can reveal which rows belong together.</p>
      <a className="text-link" href="./guides.html#faq">All questions and answers <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
    </div>
    <div className="objections">
      {questions.map(([question,answer])=><details key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}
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
    <Navigation/>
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
