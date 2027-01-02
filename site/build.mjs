// Build outside the publish directory. check-docs.py copies only named files.
import { programs, templates } from "./programs.mjs"
import { build, buildSync, transformSync } from "esbuild"
import { createRequire } from "node:module"
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { renderMermaidSVG } from "beautiful-mermaid"
import { Window } from "happy-dom"
import { execFileSync } from "node:child_process"

const [, , output, tag] = process.argv
const text = path => readFileSync(path, "utf8").trim()
function renderDiagram(name) {
  const svg = renderMermaidSVG(text("src/"+name+".mmd"), {
    font: "Manrope, system-ui, sans-serif", bg: "#ffffff", fg: "#13203c", line: "#637298", accent: "#294ce0",
    border: "#93a8f8", surface: "#eff3ff", transparent: true, padding: 6, layerSpacing: 22
  }).replace(/@import url\(.*?\);/g, "")
  if (/https?:\/\/(?!www.w3.org)/.test(svg)) throw Error("Unexpected external diagram resource")
  writeFileSync(join(output, name+".svg"), svg)
  return svg
}

function diagram(name) {
  const svg = renderDiagram(name)
  const view = new Window()
  const doc = new view.DOMParser().parseFromString(svg, "image/svg+xml")
  const [, , width, height] = doc.documentElement.getAttribute("viewBox").split(" ").map(Number)
  const groups = [...doc.querySelectorAll("g.node")]
  // Give keyboard navigation the same reading order as the top-down diagrams.
  const coord = (node, axis) => Number(node.querySelector("rect").getAttribute(axis))
  groups.sort((a,b) => coord(a,"y") - coord(b,"y") || coord(a,"x") - coord(b,"x"))
  const nodes = groups.map(node => {
    const rect = node.querySelector("rect")
    const percent = (field, size) => {
      const value = 100 * Number(rect.getAttribute(field)) / size
      if (!(value > 0 && value <= 100)) throw Error("Invalid node geometry in " + name)
      return value.toFixed(4) + "%"
    }
    return {id: node.dataset.id, label: node.dataset.label, style: {
      left: percent("x", width), top: percent("y", height),
      width: percent("width", width), height: percent("height", height)
    }}
  })
  view.close()
  if (!nodes.length || nodes.some(node => !node.id || !node.label)) throw Error("Missing nodes in "+name)
  return [name, nodes]
}

const diagrams = Object.fromEntries(["write", "read", "open"].map(diagram))
const examples = programs()
// Share one build-time snapshot between the static page and the hydrated hero.
const stars = Number(process.env.SENUELO_STARS || NaN)
const license = process.env.SENUELO_LICENSE
const settings = {
  bundle: true, minify: true, jsx: "automatic", target: "es2022", legalComments: "eof",
  define: {
    "process.env.NODE_ENV": '"production"',
    TAG: JSON.stringify(tag),
    REPO_INFO: JSON.stringify({
      stars: Number.isSafeInteger(stars) && stars >= 0 ? stars : null,
      license: license && license !== "NOASSERTION" ? license : "MIT",
      version: process.env.SENUELO_VERSION || tag,
      revision: /^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA || "") ? process.env.GITHUB_SHA : null
    }),
    BRANCH_EXAMPLE: JSON.stringify(text("branches.mjs")),
    DIAGRAMS: JSON.stringify(diagrams),
    PROGRAMS: JSON.stringify(examples),
    SOURCE_TEMPLATES: JSON.stringify(templates(examples)),
    ROW_COSTS: execFileSync("python3", ["../scripts/decoy-costs.py", "--rows", "--json"], {encoding:"utf8"}).trim(),
    COUNTS: execFileSync("python3", ["../scripts/decoy-costs.py", "--json"], {encoding: "utf8"}).trim(),
    TIMES: execFileSync("python3", ["../scripts/benchmark-chart.py", "--json"], {encoding: "utf8"}).trim()
  }
}
// Each icon ships six weights. The browser bundles keep only the ones the site draws.
const weights = new Set(["regular"])
for (const file of readdirSync("src",{recursive:true})) {
  if (!file.endsWith(".tsx")) continue
  for (const [,name] of text(join("src",file)).matchAll(/\bweight="(\w+)"/g)) weights.add(name)
}
const iconWeights = {name:"icon-weights", setup({onLoad}) {
  onLoad({filter:/@phosphor-icons[\\/]react[\\/]dist[\\/]defs[\\/].+\.es\.js$/}, ({path}) => {
    let entries = 0
    const contents = text(path).replace(/^  \[\n    "(\w+)",\n[\s\S]*?^  \],?\n/gm, (entry,name) => {
      entries++
      return weights.has(name) ? entry : ""
    })
    if (entries !== 6) throw Error("Unexpected icon format: "+path)
    return {contents, loader:"js"}
  })
}}
// The example and the landing page use the same public module.
const notices = ["../LICENSE", "node_modules/@noble/ciphers/LICENSE", "node_modules/@noble/hashes/LICENSE"]
const sdk = join(output,"senuelo.mjs")
buildSync({
  entryPoints:["src/sdk/index.ts"], outfile:sdk, bundle:true, format:"esm", target:"es2022",
  banner:{js:notices.map(path=>"/*\n"+text(path)+"\n*/").join("\n")}
})
for (const [file, expected] of Object.entries({
  "example.mjs": examples.pickupExamples.output,
  "phone.mjs": examples.pickupExamples.output,
  "lookup.mjs": examples.pickupExamples.output,
  "configurable.mjs": examples.pickupExamples.output,
  "rows.mjs": "C01",
  "branches.mjs": "Total (USD) 200\nbilling@example.org\naccounts@example.org"
})) {
  writeFileSync(join(output,file), text(file)+"\n")
  if (execFileSync(process.execPath,[join(output,file)],{encoding:"utf8"}) !== expected+"\n") {
    throw Error("The public JavaScript example did not recover the input: "+file)
  }
}
const home = join(output, "home.cjs")
buildSync({...settings, entryPoints: ["src/home-render.tsx"], platform: "node", outfile: home})
const landing = createRequire(import.meta.url)(home)
// Publish the same six workflows the browser executes. Only checked-in presets enter the file.
const workflow = transformSync(text("src/workflow.ts").replace('from "./sdk"', 'from "./senuelo.mjs"'),
  {loader:"ts", target:"es2022", format:"esm"}).code
const runner = join(output, "workflow.mjs")
writeFileSync(runner, workflow + `
const presets = ${JSON.stringify(landing.presets,null,2)}
const selected = presets.find(item => item.row === (process.argv[2] ?? "order"))
if (!selected) throw new Error("Choose " + presets.map(item => item.row).join(", "))
console.log(transcript(selected))
`)
for (const item of landing.presets) {
  const trace = execFileSync(process.execPath, [runner,item.row], {encoding:"utf8"})
  if (!trace.includes(item.worker+"  "+item.value) || trace.split("No value returned").length!==3) {
    throw Error("Workflow failed for " + item.row)
  }
}
writeFileSync(join(output, "locations.svg"), landing.locations)
writeFileSync(join(output, "index.html"), text("index.html").replace("<!--home-->", () => landing.html))
writeFileSync(join(output, "lab.html"), text("lab.html").replace("<!--lab-->", () => landing.lab))
await build({...settings, plugins: [iconWeights], entryPoints: ["src/lab-client.tsx"], outfile: join(output, "lab.js"),
  banner: { js: text("src/https.js") }})
await build({...settings, plugins: [iconWeights], entryPoints: ["src/home-client.tsx"], outfile: join(output, "home.js"),
  banner: { js: text("src/https.js") }})

for (const page of ["storage.html", "explorer.html"]) {
  writeFileSync(join(output, page), text("guide-redirect.html"))
}

const guides = join(output, "guides.cjs")
buildSync({...settings, entryPoints:["src/guide-render.tsx"], platform:"node", outfile:guides})
const rendered = createRequire(import.meta.url)(guides)
const template = text("guides.html")
writeFileSync(join(output,"guides.html"),template.replace("<!--guides-->",()=>rendered.html))
const attribute = value => value.replaceAll("&","&amp;").replaceAll('"',"&quot;")
for (const {id,file,title,description,html} of rendered.pages) {
  let page = template
  for (const [from,to,count] of [
    [template.match(/<meta name="description" content="([^"]+)"/)[1],attribute(description),3],
    ["Integration guides | Señuelo",attribute(title)+" | Señuelo",3],
    ["/senuelo/guides.html","/senuelo/"+file,2],
    // Fragments on this page belong to the chapters and exercises in guides.html.
    ['<meta charset="utf-8">','<meta charset="utf-8">\n  <base href="./guides.html">',1],
    ['<div id="root">','<div id="root" data-guide="'+id+'">',1],
    ["<!--guides-->",html,1]
  ]) {
    if (page.split(from).length !== count+1) throw Error("Unexpected guide template near "+from)
    page = page.replaceAll(from,()=>to)
  }
  writeFileSync(join(output,file),page)
}
await build({...settings, plugins:[iconWeights], entryPoints:["src/guide-client.tsx"], outfile:join(output,"guides.js"),
  banner:{js:text("src/https.js")}})
writeFileSync(join(output,"style.css"),["style.css","src/demo.css","src/value-rows.css","src/costs.css","src/snippet.css","src/workflows.css"].map(text).join("\n"))
