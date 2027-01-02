import { createContext, useContext, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react"
import { usePrograms } from "./interfaces"
import { inputs, type Stage } from "./fixture"
import { add, demoDecoys, describeValues, fields, resizeSample, sampleDecoys, short, type Attempt, type Stored } from "./demo"
import { clearSession, loadSession, saveSession } from "./guide-session"
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/ssr"

const SampleContext = createContext<ReturnType<typeof useSampleState> | null>(null)

// All five lessons share one example. Values and keys stay out of URLs.
export function GuideSample({children}:{children:ReactNode}) {
  const sample = useSampleState()
  return <SampleContext.Provider value={sample}>{children}</SampleContext.Provider>
}

export function useGuideSample() {
  const sample = useContext(SampleContext)
  if (!sample) throw Error("Guide exercises require a shared sample")
  return sample
}

export function SampleControls() {
  const {current,saved,count,resetSample,notice,ready} = useGuideSample()
  return <div className="sample-controls">
    <span role="status" aria-label="Sample in this tab">{notice || <>
      <strong>{current.name}</strong> · {count}&nbsp;{count===1?"decoy":"decoys"}
      {saved && <><span className="sr-only">Sample reference</span><code>{short(saved.sample.code)}</code></>}
    </>}</span>
    <button type="button" disabled={!ready} onClick={resetSample}>
      <ArrowCounterClockwiseIcon aria-hidden="true" size={16}/>Reset sample
    </button>
  </div>
}

function useSampleState() {
  const [ready, setReady] = useState(false)
  const [message,notify] = useState("")
  const [persistent,persist] = useState(true)
  const [field, setField] = useState(0)
  const [count, setCount] = useState(3)
  const preview = useMemo(()=>inputs(count+1),[count])
  const [draft, edit] = useState(fields[0].value)
  const [variations,setVariations] = useState<readonly string[]>()
  const [draftActive, setDraftActive] = useState(false)
  const [saved, save] = useState<Stored | null>(null)
  const current = saved?.field ?? fields[field]
  const programs = usePrograms(current,count)
  const decoys = useMemo(()=>saved?.decoys ?? variations ?? sampleDecoys(current,count),[saved,variations,current,count])
  const [result, show] = useState<Attempt | null>(null)
  const opened = result?.opened ?? null
  const [error, report] = useState("")
  const [focus, point] = useState<{selected:number,cell:number|null}>({selected:0,cell:null})
  const inspect = (selected:number,byte?:number) => point({selected,cell:byte===undefined?null:byte-24})
  const stage:Stage = opened ? "lookup" : saved ? "stored" : "field"

  useEffect(()=>()=>saved?.clear(),[saved])
  // Restore after hydration, before enabling writes or seeding a direct link.
  useEffect(()=>{
    const target = location.hash.slice(1)
    // A previously visited workflow may point to a field the reader has since changed.
    const workflow = window.history.state?.guideWorkflow===location.hash ? -1 : fields.findIndex(item=>target==="workflow-"+item.row || target==="run-"+item.row)
    try {
      const previous = loadSession()
      if (previous && (workflow<0 || workflow===previous.field)) {
        setField(previous.field)
        setCount(previous.count)
        edit(previous.draft)
        setVariations(previous.variations)
        save(previous.saved)
        show(previous.result)
        inspect(previous.result?.opened?.position ?? 0)
      } else {
        previous?.saved?.clear()
      }
    } catch {
      if (clearSession()) notify("The saved sample was invalid. The pickup example is ready.")
      else persist(false)
    }
    setReady(true)
  },[])
  // A bookmark can request the encrypted view of a draft. Restore the chosen
  // field and count first, and keep any existing encrypted record.
  const openExercise = useEffectEvent(()=>{
    const target = location.hash.slice(1)
    if (!["bytes","value-rows","row-costs"].includes(target)) return
    const section = document.getElementById(target)
    if (!section) return
    if (!saved && draft && !message) run("save")
    requestAnimationFrame(()=>{
      if (location.hash!=="#"+target) return
      if (section.hidden) document.getElementById("slots")?.scrollIntoView()
      else {
        // The reader could not focus the byte viewer while it was hidden.
        if (target==="bytes") section.focus({preventScroll:true})
        section.scrollIntoView()
      }
    })
  })
  useEffect(()=>{
    if (!ready) return
    openExercise()
    function follow() {
      // A same-document bookmark can reach the byte viewer before its link appears.
      if (location.hash==="#bytes" && document.getElementById("bytes")?.hidden) openExercise()
    }
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[ready])
  useEffect(()=>{
    // Choosing the pickup example explicitly can produce the same text and
    // count as a reset. Only the former should follow the reader to the demo.
    if (ready && (saved || draftActive)) persist(saveSession({field,count,draft,variations,saved,result}))
  },[ready,field,count,draft,variations,saved,result,draftActive])

  function resetSample() {
    // Avoid recreating a record or selecting the old workflow on the next refresh.
    const hash = location.hash
    const chapter = hash.startsWith("#workflow-") ? "#use-cases" : hash.startsWith("#run-") ? "#quickstart" :
      hash==="#bytes" ? "#flow" : hash==="#value-rows" || hash==="#row-costs" ? "#separate-rows" : null
    if (chapter) window.history.replaceState(window.history.state,"",chapter)
    reset(0,false)
    setCount(3)
    persist(clearSession())
    notify("Pickup sample restored.")
  }
  function reset(index:number,active=true) {
    notify("")
    setDraftActive(active)
    save(null)
    show(null)
    report("")
    inspect(0)
    setField(index)
    edit(fields[index].value)
    setVariations(undefined)
  }
  function changeCount(next:number,retained?:readonly string[]) {
    if (!Number.isInteger(next) || next<1 || next>255 || next===count) return
    try {
      if (saved) {
        save(resizeSample(saved,next,retained))
        show(null)
      } else {
        if (variations) setVariations(demoDecoys(current,draft,next,retained ?? variations))
        setDraftActive(true)
      }
    } catch {
      report("The count couldn’t change. Your saved sample is unchanged.")
      return
    }
    report("")
    notify("")
    setCount(next)
    inspect(0)
  }
  // All the exercises use one record. Only a new save or a change of sample replaces it.
  function run(action:"save"|"match"|"other") {
    let record = saved
    notify("")
    report("")
    try {
      if (!record || action==="save") {
        const value=opened?.value ?? draft
        if (!value) return report("Enter a sample secret to continue.")
        if (new TextEncoder().encode(value).length>253) return report("Shorten the sample to 253 UTF-8 bytes or fewer.")
        record=add(current,value,decoys)
        save(record)
        edit("")
        setVariations(undefined)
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
    field, current, programs, count, draft, decoys, saved, opened, result, error, stage, selection, ready, resetSample,
    notice:persistent ? message : "This tab couldn’t save changes. Refreshing may lose your sample.",
    // A reader may choose a language before editing the initial guide draft.
    continueExample() { if (!saved) setDraftActive(true) },
    changeField:reset, changeCount, advance, run, viewStored,
    edit(text:string) {
      try {
        setVariations(text && text!==current.value ? demoDecoys(current,text,count) : undefined)
      } catch {
        report("Your browser couldn’t generate decoys. Try editing the sample again.")
        return
      }
      edit(text)
      setDraftActive(true)
      report("")
      notify("")
    }
  }
}
