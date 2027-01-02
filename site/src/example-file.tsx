import { useEffect, useState } from "react"
import type { Example } from "./interfaces"
import type { Field } from "./demo"
import { installCLI, repo } from "./commands"
import { Snippet } from "./snippet"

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

type NodeExample = Pick<Example,"source"|"label"|"command">

export function NodeFile({example}:{example:NodeExample}) {
  return <>Save the JavaScript as <ExampleFile file={example}/> next to <a href="./senuelo.mjs" download>senuelo.mjs</a>. Run <code>{example.command}</code>.</>
}

export function NodeSetup({example,children}:{example:NodeExample,children:React.ReactNode}) {
  return <>
    <p>In an empty folder, paste the commands into Bash or Zsh. They download the module and {children}.</p>
    <p>To run from files, save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <ExampleFile file={example}/> together. Then run <code>{example.command}</code>.</p>
  </>
}

export function SaveFile({example}:{example:Example}) {
  if (example.id==="shell") return <p>Save <ExampleFile file={example}/> in this folder and run it with the installed CLI.</p>
  return <p>Save <ExampleFile file={example}/> in {example.directory ?
    <code>{example.directory}</code> : "the repository root"}. Run from the repository root.</p>
}

export function InstallCLI() {
  return <>
    <p>On macOS or Linux (ARM64 or x86_64), sign in with <code>gh auth login</code>. Run this in a new folder. The installer checks the download and leaves existing binaries in place.</p>
    <Snippet language="bash" label="Install the CLI and run the demo" code={installCLI}/>
    <p>The installation check prints <code>demo_8142</code>. Check <code>"$HOME/.local/bin/senuelo" --version</code>. See the <a href={repo+"/tree/main/cmd/senuelo"}>CLI guide</a> for existing binaries, upgrades and offline use.</p>
  </>
}

export function ExampleNote({field,count}:{field:Field,count:number}) {
  return <p className="example-note">
    <strong>{field.scenario}</strong> · {count} {count===1?"decoy":"decoys"} · <a href="#sample">Change sample</a>
    <small>Each run uses <code>{field.value}</code> and a fresh key. Your edits stay out of the code.</small>
  </p>
}
