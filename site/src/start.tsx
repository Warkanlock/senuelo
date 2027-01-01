import { LessonHeader, LessonPath } from "./lesson"
import { useEffect, useRef, useState } from "react"
import { ArrowUpRightIcon, CaretLeftIcon, CaretRightIcon, DatabaseIcon, DownloadSimpleIcon,
  PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Snippet } from "./snippet"
import type { useInterface } from "./use-interface"
import type { Example } from "./interfaces"
import { useGuideSample } from "./guide-sample"
import { ExampleFile, SaveFile } from "./example-file"

function Instructions({example}:{example:Example}) {
  return <div className="run-example">
    <div><h3>{example.title}</h3><p>{example.summary}</p></div>
    <div>
    {example.id!=="javascript" ? <>
      <SaveFile example={example}/>
      <Snippet language="bash" label="Terminal" code={example.command}/>
      <a className="text-link" href={"https://github.com/Warkanlock/senuelo/blob/main/docs/wiki/Examples.md#"+example.id}>
        {example.name} guide <ArrowUpRightIcon size={16}/>
      </a>
    </> : <>
      <div className="downloads">
        <Button asChild><a href="./senuelo.mjs" download><DownloadSimpleIcon size={18}/>Download module</a></Button>
        <ExampleFile file={example}/>
      </div>
      <Snippet language="bash" label="Terminal" code={example.command}/>
      <a className="text-link" href="#javascript">Look up the record by ID <ArrowUpRightIcon size={16}/></a>
    </>}
    </div>
  </div>
}

export function GetStarted({selection}:{selection:ReturnType<typeof useInterface>}) {
  const {current:field,count,programs:{examples}} = useGuideSample()
  const current = examples.findIndex(example=>example.id===selection.language)
  const [playing,play] = useState(false)
  const start = useRef<HTMLElement>(null)
  function move(index:number,preview=false) {
    const next = (index + examples.length) % examples.length
    if (preview) selection.preview(examples[next].id)
    else selection.choose(examples[next].id,true)
  }

  useEffect(()=>{
    function follow() {
      play(false)
      if (location.hash.startsWith("#start-")) start.current?.scrollIntoView()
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
    // Selecting an interface in the companion installer ends the preview too.
    const installer = document.getElementById("examples")
    installer?.addEventListener("focusin",stop)
    document.addEventListener("visibilitychange",stop)
    const timer = window.setTimeout(()=>move(current+1,true),9000)
    return ()=>{
      viewport.disconnect()
      installer?.removeEventListener("focusin",stop)
      document.removeEventListener("visibilitychange",stop)
      window.clearTimeout(timer)
    }
  },[playing,current])

  return <section id="packed-examples" ref={start} className="showcase exercise" aria-labelledby="start-title">
    <LessonHeader at="packed-examples"/>
    <div className="section-head">
      <h3 id="start-title">One packed record per field</h3>
      <div className="cycle">
        <button type="button" aria-label="Previous example" onClick={()=>{play(false);move(current-1)}}><CaretLeftIcon size={18}/></button>
        <button type="button" aria-label={playing?"Pause examples":"Play examples"} onClick={()=>play(!playing)}>
          {playing ? <PauseIcon weight="fill"/> : <PlayIcon weight="fill"/>}
          <span>{playing?"Pause":"Play"} examples</span>
        </button>
        <button type="button" aria-label="Next example" onClick={()=>{play(false);move(current+1)}}><CaretRightIcon size={18}/></button>
      </div>
    </div>
    <p>Each program recovers <code>{field.value}</code> for the {field.worker.toLowerCase()}. Start with the <a href="#start">installer and prerequisites</a>, <a href="#configurable">change the decoy count</a> or compare <a href="#separate-rows">separate rows</a>.</p>
    <Tabs value={selection.language} onValueChange={id=>{play(false);selection.choose(id,true)}}>
      <TabsList aria-label="Language or database" onFocus={()=>play(false)}>
        {examples.map(e=><TabsTrigger key={e.id} value={e.id}>
          {(e.id==="sqlite" || e.id==="postgresql") && <DatabaseIcon size={16} aria-hidden="true"/>}<span id={"start-"+e.id}>{e.name}</span>
        </TabsTrigger>)}
      </TabsList>
      {examples.map(e=><TabsContent key={e.id+field.row+count} value={e.id} className="spread" onFocus={()=>play(false)}
        onPointerDown={()=>play(false)} onWheel={()=>play(false)}>
        <Instructions example={e}/>
        <div className="sample-source" data-example={e.id}>
          <Snippet language={e.language} label={e.label} code={e.source}/>
          <samp><span>Output</span><b>{e.output}</b></samp>
          <p className="hint">{e.id==="shell" ?
            <>The script removes its temporary files on exit. Keep persistent keys outside the data directory.</> :
            "This example uses a temporary key. Keep real values out of source code and logs."}</p>
        </div>
      </TabsContent>)}
    </Tabs>
    <LessonPath at="packed-examples"/>
  </section>
}
