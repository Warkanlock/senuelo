import assert from "node:assert/strict"
import {readFileSync, mkdirSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = process.env.SCREENSHOT_PATH
const origin = "https://example.invalid"
const base = origin + "/senuelo/"
const read = name => readFileSync(join(root,name), "utf8")

test("The landing page describes the boundary, links to the public example and shares its own card", () => {
  const page = read("index.html")
  assert.match(page, /by reference/)
  assert.match(page, /independent review/)
  assert.equal(page.match(/<details>/g).length,6)
  assert.doesNotMatch(page, /orders\.pickup_phone_ref|tenant\/7|order 84|>Slot |lookup token|\bnonce\b/i)
  for (const path of ["./example.mjs","./senuelo.mjs","./explorer.html#start","./explorer.html#value-rows","./spec/","/datathor/","https://github.com/Warkanlock"]) {
    assert.ok(page.includes('href="'+path+'"'),"Missing link to "+path)
  }
  const image = readFileSync(join(root,"share.png"))
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[1200,630])
  assert.ok(image.equals(readFileSync("share.png")))
  for (const tag of ["og:image","twitter:image"]) {
    assert.ok(page.includes('"'+tag+'" content="https://blog.ignaciobrasca.com/senuelo/share.png"'))
  }
  for (const sample of [...JSON.parse(readFileSync("samples.json")), JSON.parse(readFileSync("verify-email/src/email.json"))]) {
    assert.ok(!page.includes(sample.key) && !read("home.js").includes(sample.key))
  }
})

test("The local pickup demo opens the same stored order and leaves its database copy unchanged", async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true, reducedMotion:"reduce"})
  const errors = []
  page.on("pageerror", error=>errors.push(error.message))
  page.on("console", message=>{if(message.type()==="error") errors.push(message.text())})
  page.setDefaultTimeout(6000)
  await page.route("**/*", route=>{
    const url = new URL(route.request().url())
    if (url.origin!==origin || !url.pathname.startsWith("/senuelo/")) {
      errors.push(url.href)
      return route.abort()
    }
    return route.fulfill({path:join(root,url.pathname.slice(9)||"index.html")})
  })
  if (shots) mkdirSync(shots,{recursive:true})
  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:width>800 ? 950 : 844})
    await page.goto(base)
    await page.evaluate(()=>document.fonts.ready)
    const retry = page.getByRole("button",{name:"Retry by order ID"})
    await page.waitForFunction(()=>!document.querySelector(".retry button").disabled)
    const original = await page.locator(".record-art code").textContent()
    assert.match(original,/^[0-9a-f]{8}…[0-9a-f]{8}$/)
    const copy = page.locator(".copy-view")
    const stored = await copy.textContent()
    assert.ok(stored.includes(original))
    assert.ok(!(await page.locator("main").textContent()).includes("+12025550142"))
    assert.ok((await page.locator(".try-pickup").boundingBox()).y < page.viewportSize().height)
    if (shots) await page.screenshot({path:join(shots,"home-"+width+".png"), fullPage:true})
    await page.locator(".try-pickup").click()
    await page.waitForURL(base+"#demo")
    await retry.press("Enter")
    await page.getByRole("button",{name:"Reset demo"}).waitFor()
    assert.equal(await page.locator(".destination").textContent(),"+12025550142")
    assert.equal(await copy.textContent(),stored)
    if (shots) await page.locator("#demo").screenshot({path:join(shots,"pickup-"+width+".png")})
    await page.getByRole("button",{name:"Reset demo"}).click()
    await retry.waitFor()
    assert.notEqual(await page.locator(".record-art code").textContent(),original)
    assert.ok(!(await page.locator("main").textContent()).includes("+12025550142"))
    for (const summary of await page.locator("#limits summary").all()) await summary.click()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overflow at "+width+"px")
  }
  for (const fragment of ["use-cases","flow","slots","bytes","benchmarks","workloads","decoy-costs"]) {
    await page.goto(base+"#"+fragment)
    await page.waitForURL(base+"explorer.html#"+fragment)
    await page.locator("#"+fragment).waitFor()
  }
  assert.deepEqual(errors,[])
})
