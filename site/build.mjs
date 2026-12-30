// Build outside the publish directory. check-docs.py copies only named files.
import { programs } from "./programs.mjs"
import { buildSync } from "esbuild"
import { createRequire } from "node:module"
import { readFileSync, writeFileSync } from "node:fs"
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
      version: process.env.SENUELO_VERSION || tag
    }),
    EXAMPLE: JSON.stringify(text("example.mjs")),
    PHONE_EXAMPLE: JSON.stringify(text("phone.mjs")),
    BRANCH_EXAMPLE: JSON.stringify(text("branches.mjs")),
    LOOKUP: JSON.stringify(text("lookup.mjs")),
    ROW_EXAMPLE: JSON.stringify(text("rows.mjs")),
    CONFIGURABLE: JSON.stringify(text("configurable.mjs")),
    DIAGRAMS: JSON.stringify(diagrams),
    PROGRAMS: JSON.stringify(examples),
    // The two selectors only need the pickup scripts and the SQL read excerpts.
    INTERFACE_EXAMPLES: JSON.stringify({
      pickupExamples: examples.pickupExamples, sqlite: examples.sqlite,
      billing: examples.billing, sqliteOutput: examples.quickstart.output
    }),
    ROW_COSTS: execFileSync("python3", ["../scripts/decoy-costs.py", "--rows", "--json"], {encoding:"utf8"}).trim(),
    COUNTS: execFileSync("python3", ["../scripts/decoy-costs.py", "--json"], {encoding: "utf8"}).trim(),
    TIMES: execFileSync("python3", ["../scripts/benchmark-chart.py", "--json"], {encoding: "utf8"}).trim()
  }
}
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
writeFileSync(join(output, "locations.svg"), landing.locations)
writeFileSync(join(output, "index.html"), text("index.html").replace("<!--home-->", () => landing.html))
buildSync({...settings, entryPoints: ["src/home-client.tsx"], outfile: join(output, "home.js"),
  banner: { js: text("src/https.js") }})

const renderer = join(output, "render.cjs")
buildSync({...settings, entryPoints: ["src/render.tsx"], platform: "node", outfile: renderer})
const { html } = createRequire(import.meta.url)(renderer)
writeFileSync(join(output, "storage.html"), text("storage.html").replace("<!--guide-->", () => html))
writeFileSync(join(output, "explorer.html"), text("explorer.html"))
buildSync({...settings, entryPoints: ["src/client.tsx"], outfile: join(output, "site.js"),
  banner: { js: text("src/https.js") }})

const guides = join(output, "guides.cjs")
buildSync({...settings, entryPoints:["src/guide-render.tsx"], platform:"node", outfile:guides})
const rendered = createRequire(import.meta.url)(guides)
writeFileSync(join(output,"guides.html"),text("guides.html").replace("<!--guides-->",()=>rendered.html))
buildSync({...settings, entryPoints:["src/guide-client.tsx"], outfile:join(output,"guides.js"),
  banner:{js:text("src/https.js")}})
writeFileSync(join(output,"style.css"),["style.css","src/demo.css","src/value-rows.css","src/costs.css","src/snippet.css"].map(text).join("\n"))
