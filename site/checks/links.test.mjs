import assert from "node:assert/strict"
import { globSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import test from "node:test"
import { marked } from "marked"

const pages = "https://blog.ignaciobrasca.com/senuelo/"
const output = resolve(process.env.GUIDE_PATH || "dist")
const files = globSync(["*.md", "docs/**/*.md", "protocol/*.md", "site/src/**/*.md",
  "crates/*/README.md", "cmd/*/README.md", "bindings/*/README.md"], {cwd:".."})

test("Repository and wiki links reach the staged pages and Markdown sections", () => {
  const headings = new Map()
  const links = []
  for (const file of files) {
    const ids = new Set()
    headings.set(file,ids)
    marked.walkTokens(marked.lexer(readFileSync(join("..",file),"utf8")), token => {
      if (token.type==="heading") {
        ids.add(token.text.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,"").replaceAll(" ","-"))
      }
      if (token.type==="link") links.push([file,token.href])
    })
  }
  for (const [file,href] of links) {
    const [path,fragment] = href.split("#")
    const error = file+" links to "+href
    if (path.startsWith(pages)) {
      const target = join(output,path.slice(pages.length),path.endsWith("/") ? "index.html" : "")
      assert.ok(statSync(target,{throwIfNoEntry:false})?.isFile(),error)
      if (fragment) assert.ok(readFileSync(target,"utf8").includes('id="'+fragment+'"'),error)
    } else if (!path || (path.endsWith(".md") && !path.includes("://"))) {
      const target = path ? join(dirname(file),path) : file
      assert.ok(headings.has(target),error)
      if (fragment) assert.ok(headings.get(target).has(fragment),error)
    }
  }
})
