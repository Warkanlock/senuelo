import { useEffect, useRef, useState } from "react"
import { DatabaseIcon, KeyIcon, TableIcon } from "@phosphor-icons/react/ssr"
import { add, customerPhone, demoDecoys, describeValues, fields, rowName, short, type Field, type Stored } from "./demo"
import { loadSession, storeSample } from "./guide-session"

type RowPreview = {id:string, entry:string}
export type CheckedRow = RowPreview & {input:string, original:boolean}
export type Preview = {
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
    const row = {id:short(id),entry:short(slot)}
    const index = requested.get(id)
    if (index!==undefined) checked.push({...row,input:inputs[index].text,original:index===position})
    return row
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

  const [playback,setPlayback] = useState<Preview|null>(null)

  function play() {
    if (!sample.current) return
    try {
      // Re-read the existing rows. Playback never seals a new sample.
      setPlayback(preview(sample.current))
    } catch {
      display(null,{field,count},value,failure)
    }
  }

  function display(saved:Stored|null,policy:Policy,input:string,error="") {
    sample.current?.clear()
    sample.current = null
    report("")
    setPlayback(null)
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

  function write(value:string,policy:Policy,variations?:readonly string[]) {
    if (!value.trim()) return display(null,policy,value,"Enter a value to compare.")
    if (value.length>253 || new TextEncoder().encode(value).length>253) {
      return display(null,policy,value,"This value is too long. Try a shorter one.")
    }
    try {
      const {field,count} = policy
      const decoys = variations ?? demoDecoys(field,value,count)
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
        write(previous.draft,{field:fields[previous.field],count:previous.count},previous.variations)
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
  return {value,field,count,ready:!!result || !!error,result,error,handoffError,update,play,playback,close:()=>setPlayback(null)}
}

export type Example = ReturnType<typeof useExample>

function ReadExplanation({result}:{result:Preview}) {
  const {field,checked,rows,reference} = result
  const [open,setOpen] = useState(false)
  return <details className="demo-read" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>See how the key finds your value</summary>
    <p>The reference <code>{reference}</code> is a random code. There’s no hidden message to decode.</p>
    <p>The service knows to look for one value and {checked.length-1} {checked.length===2?"decoy":"decoys"}. It combines the reference, {rowName(field).toLowerCase()} ID and field name with its secret key to calculate {checked.length} row IDs.</p>
    <p>It fetches those {checked.length} rows out of {rows.length}, checks them and decrypts them. Now it can read the labels.</p>
    {open && <ol aria-label="Rows opened by the service" tabIndex={checked.length>6 ? 0 : undefined}>
      {checked.map(({id,entry,input,original})=><li key={id} data-returned={original}>
        <code>{entry}</code><span aria-hidden="true">→</span><code dir="auto">{input}</code>
        <strong>{original ? "Return this value" : "Skip decoy"}</strong>
      </li>)}
    </ol>}
    <p>Every decoy has to pass the same checks as your value. If any row is missing or changed, the service returns nothing.</p>
  </details>
}

export function HomeDemo({value,field,count,ready,result,error,handoffError,update,play}:Example) {
  const row = rowName(field)
  const custom = value!==field.value
  const label = custom ? "Value" : field===customerPhone ? "Phone" : field.name
  const shared = result?.rows.length ?? 0
  const decoys = result?.checked.filter(item=>!item.original) ?? []
  return <div className="home-demo">
    <div className="demo-input">
      <label htmlFor="demo-value">Try a value</label>
      <input id="demo-value" type="text" value={value} disabled={!ready}
        autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error}
        aria-describedby="demo-status demo-privacy" onChange={e=>update(e.target.value)}/>
      {result && <button type="button" className="primary-link" aria-haspopup="dialog" onClick={play}>
        <KeyIcon size={18} aria-hidden="true"/>Use the key
      </button>}
      <p className="demo-privacy" id="demo-privacy">Your value stays in this tab.</p>
      <p className="demo-status" id="demo-status" role="status">{error || (handoffError &&
        <>{handoffError} <a href="./guides.html">Open guides without this sample</a>.</>)}</p>
      <noscript>Support sees a reference. A database copy adds encrypted rows. The messaging service checks all four rows with its key to recover the number. The demo needs JavaScript. <a href="./guides.html#why-decoys">Read the walkthrough</a>.</noscript>
    </div>
    {result && <div className="demo-decoys">
      <strong>{count} {count===1?"decoy":"decoys"} before encryption</strong>
      {decoys.slice(0,3).map(item=><code key={item.id} dir="auto">{item.input}</code>)}
      {count>3 && <span>+{count-3} more</span>}
      {custom && <small>This demo can reuse part of your text so you can follow each decoy. The library generates decoys independently.</small>}
    </div>}
    <div className="demo-panels">
      <div role="region" aria-labelledby="demo-export">
        <h3 id="demo-export"><TableIcon size={22} aria-hidden="true"/>{row} export</h3>
        <dl>
          <dt>{label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{row} ID</dt>
          <dd><code>{field.id}</code></dd>
        </dl>
        <small>The export keeps this code in place of your value. The key stays with the service.</small>
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <h3 id="demo-copy"><DatabaseIcon size={22} aria-hidden="true"/>A copied database</h3>
        <dl>
          <dt>{row} {field.id} · {label} reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>{shared} encrypted rows for two {row.toLowerCase()}s</dt>
          <dd className="encrypted">
            <ol tabIndex={shared>8 ? 0 : undefined} aria-label="Encrypted rows">{result?.rows.map(({id,entry})=><li key={id}><code>{entry}</code></li>)}</ol>
          </dd>
        </dl>
        <small>One row holds your value. The copy hides which one. All codes are shortened here.</small>
      </div>
      <div role="region" aria-labelledby="demo-app">
        <h3 id="demo-app"><KeyIcon size={22} aria-hidden="true"/>{field.worker}</h3>
        <p>Returned to your app</p>
        <output className="recovered" htmlFor="demo-value" aria-live="off" dir="auto">{result?.recovered}</output>
        {result && <small>Using the reference and its key, the service verified all {result.checked.length} rows for {row.toLowerCase()} {field.id}. It returned the value labeled real.</small>}
      </div>
    </div>
    {result && <ReadExplanation result={result}/>}
  </div>
}
