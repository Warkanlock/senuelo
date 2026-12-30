import { generateKey, sealRowsV2, openRowsV2 } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/contact/15/text"
const decoys = ["+12025550173", "+12025550126", "+12025550191"]
const { reference, rows } = sealRowsV2(
  key, field, "+12025550142", decoys
)

const value = openRowsV2(key, field, reference, decoys.length, rows)
console.log(value)
