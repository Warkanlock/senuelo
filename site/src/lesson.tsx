import { ArrowRightIcon } from "@phosphor-icons/react/ssr"
import { useGuideSample } from "./guide-sample"
import { FlockArt } from "./guide-flock"
import { SamplePond } from "./sample-pond"

const lessons = [
  ["sample", "Encrypt a value"],
  ["flow", "Find the original"],
  ["value-rows", "Compare layouts"],
  ["use-cases", "Test another ID"],
  ["packed-examples", "Run the code"],
] as const

type Lesson = typeof lessons[number][0]

export function LessonHeader({at}:{at:Lesson}) {
  const {current,count,selection,stage,opened} = useGuideSample()
  const captions = {
    "value-rows": `Pack all ${count+1} encrypted values in one record or give each its own row.`,
    "use-cases": "The worker needs the original ID to find this group of encrypted values.",
    "packed-examples": "The code uses the preset value and a fresh key. Your edits stay in this tab."
  }
  return <>
    <nav className="lesson-index" aria-label="Guide steps">
      {lessons.map(([id,title],i)=>
        <a key={id} href={"#"+id} aria-current={at===id?"step":undefined}>
          <span>{i+1}</span> <b>{title}</b>
        </a>)}
    </nav>
    {at==="sample" || at==="flow" ? <SamplePond {...selection} stage={stage} original={opened?.position}/> :
      <div className="lesson-flock">
        <FlockArt rows={count+1}/>
        <div>
          <strong>{current.name} · {count} {count===1?"decoy":"decoys"}</strong>
          <p>{count>7 && "Showing 8 of "+(count+1)+". "}{captions[at]}</p>
        </div>
      </div>}
  </>
}

export function LessonPath({at}:{at:Lesson}) {
  const step = lessons.findIndex(([id])=>id===at)
  const next = lessons[step+1]
  return <nav className="lesson-path" aria-label="Interactive guide">
    <span>Step {step+1} of {lessons.length}</span>
    <div aria-hidden="true">
      {lessons.map(([id],index)=><i key={id} data-current={index===step}/>)}
    </div>
    {next ? <a href={"#"+next[0]}>{next[1]} <ArrowRightIcon aria-hidden="true" size={16}/></a> :
      <a href="./spec/#10-configurable-records">Read the format <ArrowRightIcon aria-hidden="true" size={16}/></a>}
  </nav>
}
