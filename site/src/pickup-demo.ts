import { contextFor, fields, short } from "./demo"
import { generateKey, lookup, open, seal } from "./sdk"

const pickup = fields[0]
const hex = (bytes:Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")

// Exercise the public example's API. The landing page doesn't need the writer's
// knowledge of where the real number landed or the explorer's record decoder.
export function preparePickup() {
  const key = generateKey()
  try {
    const {reference, token, record} = seal(key,contextFor(pickup,pickup.id),pickup.value,pickup.decoys)
    const orders = new Map([[pickup.id, reference]])
    const records = new Map([[hex(token), record]])
    const job = {orderId:pickup.id}

    return {
      reference: short(hex(reference)),
      excerpt: hex(record.slice(-32)).match(/.{16}/g)!,
      // Texture the illustration with bytes from this record, without labeling any position.
      texture: Array.from(record.slice(-1024),byte=>byte >> 6),
      retry() {
        const ref = orders.get(job.orderId)
        if (!ref) throw Error()
        const field = contextFor(pickup,job.orderId)
        const saved = records.get(hex(lookup(key,field,ref)))
        if (!saved) throw Error()
        return open(key,field,ref,saved)
      },
      clear() {
        key.fill(0)
        orders.clear()
        records.clear()
      }
    }
  } catch (error) {
    key.fill(0)
    throw error
  }
}

export type Pickup = ReturnType<typeof preparePickup>
