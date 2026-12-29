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
// Select only the public fields used by the walkthrough. Keep the key and
// position out of the illustration, even for synthetic fixtures.
execFileSync("cargo", ["test", "--quiet", "--locked", "--manifest-path",
  "verify-email/Cargo.toml", "--test", "samples"], {stdio:"inherit"})
const samples = [...JSON.parse(text("samples.json")), JSON.parse(text("verify-email/src/email.json"))]
const utf8 = hex => Buffer.from(hex, "hex").toString("utf8")
// Use the renderer's own node bounds for the HTML buttons. The diagrams
// stay usable as standalone SVGs and Mermaid never ships to the browser.
function diagram(name) {
  const svg = renderMermaidSVG(text("src/"+name+".mmd"), {
    font: "Manrope, system-ui, sans-serif", bg: "#ffffff", fg: "#13203c", line: "#637298", accent: "#294ce0",
    border: "#93a8f8", surface: "#eff3ff", transparent: true, padding: 6, layerSpacing: 22
  }).replace(/@import url\(.*?\);/g, "")
  if (/https?:\/\/(?!www.w3.org)/.test(svg)) throw Error("Unexpected external diagram resource")
  writeFileSync(join(output, name+".svg"), svg)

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
const settings = {
  bundle: true, minify: true, jsx: "automatic", target: "es2022", legalComments: "eof",
  define: {
    "process.env.NODE_ENV": '"production"',
    TAG: JSON.stringify(tag),
    DIAGRAMS: JSON.stringify(diagrams),
    SAMPLES: JSON.stringify(samples.map(sample=>({
      code: sample.code, token: sample.token, record: sample.record,
      value: utf8(sample.value), context: utf8(sample.context)
    }))),
    PROGRAMS: JSON.stringify(programs()),
    TIMES: execFileSync("python3", ["../scripts/benchmark-chart.py", "--json"], {encoding: "utf8"}).trim()
  }
}
const renderer = join(output, "render.cjs")
buildSync({...settings, entryPoints: ["src/render.tsx"], platform: "node", outfile: renderer})
const { html } = createRequire(import.meta.url)(renderer)
writeFileSync(join(output, "index.html"), text("index.html").replace("<!--guide-->", () => html))
buildSync({...settings, entryPoints: ["src/client.tsx"], outfile: join(output, "site.js"),
  banner: { js: text("src/https.js") }})
