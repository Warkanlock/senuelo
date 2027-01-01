// Read the static HTML without the reader script, just like a text browser.
import assert from "node:assert/strict"
import {createHash, createHmac, hkdfSync} from "node:crypto"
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
  assert.equal(document.querySelector(".edition").textContent, "Alpha specification Configurable decoys")
  assert.match(document.title, /Alpha specification · Configurable decoys/)
  assert.match(document.querySelector('meta[name="description"]').content, /Alpha specification · Configurable decoys/)
  assert.deepEqual([...document.querySelectorAll(".reading-path a")].map(link=>link.getAttribute("href")),
    ["#10-configurable-records","#108-separate-value-rows","../guides.html#sample"])
  assert.deepEqual([...document.querySelectorAll(".nav-group")].map(group=>group.nextElementSibling.hash),
    ["#implementation-guide","#recovery","#fixtures"])
  assert.equal(document.querySelectorAll(".index nav a[hidden]").length,0)
})

test("the current format leads the explorer and older links still land on their chapters", () => {
  assert.match(document.querySelector("article details").id, /^vector-v2-/)
  for (const [old, chapter] of [
    ["10-wire-format-v2", "10-configurable-records"],
    ["implementation-guide-migrate-to-v2", "implementation-guide-migrate-fixed-count-records"]
  ]) {
    assert.equal(document.getElementById(old).parentElement.id, chapter)
  }
})

test("the published design notes connect both essays to their applications", () => {
  const section = document.getElementById("prior-art-design-foundations")
  const links = []
  for (let block = section.nextElementSibling; block?.tagName === "P"; block = block.nextElementSibling) {
    links.push(...Array.from(block.querySelectorAll("a"), link => link.getAttribute("href")))
  }
  for (const href of [
    "https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation",
    "https://arxiv.org/abs/2409.07490",
    "https://arxiv.org/pdf/2409.07490#page=3",
    "#11-terminology",
    "#implementation-guide-restore-a-branch-key",
    "#recovery-provision"
  ]) assert.ok(links.includes(href), href)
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

test("the worked example publishes only the expected long hex values from the public email case", () => {
  const example = JSON.parse(read("../vectors/v1.json")).cases.find(c => c.name === "email")
  const bytes = hex => Buffer.from(hex, "hex")
  const checkpoints = new Set([example.key, example.code, example.context, example.token, ...example.nonces])
  const article = document.querySelector("article")
  for (const [symbol, suffix] of [["L", "lookup"], ["E", "slots"]]) {
    const info = "senuelo/v1/" + suffix
    const result = hkdfSync("sha256", bytes(example.key), bytes(example.code), info, 32)
    const hex = Buffer.from(result).toString("hex")
    assert.ok(article.textContent.includes(symbol + " = " + hex), "Check the public " + symbol + " example")
    checkpoints.add(hex)
  }
  const header = example.record.slice(0, 8)
  const length = bytes(example.context).length.toString(16).padStart(4, "0")
  checkpoints.add(header + example.code + length + example.context)
  checkpoints.add(header + example.token + (example.position_byte & 3).toString(16).padStart(2, "0"))
  checkpoints.add(createHash("sha256").update(bytes(example.record)).digest("hex"))
  // Include the offline index. Check the expanded JSON separately against the pinned file.
  const prose = [...document.querySelectorAll("article")]
    .filter(section => !section.querySelector("#fixtures"))
    .map(section => section.textContent)
  for (const text of [...prose, read("../protocol/README.md")]) {
    for (const match of text.matchAll(/[a-f0-9]{48,}/gi)) {
      assert.ok(checkpoints.has(match[0]), "Unexpected hex value in the public reference")
    }
  }
})

test("the recovery profile links to the exact public custody fixture", () => {
  const link = document.querySelector('article a[href="#recovery"]')
  assert.ok(document.querySelector(link.hash))
  const fixture = document.querySelector('a[href="./recovery.json"][download]')
  assert.equal(read(join(root, fixture.getAttribute("href"))), read("../vectors/recovery.json"))
})

test("the public download and expanded vectors match the v1 fixtures", () => {
  const original = read("../vectors/v1.json")
  assert.equal(read(join(root, "v1.json")), original)
  const {cases} = JSON.parse(original)
  assert.equal(document.querySelectorAll('article details:not([id^="vector-v2-"])').length, cases.length)
  for (const fixture of cases) {
    const card = document.getElementById("vector-" + fixture.name)
    assert.deepEqual(JSON.parse(card.querySelector("pre").textContent), fixture)
    assert.equal(card.querySelector("summary span").textContent,
      `${fixture.decoys.length} decoys · ${fixture.value.length / 2} bytes · Real slot ${fixture.position_byte & 3}`)
    assert.match(card.querySelector("pre").previousElementSibling.textContent, /Public test data/)
  }
})

test("v2 cases show the accepted position draw and preserve all input bytes", () => {
  const original = read("../vectors/v2.json")
  assert.equal(read(join(root, "v2.json")), original)
  for (const fixture of JSON.parse(original).cases) {
    const card = document.getElementById("vector-v2-" + fixture.name)
    assert.deepEqual(JSON.parse(card.querySelector("pre").textContent), fixture)
    const position = fixture.position_bytes.at(-1) % (fixture.decoys.length + 1)
    assert.ok(card.querySelector("summary span").textContent.endsWith("Real slot " + position))
  }
})

test("separate row IDs reproduce every v2 case from the published kit", () => {
  const source = read(join(root, "rows-v2.json"))
  assert.equal(source, read("../vectors/rows-v2.json"))
  assert.ok(document.getElementById("108-separate-value-rows"))
  const {cases} = JSON.parse(read(join(root, "v2.json")))
  const expected = cases.map(({name,key,code,token,decoys}) => {
    const addressKey = hkdfSync("sha256",Buffer.from(key,"hex"),Buffer.from(code,"hex"),"senuelo/v2/rows/1",32)
    const ids = Array.from({length:decoys.length+1},(_,i)=>createHmac("sha256",addressKey)
      .update(Buffer.from(token,"hex")).update(Uint8Array.of(decoys.length,i)).digest("hex"))
    return {name,ids}
  })
  assert.deepEqual(JSON.parse(source),{version:2,profile:"rows/1",cases:expected})
})
