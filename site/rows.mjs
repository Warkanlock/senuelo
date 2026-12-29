import { generateKey, sealRowsV2, rowIdsV2, openRowsV2 } from "./senuelo.mjs"

const key = generateKey()
const field = "warehouse/7/locker"
const count = 2
const decoys = ["B23", "D19"]
if (decoys.length !== count) throw new Error("Field operation failed")
const { reference, rows } = sealRowsV2(key, field, "C01", decoys)
const index = id => Buffer.from(id).toString("hex")
const table = new Map(rows.map(row => [index(row.id), row]))

// The authorized worker reads the reference and fetches all rows in one snapshot.
const ids = rowIdsV2(key, field, reference, count)
const found = ids.map(id => table.get(index(id))).reverse()
console.log(openRowsV2(key, field, reference, count, found)) // C01
