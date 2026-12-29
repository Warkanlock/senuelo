import { generateKey, seal, lookup, open } from "./senuelo.mjs"

const key = generateKey()
const field = "demo/deploy/token"
const decoys = ["demo_9583", "demo_2751", "demo_6308"]
const { reference, token, record } = seal(key, field, "demo_8142", decoys)

const job = { tokenRef: reference }
const index = bytes => Buffer.from(bytes).toString("hex")
const records = new Map([[index(token), record]])

const search = lookup(key, field, job.tokenRef)
const saved = records.get(index(search))
if (!saved) throw new Error("Field operation failed")
console.log(open(key, field, job.tokenRef, saved))
