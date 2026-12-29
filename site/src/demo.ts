import { generateKey, lookup, open } from "./sdk"
import { sealDemo } from "./sdk/demo"
import { decodeRecord } from "./fixture"

export const fields = [
  {name:"API token", context:"demo/deploy/token", column:"token_ref", value:"demo_8142",
    decoys:["demo_9583","demo_2751","demo_6308"],
    use:"A deployment job can carry a reference. Only the worker that needs the token opens it."},
  {name:"Member ID", context:"demo/club/member", column:"member_ref", value:"MBR-2784",
    decoys:["MBR-5607","MBR-1701","MBR-9825"],
    use:"An enrollment service can check a membership without copying IDs into reports."},
  {name:"Email", context:"demo/alerts/email", column:"email_ref", value:"alerts@example.org",
    decoys:["lee@example.net","jobs@example.com","info@cove.example"],
    use:"A queue can carry a reference. The delivery service opens the address when it sends the message."}
]
export type Field = typeof fields[number]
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
    const {reference,token,record,position} = sealDemo(key,field.context,input,field.decoys)
    const row = {reference}
    const records = new Map([[hex(token),record]])
    const sample = decodeRecord({
      record:hex(record), token:hex(token), code:hex(reference), context:field.context
    })
    return {
      sample,
      read() {
        const index = lookup(key,field.context,row.reference)
        const found = records.get(hex(index))
        if (!found) throw Error("Field operation failed")
        const value = open(key,field.context,row.reference,found)
        return {value,position,candidates:describeValues(field,value,position)}
      },
      clear() { key.fill(0); records.clear() }
    }
  } catch (error) {
    key.fill(0)
    throw error
  }
}

export type Stored = ReturnType<typeof add>
export type Opened = ReturnType<Stored["read"]>
