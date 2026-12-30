import { useEffect, useState } from "react"
import { CodeIcon, FingerprintIcon, KeyIcon, MagnifyingGlassIcon, MapTrifoldIcon, QuestionIcon } from "@phosphor-icons/react/ssr"

const chapters = [
  ["how", "How it works", MapTrifoldIcon],
  ["demo", "Browser demo", FingerprintIcon],
  ["store-keys", "Two databases", KeyIcon],
  ["when", "Use cases", MagnifyingGlassIcon],
  ["limits", "Limits and FAQ", QuestionIcon],
  ["start", "Install", CodeIcon]
] as const

export function PageIndex() {
  const [current, setCurrent] = useState("")
  useEffect(()=>{
    const sections = chapters.map(([id])=>document.getElementById(id)!)
    const reveal = new IntersectionObserver(entries=>{
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue
        target.classList.add("entered")
        reveal.unobserve(target)
      }
    })
    for (const section of sections) reveal.observe(section)
    let frame = 0
    function update() {
      frame = 0
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1
      const active = atEnd ? sections.at(-1) :
        sections.filter(section=>section.getBoundingClientRect().top <= innerHeight * .35).at(-1)
      setCurrent(active?.id ?? "")
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll",schedule,{passive:true})
    window.addEventListener("resize",schedule)
    return ()=>{
      cancelAnimationFrame(frame)
      reveal.disconnect()
      window.removeEventListener("scroll",schedule)
      window.removeEventListener("resize",schedule)
    }
  },[])
  return <aside className="page-index">
    <nav aria-label="On this page">
      <p>On this page</p>
      {chapters.map(([id,name,Icon])=>
        <a key={id} href={"#"+id} aria-current={current===id?"location":undefined}>
          <Icon size={18} aria-hidden="true"/>{name}
        </a>
      )}
    </nav>
  </aside>
}
