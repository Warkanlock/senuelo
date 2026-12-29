import { useEffect, useRef } from "react"
import { Navigation } from "./navigation"
import { PageIndex } from "./home-index"
import { ArrowDownIcon, ArrowUpIcon, ArrowUpRightIcon, BookOpenIcon, CursorClickIcon, DatabaseIcon, IdentificationCardIcon, ReceiptIcon, TruckIcon } from "@phosphor-icons/react/ssr"
import { MarshBank } from "./marsh"
import { Ducks } from "./ducks"
import { HomeDemo } from "./home-demo"
import { Snippet } from "./snippet"

const install = "curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs"
declare const PHONE_EXAMPLE: string

function Intro() {
  return <section className="hero first-look" id="storage">
    <div>
      <span className="purpose"><DatabaseIcon size={18} aria-hidden="true"/>Database field encryption</span>
      <h1>Give attackers <br/>decoys, not data.</h1>
      <p>Your table keeps a random reference. Señuelo encrypts the real value alongside decoys in a separate record. A service with the key can recover it.</p>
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

function How() {
  return <section id="how" className="spread how">
    <div>
      <h2>Attackers know where to look.</h2>
      <p>Encrypt numbers in the <code>phone</code> column and they still travel with every copy of the table. Store a reference there and you can share the table without the numbers.</p>
      <ol aria-label="How Señuelo works">
        <li><h3>Swap</h3><p>Save a random reference in place of the number.</p></li>
        <li><h3>Hide</h3><p>Your app supplies fictional numbers as decoys. Señuelo puts the real number in a random position and encrypts each number separately. By default, one record holds them all.</p></li>
        <li><h3>Recover</h3><p>To send a text, your service uses the customer ID, the reference and its key to find the record. Señuelo checks every entry and returns the real number.</p></li>
      </ol>
    </div>
    <figure>
      <img src="./locations.svg" alt="The customer table holds a random reference. A separate table holds the encrypted number and its decoys. A service with the key uses both tables to recover the number."/>
      <figcaption>One database, two tables. The key stays with the service.</figcaption>
    </figure>
  </section>
}

function Demo() {
  return <section id="demo" aria-labelledby="try-title">
    <h2 id="try-title">See what a database copy reveals.</h2>
    <p>Try a fictional number or a short message. Only the app has the key. The database view shows the start and end of each encrypted entry and the reference.</p>
    <HomeDemo/>
    <a className="primary-link" href="#start">Install the module <ArrowDownIcon weight="bold" size={17} aria-hidden="true"/></a>
  </section>
}

function Benefit() {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(()=>{
    const el = heading.current!
    const motion = matchMedia("(prefers-reduced-motion: reduce)")
    const words = Array.from(el.querySelectorAll("span"))
    let frame = 0
    function update() {
      frame = 0
      const top = el.getBoundingClientRect().top
      const progress = (innerHeight * .95 - top) / (innerHeight * .34)
      words.forEach((word,i)=>word.classList.toggle("muted",!motion.matches && i >= progress * words.length))
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    motion.addEventListener("change",schedule)
    window.addEventListener("scroll",schedule,{passive:true})
    window.addEventListener("resize",schedule)
    return ()=>{
      cancelAnimationFrame(frame)
      motion.removeEventListener("change",schedule)
      window.removeEventListener("scroll",schedule)
      window.removeEventListener("resize",schedule)
    }
  },[])
  const line = (text:string)=>text.split(" ").map((word,index)=><span key={index}>{word} </span>)
  return <h2 className="benefit" ref={heading}>
    {line("Share the customer list.")}<br/>{line("Keep the phone numbers out.")}
  </h2>
}

function Fit() {
  return <section id="when">
    <Benefit/>
    <div className="spread fit">
      <div>
        <h3>Who needs the original value?</h3>
        <p>Use Señuelo when one service needs the value back and the rest can work with a reference. You can keep both tables in the same database. Keep the key elsewhere.</p>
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
      <p>A database copy shows record counts, sizes and any fields you leave in plain text. Assume someone can match the customer to the record. Without the key, no visible label identifies the real entry.</p>
      <p>The <a href="./spec/#84-limits">alpha specification</a> is open for independent review.</p>
    </div>
    <div className="objections">
      <details>
        <summary>If the value is encrypted, what do decoys add?</summary>
        <p>Each entry has the same size. Señuelo encrypts the label that tells your service which one to return. Even a correct guess leaves the entry encrypted. We make no claim that decoys protect the value better than encryption alone.</p>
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
    <main id="main">
      <Intro/>
      <div className="chapters">
        <PageIndex/>
        <div className="chapters-body">
          <How/>
          <Demo/>
          <Fit/>
          <Limits/>
          <Start/>
        </div>
      </div>
    </main>
    <Footer/>
  </div>
}
