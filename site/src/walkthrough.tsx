import { useState } from "react"
import { MinusIcon, PlusIcon, ArrowRightIcon, ArrowCounterClockwiseIcon, CaretDownIcon,
  CheckCircleIcon, DatabaseIcon, KeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Stack, type StackProps } from "./stack"
import { fields, short, type Opened } from "./demo"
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

type Props = StackProps & {
  changeCount:CountProps["changeCount"],
  field:number, changeField:(index:number)=>void, draft:string, edit:(text:string)=>void,
  opened:Opened | null, error:string, advance:()=>void
}

export function Walkthrough({field,changeField,changeCount,draft,edit,opened,error,advance,...stack}:Props) {
  const {stage,sample} = stack
  const input = stage==="field"
  return <section id="storage" className="hero">
    <div className="walkthrough">
      <div className="intro">
        <h2>How much space does one value take?</h2>
        <p className="summary">{input ? "Change the decoy count to compare the space each layout needs." :
          `One value and ${sample.slots.length-1} ${sample.slots.length===2?"decoy":"decoys"} fit in one packed record or ${sample.slots.length} separate rows.`}</p>
        <form className="try" onSubmit={e=>{e.preventDefault();advance()}} autoComplete="off">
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
            "Each layer represents one value. Encrypt the sample to see what the database keeps." : opened ?
            `The service recovered the value from slot ${opened.position}. Only this demo tracks where each decoy went.` :
            "Your table keeps this reference. The service needs the key to recover the original.")}</p>
        </form>
        <StorageSizes slots={sample.slots.length}/>
        <div className="demo-links">
          <a className="quick-link" href="#value-rows" onClick={input ? advance : undefined}>Compare tables <ArrowRightIcon size={16}/></a>
          {input ? <a className="quick-link" href="./guides.html#configurable">How to choose decoys <ArrowRightIcon size={16}/></a> :
            !opened && <button type="button" className="quick-link" onClick={()=>changeField(field)}>Reset sample <ArrowCounterClockwiseIcon size={16}/></button>}
        </div>
      </div>
      <Stack {...stack}/>
    </div>
  </section>
}
