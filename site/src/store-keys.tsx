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
    <p>North and South each have a billing database and a key. Finance can add up the invoices without either key. Each branch can read only its own billing email.</p>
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
          {results===null ? <p>Unable to run the example. Download the SQLite program to try it locally.</p> :
            <p>Choose a key to see which email that branch can read. The total stays visible.</p>}
        </div>
        <h3>Why add decoys?</h3>
        <p>Separate keys limit access by branch. That works without decoys. But a single encrypted row tells anyone with a database copy where the email is stored.</p>
        <p>Señuelo v2 requires at least one decoy to hide that position. Here each branch encrypts one email and three decoys. None of the four rows identifies the real address.</p>
        <a href="./guides.html#independent-stores">Plan access for each branch <ArrowRightIcon aria-hidden="true" size={16}/></a>
      </div>
      <div className="start-here">
        <Snippet label="branches.mjs" language="javascript" code={BRANCH_EXAMPLE} preview={preview}/>
        <p>Save <a href="./senuelo.mjs" download>senuelo.mjs</a> and <a href="./branches.mjs" download>branches.mjs</a> together. Run <code>node branches.mjs</code> with Node.js 24 or later.</p>
        <p>The browser simulates both branches. The program creates two temporary SQLite databases. It prints the total and both fictional emails, then checks that swapping keys fails.</p>
        <p>Give each billing service its own key outside the database. Send only the totals to Finance.</p>
      </div>
    </div>
  </section>
}
