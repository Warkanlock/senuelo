import { useRef, useState } from "react"
import {
  ArrowRightIcon, CaretDownIcon, DatabaseIcon, IdentificationCardIcon, MagnifyingGlassIcon,
  PackageIcon, PaperPlaneTiltIcon, TerminalWindowIcon, XIcon
} from "@phosphor-icons/react/ssr"

const groups = {
  Messages: PaperPlaneTiltIcon,
  Fulfillment: PackageIcon,
  Identity: IdentificationCardIcon,
  Engineering: TerminalWindowIcon,
  Reporting: DatabaseIcon
}

const examples = {
  phone: ["Try the pickup workflow", "#workflow-order"],
  email: ["Try the email workflow", "#workflow-alert"],
  member: ["Try the member check", "#workflow-member"],
  token: ["Try the deployment workflow", "#workflow-deploy"],
  supplier: ["Try a supplier payment", "#workflow-supplier"],
  rotation: ["Try credential rotation", "#workflow-integration"],
  locker: ["Run the locker example", "#locker-example"],
  billing: ["See the billing example", "#uses"],
  field: ["Store a field by reference", "#storage"],
  sources: ["Test a misrouted invoice", "#store-keys"],
  recovery: ["Restore with two custodians", "#recovery"]
}

type Scenario = {
  group:keyof typeof groups, title:string, field:string,
  story:string, example:keyof typeof examples, terms?:string
}

// Only these public descriptions are searchable. Input never queries stored fields.
const scenarios: Scenario[] = [
  {
    group:"Messages", title:"Retry a pickup text", field:"Phone number", example:"phone",
    story:"Support queues the order ID. The notification worker recovers the number when it sends the text. Failed jobs can stay in the queue without a customer phone list.",
    terms:"sms mobile contact delivery alerts support pii"
  },
  {
    group:"Fulfillment", title:"Reprint a shipping label", field:"Delivery address", example:"field",
    story:"Warehouse staff see a shipment ID and packing list. The label service retrieves the address for printing. The printer and carrier still receive it.",
    terms:"postal home street logistics ecommerce shipping parcel pii"
  },
  {
    group:"Engineering", title:"Retry a deployment", field:"API token", example:"token",
    story:"Engineers retry by deployment ID. The runner retrieves the token just before calling the provider. Keep the token out of job history and build logs.",
    terms:"ci cd pipeline developer credentials api key secret devops"
  },
  {
    group:"Identity", title:"Check benefits eligibility", field:"Member number", example:"member",
    story:"An analyst tracks claims by internal ID. The eligibility service retrieves the member number when it checks coverage with the provider.",
    terms:"benefits claims insurance identity card member id membership"
  },
  {
    group:"Reporting", title:"Limit access by branch", field:"Billing email", example:"sources",
    story:"North and South both have a customer 42. A South invoice lands on North’s queue. Check the worker’s permission before selecting a database and key. Finance can still total sales without either key.",
    terms:"multi tenant sqlite postgres postgresql multiple distributed databases data sources independent keys key management key distribution analytics export invoices"
  },
  {
    group:"Engineering", title:"Restore a lost branch key", field:"Master key", example:"recovery",
    story:"North loses its billing key and one backup store goes offline. Two custodians can restore the key so North can resend the invoice to the address it already holds.",
    terms:"disaster recovery backup Shamir secret sharing polynomial interpolation redundant points lost key threshold quorum 2 of 3 split keys distributed databases SQLite"
  },
  {
    group:"Messages", title:"Resend a receipt", field:"Email address", example:"billing",
    story:"Support requests a copy by invoice ID. The mail worker retrieves the billing email. Accounting can still export invoices and totals without customer emails.",
    terms:"payments orders contact billing ecommerce pii"
  },
  {
    group:"Messages", title:"Send appointment reminders", field:"Phone number", example:"phone",
    story:"A scheduler queues an appointment ID and a send time. The reminder service resolves the number only when the message is due.",
    terms:"sms clinic booking healthcare mobile calendar"
  },
  {
    group:"Messages", title:"Schedule a callback", field:"Callback number", example:"phone",
    story:"A support queue holds the ticket ID and time window. The dialer reads the phone number when it connects the call.",
    terms:"customer service call center support crm contact telephone"
  },
  {
    group:"Fulfillment", title:"Open a parcel locker", field:"Locker code", example:"locker",
    story:"The kiosk submits a pickup ID. The locker controller checks permission and retrieves the assigned compartment code. Inventory reports only need parcel counts.",
    terms:"package collection logistics pickup storage"
  },
  {
    group:"Fulfillment", title:"Reissue a ticket", field:"Seat assignment", example:"field",
    story:"Support can track a booking by ID and event. The ticket service retrieves the assigned seat when it creates a replacement. Decoys never reserve seats.",
    terms:"venue event reservation travel booking"
  },
  {
    group:"Fulfillment", title:"Arrange a warranty repair", field:"Device serial number", example:"field",
    story:"The help desk tracks repair IDs and status. Only the repair service needs the serial number to file the claim with the manufacturer.",
    terms:"electronics hardware returns support it assets"
  },
  {
    group:"Identity", title:"Verify a professional license", field:"License number", example:"member",
    story:"A review team tracks application IDs and outcomes. The registry worker retrieves the license number to request a status check.",
    terms:"identity id credential certification registration verification"
  },
  {
    group:"Identity", title:"Issue visitor badges", field:"Visitor name", example:"field",
    story:"Facilities staff can count expected visits by site and time. The badge printer retrieves a name by appointment ID at check-in.",
    terms:"access control office identity pii"
  },
  {
    group:"Identity", title:"Validate a parking permit", field:"License plate", example:"field",
    story:"A gate reads a permit ID. The verification service retrieves the expected plate for comparison. Searching all permits by plate would require a separate index.",
    terms:"vehicle registration parking transport car"
  },
  {
    group:"Engineering", title:"Deliver a webhook", field:"Callback URL", example:"field",
    story:"A retry job carries an event ID and destination ID. The sender retrieves the URL, validates the destination and sends the event. Check the field length before storing long URLs.",
    terms:"endpoint integration api notification queue"
  },
  {
    group:"Engineering", title:"Sync a customer account", field:"Partner ID", example:"field",
    story:"An application queues its internal account ID. The connector retrieves the partner identifier when it syncs the account. Internal event logs can omit the external ID.",
    terms:"crm api saas vendor integration connector data pipeline"
  },
  {
    group:"Engineering", title:"Route a build to a private registry", field:"Registry token", example:"token",
    story:"Build metadata includes a release ID. The publishing worker retrieves the credential only for the upload. A secret manager can be simpler for one shared credential.",
    terms:"ci cd docker package api token secret developer"
  },
  {
    group:"Reporting", title:"Export donations", field:"Donor email", example:"email",
    story:"Analysts receive donation IDs, dates and amounts. The receipt service retrieves the email to send a confirmation. Other fields in the export can still identify a donor.",
    terms:"nonprofit fundraising pii csv analytics reporting"
  },
  {
    group:"Reporting", title:"Issue a supplier payment", field:"Account number", example:"supplier",
    story:"Finance approves an invoice by supplier ID and amount. The payment service retrieves the account number after approval.",
    terms:"bank accounts accounts payable finance transfer invoice payment supplier vendor"
  },
  {
    group:"Engineering", title:"Rotate deployment credentials", field:"Integration token", example:"rotation",
    story:"A job carries the integration ID. The rotation worker retrieves the current API token before requesting a replacement.",
    terms:"credentials rotation deploy engineering key management secrets"
  },
  {
    group:"Reporting", title:"Reconcile payouts", field:"Payout account ID", example:"field",
    story:"Finance matches payment IDs and amounts. The payout service retrieves the provider’s account identifier only when it submits a transfer.",
    terms:"payroll payments banking finance settlement transaction"
  },
  {
    group:"Reporting", title:"Track equipment loans", field:"Borrower ID", example:"member",
    story:"Inventory reports show equipment IDs and due dates. The returns service resolves the borrower number only when an item is overdue.",
    terms:"library rental lending member assets inventory"
  }
]

function normalize(value:string) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/e-mail/g,"email")
    .replace(/\b(email|phone|number|token|database|key|invoice|message|id|code|credential|job|customer|label|receipt|report|source)s\b/g,"$1")
    .replace(/addresses/g,"address").replace(/[^\p{L}\p{N}]+/gu," ").trim()
}

const directory = scenarios.map(item=>({
  ...item, description:normalize([item.group,item.title,item.field,item.story,item.terms].join(" "))
}))

export function CaseFinder() {
  const input = useRef<HTMLInputElement>(null)
  const [query,setQuery] = useState("")
  const [group,setGroup] = useState("")
  const words = normalize(query).split(" ").filter(Boolean)
  const matches = directory.filter(item=>
    (!group || item.group===group) && words.every(word=>item.description.includes(word))
  )
  function clear() {
    setQuery("")
    setGroup("")
    input.current?.focus()
  }
  return <section id="when" tabIndex={-1} aria-labelledby="cases-title">
    <div className="case-layout">
      <div>
        <h2 id="cases-title">What do you need to protect?</h2>
        <p>Explore 23 scenarios. Each links to a related example. The six runnable workflows on the <a href="./lab.html#when">field explorer</a> include browser and Node.js checks.</p>
      </div>
      <div className="case-directory">
        <div role="search" aria-label="Use cases" className="case-search">
          <div>
            <MagnifyingGlassIcon size={21} aria-hidden="true"/>
            <input ref={input} type="search" autoComplete="off" spellCheck={false}
              aria-label="Search use cases" placeholder="Search by task or field"
              value={query} onChange={e=>setQuery(e.target.value)}
              onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();clear()}}}/>
            {query && <button type="button" aria-label="Clear search" onClick={()=>{setQuery("");input.current?.focus()}}>
              <XIcon size={18} aria-hidden="true"/>
            </button>}
          </div>
          <select aria-label="Filter by task" value={group} onChange={e=>setGroup(e.target.value)}>
            <option value="">All tasks</option>
            {Object.keys(groups).map(name=><option key={name}>{name}</option>)}
          </select>
        </div>
        <p className="case-count" role="status" aria-atomic="true">
          {matches.length===1 ? "1 use case" : matches.length+" use cases"}
        </p>
        <div id="case-results" className="case-results">
          {matches.map(({group,title,field,story,example})=>{
            const Icon = groups[group]
            const [action,href] = examples[example]
            return <details key={title}>
              <summary>
                <Icon aria-hidden="true"/><strong>{title}</strong><span>{field}</span><CaretDownIcon aria-hidden="true"/>
              </summary>
              <p>{story}</p>
              <a href={href}>{action} <ArrowRightIcon aria-hidden="true" size={16}/></a>
            </details>
          })}
          {!matches.length && <div className="case-empty">
            <p>No matches. Try “phone”, “shipping” or “invoice”.</p>
            <button type="button" onClick={clear}>Reset search and filters</button>
          </div>}
        </div>
      </div>
    </div>
  </section>
}
