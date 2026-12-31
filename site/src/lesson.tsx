import { ArrowRightIcon } from "@phosphor-icons/react/ssr"

const lessons = [
  ["sample", "Encrypt a value"],
  ["flow", "Find the original"],
  ["value-rows", "Compare layouts"],
  ["use-cases", "Test another ID"],
  ["packed-examples", "Run the code"],
] as const

export function LessonPath({at}:{at:typeof lessons[number][0]}) {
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
