import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { ArrowDownIcon, ArrowUpRightIcon, GithubLogoIcon } from "@phosphor-icons/react/ssr"

export function Navigation({home = false}:{home?:boolean}) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const brand = useRef<HTMLAnchorElement>(null)
  const manual = useRef<HTMLAnchorElement>(null)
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
      const [first, last] = event.shiftKey ? [manual, brand] : [brand, manual]
      if (event.target === last.current) {
        event.preventDefault()
        first.current?.focus()
      }
    }
  }

  return <header className="mast">
    <div className="mast-inner" role={open ? "dialog" : undefined}
      aria-modal={open || undefined} aria-label={open ? "Navigation" : undefined} onKeyDown={navigate}>
      <a className="brand" ref={brand} href={home ? "#top" : "./"} aria-current={home ? "page" : undefined} onClick={close}>
        <img alt="" width="32" height="32" src="./senuelo.svg"/>Señuelo
      </a>
      <button className="mast-toggle" ref={toggle} type="button" aria-controls="mast-links"
        aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}/>
      <nav id="mast-links" aria-label="Sections">
        {home ? <>
          <a href="#how" onClick={close}>How it works</a>
          <a href="#demo" onClick={close}>Demo</a>
          <a className="mobile" href="#store-keys" onClick={close}>Two databases</a>
          <a href="#when" onClick={close}>Use cases</a>
          <a className="mobile" href="#limits" onClick={close}>Limits and FAQ</a>
          <a href="./explorer.html" onClick={close}>Compare layouts</a>
          <a href="./guides.html" onClick={close}>Guides</a>
          <a href="https://github.com/Warkanlock/senuelo" onClick={close}>
            <GithubLogoIcon size={18} weight="fill" aria-hidden="true"/> GitHub
          </a>
          <a className="manual" ref={manual} href="#start" onClick={close}>
            Install <ArrowDownIcon size={16} aria-hidden="true"/>
          </a>
        </> : <>
          <a href="#flow" onClick={close}>Placement</a>
          <a href="#value-rows" onClick={close}>Table layouts</a>
          <a href="#use-cases" onClick={close}>Lookup</a>
          <a href="#start" onClick={close}>V1 examples</a>
          <a href="./guides.html" onClick={close}>Guides</a>
          <a className="manual" ref={manual} href="./spec/" onClick={close}>
            Specification <ArrowUpRightIcon size={16} aria-hidden="true"/>
          </a>
        </>}
      </nav>
    </div>
  </header>
}
