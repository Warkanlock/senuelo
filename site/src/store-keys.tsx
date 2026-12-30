import { useEffect, useState } from "react"
import { ArrowRightIcon, DatabaseIcon } from "@phosphor-icons/react/ssr"
import { generateKey, openRowsV2, sealRowsV2 } from "./sdk"
import { Snippet } from "./snippet"

declare const BRANCH_EXAMPLE: string

const branches = [
  {name:"North", dollars:120, email:"billing@example.org"},
  {name:"South", dollars:80, email:"accounts@example.org"}
]
const total = branches.reduce((sum,branch)=>sum+branch.dollars,0)
const preview = BRANCH_EXAMPLE.split("\n\n").slice(1,3).join("\n\n")

function compareStores() {
  const keys:Uint8Array[] = []
  try {
    for (const _ of branches) keys.push(generateKey())
    const decoys = ["orders@example.org","support@example.org","sales@example.org"]
    return branches.map(({name,email},index)=>{
      const field = "branch/"+name.toLowerCase()+"/customer/42/billing-email"
      const {reference,rows} = sealRowsV2(keys[index],field,email,decoys)
      const reads = keys.map((key,candidate)=>{
        try {
          return openRowsV2(key,field,reference,decoys.length,rows)
        } catch (error) {
          if (index===candidate) throw error
          return null
        }
      })
      if (reads.some((value,i)=>value!==(i===index ? email : null))) throw new Error("Unexpected read")
      return reads
    })
  } finally {
    for (const key of keys) key.fill(0)
  }
}

export function StoreKeys() {
  const [selected,choose] = useState<number | null>(null)
  const [results,load] = useState<ReturnType<typeof compareStores> | null>()
  useEffect(()=>{
    try {
      load(compareStores())
    } catch {
      load(null)
    }
  },[])
  return <section id="store-keys" tabIndex={-1} aria-labelledby="keys-title">
    <h2 id="keys-title">One report across two databases</h2>
    <p>North bills $120 and South bills $80. Finance can add up the invoices without either branch’s key. When a customer asks for another copy of the North invoice, only North’s billing worker needs the email address.</p>
    <div className="branch-example">
      <div>
        <div className="key-demo">
          <div role="group" aria-label="Choose a branch key">
            <button type="button" aria-pressed={selected===null} onClick={()=>choose(null)}>No key</button>
            {branches.map(({name},index)=><button key={name} type="button" aria-pressed={selected===index}
              disabled={!results} onClick={()=>choose(index)}>{name} key</button>)}
          </div>
          <div role="status" aria-atomic="true">
            <span className="sr-only">{selected===null ? "No key" : branches[selected].name+" key"}</span>
            {branches.map(({name,dollars},i)=><div className="store-result" key={name}>
              <span><DatabaseIcon aria-hidden="true" size={16}/>{name}</span>
              <span>${dollars}</span>
              <code>{selected===null ? "Locked" : results?.[i][selected] ?? "Locked"}</code>
            </div>)}
            <div className="store-total"><strong>Invoice total</strong><strong>${total}</strong></div>
          </div>
          {results===null ? <p role="alert">The browser could not run the example. Download both files to try it locally.</p> :
            <p>Choose <strong>North key</strong> to recover the address for the resend. Switch to <strong>South key</strong> and see which address stays locked. The total never changes.</p>}
        </div>
        <p>Each branch keeps its key outside its database. Give Finance only the totals. After authorizing the resend, North’s worker uses the reference and its own key to find four encrypted rows in North’s database.</p>
        <p>Three rows hold fictional addresses. Nothing in the rows marks the real one. The worker checks all four and selects the address locally. The separate keys keep North from reading South’s address.</p>
        <p>If North loses its key, <a href="#recovery">restore it with two custodians</a> and check the address before resuming billing.</p>
        <a href="#independent-stores">Plan access for each branch <ArrowRightIcon aria-hidden="true" size={16}/></a>
      </div>
      <div>
        <Snippet label="branches.mjs" language="javascript" code={BRANCH_EXAMPLE} preview={preview}/>
        <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./branches.mjs" download>branches.mjs</a> together. Run <code>node branches.mjs</code> with Node.js 22.13 or later for built-in SQLite support.</p>
        <p>The browser simulates both branches. The download runs both workers in one process with two temporary SQLite databases. It prints the total and both fictional addresses, checks that swapping keys fails and sends no email.</p>
      </div>
    </div>
  </section>
}
