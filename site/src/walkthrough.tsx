import { LessonHeader, LessonPath } from "./lesson"
import { useState } from "react"
import { MinusIcon, PlusIcon, ArrowRightIcon, ArrowCounterClockwiseIcon, CaretDownIcon,
  CheckCircleIcon, DatabaseIcon, KeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Stack } from "./stack"
import { fields, short } from "./demo"
import { SampleControls, useGuideSample } from "./guide-sample"
import { storageSizes } from "./fixture"

type CountProps = {count:number, changeCount:(count:number)=>void}

function StorageSizes({slots}:{slots:number}) {
  const sizes = storageSizes(slots)
  return <div className="storage-sizes" aria-live="polite" aria-atomic="true">
    <dl aria-label="Storage per field">
      <div><dt>Packed record</dt><dd>1 row</dd><dd data-size="packed">{sizes.packed.toLocaleString("en-US")} B</dd></div>
      <div><dt>Separate rows</dt><dd>{slots} rows</dd><dd data-size="rows">{sizes.rows.toLocaleString("en-US")} B</dd></div>
    </dl>
    <p>Separate rows add {(sizes.rows-sizes.packed).toLocaleString("en-US")} B. Both totals include the reference and IDs, before database overhead.</p>
  </div>
}

function DecoyCount({count,changeCount}:CountProps) {
  const [blank,setBlank] = useState(false)
  function update(value:number) {
    setBlank(false)
    changeCount(Math.min(255,Math.max(1,Math.round(value))))
  }
  return <div className="decoy-count">
    <button type="button" aria-label="Remove decoy" disabled={count===1} onClick={()=>update(count-1)}>
      <MinusIcon size={14} weight="bold"/>
    </button>
    <label>
      <input id="decoy-count" type="number" inputMode="numeric" min={1} max={255} required
        title="Choose 1 to 255 decoys" aria-label="Decoy count" value={blank?"":count}
        style={{width:(String(count).length+.35)+"ch"}}
        onFocus={e=>e.currentTarget.select()} onBlur={()=>setBlank(false)}
        onChange={e=>e.currentTarget.value==="" ? setBlank(true) : update(e.currentTarget.valueAsNumber)}/>
      {count===1?"decoy":"decoys"}
    </label>
    <button type="button" aria-label="Add decoy" disabled={count===255} onClick={()=>update(count+1)}>
      <PlusIcon size={14} weight="bold"/>
    </button>
  </div>
}

function SavedCount() {
  const {count,changeCount,saved} = useGuideSample()
  const [retained,keep] = useState<readonly string[]|null>(null)
  if (!saved) return null
  return <>
    <button type="button" className="quick-link" aria-expanded={!!retained} onClick={()=>keep(retained ? null : saved.decoys)}>
      {retained ? "Done" : "Change decoy count"}
    </button>
    {retained && <div className="saved-count">
      <DecoyCount count={count} changeCount={next=>{
        // Typing 10 passes through 1. Keep the original inputs through that edit.
        const pool = saved.decoys.length>retained.length ? saved.decoys : retained
        keep(pool)
        changeCount(next,pool)
      }}/>
      <p className="hint">Each change keeps your value and creates a new reference.</p>
    </div>}
  </>
}

export function Walkthrough() {
  const {field,changeField,changeCount,draft,edit,opened,error,advance,stage,selection} = useGuideSample()
  const {sample} = selection
  const input = stage==="field"
  return <section id="sample" className="exercise" aria-label="Compare storage sizes">
    <SampleControls/>
    <LessonHeader at="sample"/>
    <div className="walkthrough">
      <div className="intro">
        <p className="summary">{input ? "Pick a duck to see its value. Choose 1 to 255 decoys, then encrypt the group." :
          opened ? `The service checked all ${sample.slots.length} values. Slot ${opened.position} held the original.` :
          "Each duck now represents an encrypted slot. Select one to see a few of its bytes."}</p>
        <form className="try" onSubmit={e=>{e.preventDefault();opened ? changeField(field) : advance()}} autoComplete="off">
          <div className="try-heading">
            {input ? <>
              <div className="chooser">
                <select aria-label="Sample field" value={field} onChange={e=>changeField(Number(e.target.value))}>
                  {fields.map(({name},i)=><option key={name} value={i}>{name}</option>)}
                </select>
                <CaretDownIcon size={14} weight="bold" aria-hidden="true"/>
              </div>
              <DecoyCount count={sample.slots.length-1} changeCount={changeCount}/>
            </> : <>
              <label htmlFor="result">{opened?"Recovered value":"Saved reference"}</label>
              <a href="#slots">{opened?"See placement":"See stored values"} →</a>
            </>}
          </div>
          <div className="try-value">
            {input ? <><KeyIcon size={20} aria-hidden="true"/><input id="secret" aria-label="Sample secret" value={draft} onChange={e=>edit(e.target.value)}
              autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="off" aria-describedby="demo-help" aria-invalid={!!error}/></> :
              <>{opened ? <CheckCircleIcon size={20} aria-hidden="true"/> : <DatabaseIcon size={20} aria-hidden="true"/>}
                <output id="result">{opened?.value ?? short(sample.code)}</output></>}
            <Button type="submit" className="advance primary">
              {input ? "Encrypt" : opened ? "Start over" : "Recover"}
              {opened ? <ArrowCounterClockwiseIcon size={18}/> : <ArrowRightIcon size={18}/>}
            </Button>
          </div>
          <p id="demo-help" className="hint" role="status">{error || (input ?
            "Use a fictional value. This tab keeps your sample and its temporary key across refreshes." : opened ?
            "Select any duck to inspect its value. Only this guide shows the decoys after recovery." :
            "The service uses this reference, the field details and its key to find and check every value.")}</p>
        </form>
      </div>
      <div>
        <StorageSizes slots={sample.slots.length}/>
        <div className="demo-links">
          <a className="quick-link" href="#value-rows" onClick={input ? advance : undefined}>Compare tables <ArrowRightIcon size={16}/></a>
          {!input && <SavedCount/>}
          {input && <a className="quick-link" href="#automatic-decoys">Generate decoys <ArrowRightIcon size={16}/></a>}
        </div>
      </div>
    </div>
    <details className="inspect-stack">
      <summary>Inspect the {input ? "inputs" : "encrypted slots"} in 3D</summary>
      <p>Each layer represents one duck. {input ? "Select a layer to inspect its input." : "Select a layer and trace its bytes in the packed record."}</p>
      <Stack {...selection} stage={stage}/>
    </details>
    <LessonPath at="sample"/>
  </section>
}
