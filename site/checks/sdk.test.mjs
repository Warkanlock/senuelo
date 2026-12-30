// The module visitors download must also work as the only file in a fresh project.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {resolve} from "node:path"
import {pathToFileURL} from "node:url"
import test from "node:test"
import {buildSync} from "esbuild"
import {chromium} from "playwright-core"

const bundle = resolve(process.env.GUIDE_PATH || "dist", "senuelo.mjs")
const sdk = await import(pathToFileURL(bundle))
const vectors = JSON.parse(readFileSync("../vectors/v1.json", "utf8"))
const vectorsV2 = JSON.parse(readFileSync("../vectors/v2.json", "utf8"))
const rowVectors = JSON.parse(readFileSync("../vectors/rows-v2.json", "utf8"))
const bytes = hex => Uint8Array.from(Buffer.from(hex, "hex"))
const hex = bytes => Buffer.from(bytes).toString("hex")
const failure = {name: "Error", message: "Field operation failed"}

// Bundle the binary interface separately. Neither the test harness nor the
// teaching view's slot position belongs in the downloadable module.
const {outputFiles} = buildSync({
  stdin:{contents:'export * from "./src/sdk/core"; export * from "./src/sdk/demo"; export * from "./src/sdk/rows"', resolveDir:resolve(".")},
  target:"es2022", format:"esm", bundle:true, write:false
})
const core = await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"))

function draws(v) {
  return bytes(v.code + v.position_byte.toString(16).padStart(2,"0") + v.nonces.join(""))
}

function flip(a, i) {
  const copy = a.slice()
  copy[i] ^= 1
  return copy
}

test("The SDK exports encrypt and recover as aliases for separate v2 rows", () => {
  assert.deepEqual(Object.keys(sdk).sort(), [
    "encrypt", "encryptAuto", "generateKey", "lookup", "lookupV2", "open", "openAny", "openRowsV2", "openV2",
    "recover", "rowIdsV2", "seal", "sealAutoV2", "sealRowsV2", "sealV2", "spawnDecoys"
  ])
  assert.equal(sdk.encrypt, sdk.sealRowsV2)
  assert.equal(sdk.recover, sdk.openRowsV2)
})

function supplyDraws(t, input) {
  const stream = bytes(input)
  let offset = 0
  t.mock.method(crypto, "getRandomValues", target => {
    assert.ok(offset + target.length <= stream.length)
    target.set(stream.subarray(offset, offset + target.length))
    offset += target.length
    return target
  })
  t.after(() => assert.equal(offset, stream.length))
}

test("Automatic decoys match the SPEC 2.5 draws, including phone retries and repeats", t => {
  const first = "000102030405060708090a0b0c0d0e0f"
  const second = "ff".repeat(16)
  supplyDraws(t, first + second + first + first + "c8ff0063c7")
  assert.deepEqual(sdk.spawnDecoys(), [first, second, first])
  assert.deepEqual(sdk.spawnDecoys({profile:"email", count:1}), [first + "@example.invalid"])
  assert.deepEqual(sdk.spawnDecoys({profile:"phone"}), ["+12025550100", "+12025550199", "+12025550199"])
})

test("Automatic writes preserve the exact ordered list even when it includes the real value", t => {
  const v = vectorsV2.cases.find(v => v.decoys.length === 3)
  const sealDraws = v.code + v.nonces.join("") + "01"
  supplyDraws(t, ("c8ff0063c7" + sealDraws + sealDraws).repeat(2))
  const args = [bytes(v.key), "shop/15/phone", "+12025550199"]
  const explicit = ["+12025550100", "+12025550199", "+12025550199"]
  assert.deepEqual(sdk.encryptAuto(...args, {profile:"phone"}), sdk.encrypt(...args, explicit))
  assert.deepEqual(sdk.sealAutoV2(...args, {profile:"phone"}), sdk.sealV2(...args, explicit))
})

test("Existing readers verify automatic writes with the default count and both limits", () => {
  const key = sdk.generateKey(), field = "shop/15/contact", value = "sample"
  for (const options of [undefined, {count:1, profile:"email"}, {count:255, profile:"phone"}]) {
    const count = options?.count ?? 3
    const separate = sdk.encryptAuto(key, field, value, options)
    assert.deepEqual(Object.keys(separate).sort(), ["reference", "rows"])
    assert.equal(separate.rows.length, count + 1)
    assert.equal(sdk.recover(key, field, separate.reference, count, separate.rows.reverse()), value)
    assert.throws(() => sdk.recover(key, field, separate.reference, count, separate.rows.slice(1)), failure)
    const packed = sdk.sealAutoV2(key, field, value, options)
    assert.deepEqual(Object.keys(packed).sort(), ["record", "reference", "token"])
    assert.equal(packed.record[4], count)
    assert.deepEqual(sdk.lookupV2(key, field, packed.reference), packed.token)
    assert.equal(sdk.openV2(key, field, packed.reference, packed.record), value)
    assert.throws(() => sdk.openV2(key, field, packed.reference, flip(packed.record, 300)), failure)
  }
})

test("Invalid automatic policies and explicit lists fail before any draw", t => {
  const key = sdk.generateKey()
  const random = t.mock.method(crypto, "getRandomValues", target => target.fill(0))
  const counts = [undefined, null, false, "3", 0, -1, 1.5, NaN, Infinity, 256]
  const profiles = [undefined, null, false, 1, "", "Phone", "other", ["email"]]
  for (const invalid of [null, 3, "phone", [], ["a"], {decoys:[]}, {counts:2},
    ...counts.map(count => ({count})), ...profiles.map(profile => ({profile}))]) {
    assert.throws(() => sdk.spawnDecoys(invalid), failure)
    assert.throws(() => sdk.encryptAuto(key, "field", "value", invalid), failure)
    assert.throws(() => sdk.sealAutoV2(key, "field", "value", invalid), failure)
  }
  for (const invalid of [undefined, [], {profile:"email"}]) {
    assert.throws(() => sdk.encrypt(key, "field", "value", invalid), failure)
    assert.throws(() => sdk.sealV2(key, "field", "value", invalid), failure)
  }
  assert.equal(random.mock.callCount(), 0)
})

test("Automatic decoys abort on a short draw or a failed retry", t => {
  const key = sdk.generateKey()
  const random = t.mock.method(crypto, "getRandomValues", target => target.subarray(1))
  assert.throws(() => sdk.spawnDecoys(), failure)
  for (const write of [sdk.encryptAuto, sdk.sealAutoV2]) {
    const draws = [0, 200]
    random.mock.mockImplementation(target => {
      if (!draws.length) throw new Error("random source unavailable")
      return target.fill(draws.shift())
    })
    assert.throws(() => write(key, "field", "value", {profile:"phone"}), failure)
    assert.equal(draws.length, 0)
  }
})

test("The SDK matches all four v1 records, tokens, positions and plaintexts", t => {
  assert.equal(vectors.cases.length, 4)
  for (const v of vectors.cases) {
    const key = bytes(v.key), context = bytes(v.context), reference = bytes(v.code)
    const fixed = t.mock.method(crypto, "getRandomValues", target => {
      assert.equal(target.length, 129)
      target.set(draws(v))
      return target
    })
    const [sealed, position] = core.sealBytes(key, context, bytes(v.value), v.decoys.map(bytes))
    assert.equal(position, v.position_byte % 4)
    assert.equal(hex(sealed.reference), v.code)
    assert.equal(hex(sealed.token), v.token)
    assert.equal(hex(sealed.record), v.record)
    assert.equal(hex(core.lookupBytes(key, context, reference)), v.token)
    assert.equal(hex(core.openBytes(key, context, reference, bytes(v.record))), v.value)
    if (v.name === "email") {
      const text = input => Buffer.from(input, "hex").toString("utf8")
      const args = [key, text(v.context), text(v.value), v.decoys.map(text)]
      assert.deepEqual(sdk.seal(...args), sealed)
      assert.equal(hex(sdk.lookup(key, args[1], reference)), v.token)
      assert.equal(sdk.open(key, args[1], reference, bytes(v.record)), args[2])
      assert.equal(sdk.openAny(key, args[1], reference, bytes(v.record)), args[2])
      assert.throws(()=>sdk.openV2(key, args[1], reference, bytes(v.record)), failure)
    }
    fixed.mock.restore()
  }
})

test("V2 matches the shared binary fixtures, including every position draw", t => {
  assert.equal(vectorsV2.version, 2)
  assert.ok(vectorsV2.cases.some(v => v.position_bytes.length > 1))
  for (const v of vectorsV2.cases) {
    const key = bytes(v.key), context = bytes(v.context), reference = bytes(v.code)
    const draws = [bytes(v.code + v.nonces.join("")), ...v.position_bytes.map(b => Uint8Array.of(b))]
    const inputs = [...draws]
    const fixed = t.mock.method(crypto, "getRandomValues", target => {
      const input = inputs.shift()
      assert.equal(target.length, input.length)
      target.set(input)
      return target
    })
    const [sealed, position] = core.sealBytes(key, context, bytes(v.value), v.decoys.map(bytes), 2)
    assert.equal(inputs.length, 0)
    assert.equal(position, v.position_bytes.at(-1) % (v.decoys.length + 1))
    assert.equal(hex(sealed.reference), v.code)
    assert.equal(hex(sealed.token), v.token)
    assert.equal(hex(sealed.record), v.record)
    assert.equal(hex(core.openBytes(key, context, reference, bytes(v.record), 2)), v.value)
    const field = Buffer.from(context).toString("utf8")
    assert.equal(hex(sdk.lookupV2(key, field, reference)), v.token)
    if (v.name !== "binary") {
      const text = value => Buffer.from(value, "hex").toString()
      assert.equal(sdk.openV2(key, field, reference, bytes(v.record)), text(v.value))
      inputs.push(...draws)
      assert.deepEqual(core.sealDemo(key, field, text(v.value), v.decoys.map(text)), {...sealed, position})
      assert.equal(inputs.length, 0)
      inputs.push(...draws)
      const rows = core.splitRowsV2(key, field, reference, sealed.record)
      assert.deepEqual(sdk.sealRowsV2(key, field, text(v.value), v.decoys.map(text)), {reference, rows})
      assert.equal(inputs.length, 0)
    } else {
      assert.throws(()=>sdk.openAny(key, field, reference, bytes(v.record)), failure)
    }
    fixed.mock.restore()
  }
})

test("Separate rows match the shared IDs and restore every v2 record byte for byte", () => {
  assert.equal(rowVectors.version, 2)
  assert.equal(rowVectors.profile, "rows/1")
  assert.deepEqual(rowVectors.cases.map(v => v.name), vectorsV2.cases.map(v => v.name))
  for (const [i, v] of vectorsV2.cases.entries()) {
    const key = bytes(v.key), field = Buffer.from(v.context, "hex").toString(), reference = bytes(v.code)
    const count = v.decoys.length, record = Buffer.from(v.record, "hex")
    const ids = rowVectors.cases[i].ids
    assert.deepEqual(sdk.rowIdsV2(key, field, reference, count).map(hex), ids)
    const rows = core.splitRowsV2(key, field, reference, record)
    for (const [j, {id, slot}] of rows.entries()) {
      assert.equal(hex(id), ids[j])
      assert.equal(hex(slot), hex(record.subarray(5 + 296*j, 5 + 296*(j+1))))
      assert.equal(slot.buffer.byteLength, 296)
      assert.notEqual(slot.buffer, record.buffer)
    }
    rows.reverse()
    assert.equal(hex(core.joinRowsV2(key, field, reference, count, rows)), v.record)
    const read = () => sdk.openRowsV2(key, field, reference, count, rows)
    if (v.name === "binary") assert.throws(read, failure)
    else assert.equal(read(), Buffer.from(v.value, "hex").toString())
  }
})

test("Separate writes return isolated storage bytes and accept unordered query results", () => {
  const key = sdk.generateKey(), context = "warehouse/7/locker", value = "\uFEFFa\0🦀"
  for (const count of [1, 3, 255]) {
    const sealed = sdk.sealRowsV2(key, context, value, Array(count).fill(""))
    assert.deepEqual(Object.keys(sealed).sort(), ["reference", "rows"])
    const {reference, rows} = sealed
    assert.equal(reference.buffer.byteLength, 32)
    assert.equal(rows.length, count + 1)
    assert.deepEqual(rows.map(row => row.id), sdk.rowIdsV2(key, context, reference, count))
    for (const row of rows) {
      assert.deepEqual(Object.keys(row).sort(), ["id", "slot"])
      assert.equal(row.id.buffer.byteLength, 32)
      assert.equal(row.slot.buffer.byteLength, 296)
    }
    const fetched = rows.map(({id, slot}) => ({id: Buffer.from(id), slot: Buffer.from(slot)}))
    fetched.push(fetched.shift())
    assert.equal(sdk.openRowsV2(key, context, reference, count, fetched), value)
  }
})

test("Separate reads reject incomplete, malformed or changed sets with one error", () => {
  const key = sdk.generateKey(), field = "warehouse/7/locker"
  const {reference, rows} = sdk.sealRowsV2(key, field, "C01", ["B23", "D19"])
  const [a,b,c] = rows
  const reject = (results, count = 2) => assert.throws(() => sdk.openRowsV2(key, field, reference, count, results), failure)
  for (const invalid of [null, {}, [a,b], [...rows,c], [a,b,a], new Array(3), [null,b,c],
    [{...a, slot:b.slot}, {...b, slot:a.slot}, c]]) reject(invalid)
  for (const id of [flip(a.id,0), a.id.slice(1), new Uint8Array(33), new Uint16Array(32), null]) {
    reject([{id, slot:a.slot}, b, c])
  }
  for (const slot of [a.slot.slice(1), new Uint8Array(297), new Uint16Array(296), null]) {
    reject([{id:a.id, slot}, b, c])
  }
  for (const [i, row] of rows.entries()) reject(rows.with(i, {...row, slot:flip(row.slot,295)}))
  for (const count of [0, -1, 256, 1.5, NaN, Infinity, "2", null]) {
    assert.throws(() => sdk.rowIdsV2(key, field, reference, count), failure)
    reject(rows, count)
  }
  // Supply exactly the IDs and number of rows for a different policy.
  reject(sdk.rowIdsV2(key, field, reference, 1).map((id,i) => ({id, slot:rows[i].slot})), 1)
  assert.throws(() => sdk.openRowsV2(key, field+"x", reference, 2, rows), failure)
  assert.throws(() => sdk.openRowsV2(key, field, flip(reference,0), 2, rows), failure)
  assert.throws(() => sdk.openRowsV2(flip(key,0), field, reference, 2, rows), failure)
  assert.throws(() => sdk.rowIdsV2(key, "", reference, 2), failure)
  assert.throws(() => sdk.rowIdsV2(key, field, reference.slice(1), 2), failure)
})

test("V2 supports the full range and dispatches without fallback", () => {
  const key = sdk.generateKey(), field = "warehouse/7/locker", value = "\uFEFFa\0🦀"
  for (const count of [1, 2, 3, 7, 128, 255]) {
    const {reference, record, token} = sdk.sealV2(key, field, value, Array(count).fill("B23"))
    assert.equal(record.length, 5 + (count + 1) * 296)
    assert.equal(record[4], count)
    assert.equal(reference.buffer.byteLength, 32)
    assert.deepEqual(sdk.lookupV2(key, field, reference), token)
    assert.notDeepEqual(sdk.lookup(key, field, reference), token)
    assert.equal(sdk.openV2(key, field, reference, record), value)
    assert.equal(sdk.openAny(key, field, reference, record), value)
    assert.throws(()=>sdk.open(key, field, reference, record), failure)
  }
  const {reference, record} = sdk.sealV2(key, field, value, ["X", "Y"])
  const shortened = record.slice(0, -296)
  shortened[4] = 1
  const extended = new Uint8Array(record.length + 1)
  extended.set(record)
  for (const invalid of [record.slice(0, 4), flip(record, 0), flip(record, 3), flip(record, 4),
    shortened, extended, record.slice(0, -1), ...[300, 596, 892].map(i => flip(record, i))]) {
    assert.throws(()=>sdk.openV2(key, field, reference, invalid), failure)
    assert.throws(()=>sdk.openAny(key, field, reference, invalid), failure)
  }
})

test("V2 rejects invalid candidates before drawing and fails on position retries or repeated nonces", t => {
  const key = sdk.generateKey()
  const random = t.mock.method(crypto, "getRandomValues", target => target.fill(0))
  for (const decoys of [[], Array(256).fill("a"), new Array(2), ["ñ".repeat(127)], "a"]) {
    assert.throws(()=>sdk.sealV2(key, "field", "", decoys), failure)
    assert.throws(()=>sdk.sealRowsV2(key, "field", "", decoys), failure)
  }
  assert.equal(random.mock.callCount(), 0)
  assert.throws(()=>sdk.sealV2(key, "field", "", ["a"]), failure)
  const retry = vectorsV2.cases.find(v => v.name === "retry")
  const draws = [bytes(retry.code + retry.nonces.join("")), Uint8Array.of(255)]
  random.mock.mockImplementation(target => {
    if (!draws.length) throw new Error("random source unavailable")
    target.set(draws.shift())
    return target
  })
  assert.throws(()=>sdk.sealV2(key, "field", "", ["a", "b"]), failure)
  assert.equal(draws.length, 0)
})

test("Every v1 rejection produces the same failure across all 44 reads", () => {
  const operations = [
    "flip header byte 3", "truncate final byte", "append zero byte", "swap slots 0 and 1",
    "flip final byte of each slot independently", "change context", "change key", "change code word"
  ]
  assert.deepEqual(vectors.reject, operations)
  let count = 0
  for (const v of vectors.cases) {
    const key = bytes(v.key), context = bytes(v.context), reference = bytes(v.code), record = bytes(v.record)
    const swapped = record.slice()
    swapped.set(record.subarray(300,596), 4)
    swapped.set(record.subarray(4,300), 300)
    for (const invalid of [flip(record,3), record.slice(0,-1), Uint8Array.of(...record,0), swapped,
      ...[299,595,891,1187].map(offset=>flip(record,offset))]) {
      assert.throws(()=>core.openBytes(key, context, reference, invalid), failure)
      count++
    }
    assert.throws(()=>core.openBytes(key, new TextEncoder().encode("other"), reference, record), failure)
    assert.throws(()=>core.openBytes(new Uint8Array(32).fill(0x63), context, reference, record), failure)
    assert.throws(()=>core.openBytes(key, context, flip(reference,0), record), failure)
    count += 3
  }
  assert.equal(count,44)
})

test("All frame roles, lengths, padding and the count of real values matter", () => {
  const frame = (...prefix) => {
    const result = new Uint8Array(256)
    result.set(prefix)
    return result
  }
  const real = frame(1,0,1,65)
  for (const bad of [frame(2), frame(0,0,254), frame(0,255,255), frame(0,0,0,9), real]) {
    assert.throws(()=>core.selectFrame([real,frame(),frame(),bad],true),failure)
  }
  assert.throws(()=>core.selectFrame([frame(),frame(),frame(),frame()],true),failure)
  assert.throws(()=>core.selectFrame([real,frame(),frame(),frame()],false),failure)
})

test("A failed draw or repeated nonce discards the operation", t => {
  const args = [sdk.generateKey(), "tenant/7/deploy/key", "sample", ["a","b","c"]]
  const random = t.mock.method(crypto, "getRandomValues", () => {throw Error("unavailable")})
  assert.throws(()=>sdk.seal(args[0], "", args[2], args[3]), failure)
  assert.equal(random.mock.callCount(), 0)
  assert.throws(()=>sdk.generateKey(), failure)
  assert.throws(()=>sdk.seal(...args), failure)
  random.mock.mockImplementation(target => target.fill(0))
  assert.throws(()=>sdk.seal(...args), failure)
})

test("The UTF-8 interface refuses to replace bytes from binary writers", () => {
  const key = sdk.generateKey()
  const context = new TextEncoder().encode("tenant/8/binary")
  const decoys = Array.from({length:3}, () => new Uint8Array())
  const [sealed] = core.sealBytes(key, context, Uint8Array.of(255), decoys)
  assert.throws(()=>sdk.open(key,"tenant/8/binary",sealed.reference,sealed.record),failure)
})

test("Wire format v1 accepts exactly three decoys and rejects extra slots", () => {
  const key=sdk.generateKey()
  const context="tenant/7/order/84/pickup-phone"
  const decoys=["+12025550173","+12025550126","+12025550191"]
  const phone="+12025550142"
  for (const other of [decoys.slice(0,2),[...decoys,"+12025550156"]]) {
    assert.throws(()=>sdk.seal(key,context,phone,other),failure)
  }
  const {reference,record}=sdk.seal(key,context,phone,decoys)
  assert.equal(sdk.open(key,context,reference,record),phone)
  const extended=new Uint8Array(record.length+296)
  extended.set(record)
  extended.set(record.subarray(4,300),record.length)
  assert.throws(()=>sdk.open(key,context,reference,extended),failure)
})

test("The text interface preserves Unicode, enforces byte limits and only returns storage objects", () => {
  const key = sdk.generateKey(), context = "tenant/7/service/key"
  const max = "ñ".repeat(126)+"x"
  assert.equal(key.length,32)
  const decoys = [max,"", "test"]
  for (const value of ["", max, "\uFEFFa\0🦀", "e\u0301"]) {
    const sealed = sdk.seal(key, context, value, decoys)
    assert.deepEqual(Object.keys(sealed).sort(), ["record","reference","token"])
    const {reference, record, token} = sealed
    assert.equal(reference.buffer.byteLength,32)
    assert.equal(token.buffer.byteLength,32)
    assert.equal(record.buffer.byteLength,1188)
    assert.deepEqual(sdk.lookup(key, context, reference), token)
    assert.equal(sdk.open(key, context, reference, record), value)
    assert.throws(()=>sdk.open(key, context+"x", reference, record), failure)
    assert.throws(()=>sdk.open(key, context, reference, flip(record,299)), failure)
    assert.notDeepEqual(sdk.seal(key, context, value, decoys).reference, reference)
  }
  const reference = new Uint8Array(32)
  for (const size of [1,65535]) assert.equal(sdk.lookup(key,"x".repeat(size),reference).length,32)
  for (const invalid of ["","x".repeat(65536),"\ud800",null]) {
    assert.throws(()=>sdk.lookup(key,invalid,reference),failure)
  }
  for (const invalid of [max+"x","\udfff",2,null]) {
    assert.throws(()=>sdk.seal(key,context,invalid,decoys),failure)
    for (let i=0; i<3; i++) assert.throws(()=>sdk.seal(key,context,"",decoys.with(i,invalid)),failure)
  }
  for (const invalid of [[],decoys.slice(0,1),new Array(3),"abc"]) {
    assert.throws(()=>sdk.seal(key,context,"",invalid),failure)
  }
  for (const invalid of [new Uint8Array(31),new Uint8Array(33),new Uint16Array(32),null]) {
    assert.throws(()=>sdk.lookup(invalid,context,reference),failure)
    assert.throws(()=>sdk.lookup(key,context,invalid),failure)
  }
})

test("The standalone module seals, finds and opens a field in offline Chrome", async () => {
  const browser = await chromium.launch({channel:"chrome"})
  try {
    const page = await browser.newPage({offline:true})
    const origin = "https://example.invalid/"
    await page.route("**/*", route => {
      const url = route.request().url()
      if (url === origin) return route.fulfill({contentType:"text/html",body:"<!doctype html>"})
      if (url === origin+"senuelo.mjs") return route.fulfill({contentType:"text/javascript",path:bundle})
      return route.abort()
    })
    await page.goto(origin)
    const value = await page.evaluate(async () => {
      const {generateKey, seal, lookup, open, sealV2, lookupV2, openAny, sealRowsV2, rowIdsV2, openRowsV2,
        encryptAuto, recover, sealAutoV2, openV2} = await import("./senuelo.mjs")
      const key = generateKey()
      const context = "tenant/8/deploy/token"
      const {reference, token, record} = seal(key, context, "demo_123", ["demo_456","demo_789","demo_012"])
      const records = new Map([[String(token),record]])
      const second = sealV2(key, context, "sample", ["alt"])
      records.set(String(second.token), second.record)
      const third = sealRowsV2(key, context, "separate", ["alt"])
      const saved = new Map(third.rows.map(row => [String(row.id), row]))
      const ids = rowIdsV2(key, context, third.reference, 1)
      const phone = encryptAuto(key, "shop/15/phone", "+12025550142", {profile:"phone"})
      const packed = sealAutoV2(key, context, "sample")
      return [
        open(key, context, reference, records.get(String(lookup(key, context, reference)))),
        openAny(key, context, second.reference, records.get(String(lookupV2(key, context, second.reference)))),
        openRowsV2(key, context, third.reference, 1, ids.reverse().map(id => saved.get(String(id)))),
        recover(key, "shop/15/phone", phone.reference, 3, phone.rows),
        openV2(key, context, packed.reference, packed.record)
      ]
    })
    assert.deepEqual(value, ["demo_123", "sample", "separate", "+12025550142", "sample"])
  } finally {
    await browser.close()
  }
})
