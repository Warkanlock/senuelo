import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {readFileSync, mkdirSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = process.env.SCREENSHOT_PATH
const origin = "https://example.invalid"
const base = origin + "/senuelo/"
const read = name => readFileSync(join(root,name), "utf8")

test("The public page links to the project and omits sample keys", () => {
  const page = read("index.html")
  assert.match(page, /independent review/i)
  assert.ok(!page.includes('href="https://github.com/Warkanlock"'))
  assert.doesNotMatch(page, /href="[^"]*(?:explorer|storage)\.html/)
  for (const path of ["./guides.html","./spec/","./licenses.txt","https://github.com/Warkanlock/senuelo"]) {
    assert.ok(page.includes('href="'+path+'"'),"Missing link to "+path)
  }
  for (const sample of [...JSON.parse(readFileSync("samples.json")), JSON.parse(readFileSync("verify-email/src/email.json"))]) {
    assert.ok(!page.includes(sample.key) && !read("home.js").includes(sample.key))
  }
})

test("Every page requests its current styles and scripts", () => {
  for (const [page,...assets] of [
    ["index.html","./style.css","./home.css","./home.js"],
    ["guides.html","./style.css","./guides.css","./guides.js"],
    ["spec/index.html","../style.css","./reader.css","./reader.js"]
  ]) {
    for (const asset of assets) {
      const file = join(page,"..",asset)
      const digest = createHash("sha256").update(read(file)).digest("hex").slice(0,16)
      assert.ok(read(page).includes('"'+asset+'?v='+digest+'"'),page+" should version "+asset)
    }
  }
})

test("Open Graph and Twitter use the current image digest and keep the original download", () => {
  const page = read("index.html")
  const image = readFileSync("share.png")
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[1200,630])
  const digest = createHash("sha256").update(image).digest("hex").slice(0,16)
  const card = "share-"+digest+".png"
  const expected = ["https://blog.ignaciobrasca.com/senuelo/"+card]
  assert.deepEqual([...page.matchAll(/<meta property="og:image" content="([^"]+)"/g)].map(m=>m[1]),expected)
  assert.deepEqual([...page.matchAll(/<meta name="twitter:image" content="([^"]+)"/g)].map(m=>m[1]),expected)
  for (const name of [card,"share.png"]) {
    assert.ok(image.equals(readFileSync(join(root,name))),name)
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
  const serve = route=>{
    const url = new URL(route.request().url())
    if (url.origin!==origin || !url.pathname.startsWith("/senuelo/")) {
      errors.push(url.href)
      return route.abort()
    }
    return route.fulfill({path:join(root,url.pathname.slice(9)||"index.html")})
  }
  await page.route("**/*",serve)
  if (shots) mkdirSync(shots,{recursive:true})
  const demo = page.locator("#demo")
  const input = demo.getByRole("textbox",{name:"Member number"})
  const memberExport = demo.getByRole("region",{name:"Member export"})
  const service = demo.getByRole("region",{name:"Eligibility service"})
  const copy = demo.locator(".copy-view")
  const trigger = demo.locator("#use-key")
  const graph = page.locator(".storage-graph")
  const trace = demo.locator(".graph-detail summary")
  const canvas = graph.locator(".dag")
  const control = name => graph.getByRole("button",{name,exact:true})
  const node = id => canvas.locator('.dag-node[data-id="'+id+'"]')
  const paths = () => canvas.locator("path.dag-edge").evaluateAll(edges=>edges.map(e=>e.getAttribute("d")))
  const ids = ["input","decoys","seal","reference","record","open"]
  const lookupIds = ["reference","key","record","open"]
  const rows = node("record").locator(".trace-row")
  const results = node("open").locator(".trace-result")
  const preview = /^[0-9a-f]{8}…[0-9a-f]{8}$/
  const phone = "+12025550142"
  const memberNumber = "MBR-2784"
  const promise = "Use sensitive data without passing it around."

  async function compare(value) {
    await memberExport.locator("dd code").first().waitFor()
    assert.equal(await input.inputValue(),value)
    const exported = await memberExport.innerText()
    assert.match(exported,/Internal ID\s+28/)
    assert.ok(!exported.includes(value))
    const text = await copy.innerText()
    assert.match(text,/Member 28/)
    assert.ok(!text.includes(value))
    assert.doesNotMatch(text,/\breal\b/i)
    const reference = await copy.locator("dd code").first().innerText()
    assert.match(reference, preview)
    assert.equal(await page.locator("#how .field-reference").textContent(),reference)
    assert.equal(exported.match(/Reference\s+([0-9a-f…]+)/i)?.[1],reference)
    const entries = await copy.locator("li code").allInnerTexts()
    assert.equal(entries.length,8)
    assert.equal(new Set(entries).size,8)
    for (const entry of entries) {
      assert.match(entry,preview)
      assert.ok(!exported.includes(entry))
    }
    return reference
  }

  await t.test("The promise stays legible with motion enabled and reduced", async ()=>{
    for (const [width, reducedMotion] of [[390,"no-preference"],[1440,"reduce"]]) {
      await page.setViewportSize({width,height:844})
      await page.emulateMedia({reducedMotion})
      await page.goto(base)
      const heading = page.getByRole("heading",{level:1})
      assert.equal((await heading.innerText()).replace(/\s+/g," "),promise)
      assert.equal(await heading.evaluate(el=>el.getAnimations({subtree:true}).length),0)
      assert.equal(await page.locator("#storage > div button").count(),0)
      assert.match(await page.locator(".purpose").innerText(),/Alpha/)
      const metadata = await page.locator(".repository").innerText()
      assert.match(metadata,/MIT/)
      assert.match(metadata,/Latest v[0-9]/)
      if (process.env.SENUELO_STARS) assert.ok(metadata.includes(process.env.SENUELO_STARS+" star"))
      assert.equal(await page.locator("#how + #demo").count(),1)
      assert.ok(!await graph.isVisible())
      await trace.click()
      assert.ok(await graph.isVisible())
      assert.ok(await control("App flow").isVisible())
    }
  })

  await t.test("Technical help works with a pointer and touch before recovery", async t=>{
    const tab = await browser.newPage({offline:true,hasTouch:true,reducedMotion:"reduce"})
    t.after(()=>tab.close())
    await tab.route("**/*",serve)
    await tab.goto(base+"#demo")
    await tab.locator(".demo-decoys").waitFor()
    const info = tab.locator(".lookup-info button")
    await info.first().hover()
    await tab.locator("#tip-reference").waitFor()
    await tab.keyboard.press("Escape")
    await tab.locator("#tip-reference").waitFor({state:"hidden"})
    for (const width of [960,390,320]) {
      await tab.setViewportSize({width,height:844})
      for (const button of await info.all()) {
        await button.tap()
        const tip = tab.locator('[role="tooltip"]:visible')
        await tip.waitFor()
        assert.ok(await tip.evaluate(el=>{
          const box=el.getBoundingClientRect(), wrap=el.closest(".demo-panels").getBoundingClientRect()
          return box.left>=wrap.left && box.right<=wrap.right && box.top>=wrap.top && box.bottom<=wrap.bottom
        }),"Clipped lookup help at "+width)
        await button.tap()
        await tip.waitFor({state:"hidden"})
      }
      assert.equal(await tab.locator(".recovered,[data-role],[data-match]").count(),0)
    }
  })

  await t.test("Every duck gives the same answer until the key reveals one", async ()=>{
    const reference = await compare(memberNumber)
    const pond = page.getByRole("group",{name:"Find the real duck"})
    const ducks = pond.getByRole("button",{name:/^Duck [1-4]$/})
    const status = pond.getByRole("status")
    assert.equal(await ducks.count(),4)
    assert.equal(await status.innerText(),"Can you spot the real duck?")
    for (const duck of await ducks.all()) {
      await duck.hover()
      await duck.click()
      assert.equal(await status.innerText(),"You can’t tell without the key.")
      assert.equal(await pond.locator(".alive").count(),0)
    }
    await ducks.first().press("Enter")
    assert.equal(await status.innerText(),"You can’t tell without the key.")
    await pond.getByRole("button",{name:"Use the key"}).press("Enter")
    const lookup = demo.locator("#key-playback")
    assert.equal(await lookup.locator(".recovered").innerText(),memberNumber)
    assert.equal(await lookup.locator(".film-source code").first().innerText(),reference)
    assert.equal(await lookup.evaluate(el=>el.getAnimations({subtree:true}).length),0)
    assert.ok(await trigger.evaluate(el=>el===document.activeElement))
    assert.equal(await page.getByRole("dialog").count(),0)
    const revealed = await pond.locator(".alive").getAttribute("aria-label")
    assert.equal(await status.innerText(),revealed+" is the real one.")
    assert.equal(await pond.locator(".pond button:disabled").count(),4)
    await pond.getByRole("button",{name:"Reset"}).click()
    await pond.locator(".pond button:focus").waitFor()
    assert.equal(await pond.locator(".alive").count(),0)
    assert.equal(await compare(memberNumber),reference)
  })

  await t.test("Section links keep headings below the sticky header", async ()=>{
    const nav = page.locator("#mast-links")
    const footer = page.getByRole("contentinfo")
    assert.deepEqual(await nav.getByRole("link").allInnerTexts(),["How it works","Demo","Limits and FAQ","Guides","Install"])
    assert.equal(await page.getByRole("navigation",{name:"On this page"}).count(),0)
    for (const width of [1440,850,390,320]) {
      await page.setViewportSize({width,height:900})
      for (const section of ["how","demo","when","limits","start"]) {
        if (width<800 && section!=="when") await page.getByRole("button",{name:"Open menu"}).click()
        await (section==="when" ? footer : nav).locator('a[href="#'+section+'"]').click()
        await page.waitForURL(base+"#"+section)
        const header = await page.getByRole("banner").boundingBox()
        const target = await page.locator("#"+section+" h2").boundingBox()
        assert.ok(target.y>=header.y+header.height && target.y<900,section+" heading is out of view at "+width)
      }
    }
    await page.setViewportSize({width:1440,height:900})
    await footer.getByRole("link",{name:"Try it in your browser"}).click()
    await page.waitForURL(base+"#demo")
    await footer.getByRole("link",{name:"Back to top"}).click()
    await page.waitForURL(base+"#top")
    assert.equal(await page.evaluate(()=>scrollY),0)
  })

  await t.test("The explanation, static diagram and installation work without client scripts", async t=>{
    const text = await browser.newPage({offline:true,javaScriptEnabled:false,viewport:{width:320,height:640}})
    t.after(()=>text.close())
    await text.route("**/*",serve)
    await text.goto(base)
    assert.equal(await text.locator("h1").innerText(),promise)
    const steps = text.locator("#how ol")
    assert.equal(await steps.getByRole("listitem").count(),3)
    assert.match(await steps.innerText(),/reference/i)
    assert.match(await steps.innerText(),/decoys/i)
    assert.match(await steps.innerText(),/key/i)
    assert.equal(await text.getByRole("link",{name:/separate permissions in PostgreSQL/}).getAttribute("href"),"./guides.html#permissions")
    await text.locator(".graph-detail summary").click()
    await text.getByRole("img",{name:/member table holds a reference/i}).waitFor()
    await text.getByRole("link",{name:"Read the walkthrough"}).waitFor()
    assert.equal(await text.locator("#key-lookup button:visible,#demo input:visible").count(),0)
    assert.equal(await text.locator("#when input:visible,#when button:visible").count(),0)
    assert.equal(await text.locator("#when li").count(),3)
    assert.deepEqual(await text.locator("#when li strong").allTextContents(),Array(3).fill(["Without the key","With the key"]).flat())
    assert.equal(await text.locator('#when a[href="./guides.html#store-keys"]').count(),0)
    assert.equal(await text.locator("#start [role=tab]:visible").count(),0)
    await text.getByRole("link",{name:/View all seven examples/}).waitFor()
    assert.equal(await text.locator("#start code.language-javascript").textContent(),read("phone.mjs").trim())
    await text.getByRole("link",{name:"Browse all 21 use cases"}).click()
    await text.waitForURL(base+"guides.html#when")
    assert.equal(await text.locator("#case-results summary:visible").count(),21)
    await text.locator("#case-results summary").last().click()
    await text.locator("#case-results details[open] a").waitFor()
    assert.equal(await text.locator('#store-keys a[download][href="./branches.mjs"]').count(),1)
  })

  await t.test("Install tabs pair each command with the right example and output", async t=>{
    const reader = await browser.newPage({offline:true,reducedMotion:"reduce",hasTouch:true})
    t.after(()=>reader.close())
    await reader.route("**/*",serve)
    await reader.addInitScript(()=>{
      Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}})
    })
    await reader.goto(base+"#start")
    const install = reader.getByRole("region",{name:"Install Señuelo"})
    const tab = name=>install.getByRole("tab",{name,exact:true})
    const panel = name=>install.getByRole("tabpanel",{name,exact:true})
    await tab("JavaScript").press("ArrowRight")
    await panel("Python").waitFor()
    await tab("Python").press("Home")
    await panel("JavaScript").waitFor()
    const cases = [
      ["JavaScript","javascript","curl -fsSLO","encryptAuto(",phone],
      ["Python","python","python3 -B bindings/python/pickup.py","from senuelo import Senuelo",phone],
      ["Rust","rust","cargo add --git","MasterKey::generate",phone],
      ["CLI","bash","cargo install --locked --path cmd/senuelo","senuelo open",phone],
      ["C","c","cc -std=c11","senuelo.h",phone],
      ["SQLite","rust","senuelo-sqlite --example quickstart","db.transaction","Input  billing@example.org\nRead   billing@example.org"],
      ["PostgreSQL","rust","senuelo-postgres --example billing","build_transaction()","Verified the billing email after commit."]
    ]
    for (const width of [1440,390,320]) {
      await reader.setViewportSize({width,height:850})
      for (const [name,language,command,source,output] of cases) {
        await tab(name).tap()
        const active = panel(name)
        await active.waitFor()
        assert.equal(await install.getByRole("tabpanel").count(),1)
        const commands = await active.locator(".run-example code.language-bash").allTextContents()
        assert.ok(commands.some(text=>text.includes(command)),name)
        if (name==="Rust" || name==="SQLite" || name==="PostgreSQL") {
          const adapter = name==="Rust" ? "" : name==="SQLite" ? " senuelo-sqlite" : " senuelo-postgres"
          assert.equal(commands[0],"cargo add --git https://github.com/Warkanlock/senuelo.git --branch main senuelo"+adapter)
        }
        if (name==="SQLite" || name==="PostgreSQL") {
          await active.getByRole("link",{name:"full example"}).waitFor()
        }
        const code = active.locator(".sample-source code.language-"+language)
        assert.ok((await code.textContent()).includes(source),name)
        assert.ok(await code.locator("span").count()>0,name)
        assert.equal(await active.locator("samp b").textContent(),output)
        assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" at "+width)
        if (width===1440) {
          for (const snippet of await active.locator(".snippet").all()) {
            await snippet.getByRole("button",{name:/Copy code/}).click()
            assert.equal(await reader.evaluate(()=>window.copied),await snippet.locator("code").textContent())
          }
        }
      }
    }
  })

  await t.test("Search public use cases, compare the two keys and open the selected workflow", async t=>{
    const finder = await browser.newPage({offline:true,reducedMotion:"reduce"})
    t.after(()=>finder.close())
    finder.setDefaultTimeout(5000)
    finder.on("pageerror",error=>errors.push(error.message))
    await finder.route("**/*",serve)
    const search = finder.getByRole("searchbox",{name:"Search use cases"})
    const filter = finder.getByRole("combobox",{name:"Filter by task"})
    const results = finder.locator("#case-results summary:visible")
    const stores = finder.locator("#store-keys")
    const reads = stores.locator(".store-result code")
    for (const width of [1440,390,320]) {
      await finder.setViewportSize({width,height:800})
      await finder.goto(base)
      await finder.getByRole("link",{name:"Browse all 21 use cases"}).click()
      await finder.waitForURL(base+"guides.html#when")
      await finder.locator('.guide-topics a[href="#when"][aria-current="page"]').waitFor({state:"attached"})
      await search.waitFor()
      assert.equal(await stores.isVisible(),false)
      assert.equal(await results.count(),21)
      await filter.selectOption("Messages")
      assert.equal(await results.count(),4)
      await search.fill("E-mail")
      assert.equal(await results.count(),1)
      await finder.getByRole("button",{name:"Clear search"}).click()
      assert.equal(await results.count(),4)
      await search.fill("東京")
      assert.equal(await results.count(),0)
      await search.press("Escape")
      assert.equal(await filter.inputValue(),"")
      for (const query of ["SMS","phone numbers","SQLite","distributed databases","multiple data sources"]) {
        await search.fill(query)
        assert.ok(await results.count()>0,query)
      }
      await results.first().press("Enter")
      await finder.getByRole("link",{name:"Try separate keys"}).press("Enter")
      await finder.waitForURL(base+"guides.html#store-keys")
      await reads.first().waitFor()
      assert.equal(await search.isVisible(),false)
      assert.deepEqual(await reads.allTextContents(),["Locked","Locked"])
      await stores.getByText("$200",{exact:true}).waitFor()
      await stores.getByRole("button",{name:"North key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["billing@example.org","Locked"])
      await finder.getByRole("button",{name:"South key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["Locked","accounts@example.org"])
      await stores.getByRole("button",{name:"No key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["Locked","Locked"])
      await stores.getByText("$200",{exact:true}).waitFor()
      assert.equal(await stores.locator("pre").isVisible(),false)
      await stores.locator("summary").press("Enter")
      await stores.locator("pre").waitFor()
      const preview = await stores.locator("pre code").textContent()
      assert.match(preview,/total\(north\) \+ total\(south\)/)
      assert.match(preview,/readEmail\(north, northKey\)/)
      assert.match(preview,/readEmail\(south, southKey\)/)
      await stores.getByRole("button",{name:"Show full program"}).press("Enter")
      await stores.locator("pre:focus").waitFor()
      const source = await stores.locator("pre code").textContent()
      assert.ok(source.includes(preview))
      assert.equal(source,read("branches.mjs").trim())
      if (width===1440) {
        const output = execFileSync(process.execPath,["--input-type=module"],{cwd:root,input:source,encoding:"utf8"})
        assert.equal(output,"Total (USD) 200\nbilling@example.org\naccounts@example.org\n")
      }
      assert.ok(await finder.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await finder.goBack()
      await finder.waitForURL(base+"guides.html#when")
      await search.waitFor()
      assert.equal(await search.inputValue(),"multiple data sources")
      assert.equal(await stores.isVisible(),false)
      await search.fill("polynomial interpolation")
      await results.getByText("Restore a lost branch key").waitFor()
      await search.fill("Shamir recovery")
      await results.getByText("Restore a lost branch key").waitFor()
      await results.first().press("Enter")
      assert.equal(await finder.getByRole("link",{name:"Restore with two custodians"}).getAttribute("href"),"#recovery")
      await search.fill("API tokens")
      await results.filter({hasText:"Retry a deployment"}).press("Enter")
      await finder.getByRole("link",{name:"Try the deployment workflow"}).press("Enter")
      await finder.waitForURL(base+"guides.html#workflow-deploy")
      const workflow = finder.locator("#uses #use-cases")
      await workflow.getByRole("tab",{name:"Deployments",selected:true}).waitFor()
      await workflow.getByRole("button",{name:"Open for deployment 16"}).click()
      await workflow.getByText("deploy_7mQ2kL",{exact:true}).waitFor()
    }
  })

  await t.test("The demo follows the typed value and shows which encrypted rows the service read",async ()=>{
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:900})
      await page.goto(base+"#demo")
      const graph = demo.locator(".graph-detail[open] summary")
      if (await graph.count()) await graph.click()
      await input.fill("Testing")
      const reference = await compare("Testing")
      const fake = demo.locator(".demo-decoys code")
      const values = await fake.allTextContents()
      assert.equal(new Set(values).size,3)
      assert.ok(values.some(v=>v.startsWith("Tes-")))
      assert.ok(values.some(v=>v.endsWith("-ing")))
      const read = demo.locator(".demo-read")
      assert.equal(await read.count(),0)
      await trigger.click()
      await read.locator("summary").click()
      await read.locator("li").first().waitFor()
      assert.ok((await read.innerText()).includes(reference))
      const rows = await read.locator("li").evaluateAll(items=>items.map(item=>[...item.querySelectorAll("code")].map(el=>el.textContent)))
      assert.equal(rows.length,4)
      const encrypted = await copy.locator("li code").allTextContents()
      for (const [entry,text] of rows) {
        assert.ok(encrypted.includes(entry))
        assert.ok(!(await copy.innerText()).includes(text))
      }
      assert.deepEqual(rows.map(row=>row[1]).sort(),[...values,"Testing"].sort())
      assert.equal(await read.locator('[data-returned=true] code:last-of-type').innerText(),"Testing")
      if (shots) await demo.screenshot({path:join(shots,"read-"+width+".png")})
      await input.fill("Temporary")
      assert.equal(await read.count(),0)
      assert.equal(await service.locator(".recovered,[data-role]").count(),0)
      assert.ok((await fake.allTextContents()).every(v=>v.startsWith("Temp-") || v.endsWith("-rary")))
      await input.fill("")
      assert.equal(await fake.count(),0)
      assert.equal(await read.count(),0)
    }
    await page.setViewportSize({width:1440,height:900})
  })

  await t.test("Recover value follows the encrypted rows, opens labels and returns only the original",async ()=>{
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:844})
      await page.emulateMedia({reducedMotion:"no-preference"})
      await page.goto(base+"#demo")
      const value = "Testing"
      await input.fill(value)
      const reference = await compare(value)
      const entries = await copy.locator("li code").allInnerTexts()
      const decoys = await demo.locator(".demo-decoys code").allTextContents()
      const film = demo.locator("#key-playback")
      const action = name=>demo.getByRole("button",{name,exact:true})
      assert.equal(await film.locator(".recovered,[data-role],[data-match]").count(),0)
      assert.ok(!(await film.innerText()).includes(value))
      assert.ok(await action("Return").isDisabled())
      await trigger.press("Enter")
      assert.equal(await page.getByRole("dialog").count(),0)
      assert.ok(await trigger.evaluate(el=>el===document.activeElement))
      assert.ok(await film.evaluate(el=>el.getAnimations({subtree:true}).length>0))
      assert.equal(await film.locator(".film-source code").first().innerText(),reference)
      assert.deepEqual(await film.locator("li code").allInnerTexts(),entries)
      assert.equal(await film.locator("[data-role], [data-match]").count(),0)
      const matches = film.locator('li[data-match="true"] code')
      await matches.first().waitFor()
      const selected = await matches.allInnerTexts()
      assert.equal(selected.length,4)
      assert.ok(selected.every(code=>entries.includes(code)))
      assert.ok(!(await film.innerText()).includes(value))
      const settle = ()=>film.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)))
      await settle()
      if (shots) await film.screenshot({path:join(shots,"match-"+width+".png")})
      const original = film.locator('li[data-role="real"]')
      await original.waitFor()
      assert.deepEqual(await film.locator(".film-open li code:first-child").allInnerTexts(),selected)
      assert.equal(await original.locator("code").last().innerText(),value)
      assert.deepEqual((await film.locator('[data-role="decoy"] code:last-of-type').allInnerTexts()).sort(),decoys.sort())
      assert.equal(await film.locator(".recovered").count(),0)
      await action("Replay").waitFor()
      await settle()
      assert.equal(await film.locator(".recovered").innerText(),value)
      assert.ok(await film.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight))
      if (shots) await film.screenshot({path:join(shots,"key-"+width+".png")})
      await action("Replay").click()
      assert.deepEqual(await film.locator("li code").allInnerTexts(),entries)
      await action("Show result").click()
      await action("Find rows").click()
      assert.deepEqual(await matches.allInnerTexts(),selected)
      assert.equal(await film.locator("[data-role]").count(),0)
      assert.equal(await compare(value),reference)
      await action("Return").click()
      await action("Replay").click()
      await input.fill("Replacement")
      assert.ok(await action("Return").isDisabled())
      assert.equal(await film.locator(".recovered,[data-role],[data-match]").count(),0)
      assert.notEqual(await compare("Replacement"),reference)
      assert.ok(!(await film.innerText()).includes(value))
    }
    await page.emulateMedia({reducedMotion:"reduce"})
    await page.setViewportSize({width:1440,height:900})
  })

  await t.test("Short screens show the result inline without losing the input",async ()=>{
    await page.setViewportSize({width:320,height:660})
    await page.goto(base+"#demo")
    await input.fill("Testing")
    await trigger.click()
    assert.ok(await service.locator(".recovered").evaluate(el=>{
      const {top,bottom} = el.getBoundingClientRect()
      return top>0 && bottom<=innerHeight
    }))
    assert.equal(await input.inputValue(),"Testing")
    await input.fill("Updated")
    assert.equal(await service.locator(".recovered").count(),0)
  })

  await t.test("Keyboard users can follow the matching rows before the live graph", async ()=>{
    await page.emulateMedia({reducedMotion:"reduce"})
    await page.setViewportSize({width:1440,height:900})
    await page.goto(base)
    await page.keyboard.press("Tab")
    await page.locator(".skip:focus").waitFor()
    await page.keyboard.press("Enter")
    await page.locator("main:focus").waitFor()
    await page.locator("#storage").getByRole("link",{name:"Try it in your browser"}).press("Enter")
    await page.waitForURL(base+"#demo")
    await page.keyboard.press("Tab")
    assert.ok(await input.evaluate(el=>el===document.activeElement))
    await input.fill("Fictional contact")
    const ref = await compare("Fictional contact")
    await page.keyboard.press("Tab")
    assert.ok(await demo.getByRole("button",{name:"Recover value"}).evaluate(el=>el===document.activeElement))
    await page.keyboard.press("Enter")
    for (const label of ["Reference","Find rows","Open rows","Return"]) {
      await page.keyboard.press("Tab")
      assert.ok(await demo.getByRole("button",{name:label,exact:true}).evaluate(el=>el===document.activeElement))
    }
    for (const topic of ["reference","rows","service"]) {
      await page.keyboard.press("Tab")
      const tip = demo.locator("#tip-"+topic)
      const button = demo.locator('[aria-controls="tip-'+topic+'"]')
      assert.ok(await button.evaluate(el=>el===document.activeElement))
      await page.keyboard.press("Enter")
      assert.ok(await tip.isVisible())
      await page.keyboard.press("Escape")
      assert.ok(!await tip.isVisible())
    }
    await page.keyboard.press("Tab")
    assert.ok(await demo.locator(".demo-read summary").evaluate(el=>el===document.activeElement))
    await page.keyboard.press("Tab")
    assert.ok(await trace.evaluate(el=>el===document.activeElement))
    await page.keyboard.press("Enter")
    await page.keyboard.press("Tab")
    assert.ok(await control("App flow").evaluate(el=>el===document.activeElement))
    await page.keyboard.press("Tab")
    assert.ok(await control("Key lookup").evaluate(el=>el===document.activeElement))
    await page.keyboard.press("Enter")
    await checkLookup("Fictional contact")
    assert.ok((await node("reference").innerText()).includes(ref))
    assert.equal(await graph.evaluate(el=>el.getAnimations({subtree:true}).length),0)
    await control("Encrypt again").press("Enter")
    const next = await compare("Fictional contact")
    assert.notEqual(next,ref)
    assert.ok((await graph.getByRole("status").filter({hasText:"Encrypted again"}).innerText()).includes(next.slice(0,5)))
    await control("Database copy").press("Enter")
    await page.goto(base+"#key-lookup")
    assert.equal(await results.count(),0)
    await control("Recover value").click()
    await checkLookup("Fictional contact")
    assert.ok((await node("reference").innerText()).includes(next))
  })

  await t.test("At double text size the graph reflows and preserves the same keyboard actions", async t=>{
    const large = await browser.newPage({offline:true,reducedMotion:"reduce",forcedColors:"active",
      viewport:{width:320,height:740}})
    t.after(()=>large.close())
    large.setDefaultTimeout(6000)
    await large.route("**/*",serve)
    await large.goto(base)
    await large.locator(".graph-detail summary").click()
    await large.addStyleTag({content:":root { font-size:200% }"})
    assert.equal(await large.evaluate(()=>getComputedStyle(document.documentElement).fontSize),"32px")
    const field = large.getByRole("region",{name:"Field storage graph"})
    const list = field.getByRole("list")
    await list.getByRole("button",{name:/Shared table.*Trace 4 rows/}).press("Enter")
    await field.getByRole("button",{name:"Recover value"}).press("Enter")
    await list.getByRole("button",{name:/ Decoy$/}).first().press("Enter")
    await field.getByRole("status").filter({hasText:"the decoy"}).waitFor()
    const values = await list.locator(".trace-row").evaluateAll(rows=>rows.map(row=>row.dataset.entry))
    assert.equal(values.length,8)
    await field.getByRole("button",{name:"Database copy"}).press("Enter")
    assert.deepEqual(await list.locator(".trace-row").evaluateAll(rows=>rows.map(row=>row.dataset.entry)),values)
    assert.doesNotMatch(await list.ariaSnapshot(),/Fetched row|Skipped row|Real value|Decoy|\+1202555/)
    assert.ok(await large.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.ok(await field.locator(".flow-toolbar,.trace-row,.trace-card").evaluateAll(nodes=>
      nodes.every(node=>node.scrollWidth<=node.clientWidth+1 && node.scrollHeight<=node.clientHeight+1)))
    for (const width of [320,1024]) {
      await large.setViewportSize({width,height:740})
      await large.locator("#when").evaluate(el=>el.scrollIntoView())
      const mast = await large.getByRole("banner").boundingBox()
      assert.ok((await large.locator("#when h2").boundingBox()).y>=mast.y+mast.height)
    }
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
    await dialog.getByRole("link",{name:"How it works"}).click()
    await page.waitForURL(base+"#how")
    await dialog.waitFor({state:"hidden"})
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
    await page.waitForFunction(ids=>{
      const dag = document.querySelector("#key-lookup .dag")
      const frame = dag.getBoundingClientRect()
      const nodes = [...dag.querySelectorAll(".dag-node")].filter(el=>el.checkVisibility({visibilityProperty:true}))
      const edges = [...dag.querySelectorAll("path.dag-edge")]
      const count = ids.includes("key") ? (frame.width<720 ? 6 : 9) : ids.includes("input") ? 6 : 0
      if (edges.length!==count || !edges.every(edge=>edge.getTotalLength()>0)) return false
      return nodes.length===ids.length && nodes.every(el=>{
        const box = el.getBoundingClientRect()
        return ids.includes(el.dataset.id) && box.width>0 && box.height>0 &&
          box.left>=frame.left-1 && box.top>=frame.top-1 &&
          box.right<=frame.right+1 && box.bottom<=frame.bottom+1
      })
    },expected)
  }

  async function sharedTable() {
    const table = await rows.evaluateAll(nodes=>nodes.map(({dataset:{id,entry}})=>({id,entry})))
    assert.equal(table.length,8)
    assert.equal(new Set(table.map(row=>row.id)).size,8)
    for (const row of table) {
      assert.match(row.id,preview)
      assert.match(row.entry,preview)
    }
    const entries = await copy.locator("li code").allInnerTexts()
    assert.deepEqual(entries,table.map(row=>row.entry))
    return table
  }

  async function checkLookup(value) {
    await checkLayout(lookupIds)
    const table = await sharedTable()
    const matched = await rows.evaluateAll(nodes=>nodes.filter(row=>row.dataset.matched==="true").map(row=>row.dataset.id))
    assert.equal(matched.length,4)
    const reference = node("reference")
    assert.match(await reference.innerText(),/Member 28/)
    assert.equal(await reference.locator("code").textContent(),await memberExport.locator("dd code").first().textContent())
    assert.equal(await results.count(),4)
    assert.deepEqual(new Set(await results.evaluateAll(nodes=>nodes.map(row=>row.dataset.id))),new Set(matched))
    // Compare in screen coordinates. Each encrypted row must lead to its own result,
    // including after a new write changes which rows are selected.
    await page.waitForFunction(()=>{
      const center = el=>{const box=el.getBoundingClientRect(); return box.y+box.height/2}
      const paths = [...document.querySelectorAll("#key-lookup path.dag-edge")].map(path=>{
        const point = length=>path.getPointAtLength(length).matrixTransform(path.getScreenCTM())
        return [point(0),point(path.getTotalLength())]
      })
      return [...document.querySelectorAll("#key-lookup .trace-result")].every(result=>{
        const row = document.querySelector('#key-lookup .trace-row[data-id="'+result.dataset.id+'"]')
        return paths.some(([from,to])=>Math.abs(from.y-center(row))<3 && Math.abs(to.y-center(result))<3)
      })
    })
    assert.equal(await results.filter({hasText:"Real value"}).count(),1)
    assert.equal(await results.filter({hasText:"Decoy"}).count(),3)
    assert.ok((await node("open").innerText()).includes(value))
    return table
  }

  await t.test("The key finds four rows in a shared table. A database copy omits the matches and roles", async ()=>{
    await page.goto(base)
    await trace.click()
    await checkLayout(ids)
    const inspector = graph.locator(".flow-inspector")
    const labels = ["Input value","Decoys","Señuelo","Member table","Shared table","Service"]
    for (const [i,id] of ids.entries()) {
      const step = node(id).getByRole("button",{name:labels[i]})
      await step.waitFor()
      const visible = (await step.innerText()).replace(/\s+/g," ").trim()
      await node(id).getByRole("button",{name:visible,exact:true}).waitFor()
    }
    await node("record").getByRole("button",{name:/Shared table.*Trace 4 rows/}).waitFor()
    await node("input").locator("button").press("Enter")
    const before = await inspector.innerText()
    const editor = graph.getByRole("textbox",{name:"Change input value"})
    await editor.fill("Fictional 508")
    assert.equal(await input.inputValue(),"Fictional 508")
    await compare("Fictional 508")
    assert.ok(!(await node("open").innerText()).includes("Fictional 508"))
    await node("open").locator("button").click()
    assert.ok(!(await inspector.innerText()).includes("Fictional 508"))
    await node("input").locator("button").click()
    await editor.fill("")
    assert.equal(await editor.getAttribute("aria-invalid"),"true")
    assert.equal(await editor.getAttribute("aria-describedby"),"graph-error")
    assert.match(await inspector.getByRole("status").filter({hasText:/Enter a fictional value/}).innerText(),/Enter a fictional value/)
    assert.ok(await control("Encrypt again").isDisabled())
    assert.ok(!(await graph.innerText()).includes("Fictional 508"))
    await control("Key lookup").click()
    assert.equal(await results.count(),0)
    assert.doesNotMatch(await graph.innerText(),/Verified|Fictional 508|Find 0 rows/)
    await graph.getByRole("link",{name:"Edit the value"}).click()
    await page.waitForURL(base+"#demo")
    await control("App flow").click()
    await checkLayout(ids)
    const value = "Private delivery note"
    await input.fill(value)
    const reference = await compare(value)
    await node("decoys").locator("button").click()
    const generated = await inspector.locator(".inspected-values code").allTextContents()
    assert.equal(generated.length,3)
    for (const text of generated) assert.match(text,/^(Private-[0-9A-F]{5}|[0-9A-F]{5}-ery note)$/)
    await node("record").locator("button").press("Space")
    assert.equal(await results.count(),0)
    assert.ok(!(await graph.innerText()).includes(value))
    await control("Recover value").click()
    const table = await checkLookup(value)
    assert.equal(await graph.getByRole("button",{name:/^Fetched row /}).count(),4)
    assert.equal(await graph.getByRole("button",{name:/^Skipped row /}).count(),4)
    assert.equal(await graph.getByRole("button",{name:/ Decoy$/}).count(),3)
    assert.equal(await graph.getByRole("button",{name:/ Real value$/}).count(),1)
    assert.equal(await control("Key lookup").getAttribute("aria-pressed"),"true")
    assert.notEqual(await inspector.innerText(),before)
    const original = await results.filter({hasText:"Real value"}).getAttribute("data-id")
    const traced = []
    for (const decoy of await results.filter({hasText:"Decoy"}).all()) {
      await decoy.click()
      assert.equal(await decoy.getAttribute("aria-pressed"),"true")
      traced.push(await inspector.locator("p code").textContent())
    }
    assert.deepEqual(traced.sort(),generated.sort())
    assert.equal(await inspector.getByRole("link",{name:"How separate rows work"}).getAttribute("href"),"./guides.html#separate-rows")
    const unrelated = await node("record").locator('button.trace-row:not([data-matched="true"])').first().getAttribute("data-id")
    for (const id of [unrelated,original]) {
      const row = node("record").locator('button.trace-row[data-id="'+id+'"]')
      await row.press("Enter")
      assert.equal(await row.getAttribute("aria-pressed"),"true")
      assert.ok((await inspector.innerText()).includes(id))
      assert.ok(await row.evaluate(el=>el===document.activeElement))
    }
    assert.ok((await inspector.innerText()).includes(value))

    await control("Database copy").click()
    assert.equal(await control("Database copy").getAttribute("aria-pressed"),"true")
    await checkLayout(["reference","record"])
    assert.deepEqual(await paths(),[])
    assert.deepEqual(await sharedTable(),table)
    assert.equal(await node("record").locator("[data-matched]").count(),0)
    assert.equal(await canvas.locator(".trace-result").count(),0)
    assert.doesNotMatch(await node("record").innerHTML(),/\b(original|decoy|matched)\b/i)
    assert.doesNotMatch(await canvas.ariaSnapshot(),/Fetched row|Skipped row|Real value|Decoy|Private delivery note/)
    const visible = await graph.innerText()
    assert.ok(visible.includes(reference))
    assert.ok(!visible.includes(value))
    assert.doesNotMatch(visible,/\+1\d{10}/)
    assert.doesNotMatch(visible,/\b[a-f0-9]{64}\b/i)

    await control("Key lookup").click()
    assert.deepEqual(await checkLookup(value),table)
    assert.equal(await results.filter({hasText:"Real value"}).getAttribute("data-id"),original)
    await control("Encrypt again").click()
    const next = await compare(value)
    assert.notEqual(next,reference)
    assert.equal(await results.count(),0)
    await trigger.click()
    const refreshed = await checkLookup(value)
    assert.ok(refreshed.every(row=>table.every(old=>old.id!==row.id && old.entry!==row.entry)))
    assert.ok(!(await inspector.innerText()).includes(original))
    await page.setViewportSize({width:390,height:844})
    assert.deepEqual(await checkLookup(value),refreshed)
    await page.setViewportSize({width:1280,height:800})
    assert.deepEqual(await checkLookup(value),refreshed)
    await control("App flow").click()
    await checkLayout(ids)
    assert.equal(await control("Database copy").getAttribute("aria-pressed"),"false")
    assert.equal(await compare(value),next)
  })

  await t.test("Touch users can select rows without trapping vertical scroll", async t=>{
    const mobile = await browser.newPage({offline:true,hasTouch:true,isMobile:true,reducedMotion:"reduce",
      viewport:{width:390,height:844}})
    t.after(()=>mobile.close())
    await mobile.route("**/*",serve)
    await mobile.goto(base+"#key-lookup")
    await mobile.locator("#use-key").tap()
    const row = mobile.locator("button.trace-row").first()
    await row.tap()
    assert.equal(await row.getAttribute("aria-pressed"),"true")
    const touchAction = await row.evaluate(el=>getComputedStyle(el.closest(".dag-node")).touchAction)
    assert.equal(touchAction,"pan-y")
    const client = await mobile.context().newCDPSession(mobile)
    const {x,y,width,height} = await row.boundingBox()
    const initial = await mobile.evaluate(()=>scrollY)
    const finger = offset=>[{x:x+width/2,y:y+height/2-offset}]
    await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:finger(0)})
    for (const dy of [30,60,90,120]) {
      await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:finger(dy)})
    }
    await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})
    await mobile.waitForFunction(y=>scrollY>y+30,initial,{timeout:3000})
    assert.equal(await row.getAttribute("aria-pressed"),"true")
  })

  await t.test("Drag, pan and zoom keep the graph connected and preserve the record", async ()=>{
    await page.goto(base)
    await trace.click()
    await checkLayout(ids)
    const reference = await compare(memberNumber)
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
    const before = await paths()
    async function drag(x,y) {
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+32,y+20,{steps:8})
      await page.mouse.up()
    }
    await drag(start.x+start.width/2,start.y+start.height/2)
    const moved = await node("input").boundingBox()
    assert.ok(moved.x>start.x+5)
    assert.equal((await node("decoys").boundingBox()).x,neighbor.x)
    assert.equal((await paths()).filter(d=>!before.includes(d)).length,1,"Only the input edge moves")

    const frame = await canvas.boundingBox()
    // A new gesture that starts outside the graph cannot resume the last drag.
    await page.mouse.move(frame.x-12,frame.y+40)
    await page.mouse.down()
    await page.mouse.move(frame.x+40,frame.y+105,{steps:5})
    await page.mouse.up()
    assert.equal((await node("input").boundingBox()).x,moved.x)
    await drag(frame.x+10,frame.y+frame.height/2)
    const pan = (await node("input").boundingBox()).x-moved.x
    assert.ok(pan>5)
    assert.ok(Math.abs((await node("decoys").boundingBox()).x-neighbor.x-pan)<1)
    await control("Reset view").click()
    await checkLayout(ids)
    assert.deepEqual(await paths(),before)
    assert.ok(Math.abs((await node("input").boundingBox()).x-start.x)<1)

    await control("Zoom in").click()
    await control("Zoom in").click()
    await control("Zoom in").press("Shift+Tab")
    await node("open").locator("button:focus-visible").waitFor()
    const focused = await node("open").boundingBox()
    assert.ok(focused.x>=frame.x && focused.x+focused.width<=frame.x+frame.width,
      "Keyboard focus on the service must stay inside the zoomed graph")
    assert.equal(await compare(memberNumber),reference)
  })

  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:width>800 ? 950 : 844})
    await page.goto(base)
    await page.evaluate(()=>document.fonts.ready)
    if (shots) {
      await page.screenshot({path:join(shots,"hero-"+width+".png")})
      await page.screenshot({path:join(shots,"home-"+width+".png"), fullPage:true})
    }
    await trace.click()
    await checkLayout(ids)
    const clipped = await canvas.locator(".flow-step code,.flow-step strong").evaluateAll(nodes=>
      nodes.filter(el=>el.clientHeight<el.scrollHeight || el.clientWidth<el.scrollWidth).map(el=>el.textContent))
    assert.deepEqual(clipped,[],"Clipped graph text at "+width+"px")
    const headline = await page.getByRole("heading",{level:1}).innerText()
    assert.equal(headline.replace(/\s+/g," "), promise)
    const start = page.locator("#storage").getByRole("link",{name:"Try it in your browser"})
    assert.ok((await start.boundingBox()).y < page.viewportSize().height)
    assert.equal(await page.getByRole("link",{name:"Read the spec",exact:true}).getAttribute("href"), "./spec/")
    await control("Key lookup").click()
    await control("Recover value").click()
    const table = await checkLookup(memberNumber)
    if (shots) await graph.screenshot({path:join(shots,"lookup-"+width+".png")})
    await control("Database copy").click()
    await checkLayout(["reference","record"])
    assert.deepEqual(await sharedTable(),table)
    if (shots) await graph.screenshot({path:join(shots,"database-"+width+".png")})
    await control("App flow").click()
    await checkLayout(ids)
    await start.click()
    await page.waitForURL(base+"#demo")
    assert.equal(await input.inputValue(),memberNumber)
    const first = await compare(memberNumber)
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
      assert.ok(!(await service.innerText()).includes(custom))
      assert.doesNotMatch(await memberExport.innerText(),/[0-9a-f]{8}…/)
      assert.doesNotMatch(await copy.innerText(),/[0-9a-f]{8}…/)
    }
    await input.fill(memberNumber)
    assert.notEqual(await compare(memberNumber),first)
    assert.ok(await page.evaluate(()=>!localStorage.length && !sessionStorage.length && !document.cookie))
    page.off("request",unexpected)
    await demo.getByRole("link",{name:/install/i}).click()
    await page.waitForURL(base+"#start")
    const questions = page.locator("#limits details")
    assert.equal(await questions.count(),13)
    assert.equal(await page.locator("#limits details[open]").count(),0)
    assert.equal(await page.locator('#limits a[href="./guides.html#faq"]').count(),1)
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
  for (const width of [1440,390]) await t.test("The landing sample follows all five guides at "+width+"px",async t=>{
    const tab = await browser.newPage({offline:true,reducedMotion:"reduce",hasTouch:width===390,viewport:{width,height:844}})
    t.after(()=>tab.close())
    tab.setDefaultTimeout(6000)
    tab.on("pageerror",error=>errors.push(error.message))
    await tab.route("**/*",serve)
    const landing = tab.locator("#demo")
    const editor = landing.getByRole("textbox",{name:"Member number"})
    const exported = landing.getByRole("region",{name:"Member export"}).locator("dd code").first()
    const value = "Fictional 東京 "+width
    await tab.goto(base)
    await editor.fill(value)
    await landing.locator("#use-key").click()
    assert.equal(await landing.locator(".recovered").innerText(),value)
    const reference = await exported.innerText()
    assert.match(reference,preview)
    await landing.locator(".graph-detail summary").click()
    await landing.locator('.dag-node[data-id="decoys"] button').click()
    // Generated numbers can repeat. Compare all three, including duplicates.
    const decoys = await landing.locator(".inspected-values code").allTextContents()
    assert.equal(decoys.length,3)
    await landing.getByRole("button",{name:"Key lookup",exact:true}).click()
    await landing.locator(".trace-row").first().waitFor()
    const table = await landing.locator(".trace-row").evaluateAll(rows=>rows.map(({dataset})=>[dataset.id,dataset.entry]))
    const matched = await landing.locator(".trace-result").evaluateAll(rows=>rows.map(row=>row.dataset.id))
    assert.equal(table.length,8)
    assert.equal(matched.length,4)
    assert.equal(await tab.evaluate(()=>sessionStorage.length),0)

    const guides = base+"guides.html"
    const slots = tab.locator("#slots")
    await landing.getByRole("link",{name:"Continue in guides"}).click()
    await tab.waitForURL(guides+"#slots")
    await tab.locator('#slots[data-stage="stored"]').waitFor()
    if (shots) await slots.screenshot({path:join(shots,"continued-"+width+".png")})
    assert.equal(await slots.locator(".snapshot-values code").first().innerText(),reference)
    assert.equal(await slots.locator(".record-values code").count(),0)
    await slots.getByRole("button",{name:"Recover"}).click()
    const placed = slots.locator(".record-values code")
    assert.equal(await slots.locator('[data-real="true"] code').innerText(),value)
    assert.deepEqual((await slots.locator('[data-real="false"] code').allTextContents()).sort(),decoys.sort())
    const order = await placed.allTextContents()
    await tab.reload()
    await tab.locator('#slots[data-stage="lookup"]').waitFor()
    assert.deepEqual(await placed.allTextContents(),order)
    assert.ok(await tab.evaluate(values=>{
      const data = JSON.stringify([sessionStorage,history.state,location.href])
      return !localStorage.length && values.every(text=>!data.includes(text))
    },order),"Keep the value and decoys out of URLs and plaintext storage")

    async function visit(fragment) {
      await tab.goto(guides+"#"+fragment)
      await tab.locator("#"+fragment).waitFor()
      assert.equal(await tab.locator(".sample-controls:visible code").innerText(),reference)
    }
    await visit("sample")
    assert.equal(await tab.locator("#sample #result").innerText(),value)
    await visit("value-rows")
    const comparison = tab.locator("#value-rows")
    assert.equal(await comparison.locator(".rows-reference").innerText(),reference)
    assert.deepEqual(await comparison.locator(".rows-copy tbody code").allTextContents(),table.flat())
    await comparison.getByRole("button",{name:"Read field"}).click()
    const fetched = await comparison.locator("tr[data-fetched] td:first-child code").allTextContents()
    assert.deepEqual(fetched.sort(),matched.sort())
    await visit("use-cases")
    const job = tab.locator("#use-cases").getByRole("tabpanel")
    for (const [attempt,id,answer] of [["other",29,"No value returned"],["match",28,value]]) {
      await job.locator('[data-attempt="'+attempt+'"]').click()
      assert.deepEqual(JSON.parse(await job.locator(".queue-payload").textContent()),{member_row:id})
      assert.equal(await job.locator(".stores dd").first().innerText(),reference)
      assert.equal(await job.locator(".worker-value").innerText(),answer)
    }
    await visit("packed-examples")
    const javascript = tab.locator("#packed-examples").getByRole("tabpanel",{name:"JavaScript"})
    assert.equal(await javascript.locator(".sample-source pre code").textContent(),read("example.mjs").trim())
    await tab.getByRole("button",{name:"Reset sample",exact:true}).click()
    await tab.reload()
    await tab.goto(guides+"#sample")
    assert.equal(await tab.locator("#secret").inputValue(),phone)
    assert.equal(await tab.evaluate(()=>sessionStorage.length),0)

    await tab.goto(base)
    await editor.fill("Another sample")
    assert.equal(await editor.inputValue(),"Another sample")
    assert.equal(await landing.locator(".recovered").count(),0)
    const next = await exported.innerText()
    await landing.locator(".graph-detail summary").click()
    await landing.locator('.dag-node[data-id="decoys"] button').click()
    const generated = await landing.locator(".inspected-values code").allTextContents()
    assert.equal(generated.length,3)
    if (width===390) await tab.getByRole("button",{name:"Open menu"}).click()
    await tab.locator("#mast-links").getByRole("link",{name:"Guides"}).click()
    await tab.locator("#storage .sample-controls code").waitFor()
    assert.equal(await tab.locator("#storage .sample-controls code").innerText(),next)
    await tab.goto(guides+"#sample")
    const sample = tab.locator("#sample")
    await sample.getByRole("button",{name:"Change decoy count"}).click()
    const count = sample.getByRole("spinbutton",{name:"Decoy count"})
    await count.selectText()
    await count.pressSequentially("10")
    assert.equal(await count.inputValue(),"10")
    const resized = await sample.locator("#result").innerText()
    assert.match(resized,preview)
    assert.notEqual(resized,next)
    if (shots) await sample.screenshot({path:join(shots,"resize-"+width+".png")})
    await tab.locator("header").getByRole("link",{name:"Try the demo"}).click()
    await landing.locator("#demo-value:enabled").waitFor()
    assert.equal(await editor.inputValue(),"Another sample")
    assert.equal(await landing.locator(".recovered").count(),0)
    assert.equal(await exported.innerText(),resized)
    assert.equal(await landing.locator(".encrypted li").count(),22)
    await landing.locator(".graph-detail summary").click()
    await landing.locator('.dag-node[data-id="decoys"] button').click()
    const expanded = await landing.locator(".inspected-values code").allTextContents()
    assert.equal(expanded.length,10)
    for (const decoy of generated) {
      const index = expanded.indexOf(decoy)
      assert.ok(index>=0,"Retain the original generated decoys when typing a larger count")
      expanded.splice(index,1)
    }
    await landing.getByRole("link",{name:"Continue in guides"}).click()
    assert.equal(await slots.locator(".snapshot-values code").first().innerText(),resized)
  })
  for (const width of [1440,390]) await t.test("A guide sample survives the return to the demo and back at "+width+"px",async t=>{
    const tab = await browser.newPage({offline:true,reducedMotion:"reduce",hasTouch:width===390,viewport:{width,height:844}})
    t.after(()=>tab.close())
    tab.setDefaultTimeout(6000)
    tab.on("pageerror",error=>errors.push(error.message))
    await tab.route("**/*",serve)
    const guides = base+"guides.html"
    const sample = tab.locator("#sample")
    const slots = tab.locator("#slots")
    const landing = tab.locator("#demo")
    const carry = landing.getByRole("link",{name:"Continue in guides"})
    const exported = landing.locator(".demo-panels code").first()
    const rows = landing.locator(".encrypted li code")
    const reset = tab.getByRole("button",{name:"Reset sample",exact:true})
    async function edit(label,count,value) {
      await tab.locator("#configurable .sample-controls button:enabled").waitFor()
      await sample.getByRole("combobox",{name:"Sample field"}).selectOption({label})
      await sample.getByRole("spinbutton",{name:"Decoy count"}).fill(String(count))
      await sample.locator("#secret").fill(value)
    }
    async function placement() {
      const values = []
      // The guide shows four slots at a time and can open on either page.
      for (const start of ["0","4"]) {
        await slots.getByRole("combobox",{name:"Show slots"}).selectOption(start)
        values.push(...await slots.locator(".record-values code").allTextContents())
      }
      return values
    }
    async function checkDemo(value,count) {
      await tab.waitForURL(base+"#demo")
      await carry.waitFor()
      assert.equal(await landing.locator("#demo-value").inputValue(),value)
      assert.equal(await tab.locator("#how .field-reference").innerText(),await exported.innerText())
      assert.ok((await tab.locator("#how .field-steps").innerText()).includes(`${count} made-up ${count===1?"value":"values"} in separate rows`))
      assert.equal(await landing.locator(".recovered,.demo-read,[data-role]").count(),0)
      assert.equal(await rows.count(),2*(count+1))
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    const value = "fictional_東京_"+width
    await tab.goto(guides+"#sample")
    await edit("API token",5,value)
    await sample.getByRole("button",{name:"Encrypt",exact:true}).click()
    const reference = await sample.locator("#result").innerText()
    assert.match(reference,preview)
    await sample.getByRole("button",{name:"Recover"}).click()
    await sample.locator('.try-heading a[href="#slots"]').click()
    const original = await placement()
    const decoys = original.filter(text=>text!==value).sort()
    assert.equal(decoys.length,5)
    await tab.locator("header").getByRole("link",{name:"Try the demo"}).click()
    await checkDemo(value,5)
    assert.equal(await exported.innerText(),reference)
    const ciphertext = await rows.allTextContents()
    await landing.locator(".graph-detail summary").click()
    await landing.locator('.dag-node[data-id="decoys"] button').click()
    assert.deepEqual((await landing.locator(".inspected-values code").allTextContents()).sort(),decoys)
    assert.ok(await tab.evaluate(values=>{
      const stored = JSON.stringify([sessionStorage,history.state,location.href])
      return !localStorage.length && values.every(text=>!stored.includes(text))
    },original),"Returning to the demo must keep plaintext out of storage and the URL")
    await tab.reload()
    await checkDemo(value,5)
    assert.equal(await exported.innerText(),reference)
    assert.deepEqual(await rows.allTextContents(),ciphertext)
    await carry.click()
    assert.equal(await slots.locator(".snapshot-values code").first().innerText(),reference)
    await slots.getByRole("button",{name:"Recover"}).click()
    assert.deepEqual(await placement(),original)

    // Back must see newer guide edits even when the draft has no reference yet.
    await tab.goBack()
    await checkDemo(value,5)
    await tab.goto(guides+"#sample")
    await reset.click()
    const draft = "return-"+width+"@example.invalid"
    await edit("Email",1,draft)
    await tab.goBack()
    await checkDemo(draft,1)
    const next = await exported.innerText()
    assert.match(next,preview)
    assert.notEqual(next,reference)
    await tab.reload()
    await checkDemo(draft,1)
    assert.equal(await exported.innerText(),next)
    await carry.click()
    assert.equal(await slots.locator(".snapshot-values code").first().innerText(),next)
    await slots.getByRole("button",{name:"Recover"}).click()
    assert.equal(await slots.locator('[data-real="true"] code').innerText(),draft)
    assert.match(await slots.locator('[data-real="false"] code').innerText(),/^(return-\d-[0-9A-F]{5}|[0-9A-F]{5}-\.invalid)$/)
    await reset.click()
    await tab.goBack()
    await checkDemo(memberNumber,3)
    assert.notEqual(await exported.innerText(),next)
    assert.equal(await tab.evaluate(()=>sessionStorage.length),0)

    // A pickup draft keeps its own field identity and decoys.
    await tab.goto(guides+"#sample")
    await edit("Email",3,"mail@example.invalid")
    await sample.getByRole("combobox",{name:"Sample field"}).selectOption({label:"Pickup phone"})
    await tab.locator("header").getByRole("link",{name:"Try the demo"}).click()
    await checkDemo(phone,3)
    await landing.getByRole("region",{name:"Order export"}).waitFor()
    await landing.locator(".graph-detail summary").click()
    await landing.locator('.dag-node[data-id="decoys"] button').click()
    assert.deepEqual((await landing.locator(".inspected-values code").allTextContents()).sort(),
      ["+12025550126","+12025550173","+12025550191"])

    if (width===390) await t.test("The mobile lookup pages all 512 rows for 255 decoys",async ()=>{
      const member = "MBR-9197"
      await tab.goto(guides+"#sample")
      await reset.click()
      await edit("Member number",255,member)
      await sample.getByRole("button",{name:"Encrypt",exact:true}).click()
      const sealed = await sample.locator("#result").innerText()
      assert.match(sealed,preview)
      await tab.locator("header").getByRole("link",{name:"Try the demo"}).click()
      await checkDemo(member,255)
      await landing.getByRole("button",{name:"Recover value"}).click()
      const film = landing.locator("#key-playback")
      await film.locator(".recovered").waitFor()
      assert.equal(await film.locator(".recovered").innerText(),member)
      assert.equal(await film.locator('[data-role="decoy"]').count(),255)
      assert.ok(await film.locator('[data-role="real"]').evaluate(row=>{
        const rect = row.getBoundingClientRect()
        const list = row.parentElement.getBoundingClientRect()
        return rect.top>=list.top-1 && rect.bottom<=list.bottom+1
      }))
      assert.equal(await exported.innerText(),sealed)
      await tab.reload()
      await checkDemo(member,255)
      assert.equal(await exported.innerText(),sealed)
      await landing.locator("#use-key").click()
      await landing.locator(".graph-detail summary").click()
      await landing.getByRole("button",{name:"Key lookup",exact:true}).click()
      const pages = landing.getByRole("combobox",{name:"Shared table rows"})
      await pages.selectOption({index:63})
      assert.equal(await pages.locator("option").count(),64)
      const last = await landing.locator(".trace-row").evaluateAll(items=>items.map(item=>item.dataset.entry))
      assert.deepEqual(last,(await rows.allTextContents()).slice(-8))
      await landing.getByRole("button",{name:"Show real row"}).click()
      await landing.locator('.trace-result[data-original="true"][aria-pressed="true"]').waitFor()
      if (shots) await landing.locator(".storage-graph").screenshot({path:join(shots,"paged-lookup-"+width+".png")})
      await landing.getByRole("button",{name:"Database copy",exact:true}).click()
      assert.equal(await landing.locator(".trace-result,[data-matched],[data-original]").count(),0)
      assert.equal(await landing.getByRole("button",{name:"Show real row"}).count(),0)
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    })
  })
  await t.test("Continuing the default demo is explicit and failed transfers preserve the guide",async t=>{
    const tab = await browser.newPage({offline:true,reducedMotion:"reduce"})
    t.after(()=>tab.close())
    tab.setDefaultTimeout(6000)
    tab.on("pageerror",error=>errors.push(error.message))
    await tab.route("**/*",serve)
    const carry = tab.getByRole("link",{name:"Continue in guides"})
    const controls = tab.locator("#storage .sample-controls code")
    const editor = tab.locator("#demo-value")
    await tab.goto(base)
    await carry.waitFor()
    const reference = await tab.locator("#demo .demo-panels code").first().innerText()
    await carry.click()
    await tab.waitForURL(base+"guides.html#slots")
    assert.equal(await controls.innerText(),reference)
    const slots = tab.locator("#slots")
    await slots.getByRole("button",{name:"Recover"}).click()
    const decoys = slots.locator('[data-real="false"] code')
    const inputs = await decoys.allTextContents()
    assert.equal(inputs.length,3)
    await slots.getByRole("button",{name:"Save again"}).click()
    const second = await controls.innerText()
    assert.notEqual(second,reference)
    await tab.reload()
    await slots.getByRole("button",{name:"Recover"}).click()
    assert.deepEqual(await decoys.allTextContents(),inputs)

    await tab.goto(base)
    await carry.waitFor()
    await tab.locator("#mast-links").getByRole("link",{name:"Guides"}).click()
    assert.equal(await controls.innerText(),second)
    await tab.goto(base)
    await editor.fill(" ")
    assert.equal(await carry.count(),0)
    await editor.fill("Another fictional value")
    await tab.evaluate(()=>{ Storage.prototype.setItem=()=>{throw Error("quota exceeded")} })
    await carry.click()
    assert.equal(tab.url(),base)
    await tab.getByRole("link",{name:"Open guides without this sample"}).click()
    assert.equal(await controls.innerText(),second)
    await tab.getByRole("button",{name:"Reset sample",exact:true}).click()
    await tab.goBack()
    await tab.goBack()
    await tab.locator("#storage .sample-controls button:enabled").waitFor()
    assert.equal(await controls.count(),0)
  })
  await t.test("Old bookmarks open the requested chapter and its exercise", async ()=>{
    async function follow(from,fragment,chapter=fragment) {
      await page.goto(base+from,{waitUntil:"commit"})
      await page.waitForURL(base+"guides.html#"+fragment)
      await page.locator('.guide-topics a[href="#'+chapter+'"][aria-current="page"]').waitFor({state:"attached"})
      await page.locator("#"+chapter).waitFor()
    }
    await follow("#store-keys","store-keys")
    for (const from of ["","explorer.html","storage.html"]) {
      for (const [fragment,chapter] of [
        ["benchmarks","benchmarks"],["workloads","benchmarks"],["decoy-costs","benchmarks"],
        ["use-cases","uses"],["flow","storage"],["slots","storage"],["bytes","storage"]
      ]) {
        await follow(from+"#"+fragment,fragment,chapter)
        await page.locator("#"+fragment).waitFor()
        if (fragment==="bytes") await page.locator("#bytes").getByRole("slider").waitFor()
      }
      await follow(from+"#workflow-deploy","workflow-deploy","uses")
      await page.locator("#use-cases").getByRole("tab",{name:"Deployments",selected:true}).waitFor()
      await follow(from+"#start-rust","start-rust","start")
      await page.locator("#packed-examples").getByRole("tabpanel",{name:"Rust",exact:true}).waitFor()
      if (!from) continue
      await follow(from,"separate-rows")
      await follow(from+"#unknown","separate-rows")
      await follow(from+"#limits","faq")
      await follow(from+"#storage","sample","configurable")
      // Earlier bookmarks may have sealed the tab's sample. Return to the editor.
      await page.getByRole("button",{name:"Reset sample",exact:true}).click()
      await page.locator("#sample").getByRole("spinbutton",{name:"Decoy count"}).waitFor()
      await follow(from+"#start","packed-examples","start")
      await page.locator("#packed-examples").getByRole("tabpanel",{name:"JavaScript",exact:true}).waitFor()
      await follow(from+"#row-costs","row-costs","separate-rows")
      await page.locator("#row-costs table").waitFor()
      await follow(from+"#value-rows","value-rows","separate-rows")
      const rows=page.locator("#value-rows")
      await rows.getByRole("button",{name:"Try a missing row"}).click()
      await rows.getByText(/Incomplete record\. No value returned/).waitFor()
    }
  })
  assert.deepEqual(errors,[])
})
