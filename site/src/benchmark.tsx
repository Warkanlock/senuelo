import { useState } from "react"
import { DecoyCosts } from "./decoy-costs"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

type Operation = "seal" | "open"
declare const TIMES: Record<string, Record<Operation, number>>

// Match the stored objects and operations in benches/comparison.rs.
const slot = 24 + 256 + 16
const workloads = [
  {
    id:"senuelo", name:"Señuelo", label:"Señuelo", bytes:4 + 4*slot + 32 + 32,
    seal:"Señuelo encrypts the email and three decoys in four padded slots. The header, reference and lookup token add 68 bytes.",
    open:"Señuelo derives the lookup token, checks all four slots and returns the email. The record is already in memory."
  },
  {
    id:"rustcrypto4", name:"RustCrypto × 4", label:"RustCrypto × 4", bytes:4*slot,
    seal:"RustCrypto encrypts four prepared 256-byte buffers with XChaCha20-Poly1305. Your app would supply the reference and lookup logic.",
    open:"RustCrypto authenticates and decrypts all four buffers with a preloaded key. Your app would decide which value to return."
  },
  {
    id:"rustcrypto", name:"RustCrypto × 1", label:"RustCrypto × 1", bytes:24 + 19 + 16,
    seal:"RustCrypto encrypts one email with XChaCha20-Poly1305. The nonce adds 24 bytes and the authentication tag adds 16.",
    open:"RustCrypto authenticates and decrypts one email with XChaCha20-Poly1305. Your app would locate the ciphertext."
  },
  {
    id:"ring", name:"ring × 1", label:"ring", bytes:12 + 19 + 16,
    seal:"ring encrypts one email with AES-256-GCM. The nonce adds 12 bytes and the authentication tag adds 16.",
    open:"ring authenticates and decrypts one email with AES-256-GCM. Your app would locate the ciphertext."
  }
] as const

// Both views use the same zero-based scales.
const end = Math.ceil(Math.max(...Object.values(TIMES).flatMap(t=>[t.seal,t.open])))
const ticks = Array.from({length:5}, (_,i)=>i*end/4)
const bytes = (value:number) => value.toLocaleString("en-US")
const cost = (id:string, op:Operation) => TIMES[id][op].toFixed(2)+" µs"

export function Benchmark() {
  const [selected,select] = useState(0)
  const [preview,hover] = useState<number|null>(null)
  const active = preview ?? selected
  const current = workloads[active]
  return <section id="benchmarks">
    <DecoyCosts />
    <Tabs defaultValue="seal" onValueChange={()=>hover(null)}>
      <div className="section-head" id="workloads">
        <h2>Fixed-count records and direct encryption</h2>
        <TabsList aria-label="Compare field operations">
          <TabsTrigger value="seal">Seal</TabsTrigger>
          <TabsTrigger value="open">Open</TabsTrigger>
        </TabsList>
      </div>
      {(["seal","open"] as const).map(op=>
        <TabsContent key={op} value={op}>
          <div className="spread">
            <div>
              <p>This older benchmark used the fixed-count writer for a 19-byte email and three decoys. RustCrypto × 4 processes four prepared buffers of the same size. The single calls protect the email alone.</p>
              <div className="cost-list" role="group" aria-label="Choose a workload" onPointerLeave={()=>hover(null)}>
                <div aria-hidden="true"><span>Workload</span><span>Median</span><span>Stored</span></div>
                {workloads.map(({id,name,bytes:size},i)=>
                  <button key={id} type="button" data-workload={id} aria-pressed={selected===i}
                    data-active={active===i} onPointerEnter={e=>{if (e.pointerType==="mouse") hover(i)}}
                    onFocus={()=>hover(i)} onBlur={()=>hover(null)} onClick={()=>select(i)}>
                    <span>{name}</span><output>{cost(id,op)}</output><span>{bytes(size)} B</span>
                  </button>)}
              </div>
              <p className="hint">An earlier comparison used 25 runs on an Apple M6 under different load. Compare medians within this chart. Times exclude key setup, decoy generation and SQL. Sizes exclude context, indexes and database overhead.</p>
            </div>
            <figure className="cost-plot">
              {/* The workload buttons give keyboard and screen reader users the same data and selection. */}
              <div aria-hidden="true">
                <div>Stored bytes</div>
                <div className="cost-grid">
                  {[0,400,800,1200].map(y=><div key={y} className="cost-y" style={{bottom:y/14+"%"}}><span>{bytes(y)}</span></div>)}
                  {ticks.map(x=><div key={x} className="cost-x" style={{left:x/end*100+"%"}}><span>{x}</span></div>)}
                  {workloads.map(({id,label,bytes:size},i)=>
                    <span key={id} className="cost-mark" data-point={id} data-active={active===i}
                      style={{left:TIMES[id][op]/end*100+"%",bottom:size/14+"%"}}
                      onPointerEnter={e=>{if (e.pointerType==="mouse") hover(i)}} onPointerLeave={()=>hover(null)}
                      onClick={()=>select(i)}>
                      <span>{label}</span>
                    </span>)}
                </div>
                <div className="cost-axis">Time per {op==="seal" ? "write" : "read"} (µs)</div>
              </div>
              <figcaption aria-live="polite" aria-atomic="true">
                <strong>{current.name} · {cost(current.id,op)} · {bytes(current.bytes)} bytes</strong>
                {current[op]}
              </figcaption>
            </figure>
          </div>
        </TabsContent>)}
    </Tabs>
  </section>
}
