import { LessonHeader, LessonPath } from "./lesson"
import { useRef, useState } from "react"
import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react/ssr"
import { short, type RowsExample } from "./demo"
import { useGuideSample } from "./guide-sample"
import { RowCosts } from "./decoy-costs"
import { storageSizes } from "./fixture"
import { Button } from "./ui/button"

type Layout = "packed" | "rows"
const pageSize = 8
const bytes = (size:number)=>size.toLocaleString("en-US")+" bytes"

// Sample the same number of bytes across each cell, even for a large packed record.
function ByteStrip({hex}:{hex:string}) {
  const bars = ["","","",""]
  for (let i=0;i<48;i++) {
    const offset = 2*Math.floor(i*(hex.length/2-1)/47)
    const shade = parseInt(hex.slice(offset,offset+2),16)>>6
    bars[shade] += `M${i+.5} 0v16`
  }
  return <svg aria-hidden="true" viewBox="0 0 48 16" preserveAspectRatio="none">
    {bars.map((d,i)=><path key={i} d={d} stroke="currentColor" opacity={(i+1)/4}/>)}
  </svg>
}

type CopyProps = {
  example:RowsExample, layout:Layout, fetched?:ReadonlySet<string> | null,
  start:number, page:(next:number)=>void, reset:()=>void
}

function DatabaseCopy({example,layout,fetched,start,page,reset}:CopyProps) {
  const separate = layout==="rows"
  const total = example.rows.length
  const items = separate ? example.rows.slice(start,start+pageSize) : [{id:example.token,slot:example.record}]
  return <div className="rows-copy">
    <div className="rows-origin">Application reference <code className="rows-reference">{short(example.reference)}</code></div>
    <table>
      <caption>{separate ? `Two fields share ${total} rows, sorted by ID.` : "Two fields occupy two rows. Only yours is shown."}</caption>
      <thead><tr>
        <th scope="col">{separate?"Row ID":"Lookup token"} <small>32 bytes</small></th>
        <th scope="col">{separate?"Encrypted slot":"Record"} <small>{bytes(items[0].slot.length/2)}</small></th>
      </tr></thead>
      <tbody>{items.map(({id,slot})=>{
        const found = fetched?.has(id)
        return <tr key={id} data-fetched={found || undefined}>
          <td><code>{short(id)}</code>{found && <CheckCircleIcon role="img" aria-label="Fetched" weight="fill" size={16}/>}</td>
          <td><div><ByteStrip hex={slot}/><code>{short(slot)}</code></div></td>
        </tr>
      })}</tbody>
    </table>
    {fetched && <div className="rows-legend">
      <span><CheckCircleIcon weight="fill" size={16} aria-hidden="true"/>Fetched (worker view only)</span>
      <button type="button" data-reset="" onClick={reset}>Show database copy</button>
    </div>}
    {separate && total>pageSize && <div className="rows-pager">
      <button type="button" aria-label="Previous value rows" disabled={!start}
        onClick={()=>page(start-pageSize)}><CaretLeftIcon size={16}/></button>
      <select aria-label="Show value rows" value={start} onChange={e=>page(Number(e.target.value))}>
        {Array.from({length:Math.ceil(total/pageSize)},(_,i)=>{
          const first = i*pageSize
          return <option key={first} value={first}>Rows {first+1}–{Math.min(first+pageSize,total)} of {total}</option>
        })}
      </select>
      <button type="button" aria-label="Next value rows" disabled={start+pageSize>=total}
        onClick={()=>page(start+pageSize)}><CaretRightIcon size={16}/></button>
    </div>}
    <p className="hint">{separate ?
      "No label connects the rows. Query logs and physical storage can still reveal which rows belong together." :
      "The record reveals the decoy count. It hides which entry holds the original."}</p>
  </div>
}

function Comparison({example,slots}:{example:RowsExample,slots:number}) {
  const [layout,choose] = useState<Layout>("rows")
  const [start,page] = useState(0)
  const [fetched,mark] = useState<ReadonlySet<string> | null>()
  const sizes = storageSizes(slots)
  const view = useRef<HTMLDivElement>(null)
  const outcome = fetched ? "verified" : fetched===null ? "failed" : "idle"
  const separate = layout==="rows"
  function change(next:Layout) {
    choose(next)
    mark(undefined)
  }
  function read(omit:boolean) {
    const result = example.read(layout,omit)
    if (!result) return mark(null)
    const ids = new Set(result)
    mark(ids)
    if (separate && !example.rows.slice(start,start+pageSize).some(row=>ids.has(row.id))) {
      const first = example.rows.findIndex(row=>ids.has(row.id))
      if (first>=0) page(first-first%pageSize)
    }
    requestAnimationFrame(()=>view.current?.querySelector("[data-fetched]")?.scrollIntoView?.({block:"nearest"}))
  }
  return <div className="rows-compare" ref={view}>
    <div className="rows-choice">
      <p>{separate ? "Two fields share a table. Which rows belong to this reference?" :
        "One row holds the value and all its decoys."} Select <strong>Read field</strong> to highlight the rows the service retrieves.</p>
      <div role="group" aria-label="Storage per field" className="rows-switch">
        <button type="button" data-layout="packed" aria-pressed={!separate} onClick={()=>change("packed")}>
          Packed record <span>{bytes(sizes.packed)}</span>
        </button>
        <button type="button" data-layout="rows" aria-pressed={separate} onClick={()=>change("rows")}>
          Separate rows <span>{bytes(sizes.rows)}</span>
        </button>
      </div>
      <p className="hint">Sizes include the reference and IDs, before database overhead.</p>
    </div>
    <div className="rows-read">
      <h3>What the service reads</h3>
      <p>{separate ?
        `The service uses its key to find ${slots} rows. One holds your value. ${slots===2?"The other holds a decoy.":"The other "+(slots-1)+" hold decoys."}` :
        "The service uses its key to find one row, then checks every value inside it."}</p>
      <div className="rows-actions">
        <Button type="button" data-read="complete" onClick={()=>read(false)}>Read field</Button>
        <Button type="button" data-read="omit" variant="outline" onClick={()=>read(true)}>
          {separate?"Try a missing row":"Try a short record"}
        </Button>
      </div>
      <p role="status" className="hint" data-outcome={outcome}>
        {outcome==="verified" ? <><CheckCircleIcon size={18} aria-hidden="true"/>The service checked all {slots} encrypted values and recovered the original.</> :
          outcome==="failed" ? <><XCircleIcon size={18} aria-hidden="true"/>Incomplete record. No value returned. Every entry is required, including the decoys.</> :
          "Both layouts need every encrypted value, including the decoys."}
      </p>
    </div>
    <DatabaseCopy example={example} layout={layout} fetched={fetched} start={start} page={page} reset={()=>mark(undefined)}/>
  </div>
}

export function ValueRows() {
  const {count,saved,advance,error} = useGuideSample()
  const example = saved?.example
  return <section id="value-rows" className="exercise" aria-labelledby="rows-title">
    <LessonHeader at="value-rows"/>
    <div className="rows-heading">
      <h3 id="rows-title">Compare the layouts</h3>
      <a href="#row-example">See the code</a>
    </div>
    {example ? <Comparison key={example.reference} example={example} slots={count+1}/> :
      <div className="rows-start">
        <p>Use one value and {count} {count===1?"decoy":"decoys"} from the <a href="#sample">sample</a>. Read all the rows, then try again with one missing.</p>
        <div>
          <Button type="button" data-save="" onClick={advance}>Save and compare</Button>
          {error && <p role="alert">{error} <a href="#sample">Edit sample</a></p>}
        </div>
      </div>}
    <p className="hint layout-note">This guide shows the same encrypted data in two layouts. Store just one in your app. Keeping both lets someone match the copies.</p>
    <LessonPath at="value-rows"/>
    <RowCosts key={count} count={count}/>
  </section>
}
