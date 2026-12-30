import { generateKey, encrypt, recover } from "./senuelo.mjs"

const key = generateKey()
const field = "shop/15/phone"
const phone = "+12025550142"
const decoys = ["+12025550173", "+12025550126", "+12025550191"]

const { reference, rows } = encrypt(key, field, phone, decoys)
const value = recover(key, field, reference, decoys.length, rows)
console.log(value)
