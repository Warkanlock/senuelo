import { useLayoutEffect, useRef } from "react"

type Position = {left:number,top:number,width:number,height:number}

// Track only the visible page. No sample data or removed controls survive an edit.
export function useDuckMotion(count:number,first:number,inputs:boolean) {
  const pond = useRef<HTMLDivElement>(null)
  const previous = useRef<{count:number,first:number,width:number,positions:Position[]}>(undefined)
  useLayoutEffect(()=>{
    const root = pond.current
    if (!root?.offsetWidth || !root.animate) return
    const buttons = Array.from(root.querySelectorAll("button"))
    // An encrypted position and an input index can refer to different values.
    const positions = !inputs ? [] : buttons.map(b=>{
      const {width,height} = b.querySelector("svg")!.getBoundingClientRect()
      return {left:b.offsetLeft+(b.offsetWidth-width)/2,top:b.offsetTop,width,height}
    })
    const old = previous.current
    previous.current = {count,first,width:root.offsetWidth,positions}
    if (!inputs || !old || old.count===count || matchMedia("(prefers-reduced-motion: reduce)").matches) return

    // A viewport change invalidates the old coordinates.
    const prior = old.width===root.offsetWidth ? old.positions : []
    const motion:Animation[] = []
    buttons.forEach((button,i)=>{
      const before = prior[first+i-old.first]
      if (!before) {
        motion.push(button.animate([
          {opacity:0,transform:"translateY(12px) scale(.8) rotate(6deg)"},
          {opacity:1,transform:"translateY(-4px) rotate(-3deg)"},
          {transform:"none"}
        ],{duration:360,easing:"ease-out"}))
      } else {
        const current = positions[i]
        const dx = before.left-current.left+(before.width-current.width)/2
        const dy = before.top-current.top+(before.height-current.height)/2
        const scale = before.width/current.width
        if (dx || dy || scale!==1) motion.push(button.animate([
          {transform:`translate(${dx}px,${dy}px) scale(${scale})`},{transform:"none"}
        ],{duration:280,easing:"ease-out"}))
      }
    })

    // Animate just the artwork on departure. The button leaves the tab order immediately.
    const leaving:SVGSVGElement[] = []
    prior.forEach(({left,top,width},i)=>{
      if (old.first+i<count) return
      const duck = root.querySelector("button svg")!.cloneNode(true) as SVGSVGElement
      duck.classList.add("duck-leaving")
      Object.assign(duck.style,{left:left+"px",top:top+"px",width:width+"px"})
      root.append(duck)
      leaving.push(duck)
      const exit = duck.animate([
        {opacity:1,transform:"none"},
        {opacity:0,transform:"translateY(-18px) scale(.55) rotate(-12deg)"}
      ],{duration:240,easing:"ease-in"})
      exit.onfinish = ()=>duck.remove()
      motion.push(exit)
    })
    return ()=>{
      motion.forEach(animation=>animation.cancel())
      leaving.forEach(duck=>duck.remove())
    }
  },[count,first,inputs])
  return pond
}
