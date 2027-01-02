// Render the social preview from a staged homepage. Keep the artboard out of the public bundle.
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
    return route.fulfill({path:join(root,url.pathname.slice("/senuelo/".length) || "index.html")})
  })
  await page.goto(origin)
  await page.locator("#demo .db-row").last().waitFor()
  await page.evaluate(()=>{
    const board = document.createElement("div")
    board.className = "landing cover"
    const copy = document.createElement("div")
    copy.append(document.querySelector(".mast .brand"),document.querySelector(".hero h1"))
    board.append(copy,document.querySelector("#demo"))
    document.body.replaceChildren(board)
  })
  await page.addStyleTag({content:`
    .cover { display:grid; width:1200px; height:630px; padding:0 52px 0 60px;
      grid-template-columns:1fr 542px; gap:38px; align-items:center; background:var(--paper); }
    .cover .brand { width:fit-content; gap:13px; font-size:36px; }
    .cover .brand img { width:46px; height:46px; }
    .cover h1 { margin:36px 0 16px; font-size:68px; line-height:1.07; }
  `})
  await page.evaluate(async()=>{
    await document.fonts.ready
    await document.querySelector(".brand img").decode()
    if (!document.fonts.check("600 68px Manrope") || document.querySelectorAll(".db-row").length!==4 ||
        document.querySelector(".email-result") || document.querySelector("#sample-email").value!=="alerts@example.org") {
      throw Error("Expected the local font, sample email and four encrypted rows")
    }
  })
  const png = await page.locator(".cover").screenshot({animations:"disabled"})
  await writeFile(output,png,{flag:"wx"})
} finally {
  await browser.close()
}
