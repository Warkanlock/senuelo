import { memo } from "react"
import { ArrowClockwiseIcon, ArrowRightIcon, LockKeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import type { Opened } from "./demo"
import type { StackProps } from "./stack"

type Props = Pick<StackProps,"stage"|"sample"|"candidates"> & {
  opened:Opened|null, advance:()=>void, error:string
}

// One bar per ciphertext byte, using the same intensity levels as the 3D stack.
const Stripe = memo(function Stripe({shades}:{shades:number[]}) {
  const paths = ["","","",""]
  shades.forEach((shade,i)=>{paths[shade]+=`M${i+.5} 0v20`})
  return <svg className="stripe" aria-hidden="true" viewBox="0 0 256 20" preserveAspectRatio="none">
    {paths.map((d,i)=><path key={i} d={d} stroke="currentColor" opacity={(i+1)/4}/>)}
  </svg>
})

export function Placement({opened,stage,candidates,sample,advance,error}:Props) {
  const input=stage==="field"
  return <div className="placement">
    <ol className="steps" role="list" aria-label="How Señuelo saves and reads a secret">
      <li>
        <h3>Pick a random slot for the secret</h3>
        <p>A record has four spaces called slots. On each save, every slot has a 1 in 4 chance of holding the secret. The decoys fill the remaining slots in order.</p>
      </li>
      <li>
        <h3>Encrypt each value and its label</h3>
        <p>Señuelo marks each value as real or a decoy. It adds padding so all four take up the same space, then encrypts each value with its label.</p>
      </li>
      <li>
        <h3>Save the four slots together</h3>
        <p>Your app puts a new random reference in the original row. A second table holds all four slots in one row. The key stays outside the database.</p>
      </li>
      <li>
        <h3>Read the whole record</h3>
        <p>Your app finds the record using its key, the reference and the field details. Señuelo decrypts and checks all four slots, reads the labels and returns only the secret.</p>
      </li>
    </ol>
    <div className="placement-demo" id="slots" data-stage={stage}>
      <h3>{input?"Before encryption":opened?"Where each value landed":"Four slots in one record"}</h3>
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
          input ? <p>The secret comes first in this input list. Save it to let Señuelo pick its slot.</p> :
          opened ? <p>Your secret landed in <strong>slot {opened.position}</strong>. The demo remembers the decoys to show you the order. Save again and any slot could hold the secret, including this one.</p> :
          <p>Each stripe shows the encrypted bytes in one slot. Open the record to see which slot holds your secret.</p>}
      </div>
      <div className="flow-note">
        <Button type="button" onClick={advance}>
          {input?"Add secret":opened?"Save again":"Open secret"}
          {opened ? <ArrowClockwiseIcon size={16}/> : <ArrowRightIcon size={16}/>}
        </Button>
        <a href="#storage">{input?"Change sample":opened?"See secret":"See reference"} ↑</a>
      </div>
    </div>
  </div>
}
