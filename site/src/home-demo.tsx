import { useEffect, useRef, useState } from "react"
import { DatabaseIcon, KeyIcon, TableIcon } from "@phosphor-icons/react/ssr"
import { add, customerPhone, describeValues, short, type Stored } from "./demo"
import { stillSaved, storeSample } from "./guide-session"
import { spawnDecoys } from "./sdk"

export const customerId = customerPhone.id
const policy = {profile:"phone", count:3} as const

type RowPreview = {id:string, entry:string}
export type CheckedRow = {id:string, input:string, original:boolean}
type Preview = {
  recovered:string, reference:string, rows:RowPreview[], checked:CheckedRow[]
}

function compare(value:string) {
  if (!value.trim()) return {error:"Enter a value to compare."}
  if (value.length > 253 || new TextEncoder().encode(value).length > 253) {
    return {error:"This value is too long. Try a shorter one."}
  }
  let saved:Stored|undefined
  try {
    const decoys = spawnDecoys(policy)
    saved = add(customerPhone,value,decoys)
    const {example,position} = saved
    const {ids,value:recovered} = example.readRows()
    if (recovered!==value) throw Error()

    const rows = example.rows.map(({id,slot})=>({id:short(id),entry:short(slot)}))
    if (new Set(rows.map(row=>row.id)).size!==rows.length) throw Error()
    const inputs = describeValues(decoys,value,position)
    const checked = example.rows.filter(({id})=>ids.includes(id)).map(({id})=>{
      const index = ids.indexOf(id)
      return {id:short(id),input:inputs[index].text,original:index===position}
    })
    return {saved,result:{recovered,reference:short(example.reference),rows,checked}}
  } catch {
    saved?.clear()
    return {error:"Your browser couldn't run the demo. Reload the page to try again."}
  }
}

export function useExample() {
  const [{value,result,error}, setExample] = useState<{
    value:string,result:Preview|null,error:string
  }>({value:customerPhone.value,result:null,error:""})
  const sample = useRef<Stored|null>(null)
  const status = useRef<"initial"|"edited"|"carried">("initial")
  const [handoffError,report] = useState("")
  function update(value:string,changed=true) {
    sample.current?.clear()
    const preview = compare(value)
    sample.current = preview.saved ?? null
    status.current = changed ? "edited" : "initial"
    report("")
    setExample({value,result:preview.result ?? null,error:preview.error ?? ""})
    return preview.result?.reference
  }
  useEffect(()=>{
    update(customerPhone.value,false)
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
    function resume(event:PageTransitionEvent) {
      if (event.persisted && status.current==="carried" && sample.current && !stillSaved(sample.current)) {
        update(customerPhone.value,false)
      }
    }
    document.addEventListener("click",continueInGuides)
    window.addEventListener("pageshow",resume)
    return ()=>{
      document.removeEventListener("click",continueInGuides)
      window.removeEventListener("pageshow",resume)
      sample.current?.clear()
    }
  },[])
  return {value, ready:!!result || !!error, result, error, handoffError, update}
}

export type Example = ReturnType<typeof useExample>

export function HomeDemo({value,ready,result,error,handoffError,update}:Example) {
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
        <h3 id="demo-export"><TableIcon size={22} aria-hidden="true"/>Customer export</h3>
        <dl>
          <dt>Phone reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>Customer ID</dt>
          <dd><code>{customerId}</code></dd>
        </dl>
        <small>Support can identify the customer. The phone number stays out of the export.</small>
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <h3 id="demo-copy"><DatabaseIcon size={22} aria-hidden="true"/>A copied database</h3>
        <dl>
          <dt>Customer {customerId} · Phone reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>Encrypted rows for both customers</dt>
          <dd className="encrypted">
            <ol>{result?.rows.map(({id,entry})=><li key={id}><code>{entry}</code></li>)}</ol>
          </dd>
        </dl>
        <small>References and rows shown shortened.</small>
      </div>
      <div role="region" aria-labelledby="demo-app">
        <h3 id="demo-app"><KeyIcon size={22} aria-hidden="true"/>Messaging service</h3>
        <p>Recovered with the key</p>
        <output className="recovered" htmlFor="demo-value" aria-live="off" dir="auto">{result?.recovered}</output>
        {result && <small>The service verified all {result.checked.length} rows for customer {customerId} before returning this value.</small>}
      </div>
    </div>
  </div>
}
