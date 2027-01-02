import { useContext, useEffect, useRef, useState } from "react"
import { CaretDownIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react/ssr"
import { useGuideSample } from "./guide-sample"
import { guidePages, isGuidePage } from "./guide-pages"
import { OnlyGuide } from "./guide-title"
import { maintenance } from "./maintenance"

const groups = [
  ["Start here", [
    ["storage", "Quickstart"],
    ["start", "Install Señuelo"],
    ["javascript", "JavaScript · packed records"],
    ["when", "Use cases"],
  ]],
  ["Protect a field", [
    ["configurable", "Choose decoys"],
    ["separate-rows", "Store separate rows"],
    ["uses", "Trace a read or write"],
    ["permissions", "PostgreSQL permissions"],
  ]],
  ["Manage access", [
    ["store-keys", "Branch keys and access"],
    ["independent-stores", "Separate databases"],
    ["recovery", "Recover a key"],
  ]],
  ["Reference", [
    ["maintenance", "Field maintenance"],
    ["faq", "Frequently asked questions"],
    ["alternatives", "Compare alternatives"],
    ["benchmarks", "Storage and speed"],
  ]],
] as const

const topics = groups.flatMap(([group,items])=>items.map(([id,title])=>({id,title,group})))
const normalize = (value:string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
const exercises = [
  ["versions","Versions and compatibility","versions version release formats v1 v2 cli library"],
  ["security","What stays private?","security limits threat model"],
  ["use-cases","Test another ID","wrong id field context"],
  ["value-rows","Try a missing row","compare layouts packed record"],
  ["cost","Cost per field","storage size overhead"],
  ["flow","Find the original","reference lookup encrypted slots"]
]

function searchGuides(term:string, examples:{id:string,name:string}[]) {
  if (!term) return topics
  const words = term.split(/\s+/)
  const matches = (text:string)=>{
    const phrase = normalize(text)
    return words.every(word=>word==="c" ? phrase.split(" ").includes(word) : phrase.includes(word))
  }
  const programs = examples.map(({id,name})=>({
    id:"start-"+id, group:"Start here", title:(id==="shell" ? "CLI" : name)+" example",
    keywords:id==="javascript" ? "node.js nodejs js" : id==="shell" ? "shell command line" : ""
  })).filter(({title,keywords})=>matches(title+" "+keywords+" setup install"))
  const steps = exercises.filter(([,title,keywords])=>matches(title+" "+keywords))
    .map(([id,title])=>({id,title,group:"Protect a field"}))
  const chapters = topics.filter(({id,title,group})=>matches([group,title,id].join(" ")))
  const answers = maintenance.filter(({title,text,link})=>matches([title,text,link].join(" ")))
    .map(({id,title})=>({id,title,group:"Reference"}))
  return [...chapters, ...programs, ...steps, ...answers]
}

export function GuideHeader() {
  const only = useContext(OnlyGuide)
  return <>
    <a href="#main" className="skip" onClick={event=>{
      event.preventDefault()
      document.getElementById("main")?.focus()
    }}>Skip to guide</a>
    <header className="doc-header">
      <a className="brand" href="./"><img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo</a>
      {only ? <p className="doc-title"><a href="./guides.html">Guides</a></p> : <h1>Guides</h1>}
      <nav aria-label="Resources">
        <a href="./lab.html#demo">Field explorer</a>
        <a className="guide-extra" href="#when">Use cases</a>
        <a href="./spec/">Spec<span>ification</span></a>
        <a className="guide-extra doc-action" href="#start">Install</a>
      </nav>
    </header>
  </>
}

export function GuideIndex() {
  const {programs,current:sample} = useGuideSample()
  const [expanded, expand] = useState(false)
  const only = useContext(OnlyGuide)
  const [current, select] = useState<string|undefined>(only)
  const [query, setQuery] = useState("")
  const search = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const active = topics.find(topic=>topic.id===current)
  const term = normalize(query.trim())
  const matches = searchGuides(term,programs.examples)
  function clear() {
    setQuery("")
    search.current?.focus()
  }
  useEffect(()=>{
    if (term || button.current?.offsetWidth) return
    const link = document.querySelector<HTMLElement>(".guide-topics [aria-current]")
    const list = link?.closest<HTMLElement>(".chapter-list")
    if (!link || !list) return
    const item = link.getBoundingClientRect()
    const panel = list.getBoundingClientRect()
    if (item.top<panel.top || item.bottom>panel.bottom) list.scrollTop += item.top-panel.top-panel.height/2
  },[current,term])
  // A restored or bookmarked sample can change the heading after navigation.
  useEffect(()=>{
    // A page with one chapter keeps the title in its HTML.
    if (!current || only) return
    const heading = document.getElementById(current)?.querySelector("h2")
    document.title = (heading?.textContent || "Integration") + " | Señuelo guides"
  },[current,only,sample])
  useEffect(()=>{
    function shortcut(event:KeyboardEvent) {
      if (event.key!=="/" || event.isComposing || event.defaultPrevented ||
          event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input,textarea,select"))) return
      event.preventDefault()
      if (button.current?.offsetWidth) expand(true)
      requestAnimationFrame(()=>{
        search.current?.focus()
        search.current?.select()
      })
    }
    document.addEventListener("keydown",shortcut)
    return ()=>document.removeEventListener("keydown",shortcut)
  },[])
  useEffect(()=>{
    function follow() {
      window.removeEventListener("load",follow)
      const target = document.querySelector<HTMLElement>(".guide-reader :target")
      // Another deferred script can hold up the browser's initial fragment navigation.
      if (location.hash && !target && document.readyState!=="complete") {
        window.addEventListener("load",follow)
        return
      }
      const chapter = target?.closest<HTMLElement>(".guide-reader > section")
      const active = chapter ?? document.getElementById(only ?? "storage")
      select(active?.id)
      expand(false)
      setQuery("")
      if (target) {
        // Bookmarks can point inside two closed disclosures, such as the byte view.
        for (let node:HTMLElement|null=target; node && node!==active; node=node.parentElement) {
          if (node.matches("details")) node.setAttribute("open","")
        }
        const focus = target.closest('[role="tab"]') ? target.closest<HTMLElement>(".exercise") ?? active : target
        if (!focus) return
        focus.tabIndex = -1
        focus.focus({preventScroll:true})
        focus.scrollIntoView({block:"start"})
      }
    }
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>{
      window.removeEventListener("load",follow)
      window.removeEventListener("hashchange",follow)
    }
  },[only])
  return <div className="chapter-list" onKeyDown={e=>{
    if (e.altKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return
    if (e.key==="ArrowUp" || e.key==="ArrowDown") {
      const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>("nav a")]
      const index = links.findIndex(link=>link===e.target)
      if (index<0 && e.target!==search.current) return
      e.preventDefault()
      const next = index+(e.key==="ArrowDown" ? 1 : -1)
      if (next<0) search.current?.focus()
      else links[next]?.focus()
      return
    }
    if (e.key!=="Escape") return
    e.preventDefault()
    if (query) clear()
    else if (expanded) {
      expand(false)
      button.current?.focus()
    }
  }} onBlur={e=>{
    if (expanded && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) expand(false)
  }}>
    <button ref={button} className="guide-toggle" type="button" aria-expanded={expanded} aria-controls="guide-topics"
      onClick={()=>expand(!expanded)}>
      All guides <span id="current-guide">{active?.title}</span><CaretDownIcon aria-hidden="true" size={16}/>
    </button>
    <nav id="guide-topics" aria-label="Guide topics" className="guide-topics">
      <div className="guide-filter">
        <MagnifyingGlassIcon aria-hidden="true" size={18}/>
        <input ref={search} type="search" name="guide" autoComplete="off" spellCheck={false}
          aria-label="Find a guide" aria-keyshortcuts="/" placeholder="Search guides" value={query} onChange={e=>setQuery(e.target.value)}
          onKeyDown={e=>{
            if (e.key==="Enter" && !e.nativeEvent.isComposing && term && matches.length) {
              e.preventDefault()
              document.querySelector<HTMLAnchorElement>(".guide-topics a")?.click()
            }
          }}/>
        {query ? <button type="button" aria-label="Clear guide search" onClick={clear}><XIcon size={16} aria-hidden="true"/></button> : <kbd aria-hidden="true">/</kbd>}
      </div>
      <p role="status" className={matches.length ? "sr-only" : "guide-empty"}>
        {term && (matches.length ? matches.length + (matches.length===1 ? " guide" : " guides") : "No guides found. Try “keys” or “decoys”.")}
      </p>
      {groups.map(([group])=>{
        const items = matches.filter(topic=>topic.group===group)
        if (!items.length) return null
        return <div key={group}>
          <strong>{group}</strong>
          {items.map(({id,title})=><a key={id} href={only && isGuidePage(id) ? "./"+guidePages[id].file : "#"+id} aria-current={id===current ? "page" : undefined}
            onClick={e=>{
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
              expand(false)
              setQuery("")
              // Selecting the current chapter again does not fire hashchange.
              if (location.hash===e.currentTarget.hash) document.getElementById(id)?.focus()
            }}>{title}</a>)}
        </div>
      })}
    </nav>
  </div>
}
