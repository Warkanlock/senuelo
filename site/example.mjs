import { generateKey, seal, open } from "./senuelo.mjs"

const key = generateKey()
const field = "demo/deploy/token"
const decoys = ["demo_9583", "demo_2751", "demo_6308"]
const { reference, record } = seal(key, field, "demo_8142", decoys)

console.log(open(key, field, reference, record))
