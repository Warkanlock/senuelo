import { encrypt, generateKey, recover, rowIdsV2 } from "./sdk"
import type { Field } from "./demo"

type Preset = Pick<Field, "id"|"row"|"messageKey"|"field"|"worker"|"value"|"decoys">

// This module is also distributed as a standalone Node example. Keep it free of UI state.
export function runWorkflow(preset:Preset) {
  const {id, row, messageKey, field, value, decoys, worker} = preset
  const context = (number:number) => "tenant/7/" + row + "/" + number + "/" + field
  const key = generateKey()
  const {reference, rows} = encrypt(key, context(id), value, decoys)
  const table = new Map(rows.map(entry => [entry.id.join(","), entry]))
  const job = { [messageKey]: id }
  const report = { ...job, ...reportDetails(row) }

  // The worker receives an authorized job. The mismatch test changes only its ID.
  function read(requested:number) {
    const name = context(requested)
    const ids = rowIdsV2(key, name, reference, decoys.length)
    const found = ids.flatMap(address => table.get(address.join(",")) ?? [])
    if (found.length !== ids.length) return null
    return recover(key, name, reference, decoys.length, found)
  }

  const recovered = read(job[messageKey])
  const mismatch = read(id + 1)
  table.delete(rows[0].id.join(","))
  const incomplete = read(id)
  if (recovered !== value || mismatch !== null || incomplete !== null) {
    throw new Error("Unexpected workflow result")
  }
  return {report, job, worker, recovered, mismatch, incomplete}
}

export function transcript(preset:Preset) {
  const result = runWorkflow(preset)
  return [
    "Report  " + JSON.stringify(result.report),
    "Queue   " + JSON.stringify(result.job),
    result.worker + "  " + result.recovered,
    "Wrong ID " + (preset.id + 1) + "  " + (result.mismatch ?? "No value returned"),
    "Missing row  " + (result.incomplete ?? "No value returned")
  ].join("\n")
}

export function reportDetails(row:string) {
  const details:Record<string,Record<string,string|number>> = {
    order:{amount_usd:120}, supplier:{amount_usd:860, status:"Approved"},
    member:{status:"Eligibility pending"}, integration:{status:"Rotation scheduled"},
    deploy:{status:"Retry scheduled"}, alert:{status:"Delivery pending"}
  }
  return details[row]
}
