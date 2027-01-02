import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { ArrowUpRightIcon, ListIcon, XIcon } from "@phosphor-icons/react/ssr"
import { repo } from "./commands"

export function Navigation({lab=false}:{lab?:boolean}) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const brand = useRef<HTMLAnchorElement>(null)
  const lastLink = useRef<HTMLAnchorElement>(null)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const mobile = window.matchMedia("(max-width: 50rem)")
    mobile.addEventListener("change", close)
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = "hidden"
    toggle.current?.focus()
    return () => {
      root.style.overflow = overflow
      mobile.removeEventListener("change", close)
    }
  }, [open])

  function navigate(event: KeyboardEvent) {
    if (!open) return
    if (event.key === "Escape") {
      close()
      toggle.current?.focus()
    } else if (event.key === "Tab") {
      const [first, last] = event.shiftKey ? [lastLink, brand] : [brand, lastLink]
      if (event.target === last.current) {
        event.preventDefault()
        first.current?.focus()
      }
    }
  }

  return <header className="mast">
    <div className="mast-inner" role={open ? "dialog" : undefined}
      aria-modal={open || undefined} aria-label={open ? "Navigation" : undefined} onKeyDown={navigate}>
      <a className="brand" ref={brand} href={lab ? "./" : "#top"} aria-current={lab ? undefined : "page"} onClick={close}>
        <img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo
      </a>
      <button className="mast-toggle" ref={toggle} type="button" aria-controls="mast-links"
        aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <>Close <XIcon size={21} aria-hidden="true"/></> : <>Menu <ListIcon size={21} aria-hidden="true"/></>}
      </button>
      <nav id="mast-links" aria-label="Sections">
        {lab && <>
          <a href="#when" onClick={close}>Jobs</a>
          <a href="#how" onClick={close}>How it works</a>
          <a href="#demo" onClick={close}>Demo</a>
        </>}
        <a href="#start" onClick={close}>Examples</a>
        <a href="./guides.html" onClick={close}>Guides</a>
        <a href="./spec/" onClick={close}>Specification</a>
        <a className="github" ref={lastLink} href={repo} onClick={close}>GitHub <ArrowUpRightIcon size={16} aria-hidden="true"/></a>
      </nav>
    </div>
  </header>
}
