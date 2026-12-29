// Verify the staged download, source selection and clipboard without touching the system clipboard.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join, resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const read = path => readFileSync(path,"utf8")
const docs = [read("../README.md"), read("../docs/wiki/Examples.md")]

test("All seven examples share source and commands with the README and wiki", async t=>{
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
  await page.goto(origin+"/index.html#start-python")
  const start=page.locator("#start")
  const button=name=>start.getByRole("button",{name,exact:true})
  const active=name=>start.getByRole("tabpanel",{name,exact:true}).waitFor()
  await active("Python")
  await button("Previous example").click()
  for(const [name,lang,fence] of [
    ["JavaScript","javascript","js"], ["Python","python","python"], ["Rust","rust","rust"],
    ["Shell","bash","sh"], ["C","c","c"], ["SQLite","rust","rust"], ["PostgreSQL","rust","rust"]
  ]) {
    await active(name)
    assert.equal(new URL(page.url()).hash,"#start-"+name.toLowerCase())
    for (const [area,syntax,tag] of [["sample-source",lang,fence],["run-example","bash","sh"]]) {
      const snippet=start.locator("."+area+" .snippet")
      const code=snippet.locator("code.language-"+syntax)
      const source=await code.textContent()
      assert.ok(await code.locator("span").count()>0,name+" has no syntax tokens")
      for (const doc of docs) {
        assert.ok(doc.includes("```"+tag+"\n"+source.trimEnd()+"\n```"),name+" differs from Markdown in "+area)
      }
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
