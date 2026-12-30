import { createContext, useContext, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react"
import { inputs, type Stage } from "./fixture"
import { add, describeValues, fields, sampleDecoys, type Attempt, type Stored } from "./demo"

const SampleContext = createContext<ReturnType<typeof useSampleState> | null>(null)

// Keep one in-memory example across lessons without putting values or keys in URLs.
export function GuideSample({children}:{children:ReactNode}) {
  const sample = useSampleState()
  return <SampleContext.Provider value={sample}>{children}</SampleContext.Provider>
}

export function useGuideSample() {
  const sample = useContext(SampleContext)
  if (!sample) throw Error("Guide exercises require a shared sample")
  return sample
}

function useSampleState() {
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
  const stage:Stage = opened ? "lookup" : saved ? "stored" : "field"

  useEffect(()=>()=>saved?.clear(),[saved])
  // Public workflow links select a built-in example. No field values come from the URL.
  const followWorkflow = useEffectEvent(()=>{
    const index = fields.findIndex(item=>location.hash==="#workflow-"+item.row)
    if (index>=0 && index!==field) reset(index)
  })
  useEffect(()=>{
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
  // All the exercises use one record. Only a new save or a change of sample replaces it.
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
  return {
    field, count, draft, saved, opened, result, error, stage, selection,
    changeField:reset, changeCount, advance, run, viewStored,
    edit(text:string) { edit(text); report("") }
  }
}
