// Exercise the exact prerendered page and production bundle without network access.
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { setTimeout as pause } from "node:timers/promises"
import test from "node:test"
import assert from "node:assert/strict"
import { Window } from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist")
const source = path => readFileSync(path, "utf8").trim()
const page = source(join(root, "index.html"))
const win = new Window({url: "https://example.invalid/senuelo/", settings: {
  disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableIframePageLoading: true
}})
const {document} = win
document.body.innerHTML = page.split('<body id="top">')[1].split("</body>")[0]
const element = selector => {
  const el = document.querySelector(selector)
  assert.ok(el, "Missing " + selector)
  return el
}
const tab = async name => {
  const item = [...document.querySelectorAll('[role="tab"]')].find(t => t.textContent === name)
  assert.ok(item, "Missing tab " + name)
  item.dispatchEvent(new win.MouseEvent("mousedown", {bubbles:true, button:0}))
  await pause(15)
  assert.equal(item.getAttribute("aria-selected"), "true", name)
}

test("First render includes a usable verifier without JavaScript", () => {
  assert.equal(element("#verify a[download]").getAttribute("href"), "./verify-email.zip")
  assert.match(element("#verify pre").textContent, /cargo run --locked --quiet/)
  assert.equal(document.querySelectorAll('a[href$=".csv"]').length, 0)
})

test("The published controls update record layout, use cases and measurements", async t => {
  for (const name of ["window","document","location","Node","HTMLElement","HTMLInputElement","MutationObserver",
                      "CustomEvent","Event","NodeFilter","getComputedStyle","requestAnimationFrame","cancelAnimationFrame"]) {
    Object.defineProperty(globalThis, name, {value: win[name], configurable: true})
  }
  const errors = []
  win.addEventListener("error", event => errors.push(event.message))
  t.after(() => win.close())
  await import(pathToFileURL(join(root, "site.js")))
  await pause(120)
  const fixture = JSON.parse(source("verify-email/src/email.json"))
  let cursor = 4
  for (let i=0;i<4;i++) {
    const button = element('[aria-label="Inspect slot '+i+'"]')
    button.click()
    await pause(10)
    assert.equal(button.getAttribute("aria-pressed"), "true")
    const values = [...document.querySelectorAll(".record dd")].map(d => d.textContent)
    assert.equal(values.shift(), String(i))
    for (const count of [24,256,16]) {
      assert.equal(values.shift(), cursor+"–"+(cursor+count-1))
      cursor += count
    }
  }
  assert.equal(cursor,fixture.record.length/2)
  await tab("Pickup")
  assert.match(element(".case-text").textContent, /order 84/)
  await tab("Write")
  assert.equal(element(".flow img").getAttribute("src"), "./write.svg")
  await tab("Seat draw")
  assert.match(element(".case-text").textContent, /64 labels/)
  await tab("Read")
  assert.equal(element(".flow img").getAttribute("src"), "./read.svg")
  await tab("SQLite")
  assert.ok(element("#start").textContent.includes(source("../crates/senuelo-sqlite/examples/quickstart.rs")))
  await tab("In place")
  assert.ok(element("#start").textContent.includes(source("../crates/senuelo/examples/in_place.rs")))
  await tab("Verify a record")
  const timing = () => element(".bars output").textContent
  const seal = timing()
  await tab("Open")
  assert.notEqual(timing(),seal)
  await tab("Capabilities")
  assert.match(element("#benchmarks table").textContent, /1,188 B buffer/)
  element('#limits [data-state="closed"] button').click()
  await pause(20)
  assert.match(element("#limits").textContent,/HMAC-SHA-256/)
  assert.deepEqual(errors, [])
})
