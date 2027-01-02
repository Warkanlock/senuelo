import assert from "node:assert/strict"
import { globSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import test from "node:test"
import { marked } from "marked"

const pages = "https://blog.ignaciobrasca.com/senuelo/"
const output = resolve(process.env.GUIDE_PATH || "dist")
// Saved before the recipe migration. Incoming links must survive even if no page links back to them.
const published = JSON.parse(readFileSync("checks/public-links.json","utf8"))
const files = globSync(["*.md", ".github/PULL_REQUEST_TEMPLATE.md", "docs/**/*.md", "protocol/*.md", "site/src/**/*.md",
  "crates/*/README.md", "cmd/*/README.md", "bindings/*/README.md"], {cwd:".."})

test("Repository and wiki links reach the staged pages and Markdown sections", () => {
  const headings = new Map()
  const links = published.site.map(path => ["Published address",pages+path])
  const guides = readFileSync(join(output,"guides.html"),"utf8")
  for (const [,href] of guides.matchAll(/href="(https:\/\/github\.com\/Warkanlock\/senuelo\/blob\/main\/docs\/wiki\/[^"]+)"/g)) {
    links.push(["guides.html",href])
  }
  for (const file of files) {
    const ids = new Set()
    headings.set(file,ids)
    // Without stripping front matter, Marked treats DESIGN.md's entire YAML block as a heading.
    const markdown = readFileSync(join("..",file),"utf8").replace(/^---\n[\s\S]*?\n---\n/,"")
    marked.walkTokens(marked.lexer(markdown), token => {
      if (token.type==="heading") {
        ids.add(token.text.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,"").replaceAll(" ","-"))
      }
      if (token.type==="link" || token.type==="image") links.push([file,token.href])
    })
  }
  for (const [file,ids] of Object.entries(published.markdown)) {
    for (const id of ids) assert.ok(headings.get(file)?.has(id),"Missing published heading "+file+"#"+id)
  }
  for (const [file,href] of links) {
    const [path,fragment] = href.split("#")
    const error = file+" links to "+href
    if (path.startsWith(pages)) {
      const target = join(output,path.slice(pages.length),path.endsWith("/") ? "index.html" : "")
      assert.ok(statSync(target,{throwIfNoEntry:false})?.isFile(),error)
      if (fragment) assert.ok(readFileSync(target,"utf8").includes('id="'+fragment+'"'),error)
      continue
    }
    // Wiki pages link to repository files with full GitHub URLs so they also work after publishing.
    const main = path.match(/^https:\/\/github\.com\/Warkanlock\/senuelo\/(?:blob|tree)\/main\/(.*)$/)
    if (!main && /^(?:[\w+-]+:|\/\/)/.test(path)) continue
    let target = main ? main[1] : path ? join(dirname(file),path) : file
    const entry = statSync(join("..",target),{throwIfNoEntry:false})
    assert.ok(entry,error)
    if (entry.isDirectory()) target = join(target,"README.md")
    if (fragment && target.endsWith(".md")) assert.ok(headings.get(target)?.has(fragment),error)
  }
})
