// Tab-local teaching data. Same-origin scripts can read the temporary key too.
// Use fictional inputs. Applications need a separate key store.
import { bytesToHex, hexToBytes } from "@noble/ciphers/utils.js"
import { customerPhone, fields, restore, type Attempt, type Stored } from "./demo"
import { generateKey, openV2, sealV2 } from "./sdk"
import { check, checkCountV2, parseRecord } from "./sdk/core"
import { verifiedInputs } from "./sdk/demo"

const name = "senuelo.guides.sample.1"
type SampleState = {
  field:number, count:number, draft:string, variations?:readonly string[], saved:Stored|null, result:Attempt|null
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(name)
    return true
  } catch {
    return false
  }
}

// A draft uses its own key. Store custom variations inside the encrypted
// draft so a refresh or a trip to the landing page keeps the same preview.
function draftContext(field:number,count:number) {
  return "guide/draft/"+fields[field].row+"/"+count
}

function packDraft(field:number,count:number,draft:string,variations?:readonly string[]) {
  const key = generateKey()
  try {
    const {reference,record} = sealV2(key,draftContext(field,count),draft,variations ?? [""])
    return {key:bytesToHex(key),first:[bytesToHex(reference),bytesToHex(record)]}
  } finally {
    key.fill(0)
  }
}

// Commit in one write. A failed handoff must leave the previous guide sample intact.
export function storeSample(saved:Stored, result:Attempt|null=null) {
  const stage = !result ? "saved" : result.opened ? "match" : "other"
  window.sessionStorage.setItem(name,JSON.stringify({
    field:saved.field.row,count:saved.decoys.length,stage,...saved.snapshot()
  }))
}

export function saveSession({field,count,draft,variations,saved,result}:SampleState) {
  try {
    if (saved) storeSample(saved,result)
    else window.sessionStorage.setItem(name,JSON.stringify({
      field:fields[field].row,count,stage:variations?"preview":"draft",...packDraft(field,count,draft,variations)
    }))
    return true
  } catch {
    // Don't let a previous value come back after a quota or write failure.
    clearSession()
    return false
  }
}

function unpack(pair:unknown,count:number) {
  check(Array.isArray(pair) && pair.length===2)
  const reference = hexToBytes(pair[0])
  const record = hexToBytes(pair[1])
  check(reference.length===32 && parseRecord(record,2).slots===count+1)
  return {reference,record}
}

export function loadSession():SampleState|null {
  const raw = window.sessionStorage.getItem(name)
  if (raw===null) return null
  // Two maximum-size records in hex and their references fit in 304 KB.
  check(raw.length<=304000)
  const data = JSON.parse(raw)
  const {count,stage} = data
  // An imported customer takes the phone workflow until the reader starts over.
  const customer = data.field===customerPhone.row
  if (customer) check(stage!=="draft" && stage!=="preview")
  const field = customer ? 0 : fields.findIndex(f=>f.row===data.field)
  check(field>=0)
  checkCountV2(count)
  const key = hexToBytes(data.key)
  let saved:Stored|null=null
  try {
    const first = unpack(data.first,stage==="draft"?1:count)
    if (stage==="draft" || stage==="preview") {
      const context = draftContext(field,count)
      const draft = openV2(key,context,first.reference,first.record)
      if (stage==="preview") {
        const {decoys} = verifiedInputs(key,context,first.reference,first.record)
        return {field,count,draft,variations:decoys,saved:null,result:null}
      }
      return {field,count,draft,saved:null,result:null}
    }
    check(stage==="saved" || stage==="match" || stage==="other")
    const current = customer ? customerPhone : fields[field]
    saved = restore(key,current,first,unpack(data.second,count))
    const result = stage==="saved" ? null : saved.read(current.id+Number(stage==="other"))
    return {field,count,draft:"",saved,result}
  } catch (error) {
    saved?.clear()
    throw error
  } finally {
    if (!saved) key.fill(0)
  }
}
