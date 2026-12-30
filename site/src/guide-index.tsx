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

export function GuideHeader({storage=false}:{storage?:boolean}) {
  return <>
    <a href="#main" className="skip" onClick={event=>{
      event.preventDefault()
      document.getElementById("main")?.focus()
    }}>Skip to guide</a>
    <header>
      <a className="brand" href="./"><img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo</a>
      <h1>{storage ? <><a href="./guides.html">Guides</a><span> / Storage</span></> : "Guides"}</h1>
      <nav aria-label="Resources">
        <a href="./#demo">Try the demo</a>
        <a href="./spec/">Specification</a>
      </nav>
    </header>
  </>
}

// Both guide pages use a real fragment per topic, including nested bookmarks.
export function useChapter(collapse?:(expanded:boolean)=>void) {
  const [current, select] = useState<string>()
  useEffect(()=>{
    function follow() {
      const target = document.querySelector<HTMLElement>(".guide-reader :target")
      const chapter = target?.closest<HTMLElement>(".guide-reader > section")
      const active = chapter ?? document.getElementById("storage")
      select(active?.id)
      document.title = (active?.querySelector("h2")?.textContent || "Integration") + " | Señuelo guides"
      collapse?.(false)
      if (target) {
        if (target.matches("details")) target.setAttribute("open","")
        const focus = target.closest('[role="tab"]') ? active : target
        if (!focus) return
        focus.tabIndex = -1
        focus.focus({preventScroll:true})
        focus.scrollIntoView({block:"start"})
      }
    }
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[collapse])
  return current
}

export function GuideIndex() {
  const [expanded, expand] = useState(false)
  const current = useChapter(expand)
  const button = useRef<HTMLButtonElement>(null)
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
