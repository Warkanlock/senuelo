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
import { KeyPlayback } from "./key-playback"
import { HomeDemo, useExample, type Example } from "./home-demo"
import { customerPhone, rowName } from "./demo"
import { Install } from "./install"

declare const REPO_INFO: { stars:number|null, license:string, version:string }

function Intro({onUseKey}:{onUseKey:()=>void}) {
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
    <figure className="habitat"><Ducks onUseKey={onUseKey}/></figure>
  </section>
}

function FieldExample({example}:{example:Example}) {
  const {field,count} = example
  const customer = field===customerPhone
  const row = rowName(field).toLowerCase()
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <p>{customer ? "Support needs to resend a text. Only the service that sends it needs the phone number. What can support pass along instead?" : field.use}</p>
      <ol className="field-steps">
        <li><h3>Keep a reference</h3>The {row} record gets a random code called a reference. Other services can pass that code along without seeing the value.</li>
        <li><h3>Mix in decoys</h3>Decoys are made-up values. Señuelo labels each value as real or fake, then encrypts it together with its label. The rows look alike in a database copy.</li>
        <li><h3>Read the whole group</h3>The {field.worker.toLowerCase()} uses the reference and its key to find the group. The database sees a request for the whole group. The service reads the hidden labels and returns the real value.</li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">How do you get the value back?</h2>
      <p>Try a made-up value. Follow the same reference from the {row} record to the service with the key.</p>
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
  ["Why does the demo change part of my input?", <>Random beginnings and endings make the decoys easy to follow here. Copying part of a real secret into a decoy could reveal it if the decoy leaked. The library generates decoys independently of your input.</>],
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
  const example = useExample()
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <Navigation/>
    <main id="main" tabIndex={-1}>
      <Intro onUseKey={example.play}/>
      <div className="chapters">
        <FieldExample example={example}/>
        <UseCases/>
        <Limits/>
        <Install/>
      </div>
    </main>
    <Footer/>
    {example.playback && <KeyPlayback result={example.playback} onClose={example.close}/>}
  </div>
}
