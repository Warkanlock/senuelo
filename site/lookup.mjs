import { randomInt } from "node:crypto"
import { generateKey, sealV2, lookupV2, openV2 } from "./senuelo.mjs"

const key = generateKey()
const field = id => `tenant/7/order/${id}/pickup-phone`
const phone = "+12025550142" // Fictional checkout input

// Use the reserved 555-0100 to 555-0199 range for this example.
const decoys = new Set()
while (decoys.size < 3) {
  const candidate = "+12025550" + randomInt(100, 200)
  if (candidate !== phone) decoys.add(candidate)
}
const { reference, token, record } = sealV2(key, field(84), phone, [...decoys])

const index = bytes => Buffer.from(bytes).toString("hex")
const orders = new Map([[84, { phoneRef: reference }]])
const records = new Map([[index(token), record]])
const job = { order_id: 84 }

// The worker has already authorized this order.
const order = orders.get(job.order_id)
if (!order) throw new Error("Field operation failed")
const context = field(job.order_id)
const search = lookupV2(key, context, order.phoneRef)
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(openV2(key, context, order.phoneRef, saved))
