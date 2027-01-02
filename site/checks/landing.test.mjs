import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdirSync,readFileSync} from "node:fs"
import {join,resolve} from "node:path"
import {after,before,test} from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const shots = process.env.SCREENSHOT_PATH
const base = "https://example.invalid/senuelo/"
const original = "alerts@example.org"
const decoys = ["lee@example.net","jobs@example.com","info@cove.example"]
const languages = ["JavaScript","Python","Rust","Shell","C","SQLite","PostgreSQL"]
let browser

before(async ()=>{
  if (shots) mkdirSync(shots,{recursive:true})
  browser = await chromium.launch({channel:"chrome"})
})
after(async ()=>browser?.close())

async function open(t,options={},init) {
  const page = await browser.newPage({offline:true,reducedMotion:"reduce",viewport:{width:1440,height:900},...options})
  const errors = []
  page.setDefaultTimeout(6000)
  page.on("pageerror",error=>errors.push(error.message))
  page.on("console",log=>{ if (log.type()==="error") errors.push(log.text()) })
  await page.route("**/*",route=>{
    const url = new URL(route.request().url())
    if (!url.href.startsWith(base) || url.searchParams.has("email")) {
      errors.push(url.href)
      return route.abort()
    }
    return route.fulfill({path:join(root,url.pathname.slice("/senuelo/".length) || "index.html")})
  })
  t.after(async ()=>{
    await page.close()
    assert.deepEqual(errors,[])
  })
  if (init) await page.addInitScript(init)
  await page.goto(base)
  if (options.javaScriptEnabled!==false) {
    await page.evaluate(()=>document.fonts.ready)
    await page.locator("#sample-email:enabled").waitFor()
  }
  return page
}

async function fits(page,context) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),context)
}

test("A database row retains its bytes, ID and position when the app reads the sample", async t=>{
  const page = await open(t)
  const database = page.locator(".db-rows")
  const rows = database.locator(".db-row")
  const map = page.locator(".map-rows button")
  assert.equal(await rows.count(),4)
  assert.equal(await map.count(),4)
  assert.equal(await database.locator("[data-original],.row-address").count(),0)
  const reference = page.locator(".record-ref")
  await reference.locator("summary").click()
  const full = await reference.locator(":scope > code").innerText()
  assert.match(full,/^[a-f0-9]{64}$/)
  assert.equal(await page.locator(".map-source code").innerText(),full.slice(0,8)+"…"+full.slice(-8))
  await reference.locator("summary").click()
  const contents = []
  for (let i=0;i<4;i++) {
    const row = rows.nth(i)
    await row.press("Enter")
    assert.equal(await row.getAttribute("aria-expanded"),"true")
    assert.equal(await map.nth(i).getAttribute("aria-pressed"),"true")
    const detail = page.locator("#row-"+i)
    await detail.getByText("View all 328 bytes").click()
    const pair = await detail.locator("dd").allInnerTexts()
    assert.match(pair[0],/^[a-f0-9]{64}$/)
    assert.match(pair[1],/^[a-f0-9]{592}$/)
    assert.ok((await row.innerText()).includes(pair[0].slice(0,8)))
    assert.ok((await row.innerText()).includes(pair[1].slice(0,24)))
    assert.ok((await map.nth(i).innerText()).includes(pair[0].slice(0,8)))
    assert.ok((await map.nth(i).innerText()).includes(pair[1].slice(0,10)))
    contents.push(pair)
  }
  assert.equal(new Set(contents.flat()).size,8)
  for (const addr of [original,...decoys]) assert.ok(!(await database.ariaSnapshot()).includes(addr))
  const read = page.getByRole("button",{name:"Read with app key"})
  await read.press("Space")
  assert.equal(await page.locator(".email-result code").innerText(),original)
  assert.equal(await database.locator("[data-original] .row-address code").innerText(),original)
  assert.deepEqual((await database.locator(".row-address code").allInnerTexts()).sort(),[original,...decoys].sort())
  assert.deepEqual((await database.locator("strong").allInnerTexts()).sort(),["Decoy","Decoy","Decoy","Original"])
  for (let i=0;i<4;i++) {
    await map.nth(i).press("Enter")
    const address = await rows.nth(i).locator(".row-address code").innerText()
    assert.equal(await page.locator(".map-selection code").innerText(),address)
    assert.equal(await map.nth(i).locator("strong").innerText(),address===original ? "Original" : "Decoy")
    await page.getByRole("link",{name:"Inspect row "+(i+1)+" in the demo"}).click()
    const detail = page.locator("#row-"+i)
    await detail.locator("details[open] dd").last().waitFor()
    assert.ok(await detail.evaluate(el=>el===document.activeElement))
    assert.deepEqual(await detail.locator("dd").allInnerTexts(),contents[i])
  }
  await page.getByRole("button",{name:"Hide row labels"}).click()
  assert.equal(await page.locator(".email-result,.row-address,.map-rows strong").count(),0)
  assert.equal(await reference.locator(":scope > code").textContent(),full)
  await page.getByRole("button",{name:"Reveal row labels"}).click()
  assert.equal(await page.locator(".email-result code").innerText(),original)
})

test("Edits clear the old result and never enter a request, browser storage or copied example",async t=>{
  const page = await open(t)
  const email = page.getByLabel("Sample email",{exact:true})
  const ref = page.locator(".record-ref > code")
  const first = await ref.textContent()
  const requests = []
  page.on("request",r=>requests.push(r.url()))
  await page.getByRole("button",{name:"Encrypt",exact:true}).click()
  assert.notEqual(await ref.textContent(),first)
  for (const value of ["visitor+mail@example.org",decoys[0]]) {
    await email.fill(value)
    assert.equal(await page.locator(".db-rows,.map-rows,.record-ref,.email-result").count(),0)
    await email.press("Enter")
    await page.getByRole("button",{name:"Read with app key"}).click()
    assert.equal(await page.locator(".email-result code").innerText(),value)
    assert.equal(await page.locator("[data-original] .row-address code").innerText(),value)
    assert.equal(new Set(await page.locator(".row-address code").allInnerTexts()).size,4)
    assert.ok(!(await page.locator("#start").innerText()).includes("visitor+mail"))
  }
  const limit = "test@"+["a","b","c","d"].map((ch,i)=>ch.repeat(i===3 ? 61 : 60)).join(".")+".org"
  assert.equal(limit.length,253)
  await email.fill(limit)
  await email.press("Enter")
  await page.getByRole("button",{name:"Read with app key"}).click()
  assert.equal(await page.locator(".email-result code").innerText(),limit)
  for (const text of ["","no-at-sign","x"+limit]) {
    await email.fill(text)
    await page.getByRole("button",{name:"Encrypt",exact:true}).click()
    assert.equal(await email.getAttribute("aria-invalid"),"true")
    assert.ok(await email.evaluate(el=>document.activeElement===el))
    assert.match(await page.getByRole("alert").innerText(),/sample email|too long/)
    assert.equal(await page.locator(".email-result,.db-row").count(),0)
  }
  await page.getByRole("button",{name:"Reset sample"}).click()
  assert.equal(await email.inputValue(),original)
  assert.equal(await email.getAttribute("aria-invalid"),"false")
  assert.equal(await page.locator(".db-row").count(),4)
  assert.deepEqual(requests,[])
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  assert.equal(page.url(),base)
})

test("The sample can restart after the browser fails to supply randomness",async t=>{
  const page = await open(t,{},()=>{ crypto.getRandomValues=()=>{throw Error("unavailable")} })
  assert.match(await page.getByRole("alert").innerText(),/encrypt the sample/)
  assert.equal(await page.locator(".db-rows").count(),0)
  await page.evaluate(()=>{ delete crypto.getRandomValues })
  await page.getByRole("button",{name:"Reset sample"}).click()
  await page.getByRole("button",{name:"Read with app key"}).click()
  assert.equal(await page.locator(".email-result code").innerText(),original)
})

test("Each language copies the downloadable email example, with a runnable JavaScript quickstart",async t=>{
  const page = await open(t,{},()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}})
  })
  const form = page.locator("#start")
  const copy = form.locator(".example-copy button")
  const panel = form.getByRole("tabpanel")
  await page.getByRole("link",{name:"Get started"}).click()
  await page.waitForURL(base+"#start")
  assert.deepEqual(await form.getByRole("tab").allInnerTexts(),languages)
  await page.getByLabel("Sample email",{exact:true}).fill("private@example.org")
  assert.equal(await copy.innerText(),"Copy commands")
  assert.match(await panel.locator(".prerequisites").innerText(),/Bash or Zsh/)
  await copy.click()
  const command = await page.evaluate(()=>window.copied)
  assert.equal(command,await panel.locator("pre").textContent())
  assert.ok(readFileSync("../README.md","utf8").includes(command))
  const js = await panel.locator("pre code").textContent()
  assert.equal(execFileSync(process.execPath,["--input-type=module"],{cwd:root,input:js,encoding:"utf8"}).trim(),original)
  await form.getByRole("button",{name:"Show JavaScript only"}).click()
  assert.equal(await copy.innerText(),"Copy JavaScript")
  assert.match(await panel.locator(".prerequisites").innerText(),/sample_alert_rows\.mjs.*senuelo\.mjs.*node sample_alert_rows\.mjs/)
  assert.doesNotMatch(await panel.innerText(),/Bash|Zsh|curl/)
  await form.getByRole("button",{name:"Show terminal commands"}).click()
  assert.equal(await copy.innerText(),"Copy commands")
  assert.match(await panel.locator(".prerequisites").innerText(),/Bash or Zsh/)
  await form.getByRole("button",{name:"Show JavaScript only"}).click()
  for (const lang of languages) {
    await form.getByRole("tab",{name:lang,exact:true}).click()
    const link = panel.locator('a[download^="sample_alert"]')
    await link.waitFor()
    const [download] = await Promise.all([page.waitForEvent("download"),link.click()])
    assert.equal(download.suggestedFilename(),await link.getAttribute("download"))
    const file = readFileSync(await download.path(),"utf8")
    await copy.click()
    assert.equal(await page.evaluate(()=>window.copied),file)
    assert.equal(await panel.locator(".sample-source pre code").textContent(),file)
    assert.ok(file.includes(original) && decoys.every(addr=>file.includes(addr)))
    assert.ok(!file.includes("private@example.org"))
    assert.ok((await panel.locator("samp b").textContent()).endsWith(original))
    assert.equal(await page.locator(".example-copy [role=status]").innerText(),"Copied")
  }
  await page.reload()
  await form.getByRole("tab",{name:"PostgreSQL",selected:true}).waitFor()
  assert.equal(await page.locator("#sample-email").inputValue(),original)
  await page.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error("Denied"))})
  await copy.click()
  await page.locator(".example-copy").getByText("Use the copy shortcut").waitFor()
  await page.waitForFunction(()=>getSelection()?.toString().length>0)
  // Browsers may omit the final newline when serializing a selection as text.
  const range = await page.evaluate(()=>getSelection().getRangeAt(0).cloneContents().textContent)
  assert.equal(range,await panel.locator(".sample-source pre").textContent())
})

test("Snippet copy text stays readable on hover, including clipboard feedback",async t=>{
  const page = await open(t,{},()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async()=>{}}})
  })
  await page.locator("#start").getByRole("tab",{name:"Python"}).click()
  const copy = page.locator("#start .snippet button[data-slot]").first()
  for (const status of ["Copy","Copied","Use the copy shortcut"]) {
    if (status==="Use the copy shortcut") await page.evaluate(()=>{
      navigator.clipboard.writeText=()=>Promise.reject(new Error("Denied"))
    })
    if (status!=="Copy") await copy.click()
    await copy.getByText(status,{exact:true}).waitFor()
    await copy.hover()
    const contrast = await copy.evaluate(button=>{
      function luminance(rgb) {
        const [r,g,b] = rgb.match(/\d+/g).map(n=>n/255).map(c=>c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
        return .2126*r+.7152*g+.0722*b
      }
      const style = getComputedStyle(button)
      const [dark,light] = [luminance(style.color),luminance(style.backgroundColor)].sort((a,b)=>a-b)
      return (light+.05)/(dark+.05)
    })
    assert.ok(contrast>=4.5,status+" contrast was "+contrast)
  }
})

test("The page and the expanded inspector fit phones, tablets, desktop and double text",async t=>{
  const page = await open(t,{hasTouch:true})
  for (const [width,height] of [[1440,900],[1024,768],[768,1024],[390,844],[320,660]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>scrollTo(0,0))
    assert.equal(await page.locator("h1").innerText(),"Encrypt database fields with decoys.")
    if (width===1440 || width===390) {
      const read = await page.getByRole("button",{name:"Read with app key"}).boundingBox()
      assert.ok(read.y+read.height<=height,"Read action at "+width)
    }
    if (shots) {
      await page.screenshot({path:join(shots,"hero-"+width+".png")})
      await page.screenshot({path:join(shots,"home-"+width+".png"),fullPage:true})
    }
    if (width<800) {
      const toggle = page.getByRole("button",{name:"Open menu"})
      await toggle.tap()
      const dialog = page.getByRole("dialog",{name:"Navigation"})
      await dialog.getByRole("link",{name:"Señuelo"}).press("Shift+Tab")
      assert.ok(await dialog.getByRole("link",{name:"GitHub"}).evaluate(el=>document.activeElement===el))
      await page.keyboard.press("Escape")
      assert.ok(await toggle.evaluate(el=>document.activeElement===el))
    }
    await page.locator(".raw-row summary").tap()
    await page.getByRole("button",{name:"Read with app key"}).tap()
    await fits(page,"Opened "+width)
    await page.getByRole("button",{name:"Show encrypted rows"}).tap()
    await page.locator(".raw-row summary").tap()
    await page.getByRole("link",{name:"Get started"}).tap()
    assert.ok(await page.locator(".sample-source pre").evaluate(el=>el.scrollHeight<=el.clientHeight+1),"Full JavaScript example at "+width)
    if (width===1440) {
      const tops = await page.locator("#access a").evaluateAll(links=>links.map(a=>a.getBoundingClientRect().top))
      assert.equal(new Set(tops).size,1)
    }
    for (const lang of languages) {
      await page.getByRole("tab",{name:lang,exact:true}).tap()
      await fits(page,lang+" at "+width)
    }
    await page.getByRole("tab",{name:"JavaScript"}).tap()
    await page.locator("#limits details").evaluateAll(items=>items.forEach(item=>{item.open=true}))
    await fits(page,"Questions "+width)
  }
  await page.addStyleTag({content:":root {font-size:200%}"})
  await page.emulateMedia({forcedColors:"active"})
  await page.locator(".raw-row summary").tap()
  await page.getByRole("button",{name:"Read with app key"}).tap()
  await fits(page,"320px at double text size")
  await page.locator(".db-row").first().press("Enter")
  assert.equal(await page.locator(".map-rows button").first().getAttribute("aria-pressed"),"true")
})

test("The explanation, example and guide links work without scripts",async t=>{
  const page = await open(t,{javaScriptEnabled:false,viewport:{width:320,height:660}})
  assert.equal(await page.locator(".language-bar:visible,.email-entry button:visible").count(),0)
  assert.match(await page.locator("#demo").innerText(),/four encrypted rows/)
  await page.getByRole("link",{name:"Get started"}).click()
  assert.ok((await page.locator("#start pre").innerText()).includes(original))
  await page.getByRole("link",{name:/All seven examples/}).waitFor()
  assert.equal(await page.locator("#access").getByRole("link",{name:"Field explorer"}).getAttribute("href"),"./lab.html")
  await fits(page,"Static phone page")
})

test("Bookmarked jobs and key lookups open the corresponding field explorer controls",async t=>{
  const page = await open(t)
  for (const fragment of ["#when","#case-supplier","#key-lookup"]) {
    await page.goto(base+fragment,{waitUntil:"commit"})
    await page.waitForURL(base+"lab.html"+fragment)
    await page.locator(fragment).waitFor()
    if (fragment==="#case-supplier") assert.equal(await page.locator("#when select").inputValue(),"supplier")
  }
})
