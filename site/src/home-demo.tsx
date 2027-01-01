import { useEffect, useRef, useState } from "react"
import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr"
import { focusPlayback, KeyButton, KeyPlayback, usePlayback } from "./key-playback"
import { add, contextFor, demoDecoys, resizeSample, describeValues, fields, rowName, short, type Field, type Stored, type Opened } from "./demo"
import { DecoyCount } from "./decoy-count"
import { SamplePond } from "./sample-pond"
import { clearSession, loadSession, storeSample } from "./guide-session"

type RowPreview = {id:string, entry:string}
export type CheckedRow = RowPreview & {index:number, input:string, original:boolean}
export type StoredView = {sample:Stored["sample"], field:Field, reference:string, rows:RowPreview[], decoys:readonly string[]}
export type Preview = StoredView & {opened:Opened, recovered:string, checked:CheckedRow[]}

function storedView({field,example,decoys,sample}:Stored):StoredView {
  const rows = example.rows.map(({id,slot})=>({id:short(id),entry:short(slot)}))
  if (new Set(rows.map(row=>row.id)).size!==rows.length) throw Error()
  return {field,sample,reference:short(example.reference),rows,decoys}
}

// Read the same rows for both a new write and a returning guide sample.
// Match full IDs, even though the visible row codes are shortened.
function read({example,decoys,position}:Stored,view:StoredView):Preview {
  const {ids,value:recovered} = example.readRows()
  const inputs = describeValues(decoys,recovered,position)
  const requested = new Map(ids.map((id,index)=>[id,index]))
  const checked:CheckedRow[] = []
  example.rows.forEach(({id},i)=>{
    const index = requested.get(id)
    if (index!==undefined) checked.push({...view.rows[i],index,input:inputs[index].text,original:index===position})
  })
  return {...view,recovered,checked,opened:{value:recovered,position,candidates:inputs}}
}

type Policy = {field:Field,count:number}
const initial:Policy = {field:fields[0],count:3}
const failure = "Your browser couldn’t run the demo. Reload the page to try again."

export function useExample() {
  const [{value,field,count,result,error}, setExample] = useState<Policy & {
    value:string,result:StoredView|null,error:string
  }>({...initial,value:initial.field.value,result:null,error:""})
  const sample = useRef<Stored|null>(null)
  const status = useRef<"initial"|"edited"|"carried">("initial")
  const [notice,report] = useState<React.ReactNode>("")

  const playback = usePlayback()

  function play() {
    if (!sample.current || !result) return
    try {
      const verified = read(sample.current,result)
      if (verified.recovered!==value) throw Error()
      playback.showResult(verified)
      return verified.opened.position
    } catch {
      display(null,{field,count},value,failure)
    }
  }

  function display(saved:Stored|null,policy:Policy,input:string,error="",selected=0) {
    sample.current?.clear()
    sample.current = null
    report("")
    playback.reset(selected)
    let result:StoredView|null = null
    if (saved) {
      try {
        // A restored guide sample needs its input back, but remains locked here.
        if (!input) {
          const {opened} = saved.read()
          if (!opened) throw Error()
          input = opened.value
        }
        result = storedView(saved)
        sample.current = saved
      } catch {
        saved.clear()
        result = null
        error = failure
      }
    }
    setExample({...policy,value:input,result,error})
    return result?.reference
  }

  function write(value:string,policy:Policy,variations?:readonly string[]) {
    if (!value.trim()) return display(null,policy,value,"Enter a value to start.")
    if (value.length>253) {
      return display(null,policy,value,"Shorten the value to 253 UTF-8 bytes or fewer.")
    }
    const bytes = new TextEncoder().encode(value).length
    if (bytes>253) return display(null,policy,value,`This value uses ${bytes} UTF-8 bytes. Shorten it to 253 bytes or fewer.`)
    try {
      const {field,count} = policy
      const decoys = variations ?? demoDecoys(field,value,count)
      return display(add(field,value,decoys),policy,value)
    } catch {
      return display(null,policy,value,failure)
    }
  }

  // Keep the existing write across a reload before the reader opens Guides.
  // Switching languages on a carried sample must leave its guide stage alone.
  function continueExample() {
    if (!sample.current || status.current==="carried") return
    try {
      storeSample(sample.current)
      status.current = "carried"
    } catch {
      // Leave the tabs usable. An explicit handoff can retry the write.
      report("This tab couldn’t save the sample. Refreshing may change it.")
    }
  }

  function changeCount(next:number,retained?:readonly string[]) {
    const saved = sample.current
    if (!saved || next===count || !Number.isInteger(next) || next<1 || next>255) return
    let resized:Stored
    try {
      resized = resizeSample(saved,next,retained)
    } catch {
      report("The count couldn’t change. Your saved sample is unchanged.")
      return
    }
    status.current = "edited"
    if (display(resized,{field,count:next},value,undefined,next)) continueExample()
  }

  function choose(next:Field) {
    status.current = "edited"
    // Returning to the selected case must not replace an edited sample.
    if (next!==field) write(next.value,{field:next,count})
  }

  function update(value:string) {
    status.current = "edited"
    return write(value,{field,count})
  }

  function resetSample() {
    status.current = "initial"
    write(initial.field.value,initial)
    if (!clearSession()) report("The demo reset, but this tab couldn’t clear its saved sample. Close the tab to discard it.")
    document.getElementById("demo-value")?.focus()
  }

  useEffect(()=>{
    function resume() {
      let previous
      try { previous = loadSession() } catch {
        status.current = "initial"
        write(initial.field.value,initial)
        report(clearSession() ? "The saved sample was invalid. The pickup example is ready." :
          "Tab storage is unavailable. You can still recover a value here.")
        return
      }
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
        write(initial.field.value,initial)
      }
    }
    resume()
    // Explicitly continue the default example, or follow any guide link after editing it.
    function continueInGuides(event:MouseEvent) {
      if (!sample.current || event.defaultPrevented || event.button!==0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="./guides.html"]')
      if (!link || link.target || link.hasAttribute("data-skip-sample") ||
          (status.current!=="edited" && !link.hasAttribute("data-continue"))) return
      try {
        storeSample(sample.current)
        status.current = "carried"
      } catch {
        event.preventDefault()
        report(<>This tab couldn’t save the sample. Allow site storage and try again. <a href="./guides.html" data-skip-sample>Open guides without this sample</a>.</>)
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
  return {value,field,count,ready:!!result || !!error,result,error,notice,update,choose,changeCount,continueExample,resetSample,play,playback}
}

export type Example = ReturnType<typeof useExample>

function ReadExplanation({result}:{result:Preview}) {
  const {field,checked,rows,reference} = result
  const [open,setOpen] = useState(false)
  return <details className="demo-read" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>See how the key finds your value</summary>
    <p>The reference <code>{reference}</code> is a random code. There’s no hidden message to decode.</p>
    <p>The {field.worker.toLowerCase()} reads it from <code>{field.column}</code> for {rowName(field).toLowerCase()} {field.id}. It combines its key, the reference and the field name <code>{contextFor(field,field.id)}</code> to derive a lookup token.</p>
    <p>The service uses a separate address key, the token and the count of {checked.length-1} {checked.length===2?"decoy":"decoys"} to calculate {checked.length} row IDs, one per position.</p>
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

export function HomeDemo(example:Example & {children:React.ReactNode}) {
  const {value,field,ready,result,error,notice,update,playback} = example
  const stage = playback.step<0 ? "field" : playback.step<2 ? "stored" : "lookup"
  const opened = stage==="lookup" ? playback.read?.opened : undefined
  const custom = value!==field.value
  return <div className="home-demo">
    <div className="demo-input">
      {example.children}
      <div className="demo-value">
        <label htmlFor="demo-value">{field.name}</label>
        <input id="demo-value" name="demo-value" type="text" value={value} disabled={!ready} dir="auto"
          placeholder={field.value} enterKeyHint="go"
          autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error}
          aria-describedby="demo-status demo-privacy" onChange={e=>update(e.target.value)}
          onKeyDown={e=>{
            if (e.key!=="Enter" || e.nativeEvent.isComposing || !result) return
            e.preventDefault()
            example.play()
            focusPlayback()
          }}/>
      </div>
      {result && <div className="demo-count">
        <label htmlFor="decoy-count">Decoys</label>
        <DecoyCount count={example.count} decoys={result.decoys} changeCount={example.changeCount}/>
      </div>}
      <KeyButton example={example}/>
      {result && <a className="text-link" data-continue href="./guides.html#flow" aria-describedby="carry-note">
        Continue in guides <ArrowUpRightIcon size={16} aria-hidden="true"/>
      </a>}
      <p className="demo-privacy" id="demo-privacy"><span className="sr-only">Use sample data only. </span>
        <span id="carry-note">Changing the count, choosing an interface or opening Guides saves the sample and a temporary key in this tab. Same-origin scripts can read both. Reset clears both.</span>
      </p>
      <div className="demo-status" id="demo-status" role="status">
        {error || notice}
        {error && error!==failure && <button type="button" onClick={()=>{
          update(field.value)
          document.getElementById("demo-value")?.focus()
        }}>Use example value</button>}
      </div>
      <noscript>The order holds a reference. The notification worker checks all four encrypted rows to recover the pickup phone. The demo needs JavaScript. <a href="./guides.html#why-decoys">Read the walkthrough</a>.</noscript>
    </div>
    <KeyPlayback key={field.row} example={example}>
      {result && <div className="demo-flock">
        <SamplePond pageSize={8} showValues={!!opened} stage={stage} sample={result.sample} selected={playback.selected}
          inspect={playback.inspect} original={opened?.position}
          candidates={stage==="field" ? describeValues(result.decoys,value,0) : opened?.candidates}/>
        <p>{stage==="field" ? "Pick a duck to see its value. Señuelo puts the original in a random position and encrypts each value with its label." :
          opened ? "Choose a duck to highlight its row below." :
          "The labels are hidden. Pick a duck to inspect its encrypted bytes."}
          {custom && stage==="field" && " The demo reuses parts of your input. The library generates decoys independently."}</p>
      </div>}
    </KeyPlayback>
    {playback.returned && <ReadExplanation result={playback.returned}/>}
  </div>
}
