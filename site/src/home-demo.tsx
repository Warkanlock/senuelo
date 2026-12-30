import { useEffect, useRef, useState } from "react"
import { DatabaseIcon, KeyIcon, TableIcon } from "@phosphor-icons/react/ssr"
import { add, customerPhone, describeValues, fields, rowName, sampleDecoys, short, type Field, type Stored } from "./demo"
import { loadSession, storeSample } from "./guide-session"
import { spawnDecoys } from "./sdk"

type RowPreview = {id:string, entry:string}
export type CheckedRow = {id:string, input:string, original:boolean}
type Preview = {
  field:Field, recovered:string, reference:string, rows:RowPreview[], checked:CheckedRow[]
}

// Read the same rows for both a new write and a returning guide sample.
// Match the full IDs before shortening them for display.
function preview({field,example,decoys,position}:Stored):Preview {
  const {ids,value:recovered} = example.readRows()
  const inputs = describeValues(decoys,recovered,position)
  const requested = new Map(ids.map((id,index)=>[id,index]))
  const checked:CheckedRow[] = []
  const rows = example.rows.map(({id,slot})=>{
    const index = requested.get(id)
    if (index!==undefined) checked.push({id:short(id),input:inputs[index].text,original:index===position})
    return {id:short(id),entry:short(slot)}
  })
  if (new Set(rows.map(row=>row.id)).size!==rows.length) throw Error()
  return {field,recovered,reference:short(example.reference),rows,checked}
}

type Policy = {field:Field,count:number}
const initial:Policy = {field:customerPhone,count:3}
const failure = "Your browser couldn't run the demo. Reload the page to try again."

export function useExample() {
  const [{value,field,count,result,error}, setExample] = useState<Policy & {
    value:string,result:Preview|null,error:string
  }>({...initial,value:customerPhone.value,result:null,error:""})
  const sample = useRef<Stored|null>(null)
  const status = useRef<"initial"|"edited"|"carried">("initial")
  const [handoffError,report] = useState("")

  function display(saved:Stored|null,policy:Policy,input:string,error="") {
    sample.current?.clear()
    sample.current = null
    report("")
    let result:Preview|null = null
    if (saved) {
      try {
        result = preview(saved)
        if (input && result.recovered!==input) throw Error()
        sample.current = saved
      } catch {
        saved.clear()
        result = null
        error = failure
      }
    }
    setExample({...policy,value:result?.recovered ?? input,result,error})
    return result?.reference
  }

  function write(value:string,policy:Policy) {
    if (!value.trim()) return display(null,policy,value,"Enter a value to compare.")
    if (value.length>253 || new TextEncoder().encode(value).length>253) {
      return display(null,policy,value,"This value is too long. Try a shorter one.")
    }
    try {
      const {field,count} = policy
      const decoys = field===customerPhone ? spawnDecoys({profile:"phone",count}) : sampleDecoys(field,count)
      return display(add(field,value,decoys),policy,value)
    } catch {
      return display(null,policy,value,failure)
    }
  }

  function update(value:string) {
    status.current = "edited"
    return write(value,{field,count})
  }

  useEffect(()=>{
    function resume() {
      let previous
      try { previous = loadSession() } catch { /* Storage can be unavailable or invalid. */ }
      if (previous?.saved) {
        status.current = "carried"
        display(previous.saved,{field:previous.saved.field,count:previous.count},"")
      } else if (previous) {
        // A draft has no application reference yet. Seal it once, then reuse
        // both records on subsequent refreshes and trips through the guides.
        status.current = "edited"
        write(previous.draft,{field:fields[previous.field],count:previous.count})
        if (sample.current) {
          try {
            storeSample(sample.current)
            status.current = "carried"
          } catch {
            report("This tab couldn’t save the reference. Refreshing may change it.")
          }
        }
      } else if (!sample.current || status.current==="carried") {
        status.current = "initial"
        write(customerPhone.value,initial)
      }
    }
    resume()
    // Explicitly continue the default example, or follow any guide link after editing it.
    function continueInGuides(event:MouseEvent) {
      if (!sample.current || event.defaultPrevented || event.button!==0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="./guides.html"]')
      if (!link || link.target || (status.current!=="edited" && !link.hasAttribute("data-continue"))) return
      try {
        storeSample(sample.current)
        status.current = "carried"
      } catch {
        event.preventDefault()
        status.current = "initial"
        report("This tab couldn’t save the sample. Allow site storage and try again.")
        document.getElementById("demo-value")?.focus()
      }
    }
    function back(event:PageTransitionEvent) {
      if (event.persisted) resume()
    }
    document.addEventListener("click",continueInGuides)
    window.addEventListener("pageshow",back)
    return ()=>{
      document.removeEventListener("click",continueInGuides)
      window.removeEventListener("pageshow",back)
      sample.current?.clear()
    }
  },[])
  return {value,field,count,ready:!!result || !!error,result,error,handoffError,update}
}

export type Example = ReturnType<typeof useExample>

export function HomeDemo({value,field,ready,result,error,handoffError,update}:Example) {
  const row = rowName(field)
  const label = field===customerPhone ? "Phone" : field.name
  const shared = result?.rows.length ?? 0
  return <div className="home-demo">
    <div className="demo-input">
      <label htmlFor="demo-value">Try a value</label>
      <input id="demo-value" type="text" value={value} disabled={!ready}
        autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error}
        aria-describedby="demo-status demo-privacy" onChange={e=>update(e.target.value)}/>
      <p className="demo-privacy" id="demo-privacy">Your value stays in this tab.</p>
      <p className="demo-status" id="demo-status" role="status">{error || (handoffError &&
        <>{handoffError} <a href="./guides.html">Open guides without this sample</a>.</>)}</p>
      <noscript>Support sees a reference. A database copy adds encrypted rows. The messaging service checks all four rows with its key to recover the number. The demo needs JavaScript. <a href="./guides.html#why-decoys">Read the walkthrough</a>.</noscript>
    </div>
    <div className="demo-panels">
      <div role="region" aria-labelledby="demo-export">
        <h3 id="demo-export"><TableIcon size={22} aria-hidden="true"/>{row} export</h3>
        <dl>
          <dt>{label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{row} ID</dt>
          <dd><code>{field.id}</code></dd>
        </dl>
        <small>{field===customerPhone ? "Support can identify the customer. The phone number stays out of the export." :
          "The export includes the ID and reference. The protected value stays out of it."}</small>
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <h3 id="demo-copy"><DatabaseIcon size={22} aria-hidden="true"/>A copied database</h3>
        <dl>
          <dt>{row} {field.id} · {label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{field===customerPhone ? "Encrypted rows for both customers" : shared+" encrypted rows in the shared table"}</dt>
          <dd className="encrypted">
            <ol tabIndex={shared>8 ? 0 : undefined} aria-label="Encrypted rows">{result?.rows.map(({id,entry})=><li key={id}><code>{entry}</code></li>)}</ol>
          </dd>
        </dl>
        <small>References and rows shown shortened.</small>
      </div>
      <div role="region" aria-labelledby="demo-app">
        <h3 id="demo-app"><KeyIcon size={22} aria-hidden="true"/>{field.worker}</h3>
        <p>Recovered with the key</p>
        <output className="recovered" htmlFor="demo-value" aria-live="off" dir="auto">{result?.recovered}</output>
        {result && <small>The service verified all {result.checked.length} rows for {row.toLowerCase()} {field.id} before returning this value.</small>}
      </div>
    </div>
  </div>
}
