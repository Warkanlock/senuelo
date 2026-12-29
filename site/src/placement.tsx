import { memo } from "react"
import { ArrowClockwiseIcon, ArrowRightIcon, LockKeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { short, type Opened } from "./demo"
import type { StackProps } from "./stack"

type Props = Pick<StackProps,"stage"|"sample"|"candidates"> & {
  opened:Opened|null, advance:()=>void, viewStored:()=>void, error:string
}

// One bar per ciphertext byte, using the same intensity levels as the 3D stack.
const Stripe = memo(function Stripe({shades}:{shades:number[]}) {
  const paths = ["","","",""]
  shades.forEach((shade,i)=>{paths[shade]+=`M${i+.5} 0v20`})
  return <svg className="stripe" aria-hidden="true" viewBox="0 0 256 20" preserveAspectRatio="none">
    {paths.map((d,i)=><path key={i} d={d} stroke="currentColor" opacity={(i+1)/4}/>)}
  </svg>
})

export function Placement({opened,stage,candidates,sample,advance,viewStored,error}:Props) {
  const input=stage==="field"
  return <div className="placement">
    <ol className="steps" role="list" aria-label="How Señuelo saves and reads a secret">
      <li>
        <h3>Pick a random slot for the secret</h3>
        <p>A v1 record has four slots. On each save, every slot has a 1 in 4 chance of holding the secret. The decoys fill the remaining slots in order.</p>
      </li>
      <li>
        <h3>Encrypt each value and its label</h3>
        <p>Señuelo marks each value as real or a decoy. It adds padding so all four take up the same space, then encrypts each value with its label.</p>
      </li>
      <li>
        <h3>Save the four slots together</h3>
        <p>Your app puts a new random reference in the original row. A second table holds all four slots in one row. Keep the key outside the database.</p>
      </li>
      <li>
        <h3>Read the whole record</h3>
        <p>Your app finds the record using its key, the reference and the field details. Señuelo checks all four slots and returns only the secret. The query never singles out one slot.</p>
      </li>
    </ol>
    <div className="placement-demo" id="slots" data-stage={stage}>
      <h3>{input?"Before encryption":opened?"Where each value landed":"What a database copy shows"}</h3>
      {stage==="stored" && <dl className="snapshot-values">
        <div><dt>Reference</dt><dd><code>{short(sample.code)}</code></dd></div>
        <div><dt>Lookup token</dt><dd><code>{short(sample.token)}</code></dd></div>
      </dl>}
      {input ? <dl className="input-values" aria-label="Values before encryption">
        {candidates?.map(({role,text})=><div key={role}>
          <dt>{role}</dt><dd><code>{text || "Enter a sample"}</code></dd>
        </div>)}
      </dl> :
      <dl className="record-values" aria-label={opened?"Slot order in this example":"Stored slots"}>
        {sample.slots.map(({index,shades})=>
          <div key={index} data-real={opened ? opened.position===index : undefined}>
            <dt>Slot {index}</dt>
            <dd>{opened ? <>
              <span>{opened.candidates[index].role}</span>
              <code>{opened.candidates[index].text}</code>
            </> : <>
              <LockKeyIcon aria-label="Encrypted" size={16}/>
              <Stripe shades={shades}/><span>296 bytes</span>
            </>}</dd>
          </div>)}
      </dl>}
      <div className="placement-note" role="status">
        {error ? <p>{error} <a href="#storage">Edit sample</a></p> :
          input ? <p>These are the inputs your app supplies. Save them to see what someone with both tables would get.</p> :
          opened ? <p>Your secret landed in <strong>slot {opened.position}</strong>. This page remembers the inputs to show you the placement. Your worker gets only the original value.</p> :
          <p>The two identifiers are shortened here. Each stripe shows encrypted bytes. All four slots have the same size, with no visible label for the real one.</p>}
      </div>
      <div className="flow-note">
        <Button type="button" onClick={advance}>
          {input?"Add secret":opened?"Save again":"Open secret"}
          {opened ? <ArrowClockwiseIcon size={16}/> : <ArrowRightIcon size={16}/>}
        </Button>
        {opened ? <button className="show-copy" type="button" onClick={viewStored}>Show database copy</button> :
          <a href="#storage">{input?"Change sample":"See reference"} ↑</a>}
      </div>
    </div>
  </div>
}
