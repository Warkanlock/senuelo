// Read the static HTML without the reader script, just like a text browser.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join, resolve} from "node:path"
import {after, test} from "node:test"
import {Window} from "happy-dom"

const root = resolve(process.env.GUIDE_PATH || "dist", "spec")
const read = path => readFileSync(path, "utf8")
const win = new Window({settings: {
  disableJavaScriptEvaluation:true, disableJavaScriptFileLoading:true, disableCSSFileLoading:true
}})
const {document} = win
document.write(read(join(root, "index.html")))
after(() => win.close())

test("every section is indexed, addressable and present without client scripts", () => {
  const headings = [...document.querySelectorAll("article :is(h1,h2,h3,h4)")]
  const links = [...document.querySelectorAll(".index nav a")]
  assert.deepEqual(links.map(a => a.hash), headings.map(h => "#" + h.id))
  for (const h of headings.slice(1)) {
    assert.equal(h.querySelector(".permalink")?.hash, "#" + h.id)
  }
  const spec = read("../SPEC.md")
  const chapters = [...spec.matchAll(/^#{2,3} (.+)$/gm)].map(match => match[1])
  const published = document.querySelector("article").querySelectorAll("h2,h3")
  assert.deepEqual([...published].map(h => h.textContent.slice(0,-1)), chapters)
  assert.equal(document.querySelectorAll("article script,article [onclick],article iframe").length, 0)
  assert.equal(document.querySelector(".edition").textContent, "Alpha specification Wire format v1")
})

test("algorithm listings and integration SQL preserve bytes and indentation", () => {
  const articles = document.querySelectorAll("article")
  for (const [i, path] of ["../SPEC.md", "../docs/implementation-guide.md"].entries()) {
    const examples = [...read(path).matchAll(/^```\w*\n([\s\S]*?)^```$/gm)].map(m => m[1])
    assert.ok(examples.length > 0)
    const shown = [...articles[i].querySelectorAll("pre code")].map(el => el.textContent)
    assert.deepEqual(shown, examples)
  }
})

test("the public download and expanded vectors match the v1 fixtures", () => {
  const original = read("../vectors/v1.json")
  assert.equal(read(join(root, "v1.json")), original)
  const {cases} = JSON.parse(original)
  assert.equal(document.querySelectorAll("article details").length, cases.length)
  for (const fixture of cases) {
    const card = document.getElementById("vector-" + fixture.name)
    assert.deepEqual(JSON.parse(card.querySelector("pre").textContent), fixture)
    assert.match(card.querySelector("summary").textContent, new RegExp("Slot " + (fixture.position_byte & 3)))
  }
})
