// Build outside the publish directory. check-docs.py copies only named files.
import { buildSync } from "esbuild"
import { createRequire } from "node:module"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { renderMermaidSVG } from "beautiful-mermaid"
import { execFileSync } from "node:child_process"

const [, , output, tag] = process.argv
const text = path => readFileSync(path, "utf8").trim()
// Select only the public fields used by the walkthrough. Keep the key and
// position out of the illustration, even for this public fixture.
const sample = JSON.parse(text("verify-email/src/email.json"))
const utf8 = hex => Buffer.from(hex, "hex").toString("utf8")
const settings = {
  bundle: true, minify: true, jsx: "automatic", target: "es2022", legalComments: "eof",
  define: {
    "process.env.NODE_ENV": '"production"',
    TAG: JSON.stringify(tag),
    SAMPLE: JSON.stringify({
      code: sample.code, token: sample.token, record: sample.record,
      value: utf8(sample.value), context: utf8(sample.context)
    }),
    QUICKSTART: JSON.stringify(text("../crates/senuelo-sqlite/examples/quickstart.rs")),
    IN_PLACE: JSON.stringify(text("../crates/senuelo/examples/in_place.rs")),
    TIMES: execFileSync("python3", ["../scripts/benchmark-chart.py", "--json"], {encoding: "utf8"}).trim()
  }
}
const renderer = join(output, "render.cjs")
buildSync({...settings, entryPoints: ["src/render.tsx"], platform: "node", outfile: renderer})
const { html } = createRequire(import.meta.url)(renderer)
writeFileSync(join(output, "index.html"), text("index.html").replace("<!--guide-->", () => html))
buildSync({...settings, entryPoints: ["src/client.tsx"], outfile: join(output, "site.js"),
  banner: { js: text("src/https.js") }})

for (const name of ["write", "read"]) {
  const svg = renderMermaidSVG(text("src/"+name+".mmd"), {
    font: "Arial", bg: "#ffffff", fg: "#102F34", line: "#087368", accent: "#07544F",
    border: "#77aea7", surface: "#E5F5ED", transparent: true, padding: 6, layerSpacing: 23
  }).replace(/@import url\(.*?\);/g, "")
  if (/https?:\/\/(?!www.w3.org)/.test(svg)) throw Error("Unexpected external diagram resource")
  writeFileSync(join(output, name+".svg"), svg)
}
