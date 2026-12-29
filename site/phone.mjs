import { generateKey, seal, open } from "./senuelo.mjs"

const key = generateKey()
const field = "contact/phone"
const decoys = ["+12025550173", "+12025550126", "+12025550191"]
const { reference, record } = seal(
  key, field, "+12025550142", decoys
)

console.log(open(key, field, reference, record))
