import { encrypt, generateKey, recover, rowIdsV2 } from "./sdk"
import type { Field } from "./demo"

type Preset = Pick<Field, "id"|"row"|"messageKey"|"field"|"worker"|"value"|"decoys">

// Both the browser exercise and the downloadable Node program read this table.
export function prepareWorkflow(preset:Preset) {
  const {id, row, messageKey, field, value, decoys, worker} = preset
  const context = (number:number) => "tenant/7/" + row + "/" + number + "/" + field
  const key = generateKey()
  try {
    const {reference, rows} = encrypt(key, context(id), value, decoys)
    const table = new Map(rows.map(entry => [entry.id.join(","), entry]))
    const job = { [messageKey]: id }
    const report = { ...job, ...reportDetails(row) }

    // Keep the original reference. Simulate an incomplete query without
    // deleting a row, so a corrected retry can read the same write.
    function read(requested:number, omitRow=false) {
      const name = context(requested)
      const ids = rowIdsV2(key, name, reference, decoys.length)
      const found = ids.flatMap(address => table.get(address.join(",")) ?? [])
      if (omitRow) found.pop()
      return {
        found:found.length, expected:ids.length,
        value:found.length===ids.length ? recover(key, name, reference, decoys.length, found) : null
      }
    }

    function verify() {
      const match = read(job[messageKey])
      const wrong = read(id + 1)
      const missing = read(id,true)
      if (match.value!==value || wrong.value!==null || missing.value!==null) throw Error("Unexpected workflow result")
      return {report, job, worker, recovered:match.value, mismatch:wrong.value, incomplete:missing.value,
        counts:[match.found,wrong.found,missing.found]}
    }
    return {read,verify,clear:()=>key.fill(0)}
  } catch (error) {
    key.fill(0)
    throw error
  }
}

export function runWorkflow(preset:Preset) {
  const sample = prepareWorkflow(preset)
  try { return sample.verify() }
  finally { sample.clear() }
}

export function transcript(preset:Preset) {
  return formatTranscript(runWorkflow(preset),preset.id)
}

export function formatTranscript(result:ReturnType<typeof runWorkflow>,id:number) {
  return [
    "Report  " + JSON.stringify(result.report),
    "Queue   " + JSON.stringify(result.job),
    result.worker + "  " + result.recovered,
    "Wrong ID " + (id + 1) + "  " + (result.mismatch ?? "No value returned"),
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
