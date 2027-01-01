// Render the share image from a staged homepage. Keep the artboard out of the public bundle.
import { writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"

const output = process.argv[2]
if (!output?.endsWith(".png")) throw Error("Pass a new .png path for the preview")
const root = resolve(process.env.GUIDE_PATH || fileURLToPath(new URL("../dist/",import.meta.url)))
const origin = "https://example.invalid/senuelo/"
const browser = await chromium.launch({channel:"chrome"})
try {
  const viewport = {width:1200,height:630}
  const page = await browser.newPage({viewport,deviceScaleFactor:1,offline:true,reducedMotion:"reduce"})
  await page.route("**/*", route=>{
    const url = new URL(route.request().url())
    if (!url.href.startsWith(origin)) return route.abort()
    if (url.pathname.endsWith(".js")) return route.fulfill({body:"",contentType:"text/javascript"})
    return route.fulfill({path:join(root,url.pathname.slice("/senuelo/".length) || "index.html")})
  })
  await page.goto(origin)
  await page.evaluate(()=>{
    const board = document.createElement("section")
    const copy = document.createElement("div")
    const purpose = document.createElement("p")
    purpose.textContent = document.querySelector(".purpose").firstChild.textContent
    copy.append(document.querySelector(".mast .brand"),document.querySelector(".hero h1"),purpose)
    board.append(copy,document.querySelector(".habitat .pond"))
    document.body.replaceChildren(board)
  })
  await page.addStyleTag({content:`
    section { display:grid; width:1200px; height:630px; padding:0 48px 0 68px;
      grid-template-columns:500px 1fr; align-items:center; background:var(--paper); }
    .brand { width:fit-content; gap:13px; color:var(--ink); font:580 38px/1.2 var(--display); }
    .brand img { width:44px; height:44px; }
    h1 { margin:42px 0 35px; font:550 73px/1.06 var(--display); letter-spacing:-.046em;
      text-wrap:balance; color:var(--ink); }
    p { color:var(--signal); font:470 25px/1.3 var(--display); letter-spacing:-.022em; }
  `})
  await page.evaluate(async()=>{
    await document.fonts.load("550 73px Manrope")
    await document.fonts.ready
    await document.querySelector(".brand img").decode()
    if (!document.fonts.check("550 73px Manrope") || document.querySelectorAll(".pond button").length!==4) {
      throw Error("Expected the local font and four ducks")
    }
  })
  const png = await page.locator("section").screenshot({animations:"disabled"})
  await writeFile(output,png,{flag:"wx"})
} finally {
  await browser.close()
}
