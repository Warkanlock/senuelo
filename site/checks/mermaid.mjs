// Check the same Markdown diagrams that readers see in the repository and wiki.
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { renderMermaidSVG } from "beautiful-mermaid"

const root = new URL("../../", import.meta.url)
const pages = readdirSync(new URL("docs/wiki/", root))
  .filter(file => file.endsWith(".md") && !file.startsWith("_"))
  .map(file => "docs/wiki/" + file)

let count = 0
for (const file of ["README.md", "docs/architecture.md", ...pages]) {
  const text = readFileSync(new URL(file, root), "utf8")
  const blocks = [...text.matchAll(/^```mermaid\n([\s\S]+?)^```$/gm)]
  assert.ok(blocks.length, "Missing Mermaid diagram in " + file)
  for (const [,source] of blocks) {
    try {
      assert.match(renderMermaidSVG(source), /<svg\b/)
      count++
    } catch (cause) {
      throw new Error("Could not render diagram in " + file, {cause})
    }
  }
}
console.log("Rendered " + count + " diagrams across the README, architecture guide and wiki")
