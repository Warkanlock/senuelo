import { generateKey, encryptAuto, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "tenant/7/order/84/pickup-phone"
const phone = "+12025550142"

const { reference, rows } = encryptAuto(key, field, phone, { profile: "phone" })
const value = recover(key, field, reference, 3, rows)
console.log(value)
