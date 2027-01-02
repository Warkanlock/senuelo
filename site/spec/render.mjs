// Render only the documents in the independent protocol kit. Markdown parsing
// and the HTML worker stay on the build machine.
import {readFileSync, writeFileSync} from "node:fs"
import {join, posix} from "node:path"
import {Marked} from "marked"
import {Window} from "happy-dom"

const [input, output] = process.argv.slice(2)
const sources = new Map([
  ["SPEC.md", ""],
  ["docs/implementation-guide.md", "implementation-guide"],
  ["docs/threat-model.md", "threat-model"],
  ["docs/prior-art.md", "prior-art"],
  ["protocol/recovery.md", "recovery"]
])
const escape = value => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;")
const slug = text => text.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, "").replaceAll(" ", "-")
const read = name => readFileSync(join(input, name), "utf8")
const win = new Window({settings:{disableJavaScriptEvaluation:true}})
const contents = []
const ids = new Set()
let edition

function link(file, href) {
  if (href.startsWith("https://")) return href
  const [path, anchor] = href.split("#")
  const name = path ? posix.join(posix.dirname(file), path) : file
  if (["vectors/v1.json", "vectors/v2.json", "vectors/rows-v2.json", "vectors/recovery.json"].includes(name)) return "./" + posix.basename(name)
  if (!sources.has(name)) throw Error("Unpublished link: " + href)
  return "#" + ([sources.get(name), anchor].filter(Boolean).join("-") || "introduction")
}

function render(file, prefix) {
  const markdown = new Marked({
    gfm:true,
    walkTokens(token) {
      if (token.type === "html" || token.type === "image") throw Error("Unexpected markup in " + file)
      if (token.type === "link") token.href = link(file, token.href)
      if (token.type === "heading" && prefix) token.depth++
    }
  })
  const article = win.document.createElement("article")
  article.innerHTML = markdown.parse(read(file))
  if (!prefix) {
    const label = article.querySelector("h1 + p > strong")
    const parts = label?.textContent.split(" · ")
    if (parts?.length !== 2) throw Error("Missing specification maturity or profile")
    edition = parts.map(escape)
    label.parentElement.remove()
    article.querySelector("h1 + p").insertAdjacentHTML("afterend", `
      <div class="reading-path" role="navigation" aria-label="Start reading">
        <a href="#10-configurable-records">Current format <span>§ 10</span></a>
        <a href="#108-separate-value-rows">Separate rows <span>§ 10.8</span></a>
        <a href="../guides.html#sample">Try a field <span aria-hidden="true">↗</span></a>
      </div>`)
  }
  // Preserve published permalinks when chapter names change.
  const aliases = new Map([
    ["10-configurable-records", "10-wire-format-v2"],
    ["implementation-guide-migrate-fixed-count-records", "implementation-guide-migrate-to-v2"]
  ])
  for (const heading of article.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const level = Number(heading.tagName.slice(1))
    const title = heading.textContent.trim()
    const id = level === 1 ? "introduction" :
      prefix && level === 2 ? prefix : [prefix, slug(title)].filter(Boolean).join("-")
    if (!id || ids.has(id)) throw Error("Duplicate or empty heading: " + title)
    ids.add(id)
    heading.id = id
    heading.tabIndex = -1
    if (aliases.has(id)) {
      const alias = win.document.createElement("span")
      alias.id = aliases.get(id)
      heading.prepend(alias)
    }
    if (id==="implementation-guide") contents.push('<span class="nav-group">Informative companions</span>')
    if (id==="recovery") contents.push('<span class="nav-group">Optional profile</span>')
    contents.push(`<a class="level-${level}" href="#${id}">${level === 1 ? "Introduction" : escape(title)}</a>`)
    if (level === 1) continue
    const anchor = win.document.createElement("a")
    anchor.href = "#"+id
    anchor.className = "permalink"
    anchor.textContent = "#"
    anchor.setAttribute("aria-label", "Link to " + title)
    heading.append(anchor)
  }
  for (const table of article.querySelectorAll("table")) {
    const frame = win.document.createElement("div")
    frame.className = "table-frame"
    frame.tabIndex = 0
    table.replaceWith(frame)
    frame.append(table)
  }
  for (const pre of article.querySelectorAll("pre")) pre.tabIndex = 0
  return article.innerHTML
}

const [spec, implementation, threatModel, priorArt, recovery] =
  Array.from(sources, ([file, prefix]) => render(file, prefix))
function vectors(version) {
  const cases = JSON.parse(read(`vectors/v${version}.json`)).cases
  return cases.map(test => {
    const count = test.decoys.length
    const index = version === 1 ? test.position_byte & 3 : test.position_bytes.at(-1) % (count + 1)
    const id = (version === 1 ? "vector-" : "vector-v2-") + escape(test.name)
    return `<details id="${id}">
  <summary>${escape(test.name)} <span>${count} ${count===1?"decoy":"decoys"} · ${test.value.length / 2} bytes · Real slot ${index}</span></summary>
  <p><strong>Public test data.</strong> Use this key only to reproduce the test case.</p>
  <pre tabindex="0"><code>${escape(JSON.stringify(test, null, 2))}</code></pre></details>`
  }).join("")
}
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Señuelo · ${edition.join(" · ")}. Field encryption, lookup, storage, key rotation, security assumptions and public test vectors.">
<meta name="referrer" content="no-referrer">
<title>Señuelo · ${edition.join(" · ")}</title>
<link rel="canonical" href="https://blog.ignaciobrasca.com/senuelo/spec/">
<link rel="icon" href="../senuelo.svg" type="image/svg+xml">
<link rel="preload" href="../manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../geist-mono.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="./reader.css">
<script defer src="./reader.js"></script>
</head>
<body class="manual-page">
<a class="skip" href="#introduction">Skip to specification</a>
<header class="doc-header">
  <a class="brand" href="../"><img src="../senuelo.svg" alt="" width="32" height="32">Señuelo</a>
  <span class="doc-title">Specification</span>
  <nav aria-label="Reference">
    <a href="../guides.html">Guides</a>
    <a href="#implementation-guide">Integration</a>
    <a href="#fixtures">Vectors</a>
    <a class="doc-action" href="./senuelo-spec.zip" download>Offline kit ↓</a>
  </nav>
</header>
<div class="book">
  <aside>
    <details class="index" open>
      <summary>Contents <span class="current-section"></span></summary>
      <div class="search" hidden>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5"/><path d="m11.5 11.5 4.5 4.5"/></svg>
        <input type="search" name="section" aria-label="Search the reference" aria-keyshortcuts="/" aria-controls="sections" aria-describedby="search-help" placeholder="Search the reference" autocomplete="off" spellcheck="false" enterkeyhint="go">
        <kbd aria-hidden="true">/</kbd>
        <button type="button" hidden aria-label="Clear search">Clear</button>
        <span class="sr-only" id="search-help">Use the arrow keys to browse matches or Enter to open the first.</span>
      </div>
      <span id="matches" role="status"></span>
      <p class="search-empty" hidden>Try a shorter term or clear the search to see all sections.</p>
      <nav id="sections" aria-label="Contents">${contents.join("")}<span class="nav-group">Test data</span><a class="level-2" href="#fixtures">Vector explorer</a></nav>
      <button type="button" hidden class="scope" aria-controls="sections" aria-expanded="false">Show all subsections</button>
    </details>
    <script>if (matchMedia("(max-width: 56rem)").matches) document.querySelector(".index").open = false</script>
  </aside>
  <!--email_off--><main>
    <div class="edition"><strong>${edition[0]}</strong> <span>${edition[1]}</span></div>
    <article>${spec}</article>
    <div class="edition">Companion documents <span>Informative</span></div>
    ${[implementation, threatModel, priorArt].map(guide => `<article>${guide}</article>`).join("")}
    <div class="edition">Optional profile <span>Alpha specification R1</span></div>
    <article>${recovery}</article>
    <article>
      <h2 id="fixtures" tabindex="-1">Vector explorer<a href="#fixtures" class="permalink" aria-label="Link to vector explorer">#</a></h2>
      <p>Expand a case and compare your implementation’s output with the expected token and record. The keys, nonces and real slot positions are public test data. Never use these keys or nonces to protect application data.</p>
      <p><a href="./v2.json" download>Configurable records with 1, 2, 3 and 7 decoys (JSON)</a></p>
      <p><a href="./rows-v2.json" download>Separate value row IDs for each case (JSON)</a></p>
      ${vectors(2)}
      <p><a href="./v1.json" download>Fixed-count compatibility and rejection tests (JSON)</a></p>
      ${vectors(1)}

      <p><a href="./recovery.json" download>R1 key recovery packages and releases (JSON)</a></p>
    </article>
    <footer><a href="#introduction">Back to the specification</a><a href="../">Señuelo home</a></footer>
  </main><!--/email_off-->
</div>
</body></html>`
writeFileSync(join(output, "index.html"), html)
win.close()
console.log("Rendered " + ids.size + " reference headings")
