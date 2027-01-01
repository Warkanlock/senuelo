import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { generateKey, sealRowsV2, rowIdsV2, openRowsV2 } from "./senuelo.mjs"

const decoys = [
  "orders@example.org",
  "support@example.org",
  "sales@example.org"
]
const northKey = generateKey()
const southKey = generateKey()
const north = branch(
  "north", northKey, "billing@example.org", 120, decoys
)
const south = branch(
  "south", southKey, "accounts@example.org", 80, decoys
)

// Each worker is already authorized to resend the invoice in its own branch.
// Reject a misrouted job before loading a key or opening either database.
function invoiceFor(worker, job, lookup) {
  if (worker.branch !== job.branch) return null
  return lookup(worker.branch, job.customer_id)
}

const northWorker = { branch: "north" }
const southWorker = { branch: "south" }
const northJob = { branch: "north", customer_id: 42 }
const southJob = { branch: "south", customer_id: 42 }
let lookups = 0
function lookup(branch, customerId) {
  lookups++
  assert.equal(customerId, 42)
  if (branch === "north") return readEmail(north, northKey)
  if (branch === "south") return readEmail(south, southKey)
  throw new Error("Unknown branch")
}

assert.equal(invoiceFor(northWorker, southJob, lookup), null)
assert.equal(invoiceFor(southWorker, northJob, lookup), null)
assert.equal(lookups, 0)
console.log("Total (USD)", total(north) + total(south))
console.log(invoiceFor(northWorker, northJob, lookup))
console.log(invoiceFor(southWorker, southJob, lookup))

const rejected = { message: "Field operation failed" }
assert.throws(() => readEmail(north, southKey), rejected)
assert.throws(() => readEmail(south, northKey), rejected)

north.db.close()
south.db.close()

function branch(name, key, email, dollars, decoys) {
  const field = `branch/${name}/customer/42/billing-email`
  const { reference, rows } = sealRowsV2(key, field, email, decoys)
  const db = new DatabaseSync(":memory:")
  db.exec(`
    CREATE TABLE customers (
      id INTEGER PRIMARY KEY, email_ref BLOB NOT NULL UNIQUE CHECK(length(email_ref) = 32)
    ) STRICT;
    CREATE TABLE invoices (
      customer_id INTEGER REFERENCES customers(id), dollars INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE field_values (
      id BLOB PRIMARY KEY CHECK(length(id) = 32),
      slot BLOB NOT NULL CHECK(length(slot) = 296)
    ) STRICT, WITHOUT ROWID;
  `)
  transaction(db, () => {
    db.prepare("INSERT INTO customers (id, email_ref) VALUES (42, ?)").run(reference)
    db.prepare("INSERT INTO invoices (customer_id, dollars) VALUES (42, ?)").run(dollars)
    const insert = db.prepare("INSERT INTO field_values (id, slot) VALUES (?, ?)")
    for (const { id, slot } of rows) insert.run(id, slot)
  })
  return { db, field, count: decoys.length }
}

function total({ db }) {
  return db.prepare("SELECT sum(dollars) AS amount FROM invoices").get().amount
}

function readEmail({ db, field, count }, key) {
  return transaction(db, () => {
    const { email_ref } = db.prepare("SELECT email_ref FROM customers WHERE id = 42").get()
    const ids = rowIdsV2(key, field, email_ref, count)
    const parameters = ids.map(() => "?").join(", ")
    const rows = db.prepare(`SELECT id, slot FROM field_values WHERE id IN (${parameters})`).all(...ids)
    return openRowsV2(key, field, email_ref, count, rows)
  })
}

function transaction(db, run) {
  db.exec("BEGIN")
  try {
    const result = run()
    db.exec("COMMIT")
    return result
  } catch (error) {
    db.exec("ROLLBACK")
    throw error
  }
}
