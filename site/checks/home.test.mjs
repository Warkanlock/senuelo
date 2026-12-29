import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {readFileSync, mkdirSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = process.env.SCREENSHOT_PATH
const origin = "https://example.invalid"
const base = origin + "/senuelo/"
const read = name => readFileSync(join(root,name), "utf8")

test("The public page links to the project, shares its own card and omits sample keys", () => {
  const page = read("index.html")
  assert.match(page, /independent review/i)
  for (const path of ["./guides.html","./spec/","https://github.com/Warkanlock","https://github.com/Warkanlock/senuelo"]) {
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

test("Visitors can try a value locally, compare the database copy and run the install example", async t=>{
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
  const demo = page.locator("#demo")
  const input = demo.getByRole("textbox",{name:"Try a value"})
  const app = demo.getByRole("region",{name:"Your app"})
  const copy = demo.getByRole("region",{name:"A copied database"})
  const how = page.locator("#how")
  const graph = how.locator(".storage-graph")
  const canvas = graph.locator(".react-flow")
  const control = name => how.getByRole("button",{name,exact:true})
  const node = id => canvas.locator('.react-flow__node[data-id="'+id+'"]')
  const ids = ["input","decoys","seal","reference","record","open"]
  const preview = /^[0-9a-f]{8}…[0-9a-f]{8}$/
  const phone = "+12025550142"

  async function compare(value) {
    await app.getByText(value,{exact:true}).waitFor()
    const text = await copy.innerText()
    assert.ok(!text.includes(value))
    assert.doesNotMatch(text,/\breal\b/i)
    const reference = text.match(/Reference\s+([0-9a-f…]+)/i)?.[1]
    assert.match(reference, preview)
    const entries = await copy.getByRole("listitem").allInnerTexts()
    assert.equal(entries.length,4)
    assert.equal(new Set(entries).size,4)
    for (const entry of entries) assert.match(entry,preview)
    return reference
  }

  await t.test("One duck quacks and the saved reference stays unchanged", async ()=>{
    await page.goto(base)
    const reference = await compare(phone)
    const pond = page.getByRole("group",{name:"Find the real duck"})
    const ducks = pond.getByRole("button",{name:/^Duck [1-4]$/})
    const status = pond.getByRole("status",{includeHidden:true})
    assert.equal(await ducks.count(),4)
    assert.equal(await status.textContent(),"")
    const replies = []
    for (const duck of await ducks.all()) {
      await duck.hover()
      replies.push(await status.innerText())
    }
    assert.deepEqual([...replies].sort(),["Decoy","Decoy","Decoy","Quack!"])
    await page.locator("#storage").getByRole("link",{name:"Try it in your browser"}).hover()
    await ducks.nth(replies.indexOf("Quack!")).press("Enter")
    assert.equal(await status.innerText(),"Quack!")
    assert.equal(await compare(phone),reference)
  })

  await t.test("The section index follows navigation and footer links lead back into the page", async ()=>{
    await page.setViewportSize({width:1440,height:900})
    const index = page.getByRole("navigation",{name:"On this page"})
    for (const section of ["how","demo","when","limits","start"]) {
      await index.locator('a[href="#'+section+'"]').click()
      await page.waitForURL(base+"#"+section)
      await index.locator('a[aria-current="location"][href="#'+section+'"]').waitFor()
      const header = await page.getByRole("banner").boundingBox()
      const target = await page.locator("#"+section+" h2").boundingBox()
      assert.ok(target.y>=header.y+header.height && target.y<900,section+" heading is out of view")
    }
    assert.equal(await page.locator(".benefit span").first().evaluate(el=>getComputedStyle(el).opacity),"1")
    const footer = page.getByRole("contentinfo")
    await footer.getByRole("link",{name:"Try it in your browser"}).click()
    await page.waitForURL(base+"#demo")
    await footer.getByRole("link",{name:"Back to top"}).click()
    await page.waitForURL(base+"#top")
    assert.equal(await page.evaluate(()=>scrollY),0)
  })

  await t.test("The mobile menu contains focus, closes on Escape and releases scrolling on navigation", async ()=>{
    await page.setViewportSize({width:320,height:640})
    const toggle = page.getByRole("button",{name:"Open menu"})
    const dialog = page.getByRole("dialog",{name:"Navigation"})
    await toggle.click()
    const brand = dialog.getByRole("link",{name:"Señuelo"})
    const install = dialog.getByRole("link",{name:"Install"})
    await brand.press("Shift+Tab")
    assert.ok(await install.evaluate(link=>link===document.activeElement))
    await page.keyboard.press("Tab")
    assert.ok(await brand.evaluate(link=>link===document.activeElement))
    await page.keyboard.press("Escape")
    assert.ok(await toggle.evaluate(button=>button===document.activeElement))
    await toggle.click()
    await dialog.getByRole("link",{name:"Limits and FAQ"}).click()
    await page.waitForURL(base+"#limits")
    await dialog.waitFor({state:"hidden"})
    assert.ok(await page.evaluate(()=>getComputedStyle(document.documentElement).overflow!=="hidden"))
    await toggle.click()
    await page.setViewportSize({width:1280,height:800})
    await dialog.waitFor({state:"hidden"})
    assert.ok(await page.getByRole("banner").getByRole("link",{name:"Install"}).isVisible())
  })

  async function checkLayout(expected) {
    await canvas.waitFor()
    // React Flow measures the nodes before fitting them to the canvas.
    await page.waitForFunction(ids=>{
      const frame = document.querySelector("#how .react-flow").getBoundingClientRect()
      const nodes = [...document.querySelectorAll("#how .react-flow__node")].filter(el=>el.checkVisibility({visibilityProperty:true}))
      return nodes.length===ids.length && nodes.every(el=>{
        const box = el.getBoundingClientRect()
        return ids.includes(el.dataset.id) && box.width>0 && box.height>0 &&
          box.left>=frame.left-1 && box.top>=frame.top-1 &&
          box.right<=frame.right+1 && box.bottom<=frame.bottom+1
      })
    },expected)
  }

  await t.test("The app and database views describe the same encrypted field", async ()=>{
    await page.goto(base+"#how")
    await checkLayout(ids)
    const inspector = graph.locator('.flow-inspector[role="status"]')
    const labels = ["Input value","Decoys","Señuelo","Customer table","Separate table","Service"]
    for (const [i,id] of ids.entries()) {
      await node(id).getByRole("button",{name:labels[i],exact:true}).waitFor()
    }
    await node("input").locator("button").press("Enter")
    const before = await inspector.innerText()
    const editor = graph.getByRole("textbox",{name:"Change input value"})
    await editor.fill("Fictional 508")
    assert.equal(await input.inputValue(),"Fictional 508")
    await compare("Fictional 508")
    assert.ok((await node("open").innerText()).includes("Fictional 508"))
    await editor.fill("")
    assert.equal(await editor.getAttribute("aria-invalid"),"true")
    assert.ok(await control("Encrypt again").isDisabled())
    assert.ok(!(await graph.innerText()).includes("Fictional 508"))
    await node("record").locator("button").press("Space")
    assert.notEqual(await inspector.innerText(),before)

    const value = "Private delivery note"
    await input.fill(value)
    const reference = await compare(value)
    await control("Database copy").click()
    assert.equal(await control("Database copy").getAttribute("aria-pressed"),"true")
    await checkLayout(["reference","record"])
    assert.equal(await canvas.locator(".react-flow__edge").count(),0)
    const visible = await graph.innerText()
    for (const secret of [value,phone]) assert.ok(!visible.includes(secret))
    const entries = await copy.getByRole("listitem").allInnerTexts()
    const hex = visible.match(/[0-9a-f]{8}…[0-9a-f]{8}/g)
    assert.deepEqual(new Set(hex),new Set([reference,...entries]))
    assert.doesNotMatch(visible,/\b[a-f0-9]{64}\b/i)

    await control("App flow").click()
    await checkLayout(ids)
    assert.equal(await control("Database copy").getAttribute("aria-pressed"),"false")
    assert.equal(await compare(value),reference)
    await control("Encrypt again").click()
    assert.notEqual(await compare(value),reference)
  })

  await t.test("Visitors can drag a node, zoom and restore the overview without changing the record", async ()=>{
    await page.goto(base)
    await checkLayout(ids)
    const reference = await compare(phone)
    const original = await node("input").boundingBox()
    await control("Zoom in").click()
    const zoomed = await node("input").boundingBox()
    assert.ok(zoomed.width>original.width)
    await control("Zoom out").click()
    assert.ok((await node("input").boundingBox()).width<zoomed.width)
    await control("Zoom in").click()
    await control("Reset view").click()
    await checkLayout(ids)
    assert.ok(Math.abs((await node("input").boundingBox()).width-original.width)<1)

    await canvas.evaluate(el=>el.scrollIntoView({block:"center"}))
    const start = await node("input").boundingBox()
    const neighbor = await node("decoys").boundingBox()
    const x = start.x+start.width/2
    const y = start.y+start.height/2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+32,y+20,{steps:8})
    await page.mouse.up()
    // Panning moves both nodes, dragging changes their distance.
    const gap = (await node("decoys").boundingBox()).x-(await node("input").boundingBox()).x
    assert.ok(gap<neighbor.x-start.x-5,"Dragging should move only the selected node")

    assert.equal(await compare(phone),reference)
  })

  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:width>800 ? 950 : 844})
    await page.goto(base)
    await page.evaluate(()=>document.fonts.ready)
    await checkLayout(ids)
    await page.waitForFunction(()=>document.querySelectorAll("#how .react-flow__edge-path").length===6)
    const clipped = await canvas.locator(".flow-step code,.flow-step strong").evaluateAll(nodes=>
      nodes.filter(el=>el.clientHeight<el.scrollHeight || el.clientWidth<el.scrollWidth).map(el=>el.textContent))
    assert.deepEqual(clipped,[],"Clipped graph text at "+width+"px")
    const headline = await page.getByRole("heading",{level:1}).innerText()
    assert.equal(headline.replace(/\s+/g," "), "Give attackers decoys, not data.")
    const start = page.locator("#storage").getByRole("link",{name:"Try it in your browser"})
    assert.ok((await start.boundingBox()).y < page.viewportSize().height)
    assert.equal(await page.getByRole("link",{name:"Read the spec",exact:true}).getAttribute("href"), "./spec/")
    if (shots) await page.screenshot({path:join(shots,"home-"+width+".png"), fullPage:true})
    await start.click()
    await page.waitForURL(base+"#demo")
    assert.equal(await input.inputValue(),phone)
    const first = await compare(phone)
    if (shots) await demo.screenshot({path:join(shots,"demo-"+width+".png")})
    const unexpected = request => {
      if (request.resourceType()==="other" && request.method()==="GET" && request.url()===base+"senuelo.svg") return
      errors.push("Request during local demo: "+request.url())
    }
    page.on("request",unexpected)
    const custom = "Núñez · 東京"
    await input.fill(custom)
    assert.notEqual(await compare(custom),first)
    for (const invalid of ["","猫".repeat(85)]) {
      await input.fill(invalid)
      assert.equal(await input.getAttribute("aria-invalid"),"true")
      assert.ok(!(await app.innerText()).includes(custom))
      assert.doesNotMatch(await copy.innerText(),/[0-9a-f]{8}…/)
    }
    await input.fill(phone)
    assert.notEqual(await compare(phone),first)
    assert.ok(await page.evaluate(()=>!localStorage.length && !sessionStorage.length && !document.cookie))
    page.off("request",unexpected)
    await demo.getByRole("link",{name:/install/i}).click()
    await page.waitForURL(base+"#start")
    const questions = page.locator("#limits details")
    assert.equal(await questions.count(),5)
    for (const question of await questions.all()) {
      if (await question.getAttribute("open")===null) await question.locator("summary").click()
    }
    assert.doesNotMatch(await page.locator("main").innerText(),/\b(slots?|lookup tokens?|field context|AEAD|nonce|epoch|padding|snapshot)\b/i)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overflow at "+width+"px")
  }
  const install = await page.locator("#start code.language-bash").textContent()
  assert.equal(install.trim(),"curl -fsSLO https://blog.ignaciobrasca.com/senuelo/senuelo.mjs")
  const sample = await page.locator("#start code.language-javascript").textContent()
  assert.equal(sample, read("phone.mjs").trim())
  assert.equal(execFileSync(process.execPath,["--input-type=module"],{cwd:root,input:sample,encoding:"utf8"}).trim(),phone)
  for (const fragment of ["use-cases","flow","slots","bytes","benchmarks","workloads","decoy-costs"]) {
    await page.goto(base+"#"+fragment)
    await page.waitForURL(base+"explorer.html#"+fragment)
    await page.locator("#"+fragment).waitFor()
  }
  assert.deepEqual(errors,[])
})
