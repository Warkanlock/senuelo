import { useEffect, useRef, useState } from "react"
import { PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr"

// A translation, the four lowercase ASCII bytes, and two NASM byte declarations.
const forms = [
  {text:"数据", lang:"zh-Hans"},
  {text:"100  97\n116  97"},
  {text:"0x6461\n0x7461"},
  {text:"db 'da'\ndb 'ta'"}
]

export function HeroTitle() {
  const word = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [index, setIndex] = useState(0)
  const form = forms[index]

  useEffect(()=>{
    const observer = new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(word.current!)
    return ()=>observer.disconnect()
  },[])

  return <div className="hero-title">
    <h1 aria-label="Give attackers decoys, not data."><span>Give attackers <br/>decoys, not </span><span className="hero-word" ref={word}
      data-running={visible && !stopped}
      onAnimationIteration={()=>setIndex(i=>(i+1)%forms.length)}>
      <span>data</span>
      <span aria-hidden="true" className="word-form" lang={form.lang} data-text={form.text}/>
    </span>.</h1>
    <button type="button" className="word-motion" onClick={()=>setStopped(!stopped)}
      aria-label={stopped ? "Play headline animation" : "Stop headline animation"}>
      {stopped ? <PlayIcon size={14} weight="fill" aria-hidden="true"/> : <PauseIcon size={14} weight="fill" aria-hidden="true"/>}
    </button>
  </div>
}
