import { useEffect } from "react"

const lines = ["Run queries on the rows.", "Open only the fields you need."]

// The page starts fully visible for static readers and reduced motion.
export function Statement() {
  useEffect(()=>{
    if (!window.IntersectionObserver || !window.matchMedia) return
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)")
    const sections = document.querySelectorAll("main > section:not(.hero), .statement")
    const observer = new window.IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.remove("awaiting")
        observer.unobserve(entry.target)
      }
    },{rootMargin:"0px 0px -5% 0px"})
    for (const section of sections) {
      if (motion.matches && section.getBoundingClientRect().top > window.innerHeight) {
        section.classList.add("awaiting")
        observer.observe(section)
      }
    }
    return ()=>observer.disconnect()
  },[])

  let index = 0
  return <p className="statement">
    {lines.map(line=><span key={line}>{line.split(" ").map((word,i)=>
      <span key={i} style={{transitionDelay:80 * index++ + "ms"}}>{word} </span>
    )}</span>)}
  </p>
}
