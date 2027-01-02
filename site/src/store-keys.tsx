import { useEffect, useRef, useState } from "react"
import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { generateKey, openRowsV2, rowIdsV2, sealRowsV2 } from "./sdk"
import { Snippet } from "./snippet"
import { GuidePageLink, GuideSubheading, GuideTitle } from "./guide-title"

declare const BRANCH_EXAMPLE: string

const branches = {north:"billing@example.org",south:"accounts@example.org"}
type Branch = keyof typeof branches
const preview = BRANCH_EXAMPLE.slice(BRANCH_EXAMPLE.indexOf("function invoiceFor("),BRANCH_EXAMPLE.indexOf("\n\nconst rejected"))
const guard = preview.split("\n")[1].trim()

function store(branch:Branch, key:Uint8Array) {
  const field = "branch/"+branch+"/customer/42/billing-email"
  const decoys = ["orders@example.org","support@example.org","sales@example.org"]
  const {reference,rows} = sealRowsV2(key,field,branches[branch],decoys)
  const table = new Map(rows.map(row=>[row.id.join(","),row]))
  return (reader:Uint8Array)=>{
    const ids = rowIdsV2(reader,field,reference,decoys.length)
    const found = ids.flatMap(id=>table.get(id.join(",")) ?? [])
    return {
      rows:found.length,
      value:found.length===ids.length ? openRowsV2(reader,field,reference,decoys.length,found) : null
    }
  }
}

// Count calls at the store boundary. Hiding a returned value would still
// leave a database read on the denied job.
function testRouting(checked:boolean) {
  const north = generateKey()
  let south:Uint8Array|undefined
  try {
    south = generateKey()
    const keys = {north,south}
    const databases = {north:store("north",north),south:store("south",south)}
    function attempt(worker:Branch, requested:Branch, swap=false) {
      let lookups = 0
      function lookup(branch:Branch) {
        lookups++
        return databases[branch](swap ? keys.south : keys[branch])
      }
      const read = checked && worker!==requested ? null : lookup(requested)
      return {lookups,read}
    }
    const crossing = attempt("north","south")
    const own = attempt("north","north")
    const other = attempt("south","south")
    const swapped = attempt("north","north",true)
    if (own.read?.value!==branches.north || other.read?.value!==branches.south ||
        swapped.read?.value!==null || swapped.read.rows!==0 ||
        (checked ? crossing.lookups!==0 : crossing.read?.value!==branches.south)) {
      throw Error("Unexpected invoice result")
    }
    return {checked,crossing,own,other,swapped}
  } finally {
    north.fill(0)
    south?.fill(0)
  }
}

export function StoreKeys() {
  const [ready,enable] = useState(false)
  const [run,setRun] = useState<ReturnType<typeof testRouting>|null>()
  const result = useRef<HTMLDivElement>(null)
  useEffect(()=>enable(true),[])
  function test(checked:boolean) {
    try { setRun(testRouting(checked)) }
    catch { setRun(null) }
    requestAnimationFrame(()=>result.current?.scrollIntoView?.({block:"nearest"}))
  }
  return <section id="store-keys" tabIndex={-1} aria-labelledby="keys-title">
    <GuideTitle id="keys-title">Which customer 42 gets the invoice?</GuideTitle>
    <p className="guide-intro">Both branches have a customer 42. North’s worker gets a job for South. Will separate keys prevent a mix-up?</p>
    <div className="branch-test">
      <dl className="branch-input">
        <div><dt>Signed-in worker</dt><dd>North billing</dd></div>
        <div><dt>Incoming job</dt><dd><code>{'{"branch":"south","customer_id":42}'}</code></dd></div>
      </dl>
      {!run && <p>The app trusts the job to pick a database and key.</p>}
      <div ref={result} className="branch-outcome">
        <div role="status" aria-atomic="true" className="branch-result">
          {run===null && <p>Couldn’t run the test here. Try the SQLite example below.</p>}
          {run && (run.checked ? <>
            <strong>Stopped before lookup · {run.crossing.lookups} database reads</strong>
            <p>The worker rejected the South job before selecting a key. The North job still returns <code>{run.own.read?.value}</code>.</p>
          </> : <>
            <strong>North received South’s address · <code>{run.crossing.read?.value}</code></strong>
            <p>All {run.crossing.read?.rows} rows verified. South’s key matched South’s data. The application never checked whether North could request it.</p>
          </>)}
        </div>
        {run && <div className="branch-guard">
          <p>{run.checked ? "Applied before any lookup" : "Add this check before selecting the database or key"}</p>
          <code>{guard}</code>
        </div>}
        {ready && <div className="branch-actions">
          <button type="button" className="doc-action" onClick={()=>{
            if (run?.checked) setRun(undefined)
            else test(!!run)
          }}>{run?.checked ? "Reset exercise" : run ? "Check the branch and retry" : "Run the misrouted job"}</button>
          <span>Fictional data. No email is sent.</span>
        </div>}
      </div>
      <noscript><p>Using South’s database and South’s key returns South’s address. Reject the request before accessing either. The SQLite example below checks this rule.</p></noscript>
    </div>
    {run?.checked && <div className="branch-checks">
      <GuideSubheading>Check the other routes</GuideSubheading>
      <dl>
        <div><dt>North reads North</dt><dd>{run.own.read?.rows} rows · <code>{run.own.read?.value}</code></dd></div>
        <div><dt>South reads South</dt><dd>{run.other.read?.rows} rows · <code>{run.other.read?.value}</code></dd></div>
        <div><dt>North store with South’s key</dt><dd>{run.swapped.read?.rows} rows · No address</dd></div>
      </dl>
      <p>A wrong key fails during lookup. An unauthorized request should stop earlier. Never try the other branch’s key after a failed read.</p>
    </div>}
    <GuideSubheading>Where the check belongs</GuideSubheading>
    <p>Get the worker’s branch from its authenticated identity. Check permission for the invoice, then use trusted configuration to select the branch’s database, key and field context. Keep keys outside the databases.</p>
    <p>Finance needs neither key. It can add North’s $120 and South’s $80 for a total of <strong>$200</strong>. If North loses its key, <a href="#recovery">restore it from a prepared backup</a>.</p>
    <details className="implementation">
      <summary>Run the checks with SQLite</summary>
      <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./branches.mjs" download>branches.mjs</a> together. Run <code>node branches.mjs</code> with Node.js 22.13 or later for built-in SQLite support.</p>
      <p>The script creates two in-memory databases, checks that a denied job makes zero lookups and tests both key swaps. Expect the total and the two authorized addresses.</p>
      <Snippet label="branches.mjs" language="javascript" code={BRANCH_EXAMPLE} preview={preview}/>
    </details>
    <a className="plan-access" href="#independent-stores">Plan access for each branch <ArrowRightIcon aria-hidden="true" size={16}/></a>
    <GuidePageLink id="store-keys"/>
  </section>
}
