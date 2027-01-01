// Use Chrome's software GL driver only in this offline test. CI has no GPU.
import assert from "node:assert/strict"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = resolve(process.env.SCREENSHOT_PATH || "screenshots")
const guidesURL = "https://example.invalid/senuelo/guides.html"
const files = new Map((await readdir(root, {recursive:true})).map(name => ["/senuelo/"+name, join(root,name)]))
const browser = await chromium.launch({
  channel:"chrome", args:["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
})
try {
  const context = await browser.newContext({offline:true, reducedMotion:"reduce", viewport:{width:1280,height:900}})
  const errors = []
  await context.route("**/*", route => {
    const url = new URL(route.request().url())
    const path = files.get(url.pathname)
    if (url.origin === "https://example.invalid" && path) return route.fulfill({path})
    errors.push("Unexpected resource "+url.pathname)
    return route.abort()
  })
  context.on("weberror", event => errors.push(event.error().message))
  context.on("console", message => {
    if (message.type() === "error") errors.push(message.text())
  })
  context.setDefaultTimeout(12000)
  const page = await context.newPage()
  await page.goto(guidesURL)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.guide-topics a[href="#storage"][aria-current]').waitFor()
  const sample = page.locator("#sample")
  assert.equal(await sample.locator(".stack").getAttribute("data-renderer"),null)
  await page.locator('.guide-topics a[href="#configurable"]').click()
  await page.goto(guidesURL+"#sample")
  await sample.locator(".inspect-stack > summary").click()
  // Opening the disclosure can leave the entire stack below the fold.
  // The renderer deliberately waits for its canvas to enter the viewport.
  await sample.locator(".stack").scrollIntoViewIfNeeded()
  const canvas = sample.locator('.stack[data-renderer="webgl"] > canvas')
  await canvas.waitFor()
  assert.equal(await canvas.getAttribute("aria-hidden"), "true")
  assert.equal(await canvas.evaluate(el => getComputedStyle(el).pointerEvents), "none")
  await mkdir(shots, {recursive:true})

  // Isolate the canvas so a changing SVG cannot mask a blank or stale shader.
  // Compare frames from this run to avoid driver-specific golden images.
  const frame = () => canvas.screenshot({style:".stack > :not(canvas) { opacity:0 !important }"})
  const blank = await canvas.screenshot({style:".stack > * { opacity:0 !important }"})
  const input = await frame()
  await writeFile(join(shots, "scene.png"), input)
  assert.ok(!input.equals(blank), "The WebGL scene is blank")
  assert.ok(input.equals(await frame()), "Reduced motion must hold a still frame")
  const count = page.locator("#decoy-count")
  const layers = page.locator(".stack [data-layer]")
  const scrub = page.locator(".stack-scrubber input")
  const originalCanvas = await canvas.elementHandle()
  const formY = () => count.evaluate(el=>el.getBoundingClientRect().y+scrollY)
  const initialY = await formY()
  await count.fill("1")
  assert.equal(await layers.count(),2)
  assert.ok(!input.equals(await frame()), "Removing two layers must change the canvas")
  await count.fill("7")
  const eight = await frame()
  assert.equal(await layers.count(),8)
  assert.equal(await scrub.count(),0)
  await count.fill("255")
  assert.equal(await layers.count(),8)
  assert.ok(!eight.equals(await frame()), "Larger groups must pack the visible layers closer together")
  assert.equal(await formY(),initialY)
  await scrub.press("End")
  const last = page.locator('.stack [data-layer="255"]')
  assert.equal(await last.getAttribute("aria-pressed"), "true")
  await count.fill("3")
  assert.ok(input.equals(await frame()), "Shrinking the stack must clear the old window and texture")
  assert.ok(await canvas.evaluate((el,original)=>el===original,originalCanvas))
  await sample.getByRole("combobox", {name:"Sample field"}).selectOption({label:"Member number"})

  const advance = sample.locator(".advance")
  await advance.click()
  const stored = await frame()
  assert.ok(!stored.equals(input), "Writing must collapse the stack")
  const reference = await sample.locator("#result").textContent()
  await page.goto(guidesURL+"#slots")
  await page.locator("#slots .snapshot-values").waitFor()
  assert.equal(await canvas.isVisible(),false)
  assert.equal(await page.locator("#slots .snapshot-values code").first().textContent(),reference)
  await page.goBack()
  await page.waitForURL(guidesURL+"#sample")
  await canvas.waitFor()
  assert.ok(await canvas.evaluate((el,original)=>el===original,originalCanvas))
  assert.ok(stored.equals(await frame()), "Returning to the stack must preserve the encrypted sample")
  await advance.click()
  assert.ok(!(await frame()).equals(stored), "Reading must separate the layers")
  await advance.click()
  await advance.click()
  const member = await frame()
  assert.ok(!member.equals(stored), "Fresh ciphertext must change the rendered cells")
  const layer = page.locator('.stack [data-layer="2"]')
  await layer.press("Enter")
  assert.equal(await layer.getAttribute("aria-pressed"), "true")
  assert.ok(!(await frame()).equals(member), "Keyboard selection must change the rendered layer")

  // A camera tilt changes the projected basis, even without translation.
  const face = '.stack [data-layer="0"] [data-face]'
  const basis = await page.locator(face).evaluate(el => {
    const {a,b,c,d} = el.getScreenCTM()
    return {a,b,c,d}
  })
  // Chrome can deliver a pointer move before the media query's change event.
  // Let the scene reset its tilt before sending input or losing the GL context.
  async function setMotion(reducedMotion) {
    const change = await page.evaluateHandle(() => {
      const state = {applied:false}
      const motion = matchMedia("(prefers-reduced-motion: reduce)")
      motion.addEventListener("change", () => { state.applied = true }, {once:true})
      return state
    })
    await page.emulateMedia({reducedMotion})
    await page.waitForFunction(state => state.applied, change)
    await change.dispose()
  }
  await setMotion("no-preference")
  await canvas.scrollIntoViewIfNeeded()
  const {x,y,width,height} = await canvas.boundingBox()
  await page.mouse.move(x+width*.8, y+height*.3)
  await page.waitForFunction(({face,basis}) => {
    const now = document.querySelector(face).getScreenCTM()
    return Object.keys(basis).some(axis => Math.abs(now[axis]-basis[axis]) > .002)
  }, {face,basis})

  // A lost context must leave the SVG and its byte hit targets usable.
  await setMotion("reduce")
  const contextControl = await canvas.evaluateHandle(el => el.getContext("webgl2").getExtension("WEBGL_lose_context"))
  await contextControl.evaluate(control => control.loseContext())
  await page.locator(".stack:not([data-renderer]) > svg").waitFor()
  const first = await page.locator(face).evaluate(el => {
    if (!el.checkVisibility({opacityProperty:true, visibilityProperty:true})) throw Error("Missing SVG fallback")
    const {x,y} = new DOMPoint(-82.5,-93.5).matrixTransform(el.getScreenCTM())
    return {x,y}
  })
  await page.mouse.click(first.x, first.y)
  await page.locator(".stack figcaption").getByText(/Byte 29\b/).waitFor()
  await contextControl.evaluate(control => control.restoreContext())
  await canvas.waitFor()
  await page.locator(".stack figcaption").getByText(/Byte 29\b/).waitFor()
  await advance.click()
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForFunction(({face,basis}) => Math.abs(document.querySelector(face).getScreenCTM().a-basis.a) > .002, {face,basis})
  const rotated = await page.locator(face).evaluate(el => {
    const {x,y} = new DOMPoint(-71.5,-93.5).matrixTransform(el.getScreenCTM())
    return {x,y}
  })
  await page.mouse.click(rotated.x, rotated.y)
  await page.locator(".stack figcaption").getByText(/Byte 30\b/).waitFor()
  await advance.click()
  await count.fill("15")
  await setMotion("no-preference")
  await count.fill("127")
  // Resizing a full window must still move the plates without a pointer tilt.
  await page.waitForFunction(selector=>{
    const y=document.querySelector(selector).getScreenCTM().f
    return new Promise(done=>requestAnimationFrame(()=>done(
      Math.abs(document.querySelector(selector).getScreenCTM().f-y)>.01
    )))
  }, face)
  await setMotion("reduce")
  await count.fill("255")
  await advance.click()
  await scrub.press("End")
  await last.press("ArrowRight")
  await page.locator(".stack figcaption").getByText(/Byte 75509\b/).waitFor()
  await advance.click()
  assert.match(await page.locator(".stack figcaption").textContent(), /Real value/)
  assert.equal(await page.locator('.stack [aria-pressed="true"]').count(),1)
  assert.deepEqual(errors, [])
  console.log("Verified WebGL stack resizing, paging, sample and stage changes, reduced motion, tilt, keyboard control and SVG recovery")
} finally {
  await browser.close()
}
