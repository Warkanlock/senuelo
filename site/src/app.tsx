import { useEffect, useMemo, useState } from "react"
import { GetStarted } from "./start"
import { GuideHeader, useChapter } from "./guide-index"
import { ValueRows } from "./value-rows"
import { inputs } from "./fixture"
import { add, describeValues, fields, sampleDecoys, type Attempt, type Stored } from "./demo"
import { Walkthrough } from "./walkthrough"
import { Trace } from "./trace"
import { UseCases } from "./use-cases"

const topics = [
  ["storage","Sample"],
  ["flow","Decoys"],
  ["value-rows","Tables"],
  ["use-cases","Lookup"],
  ["start","Code"]
]

function StorageNav() {
  const current = useChapter()
  return <nav id="storage-nav" aria-label="Storage guide">
    {topics.map(([id,name])=><a key={id} href={"#"+id} aria-current={current===id ? "page" : undefined}>{name}</a>)}
  </nav>
}

export function App() {
  const [field, setField] = useState(0)
  const [count, setCount] = useState(3)
  const decoys = useMemo(()=>sampleDecoys(fields[field],count),[field,count])
  const preview = useMemo(()=>inputs(count+1),[count])
  const [draft, edit] = useState(fields[0].value)
  const [saved, save] = useState<Stored | null>(null)
  const [result, show] = useState<Attempt | null>(null)
  const opened = result?.opened ?? null
  const [error, report] = useState("")
  const [focus, point] = useState<{selected:number,cell:number|null}>({selected:0,cell:null})
  const inspect = (selected:number,byte?:number) => point({selected,cell:byte===undefined?null:byte-24})
  const stage = opened ? "lookup" : saved ? "stored" : "field"

  useEffect(()=>()=>saved?.clear(),[saved])
  // Public workflow links select a built-in example. No field values come from the URL.
  useEffect(()=>{
    function followWorkflow() {
      const index = fields.findIndex(item=>location.hash==="#workflow-"+item.row)
      if (index<0) return
      reset(index)
    }
    followWorkflow()
    window.addEventListener("hashchange",followWorkflow)
    return ()=>window.removeEventListener("hashchange",followWorkflow)
  },[])
  // Direct links to either storage view need a sealed sample before scrolling.
  useEffect(()=>{
    const target = location.hash.slice(1)
    if (target!=="bytes" && target!=="value-rows" && target!=="row-costs") return
    run("save")
    requestAnimationFrame(()=>document.getElementById(target)?.scrollIntoView())
  },[])
  function reset(index:number) {
    save(null)
    show(null)
    report("")
    inspect(0)
    setField(index)
    edit(fields[index].value)
  }
  function changeCount(next:number) {
    if (saved || !Number.isInteger(next) || next<1 || next>255 || next===count) return
    setCount(next)
    inspect(0)
  }
  // All three views use one record. Only a new save or a change of sample replaces it.
  function run(action:"save"|"match"|"other") {
    const current = fields[field]
    let record = saved
    report("")
    try {
      if (!record || action==="save") {
        const value=opened?.value ?? draft
        if (!value) return report("Enter a sample secret to continue.")
        if (new TextEncoder().encode(value).length>253) return report("Shorten the sample to 253 UTF-8 bytes or fewer.")
        record=add(current,value,decoys)
        save(record)
        edit("")
      }
      if (action==="save") {
        show(null)
        inspect(0)
        return
      }
      const other=action==="other"
      const resolved=record.read(other ? current.id+1 : current.id)
      // Only a lookup miss on the alternate row is the expected demo result.
      if (other ? resolved.opened!==null : resolved.opened===null) throw Error("Unexpected field result")
      show(resolved)
      inspect(resolved.opened?.position ?? 0)
    } catch {
      if (record!==saved) record?.clear()
      reset(field)
      report("The demo reset after a field operation failed. Try again with the sample.")
    }
  }
  function viewStored() {
    show(null)
    inspect(0)
  }
  const advance = ()=>run(saved && !opened ? "match" : "save")
  const candidates = saved ? opened?.candidates : describeValues(decoys,draft,0)
  const selection = {...focus, inspect, sample:saved?.sample ?? preview, candidates}
  return <div className="guides storage-guide">
    <GuideHeader storage/>
    <StorageNav/>
    <main id="main" className="guide-reader" tabIndex={-1}>
      <Walkthrough {...selection} field={field} changeField={reset} changeCount={changeCount} draft={draft}
        edit={text=>{edit(text);report("")}} opened={opened} error={error}
        advance={opened ? ()=>reset(field) : advance} stage={stage}/>
      <Trace {...selection} opened={opened} stage={stage}
        error={error} advance={advance} viewStored={viewStored}/>
      <ValueRows count={count} example={saved?.example} save={advance} error={error}/>
      <UseCases slotCount={selection.sample.slots.length} field={field} changeField={reset} sample={saved?.sample} result={result}
        error={error} attempt={run} viewStored={viewStored}/>
      <GetStarted/>
    </main>
    <footer>
      <nav aria-label="Related guides">
        <a href="./guides.html#separate-rows">Separate rows</a>
        <a href="./guides.html#faq">FAQ</a>
        <a href="./guides.html#decoy-costs">Decoy costs</a>
        <a href="./guides.html#benchmarks">Benchmarks</a>
        <a href="./guides.html#workloads">Direct encryption</a>
      </nav>
      <p className="hint">Runs in this tab. Reload to clear the sample. <a href="./spec/#84-limits">Alpha specification</a></p>
    </footer>
  </div>
}
