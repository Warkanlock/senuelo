import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TIMES: Record<string, Record<"seal"|"open", number>>
const profiles = [
  ["senuelo", "Señuelo", "4 slots, reference and token"],
  ["rustcrypto4", "RustCrypto", "4 slots, AEAD only"],
  ["rustcrypto", "RustCrypto", "1 field, XChaCha20-Poly1305"],
  ["ring", "ring", "1 field, AES-256-GCM"]
]
const max = Math.max(...Object.values(TIMES).flatMap(t => [t.seal, t.open]))

export function Benchmark() {
  return <section id="benchmarks" className="spread">
    <div>
      <h2>Operation cost</h2>
      <p>Señuelo authenticates four padded 256-byte slots. Compare it with the same cipher on four buffers, or with a single 19-byte email.</p>
      <p className="hint">Median time per field over 25 runs on an Apple M6. Excludes SQL and decoy generation. Shorter bars mean less time.</p>
    </div>
    <Tabs defaultValue="seal">
      <TabsList aria-label="Compare field operations">
        <TabsTrigger value="seal">Seal</TabsTrigger>
        <TabsTrigger value="open">Open</TabsTrigger>
        <TabsTrigger value="features">Capabilities</TabsTrigger>
      </TabsList>
      {(["seal", "open"] as const).map(operation =>
        <TabsContent key={operation} value={operation}>
          <ul className="bars">
            {profiles.map(([id, name, note]) => <li key={id}>
              <div><b>{name}</b> <span>{note}</span></div>
              <output>{TIMES[id][operation].toFixed(2)} µs</output>
              <div className="bar"><i style={{width: TIMES[id][operation] / max * 100 + "%"}}/></div>
            </li>)}
          </ul>
        </TabsContent>
      )}
      <TabsContent value="features">
        <table>
          <caption>Rust interfaces on main</caption>
          <thead><tr><th>Feature</th><th>Señuelo</th><th>RustCrypto</th><th>ring</th></tr></thead>
          <tbody>
            <tr><th>In-place write</th><td>1,188 B buffer</td><td>Yes</td><td>Yes</td></tr>
            <tr><th>Over 253 B</th><td>No</td><td>Yes</td><td>Yes</td></tr>
            <tr><th>Four slots</th><td>Built in</td><td>App</td><td>App</td></tr>
            <tr><th>SQL lookup</th><td>Built in</td><td>App</td><td>App</td></tr>
          </tbody>
        </table>
        <p className="hint">App means the application implements the feature.</p>
      </TabsContent>
    </Tabs>
  </section>
}
