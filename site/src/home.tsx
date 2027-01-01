import { Fragment, useRef, type Ref } from "react"
import {
  ArrowCounterClockwiseIcon, ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, DatabaseIcon,
  BankIcon, GithubLogoIcon, TerminalWindowIcon, IdentificationCardIcon,
  EnvelopeSimpleIcon, KeyIcon, ChatTextIcon, RocketLaunchIcon, StarIcon
} from "@phosphor-icons/react/ssr"
import { repo } from "./commands"
import { Workflow, useWorkflow } from "./workflows"
import { Navigation } from "./navigation"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { StorageFigure } from "./storage-map"
import { focusPlayback } from "./key-playback"
import { HomeDemo, useExample, type Example } from "./home-demo"
import { customerPhone, fields, integrationToken, memberNumber, rowName, supplierAccount } from "./demo"
import { Install } from "./install"

declare const REPO_INFO: { stars:number|null, license:string, version:string }

function Intro({example,runOrder}:{example:Example,runOrder:()=>void}) {
  const {stars, license, version} = REPO_INFO
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption <span>Alpha</span></span>
      <h1>Keep secrets out of reports and queues.</h1>
      <p>Support retries a text with an order ID. Finance sees the $120 sale. Señuelo encrypts the phone number alongside decoys. The notification worker retrieves it with a key.</p>
      <div className="hero-action">
        {example.ready
          ? <button type="button" className="primary-link" onClick={runOrder} aria-controls="case-order">
              Run order 84 <ArrowRightIcon size={17} aria-hidden="true"/>
            </button>
          : <a className="primary-link" href="#when">See order 84</a>}
        <a className="explore-link" href="#when">Explore use cases <ArrowDownIcon size={16} aria-hidden="true"/></a>
      </div>
      <div className="hero-resources">
        <a className="repository" href={repo}>
          <span><GithubLogoIcon size={18} weight="fill" aria-hidden="true"/>GitHub</span>
          {stars!==null && stars>0 && <span><StarIcon size={15} aria-hidden="true"/>{stars} {stars===1 ? "star" : "stars"}</span>}
          <span>{license}</span>

        </a>
        <a className="release-link" href="#compatibility">Libraries {version} · Examples v2</a>
        <a className="read-spec" href="./spec/"><BookOpenIcon size={17} aria-hidden="true"/>Read the spec</a>
      </div>
    </div>
    <figure className="habitat"><Ducks reference={example.result?.reference} count={example.count}
      onUseKey={()=>{
        const position = example.play()
        focusPlayback()
        return position
      }}/></figure>
  </section>
}

function FieldExample({example}:{example:Example}) {
  const {field,count} = example
  const task = tasks.find(item=>item.field===field)
  const row = rowName(field).toLowerCase()
  return <>
    <section id="how" className="how" aria-labelledby="how-title">
      <div className="how-lead">
        <h2 id="how-title">How it works</h2>
        <p>{field.use}</p>
      </div>
      <ol className="field-steps" role="list">
        <li><h3>Save a reference</h3>
          <p>The {row} table holds this reference in place of the {field.name.toLowerCase()}.</p>
          <code className="field-reference">{example.result?.reference ?? (example.error ? "Enter a value below" : "Random reference")}</code>
        </li>
        <li><h3>Mix in decoys</h3>
          <p>Señuelo encrypts your value and {count} made-up {count===1?"value":"values"} in separate rows. Each row’s label is encrypted too.</p>
        </li>
        <li><h3>Read with the key</h3>
          <p>The {field.worker.toLowerCase()} uses its key, the reference and the field details to find and check all {count+1} rows. It returns only the original.</p>
        </li>
      </ol>
    </section>
    <section id="demo" tabIndex={-1} aria-labelledby="try-title">
      <div className="demo-heading">
        <h2 id="try-title">{task?.heading ?? "Recover a protected value"}</h2>
        <label className="case-picker">Use case
          <select name="scenario" value={field.row} disabled={!example.ready} onChange={event=>{
            const next = fields.find(item=>item.row===event.target.value)
            if (next) example.choose(next)
          }}>
            {field===customerPhone && <option value={field.row}>{field.scenario}</option>}
            {tasks.map(({field})=><option key={field.row} value={field.row}>{field.scenario}</option>)}
          </select>
        </label>
      </div>
      <p>{field.worker} · {field.column} · {count+1} encrypted rows</p>
      <HomeDemo {...example}/>
      <details className="graph-detail">
        <summary>Trace the encrypted rows</summary>
        <p id="graph-intro">Two {row}s share this table. Each has one value and {count} {count===1?"decoy":"decoys"}. <span>After recovery, choose <strong>Key lookup</strong> to trace the {count+1} rows the service checked.</span></p>
        <StorageFigure key={field.row} example={example}/>
      </details>
      <div className="demo-links">
        <a className={example.playback.returned ? "primary-link" : "text-link"} href="#start">Install Señuelo <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
        {example.result && <a className="text-link" data-continue href="./guides.html#flow" aria-describedby="carry-note">Continue in guides <ArrowUpRightIcon weight="bold" size={17} aria-hidden="true"/></a>}
        {example.ready && <button type="button" className="reset-sample" onClick={example.resetSample}>
          <ArrowCounterClockwiseIcon size={16} aria-hidden="true"/>Reset sample
        </button>}
      </div>
      {example.ready && <p id="carry-note">Changing the count, choosing an interface or continuing to Guides saves the sample and temporary key in this tab. Reset clears both.</p>}
    </section>
  </>
}

const tasks = [
  {field:fields[0], Icon:ChatTextIcon, heading:"Recover a pickup phone number"},
  {field:supplierAccount, Icon:BankIcon, heading:"Recover an account number"},
  {field:integrationToken, Icon:KeyIcon, heading:"Recover an integration token"},
  {field:memberNumber, Icon:IdentificationCardIcon, heading:"Recover a member number"},
  {field:fields.find(f=>f.row==="deploy")!, Icon:RocketLaunchIcon, heading:"Recover a deployment token"},
  {field:fields.find(f=>f.row==="alert")!, Icon:EnvelopeSimpleIcon, heading:"Recover an email address"}
]

function UseCases({example,workflow,pickup}:{
  example:Example,workflow:ReturnType<typeof useWorkflow>,pickup:Ref<HTMLInputElement>
}) {
  function show(field:Example["field"]) {
    example.choose(field)
    if (location.hash==="#demo") {
      const demo = document.getElementById("demo")!
      demo.focus({preventScroll:true})
      demo.scrollIntoView({block:"start"})
    } else location.hash = "demo"
  }
  // Browsing a scenario never replaces the visitor's work in the demo.
  const current = tasks.find(task=>task.field===example.field) ?? tasks[0]
  return <section id="when" aria-labelledby="when-title">
    <div className="section-head">
      <h2 id="when-title">See what each team gets</h2>
      <a className="text-link" href="./guides.html#when">Browse all 23 use cases <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
    </div>
    <div key={example.field.row} className="case-browser" role="group" aria-label="Preview a use case">
      {tasks.map(({field,Icon})=>{
        const id = "case-"+field.row
        const active = field===example.field
        const action = active && (example.playback.read || example.value!==field.value || example.count!==3)
          ? "Return to demo" : "Edit the sample"
        return <Fragment key={field.row}>
          <label className="case-choice">
            <input type="radio" className="sr-only" name="case-preview" value={field.row}
              ref={field===fields[0] ? pickup : undefined} onChange={workflow.clear}
              defaultChecked={field===current.field} aria-controls={id}/>
            <Icon size={22} aria-hidden="true"/>{field.scenario}
          </label>
          <article className="case-preview" id={id} aria-label={field.scenario}>
            <Workflow field={field} workflow={workflow} ready={example.ready}>
              {example.ready && <button type="button" className="inspect-job" aria-controls="demo"
                aria-label={action+", "+field.scenario.toLowerCase()}
                aria-current={active ? "true" : undefined} onClick={()=>show(field)}>
                {action}
              </button>}
              <a className="inspect-job" data-continue={active || undefined} href={"./guides.html#run-"+field.row}>Follow the workflow <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
            </Workflow>
          </article>
        </Fragment>
      })}
    </div>
  </section>
}

const questions = [
  ["What do decoys add?", <>They hide which encrypted row contains the original. The service reads the whole group and checks the labels locally. Even someone who guesses the right row still needs the key to read it. Encryption protects the contents.</>],
  ["Is this safer than encrypting a column?", <>Column encryption may be enough. A reference lets you export the orders table without including the encrypted phone. If someone copies both tables, decoys have no proven advantage over encrypting one fixed-size value. <a href="./guides.html#alternatives">Compare approaches</a>.</>],
  ["Can I choose my own decoys?", <>Yes. Give Señuelo one value and let it generate decoys, or supply 1 to 255 decoys that fit your field. For a locker code like C01, you could use B23 and D19. <a href="./guides.html#configurable">Choose a count and format</a>.</>],
  ["What does each extra decoy cost?", <>In the demo’s layout, each decoy adds one encrypted row. Every read fetches and checks that extra row. More decoys do not change the strength of the encryption. <a href="./guides.html#cost">See the cost per field</a>.</>],
  ["What if someone knows my decoys?", <>Knowing a decoy doesn’t reveal its encrypted row. If the values leak in plain text, someone who recognizes the decoys may spot the original. Keep real secrets out of decoys.</>],
  ["Can a decoy reach my provider?", <>A successful read returns only the original. The demo shows the other labels to explain the lookup. If any row is missing or damaged, the worker must stop. <a href="./guides.html#value-rows">Try a missing row</a>.</>],
  ["Can I search by the protected value?", <>No. Each save creates a fresh reference, even for the same number. Find the order by ID first.</>],
  ["Is the reference a secret key?", <>No. The reference is a random code you can store in a report. Repeated references can link reports. Keep the key outside the database and check permission before every lookup.</>],
  ["Can someone copy a reference to another order?", <>The service includes the tenant, internal ID and field name when it finds the rows. Changing the ID changes the lookup. The app must supply those details from a trusted source. <a href="./guides.html#use-cases">Try another ID</a>.</>],
  ["Do I need a second database?", <>No. Keep the references and encrypted rows in separate tables and save them together in one transaction. Restrict reporting access to the columns it needs. <a href="./guides.html#permissions">See the PostgreSQL example</a>.</>],
  ["What if several branches share an application?", <>Give each branch an independent key. Select the database and key only after checking access to the branch. If a read fails, stop there. <a href="./guides.html#store-keys">Test two branch keys</a>.</>],
  ["Can a valid old value come back?", <>Yes. Restoring an earlier reference together with all its encrypted rows can restore an old value. If freshness matters, check a trusted revision kept outside the restored data.</>],
  ["What if the key is stolen?", <>Treat every value accessible with that key and its records as exposed. Changing the key protects future writes. It cannot undo a leak.</>]
] as const

function Limits() {
  return <section id="limits" className="spread">
    <div>
      <h2>Limits and FAQ</h2>
      <p>Señuelo is in alpha and awaits independent review.</p>
      <p>Each decoy adds storage and another row to check. Decoys have no proven confidentiality advantage over encrypting one fixed-size value. <a href="./guides.html#alternatives">Compare approaches</a>.</p>
      <p>The <a href="./guides.html#security">security goal</a> covers one database copy without the key. Row counts and sizes stay visible. Watching live queries can reveal which rows belong together.</p>
      <a className="text-link" href="./guides.html#faq">Explore the guide FAQ <ArrowUpRightIcon aria-hidden="true" size={16}/></a>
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
          <a href="./guides.html#permissions">Try separate permissions in PostgreSQL</a>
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
          <a href="https://github.com/Warkanlock/senuelo/tree/main/docs/wiki">Wiki</a>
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
  const workflow = useWorkflow(example.field)
  const pickup = useRef<HTMLInputElement>(null)
  function runOrder() {
    if (pickup.current) pickup.current.checked = true
    workflow.run(fields[0],"hero")
  }
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <Navigation/>
    <main id="main" tabIndex={-1}>
      <Intro example={example} runOrder={runOrder}/>
      <div className="chapters">
        <UseCases example={example} workflow={workflow} pickup={pickup}/>
        <FieldExample example={example}/>
        <Install field={example.field} count={example.count} onSelect={example.continueExample}/>
        <Limits/>
      </div>
    </main>
    <Footer/>
  </div>
}
