// Render only the staged files in a fresh, offline browser context.
import assert from "node:assert/strict"
import { mkdir, readdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = resolve(process.env.SCREENSHOT_PATH || "screenshots")
const files = new Map((await readdir(root)).map(name => ["/senuelo/" + name, join(root, name)]))
const browser = await chromium.launch({ channel: "chrome" })
try {
  const context = await browser.newContext({offline: true, reducedMotion: "reduce"})
  const errors = []
  await context.route("**/*", route => {
    const url = new URL(route.request().url())
    const path = files.get(url.pathname)
    if (url.origin === "https://example.invalid" && path) return route.fulfill({path})
    errors.push("Unexpected resource " + url.pathname)
    return route.abort()
  })
  const page = await context.newPage()
  page.on("pageerror", error => errors.push(error.message))
  page.setDefaultTimeout(6000)
  await mkdir(shots, {recursive: true})
  const assertFits = async width => {
    const actual = await page.evaluate(() => document.documentElement.scrollWidth)
    assert.ok(actual <= width, `At ${width}px the page needs ${actual}px`)
  }

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height: width < 768 ? 844 : 960})
    await page.goto("https://example.invalid/senuelo/index.html")
    await page.evaluate(() => document.fonts.ready)
    const trace = page.locator(".walkthrough")
    const tab = name => page.getByRole("tab", {name, exact:true})
    await page.locator('#uses [role="tablist"][tabindex="0"]').first().waitFor()
    await page.screenshot({path: join(shots, `guide-${width}.png`), fullPage: true})
    await assertFits(width)
    const advanceTop = () => trace.locator(".advance").evaluate(el => el.offsetTop)
    const firstTop = await advanceTop()
    for (const name of ["Storage", "Lookup"]) {
      await tab(name).click()
      await trace.getByRole("tabpanel", {name}).waitFor()
      assert.equal(await trace.getByRole("tabpanel").count(), 1)
      assert.equal(await advanceTop(), firstTop, `Next action moved at ${width}px on ${name}`)
      await assertFits(width)
      if (width === 390 || width === 1440) {
        await trace.screenshot({path: join(shots, name+"-"+width+".png")})
      }
    }
    await tab("Pickup").click()
    await tab("Write").click()
    await page.locator(".flow img").evaluate(img => img.decode())
    await tab("In place").click()
    await page.getByText("Read the Rust source").click()
    await tab("Capabilities").click()
    await page.getByRole("button", {name:"Inspect slot 3"}).click()
    await assertFits(width)
    console.log(`Verified field, record and code views at ${width}px`)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
