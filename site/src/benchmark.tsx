import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

declare const TIMES: Record<string, Record<"seal"|"open", number>>
const profiles = [
  ["senuelo", "Señuelo", "4 slots, reference and token",
    "1,252 bytes. Four slots use 1,184 bytes, the header uses 4, and the reference and token use 32 each."],
  ["rustcrypto4", "RustCrypto", "4 buffers, XChaCha20-Poly1305",
    "1,184 bytes. Each buffer holds 256 bytes of ciphertext, 24 for the nonce and 16 for the tag."],
  ["rustcrypto", "RustCrypto", "1 field, XChaCha20-Poly1305",
    "59 bytes. The ciphertext uses 19 bytes, the nonce uses 24 and the tag uses 16."],
  ["ring", "ring", "1 field, AES-256-GCM",
    "47 bytes. The ciphertext uses 19 bytes, the nonce uses 12 and the tag uses 16."]
]
const max = Math.max(...Object.values(TIMES).flatMap(t => [t.seal, t.open]))

export function Benchmark() {
  return <section id="benchmarks" className="spread">
    <div>
      <h2>Time per field</h2>
      <p>Four RustCrypto calls use the same cipher and buffer sizes as Señuelo. The other two tests process one email of 19 bytes. Expand a bar to see storage costs.</p>
      <p className="hint">Median of 25 runs on an Apple M6 using Señuelo’s <code>main</code> branch. Timings exclude SQL and decoy generation.</p>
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
            {profiles.map(([id, name, note, size]) => <li key={id}>
              <details>
                <summary>
                  <span><b>{name}</b> <small>{note}</small></span>
                  <output>{TIMES[id][operation].toFixed(2)} µs</output>
                  <span className="bar"><i style={{width: TIMES[id][operation] / max * 100 + "%"}}/></span>
                </summary>
                <p className="hint">{size}</p>
              </details>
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
        <p className="hint">“App” means you implement that feature in your application.</p>
      </TabsContent>
    </Tabs>
  </section>
}
