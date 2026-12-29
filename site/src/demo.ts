import { generateKey, lookupV2, openV2 } from "./sdk"
import { sealDemo } from "./sdk/demo"
import { decodeRecord, hex } from "./fixture"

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
  {
    name:"Member ID", value:"MBR-2784", decoys:["MBR-5607","MBR-1701","MBR-9825"],
    extra:(i:number)=>`MBR-${6100+i}`,
    scenario:"Membership checks", row:"member", id:28, field:"id", column:"members.member_ref",
    messageKey:"member_row", worker:"Eligibility service",
    heading:"Separate membership numbers from reports",
    use:"Staff use internal row IDs to count pending checks and follow up on delays. The eligibility service retrieves the membership number only when it checks benefits with the provider."
  },
  {
    name:"Email", value:"alerts@example.org", decoys:["lee@example.net","jobs@example.com","info@cove.example"],
    extra:(i:number)=>`alias${i+1}@example.org`,
    scenario:"Email delivery", row:"alert", id:31, field:"email", column:"alerts.email_ref",
    messageKey:"alert_id", worker:"Mail worker",
    heading:"Retry alerts without copying addresses",
    use:"An email provider goes offline. Operators can reschedule failed alerts by ID. The authorized mail worker retrieves each address when the provider comes back online."
  }
]
export type Field = typeof fields[number]

export function contextFor(field:Field, id:number) {
  return `tenant/7/${field.row}/${id}/${field.field}`
}

export const short = (id:string) => id.slice(0,8)+"…"+id.slice(-8)

// Fixed fictional examples keep the input list stable as the count changes.
// Only the SDK chooses the real slot, using fresh randomness on every write.
export function sampleDecoys(field:Field, count:number) {
  return Array.from({length:count},(_,i)=>field.decoys[i] ?? field.extra(i-field.decoys.length))
}

// Show the writer's input order before saving and its remembered placement after opening.
export function describeValues(decoys:readonly string[], value:string, position:number) {
  const candidates = decoys.map((text,i)=>({role:"Decoy "+(i+1),text}))
  candidates.splice(position,0,{role:"Real value",text:value})
  return candidates
}

// The two stored objects mirror the application row and the token index.
// The demo keeps annotations separately so it can explain the write after a read.
export function add(field:Field, input:string, decoys:readonly string[]) {
  const key = generateKey()
  try {
    const context = contextFor(field,field.id)
    const {reference,token,record,position} = sealDemo(key,context,input,decoys)
    const row = {reference}
    const sample = decodeRecord({record,reference,token})
    const records = new Map([[sample.token,record]])
    return {
      sample,
      read(id=field.id) {
        const requested = contextFor(field,id)
        const token = hex(lookupV2(key,requested,row.reference))
        const found = records.get(token)
        if (!found) return {token,context:requested,opened:null}
        const value = openV2(key,requested,row.reference,found)
        return {token,context:requested,opened:{value,position,candidates:describeValues(decoys,value,position)}}
      },
      clear() { key.fill(0); records.clear() }
    }
  } catch (error) {
    key.fill(0)
    throw error
  }
}

export type Stored = ReturnType<typeof add>
export type Attempt = ReturnType<Stored["read"]>
export type Opened = NonNullable<Attempt["opened"]>
