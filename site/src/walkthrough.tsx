import { useState } from "react"
import { MinusIcon, PlusIcon, ArrowDownIcon, ArrowRightIcon, ArrowCounterClockwiseIcon, CaretDownIcon,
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
        <h1>One record or separate rows?</h1>
        <p className="summary">Señuelo encrypts your value and each decoy separately. A packed record groups them in one row. Separate rows give each entry its own ID.</p>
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
              <a href="#slots">{opened?"See placement":"See stored values"} ↓</a>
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
            "Each layer represents one value. Change the decoy count to compare storage costs." : opened ?
            `The service recovered the value from slot ${opened.position}. Only this demo tracks where each decoy went.` :
            "Your table keeps this reference. The service needs the key to recover the original.")}</p>
        </form>
        <StorageSizes slots={sample.slots.length}/>
        <div className="demo-links">
          <a className="quick-link" href="#value-rows" onClick={input ? advance : undefined}>Compare tables <ArrowDownIcon size={16}/></a>
          <a className="quick-link" href="./guides.html#configurable">Choose a decoy count <ArrowRightIcon size={16}/></a>
        </div>
      </div>
      <Stack {...stack}/>
    </div>
  </section>
}
