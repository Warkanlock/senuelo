import { inspectDecoys } from "./pond.mjs"
// Verify the staged download, source selection and clipboard without touching the system clipboard.
import {execFileSync} from "node:child_process"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const read = path => readFileSync(path,"utf8")

test("The README sends each reader to the checked program or transaction in Examples",()=>{
  const readme = read("../README.md")
  const examples = read("../docs/wiki/Examples.md")
  for (const [heading,lang,path] of [
    ["JavaScript","js","example.mjs"],["Python","python","../bindings/python/pickup.py"],
    ["Rust","rust","../crates/senuelo/examples/pickup_phone.rs"],["Shell","sh","../cmd/senuelo/examples/pickup.sh"],
    ["C","c","../crates/senuelo-ffi/examples/pickup.c"],
    ["SQLite","rust","../crates/senuelo-sqlite/examples/quickstart.rs"],
    ["PostgreSQL","rust","../crates/senuelo-postgres/examples/billing.rs"]
  ]) {
    let code = read(path)
    if (heading==="SQLite" || heading==="PostgreSQL") {
      const excerpt=code.match(/^    let (?:mut )?read = db[\s\S]*?^    read\.commit\(\)\?;\n/m)
      assert.ok(excerpt,"Missing transaction in "+path)
      code=excerpt[0].replace(/^    /gm,"")
    }
    const block = "```"+lang+"\n"+code+"```"
    const section = examples.split("\n## "+heading+"\n")[1]?.split("\n## ")[0]
    assert.ok(section?.includes(block),path)
    assert.ok(readme.includes("](docs/wiki/Examples.md#"+heading.toLowerCase()+")"),heading)
    assert.ok(!readme.includes(block),"Duplicate example in README for "+heading)
  }
})

test("A late clipboard response belongs only to the source that was copied",async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true})
  await page.route("**/*",route=>route.fulfill({path:join(root,new URL(route.request().url()).pathname)}))
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:()=> {
      window.pending = Promise.withResolvers()
      return window.pending.promise
    }}})
  })
  await page.goto("https://example.invalid/index.html#start")
  const snippet = page.locator("#start .snippet").first()
  for (const outcome of ["resolve","reject"]) {
    await page.getByRole("button",{name:/Copy commands/}).click()
    await snippet.getByRole("button",{name:"Show JavaScript only"}).click()
    await page.evaluate(async outcome=>{
      window.pending[outcome]()
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },outcome)
    assert.doesNotMatch(await page.locator(".example-copy").innerText(),/Copied|Use the copy shortcut/)
    assert.equal(await page.evaluate(()=>getSelection().toString()),"")
    await snippet.getByRole("button",{name:"Show terminal commands"}).click()
  }
})

test("All seven interfaces copy and download the current example", async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true,reducedMotion:"reduce"})
  page.setDefaultTimeout(8000)
  const origin = "https://example.invalid"
  await page.route("**/*", route=>{
    const url = new URL(route.request().url())
    if (url.origin!==origin) return route.abort()
    return route.fulfill({path:join(root,url.pathname)})
  })
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}})
  })
  await page.clock.install()
  await page.goto(origin+"/index.html#start-python",{waitUntil:"commit"})
  await page.waitForURL(origin+"/guides.html#start-python")
  const start=page.locator("#start #packed-examples")
  const button=name=>start.getByRole("button",{name,exact:true})
  const active=name=>start.getByRole("tabpanel",{name,exact:true}).waitFor()
  await active("Python")
  await button("Previous example").click()
  for(const [name,lang,operation] of [
    ["JavaScript","javascript","sealV2("], ["Python","python",".seal_v2("], ["Rust","rust",".seal_v2("],
    ["Shell","bash","senuelo seal-v2 "], ["C","c","senuelo_v2_seal("],
    ["SQLite","rust","v2::resolve("], ["PostgreSQL","rust","v2::resolve("]
  ]) {
    await active(name)
    assert.equal(new URL(page.url()).hash,"#start-"+name.toLowerCase())
    const link=start.locator('a[download^="sample_order"]')
    const filename=await link.getAttribute("download")
    const downloaded=await link.evaluate(async a=>(await fetch(a.href)).text())
    for (const [area,syntax] of [["sample-source",lang],["run-example","bash"]]) {
      const snippet=start.locator("."+area+" .snippet")
      const code=snippet.locator("code.language-"+syntax)
      const source=await code.textContent()
      if (area==="sample-source") assert.ok(source.includes(operation),name+" must use the configurable format")
      assert.ok(await code.locator("span").count()>0,name+" has no syntax tokens")
      if (area==="sample-source") {
        assert.equal(downloaded,source)
        assert.ok(source.includes("tenant/7/order/84/pickup-phone") && source.includes("+12025550142"))
      } else assert.ok(source.includes(filename.replace(/\.rs$/,"")),name+" command must run the download")
      await snippet.getByRole("button").click()
      await snippet.getByText("Copied",{exact:true}).waitFor()
      assert.equal(await page.evaluate(()=>window.copied),source)
    }
    await button("Next example").click()
  }
  await active("JavaScript")
  await button("Play examples").click()
  await button("Pause examples").waitFor()
  await page.clock.fastForward(9500)
  await active("Python")
  await button("Pause examples").click()
  await page.clock.fastForward(10000)
  await active("Python")
  // Previewing another interface must not replace the last manual choice.
  await page.reload()
  await active("JavaScript")
  await button("Play examples").click()
  await page.locator("#examples").getByRole("tab",{name:"Rust"}).click()
  await page.clock.fastForward(10000)
  await active("Rust")
  await button("Play examples").waitFor()
})

test("Changing the use case updates every file across the field explorer and guides",async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true,reducedMotion:"reduce",viewport:{width:390,height:844}})
  page.setDefaultTimeout(6000)
  const origin = "https://example.invalid"
  await page.route("**/*", route=>{
    const url = new URL(route.request().url())
    if (url.origin!==origin) return route.abort()
    return route.fulfill({path:join(root,url.pathname.endsWith("/")?"index.html":url.pathname)})
  })
  const install=page.locator("#start")
  const packed=page.locator("#packed-examples")
  const interfaces=["JavaScript","Python","Rust","CLI","C","SQLite","PostgreSQL"]
  const edited="private-test-$(echo edited)"
  async function check(scope,language,context,value,decoys) {
    await scope.getByRole("tab",{name:language,exact:true}).click()
    const panel=scope.getByRole("tabpanel")
    if (scope===install) {
      assert.match(await panel.innerText(), language==="JavaScript" ? /separate encrypted rows/ : /one packed record/)
    }
    const link=panel.locator('a[download^="sample_"]')
    if (language==="JavaScript" && scope===install) {
      await panel.getByRole("button",{name:"Show JavaScript only"}).click()
    }
    const source=await panel.locator(".sample-source pre code").textContent()
    assert.equal(await link.evaluate(async a=>(await fetch(a.href)).text()),source)
    assert.equal(await link.getAttribute("download"),await panel.locator(".sample-source .snippet > div > span").first().textContent())
    assert.ok(source.includes(context) && source.includes(value),language)
    for(const d of decoys) assert.ok(source.includes(d),language+" missing "+d)
    assert.ok(!(await panel.innerText()).includes(edited))
    assert.ok((await panel.locator("samp b").textContent()).endsWith(value))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if (language==="JavaScript") {
      assert.equal(execFileSync(process.execPath,["--input-type=module"],{cwd:root,input:source,encoding:"utf8"}).trim(),value)
    }
    return source
  }
  await page.goto(origin+"/lab.html#demo")
  for (const row of ["supplier","integration","alert","member","deploy","order"]) {
    await page.locator(".case-picker select:enabled").selectOption(row)
    const value=await page.locator("#demo-value").inputValue()
    const context=await page.locator("#tip-rows samp").textContent()
    const decoys=await inspectDecoys(page)
    await page.locator("#demo-value").fill(edited)
    const expected=new Map()
    for(const name of interfaces) expected.set(name,await check(install,name,context,value,decoys))
    await install.getByRole("link",{name:"PostgreSQL guide"}).click()
    await page.waitForURL("**/guides.html#start-postgresql")
    await packed.locator('a[download="sample_'+row+'_postgresql.rs"]').waitFor()
    for(const name of interfaces) {
      const program=await check(packed,name==="CLI"?"Shell":name,context,value,decoys)
      if(name!=="JavaScript") assert.equal(program,expected.get(name))
    }
    await page.locator("header").getByRole("link",{name:"Field explorer"}).click()
    await page.locator(".case-picker select:enabled").waitFor()
    assert.equal(await page.locator("#demo-value").inputValue(),edited)
  }
})

for(const width of [1440,390]) test("The interface follows a use case across pages and history at "+width+"px",async t=>{
  const browser=await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,reducedMotion:"reduce",viewport:{width,height:844}})
  page.setDefaultTimeout(6000)
  const origin="https://example.invalid"
  const errors=[]
  page.on("pageerror",error=>errors.push(error.message))
  await page.route("**/*",route=>{
    const url=new URL(route.request().url())
    if (url.origin!==origin) return route.abort()
    return route.fulfill({path:join(root,url.pathname.endsWith("/")?"index.html":url.pathname)})
  })
  const tab=(section,name)=>page.locator(section).getByRole("tab",{name,exact:true})
  const active=async(section,name)=>{
    await page.locator(section).getByRole("tabpanel",{name,exact:true}).waitFor()
    assert.equal(await tab(section,name).getAttribute("aria-selected"),"true")
  }
  const guide=async(name)=>{
    await active("#examples",name)
    const comparison=page.locator("#start details.practice")
    if(await comparison.getAttribute("open")===null) await comparison.locator("summary").click()
    await active("#packed-examples",name==="CLI" ? "Shell" : name==="In place" ? "Rust" : name)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.goto(origin+"/lab.html#demo")
  await page.locator(".case-picker select:enabled").selectOption("supplier")
  const reference=await page.locator("#demo .film-source dd code").first().innerText()
  await tab("#start","JavaScript").press("ArrowRight")
  await active("#start","Python")
  await page.reload()
  await active("#start","Python")
  assert.equal(await page.locator("#demo .film-source dd code").first().innerText(),reference)
  await page.locator("#start").getByRole("link",{name:"Integration guides"}).click()
  await guide("Python")
  await page.reload()
  await guide("Python")
  assert.equal(await page.locator("#start .sample-controls code").innerText(),reference)
  await tab("#examples","SQLite").click()
  await guide("SQLite")
  await tab("#packed-examples","C").click()
  await guide("C")
  await page.locator("header").getByRole("link",{name:"Field explorer"}).click()
  await active("#start","C")
  await page.reload()
  await active("#start","C")
  assert.equal(await page.locator("#demo-value").inputValue(),"ACCT-4827")
  assert.equal(await page.locator("#demo .film-source dd code").first().innerText(),reference)

  // Back to a previously visited #start-c must not undo the newer selection.
  await tab("#start","Python").click()
  await page.goBack()
  await guide("Python")
  assert.equal(new URL(page.url()).hash,"#start-python")
  await page.goForward()
  await active("#start","Python")
  await page.locator(".case-picker select").selectOption("integration")
  await page.locator("#demo").getByRole("link",{name:"Continue in guides"}).click()
  await page.waitForURL("**/guides.html#flow")
  await page.goto(origin+"/guides.html#packed-examples")
  await guide("Python")
  assert.equal(await page.locator("#examples samp b").first().innerText(),"rot_8Kp2mQ")

  // A new language bookmark wins. In-place writes use Rust on the landing page.
  await page.goto(origin+"/guides.html#start-shell")
  await guide("CLI")
  await tab("#examples","In place").click()
  await page.reload()
  await guide("In place")
  await page.locator("header").getByRole("link",{name:"Field explorer"}).click()
  await active("#start","Rust")
  await page.locator("#start").getByRole("link",{name:"Integration guides"}).click()
  await guide("In place")
  await tab("#examples","PostgreSQL").click()
  await page.locator("#start").getByRole("button",{name:"Reset sample"}).click()
  await page.reload()
  await guide("PostgreSQL")
  assert.equal(await page.locator("#examples samp b").first().innerText(),"+12025550142")
  await tab("#examples","JavaScript").click()
  await page.locator("header").getByRole("link",{name:"Field explorer"}).click()
  await active("#start","JavaScript")
  await page.locator(".case-picker select:enabled").waitFor()
  assert.equal(await page.locator("#demo-value").inputValue(),"+12025550142")
  assert.equal(await page.evaluate(()=>localStorage.length),0)
  assert.deepEqual(errors,[])
})

test("Guide-first selection, invalid preferences and denied storage",async t=>{
  const browser=await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,reducedMotion:"reduce"})
  page.setDefaultTimeout(6000)
  const origin="https://example.invalid"
  const errors=[]
  page.on("pageerror",error=>errors.push(error.message))
  await page.route("**/*",route=>{
    const url=new URL(route.request().url())
    if (url.origin!==origin) return route.abort()
    return route.fulfill({path:join(root,url.pathname.endsWith("/")?"index.html":url.pathname)})
  })
  await page.goto(origin+"/guides.html#start")
  await page.locator("#examples").getByRole("tab",{name:"Python"}).click()
  await page.locator("header").getByRole("link",{name:"Field explorer"}).click()
  await page.locator('#start a[download="sample_order.py"]').waitFor()
  assert.equal(await page.locator("#demo-value").inputValue(),"+12025550142")
  await page.evaluate(()=>sessionStorage.setItem("senuelo.examples.interface","missing"))
  await page.reload()
  await page.locator('#start a[download="sample_order_rows.mjs"]').waitFor()
  await page.addInitScript(()=>{
    Object.defineProperty(window,"sessionStorage",{get(){throw new Error("Storage unavailable")}})
  })
  await page.goto(origin+"/guides.html#start-python")
  const examples=page.locator("#examples")
  await examples.getByRole("tabpanel",{name:"Python"}).waitFor()
  await examples.getByRole("tab",{name:"Rust"}).click()
  await examples.getByRole("tabpanel",{name:"Rust"}).waitFor()
  await page.locator("#packed-examples").getByRole("tabpanel",{name:"Rust"}).waitFor()
  assert.deepEqual(errors,[])
})
