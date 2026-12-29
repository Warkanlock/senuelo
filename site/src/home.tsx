import { useEffect, useState } from "react"
import { ArrowCounterClockwiseIcon, CheckIcon, DatabaseIcon,
  DeviceMobileIcon, EnvelopeSimpleIcon, LockKeyIcon, PlayIcon } from "@phosphor-icons/react/ssr"
import { preparePickup, type Pickup } from "./pickup-demo"
import { Surface } from "./stack"

const placeholder = Array.from({length:1024}, (_,i)=>(i*7+(i>>2)*3) % 4)

function TryDemo() {
  return <a className="try-pickup" href="#demo"><PlayIcon weight="fill" size={17} aria-hidden="true"/>Try the demo</a>
}

// The top plate is a visual cover, not an indication of where a value landed.
function RecordArt({order}:{order:Pickup | null}) {
  const texture = order?.texture ?? placeholder
  return <figure className="record-art">
    <svg viewBox="0 0 620 504" aria-hidden="true">
      <defs>
        <pattern id="grid" width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M6 3h1M18 9h1" stroke="#a6b9f0" strokeWidth="1.8" strokeLinecap="round"/>
        </pattern>
        <filter id="floor" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
      </defs>
      <path fill="url(#grid)" opacity=".65" d="M0 0H620V500H0Z"/>
      <g stroke="#a9bae3" strokeWidth=".9" fill="none">
        <path d="M0 22l620 310M0 380l620-310M0 200l600 300M620 256L132 500"/>
        <path d="M370 0v494M160 164v151M580 164v151M370 60L160 165l210 105 210-105Z" strokeDasharray="3 5"/>
      </g>
      <path d="M160 344l210-105 210 105-210 105Z" filter="url(#floor)" fill="#2d55d0" opacity=".22"/>
      <g transform="translate(370 165) scale(.91)" className="record-plates">
        {[3,2,1,0].map(index=>
          <g key={index} transform={`translate(0 ${index*57})`}>
            <Surface index={index} tones={texture.slice(index*256,(index+1)*256)}/>
          </g>)}
      </g>
      <g fill="none" stroke="#2143cc" strokeWidth="2">
        <path d="M135 323v-87l49-25" strokeDasharray="5 5"/>
        <circle cx="184" cy="211" r="5" fill="#fff"/>
      </g>
    </svg>
    <figcaption>
      <span><EnvelopeSimpleIcon size={21} aria-hidden="true"/>Pickup order</span>
      <span>Phone reference</span>
      <code>{order ? order.reference : "••••••••…••••••••"}</code>
    </figcaption>
  </figure>
}

function Intro({order}:{order:Pickup | null}) {
  return <section className="hero first-look" id="storage">
    <div>
      <h1>Use secrets without passing them around.</h1>
      <p>Support can retry a pickup text without seeing the customer’s number. Señuelo stores it by reference. The authorized worker recovers it at send time.</p>
      <div className="hero-action">
        <TryDemo/>
        <span>Alpha software for testing only.<br/>Awaiting independent review.</span>
      </div>
    </div>
    <RecordArt order={order}/>
  </section>
}

function Story() {
  return <section id="how" className="spread story">
    <div>
      <h2>Who needs the phone number?</h2>
      <p>Your SMS provider times out. If the job includes the customer’s number, anyone who can read the queue can see it. Queueing just the ID helps, but anyone exporting the orders table still gets the number if you store it there.</p>
    </div>
    <div>
      <h3>Store the number by reference</h3>
      <ol className="steps">
        <li><strong>At checkout</strong><p>Save a random reference on the order. In the same transaction, save the encrypted number in a separate table.</p></li>
        <li><strong>On retry</strong><p>Support queues the order ID. The reference stays on the order.</p></li>
        <li><strong>At send time</strong><p>Your app authorizes the worker. It uses its key, the reference and the order details to recover the number.</p></li>
      </ol>
    </div>
  </section>
}

type DemoProps = {order:Pickup|null, error:string, reset:()=>void}

function Demo({order,error,reset}:DemoProps) {
  const [number, show] = useState("")
  const [failure, setFailure] = useState(false)
  function retry() {
    if (number || error || failure) {
      show("")
      setFailure(false)
      reset()
      return
    }
    if (!order) return
    try {
      show(order.retry())
    } catch {
      setFailure(true)
    }
  }
  const message = error || (failure ? "The worker couldn’t open this record." : "")
  return <section id="demo" className="pickup-demo" aria-labelledby="try-title">
    <div className="demo-title">
      <h2 id="try-title">Retry a pickup text</h2>
      <p>This demo uses a fictional number. Everything runs in this tab. No texts go out.</p>
    </div>
    <div className="comparison">
      <div className="copy-view">
        <h3><DatabaseIcon aria-hidden="true"/>Database copy</h3>
        <dl>
          <div><dt>Reference on the order</dt><dd>{order ? order.reference : "Preparing…"}</dd></div>
          <div><dt>Encrypted record, excerpt</dt>
            <dd className="encrypted">{order?.excerpt.map((preview,i)=><span key={i}>{preview}</span>)}</dd>
          </div>
        </dl>
      </div>
      <div className="worker-view">
        <h3><DeviceMobileIcon aria-hidden="true"/>Authorized worker</h3>
        <dl>
          <div><dt>From the queue</dt><dd>Order ID only</dd></div>
          <div><dt>Pickup phone</dt>
            <dd className="destination" data-open={!!number} role="status">
              {number ? <><CheckIcon aria-hidden="true"/>{number}</> : <><LockKeyIcon aria-hidden="true"/>Waiting for retry</>}
            </dd>
          </div>
        </dl>
      </div>
    </div>
    <div className="retry">
      <button type="button" disabled={!order && !message} onClick={retry}>
        <ArrowCounterClockwiseIcon size={20} aria-hidden="true"/>{number || message ? "Reset demo" : "Retry by order ID"}
      </button>
      <p role="status">{message || (number ? "The worker recovered the number. The database copy stayed the same." :
        "The worker has the key. The database copy doesn’t.")}</p>
    </div>
    <noscript>Enable JavaScript to run the demo.</noscript>
  </section>
}

function Choose() {
  return <section className="spread choice" id="when">
    <div>
      <h2>When to store a secret by reference</h2>
      <p>Choose Señuelo when one part of a workflow needs the original value and the others can work with an ID. You’ll need to save both rows in one transaction and keep the key outside the database.</p>
      <p>If keeping the encrypted value on the order works for you, encrypting one column is simpler.</p>
    </div>
    <div>
      <h3>What a stolen database reveals</h3>
      <p>Assume someone copies the app’s tables without the keys or access to external services.</p>
      <table>
        <thead><tr><th scope="col">Approach</th><th scope="col">What’s in the copy</th></tr></thead>
        <tbody>
          <tr><th scope="row">Hashing</th><td>A hash. The worker can’t recover the number from it.</td></tr>
          <tr><th scope="row">Column encryption</th><td>The encrypted number on the order.</td></tr>
          <tr><th scope="row">Secrets manager</th><td>A secret name or ID if the value lives in the manager.</td></tr>
          <tr><th scope="row">Token vault</th><td>A token if the vault stores the number separately.</td></tr>
          <tr><th scope="row">Señuelo</th><td>A reference on the order and an encrypted record in another table.</td></tr>
        </tbody>
      </table>
    </div>
  </section>
}

function Limits() {
  return <section id="limits" className="spread boundaries">
    <div>
      <h2>What Señuelo doesn’t protect</h2>
      <p>A database copy still reveals row counts and public fields. Someone who takes over the worker can recover the numbers it has access to. Your app must authorize each request and keep the number out of logs and queues.</p>
      <p>We welcome independent review of the <a href="./spec/#threat-model">threat model</a> before production use.</p>
    </div>
    <div className="objections">
      <details>
        <summary>What do decoys add?</summary>
        <p>Señuelo encrypts the number alongside invented numbers. In a database copy without the key, no readable label identifies the real number. The worker reads the whole group and chooses locally. There’s no proven confidentiality gain over encrypting a single padded value with authenticated encryption.</p>
      </details>
      <details>
        <summary>Can someone tell which rows go together?</summary>
        <p>By default, one record groups all the encrypted values for a field. A shared table can store them in separate rows without a group ID. A query log can still show which rows the worker reads together. <a href="./explorer.html#value-rows">Compare the two layouts</a>.</p>
      </details>
      <details>
        <summary>Does a one-in-four guess reveal the number?</summary>
        <p>No. In this demo, one in four is the chance of guessing the real number’s position. Even a correct guess leaves the number encrypted.</p>
      </details>
      <details>
        <summary>Can I search by phone number?</summary>
        <p>No. Each save creates a new random reference, even for the same number. Find the order by ID first.</p>
      </details>
      <details>
        <summary>Can I use the reference on another order?</summary>
        <p>Changing the order ID changes which record the worker looks for. The worker won’t recover the number if you copy only the reference to another order.</p>
      </details>
      <details>
        <summary>How much does it cost?</summary>
        <p>The demo format uses about 1.25 KB per secret before database overhead. In a Rust benchmark, encrypting an email with decoys took a few microseconds longer than encrypting the email alone. That excludes database work, key setup and decoy generation. <a href="./explorer.html#workloads">See the measurements</a>.</p>
      </details>
    </div>
  </section>
}

function Start() {
  return <section className="spread start-here" id="start">
    <div>
      <h2>Run the pickup example</h2>
      <p>Save the <a href="./senuelo.mjs" download>JavaScript module</a> and the <a href="./example.mjs" download>pickup example</a> in one folder. Run <code>node example.mjs</code> with Node.js 22 or later.</p>
    </div>
    <div>
      <pre><code>{`const { reference, record } = seal(
  key, field, phone, decoys
)

const number = open(key, field, reference, record)`}</code></pre>
      <p>The full example prints a fictional number and uses a temporary key. <a href="./explorer.html#start">Browse all examples</a>.</p>
    </div>
  </section>
}

export function Home() {
  const [order, save] = useState<Pickup|null>(null)
  const [error, report] = useState("")
  function reset() {
    report("")
    try {
      save(preparePickup())
    } catch {
      save(null)
      report("Couldn’t prepare this order. Check that the page is running over HTTPS or localhost.")
    }
  }
  useEffect(reset, [])
  useEffect(()=>()=>order?.clear(),[order])
  return <div className="home">
    <a href="#main" className="skip">Skip to content</a>
    <header className="home-header">
      <div><a href="#top" className="brand"><img src="./senuelo.svg" width="34" height="34" alt=""/>Señuelo</a><span>Alpha</span></div>
      <nav aria-label="Sections">
        <a href="#how">How it works</a>
        <a href="#when">When to use it</a>
        <a href="#limits">Limits</a>
        <a href="#start">Get started</a>
      </nav>
    </header>
    <main id="main">
      <Intro order={order}/>
      <Story/>
      <Demo order={order} error={error} reset={reset}/>
      <Choose/>
      <Limits/>
      <Start/>
    </main>
    <footer id="access">
      <div className="maker">
        <a className="brand" href="#top"><img alt="" src="./senuelo.svg" width="28" height="28"/>Señuelo</a>
        <p>Built by <a href="https://github.com/Warkanlock">Ignacio Brasca</a></p>
      </div>
      <nav aria-label="Learn">
        <a href="./guides.html">Integration guides</a>
        <a href="./explorer.html">Record explorer</a>
        <a href="./explorer.html#benchmarks">Benchmarks</a>
      </nav>
      <nav aria-label="Project">
        <a href="./spec/">Specification</a>
        <a href="https://github.com/Warkanlock/senuelo">GitHub</a>
        <a href="./licenses.txt">Licenses</a>
      </nav>
      <p className="related">Testing how a worker handles a timeout? Simulate it with <a href="/datathor/">datathor</a>.</p>
    </footer>
  </div>
}
