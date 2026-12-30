import { generateKey, encryptAuto, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "shop/15/phone"
const phone = "+12025550142"

const { reference, rows } = encryptAuto(key, field, phone, { profile: "phone" })
const value = recover(key, field, reference, 3, rows)
console.log(value)
