// Verify the staged download, source selection and clipboard without touching the system clipboard.
import {execFileSync} from "node:child_process"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const read = path => readFileSync(path,"utf8")
const docs = [read("../README.md"), read("../docs/wiki/Examples.md")]

test("The README and wiki still reproduce the checked-in programs and adapter reads",()=>{
  for (const [lang,path] of [
    ["js","example.mjs"],["python","../bindings/python/pickup.py"],["rust","../crates/senuelo/examples/pickup_phone.rs"],
    ["sh","../cmd/senuelo/examples/pickup.sh"],["c","../crates/senuelo-ffi/examples/pickup.c"],
    ["rust","../crates/senuelo-sqlite/examples/quickstart.rs"],["rust","../crates/senuelo-postgres/examples/billing.rs"]
  ]) {
    const program=read(path).trimEnd()
    const excerpt=program.match(/^    let (?:mut )?read = db[\s\S]*?^    read\.commit\(\)\?;/m)
    const code=excerpt ? excerpt[0].replace(/^    /gm,"") : program
    for(const doc of docs) assert.ok(doc.includes("```"+lang+"\n"+code+"\n```"),path)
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
})

test("Changing the use case updates every file across the landing page and guides",async t=>{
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
    const link=panel.locator('a[download^="sample_"]')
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
  await page.goto(origin+"/index.html#demo")
  for (const row of ["supplier","integration","alert","member","deploy","order"]) {
    await page.locator(".case-picker select:enabled").selectOption(row)
    const value=await page.locator("#demo-value").inputValue()
    const context=await page.locator("#tip-rows samp").textContent()
    const decoys=await page.locator(".demo-decoys code").allTextContents()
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
    await page.locator("header").getByRole("link",{name:"Try the demo"}).click()
    await page.locator(".case-picker select:enabled").waitFor()
    assert.equal(await page.locator("#demo-value").inputValue(),edited)
  }
})
