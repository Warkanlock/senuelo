import { generateKey, lookup, open } from "./sdk"
import { sealDemo } from "./sdk/demo"
import { decodeRecord } from "./fixture"

// The pickup example uses the same test data and field identity as pickup.rs.
export const fields = [
  {
    name:"Pickup phone", value:"+12025550142", decoys:["+12025550173","+12025550126","+12025550191"],
    scenario:"Pickup alerts", row:"order", id:84, field:"pickup-phone", column:"orders.pickup_phone_ref",
    messageKey:"order_id", worker:"Notification worker",
    summary:"Support can retry a pickup text without seeing the phone number. The order holds a random reference. A separate v1 record keeps the number and three decoys encrypted.",
    heading:"Keep phone numbers out of the queue",
    use:"The SMS provider times out. Support retries the job by order ID. Even a full export of the orders table shows a reference in the phone column. The authorized worker recovers the number when it sends the text."
  },
  {
    name:"API token", value:"deploy_7mQ2kL", decoys:["deploy_b4X9vS","deploy_a2J6cW","deploy_h5R8tK"],
    scenario:"Deployments", row:"deploy", id:16, field:"token", column:"deploys.token_ref",
    messageKey:"deploy_id", worker:"Deployment runner",
    summary:"Engineers can retry a deployment without copying an API token into job history. The job holds a random reference. Señuelo encrypts the token and its decoys in a separate record.",
    heading:"Keep API tokens out of job history",
    use:"A deployment times out. An engineer can inspect the job history and retry by ID. The authorized runner retrieves the API token just before it contacts the deployment service."
  },
  {
    name:"Member ID", value:"MBR-2784", decoys:["MBR-5607","MBR-1701","MBR-9825"],
    scenario:"Membership checks", row:"member", id:28, field:"id", column:"members.member_ref",
    messageKey:"member_row", worker:"Eligibility service",
    summary:"Staff can track eligibility checks without seeing membership numbers. The member row holds a random reference. Señuelo encrypts the number and its decoys in a separate record.",
    heading:"Separate membership numbers from reports",
    use:"Staff use internal row IDs to count pending checks and follow up on delays. The eligibility service retrieves the membership number only when it checks benefits with the provider."
  },
  {
    name:"Email", value:"alerts@example.org", decoys:["lee@example.net","jobs@example.com","info@cove.example"],
    scenario:"Email delivery", row:"alert", id:31, field:"email", column:"alerts.email_ref",
    messageKey:"alert_id", worker:"Mail worker",
    summary:"Operators can retry alerts without putting email addresses in a shared queue. Each alert holds a random reference. Señuelo encrypts the address and its decoys in a separate record.",
    heading:"Retry alerts without copying addresses",
    use:"An email provider goes offline. Operators can reschedule failed alerts by ID. The authorized mail worker retrieves each address when the provider comes back online."
  }
]
export type Field = typeof fields[number]

export function contextFor(field:Field, id:number) {
  return `tenant/7/${field.row}/${id}/${field.field}`
}

export const hex = (bytes:Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")
export const short = (id:string) => id.slice(0,8)+"…"+id.slice(-8)

// Show the writer's input order before saving and its remembered placement after opening.
export function describeValues(field:Field, value:string, position:number) {
  const candidates = field.decoys.map((text,i)=>({role:"Decoy "+(i+1),text}))
  candidates.splice(position,0,{role:"Real value",text:value})
  return candidates
}

// The two stored objects mirror the application row and the token index.
// The demo keeps annotations separately so it can explain the write after a read.
export function add(field:Field, input:string) {
  const key = generateKey()
  try {
    const context = contextFor(field,field.id)
    const {reference,token,record,position} = sealDemo(key,context,input,field.decoys)
    const row = {reference}
    const records = new Map([[hex(token),record]])
    const sample = decodeRecord({
      record:hex(record), token:hex(token), code:hex(reference), context
    })
    return {
      sample,
      read(id=field.id) {
        const requested = contextFor(field,id)
        const token = hex(lookup(key,requested,row.reference))
        const found = records.get(token)
        if (!found) return {token,context:requested,opened:null}
        const value = open(key,requested,row.reference,found)
        return {token,context:requested,opened:{value,position,candidates:describeValues(field,value,position)}}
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
