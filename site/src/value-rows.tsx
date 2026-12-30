import { useRef, useState } from "react"
import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react/ssr"
import { short, type RowsExample } from "./demo"
import { RowCosts } from "./decoy-costs"
import { Button } from "./ui/button"

type Props = {count:number, example?:RowsExample, save:()=>void, error?:string}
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
      "The table has no group ID and no column marking the original. Physical storage and query logs can still reveal which rows belong together." :
      "The five-byte header gives the version and decoy count. The record groups all the slots without marking the original."}</p>
  </div>
}

function Comparison({example,slots}:{example:RowsExample,slots:number}) {
  const [layout,choose] = useState<Layout>("rows")
  const [start,page] = useState(0)
  const [fetched,mark] = useState<ReadonlySet<string> | null>()
  const packedSize = (example.record.length + example.reference.length + example.token.length)/2
  const row = example.rows[0]
  const separateSize = (example.reference.length + slots*(row.slot.length + row.id.length))/2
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
      <p>{separate ? "Two fields share a table. Which rows belong to your reference?" :
        "A single record groups all the slots for your field."} Select <strong>Read field</strong> to see what the worker fetches.</p>
      <div role="group" aria-label="Storage per field" className="rows-switch">
        <button type="button" data-layout="packed" aria-pressed={!separate} onClick={()=>change("packed")}>
          Packed record <span>{bytes(packedSize)}</span>
        </button>
        <button type="button" data-layout="rows" aria-pressed={separate} onClick={()=>change("rows")}>
          Separate rows <span>{bytes(separateSize)}</span>
        </button>
      </div>
      <p className="hint">Sizes include the reference and lookup IDs, before database overhead. This demo shows the same bytes in both layouts. Store only one layout so a reader cannot match the copies.</p>
    </div>
    <DatabaseCopy example={example} layout={layout} fetched={fetched} start={start} page={page} reset={()=>mark(undefined)}/>
    <div className="rows-read">
      <h4>Authorized read</h4>
      <p>{separate ?
        `The worker uses its key, the reference, field details and the policy’s decoy count to calculate ${slots} row IDs. It fetches every matching row and restores the slot order locally.` :
        "The app uses its key, the reference and field details to calculate one lookup token. It fetches the whole record."}</p>
      <div className="rows-actions">
        <Button type="button" data-read="complete" onClick={()=>read(false)}>Read field</Button>
        <Button type="button" data-read="omit" variant="outline" onClick={()=>read(true)}>
          {separate?"Try a missing row":"Try a short record"}
        </Button>
      </div>
      <p role="status" className="hint" data-outcome={outcome}>
        {outcome==="verified" ? <><CheckCircleIcon size={18} aria-hidden="true"/>The worker checked all {slots} slots and recovered one value. The marks show everything it fetched.</> :
          outcome==="failed" ? <><XCircleIcon size={18} aria-hidden="true"/>The record is incomplete. Even a missing decoy prevents recovery.</> :
          "Both layouts require every slot. Separating the rows doesn’t guarantee more privacy."}
      </p>
    </div>
  </div>
}

export function ValueRows({count,example,save,error}:Props) {
  return <section id="value-rows" aria-labelledby="rows-title">
    <div className="rows-heading">
      <h3 id="rows-title">One row per encrypted value</h3>
      <a href="./guides.html#separate-rows">Run the example</a>
    </div>
    {example ? <Comparison key={example.reference} example={example} slots={count+1}/> :
      <div className="rows-start">
        <p>See which rows an authorized worker fetches from a table shared by two fields.</p>
        <div>
          <Button type="button" data-save="" onClick={save}>Save and compare</Button>
          {error && <p role="alert">{error} <a href="#storage">Edit sample</a></p>}
        </div>
      </div>}
    <RowCosts key={count} count={count}/>
  </section>
}
