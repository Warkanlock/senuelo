import { useEffect, useEffectEvent, useState } from "react"
import type { Example } from "./interfaces"

const key = "senuelo.examples.interface"
type Choice = Example["id"]

function remember(id:Choice) {
  try { window.sessionStorage.setItem(key,id) } catch { /* The tabs still work in memory. */ }
}

function bookmark(id:Choice) {
  const {history} = window
  const hash = "#start-"+(id==="buffer" ? "rust" : id)
  // Returning to an old history entry should not undo a more recent choice.
  history.replaceState({...history.state,exampleHash:hash},"",hash)
}

// Each page owns a single selection. The two guide tab lists share it.
// Render the same default on the server and during hydration.
export function useInterface(examples:Example[], onSelect:()=>void, guide=false) {
  const [selected,setSelected] = useState<Choice>("javascript")

  const restore = useEffectEvent(()=>{
    let saved:string|null = null
    try { saved = window.sessionStorage.getItem(key) } catch { /* Storage may be blocked. */ }
    const previous = saved==="buffer" ? saved : examples.find(e=>e.id===saved)?.id
    const target = guide && examples.find(e=>location.hash==="#start-"+e.id)
    if (target) {
      const revisiting = window.history.state?.exampleHash===location.hash
      const id = revisiting && previous ? previous : target.id
      setSelected(id)
      bookmark(id)
      if (!revisiting) {
        remember(id)
        onSelect()
      }
    } else if (previous) setSelected(previous)
  })

  useEffect(()=>{
    restore()
    function back(event:PageTransitionEvent) {
      if (event.persisted) restore()
    }
    function follow() {
      if (location.hash.startsWith("#start-")) restore()
    }
    window.addEventListener("pageshow",back)
    if (guide) window.addEventListener("hashchange",follow)
    return ()=>{
      window.removeEventListener("pageshow",back)
      window.removeEventListener("hashchange",follow)
    }
  },[guide])

  function choose(value:string, fromComparison=false) {
    const id = value==="buffer" ? value : examples.find(e=>e.id===value)?.id
    if (!id) return
    setSelected(id)
    remember(id)
    onSelect()
    if (guide && (fromComparison || location.hash.startsWith("#start-"))) bookmark(id)
  }

  // The in-place example is a Rust variant available only in the full guide.
  return {selected,language:selected==="buffer" ? "rust" : selected,choose,preview:setSelected}
}
