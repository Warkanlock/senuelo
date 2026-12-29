// Render only the staged files in a fresh, offline browser context.
import assert from "node:assert/strict"
import { mkdir, readdir, readFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = resolve(process.env.SCREENSHOT_PATH || "screenshots")
const files = new Map((await readdir(root, {recursive:true})).map(name => ["/senuelo/" + name, join(root, name)]))
files.set("/senuelo/", join(root,"index.html"))
files.set("/senuelo/spec/", join(root,"spec/index.html"))
// A 404 can appear at any nesting depth. Its recovery link must be absolute.
const missingPage = await readFile(join(root, "404.html"), "utf8")
assert.match(missingPage, /<a\b[^>]*href="https:\/\/blog\.ignaciobrasca\.com\/senuelo\/"/)
const [token, member] = JSON.parse(await readFile(new URL("../samples.json",import.meta.url), "utf8"))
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
    const menu = page.locator(".mast-toggle")
    const openNavigation = async () => {
      if (!await menu.isVisible()) return
      await menu.click()
      await page.locator('.mast [role="dialog"] nav').waitFor()
      assert.equal(await menu.getAttribute("aria-expanded"), "true")
    }
    const follow = async (target, link) => {
      if (!link) {
        await openNavigation()
        link = `header nav a[href="${target}"]`
      }
      await page.locator(link).click()
      await page.waitForURL(url => url.hash === target)
      if (await menu.isVisible()) assert.equal(await menu.getAttribute("aria-expanded"), "false")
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
    if (width === 390) {
      const action = await trace.locator(".advance").boundingBox()
      assert.ok(action && action.x >= 0 && action.y >= 0 &&
        action.x + action.width <= width && action.y + action.height <= page.viewportSize().height,
        "The primary action must fit on the first phone screen")
    }
    await page.keyboard.press("Tab")
    await page.locator(".skip:focus").waitFor()
    await page.keyboard.press("Enter")
    await page.waitForURL(url => url.hash === "#main")
    await follow("#top", "header .brand")
    assert.equal(await menu.isVisible(), width <= 800)
    if (width <= 800) {
      await openNavigation()
      await page.keyboard.press("Escape")
      await page.locator(".mast-toggle:focus").waitFor()
      assert.equal(await menu.getAttribute("aria-expanded"), "false")
    }
    const picker = trace.getByRole("combobox", {name:"Sample field"})
    for (const [label, fixture] of [["Member ID",member],["API token",token]]) {
      await picker.selectOption({label})
      const value = await trace.getByRole("tabpanel").locator("code").textContent()
      assert.equal(value, Buffer.from(fixture.value,"hex").toString())
      const tabs = await trace.getByRole("tablist").boundingBox()
      assert.ok(tabs.x+tabs.width <= (await picker.boundingBox()).x, "Sample field overlaps tabs")
    }

    // The first ciphertext cell in slot zero is one column in from
    // the top registration point. Its record offset is 4 + 24.
    const drawing = trace.locator(".stack > svg")
    await drawing.scrollIntoViewIfNeeded()
    const surface = await drawing.boundingBox()
    const firstCell = [surface.x + surface.width*289/640, surface.y + surface.height*54/544]
    const matchByte = async offset => {
      const byte = "0x"+token.record.slice(2*offset,2*offset+2)
      await trace.locator(".cell-marker").getByText(byte).waitFor()
      assert.ok((await trace.locator("figcaption").textContent()).includes("Byte "+offset))
      assert.equal(await page.locator(".weave svg[role=slider]").getAttribute("aria-valuenow"),String(offset))
    }
    if (width === 1440) {
      await page.mouse.move(...firstCell)
      await trace.locator(".cell-marker").waitFor()
      await page.mouse.click(...firstCell)
      await page.mouse.move(0,0)
    } else {
      await page.touchscreen.tap(...firstCell)
    }
    await matchByte(28)
    await trace.locator('[data-layer="0"]').press("ArrowRight")
    await matchByte(29)
    const inspector = page.getByRole("slider", {name:"Inspect record bytes"})
    await inspector.press("ArrowRight")
    await matchByte(30)
    await inspector.press("Home")
    assert.equal(await trace.locator(".cell-marker").count(), 0)
    await assertFits()

    const layer = page.locator('.stack [aria-label="Explore slot 2"]')
    await layer.press("Enter")
    assert.equal(await layer.getAttribute("aria-pressed"), "true")
    assert.equal(await page.locator(".record dd").first().textContent(), "2")
    await follow("#limits", '.stack a[href="#limits"]')
    for (const name of ["Storage", "Lookup"]) {
      await select(name)
      assert.equal(await trace.getByRole("tabpanel").count(), 1)
      const targets = await trace.locator(".callout rect").evaluateAll(rects =>
        rects.map(rect=>rect.getBoundingClientRect()).sort((a,b)=>a.y-b.y))
      assert.equal(targets.length, 4)
      for (const [i,target] of targets.entries()) {
        assert.ok(target.width >= 24 && target.height >= 24)
        if (i) assert.ok(target.top >= targets[i-1].bottom, "Slot targets overlap")
      }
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
    await page.getByRole("button", {name:"Play byte scan"}).click()
    await page.waitForFunction(() => {
      const now = Number(document.querySelector(".weave svg").getAttribute("aria-valuenow"))
      return now > 596 && now < 891
    })
    await page.getByRole("button", {name:"Pause byte scan"}).click()
    const paused = await wave.getAttribute("aria-valuenow")
    await page.getByRole("button", {name:"Play byte scan"}).waitFor()
    assert.equal(await wave.getAttribute("aria-valuenow"), paused)

    if (width === 1440) {
      await page.mouse.move(...point(36, 70))
      await page.locator('.weave svg[aria-valuenow="4"]').waitFor()
      assert.equal(await page.locator(".weave a").textContent(), "Inspect slot 0")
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
    await follow("#bytes", ".weave a")
    assert.equal(await page.locator(".record dd").first().textContent(), "2")
    await page.locator(".parameters summary").click()
    assert.ok((await page.locator(".parameters code").textContent()).includes(token.token))
    await assertFits()
    await page.locator(".hex summary").click()
    await assertFits()
    for (let i = 0; i < 4; i++) {
      await page.locator(".record").getByRole("button").nth(i).click()
      const offset = 4 + 296 * i
      assert.deepEqual(await page.locator(".record dd").allTextContents(), [
        String(i), `${offset}–${offset+23}`, `${offset+24}–${offset+279}`, `${offset+280}–${offset+295}`
      ])
    }

    await follow("#start")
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
    assert.equal(await items.count(), 6)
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
    await page.locator('#access a[href="./licenses.txt"]').click()
    await page.waitForURL("**/licenses.txt")
    assert.match(await page.locator("body").innerText(), /MIT License/)
    await page.goto("https://example.invalid/senuelo/")
    await page.locator('#uses [role="tablist"][tabindex="0"]').first().waitFor()
    await openNavigation()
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
    console.log(`Verified navigation, stack, guide, reference search, vectors and print layout at ${width}px`)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
