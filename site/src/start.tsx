import { LessonPath } from "./lesson"
import { useEffect, useRef, useState } from "react"
import { ArrowUpRightIcon, CaretLeftIcon, CaretRightIcon, DatabaseIcon, DownloadSimpleIcon,
  PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Snippet } from "./snippet"
import { examples, phoneOutput, type Example } from "./interfaces"

function Instructions({example}:{example:Example}) {
  return <div className="run-example">
    <div><h3>{example.title}</h3><p>{example.summary}</p></div>
    <div>
    {example.command ? <>
      <p className="hint">Run from the <a href="#start">repository</a> root on <code>main</code>.</p>
      <Snippet language="bash" label="Terminal" code={example.command}/>
      <a className="text-link" href={"https://github.com/Warkanlock/senuelo/wiki/Examples#"+example.id}>
        {example.name} guide <ArrowUpRightIcon size={16}/>
      </a>
    </> : <>
      <div className="downloads">
        <Button asChild><a href="./senuelo.mjs" download><DownloadSimpleIcon size={18}/>Download module</a></Button>
        <a href="./example.mjs" download>Download example</a>
      </div>
      <Snippet language="bash" label="Terminal" code="node example.mjs"/>
      <a className="text-link" href="#javascript">Generate decoys and look up the number <ArrowUpRightIcon size={16}/></a>
    </>}
    </div>
  </div>
}

export function GetStarted() {
  const [current,select] = useState(0)
  const [playing,play] = useState(false)
  const start = useRef<HTMLElement>(null)
  function move(index:number) {
    const next = (index + examples.length) % examples.length
    select(next)
    window.history.replaceState(window.history.state, "", "#start-"+examples[next].id)
  }

  useEffect(()=>{
    function follow() {
      play(false)
      const target = examples.findIndex(e=>location.hash==="#start-"+e.id)
      if (target>=0) {
        select(target)
        start.current?.scrollIntoView()
      } else if (location.hash==="#packed-examples") select(0)
    }
    follow()
    window.addEventListener("hashchange",follow)
    return ()=>window.removeEventListener("hashchange",follow)
  },[])

  // Only advance on request. Stop if the reader leaves the example or interacts with it.
  useEffect(()=>{
    if (!playing) return
    const stop = ()=>play(false)
    const viewport = new IntersectionObserver(([entry])=>{if (!entry.isIntersecting) stop()})
    viewport.observe(start.current!)
    document.addEventListener("visibilitychange",stop)
    const timer = window.setTimeout(()=>move(current+1),9000)
    return ()=>{
      viewport.disconnect()
      document.removeEventListener("visibilitychange",stop)
      window.clearTimeout(timer)
    }
  },[playing,current])

  return <section id="packed-examples" ref={start} className="showcase exercise" aria-labelledby="start-title">
    <div className="section-head">
      <h3 id="start-title">One encrypted record per field</h3>
      <div className="cycle">
        <button type="button" aria-label="Previous example" onClick={()=>{play(false);move(current-1)}}><CaretLeftIcon size={18}/></button>
        <button type="button" aria-label={playing?"Pause examples":"Play examples"} onClick={()=>play(!playing)}>
          {playing ? <PauseIcon weight="fill"/> : <PlayIcon weight="fill"/>}
          <span>{playing?"Pause":"Play"} examples</span>
        </button>
        <button type="button" aria-label="Next example" onClick={()=>{play(false);move(current+1)}}><CaretRightIcon size={18}/></button>
      </div>
    </div>
    <p>Choose an interface and run its example. The code uses a fixed sample with three decoys, so you can compare your output with the result below. You can <a href="#configurable">choose a different count</a> or store the candidates in <a href="#separate-rows">separate rows</a>.</p>
    <Tabs value={examples[current].id} onValueChange={id=>{play(false);move(examples.findIndex(e=>e.id===id))}}>
      <TabsList aria-label="Language or database" onFocus={()=>play(false)}>
        {examples.map(e=><TabsTrigger key={e.id} value={e.id}>
          {e.output && <DatabaseIcon size={16} aria-hidden="true"/>}<span id={"start-"+e.id}>{e.name}</span>
        </TabsTrigger>)}
      </TabsList>
      {examples.map(e=><TabsContent key={e.id} value={e.id} className="spread" onFocus={()=>play(false)}
        onPointerDown={()=>play(false)} onWheel={()=>play(false)}>
        <Instructions example={e}/>
        <div className="sample-source" data-example={e.id}>
          <Snippet language={e.language} label={e.label} code={e.source}/>
          <samp><span>Output</span><b>{e.output ?? phoneOutput}</b></samp>
          <p className="hint">{e.id==="shell" ?
            <>The script removes its temporary files on exit. Keep persistent keys outside the data directory.</> :
            e.output ? "This example uses a temporary key." :
            "These numbers are fictional. In your app, supply them at runtime and keep them out of logs."}</p>
        </div>
      </TabsContent>)}
    </Tabs>
    <LessonPath at="packed-examples"/>
  </section>
}
