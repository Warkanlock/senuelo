import { useState } from "react"

type Timing = {median:string, low:string, high:string}
type Measurement = {version:number, decoys:number, record:number, seal:Timing, open:Timing}
declare const COUNTS: Measurement[]

const [baseline, ...choices] = COUNTS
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
      <p>Each extra decoy adds 296 bytes. A write encrypts one more slot, and a read checks it even if the real value comes first.</p>
      <fieldset>
        <legend>Decoys in v2</legend>
        {choices.map(row=>
          <label key={row.decoys}>
            <input type="radio" name="comparison-decoys" value={row.decoys}
              checked={selected===row} onChange={()=>select(row)} />
            {row.decoys}
          </label>
        )}
      </fieldset>
      <p className="hint">V2 accepts any count from 1 to 255. We measured eight. The count is public, so use the same count for fields that should look alike.</p>
    </div>
    <div>
      <div aria-live="polite" aria-atomic="true">
        <table aria-label="Per-field cost by wire format">
          <thead><tr>
            <th scope="col">Cost</th>
            {[baseline,selected].map(row=>
              <th scope="col" key={row.version}>v{row.version} · {row.decoys+1} slots</th>
            )}
          </tr></thead>
          <tbody>
            <CostRow name="Record" first={baseline.record} second={selected.record} />
            <CostRow name="Stored" first={baseline.record+64} second={selected.record+64} />
            <CostRow name="Seal" first={baseline.seal} second={selected.seal} />
            <CostRow name="Open" first={baseline.open} second={selected.open} />
          </tbody>
        </table>
      </div>
      <p className="hint">Compare bars within each row. Stored size includes the 32-byte reference and 32-byte lookup token. V1 always uses three decoys.</p>
      <p className="hint">Median and range of nine Rust runs on a busy Apple M6. Times cover a 19-byte email in memory, excluding key setup, decoy generation and SQL. <a href="./spec/#107-measured-costs">See all measurements</a></p>
    </div>
  </div>
}
