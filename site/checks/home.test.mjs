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
  const input = demo.getByRole("textbox",{name:"Try a value"})
  const app = demo.getByRole("region",{name:"Your app"})
  const copy = demo.getByRole("region",{name:"A copied database"})
  const how = page.locator("#how")
  const graph = how.locator(".storage-graph")
  const canvas = graph.locator(".dag")
  const control = name => how.getByRole("button",{name,exact:true})
  const node = id => canvas.locator('.dag-node[data-id="'+id+'"]')
  const paths = () => canvas.locator("path.dag-edge").evaluateAll(edges=>edges.map(e=>e.getAttribute("d")))
  const ids = ["input","decoys","seal","reference","record","open"]
  const lookupIds = ["reference","key","record","open"]
  const rows = node("record").locator(".trace-row")
  const results = node("open").locator(".trace-result")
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
    assert.equal(entries.length,8)
    assert.equal(new Set(entries).size,8)
    for (const entry of entries) assert.match(entry,preview)
    return reference
  }

  await t.test("The headline shows four forms once and settles on data without a playback button", async t=>{
    const reader = await browser.newPage({offline:true,reducedMotion:"no-preference"})
    t.after(()=>reader.close())
    await reader.route("**/*",serve)
    reader.setDefaultTimeout(5000)
    const title = "Give attackers decoys, not data."
    const heading = reader.getByRole("heading",{level:1,name:title,exact:true})
    const word = heading.locator(".hero-word")
    const action = reader.locator("#storage").getByRole("link",{name:"Try it in your browser"})
    const variants = ["数据","100  97\n116  97","0x6461\n0x7461","db 'da'\ndb 'ta'"]
    for (const width of [1440,320]) {
      await reader.setViewportSize({width,height:844})
      await reader.goto(base)
      await reader.evaluate(()=>document.fonts.ready)
      assert.equal(await reader.locator("#storage > div button").count(),0)
      const duration = await word.evaluate(node=>{
        const [animation] = node.getAnimations()
        animation.pause()
        return animation.effect.getComputedTiming().endTime
      })
      assert.ok(duration>0 && duration<=5000)
      const bounds = await action.boundingBox()
      const original = await word.boundingBox()
      for (const [index,expected] of variants.entries()) {
        // Sample the row actually visible inside the clipped word.
        const visible = await word.evaluate((node,time)=>{
          node.getAnimations()[0].currentTime = time
          const top = node.getBoundingClientRect().top
          return [...node.querySelectorAll("[data-text]")]
            .filter(row=>Math.abs(row.getBoundingClientRect().top-top)<1)
            .map(row=>row.dataset.text)
        },duration * [.29,.47,.65,.83][index])
        assert.deepEqual(visible,[expected])
        assert.equal(await word.evaluate(el=>getComputedStyle(el).getPropertyValue("--word-scan")),"100%")
        const copied = await heading.evaluate(h=>{
          const range = document.createRange()
          range.selectNodeContents(h)
          getSelection().removeAllRanges()
          getSelection().addRange(range)
          return getSelection().toString()
        })
        assert.equal(copied.replace(/\s+/g," "),title)
        assert.deepEqual(await word.boundingBox(),original)
        assert.deepEqual(await action.boundingBox(),bounds)
      }
      await word.evaluate(el=>el.getAnimations()[0].finish())
      assert.equal(await word.evaluate(el=>el.getAnimations().length),0)
      assert.equal(await word.evaluate(el=>getComputedStyle(el).getPropertyValue("--word-scan")),"0%")
      assert.equal(await word.innerText(),"data")
      assert.deepEqual(await action.boundingBox(),bounds)
    }
    await reader.emulateMedia({reducedMotion:"reduce"})
    await reader.reload()
    assert.equal(await word.locator(".word-forms").isVisible(),false)
    assert.equal(await word.evaluate(el=>el.getAnimations().length),0)
  })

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
    for (const section of ["how","demo","store-keys","when","limits","start"]) {
      await index.locator('a[href="#'+section+'"]').click()
      await page.waitForURL(base+"#"+section)
      await index.locator('a[aria-current="location"][href="#'+section+'"]').waitFor()
      const header = await page.getByRole("banner").boundingBox()
      const target = await page.locator("#"+section+" h2").boundingBox()
      assert.ok(target.y>=header.y+header.height && target.y<900,section+" heading is out of view")
    }
    assert.equal(await page.locator("#when h2").evaluate(el=>getComputedStyle(el).opacity),"1")
    const footer = page.getByRole("contentinfo")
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
    assert.equal(await text.locator(".word-forms").isVisible(),false)
    assert.equal(await text.locator(".hero-word").innerText(),"data")
    const steps = text.locator("#how ol")
    assert.equal(await steps.getByRole("listitem").count(),3)
    assert.match(await steps.innerText(),/reference/i)
    assert.match(await steps.innerText(),/decoys/i)
    assert.match(await steps.innerText(),/key/i)
    await text.getByRole("heading",{name:"Why decoys?"}).waitFor()
    await text.getByRole("img",{name:/customer table holds a reference/i}).waitFor()
    await text.getByRole("link",{name:"Read the walkthrough"}).waitFor()
    assert.equal(await text.locator("#key-lookup button:visible,#demo input:visible").count(),0)
    assert.equal(await text.locator("#when input:visible,#when button:visible").count(),0)
    assert.equal(await text.locator("#case-results summary:visible").count(),21)
    await text.locator("#case-results summary").last().click()
    await text.locator("#case-results details[open] a").waitFor()
    assert.equal(await text.locator("#start [role=tab]:visible").count(),0)
    await text.getByRole("link",{name:/View all seven examples/}).waitFor()
    assert.equal(await text.locator("#start code.language-javascript").textContent(),read("phone.mjs").trim())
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
      ["JavaScript","javascript","curl -fsSLO","sealRowsV2",phone],
      ["Python","python","python3 -B bindings/python/pickup.py","from senuelo import Senuelo",phone],
      ["Rust","rust","cargo add --git","MasterKey::generate",phone],
      ["CLI","bash","gh release download","senuelo open",phone],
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
        if (name==="SQLite" || name==="PostgreSQL") {
          assert.match(commands[0],/cargo add --git .* --tag v[\d.]+ senuelo senuelo-/)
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
      await reads.first().waitFor()
      if (width<800) await finder.getByRole("button",{name:"Open menu"}).click()
      await finder.getByRole("banner").getByRole("link",{name:"Use cases"}).click()
      await finder.waitForURL(base+"#when")
      assert.equal(await results.count(),5)
      await finder.getByRole("button",{name:"Show all 21 use cases"}).press("Enter")
      await finder.locator("#case-results summary:focus").waitFor()
      assert.equal(await results.count(),21)
      assert.ok(await results.nth(5).evaluate(el=>el===document.activeElement))
      await finder.getByRole("button",{name:"Show fewer use cases"}).press("Enter")
      await finder.locator("#when input:focus").waitFor()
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
      await finder.waitForURL(base+"#store-keys")
      assert.deepEqual(await reads.allTextContents(),["Locked","Locked"])
      await stores.getByText("$200",{exact:true}).waitFor()
      await stores.getByRole("button",{name:"North key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["billing@example.org","Locked"])
      await finder.getByRole("button",{name:"South key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["Locked","accounts@example.org"])
      await stores.getByRole("button",{name:"No key"}).press("Enter")
      assert.deepEqual(await reads.allTextContents(),["Locked","Locked"])
      await stores.getByText("$200",{exact:true}).waitFor()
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
      await search.fill("Shamir recovery")
      await results.getByText("Restore a lost branch key").waitFor()
      await results.first().press("Enter")
      assert.equal(await finder.getByRole("link",{name:"Restore with two custodians"}).getAttribute("href"),"./guides.html#recovery")
      await search.fill("API tokens")
      await results.filter({hasText:"Retry a deployment"}).press("Enter")
      await finder.getByRole("link",{name:"Try the deployment workflow"}).press("Enter")
      await finder.getByRole("tab",{name:"Deployments",selected:true}).waitFor()
      await finder.getByRole("button",{name:"Open for deployment 16"}).click()
      await finder.locator("#use-cases").getByText("deploy_7mQ2kL",{exact:true}).waitFor()
    }
  })

  await t.test("Keyboard users can skip navigation and the graph, then trace the value they entered", async ()=>{
    await page.goto(base)
    await page.keyboard.press("Tab")
    await page.locator(".skip:focus").waitFor()
    await page.keyboard.press("Enter")
    await page.locator("main:focus").waitFor()
    await how.getByRole("link",{name:"Skip the graph and try a value"}).press("Enter")
    await page.waitForURL(base+"#demo")
    await page.keyboard.press("Tab")
    assert.ok(await input.evaluate(el=>el===document.activeElement))
    await input.fill("Fictional contact")
    const ref = await compare("Fictional contact")
    await demo.getByRole("link",{name:"Trace your value in the graph"}).press("Enter")
    await page.waitForURL(base+"#key-lookup")
    await checkLookup("Fictional contact")
    assert.ok((await node("reference").innerText()).includes(ref))
    assert.equal(await graph.evaluate(el=>el.getAnimations({subtree:true}).length),0)
    await control("Encrypt again").press("Enter")
    const next = await compare("Fictional contact")
    assert.notEqual(next,ref)
    assert.ok((await graph.getByRole("status").filter({hasText:"Encrypted again"}).innerText()).includes(next.slice(0,5)))
    // Reusing the same fragment does not fire another hashchange.
    await control("Database copy").press("Enter")
    await demo.getByRole("link",{name:"Trace your value in the graph"}).press("Enter")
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
    await large.addStyleTag({content:":root { font-size:200% }"})
    assert.equal(await large.evaluate(()=>getComputedStyle(document.documentElement).fontSize),"32px")
    const field = large.getByRole("region",{name:"Field storage graph"})
    const list = field.getByRole("list")
    await list.getByRole("button",{name:/Shared table.*Trace 4 rows/}).press("Enter")
    await list.getByRole("button",{name:/ Decoy$/}).first().press("Enter")
    await field.getByRole("status").filter({hasText:"the decoy"}).waitFor()
    const values = await list.locator(".trace-row").evaluateAll(rows=>rows.map(row=>row.dataset.entry))
    assert.equal(values.length,8)
    await field.getByRole("button",{name:"Database copy"}).press("Enter")
    assert.deepEqual(await list.locator(".trace-row").evaluateAll(rows=>rows.map(row=>row.dataset.entry)),values)
    assert.doesNotMatch(await list.ariaSnapshot(),/Fetched row|Skipped row|Original|Decoy|\+1202555/)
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
    await dialog.getByRole("link",{name:"Two databases"}).click()
    await page.waitForURL(base+"#store-keys")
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
      const dag = document.querySelector("#how .dag")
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
    const entries = await copy.getByRole("listitem").allInnerTexts()
    assert.deepEqual(new Set(table.map(row=>row.entry)),new Set(entries))
    return table
  }

  async function checkLookup(value) {
    await checkLayout(lookupIds)
    const table = await sharedTable()
    const matched = await rows.evaluateAll(nodes=>nodes.filter(row=>row.dataset.matched==="true").map(row=>row.dataset.id))
    assert.equal(matched.length,4)
    assert.equal(await results.count(),4)
    assert.deepEqual(new Set(await results.evaluateAll(nodes=>nodes.map(row=>row.dataset.id))),new Set(matched))
    // Compare in screen coordinates. Each encrypted row must lead to its own result,
    // including after a new write changes which rows are selected.
    await page.waitForFunction(()=>{
      const center = el=>{const box=el.getBoundingClientRect(); return box.y+box.height/2}
      const paths = [...document.querySelectorAll("#how path.dag-edge")].map(path=>{
        const point = length=>path.getPointAtLength(length).matrixTransform(path.getScreenCTM())
        return [point(0),point(path.getTotalLength())]
      })
      return [...document.querySelectorAll("#how .trace-result")].every(result=>{
        const row = document.querySelector('#how .trace-row[data-id="'+result.dataset.id+'"]')
        return paths.some(([from,to])=>Math.abs(from.y-center(row))<3 && Math.abs(to.y-center(result))<3)
      })
    })
    assert.equal(await results.filter({hasText:"Original"}).count(),1)
    assert.equal(await results.filter({hasText:"Decoy"}).count(),3)
    assert.ok((await node("open").innerText()).includes(value))
    return table
  }

  await t.test("The key finds four rows in a shared table. A database copy omits the matches and roles", async ()=>{
    await page.goto(base+"#how")
    await checkLayout(ids)
    const inspector = graph.locator(".flow-inspector")
    const labels = ["Input value","Decoys","Señuelo","Customer table","Shared table","Service"]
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
    assert.ok((await node("open").innerText()).includes("Fictional 508"))
    await editor.fill("")
    assert.equal(await editor.getAttribute("aria-invalid"),"true")
    assert.equal(await editor.getAttribute("aria-describedby"),"graph-error")
    assert.match(await inspector.getByRole("status").filter({hasText:/Enter a value/}).innerText(),/Enter a value/)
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
    await node("record").locator("button").press("Space")
    const table = await checkLookup(value)
    assert.equal(await graph.getByRole("button",{name:/^Fetched row /}).count(),4)
    assert.equal(await graph.getByRole("button",{name:/^Skipped row /}).count(),4)
    assert.equal(await graph.getByRole("button",{name:/ Decoy$/}).count(),3)
    assert.equal(await graph.getByRole("button",{name:/ Original$/}).count(),1)
    assert.equal(await control("Key lookup").getAttribute("aria-pressed"),"true")
    assert.notEqual(await inspector.innerText(),before)
    const original = await results.filter({hasText:"Original"}).getAttribute("data-id")
    const decoy = results.filter({hasText:"Decoy"}).first()
    await decoy.click()
    assert.equal(await decoy.getAttribute("aria-pressed"),"true")
    assert.match(await inspector.innerText(),/\+120255501(73|26|91)/)
    assert.equal(await inspector.getByRole("link",{name:"Try a missing row"}).getAttribute("href"),"./explorer.html#value-rows")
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
    assert.doesNotMatch(await canvas.ariaSnapshot(),/Fetched row|Skipped row|Original|Decoy|Private delivery note/)
    const visible = await graph.innerText()
    assert.ok(visible.includes(reference))
    assert.ok(!visible.includes(value))
    assert.doesNotMatch(visible,/\+1\d{10}/)
    assert.doesNotMatch(visible,/\b[a-f0-9]{64}\b/i)

    await control("Key lookup").click()
    assert.deepEqual(await checkLookup(value),table)
    assert.equal(await results.filter({hasText:"Original"}).getAttribute("data-id"),original)
    await control("Encrypt again").click()
    const next = await compare(value)
    assert.notEqual(next,reference)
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
    assert.equal(await compare(phone),reference)
  })

  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:width>800 ? 950 : 844})
    await page.goto(base)
    await page.evaluate(()=>document.fonts.ready)
    await checkLayout(ids)
    const clipped = await canvas.locator(".flow-step code,.flow-step strong").evaluateAll(nodes=>
      nodes.filter(el=>el.clientHeight<el.scrollHeight || el.clientWidth<el.scrollWidth).map(el=>el.textContent))
    assert.deepEqual(clipped,[],"Clipped graph text at "+width+"px")
    const headline = await page.getByRole("heading",{level:1}).innerText()
    assert.equal(headline.replace(/\s+/g," "), "Give attackers decoys, not data.")
    const start = page.locator("#storage").getByRole("link",{name:"Try it in your browser"})
    assert.ok((await start.boundingBox()).y < page.viewportSize().height)
    assert.equal(await page.getByRole("link",{name:"Read the spec",exact:true}).getAttribute("href"), "./spec/")
    if (shots) await page.screenshot({path:join(shots,"home-"+width+".png"), fullPage:true})
    await control("Key lookup").click()
    const table = await checkLookup(phone)
    if (shots) await graph.screenshot({path:join(shots,"lookup-"+width+".png")})
    await control("Database copy").click()
    await checkLayout(["reference","record"])
    assert.deepEqual(await sharedTable(),table)
    if (shots) await graph.screenshot({path:join(shots,"database-"+width+".png")})
    await control("App flow").click()
    await checkLayout(ids)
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
  for (const fragment of ["use-cases","flow","slots","bytes"]) {
    await page.goto(base+"#"+fragment)
    await page.waitForURL(base+"explorer.html#"+fragment)
    await page.locator("#"+fragment).waitFor()
  }
  for (const fragment of ["benchmarks","workloads","decoy-costs","limits"]) {
    const target=fragment==="limits" ? "faq" : fragment
    for (const from of fragment==="limits" ? ["explorer.html"] : ["","explorer.html"]) {
      await page.goto(base+from+"#"+fragment)
      await page.waitForURL(base+"guides.html#"+target)
      await page.locator("#"+target).waitFor()
    }
  }
  assert.deepEqual(errors,[])
})
