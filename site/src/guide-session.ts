// Tab-local teaching data. Same-origin scripts can read the temporary key too.
// Use fictional inputs. Applications need a separate key store.
import { bytesToHex, hexToBytes } from "@noble/ciphers/utils.js"
import { customerPhone, fields, restore, type Attempt, type Stored } from "./demo"
import { generateKey, openV2, sealV2 } from "./sdk"
import { check, checkCountV2, parseRecord } from "./sdk/core"

const name = "senuelo.guides.sample.1"
type SampleState = {
  field:number, count:number, draft:string, saved:Stored|null, result:Attempt|null
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(name)
    return true
  } catch {
    return false
  }
}

// A landing page restored from the back/forward cache can predate a reset.
export function stillSaved(saved:Stored) {
  try {
    const raw = window.sessionStorage.getItem(name)
    return raw!==null && JSON.parse(raw).first[0]===saved.sample.code
  } catch {
    return false
  }
}

// A draft has no record yet. Use a separate key and a small fixed-size record
// so editing a draft never rewrites the sample or scales with the decoy count.
function draftContext(field:number,count:number) {
  return "guide/draft/"+fields[field].row+"/"+count
}

function packDraft(field:number,count:number,draft:string) {
  const key = generateKey()
  try {
    const {reference,record} = sealV2(key,draftContext(field,count),draft,[""])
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

export function saveSession({field,count,draft,saved,result}:SampleState) {
  if (!saved && field===0 && count===3 && draft===fields[0].value) return clearSession()
  try {
    if (saved) storeSample(saved,result)
    else window.sessionStorage.setItem(name,JSON.stringify({
      field:fields[field].row,count,stage:"draft",...packDraft(field,count,draft)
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
  if (customer) check(stage!=="draft" && count===3)
  const field = customer ? 0 : fields.findIndex(f=>f.row===data.field)
  check(field>=0)
  checkCountV2(count)
  const key = hexToBytes(data.key)
  let saved:Stored|null=null
  try {
    const first = unpack(data.first,stage==="draft"?1:count)
    if (stage==="draft") {
      const draft = openV2(key,draftContext(field,count),first.reference,first.record)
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
