// Exercise the exact prerendered page and production bundle without network access.
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import test from "node:test"
import assert from "node:assert/strict"
import { Window } from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist")
const source = path => readFileSync(path, "utf8").trim()
const page = source(join(root, "index.html"))
const fixture = JSON.parse(source("verify-email/src/email.json"))
const samples = [...JSON.parse(source("samples.json")), fixture]
const utf8 = hex => Buffer.from(hex, "hex").toString("utf8")
const win = new Window({url: "https://example.invalid/senuelo/", settings: {
  disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true
}})
const {document} = win
document.write(page)
const element = selector => {
  const el = document.querySelector(selector)
  assert.ok(el, "Missing " + selector)
  return el
}
const findTab = (section, name) => {
  const item = [...element(section).querySelectorAll('[role="tab"]')].find(t => t.textContent === name)
  assert.ok(item, "Missing tab " + name)
  return item
}
const press = key => {
  for (const type of ["keydown", "keyup"]) {
    document.activeElement.dispatchEvent(new win.KeyboardEvent(type, {key, bubbles:true, cancelable:true}))
  }
}

// In Storage each stroke has a unique x position. Check the nonce, ciphertext
// and tag against the public fixture, independently of the animation code.
function checkStoredWave(record) {
  const bytes = Buffer.from(record, "hex")
  for (let slot = 0; slot < 4; slot++) {
    const y = 70 + 70 * slot
    const seen = new Set()
    for (let shade = 0; shade < 4; shade++) {
      const path = element(`.weave g[data-slot-index="${slot}"] path.shade${shade}`)
      for (const stroke of path.getAttribute("d").split("M").slice(1)) {
        const points = stroke.split(/[Q,\s]+/).map(Number)
        const index = Math.round((points[0] - 36) * 295 / 628)
        const x = Math.round((36 + 628 * index / 295) * 10) / 10
        assert.deepEqual(points, [x, y-22, x, y, x, y+22])
        assert.ok(index >= 0 && index < 296 && !seen.has(index))
        seen.add(index)
        const offset = 4 + slot * 296 + index
        assert.equal(shade, bytes[offset] >> 6, "Wrong shade at byte " + offset)
      }
    }
    assert.equal(seen.size, 296)
  }
}

// Reassemble cells in reading order, independent of how the SVG groups them by shade.
function checkStack(record) {
  const bytes = Buffer.from(record, "hex")
  for (let slot = 0; slot < 4; slot++) {
    const cells = new Map()
    for (let tone = 0; tone < 4; tone++) {
      const path = element(`.stack [data-layer="${slot}"] path[data-tone="${tone}"]`)
      for (const [,x,y] of path.getAttribute("d").matchAll(/M(-?\d+) (-?\d+)h9v9h-9Z/g)) {
        const column = (Number(x)+98)/11, row = (Number(y)+98)/11
        for (const n of [column,row]) assert.ok(Number.isInteger(n) && n >= 0 && n < 18)
        assert.ok(![column,row].every(n => n === 0 || n === 17), "Cell overlaps a registration point")
        assert.ok(![column,row].every(n => n >= 5 && n <= 12), "Cell overlaps the central recess")
        const position = row*18 + column
        assert.ok(!cells.has(position), "Overlapping cells in slot " + slot)
        cells.set(position, tone)
      }
    }
    assert.equal(cells.size, 256)
    const start = 4 + slot*296 + 24
    const tones = [...cells.keys()].sort((a,b) => a-b).map(position => cells.get(position))
    assert.deepEqual(tones, Array.from(bytes.subarray(start,start+256), byte => byte >> 6))
  }
}

test("the landing page and bundle omit all sample master keys", () => {
  const bundle = source(join(root, "site.js"))
  for (const sample of samples) {
    assert.equal(page.includes(sample.key), false)
    assert.equal(bundle.includes(sample.key), false)
  }
})

test("First render includes a usable verifier without JavaScript", () => {
  const title = "Señuelo | " + element("h1").textContent
  assert.equal(document.title, title)
  assert.equal(element('meta[property="og:title"]').content, title)
  assert.equal(element("#verify a[download]").getAttribute("href"), "./verify-email.zip")
  assert.match(element("#verify pre").textContent, /cargo run --locked --quiet/)
  assert.equal(document.querySelectorAll('a[href$=".csv"]').length, 0)
})

test("The page has unique IDs and working fragment links", () => {
  const ids = new Set()
  for (const node of document.querySelectorAll("[id]")) {
    assert.doesNotMatch(node.id, /\s/)
    assert.ok(!ids.has(node.id), "Duplicate ID " + node.id)
    ids.add(node.id)
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const target = link.getAttribute("href").slice(1)
    assert.ok(ids.has(target), "Missing fragment target #" + target)
  }
})

test("The published controls update record layout, use cases and measurements", async t => {
  for (const name of ["window","document","location","navigator","Node","HTMLElement","HTMLInputElement","MutationObserver",
                      "CustomEvent","Event","NodeFilter","getComputedStyle","requestAnimationFrame","cancelAnimationFrame"]) {
    Object.defineProperty(globalThis, name, {value: win[name], configurable: true})
  }
  const errors = []
  win.addEventListener("error", event => errors.push(event.message))
  t.after(() => win.close())
  await import(pathToFileURL(join(root, "site.js")))
  const waitFor = check => t.waitFor(check, {interval:5, timeout:2000})
  await waitFor(() => assert.equal(element('#uses [role="tablist"]').tabIndex, 0))
  const selected = item => waitFor(() => {
    assert.equal(item.getAttribute("aria-selected"), "true", item.textContent)
    const panel = document.getElementById(item.getAttribute("aria-controls"))
    assert.ok(panel, "Missing panel for " + item.textContent)
    assert.equal(panel.getAttribute("aria-labelledby"), item.id)
    assert.equal(panel.hidden, false)
  })
  const tab = async (section, name) => {
    const item = findTab(section, name)
    item.dispatchEvent(new win.MouseEvent("mousedown", {bubbles:true, button:0}))
    await selected(item)
  }

  const chooser = element(".chooser select")
  const activeText = () => element('.trace [role="tabpanel"][data-state="active"]').textContent
  assert.deepEqual([...chooser.options].map(option => option.textContent), ["API token","Member ID","Email"])
  assert.equal(chooser.value, "0")
  for (const [index, sample] of samples.entries()) {
    chooser.value = String(index)
    chooser.dispatchEvent(new win.Event("change", {bubbles:true}))
    await selected(findTab("#storage", "Input"))
    assert.equal(element('.trace [data-state="active"] .field-value code').textContent, utf8(sample.value))
    assert.equal(element(".record dd").textContent, "0")
    checkStack(sample.record)
    await tab("#storage", "Storage")
    const parameters = element(".record .parameters").textContent
    assert.ok(parameters.includes(utf8(sample.context)))
    for (const value of [sample.code, sample.token]) {
      assert.ok(activeText().includes(value.slice(0,8)+"…"+value.slice(-8)))
      assert.ok(parameters.includes(value))
    }
    checkStoredWave(sample.record)
    for (let i = 0; i < 4; i++) {
      const layer = element(`.stack [data-layer="${i}"]`)
      layer.dispatchEvent(new win.MouseEvent("click", {bubbles:true}))
      await waitFor(() => assert.equal(element(".record dd").textContent, String(i)))
      const start = 4 + 296*i
      const displayed = element(".hex code").textContent.replace(/Nonce|Ciphertext|Tag|\s/g,"")
      assert.equal(displayed, sample.record.slice(2*start, 2*(start+296)))
    }
    await tab("#storage", "Lookup")
    assert.ok(activeText().includes(utf8(sample.value)))
  }
  await tab("#storage", "Input")
  element('button[aria-label="Select slot 3"]').click()
  await waitFor(() => assert.equal(element(".record dd").textContent,"3"))
  assert.match(element('.weave a[href="#bytes"]').textContent, /slot 3/)
  const slider = element('.weave svg[role="slider"]')
  slider.focus()
  const move = async (key, offset) => {
    press(key)
    await waitFor(() => assert.equal(slider.getAttribute("aria-valuenow"), String(offset)))
    const hex = fixture.record.slice(2*offset, 2*offset+2)
    assert.ok(slider.getAttribute("aria-valuetext").toLowerCase().includes("0x"+hex))
  }
  await move("Home", 892)
  await move("ArrowLeft", 892)
  await move("ArrowRight", 893)
  await move("End", 1187)
  await move("ArrowRight", 1187)
  await move("ArrowLeft", 1186)

  const email = Buffer.from(fixture.value, "hex").toString("utf8")
  assert.ok(activeText().includes(email))
  const wave = () => [...document.querySelectorAll(".weave g[data-slot-index] path")].map(path => path.getAttribute("d"))
  const input = wave()
  await tab("#storage", "Storage")
  checkStoredWave(fixture.record)
  const storage = wave()
  assert.notDeepEqual(storage, input)
  for (const value of [fixture.code, fixture.token]) {
    assert.ok(activeText().includes(value.slice(0,8)+"…"+value.slice(-8)))
  }
  element(".advance").click()
  await selected(findTab("#storage", "Lookup"))
  assert.notDeepEqual(wave(), storage)
  assert.notDeepEqual(wave(), input)
  assert.ok(activeText().includes(email))
  assert.ok(element(".record .parameters").textContent.includes(utf8(fixture.context)))
  element(".advance").click()
  await selected(findTab("#storage", "Input"))
  assert.deepEqual(wave(), input)

  let cursor = 4
  for (let i=0;i<4;i++) {
    const button = element('[aria-label="Inspect slot '+i+'"]')
    button.click()
    await waitFor(() => assert.equal(button.getAttribute("aria-pressed"), "true"))
    assert.equal(element('[aria-label="Select slot '+i+'"]').getAttribute("aria-pressed"), "true")
    const displayed = element(".hex code").textContent.replace(/Nonce|Ciphertext|Tag|\s/g,"")
    assert.equal(displayed,fixture.record.slice(cursor*2, (cursor+296)*2))
    const values = [...document.querySelectorAll(".record dd")].map(d => d.textContent)
    assert.equal(values.shift(), String(i))
    for (const count of [24,256,16]) {
      assert.equal(values.shift(), cursor+"–"+(cursor+count-1))
      cursor += count
    }
  }
  assert.equal(cursor,fixture.record.length/2)

  function checkRust(section, pkg, name) {
    const panel = section+' [role="tabpanel"][data-state="active"]'
    assert.equal(element(panel+' .snippet code').textContent,
      'cargo run --locked --quiet -p '+pkg+' --example '+name)
    assert.equal(element(panel+' details .snippet code').textContent,
      readFileSync('../crates/'+pkg+'/examples/'+name+'.rs', 'utf8'))
  }
  checkRust('#uses', 'senuelo-sqlite', 'quickstart')
  const billing = findTab("#uses", "Billing email")
  const pickup = findTab("#uses", "Pickup phone")
  billing.focus()
  press("ArrowRight")
  await selected(pickup)
  checkRust("#uses", "senuelo-sqlite", "pickup")
  assert.ok(document.activeElement === pickup)
  assert.match(element(".case-text").textContent, /order 84/)
  press("ArrowLeft")
  await selected(billing)
  assert.ok(document.activeElement === billing)
  await tab("#uses", "Pickup phone")
  assert.match(element(".case-text").textContent, /order 84/)
  await tab("#uses", "Write")
  assert.equal(element(".flow img").getAttribute("src"), "./write.svg")
  element('.diagram [aria-label="Key + context"]').click()
  await waitFor(() => assert.match(element('.flow [role="status"]').textContent,/tenant\/7\/order\/84\/pickup-phone/))
  await tab("#uses", "Seat draw")
  checkRust("#uses", "senuelo", "seat")
  assert.match(element(".case-text").textContent, /64 labels/)
  const seatRef = element("#uses .field-pair div:last-child dd").textContent
  assert.ok(seatRef && source("../crates/senuelo/examples/seat.rs").includes(seatRef))
  await tab("#uses", "Read")
  assert.equal(element(".flow img").getAttribute("src"), "./open.svg")
  assert.equal(document.querySelector('.diagram [aria-label="Fetch record"]'), null)

  assert.equal(element("#examples details pre code").textContent, readFileSync("../cmd/senuelo/examples/seat.sh", "utf8"))
  await tab("#examples", "Rust")
  checkRust("#examples", "senuelo", "field")
  await tab("#examples", "SQLite")
  checkRust("#examples", "senuelo-sqlite", "quickstart")
  await tab("#examples", "In place")
  checkRust("#examples", "senuelo", "in_place")
  await tab("#examples", "Python")
  assert.equal(element("#examples details pre code").textContent, readFileSync("../bindings/python/example.py", "utf8"))
  const copy = element('#verify button[aria-label^="Copy code"]')
  const feedback = message => waitFor(() => assert.equal(copy.querySelector('[role="status"]').textContent, message))
  const commands = element("#verify pre").textContent
  copy.click()
  await feedback("Copied")
  assert.equal(await win.navigator.clipboard.readText(), commands)
  t.mock.method(win.navigator.clipboard, "writeText", async () => { throw Error("Clipboard unavailable") }, {times:1})
  copy.click()
  await feedback("Use the copy shortcut")
  assert.equal(win.getSelection().toString(), commands)

  const timing = () => element(".bars output").textContent
  const seal = timing()
  await tab("#benchmarks", "Open")
  assert.notEqual(timing(),seal)
  const sealTab = findTab("#benchmarks", "Seal")
  sealTab.focus()
  press("Enter")
  await selected(sealTab)
  assert.equal(timing(),seal)
  await tab("#benchmarks", "Capabilities")
  assert.match(element("#benchmarks table").textContent, /1,188 B buffer/)

  element('#limits [data-state="closed"] button').click()
  await waitFor(() => assert.match(element("#limits").textContent,/HMAC-SHA-256/))
  assert.deepEqual(errors, [])
})
