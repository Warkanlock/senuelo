// Each standalone guide needs its own search result and a way back to the shared exercises.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join,resolve} from "node:path"
import test from "node:test"
import {chromium} from "playwright-core"

const root = resolve(process.env.GUIDE_PATH || "dist")
const site = "https://blog.ignaciobrasca.com/senuelo/"
const read = name => readFileSync(join(root,name),"utf8")
const guides = {
  "javascript.html":"javascript", "postgresql-permissions.html":"permissions", "branch-keys.html":"store-keys",
  "separate-databases.html":"independent-stores", "recover-a-key.html":"recovery", "faq.html":"faq"
}

test("Guide bookmarks keep the selected chapter and focus when a deferred script loads late",async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true,viewport:{width:390,height:844}})
  page.setDefaultTimeout(5000)
  const pending = Promise.withResolvers()
  const html = read("guides.html").replace("</body>",'<script defer src="./late.js"></script></body>')
  await page.route("**/*",async route=>{
    const file = new URL(route.request().url()).pathname
    if (file==="/guides.html") return route.fulfill({contentType:"text/html",body:html})
    if (file==="/late.js") {
      await pending.promise
      return route.fulfill({contentType:"text/javascript",body:""})
    }
    return route.fulfill({path:join(root,file)})
  })
  try {
    await page.goto("https://example.invalid/guides.html#rotate-key",{waitUntil:"commit"})
    // Let the guide finish hydrating before the browser resolves the fragment.
    await page.locator(".guide-reader .sample-controls button:enabled").first().waitFor({state:"attached"})
  } finally {
    pending.resolve()
  }
  await page.waitForLoadState()
  await page.locator("#rotate-key:focus").waitFor()
  await page.locator('.guide-topics [href="#maintenance"][aria-current=page]').waitFor({state:"attached"})
  await page.waitForFunction(()=>document.title===document.querySelector("#maintenance h2").textContent+" | Señuelo guides")
})

test("Each guide page describes one chapter and the full guides link to it",()=>{
  const seen = new Set()
  for (const [file,chapter] of Object.entries(guides)) {
    const page = read(file)
    const title = page.match(/<title>([^<]+)<\/title>/)[1]
    const description = page.match(/<meta name="description" content="([^"]+)"/)[1]
    for (const text of [title,description]) {
      assert.ok(!seen.has(text) && !read("guides.html").includes('content="'+text+'"'),file+" repeats "+text)
      seen.add(text)
    }
    assert.equal(page.split('content="'+description+'"').length,4,file)
    assert.ok(page.includes('<link rel="canonical" href="'+site+file+'">'))
    assert.ok(page.includes('<meta property="og:url" content="'+site+file+'">'))
    assert.equal(page.match(/<h1[ >]/g).length,1,file)
    const levels = [...page.matchAll(/<h([1-6])[ >]/g)].map(match=>Number(match[1]))
    assert.deepEqual(levels.slice(0,2),[1,2],file)
    assert.ok(levels.every((level,i)=>i===0 || level<=levels[i-1]+1),file+" skips a heading level")
    assert.deepEqual([...page.matchAll(/<section[^>]* id="([^"]+)"|<section id="([^"]+)"/g)].map(match=>match[1]??match[2]),[chapter])
    assert.ok(read("guides.html").includes('href="./'+file+'"'),"Link to "+file)
  }
})

test("Following the byte bookmark in an open guide reveals the viewer and keeps its sample",async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  const page = await browser.newPage({offline:true})
  page.setDefaultTimeout(5000)
  await page.route("**/*",route=>route.fulfill({path:join(root,new URL(route.request().url()).pathname)}))
  const url = "https://example.invalid/guides.html"
  await page.goto(url+"#benchmarks")
  await page.locator("#benchmarks:focus").waitFor()
  await page.goto(url+"#bytes")
  await page.locator("#bytes:focus").getByRole("slider").waitFor()
  const reference = page.locator("#storage .sample-controls code")
  const saved = await reference.innerText()
  await page.goBack()
  await page.locator("#benchmarks:focus").waitFor()
  await page.goForward()
  await page.locator("#bytes:focus").getByRole("slider").waitFor()
  assert.equal(await reference.innerText(),saved)
})

test("Guide pages hydrate, show their chapter and send fragments to the full guides",async t=>{
  const browser = await chromium.launch({channel:"chrome"})
  t.after(()=>browser.close())
  await Promise.all(Object.entries(guides).map(async ([file,chapter])=>{
    const page = await browser.newPage({offline:true,viewport:{width:390,height:844}})
    const errors = []
    page.on("pageerror",error=>errors.push(error.message))
    page.on("console",message=>message.type()==="error" && errors.push(message.text()))
    await page.route("**/*",route=>route.fulfill({path:join(root,new URL(route.request().url()).pathname)}))
    await page.goto("https://example.invalid/"+file)
    await page.locator("#"+chapter).waitFor()
    if (chapter==="store-keys") {
      await page.getByRole("button",{name:"Run the misrouted job"}).press("Enter")
      await page.getByRole("button",{name:"Check the branch and retry"}).press("Enter")
      await page.getByRole("heading",{level:2,name:"Check the other routes"}).waitFor()
    }
    const title = await page.title()
    await page.getByRole("button",{name:/^All guides/}).click()
    assert.equal(await page.locator(".guide-topics [aria-current=page]").getAttribute("href"),"./"+file)
    await page.locator('.guide-topics a[href="#start"]').click()
    await page.locator("#start").waitFor()
    assert.equal(page.url(),"https://example.invalid/guides.html#start")
    await page.goBack()
    await page.locator("#"+chapter).waitFor()
    assert.equal(await page.title(),title)
    await page.keyboard.press("Tab")
    await page.locator(".skip").press("Enter")
    assert.equal(page.url(),"https://example.invalid/"+file)
    await page.locator("#main:focus").waitFor()
    await page.keyboard.press("/")
    const search = page.getByRole("searchbox",{name:"Find a guide"})
    await search.fill("rotate key")
    await search.press("Enter")
    await page.locator("#rotate-key:focus").waitFor()
    assert.equal(page.url(),"https://example.invalid/guides.html#rotate-key")
    const headings = page.locator("#"+chapter+" :is(h1,h2,h3,h4,h5,h6)")
    assert.deepEqual(await headings.evaluateAll(nodes=>nodes.slice(0,2).map(node=>node.tagName)),["H2","H3"],chapter)
    assert.deepEqual(errors,[],file)
  }))
})
