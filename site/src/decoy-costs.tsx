import { useState } from "react"

type Timing = {median:string, low:string, high:string}
type Measurement = {version:number, decoys:number, record:number, seal:Timing, open:Timing}
declare const COUNTS: Measurement[]

const choices = COUNTS.filter(row=>row.version===2)
const baseline = choices.find(row=>row.decoys===3)!
const bytes = (size:number) => size.toLocaleString("en-US")+" B"

function CostRow({name, first, second}:{name:string, first:number|Timing, second:number|Timing}) {
  const value = (cost:number|Timing) => typeof cost==="number" ? cost : Number(cost.median)
  const peak = Math.max(value(first), value(second))
  return <tr>
    <th scope="row">{name}</th>
    {[first,second].map((cost,index)=>
      <td key={index}>
        {typeof cost==="number" ? bytes(cost) : <>{cost.median} µs<small>{cost.low} to {cost.high}</small></>}
        <span aria-hidden="true"><span style={{width:value(cost)/peak*100+"%"}} /></span>
      </td>
    )}
  </tr>
}

export function DecoyCosts() {
  const [selected,select] = useState(choices.find(row=>row.decoys===7)!)
  return <div id="decoy-costs" className="spread">
    <div>
      <h2>What does another decoy cost?</h2>
      <p>Compare a packed record with three decoys against another count. Seven decoys give the real value eight possible positions. The worker has twice as many slots to check.</p>
      <fieldset>
        <legend>Decoys per field</legend>
        {choices.map(row=>
          <label key={row.decoys}>
            <input type="radio" name="comparison-decoys" value={row.decoys}
              checked={selected===row} onChange={()=>select(row)} />
            {row.decoys}
          </label>
        )}
      </fieldset>
      <p className="hint">The writer accepts 1 to 255 decoys. We measured eight counts. The count is public, so use the same count for fields that should look alike.</p>
    </div>
    <div>
      <div aria-live="polite" aria-atomic="true">
        <table aria-label="Per-field cost by decoy count">
          <thead><tr>
            <th scope="col">Cost</th>
            <th scope="col">{baseline.decoys} decoys</th>
            <th scope="col">{selected.decoys} {selected.decoys===1 ? "decoy" : "decoys"}</th>
          </tr></thead>
          <tbody>
            <CostRow name="Record" first={baseline.record} second={selected.record} />
            <CostRow name="Stored" first={baseline.record+64} second={selected.record+64} />
            <CostRow name="Seal" first={baseline.seal} second={selected.seal} />
            <CostRow name="Open" first={baseline.open} second={selected.open} />
          </tbody>
        </table>
      </div>
      <p className="hint">Compare bars within each row. Stored size includes the 32-byte reference and 32-byte lookup token. Each extra decoy adds 296 bytes.</p>
      <p className="hint">Median and range of nine Rust runs on a busy Apple M6. Times cover a 19-byte email in memory, excluding key setup, decoy generation and SQL. <a href="./spec/#107-measured-costs">See all measurements</a></p>
    </div>
  </div>
}

type LayoutTiming = {decoys:number, fields:number, layout:"packed"|"rows", read:Timing, write:Timing, remove:Timing}
declare const ROW_COSTS: LayoutTiming[]

const packed = ROW_COSTS.filter(row=>row.layout==="packed")

export function RowCosts({count}:{count:number}) {
  const [choice,choose] = useState(packed.some(row=>row.decoys===count) ? count : 3)
  const [single,separate] = ROW_COSTS.filter(row=>row.decoys===choice)
  return <details id="row-costs">
    <summary>Compare SQLite timings</summary>
    <div className="spread">
      <div>
        <p>Each read fetches a reference and checks the entire field. Separate rows add one indexed entry per slot. The worker fetches all of them in one query.</p>
        <fieldset>
          <legend>Measured decoy counts</legend>
          {packed.map(({decoys})=><label key={decoys}>
            <input type="radio" name="measured-layout" value={decoys}
              checked={choice===decoys} onChange={()=>choose(decoys)}/>
            {decoys}
          </label>)}
        </fieldset>
        <p className="hint">Changing this comparison leaves the sample intact.</p>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <table aria-label="SQLite time per field">
          <thead><tr><th scope="col">Operation</th><th scope="col">Packed</th><th scope="col">Separate</th></tr></thead>
          <tbody>
            <CostRow name="Read" first={single.read} second={separate.read}/>
            <CostRow name="Write" first={single.write} second={separate.write}/>
            <CostRow name="Delete" first={single.remove} second={separate.remove}/>
          </tbody>
        </table>
        <p className="hint">Median and range over five runs on an Apple M6, {single.fields} fields in memory. Each operation includes a transaction. Compare bars within each row. <a href="./spec/#109-sqlite-layout-measurements">Method and results</a></p>
      </div>
    </div>
  </details>
}
