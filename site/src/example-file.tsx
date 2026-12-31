import { useEffect, useState } from "react"
import type { Example } from "./interfaces"
import type { Field } from "./demo"

export function ExampleFile({file}:{file:Pick<Example,"source"|"label">}) {
  const {source,label} = file
  const [url,setUrl] = useState("")
  useEffect(()=>{
    const href = URL.createObjectURL(new Blob([source],{type:"application/octet-stream"}))
    setUrl(href)
    return ()=>URL.revokeObjectURL(href)
  },[source])
  return url ? <a href={url} download={label}>{label}</a> : <code>{label}</code>
}

export function SaveFile({example}:{example:Example}) {
  return <p>Save <ExampleFile file={example}/> in {example.directory ?
    <code>{example.directory}</code> : "the repository root"}. Run from the repository root.</p>
}

export function ExampleNote({field,count,home=false}:{field:Field,count:number,home?:boolean}) {
  return <p className="example-note">
    <strong>{field.scenario}</strong> · {count} {count===1?"decoy":"decoys"} · <a href={home?"#demo":"#sample"}>Change sample</a>
    <small>Each run uses <code>{field.value}</code> and a fresh key. Your edits stay out of the code.</small>
  </p>
}
