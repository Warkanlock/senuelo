// Use Chrome's software GL driver only in this offline test. CI has no GPU.
import assert from "node:assert/strict"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = resolve(process.env.SCREENSHOT_PATH || "screenshots")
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
  await page.goto("https://example.invalid/senuelo/index.html")
  await page.evaluate(() => document.fonts.ready)
  const canvas = page.locator('.stack[data-renderer="webgl"] > canvas')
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
  await page.getByRole("combobox", {name:"Sample field"}).selectOption({label:"Member ID"})

  const advance = page.locator(".advance")
  await advance.click()
  const stored = await frame()
  assert.ok(!stored.equals(input), "Writing must collapse the stack")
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
  await page.locator(".stack figcaption").getByText(/Byte 28\b/).waitFor()
  await contextControl.evaluate(control => control.restoreContext())
  await canvas.waitFor()
  await page.locator(".stack figcaption").getByText(/Byte 28\b/).waitFor()
  await advance.click()
  await page.waitForFunction(({face,basis}) => Math.abs(document.querySelector(face).getScreenCTM().a-basis.a) > .002, {face,basis})
  const rotated = await page.locator(face).evaluate(el => {
    const {x,y} = new DOMPoint(-71.5,-93.5).matrixTransform(el.getScreenCTM())
    return {x,y}
  })
  await page.mouse.click(rotated.x, rotated.y)
  await page.locator(".stack figcaption").getByText(/Byte 29\b/).waitFor()
  assert.deepEqual(errors, [])
  console.log("Verified WebGL sample and stage changes, reduced motion, tilt, keyboard control and SVG recovery")
} finally {
  await browser.close()
}
