import { useEffect, useRef, useState } from "react"
import { CaretDownIcon } from "@phosphor-icons/react/ssr"

const groups = [
  ["Start here", [
    ["storage", "How it works"],
    ["start", "Install Señuelo"],
    ["javascript", "JavaScript walkthrough"],
    ["when", "Use cases"],
  ]],
  ["Protect a field", [
    ["configurable", "Choose decoys"],
    ["separate-rows", "Store separate rows"],
    ["uses", "Trace a read or write"],
    ["permissions", "PostgreSQL permissions"],
  ]],
  ["Manage access", [
    ["store-keys", "Try different keys"],
    ["independent-stores", "Separate databases"],
    ["recovery", "Recover a key"],
  ]],
  ["Reference", [
    ["faq", "Frequently asked questions"],
    ["alternatives", "Compare alternatives"],
    ["benchmarks", "Storage and speed"],
  ]],
] as const

export function GuideIndex() {
  const [current, select] = useState<string>()
  const [expanded, expand] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    function follow() {
      const target = document.querySelector<HTMLElement>(".guide-reader :target")
      const chapter = target?.closest<HTMLElement>(".guide-reader > section")
      const active = chapter ?? document.getElementById("storage")
      select(active?.id)
      document.title = (active?.querySelector("h2")?.textContent || "Integration") + " | Señuelo guides"
      expand(false)
      if (target) {
        target.tabIndex = -1
        target.focus({preventScroll:true})
        target.scrollIntoView({block:"start"})
      }
    }
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[])
  return <div className="chapter-list" onKeyDown={e=>{
    if (expanded && e.key==="Escape") {
      expand(false)
      button.current?.focus()
    }
  }}>
    <button ref={button} type="button" aria-expanded={expanded} aria-controls="guide-topics"
      onClick={()=>expand(!expanded)}>All guides <CaretDownIcon aria-hidden="true" size={16}/></button>
    <nav id="guide-topics" aria-label="Guide topics" className="guide-topics">
      {groups.map(([group,items])=><div key={group}>
        <strong>{group}</strong>
        {items.map(([id,title])=><a key={id} href={"#"+id}
          aria-current={id===current ? "page" : undefined}
          onClick={()=>expand(false)}>{title}</a>)}
      </div>)}
    </nav>
  </div>
}
