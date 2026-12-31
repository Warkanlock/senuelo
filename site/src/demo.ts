import { generateKey, lookupV2, openV2, openRowsV2, rowIdsV2, sealV2, spawnDecoys } from "./sdk"
import { splitRowsV2 } from "./sdk/rows"
import { sealDemo, verifiedInputs } from "./sdk/demo"
import { decodeRecord, hex } from "./fixture"

export const memberNumber = {
  name:"Member number", value:"MBR-2784", decoys:["MBR-5607","MBR-1701","MBR-9825"],
  extra:(i:number)=>`MBR-${6100+i}`,
  scenario:"Membership checks", row:"member", id:28, field:"id", column:"members.member_ref",
  messageKey:"member_row", worker:"Eligibility service",
  heading:"Keep member numbers out of reports",
  use:"A benefits team needs to track pending checks. Its report can use an internal ID. Only the eligibility service needs the member number to check coverage with the provider."
}

export const supplierAccount = {
  name:"Account number", value:"ACCT-4827", decoys:["ACCT-9136","ACCT-2478","ACCT-6851"],
  extra:(i:number)=>`ACCT-${7100+i}`,
  scenario:"Supplier payments", row:"supplier", id:42, field:"account", column:"suppliers.account_ref",
  messageKey:"supplier_id", worker:"Payment service",
  heading:"Approve invoices without sharing bank details",
  use:"Finance approves an invoice by supplier ID and amount. Only the payment service needs the account number to submit the transfer."
}

export const integrationToken = {
  name:"Integration token", value:"rot_8Kp2mQ", decoys:["rot_3Jd5bW","rot_9Vs1cT","rot_6Rx4nZ"],
  extra:(i:number)=>`rot_a${1000+i}B`,
  scenario:"Credential rotation", row:"integration", id:57, field:"token", column:"integrations.token_ref",
  messageKey:"integration_id", worker:"Rotation worker",
  heading:"Keep credentials out of rotation jobs",
  use:"An engineer schedules a rotation by integration ID. The rotation worker retrieves the current token to request a replacement. The queue and job history never need the token."
}

// The pickup example uses the same test data and field identity as pickup.rs.
export const fields = [
  {
    name:"Pickup phone", value:"+12025550142", decoys:["+12025550173","+12025550126","+12025550191"],
    extra:(i:number)=>`+1${[212,415,617][Math.floor(i/100)]}55501${String(i%100).padStart(2,"0")}`,
    scenario:"Pickup alerts", row:"order", id:84, field:"pickup-phone", column:"orders.pickup_phone_ref",
    messageKey:"order_id", worker:"Notification worker",
    heading:"Keep phone numbers out of the queue",
    use:"The SMS provider times out. Support retries the job by order ID. Even a full export of the orders table shows a reference in the phone column. The authorized worker recovers the number when it sends the text."
  },
  {
    name:"API token", value:"deploy_7mQ2kL", decoys:["deploy_b4X9vS","deploy_a2J6cW","deploy_h5R8tK"],
    extra:(i:number)=>`deploy_x${String(1000+i)}M`,
    scenario:"Deployments", row:"deploy", id:16, field:"token", column:"deploys.token_ref",
    messageKey:"deploy_id", worker:"Deployment runner",
    heading:"Keep API tokens out of job history",
    use:"A deployment times out. An engineer can inspect the job history and retry by ID. The authorized runner retrieves the API token just before it contacts the deployment service."
  },
  memberNumber,
  {
    name:"Email", value:"alerts@example.org", decoys:["lee@example.net","jobs@example.com","info@cove.example"],
    extra:(i:number)=>`alias${i+1}@example.org`,
    scenario:"Email delivery", row:"alert", id:31, field:"email", column:"alerts.email_ref",
    messageKey:"alert_id", worker:"Mail worker",
    heading:"Retry alerts without copying addresses",
    use:"An email provider goes offline. Operators can reschedule failed alerts by ID. The authorized mail worker retrieves each address when the provider comes back online."
  },
  supplierAccount,
  integrationToken
]
export type Field = typeof fields[number]

// Keep customer phone samples saved in earlier browsing sessions readable.
export const customerPhone:Field = {
  ...fields[0], name:"Customer phone", scenario:"Customer texts", row:"customer", id:15,
  field:"phone", column:"customers.phone_ref", messageKey:"customer_id", worker:"Messaging service",
  heading:"Resend a text by customer ID",
  use:"Support queues a retry with the customer ID. The messaging service reads the reference from the customer table and recovers the number just before sending the text."
}

export function rowName(field:Field) {
  return field.row==="deploy" ? "Deployment" : field.row[0].toUpperCase()+field.row.slice(1)
}

export function contextFor(field:Field, id:number) {
  if (field===customerPhone) return `shop/${id}/phone`
  return `tenant/7/${field.row}/${id}/${field.field}`
}

function neighbor(field:Field) {
  return field===customerPhone
    ? {context:contextFor(field,16),value:"+12025550112"}
    : {context:contextFor(field,field.id+2),value:field.extra(299)}
}

export const short = (id:string) => id.slice(0,8)+"…"+id.slice(-8)

// Preset guide examples match the downloadable examples.
export function sampleDecoys(field:Field, count:number) {
  return Array.from({length:count},(_,i)=>field.decoys[i] ?? field.extra(i-field.decoys.length))
}

// Teaching aid only. Retain part of a fictional input so readers can follow
// it. The SDK's automatic decoys are independent of the protected value.
export function demoDecoys(field:Field, value:string, count:number, retained:readonly string[]=[]) {
  const result = retained.slice(0,count)
  if (result.length===count) return result
  const missing = count-result.length
  if (!value || value===field.value) {
    const extra = field===customerPhone ? spawnDecoys({profile:"phone",count:missing})
      : sampleDecoys(field,count).slice(result.length)
    return result.concat(extra)
  }
  const letters = Array.from(value.trim())
  const keep = Math.min(8,Math.floor(letters.length/2))
  const prefix = letters.slice(0,keep).join("").trimEnd()
  const suffix = letters.slice(letters.length-keep).join("").trimStart()
  const seen = new Set([value,...result])
  // Alternate sides from a random starting side, including on small samples.
  const draws = spawnDecoys({count:missing})
  const start = parseInt(draws[0][0],16)
  for (const [index,draw] of draws.entries()) {
    const left = (start+index)%2===0
    const seed = parseInt(draw.slice(1,6),16)
    let variant:string
    for (let i=0;;i++) {
      const tag = ((seed+i)%0x100000).toString(16).padStart(5,"0").toUpperCase()
      variant = !keep ? tag : left ? prefix+"-"+tag : tag+"-"+suffix
      if (!seen.has(variant)) break
    }
    seen.add(variant)
    result.push(variant)
  }
  return result
}

// A count change is a new write. Keep the surviving decoys in input order.
export function resizeSample(saved:Stored, count:number, decoys=saved.decoys) {
  const {field} = saved
  const opened = saved.read().opened
  if (!opened) throw Error()
  return add(field,opened.value,demoDecoys(field,opened.value,count,decoys))
}

// Show the writer's input order before saving and its remembered placement after opening.
export function describeValues(decoys:readonly string[], value:string, position:number) {
  const candidates = decoys.map((text,i)=>({role:"Decoy "+(i+1),text}))
  candidates.splice(position,0,{role:"Real value",text:value})
  return candidates
}

// Compare the same sealed bytes in memory. A deployment chooses one layout.
// A second field under the same policy gives the shared table more than one group.
type Sealed = ReturnType<typeof sealV2>
function comparison(key:Uint8Array, field:Field, decoys:readonly string[],
                    first:Sealed, second:Sealed, records:Map<string,Uint8Array>) {
  const context = contextFor(field,field.id)
  const other = neighbor(field).context
  const {reference,token,record} = first
  if (hex(reference)===hex(second.reference) || records.has(hex(second.token))) throw Error()
  records.set(hex(second.token),second.record)
  const table = new Map([
    ...splitRowsV2(key,context,reference,record),
    ...splitRowsV2(key,other,second.reference,second.record)
  ].map(row=>[hex(row.id),row]))
  const count = decoys.length
  if (table.size!==2*(count+1)) throw Error()
  const rows = Array.from(table,([id,row])=>({id,slot:hex(row.slot)}))
    .sort((a,b)=>a.id.localeCompare(b.id))
  function readRows(omit=false) {
    const ids = rowIdsV2(key,context,reference,count).map(hex)
    // Query the same set of IDs and return matches in database order.
    const requested = new Set(ids)
    const found = rows.filter(row=>requested.has(row.id)).map(row=>table.get(row.id)!)
    const value = openRowsV2(key,context,reference,count,omit ? found.slice(1) : found)
    return {ids,value}
  }
  return {
    reference:hex(reference), token:hex(token), record:hex(record), rows, readRows,
    read(layout:"packed"|"rows", omit:boolean) {
      try {
        if (layout==="packed") {
          const id = hex(lookupV2(key,context,reference))
          const bytes = records.get(id)
          if (!bytes) return null
          openV2(key,context,reference,omit ? bytes.subarray(0,-1) : bytes)
          return [id]
        }
        return readRows(omit).ids
      } catch {
        return null
      }
    },
    clear() { table.clear() }
  }
}

export type RowsExample = ReturnType<typeof comparison>

export function add(field:Field, input:string, decoys:readonly string[]) {
  const key = generateKey()
  try {
    const first = sealDemo(key,contextFor(field,field.id),input,decoys)
    const other = neighbor(field)
    const second = sealV2(key,other.context,other.value,
      field===customerPhone ? spawnDecoys({profile:"phone",count:decoys.length}) : sampleDecoys(field,decoys.length))
    return stored(key,field,decoys,first,second,first.position)
  } catch (error) {
    key.fill(0)
    throw error
  }
}

// The comparison table needs both records to keep the same rows after a refresh.
type RecordCopy = Pick<Sealed,"reference"|"record">
export function restore(key:Uint8Array,field:Field,first:RecordCopy,second:RecordCopy) {
  const context = contextFor(field,field.id)
  const other = neighbor(field)
  const {position,decoys} = verifiedInputs(key,context,first.reference,first.record)
  if (openV2(key,other.context,second.reference,second.record)!==other.value) throw Error()
  return stored(key,field,decoys,
    {...first,token:lookupV2(key,context,first.reference)},
    {...second,token:lookupV2(key,other.context,second.reference)},position)
}

function stored(key:Uint8Array,field:Field,decoys:readonly string[],sealed:Sealed,second:Sealed,position:number) {
  const {reference,record} = sealed
  const row = {reference}
  const sample = decodeRecord(sealed,2)
  const records = new Map([[sample.token,record]])
  const example = comparison(key,field,decoys,sealed,second,records)
  return {
    sample, example, field, decoys, position,
    snapshot() {
      return {key:hex(key), first:[sample.code,example.record], second:[hex(second.reference),hex(second.record)]}
    },
    read(id=field.id) {
      const requested = contextFor(field,id)
      const token = hex(lookupV2(key,requested,row.reference))
      const found = records.get(token)
      if (!found) return {id,token,context:requested,opened:null}
      const value = openV2(key,requested,row.reference,found)
      return {id,token,context:requested,opened:{value,position,candidates:describeValues(decoys,value,position)}}
    },
    clear() { key.fill(0); records.clear(); example.clear() }
  }
}

export type Stored = ReturnType<typeof add>
export type Attempt = ReturnType<Stored["read"]>
export type Opened = NonNullable<Attempt["opened"]>
