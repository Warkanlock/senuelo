import { memo } from "react"
import { ArrowClockwiseIcon, ArrowRightIcon, CaretLeftIcon, CaretRightIcon, LockKeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { customerPhone, short, type Opened } from "./demo"
import { useGuideSample } from "./guide-sample"
import type { StackProps } from "./stack"

type Props = Pick<StackProps,"stage"|"sample"|"candidates"|"selected"|"inspect"> & {
  opened:Opened|null, advance:()=>void, viewStored:()=>void, error:string
}

// Both lists follow the slot selected in the stack, including after a read.
const pageSize=4
const pageStart=(selected:number)=>selected-selected%pageSize
export function visibleSlots({sample,selected}:Pick<StackProps,"sample"|"selected">) {
  const start=pageStart(selected)
  return sample.slots.slice(start,start+pageSize)
}

type WindowProps = Pick<StackProps,"stage"|"sample"|"selected"|"inspect">

export function SlotWindow({sample,stage,selected,inspect}:WindowProps) {
  const count=sample.slots.length
  if (count<=pageSize) return null
  const first=pageStart(selected)
  const noun=stage==="field"?"input":"slot"
  const label=stage==="field"?"Input":"Slot"
  return <div className="slot-window">
    <button type="button" aria-label={"Previous "+noun+"s"} disabled={!first}
      onClick={()=>inspect(first-pageSize)}><CaretLeftIcon size={16}/></button>
    <select aria-label={"Show "+noun+"s"} value={first} onChange={e=>inspect(Number(e.target.value))}>
      {Array.from({length:Math.ceil(count/pageSize)},(_,i)=>{
        const start=i*pageSize, end=Math.min(count,start+pageSize)-1
        return <option key={start} value={start}>{start===end?`${label} ${start}`:`${label}s ${start}–${end}`}</option>
      })}
    </select>
    <button type="button" aria-label={"Next "+noun+"s"} disabled={first+pageSize>=count}
      onClick={()=>inspect(first+pageSize)}><CaretRightIcon size={16}/></button>
  </div>
}

// One bar per ciphertext byte, using the same intensity levels as the 3D stack.
const Stripe = memo(function Stripe({shades}:{shades:number[]}) {
  const paths = ["","","",""]
  shades.forEach((shade,i)=>{paths[shade]+=`M${i+.5} 0v20`})
  return <svg className="stripe" aria-hidden="true" viewBox="0 0 256 20" preserveAspectRatio="none">
    {paths.map((d,i)=><path key={i} d={d} stroke="currentColor" opacity={(i+1)/4}/>)}
  </svg>
})

export function Placement(props:Props) {
  const {opened,stage,candidates,sample,advance,viewStored,error}=props
  const {current} = useGuideSample()
  const input=stage==="field"
  const count=sample.slots.length
  const slots=visibleSlots(props)
  return <div className="placement">
    <ol className="steps" role="list" aria-label="How Señuelo saves and reads a secret">
      <li>
        <h3>Pick a random slot for the secret</h3>
        <p>Each slot has a 1 in {count} chance of holding your secret. The {count===2?"decoy fills the other slot":"decoys fill the remaining slots in order"}. Guessing the position still leaves the value encrypted.</p>
      </li>
      <li>
        <h3>Encrypt each value and its label</h3>
        <p>Señuelo marks each value as real or a decoy. It adds padding so all values take up the same space, then encrypts each value with its label. No label stays visible in storage.</p>
      </li>
      <li>
        <h3>Group the encrypted values</h3>
        <p>Your app puts a random reference in the original row. A second table holds all {count} slots in one row. You can also <a href="#value-rows">store each slot separately</a>. Keep the key outside the database.</p>
      </li>
      <li>
        <h3>Read the whole record</h3>
        <p>After authorization, the worker finds the record with its key, the reference and the field details. Señuelo checks all {count} slots locally. It returns only the secret. If even one decoy fails a check, the worker gets no value.</p>
      </li>
    </ol>
    <div className="placement-demo" id="slots" data-stage={stage}>
      <h3>{input?"Before encryption":opened?"Where each value landed":"Database copy of a packed record"}</h3>
      {current===customerPhone && <p>Here are customer {current.id}’s {count} encrypted rows as one record. <a href="#value-rows">Compare all {2*count} rows</a>.</p>}
      <SlotWindow {...props}/>
      {stage==="stored" && <dl className="snapshot-values">
        <div><dt>Reference</dt><dd><code>{short(sample.code)}</code></dd></div>
        <div><dt>Lookup token</dt><dd><code>{short(sample.token)}</code></dd></div>
      </dl>}
      {input ? <dl className="input-values" aria-label="Values before encryption">
        {slots.map(({index})=><div key={index} data-inspected={props.selected===index || undefined} data-real={index===0}>
          <dt>{candidates?.[index].role}</dt><dd><code>{candidates?.[index].text || "Enter a sample"}</code></dd>
        </div>)}
      </dl> :
      <dl className="record-values" aria-label={opened?"Slot order in this example":"Stored slots"}>
        {slots.map(({index,shades})=>
          <div key={index} data-inspected={props.selected===index || undefined} data-real={opened ? opened.position===index : undefined}>
            <dt>Slot {index}</dt>
            <dd>{opened ? <>
              <span>{opened.candidates[index].role}</span>
              <code>{opened.candidates[index].text}</code>
            </> : <>
              <LockKeyIcon role="img" aria-label="Encrypted" size={16}/>
              <Stripe shades={shades}/><span>296 bytes</span>
            </>}</dd>
          </div>)}
      </dl>}
      <div className="placement-note" role="status">
        {error ? <p>{error} <a href="#sample">Edit sample</a></p> :
          input ? <p>These are the inputs in the order your app supplies them. Select <strong>Encrypt</strong> to see what gets stored.</p> :
          opened ? <p>Your secret landed in <strong>{count>pageSize ?
            <button className="show-position" type="button" onClick={()=>props.inspect(opened.position)}
              aria-label={"Show secret in slot "+opened.position}>slot {opened.position}</button> :
            <>slot {opened.position}</>}</strong>. The demo shows each label after verification. Your worker gets only the original value.</p> :
          <p>Each stripe shows encrypted bytes. The header reveals the decoy count. All slots have the same size, with no visible label marking the secret.</p>}
      </div>
      <div className="flow-note">
        <Button type="button" onClick={advance}>
          {input?"Encrypt":opened?"Save again":"Recover"}
          {opened ? <ArrowClockwiseIcon size={16}/> : <ArrowRightIcon size={16}/>}
        </Button>
        {opened ? <button className="show-copy" type="button" onClick={viewStored}>Show database copy</button> :
          <a href="#sample">{input?"Change sample":"See reference"} →</a>}
      </div>
    </div>
  </div>
}
