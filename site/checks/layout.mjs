// Render only the staged files in a fresh, offline browser context.
import assert from "node:assert/strict"
import { mkdir, readdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = resolve(process.env.SCREENSHOT_PATH || "screenshots")
const files = new Map((await readdir(root, {recursive:true})).map(name => ["/senuelo/" + name, join(root, name)]))
files.set("/senuelo/", join(root,"index.html"))
files.set("/senuelo/spec/", join(root,"spec/index.html"))
const browser = await chromium.launch({ channel: "chrome" })
try {
  const context = await browser.newContext({offline: true, reducedMotion: "reduce", hasTouch: true})
  const errors = []
  await context.route("**/*", route => {
    const url = new URL(route.request().url())
    const path = files.get(url.pathname)
    if (url.origin === "https://example.invalid" && path) return route.fulfill({path})
    errors.push("Unexpected resource " + url.pathname)
    return route.abort()
  })
  context.on("weberror", event => errors.push(event.error().message))
  context.on("console", message => {
    if (message.type() === "error") errors.push(message.text())
  })
  context.setDefaultTimeout(6000)
  await mkdir(shots, {recursive: true})

  for (const width of [1440, 1024, 768, 390, 320]) {
    // A fragment change can retain the previous viewport's selected tabs.
    const page = await context.newPage()
    const assertFits = async () => {
      const actual = await page.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(actual <= width, `At ${width}px the page needs ${actual}px`)
    }
    const follow = async (target, link = `header nav a[href="${target}"]`) => {
      await page.locator(link).click()
      await page.waitForURL(url => url.hash === target)
      assert.ok(await page.locator(target).evaluate(el => {
        const rect = el.getBoundingClientRect()
        return rect.top < innerHeight && rect.bottom > 0
      }), `${link} did not scroll to ${target} at ${width}px`)
    }
    const select = async name => {
      await page.getByRole("tab", {name, exact:true}).click()
      const panel = page.getByRole("tabpanel", {name, exact:true})
      await panel.waitFor()
      await assertFits()
      return panel
    }
    await page.setViewportSize({width, height: width < 768 ? 844 : 960})
    await page.goto("https://example.invalid/senuelo/index.html")
    await page.evaluate(() => document.fonts.ready)
    const trace = page.locator(".walkthrough")
    await page.locator('#uses [role="tablist"][tabindex="0"]').first().waitFor()
    await page.screenshot({path: join(shots, `guide-${width}.png`), fullPage: true})
    await assertFits()
    await page.keyboard.press("Tab")
    await page.locator(".skip:focus").waitFor()
    await page.keyboard.press("Enter")
    await page.waitForURL(url => url.hash === "#main")
    await follow("#top", ".brand")
    await follow("#limits", '.caption a[href="#limits"]')
    const advanceTop = () => trace.locator(".advance").evaluate(el => el.offsetTop)
    const firstTop = await advanceTop()
    const tab = await trace.getByRole("tab", {name:"Lookup"}).boundingBox()
    const next = await trace.locator(".advance").boundingBox()
    assert.ok(tab.x + tab.width <= next.x, `Lookup overlaps the next button at ${width}px`)
    for (const name of ["Storage", "Lookup"]) {
      await select(name)
      assert.equal(await trace.getByRole("tabpanel").count(), 1)
      assert.equal(await advanceTop(), firstTop, `Next action moved at ${width}px on ${name}`)
      if (width === 390 || width === 1440) {
        await trace.screenshot({path: join(shots, name+"-"+width+".png")})
      }
    }
    for (const name of ["Input", "Storage", "Lookup"]) {
      await trace.locator(".advance").click()
      await trace.getByRole("tabpanel", {name}).waitFor()
    }
    const wave = page.getByRole("slider", {name:"Inspect record bytes"})
    await select("Storage")
    assert.equal(await wave.evaluate(el => el.getAnimations({subtree:true}).length), 0)
    await wave.scrollIntoViewIfNeeded()
    const box = await wave.boundingBox()
    const point = (x, y) => [box.x+x*box.width/700, box.y+y*box.height/350]
    // The first and last strokes in Storage are at x=36 and x=664.
    await page.touchscreen.tap(...point(36, 210))
    await page.locator('.weave [aria-label="Select slot 2"][aria-pressed="true"]').waitFor()
    assert.match(await wave.getAttribute("aria-valuetext"), /^Slot 2, Nonce, byte 59[67],/)
    await wave.press("End")
    assert.match(await wave.getAttribute("aria-valuetext"), /^Slot 2, Tag, byte 891,/)
    await trace.getByRole("button", {name:"Play byte scan"}).click()
    await page.waitForFunction(() => {
      const now = Number(document.querySelector(".weave svg").getAttribute("aria-valuenow"))
      return now > 596 && now < 891
    })
    await trace.getByRole("button", {name:"Pause byte scan"}).click()
    const paused = await wave.getAttribute("aria-valuenow")
    await trace.getByRole("button", {name:"Play byte scan"}).waitFor()
    assert.equal(await wave.getAttribute("aria-valuenow"), paused)

    if (width === 1440) {
      await page.mouse.move(...point(36, 70))
      await page.locator('.weave svg[aria-valuenow="4"]').waitFor()
      assert.equal(await trace.locator(".weave a").textContent(), "Inspect slot 0")
      await page.mouse.down()
      await page.mouse.move(...point(664, 280), {steps:8})
      await page.mouse.up()
      await page.mouse.move(0, 0)
      await page.locator('.weave [aria-label="Select slot 3"][aria-pressed="true"]').waitFor()
      assert.match(await wave.getAttribute("aria-valuetext"), /^Slot 3, Tag, byte 1187,/)
      // Exercise actual path interpolation with motion enabled.
      await page.emulateMedia({reducedMotion:"no-preference"})
      await select("Lookup")
      const animated = await wave.evaluate(async el => {
        const paths = el.getAnimations({subtree:true}).filter(a => a.transitionProperty === "d")
        await Promise.all(paths.map(a => a.finished))
        return paths.length
      })
      assert.equal(animated, 16)
      await page.emulateMedia({reducedMotion:"reduce"})
    }
    const slot = page.getByRole("button", {name:"Select slot 2"})
    await slot.focus()
    await page.keyboard.press("Enter")
    await page.locator('.weave [aria-label="Select slot 2"][aria-pressed="true"]').waitFor()
    await follow("#limits", ".weave a")
    assert.equal(await page.locator(".record dd").first().textContent(), "2")
    await page.locator(".hex summary").click()
    await assertFits()
    for (let i = 0; i < 4; i++) {
      await page.locator(".record").getByRole("button").nth(i).click()
      const offset = 4 + 296 * i
      assert.deepEqual(await page.locator(".record dd").allTextContents(), [
        String(i), `${offset}–${offset+23}`, `${offset+24}–${offset+279}`, `${offset+280}–${offset+295}`
      ])
    }

    await follow("#start", ".primary")
    await page.locator("#verify a[download]").waitFor()
    await follow("#uses")
    for (const name of ["Billing email", "Pickup phone", "Seat draw"]) {
      const example = await select(name)
      for (const mode of ["Write", "Read"]) {
        const diagram = await select(mode)
        await diagram.locator("img").evaluate(img => img.decode())
        const nodes = diagram.locator(".diagram button")
        assert.equal(await nodes.count(), 5)
        for (const node of await nodes.all()) {
          await node.click()
          assert.equal(await node.getAttribute("aria-pressed"), "true")
          assert.ok((await diagram.getByRole("status").innerText()).length > 15)
        }
        await assertFits()
      }
      await example.locator("summary").click()
      await example.locator("details[open] pre").waitFor()
      await assertFits()
    }

    await follow("#start")
    for (const name of ["CLI", "Rust", "SQLite", "In place", "Python"]) {
      const panel = await select(name)
      await panel.locator("pre").first().waitFor()
      for (const detail of await panel.locator("details").all()) {
        await detail.locator("summary").click()
        await detail.locator("pre").waitFor()
        await assertFits()
      }
      for (const copy of await panel.locator(".snippet button").all()) {
        await copy.click()
        await copy.getByText(/^(Copied|Use the copy shortcut)$/).waitFor()
        await assertFits()
      }
    }

    await follow("#limits")
    const items = page.locator('[data-slot="accordion-item"]')
    assert.equal(await items.count(), 3)
    for (const item of await items.all()) {
      const trigger = item.getByRole("button")
      if (await trigger.getAttribute("aria-expanded") === "false") await trigger.click()
      await item.getByRole("region").waitFor()
      await assertFits()
      await trigger.click()
      await item.getByRole("region").waitFor({state:"hidden"})
    }
    await follow("#benchmarks")
    for (const name of ["Open", "Seal", "Capabilities"]) {
      const panel = await select(name)
      await panel.locator(name === "Capabilities" ? "table" : "output").first().waitFor()
      if (name !== "Capabilities") {
        const bars = panel.locator("details")
        assert.equal(await bars.count(), 4)
        for (const bar of await bars.all()) {
          await bar.locator("summary").click()
          await bar.locator("p").waitFor()
          await assertFits()
        }
      }
    }
    await page.locator('footer a[href="./licenses.txt"]').click()
    await page.waitForURL("**/licenses.txt")
    assert.match(await page.locator("body").innerText(), /MIT License/)
    await page.goto("https://example.invalid/senuelo/")
    await page.locator("header .manual").click()
    await page.waitForURL("**/spec/")
    await page.evaluate(() => document.fonts.ready)
    await assertFits()
    await page.screenshot({path: join(shots, `reference-${width}.png`)})
    await page.keyboard.press("/")
    const search = page.getByRole("searchbox")
    await page.locator("input:focus").waitFor()
    await search.fill("no matching section")
    await page.getByText("0 matching sections").waitFor()
    await search.fill("senuelo/v1/slots")
    await page.getByText("1 matching section", {exact:true}).waitFor()
    await search.press("Enter")
    await page.waitForURL("**/spec/#42-derive")
    await page.waitForFunction(() =>
      document.querySelector(".index a[aria-current]")?.hash === "#42-derive")
    assert.equal(await page.locator(".index").evaluate(el => el.open), width > 896)
    await page.keyboard.press("/")
    await search.press("Escape")
    assert.equal(await page.locator(".index input").inputValue(), "")
    await follow("#implementation-guide")
    await assertFits()
    await follow("#fixtures")
    await page.locator("#vector-email summary").click()
    await page.locator("#vector-email pre").waitFor()
    await assertFits()
    await page.emulateMedia({media:"print"})
    assert.equal(await page.locator(".index").isVisible(), false)
    assert.equal(await page.locator("#implementation-guide").isVisible(), true)
    await assertFits()
    await page.close()
    console.log(`Verified guide, reference search, vector explorer and print layout at ${width}px`)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
