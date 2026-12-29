import { generateKey, sealV2, openAny } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const decoys = ["+12025550173", "+12025550126"]
const { reference, record } = sealV2(key, field, "+12025550142", decoys)

console.log(openAny(key, field, reference, record))
