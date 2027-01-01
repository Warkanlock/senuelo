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
const spec = await readFile(join(root,"spec/index.html"),"utf8")
const guidesURL = "https://example.invalid/senuelo/guides.html"
async function assertOnlyGuide(page, hash) {
  await page.locator(hash).waitFor()
  const visible = await page.locator(".guide-reader > section:visible").evaluateAll(sections =>
    sections.map(section => "#"+section.id))
  assert.deepEqual(visible,[hash])
}

// Readers can open optional examples from a chapter without following a deep link.
async function reveal(scope, selector) {
  for (const detail of await scope.locator(`details:has(${selector})`).all()) {
    if (await detail.getAttribute("open")===null) await detail.locator(":scope > summary").click()
  }
  await scope.locator(selector).first().waitFor()
}
const browser = await chromium.launch({ channel: "chrome" })
try {
  const context = await browser.newContext({offline: true, reducedMotion: "reduce", hasTouch: true})
  const errors = []
  const serve = route => {
    const url = new URL(route.request().url())
    const path = files.get(url.pathname)
    if (url.origin === "https://example.invalid" && path) return route.fulfill({path})
    errors.push("Unexpected resource " + url.pathname)
    return route.abort()
  }
  await context.route("**/*", serve)
  context.on("weberror", event => errors.push(event.error().message))
  context.on("console", message => {
    if (message.type() === "error") errors.push(message.text())
  })
  context.setDefaultTimeout(6000)
  await mkdir(shots, {recursive: true})

  // GitHub Pages serves the same recovery document at any depth, without scripts.
  const missing = await browser.newPage({offline:true,javaScriptEnabled:false,viewport:{width:320,height:660}})
  const project = "https://blog.ignaciobrasca.com/senuelo/"
  await missing.route("**/*",route=>{
    const url = new URL(route.request().url())
    if (url.href===project+"old/topic/name") return route.fulfill({status:404,path:join(root,"404.html")})
    const asset = files.get(url.pathname)
    if (asset && url.href.startsWith(project)) return route.fulfill({path:asset})
    return serve(route)
  })
  const response = await missing.goto(project+"old/topic/name")
  assert.equal(response.status(),404)
  assert.match(await missing.locator("h1").innerText(),/Page not found/)
  assert.deepEqual(await missing.locator("nav a").evaluateAll(links=>links.map(link=>link.href)),
    [project,project+"guides.html",project+"spec/"])
  assert.ok(await missing.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await missing.close()

  const zoomed = await context.newPage()
  await zoomed.setViewportSize({width:320,height:660})
  await zoomed.emulateMedia({forcedColors:"active"})
  await zoomed.goto(guidesURL+"#sample")
  await zoomed.addStyleTag({content:"html { font-size:200% !important; }"})
  await zoomed.evaluate(()=>document.fonts.ready)
  for (const chapter of ["sample","flow","value-rows","use-cases","packed-examples","start","benchmarks"]) {
    await zoomed.goto(guidesURL+"#"+chapter)
    await zoomed.locator("#"+chapter).waitFor()
    assert.ok(await zoomed.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),chapter+" at double text size")
  }
  await zoomed.close()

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
      await page.locator(target).waitFor()
      assert.ok(await page.locator(target).evaluate(el => {
        const rect = el.getBoundingClientRect()
        return rect.top < innerHeight && rect.bottom > 0
      }), `${link} did not scroll to ${target} at ${width}px`)
    }
    const topics = page.locator(".guide-topics")
    const toggle = page.getByRole("button",{name:"All guides",exact:true})
    const compact = width <= 896
    const checkGuide = async hash => {
      await topics.locator(`a[href="${hash}"][aria-current="page"]`).waitFor({state:"attached"})
      await assertOnlyGuide(page,hash)
      assert.equal(await topics.isVisible(), !compact)
      assert.equal(await toggle.isVisible(), compact)
      if (compact) assert.equal(await toggle.getAttribute("aria-expanded"),"false")
      await assertFits()
    }
    const openGuide = async hash => {
      if (compact) {
        await toggle.click()
        await topics.waitFor()
        await assertFits()
      }
      await follow(hash,`.guide-topics a[href="${hash}"]`)
      await checkGuide(hash)
    }
    // Changing only the fragment keeps the sample and the open controls in the same document.
    const exercise = async (hash, chapter) => {
      await page.goto(guidesURL+hash)
      await checkGuide(chapter)
      await page.locator(hash).waitFor()
    }
    const closeExercise = async hash => {
      await page.locator(`details[open]:has(${hash}) > summary`).last().click()
      await page.locator(hash).waitFor({state:"hidden"})
    }
    const sample = () => exercise("#sample","#configurable")
    const select = async (name,scope=page) => {
      await scope.getByRole("tab", {name, exact:true}).click()
      const panel = scope.getByRole("tabpanel", {name, exact:true})
      await panel.waitFor()
      await assertFits()
      return panel
    }
    await page.setViewportSize({width, height: width < 768 ? 844 : 960})
    await page.goto(guidesURL)
    await page.evaluate(() => document.fonts.ready)
    const trace = page.locator("#sample")
    const flow = page.locator("#flow")
    const resetSample = page.getByRole("button",{name:"Reset sample",exact:true})
    const byteDetails = flow.locator("details#bytes")
    await checkGuide("#storage")
    await page.keyboard.press("Tab")
    await page.locator(".skip:focus").waitFor()
    await page.keyboard.press("Enter")
    await page.locator("#main:focus").waitFor()
    assert.equal(page.url(),guidesURL)
    await page.screenshot({path:join(shots, `guides-${width}.png`),fullPage:true})
    const flock = page.locator("#storage .flock")
    const decoys = flock.getByRole("group",{name:"Number of decoys"})
    assert.equal(await decoys.getByRole("button",{pressed:true}).innerText(),"3")
    for (const count of [1,7,3]) {
      await decoys.getByRole("button",{name:String(count),exact:true}).press("Enter")
      await flock.getByText(`${count+1} encrypted rows`,{exact:true}).waitFor()
      assert.equal(await flock.locator('use[href="#duck"]').count(),count+1)
      assert.equal(await trace.locator("#decoy-count").inputValue(), String(count))
      assert.equal(await flow.locator(".input-values dt").count(),Math.min(count+1,4))
      await assertFits()
    }
    const filter = topics.getByRole("searchbox",{name:"Find a guide"})
    await page.keyboard.press("/")
    await topics.locator("input:focus").waitFor()
    await filter.fill("Python")
    await filter.press("ArrowDown")
    await topics.locator('a[href="#start-python"]:focus').waitFor()
    await page.keyboard.press("ArrowUp")
    await topics.locator("input:focus").waitFor()
    await filter.press("Escape")
    if (compact) {
      await toggle.press("Escape")
      await toggle.press("Enter")
      await topics.waitFor()
      await filter.fill("no match")
      await topics.getByText(/No guides found/).waitFor()
      await assertFits()
      await filter.press("Escape")
      assert.equal(await filter.inputValue(),"")
      assert.equal(await toggle.getAttribute("aria-expanded"),"true")
      await topics.locator('a[href="#start"]').press("Escape")
      await topics.waitFor({state:"hidden"})
      await page.locator('button[aria-controls="guide-topics"]:focus').waitFor()
    }
    await page.locator('#storage .guide-actions a[href="#start"]').press("Enter")
    await page.waitForURL(guidesURL+"#start")
    await checkGuide("#start")
    if (compact) assert.equal(await page.locator("#current-guide").textContent(),"Install Señuelo")
    await page.locator("#start:focus").waitFor()
    await page.goBack()
    await page.waitForURL(guidesURL)
    await checkGuide("#storage")
    await page.goForward()
    await page.waitForURL(guidesURL+"#start")
    await checkGuide("#start")
    await sample()
    if (width === 390) {
      const action = await trace.locator(".advance").boundingBox()
      assert.ok(action && action.x >= 0 && action.y >= 0 &&
        action.x + action.width <= width && action.y + action.height <= page.viewportSize().height,
        "Encrypt must be in view when opening the sample on a phone")
    }
    await trace.screenshot({path:join(shots,`sample-${width}.png`)})
    await openGuide("#separate-rows")
    await page.locator("#value-rows [data-save]").waitFor()
    const rowCosts=page.locator("#row-costs")
    await rowCosts.locator("summary").click()
    await rowCosts.getByRole("radio",{name:"3",exact:true}).check()
    assert.match(await rowCosts.locator("tbody tr").first().textContent(), /6.89 µs.*9.84 µs/)
    await rowCosts.getByRole("radio",{name:"255",exact:true}).check()
    assert.match(await rowCosts.locator("tbody tr").first().textContent(), /304.88 µs.*530.21 µs/)
    await assertFits()
    await rowCosts.locator("summary").click()
    await page.locator("#value-rows [data-save]").click()
    await page.locator("#value-rows .rows-reference").waitFor()
    await sample()
    await resetSample.click()
    const picker = trace.getByRole("combobox", {name:"Sample field"})
    const input = trace.locator("#secret")
    const original = await input.inputValue()
    await picker.selectOption({label:"Email"})
    const pond = trace.locator(".sample-pond")
    const ducks = pond.locator(".pond-ducks button")
    assert.equal(await ducks.count(),4)
    assert.equal(await trace.locator(".stack").isVisible(),false)
    await ducks.nth(2).press("Enter")
    assert.equal(await pond.locator("figcaption code").innerText(),await flow.locator(".input-values code").nth(2).textContent())
    await reveal(trace,".stack")
    assert.equal(await trace.locator('[data-layer="2"]').getAttribute("aria-pressed"),"true")
    await follow("#flow",'#sample .stack a[href="#flow"]')
    await checkGuide("#storage")
    const values = flow.locator(".input-values")
    assert.equal(await flow.locator(".pond-ducks button[aria-pressed=true]").innerText(),"Decoy 2")
    assert.equal(await values.locator("[data-inspected] dt").innerText(),"Decoy 2")
    await values.waitFor()
    assert.deepEqual(await values.locator("dt").allTextContents(),["Real value","Decoy 1","Decoy 2","Decoy 3"])
    assert.equal(await values.locator("code").first().textContent(),await input.inputValue())
    await assertFits()
    if(width===390 || width===1440) {
      await page.locator("#flow").screenshot({path:join(shots, "inputs-"+width+".png")})
    }
    await sample()
    await picker.selectOption({label:"Member number"})
    assert.notEqual(await input.inputValue(), original)
    await picker.selectOption({label:"API token"})
    assert.equal(await input.inputValue(),"deploy_7mQ2kL")
    await picker.selectOption({label:"Pickup phone"})
    assert.equal(await input.inputValue(), original)

    // Each layout includes the same reference, but only the packed record has a header.
    const assertSizes = async decoys => {
      const slots = decoys + 1
      const sizes = trace.locator(".storage-sizes")
      for (const [layout, bytes] of [["packed", 32+32+5+296*slots], ["rows", 32+(32+296)*slots]]) {
        const size = sizes.locator(`[data-size="${layout}"]`)
        await size.waitFor({state:"visible"})
        assert.equal(await size.innerText(), bytes.toLocaleString("en-US")+" B")
      }
    }
    // The same count drives the v2 header, input preview, database view and byte index.
    const count = trace.getByRole("spinbutton", {name:"Decoy count"})
    assert.equal(await count.inputValue(),"3")
    await assertSizes(3)
    if (width === 390 || width === 1440) {
      const add=trace.getByRole("button",{name:"Add decoy",exact:true})
      const remove=trace.getByRole("button",{name:"Remove decoy"})
      const save=trace.locator(".advance")
      await input.fill("sample-84")
      await remove.click()
      await remove.click()
      assert.ok(await remove.isDisabled())
      assert.equal(await count.inputValue(),"1")
      assert.equal(await trace.locator("[data-layer]").count(),2)
      await add.click()
      assert.equal(await count.inputValue(),"2")
      assert.equal(await trace.locator("[data-layer]").count(),3)
      assert.equal(await input.inputValue(),"sample-84")
      for (const n of [1,255,7]) {
        await input.fill("sample-84")
        await count.fill(String(n))
        await assertSizes(n)
        if (n===255) {
          await pond.getByLabel("Show inputs").selectOption("252")
          await ducks.last().press("Enter")
          assert.equal(await pond.locator("figcaption strong").innerText(),"Input 255")
          assert.equal(await trace.locator('[data-layer="255"]').getAttribute("aria-pressed"),"true")
        }
        assert.equal(await input.inputValue(),"sample-84")
        assert.equal(await trace.locator("[data-layer]").count(), Math.min(n+1,8))
        assert.equal(await add.isDisabled(),n===255)
        await assertFits()
        await save.click()
        await trace.getByRole("button",{name:"Recover"}).waitFor()
        assert.equal(await count.count(),0)
        assert.equal(await flock.locator("figcaption strong").textContent(),(n+1)+" encrypted rows")
        assert.equal(await flock.locator('use[href="#duck"]').count(),Math.min(n+1,8))
        const size=(5+296*(n+1)).toLocaleString("en-US")
        assert.ok((await page.locator("#flow").textContent()).includes(size+" bytes"))
        const stores=page.locator("#use-cases .stores")
        assert.ok((await stores.textContent()).includes((n+1)+" encrypted slots"))
        assert.equal(await page.locator("#slots [data-real]").count(),0)
        await exercise("#value-rows","#separate-rows")
        const comparison=page.locator("#value-rows")
        assert.equal(await comparison.locator('[data-layout="rows"]').getAttribute("aria-pressed"),"true")
        assert.equal(await comparison.locator("tbody tr").first().locator("code").count(),2)
        if (n===255) {
          await comparison.getByLabel("Show value rows").selectOption("504")
          assert.equal(await comparison.locator(".rows-copy tbody tr").count(),8)
        }
        await comparison.locator('[data-read="complete"]').click()
        await comparison.locator('[data-outcome="verified"]').waitFor()
        assert.ok(await comparison.locator("tr[data-fetched]").count()>0)
        await assertFits()
        await comparison.locator('[data-read="omit"]').click()
        await comparison.locator('[data-outcome="failed"]').waitFor()
        assert.equal(await comparison.locator("[data-fetched]").count(),0)
        await comparison.locator('[data-layout="packed"]').click()
        await comparison.locator('[data-read="complete"]').click()
        await comparison.locator('[data-outcome="verified"]').waitFor()
        assert.equal(await comparison.locator("tr[data-fetched]").count(),1)
        if(n===255) {
          await exercise("#bytes","#storage")
          const window=page.locator("#bytes .slot-window select")
          await window.selectOption("252")
          await page.locator('.slot-picks button[data-slot-index="255"]').click()
          const lastCell=page.locator(".hex-map")
          await lastCell.press("End")
          assert.equal(await lastCell.getAttribute("aria-valuenow"),String(5+296*255+24+255))
          assert.equal(await trace.locator('[data-layer="255"]').getAttribute("aria-pressed"),"true")
          await byteDetails.locator("summary").click()
        }
        await sample()
        await save.click()
        assert.equal(await trace.locator("#result").textContent(),"sample-84")
        await exercise("#slots","#storage")
        assert.equal(await page.locator('#slots [data-real="true"] code').textContent(),"sample-84")
        if (n===255) {
          await page.locator("#slots .slot-window select").selectOption("0")
          await page.locator("#slots .show-position").press("Enter")
          assert.equal(await page.locator('#slots [data-real="true"] code').textContent(),"sample-84")
        }
        await sample()
        await save.click()
        assert.equal(await count.inputValue(),String(n))
      }
      await count.fill("3")
    }
    await input.fill("compare-this-field")
    await follow("#value-rows", '#sample .quick-link[href="#value-rows"]')
    await checkGuide("#separate-rows")
    const rowReference = page.locator("#value-rows .rows-reference")
    await rowReference.waitFor()
    const saved = await rowReference.textContent()
    await page.goBack()
    await page.waitForURL(guidesURL+"#sample")
    await checkGuide("#configurable")
    assert.equal(await trace.locator("#result").innerText(),saved)
    await page.goForward()
    await page.waitForURL(guidesURL+"#value-rows")
    await checkGuide("#separate-rows")
    assert.equal(await rowReference.innerText(),saved)
    await sample()
    assert.deepEqual(await ducks.allInnerTexts(),["Slot 0","Slot 1","Slot 2","Slot 3"])
    assert.equal(await pond.locator("[data-original]").count(),0)
    const before = await pond.locator("figcaption code").innerText()
    await ducks.last().click()
    assert.notEqual(await pond.locator("figcaption code").innerText(),before)
    assert.ok(!(await pond.innerText()).includes("compare-this-field"))
    await trace.getByRole("button",{name:"Recover"}).click()
    assert.equal(await trace.locator("#result").textContent(),"compare-this-field")
    assert.equal(await pond.locator("button[data-original][aria-pressed=true]").innerText(),"Real value")
    assert.equal(await pond.locator("figcaption code").innerText(),"compare-this-field")
    await follow("#flow",'#sample .lesson-index a[href="#flow"]')
    assert.equal(await flow.locator(".pond-ducks [data-original]").getAttribute("aria-label"),
      await flow.locator("[data-real=true] dt").innerText()+", Real value")
    await follow("#sample",'#flow .lesson-index a[href="#sample"]')
    await trace.getByRole("button",{name:"Start over"}).click()
    // Each write draws a new position. Two writes may place the secret in the same slot.
    if (width === 390) {
      await input.fill("")
      await input.press("Enter")
      await trace.getByText("Enter a sample secret to continue.").waitFor()
      await input.fill("ñ".repeat(127))
      await input.press("Enter")
      await trace.getByText(/253 UTF-8 bytes/).waitFor()
    }
    const secret = "+12025550188"
    await input.fill(secret)
    assert.equal(await values.locator("code").first().textContent(),secret)
    const action = trace.locator(".advance")
    const result = trace.locator("output#result")
    await trace.getByRole("button", {name:"Encrypt"}).press("Enter")
    await trace.getByRole("button", {name:"Recover"}).waitFor()
    const reference = await result.textContent()
    assert.match(reference, /^[0-9a-f]{8}…[0-9a-f]{8}$/i)
    await openGuide("#separate-rows")
    assert.equal(await rowReference.innerText(),reference)
    await sample()
    for (const stage of ["stored", "opened"]) {
      if (stage === "opened") {
        await action.click()
        await trace.getByRole("button", {name:"Start over"}).waitFor()
        assert.equal(await result.textContent(), secret)
      }
      const targets = await trace.locator(".callout rect").evaluateAll(rects =>
        rects.map(rect=>rect.getBoundingClientRect()).sort((a,b)=>a.y-b.y))
      assert.equal(targets.length, 4)
      for (const [i,target] of targets.entries()) {
        assert.ok(target.width >= 24 && target.height >= 24)
        if (i) assert.ok(target.top >= targets[i-1].bottom, "Slot targets overlap")
      }
      if (width === 390 || width === 1440) {
        await trace.screenshot({path:join(shots, stage+"-"+width+".png")})
      }
      if (stage === "stored") {
        await exercise("#flow","#storage")
        await byteDetails.locator("summary").click()
      } else {
        await follow("#bytes", '#sample .stack a[href="#bytes"]')
        await checkGuide("#storage")
      }
      await flow.locator(".hive").first().waitFor()
      await flow.locator(".hex-map").first().waitFor()
      assert.ok(await byteDetails.evaluate(el => el.open))
      await assertFits()
      if (width === 390 || width === 1440) {
        await flow.screenshot({path:join(shots, "flow-"+stage+"-"+width+".png")})
      }
      await byteDetails.locator("summary").click()
      await flow.locator(".hex-map").waitFor({state:"hidden"})
      await sample()
    }

    // On open, any slot can be selected. Focus the top plate first, then
    // project its first ciphertext cell through the current camera.
    const topLayer = trace.locator('[data-layer="0"]')
    await topLayer.press("Enter")
    await trace.locator(".stack > svg").evaluate(el => el.scrollIntoView({block:"center"}))
    // The first visible frame after returning to this chapter can still show
    // the previous selection. Project through the settled plate before tapping.
    const face = topLayer.locator("[data-face]")
    await face.scrollIntoViewIfNeeded()
    const firstCell = await face.evaluate(face => {
      const point = new DOMPoint(-82.5,-93.5).matrixTransform(face.getScreenCTM())
      return [point.x,point.y]
    })
    const marker = trace.locator(".cell-marker")
    if (width === 1440) {
      await page.mouse.move(...firstCell)
      await marker.waitFor()
      await page.mouse.click(...firstCell)
      await page.mouse.move(0,0)
    } else {
      await page.touchscreen.tap(...firstCell)
    }
    await marker.waitFor()
    assert.match(await marker.textContent(), /0x[0-9a-f]{2}/i)
    await trace.locator("figcaption").getByText(/Byte 29\b/).waitFor()
    await topLayer.press("ArrowRight")
    await trace.locator("figcaption").getByText(/Byte 30\b/).waitFor()
    await exercise("#bytes","#storage")
    const map = page.locator("#flow .hex-map")
    await map.waitFor()
    assert.equal(await map.getAttribute("aria-valuenow"),"30")
    await map.press("ArrowRight")
    await sample()
    await trace.locator("figcaption").getByText(/Byte 31\b/).waitFor()
    const layer = trace.locator('[data-layer="2"]')
    await layer.press("Enter")
    assert.equal(await layer.getAttribute("aria-pressed"), "true")
    await assertFits()
    await follow("#slots", '#sample .try-heading a[href="#slots"]')
    await checkGuide("#storage")
    const slotDemo = page.locator("#slots")
    await slotDemo.getByRole("button", {name:"Save again"}).click()
    await slotDemo.locator(".stripe").first().waitFor()
    assert.notEqual(await result.textContent(),reference)
    assert.equal(await slotDemo.locator("[data-real]").count(),0)
    await slotDemo.getByRole("button", {name:"Recover"}).click()
    assert.equal(await slotDemo.locator('[data-real="true"] code').textContent(),secret)
    assert.equal(await result.textContent(),secret)
    await sample()
    await action.click()
    await input.waitFor()
    assert.equal(await result.count(), 0)

    await exercise("#use-cases","#uses")
    const cases=page.locator("#use-cases")
    for (const [scenario,field,key,id] of [
      ["Pickup alerts","Pickup phone","order_id",84],
      ["Deployments","API token","deploy_id",16],
      ["Membership checks","Member number","member_row",28],
      ["Supplier payments","Account number","supplier_id",42],
      ["Credential rotation","Integration token","integration_id",57],
      ["Email delivery","Email","alert_id",31]
    ]) {
      const panel=await select(scenario,cases)
      await panel.locator('[data-outcome="idle"]').waitFor()
      await sample()
      assert.equal(await picker.locator("option:checked").textContent(),field)
      if (scenario==="Pickup alerts") await input.fill(secret)
      const expected=await input.inputValue()
      await exercise("#use-cases","#uses")
      await panel.waitFor()
      const queued = async () => JSON.parse(await panel.locator(".queue-payload").textContent())
      assert.deepEqual(await queued(), {[key]:id})
      for (const attempt of ["other","match"]) {
        await panel.locator('[data-attempt="'+attempt+'"]').click()
        const outcome=attempt==="match" ? "opened" : "miss"
        await panel.locator('[data-outcome="'+outcome+'"]').waitFor()
        assert.deepEqual(await queued(), {[key]:attempt==="match" ? id : id+1})
        await page.waitForFunction(()=>{
          const box=document.querySelector("#use-cases .worker-result").getBoundingClientRect()
          return box.top>=0 && box.bottom<=innerHeight
        })
        const storedToken=await panel.locator(".stored-token").textContent()
        const calculated=await panel.locator(".calculated").textContent()
        assert.equal(calculated===storedToken,attempt==="match")
        if (attempt==="match") {
          assert.equal(await panel.locator(".worker-value").textContent(),expected)
          assert.equal(await result.textContent(),expected)
        } else assert.ok(!(await panel.textContent()).includes(expected))
        await assertFits()
        if (scenario==="Pickup alerts" && (width===1440 || width===390)) {
          await cases.screenshot({path:join(shots,"case-"+outcome+"-"+width+".png")})
        }
      }
    }

    const storedReference=await cases.locator(".stores dd").first().textContent()
    await follow("#slots", '#use-cases a[href="#slots"]')
    await checkGuide("#storage")
    assert.equal(await slotDemo.locator(".snapshot-values code").first().textContent(),storedReference)
    assert.equal(await slotDemo.locator("[data-real]").count(),0)
    await slotDemo.getByRole("button",{name:"Recover"}).click()
    assert.equal(await result.textContent(),"alerts@example.org")
    await slotDemo.getByRole("button",{name:"Show database copy"}).click()
    assert.equal(await result.textContent(),storedReference)

    await exercise("#packed-examples","#start")
    const packed = page.locator("#packed-examples")
    await packed.locator('a[download][href="./senuelo.mjs"]').waitFor()
    await packed.locator('a[download="sample_alert_packed.mjs"]').waitFor()
    await packed.locator(".snippet pre").first().waitFor()
    for (const name of ["JavaScript", "Python", "Rust", "Shell", "C", "SQLite", "PostgreSQL"]) {
      const panel = await select(name,packed)
      await panel.locator(".sample-source pre code span").first().waitFor()
      await panel.locator(".run-example pre code span").first().waitFor()
      assert.doesNotMatch(await panel.innerText(),/demo_\d{4}|use test data/i)
      assert.ok((await panel.locator(".sample-source samp b").innerText()).endsWith("alerts@example.org"))
      assert.ok((await panel.locator(".sample-source pre code").innerText()).includes("tenant/7/alert/31/email"))
      const fits = await panel.locator("pre").evaluateAll(blocks => blocks.every(el => el.scrollWidth <= el.clientWidth + 1))
      assert.ok(fits, name + " code requires horizontal scrolling at " + width + "px")
      if (name === "Shell" && width <= 800) {
        const installer = await panel.locator(".run-example .snippet").boundingBox()
        const pipeline = await panel.locator(".sample-source").boundingBox()
        assert.ok(installer.y < pipeline.y, "Show the installer before the optional pipeline on phones")
      }
      if ((width === 1440 || width === 390) && ["JavaScript", "Python", "Shell"].includes(name)) {
        await packed.screenshot({path:join(shots, "example-"+name+"-"+width+".png")})
      }
    }
    await packed.getByRole("button",{name:"Next example"}).click()
    await packed.getByRole("tabpanel",{name:"JavaScript"}).waitFor()
    await packed.getByRole("tab",{name:"JavaScript"}).press("ArrowLeft")
    await packed.getByRole("tabpanel",{name:"PostgreSQL"}).waitFor()
    await assertFits()
    await closeExercise("#packed-examples")
    await exercise("#start-python","#start")
    await packed.getByRole("tabpanel",{name:"Python"}).waitFor()
    await exercise("#use-cases","#uses")
    await closeExercise("#use-cases")
    await exercise("#workflow-deploy","#uses")
    await cases.getByRole("tab",{name:"Deployments",selected:true}).waitFor()
    if (width===1440 || width===390) {
      // A reader can change workflows after following a bookmarked example.
      // Follow the same custom value through every chapter, then revisit that bookmark.
      if (width===1440) {
        await select("Pickup alerts",cases)
        await page.waitForURL(guidesURL+"#workflow-order")
      }
      await openGuide("#configurable")
      if (width===390) await picker.selectOption({label:"Pickup phone"})
      await input.fill("+12025550176")
      await count.fill("2")
      await action.click()
      await result.waitFor()
      const shared = await result.innerText()
      assert.match(shared,/^[0-9a-f]{8}…[0-9a-f]{8}$/i)
      await follow("#slots",'#sample a[href="#slots"]')
      assert.equal(await slotDemo.locator(".snapshot-values code").first().innerText(),shared)
      await slotDemo.getByRole("button",{name:"Recover"}).click()
      assert.equal(await slotDemo.locator('[data-real=true] code').innerText(),"+12025550176")
      await slotDemo.getByRole("button",{name:"Show database copy"}).click()
      await openGuide("#separate-rows")
      assert.equal(await rowReference.innerText(),shared)
      const rows = page.locator("#value-rows")
      await rows.locator('[data-read="omit"]').click()
      await rows.locator('[data-outcome="failed"]').waitFor()
      await rows.locator('[data-read="complete"]').click()
      await rows.locator('[data-outcome="verified"]').waitFor()
      assert.equal(await rows.locator("tr[data-fetched]").count(),3)
      await openGuide("#uses")
      await reveal(page.locator("#uses"),"#use-cases")
      const request = cases.getByRole("tabpanel",{name:"Pickup alerts"})
      const ref = request.locator(".stores dd").first()
      assert.equal(await ref.innerText(),shared)
      await request.locator('[data-attempt="other"]').click()
      assert.equal(await request.locator(".worker-value").innerText(),"No value returned")
      await request.locator('[data-attempt="match"]').click()
      assert.equal(await request.locator(".worker-value").innerText(),"+12025550176")
      await openGuide("#start")
      await reveal(page.locator("#start"),"#packed-examples")
      await select("Rust",packed)
      for (const chapter of ["#uses","#separate-rows","#storage","#configurable","#uses"]) {
        await page.goBack()
        await checkGuide(chapter)
        assert.deepEqual(await rowReference.allTextContents(),[shared],"Lost the sample on Back to "+page.url())
      }
      await page.waitForURL(guidesURL+"#workflow-order")
      assert.equal(await ref.innerText(),shared)
      for (const chapter of ["#configurable","#storage","#separate-rows","#uses","#start"]) {
        await page.goForward()
        await checkGuide(chapter)
        assert.equal(await rowReference.textContent(),shared)
      }
      await packed.getByRole("tabpanel",{name:"Rust",exact:true}).waitFor()
      await openGuide("#configurable")
      assert.equal(await result.innerText(),"+12025550176")
      console.log("Verified the same sample across all five exercises, Back and Forward at "+width+"px")

      // A refresh must recover the same write, including its random reference.
      const chapters = ["#configurable","#storage","#separate-rows","#uses","#start"]
      const email = "sample-"+width+"@example.invalid"
      await resetSample.click()
      await picker.selectOption({label:"Email"})
      await count.fill("2")
      await input.fill(email)
      await page.reload()
      await checkGuide("#configurable")
      assert.equal(await picker.locator("option:checked").textContent(),"Email")
      assert.equal(await input.inputValue(),email)
      assert.equal(await count.inputValue(),"2")
      await action.click()
      const sealed = await result.innerText()
      assert.match(sealed,/^[0-9a-f]{8}…[0-9a-f]{8}$/i)
      // An independently opened tab in the same browser must not inherit it.
      const otherTab = await context.newPage()
      await otherTab.goto(guidesURL+"#configurable")
      await otherTab.locator('.guide-topics a[href="#configurable"][aria-current]').waitFor({state:"attached"})
      assert.equal(await otherTab.locator("#secret").inputValue(),original)
      await otherTab.close()
      for (const chapter of chapters) {
        if (chapter!=="#configurable") await openGuide(chapter)
        await page.reload()
        await checkGuide(chapter)
        await resetSample.waitFor()
        assert.equal(await rowReference.textContent(),sealed,"Changed reference on reload of "+chapter)
        if (chapter==="#storage") await reveal(page.locator(chapter),"#slots")
        if (chapter==="#uses") {
          await reveal(page.locator(chapter),"#use-cases")
          await cases.getByRole("tab",{name:"Email delivery",selected:true}).waitFor()
        }
        if (chapter==="#start") await reveal(page.locator(chapter),"#packed-examples")
      }
      await openGuide("#configurable")
      assert.equal(await result.innerText(),sealed)
      await assertSizes(2)
      await trace.getByRole("button",{name:"Recover"}).click()
      assert.equal(await result.innerText(),email)
      await page.reload()
      await checkGuide("#configurable")
      assert.equal(await result.innerText(),email)
      await follow("#slots",'#sample a[href="#slots"]')
      await slotDemo.getByRole("button",{name:"Show database copy"}).click()
      await exercise("#bytes","#storage")
      await page.reload()
      await checkGuide("#storage")
      await flow.locator(".hex-map").waitFor()
      assert.equal(await slotDemo.locator(".snapshot-values code").first().innerText(),sealed)
      await resetSample.click()
      await page.reload()
      await checkGuide("#storage")
      assert.equal(await rowReference.count(),0,"Refreshing a reset bookmark must not recreate a record")
      await openGuide("#configurable")
      await action.click()
      await result.waitFor()

      // Each chapter must clear the shared sample, including its reload state.
      for (const chapter of chapters) {
        if (chapter!=="#configurable") {
          await picker.selectOption({label:"Email"})
          await count.fill("2")
          await action.click()
          await result.waitFor()
          await openGuide(chapter)
        }
        await resetSample.click()
        await input.waitFor({state:"attached"})
        await page.reload()
        await checkGuide(chapter)
        if (chapter!=="#configurable") await openGuide("#configurable")
        assert.equal(await input.inputValue(),original)
        assert.equal(await picker.locator("option:checked").textContent(),"Pickup phone")
        assert.equal(await count.inputValue(),"3")
        assert.equal(await rowReference.count(),0)
      }
      console.log("Verified draft, encrypted sample and reset across all five guide reloads at "+width+"px")
    }
    await openGuide("#faq")
    for (const name of ["Decoys","Other tools","Access and cost"]) {
      const panel=await select(name)
      const items=panel.locator('[data-slot="accordion-item"]')
      assert.ok(await items.count() >= 5,"Missing questions on "+name)
      for (const item of await items.all()) {
        const trigger=item.getByRole("button")
        if (await trigger.getAttribute("aria-expanded")==="false") await trigger.click()
        const answer=item.getByRole("region")
        await answer.waitFor()
        for (const href of await answer.locator('a[href^="./spec/#"]').evaluateAll(links=>links.map(a=>a.hash))) {
          assert.ok(spec.includes('id="'+href.slice(1)+'"'),"Missing section "+href)
        }
        await assertFits()
        await trigger.click()
        await answer.waitFor({state:"hidden"})
      }
    }
    await openGuide("#benchmarks")
    const costs = page.locator("#decoy-costs")
    assert.ok(spec.includes('id="107-measured-costs"'))
    assert.equal(await costs.locator("input:checked").inputValue(), "7")
    const counts = [1,3,7,15,31,63,127,255]
    assert.equal(await costs.getByRole("radio").count(), counts.length)
    for (const count of counts) {
      await costs.getByRole("radio", {name:String(count),exact:true}).check()
      assert.equal(await costs.locator("thead th:last-child").textContent(), count+(count===1?" decoy":" decoys"))
      const cells = costs.locator("tbody td:last-child")
      const size = 5+296*(count+1)
      assert.equal(await cells.nth(0).textContent(), size.toLocaleString("en-US")+" B")
      assert.equal(await cells.nth(1).textContent(), (size+64).toLocaleString("en-US")+" B")
      for (const cell of [cells.nth(2),cells.nth(3)]) {
        const [median,range] = (await cell.textContent()).split(" µs")
        assert.ok(spec.includes(median+" ("+range+")"))
      }
      await assertFits()
    }
    await costs.locator("input:checked").press("ArrowLeft")
    assert.equal(await costs.locator("input:checked").inputValue(), "127")
    for (const name of ["Open", "Seal"]) {
      const panel = await select(name)
      const workloads = panel.locator("button[data-workload]")
      assert.equal(await workloads.count(), 4)
      for (const workload of await workloads.all()) {
        await workload.click()
        assert.equal(await workload.getAttribute("aria-pressed"), "true")
        const cost = await workload.locator("output").textContent()
        assert.ok((await panel.locator("figcaption").textContent()).includes(cost))
        await assertFits()
      }
    }

    await openGuide("#javascript")
    await page.locator('#javascript a[download$="_lookup.mjs"]').waitFor()
    for (const hash of ["#storage","#permissions","#configurable","#separate-rows","#alternatives",
                        "#when","#store-keys","#independent-stores","#recovery","#uses"]) {
      await openGuide(hash)
    }
    const scenarios = page.locator("#uses .scenarios")
    for (const name of ["Billing email", "Pickup phone", "Seat draw"]) {
      const example = await select(name,scenarios)
      for (const mode of ["Write", "Read"]) {
        const diagram = await select(mode,example)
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

    await openGuide("#start")
    const integrations = page.locator("#examples")
    await reveal(page,'#examples [role="tablist"]')
    for (const name of ["CLI", "Rust", "C", "SQLite", "PostgreSQL", "In place", "Python"]) {
      const panel = await select(name,integrations)
      await panel.locator("pre").first().waitFor()
      for (const detail of await panel.locator("details").all()) {
        if (await detail.getAttribute("open")===null) await detail.locator(":scope > summary").click()
        const snippets = await detail.locator("pre").all()
        assert.ok(snippets.length, name + " has no example")
        for (const snippet of snippets) await snippet.waitFor()
        await assertFits()
      }
      for (const copy of await panel.locator(".snippet button").all()) {
        await copy.click()
        await copy.getByText(/^(Copied|Use the copy shortcut)$/).waitFor()
        await assertFits()
      }
    }

    await page.locator('footer a[href="./licenses.txt"]').click()
    await page.waitForURL("**/licenses.txt")
    assert.match(await page.locator("body").innerText(), /MIT License/)
    // A fresh visit to a saved view starts with an encrypted sample.
    if (width < 768) {
      await exercise("#bytes","#storage")
      await flow.locator(".hex-map").waitFor()
    } else if (width === 768) {
      await exercise("#row-costs","#separate-rows")
      await rowCosts.locator("table").waitFor()
    } else {
      await exercise("#value-rows","#separate-rows")
      await page.locator("#value-rows .rows-reference").waitFor()
    }
    await sample()
    await trace.getByRole("button",{name:"Recover"}).waitFor()
    await resetSample.click()
    await trace.locator("#secret").waitFor()
    assert.equal(await trace.locator("#result").count(),0)
    for (const [fragment,guide] of [["#cost","#configurable"],["#security","#storage"],
      ["#examples","#start"],["#decoy-costs","#benchmarks"],["#workloads","#benchmarks"]]) {
      await page.goto(guidesURL+fragment)
      await checkGuide(guide)
      await page.locator(fragment+":focus").waitFor()
    }
    // Follow the in-page route, including exercises inside closed disclosures.
    await page.goto(guidesURL+"#storage")
    await follow("#sample",".begin-lesson a")
    if (await trace.locator("#secret").isVisible()) await trace.getByRole("button",{name:"Encrypt",exact:true}).click()
    const sharedReference = page.locator(".sample-controls:visible code")
    const expectedReference = await sharedReference.innerText()
    const path = ["sample","flow","value-rows","use-cases","packed-examples"]
    for (const [i,id] of path.entries()) {
      const step = page.locator("#"+id+" .lesson-path")
      const current = page.locator("#"+id+' .lesson-index [aria-current=step]')
      assert.equal(await current.getAttribute("href"),"#"+id)
      assert.equal(await page.locator("#"+id+' use[href="#duck"]').count(),4)
      assert.equal(await step.locator("span").innerText(),"Step "+(i+1)+" of 5")
      assert.equal(await sharedReference.innerText(),expectedReference)
      if (i+1<path.length) await follow("#"+path[i+1],"#"+id+" .lesson-path a")
    }
    await page.locator("#packed-examples .lesson-path a").click()
    await page.waitForURL("**/spec/#10-configurable-records")
    await page.locator('.index a[href="#10-configurable-records"][aria-current]').waitFor({state:"attached"})
    await page.locator('.reading-path a[href="../guides.html#sample"]').click()
    await checkGuide("#configurable")
    assert.equal(await sharedReference.innerText(),expectedReference)
    await page.goto(guidesURL+"#unknown-guide")
    await checkGuide("#storage")
    await page.locator('header a[href="./spec/"]').click()
    await page.waitForURL("**/spec/")
    await page.evaluate(() => document.fonts.ready)
    await assertFits()
    await page.screenshot({path: join(shots, `reference-${width}.png`)})
    await page.keyboard.press("/")
    const search = page.getByRole("searchbox")
    await page.locator("input:focus").waitFor()
    assert.ok((await search.boundingBox()).height>=44,"Reference search needs a full touch target")
    const outline = page.locator(".index .scope")
    const subsections = page.locator(".index nav .level-3:visible")
    assert.equal(await subsections.count(),0)
    await outline.click()
    assert.ok(await subsections.count()>10)
    await outline.click()
    assert.equal(await subsections.count(),0)
    await search.fill("no matching section")
    await page.getByText("0 matching sections").waitFor()
    await page.locator(".search-empty").waitFor()
    await page.getByRole("button",{name:"Clear search"}).click()
    assert.equal(await search.inputValue(),"")
    assert.ok(await search.evaluate(input => input === document.activeElement))
    await search.fill("  Value   rows  ")
    const results = page.locator(".index nav a:not([hidden])")
    assert.ok(await results.count() > 1)
    await search.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    assert.ok(await results.nth(1).evaluate(link => link === document.activeElement))
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("ArrowUp")
    assert.ok(await search.evaluate(input => input === document.activeElement))
    await search.fill("Threat model")
    assert.equal(await results.first().getAttribute("href"),"#threat-model")
    await search.press("ArrowDown")
    assert.ok(await results.first().evaluate(link=>link===document.activeElement))
    await page.keyboard.press("ArrowUp")
    await search.press("Enter")
    await page.waitForURL("**/spec/#threat-model")
    await page.keyboard.press("/")
    await search.fill("")
    assert.equal(await page.locator(".index nav .nav-group").count(),3)
    assert.equal(await results.first().getAttribute("href"),"#introduction")
    await search.fill("senuelo/v1/slots")
    await page.getByText("1 matching section", {exact:true}).waitFor()
    assert.equal(await results.locator("mark").innerText(),"senuelo/v1/slots")
    await assertFits()
    await search.press("Enter")
    await page.waitForURL("**/spec/#42-derive")
    await page.waitForFunction(() =>
      document.querySelector(".index a[aria-current]")?.hash === "#42-derive")
    if (width <= 896) assert.equal(await page.locator(".current-section").innerText(),"4.2 Derive")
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
    console.log(`Verified secret round trip, six workflows, stack, costs, guides, reference search, vectors and print layout at ${width}px`)
  }
  const reader = await browser.newPage({offline:true,javaScriptEnabled:false,viewport:{width:320,height:640}})
  await reader.route("**/*",serve)
  await reader.goto(guidesURL+"#why-decoys")
  await assertOnlyGuide(reader,"#storage")
  await reader.locator('.guide-topics a[href="#separate-rows"]').click()
  await assertOnlyGuide(reader,"#separate-rows")
  await reveal(reader.locator("#separate-rows"),'pre code.language-javascript')
  await reader.close()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
