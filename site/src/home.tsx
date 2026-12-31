import {
  ArrowDownIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, DatabaseIcon,
  EnvelopeIcon, GithubLogoIcon, TerminalWindowIcon, PhoneIcon,
  StarIcon
} from "@phosphor-icons/react/ssr"
import { repo } from "./commands"
import { Navigation } from "./navigation"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { StorageFigure } from "./storage-map"
import { focusPlayback } from "./key-playback"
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
      <p>Keep phone numbers and emails out of exports and queues. Señuelo replaces each value with a random reference and encrypts the original alongside decoys.</p>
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
      <div className="how-lead">
        <h2 id="how-title">How it works</h2>
        <p>{customer ? "A phone number in a shared table goes into every full export. Support can retry a text with a customer ID. Only the messaging service needs the number." : field.use}</p>
      </div>
      <ol className="field-steps" role="list">
        <li><h3>Save a reference</h3>
          <p>Your {row} table keeps a random code in place of the value.</p>
          <code className="field-reference">{example.result?.reference ?? (example.error ? "Enter a value below" : "Random reference")}</code>
        </li>
        <li><h3>Mix in decoys</h3>
          <p>Señuelo encrypts your value and {count} made-up {count===1?"value":"values"} in separate rows. A database copy hides which one is real.</p>
        </li>
        <li><h3>Read with the key</h3>
          <p>The {field.worker.toLowerCase()} uses the reference and key to find all {count+1} rows. It checks every row and returns only the original.</p>
        </li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <h2 id="try-title">Try the lookup</h2>
      <p>Try a fictional value, then select <strong>Use the key</strong> to follow the reference.</p>
      <HomeDemo {...example}/>
      <details className="graph-detail">
        <summary>Trace the encrypted rows</summary>
        <p id="graph-intro">Two {row}s share this table. Each has one value and {count} {count===1?"decoy":"decoys"}. <span>After you use the key, choose <strong>Key lookup</strong> to trace the {count+1} rows the service checked.</span></p>
        <StorageFigure example={example}/>
      </details>
      <div className="demo-links">
        {example.result && <a className="primary-link" data-continue href="./guides.html#slots" aria-describedby="carry-note">Continue in guides <ArrowUpRightIcon weight="bold" size={17} aria-hidden="true"/></a>}
        <a className="text-link" href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
      </div>
      {example.result && <p id="carry-note">The guides keep this sample and its temporary key in this tab until you reset it or close the tab.</p>}
    </section>
  </>
}

const tasks = [
  [PhoneIcon, "Retry a delivery text", "Support queues the customer ID.", "The messaging service reads the phone number."],
  [EnvelopeIcon, "Send a receipt", "The payment queue carries an order reference.", "The mail service retrieves the billing email."],
  [TerminalWindowIcon, "Restart a deployment", "An engineer retries a job by ID.", "The runner reads the API token when it contacts the provider."]
] as const

function UseCases() {
  return <section id="when" aria-labelledby="when-title">
    <div className="section-head">
      <h2 id="when-title">Who needs the value?</h2>
      <a className="text-link" href="./guides.html#when">Browse all 21 use cases <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
    </div>
    <div className="case-head" aria-hidden="true"><span>Task</span><span>Without the key</span><span>With the key</span></div>
    <ul className="case-list" role="list">
      {tasks.map(([Icon,title,request,read])=><li key={title}>
        <h3><Icon size={22} aria-hidden="true"/>{title}</h3>
        <p><strong>Without the key</strong>{request}</p>
        <p><strong>With the key</strong>{read}</p>
      </li>)}
    </ul>
    <a className="text-link" href="./guides.html#permissions">Try separate permissions in PostgreSQL <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
  </section>
}

const questions = [
  ["What do decoys add?", <>Decoys give the service a group of encrypted rows to read together. The database sees the group being fetched. Only the service can read the labels that identify the original. Encryption protects the contents.</>],
  ["Is this safer than encrypting a column?", <>Column encryption may be enough. A reference lets you export the customer table without including even the encrypted number. If someone copies both tables, decoys have no proven advantage over encrypting one fixed-size value. <a href="./guides.html#alternatives">Compare approaches</a>.</>],
  ["Can I choose my own decoys?", <>Yes. Give Señuelo one value and let it generate decoys, or supply 1 to 255 fictional values that fit your field. For a locker code like C01, you could use B23 and D19. <a href="./guides.html#configurable">Choose a count and format</a>.</>],
  ["What does each extra decoy cost?", <>In the demo’s layout, each decoy adds one encrypted row. Every read fetches and checks that extra row. More decoys do not change the strength of the encryption. <a href="./guides.html#cost">See the cost per field</a>.</>],
  ["What if someone knows my decoys?", <>Knowing a decoy doesn’t reveal its encrypted row. If the values leak in plain text, someone who recognizes the decoys may spot the original. Keep real secrets out of decoys.</>],
  ["Could a message go to a decoy?", <>A successful read returns only the original. A wrong key or a missing or damaged row makes the read fail. Your app should stop the send.</>],
  ["Can I search by phone number?", <>No. Each save creates a fresh reference, even for the same number. Find the customer by ID first.</>],
  ["What if the key is stolen?", <>Treat every value accessible with that key and its records as exposed. Changing the key protects future writes. It cannot undo a leak.</>]
] as const

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>Limits and FAQ</h2>
      <p>Señuelo is in alpha and awaits independent review.</p>
      <p>The <a href="./guides.html#security">security goal</a> covers one database copy without the key. Row counts and sizes stay visible. Watching live queries can reveal which rows belong together.</p>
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
      <Intro onUseKey={()=>{ example.play(); focusPlayback() }}/>
      <div className="chapters">
        <FieldExample example={example}/>
        <UseCases/>
        <Limits/>
        <Install/>
      </div>
    </main>
    <Footer/>
  </div>
}
