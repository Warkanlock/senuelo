import { useEffect, useState } from "react"
import { DatabaseIcon, KeyIcon, TableIcon } from "@phosphor-icons/react/ssr"
import { describeValues, fields, short } from "./demo"
import { hex } from "./fixture"
import { encryptAuto, generateKey, openRowsV2, rowIdsV2, spawnDecoys } from "./sdk"
import { sealDemo } from "./sdk/demo"
import { splitRowsV2 } from "./sdk/rows"

const phone = fields[0]
export const customerId = 15
export const phoneField = `shop/${customerId}/phone`
const policy = {profile:"phone", count:3} as const

type RowPreview = {id:string, entry:string}
export type CheckedRow = {id:string, input:string, original:boolean}
type Preview = {
  recovered:string, reference:string, rows:RowPreview[], checked:CheckedRow[]
} | { error:string }

function compare(value:string):Preview {
  if (!value.trim()) return {error:"Enter a value to compare."}
  if (value.length > 253 || new TextEncoder().encode(value).length > 253) {
    return {error:"This value is too long. Try a shorter one."}
  }
  let key
  try {
    key = generateKey()
    const {count} = policy
    const decoys = spawnDecoys(policy)
    const {reference,record,position} = sealDemo(key,phoneField,value,decoys)
    const primary = splitRowsV2(key,phoneField,reference,record)
    const other = encryptAuto(key,"shop/16/phone","+12025550112",policy)
    const table = [...primary,...other.rows].map(row=>({id:hex(row.id),row}))
      .sort((a,b)=>a.id.localeCompare(b.id))
    if (hex(reference)===hex(other.reference) || new Set(table.map(item=>item.id)).size!==table.length) throw Error()

    // Simulate one query against the shared table with full IDs in database order.
    const ids = rowIdsV2(key,phoneField,reference,count).map(hex)
    const requested = new Set(ids)
    const found = table.filter(item=>requested.has(item.id))
    const recovered = openRowsV2(key,phoneField,reference,count,found.map(item=>item.row))
    if (recovered!==value) throw Error()

    // Only the teaching view remembers placement. The rows contain no role or group.
    const rows = table.map(({id,row})=>({id:short(id),entry:short(hex(row.slot))}))
    if (new Set(rows.map(row=>row.id)).size!==rows.length) throw Error()
    const inputs = describeValues(decoys,value,position)
    const checked = found.map(({id})=>{
      const index = ids.indexOf(id)
      return {id:short(id),input:inputs[index].text,original:index===position}
    })
    return {recovered,reference:short(hex(reference)),rows,checked}
  } catch {
    return {error:"Your browser couldn't run the demo. Reload the page to try again."}
  } finally {
    key?.fill(0)
  }
}

export function useExample() {
  const [{value,preview}, setExample] = useState<{value:string,preview:Preview|null}>({value:phone.value,preview:null})
  function update(value:string) {
    const preview = compare(value)
    setExample({value,preview})
    return "reference" in preview ? preview.reference : undefined
  }
  useEffect(()=>{update(phone.value)}, [])
  const result = preview && "recovered" in preview ? preview : null
  const error = preview && "error" in preview ? preview.error : ""
  return {value, ready:!!preview, result, error, update}
}

export type Example = ReturnType<typeof useExample>

export function HomeDemo({value,ready,result,error,update}:Example) {
  return <div className="home-demo">
    <div className="demo-input">
      <label htmlFor="demo-value">Try a value</label>
      <input id="demo-value" type="text" value={value} disabled={!ready}
        autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error}
        aria-describedby="demo-status demo-privacy" onChange={e=>update(e.target.value)}/>
      <p className="demo-privacy" id="demo-privacy">Your value stays in this tab.</p>
      <p className="demo-status" id="demo-status" role="status">{error}</p>
      <noscript>Support sees a reference. A database copy adds encrypted rows. The messaging service checks all four rows with its key to recover the number. The demo needs JavaScript. <a href="./guides.html#why-decoys">Read the walkthrough</a>.</noscript>
    </div>
    <div className="demo-panels">
      <div role="region" aria-labelledby="demo-export">
        <h3 id="demo-export"><TableIcon size={22} aria-hidden="true"/>Customer export</h3>
        <dl>
          <dt>Phone reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>Customer ID</dt>
          <dd><code>{customerId}</code></dd>
        </dl>
        <small>Support can identify the customer. The phone number stays out of the export.</small>
      </div>
      <div className="copy-view" role="region" aria-labelledby="demo-copy">
        <h3 id="demo-copy"><DatabaseIcon size={22} aria-hidden="true"/>A copied database</h3>
        <dl>
          <dt>Customer {customerId} · Phone reference</dt>
          <dd><code>{result?.reference}</code></dd>
          <dt>Encrypted rows for both customers</dt>
          <dd className="encrypted">
            <ol>{result?.rows.map(({id,entry})=><li key={id}><code>{entry}</code></li>)}</ol>
          </dd>
        </dl>
        <small>References and rows shown shortened.</small>
      </div>
      <div role="region" aria-labelledby="demo-app">
        <h3 id="demo-app"><KeyIcon size={22} aria-hidden="true"/>Messaging service</h3>
        <p>Recovered with the key</p>
        <output className="recovered" htmlFor="demo-value" aria-live="off" dir="auto">{result?.recovered}</output>
        {result && <small>The service verified all {result.checked.length} rows for customer {customerId} before returning this value.</small>}
      </div>
    </div>
  </div>
}
