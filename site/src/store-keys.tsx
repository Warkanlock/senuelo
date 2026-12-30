import { useEffect, useState } from "react"
import { ArrowRightIcon, DatabaseIcon, KeyIcon } from "@phosphor-icons/react/ssr"
import { generateKey, openRowsV2, sealRowsV2 } from "./sdk"

const branches = ["North","South"] as const

// Run each combination once. Only the demonstration results go into React state.
function compareStores() {
  const keys:Uint8Array[] = []
  try {
    for (const _ of branches) keys.push(generateKey())
    const decoys = ["orders@example.org","support@example.org","sales@example.org"]
    return branches.map((branch,index)=>{
      const field = "branch/"+branch.toLowerCase()+"/customer/42/billing-email"
      const email = branch==="North" ? "billing@example.org" : "accounts@example.org"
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
      return {branch,reads}
    })
  } finally {
    for (const key of keys) key.fill(0)
  }
}

export function StoreKeys() {
  const [selected,choose] = useState(0)
  const [results,load] = useState<ReturnType<typeof compareStores> | null>()
  useEffect(()=>{
    try {
      load(compareStores())
    } catch {
      load(null)
    }
  },[])
  return <aside id="store-keys" tabIndex={-1} aria-labelledby="keys-title">
    <KeyIcon className="case-key" size={28} aria-hidden="true"/>
    <h3 id="keys-title">A separate key for each database</h3>
    <p>Each branch protects billing emails with its own key. Even with both database copies, someone with the North key can read only North’s email.</p>
    <div className="key-demo">
      <div role="group" aria-label="Choose a branch key">
        {branches.map((branch,index)=><button key={branch} type="button" aria-pressed={selected===index}
          disabled={!results} onClick={()=>choose(index)}>{branch} key</button>)}
      </div>
      <div role="status" aria-atomic="true">
        {results===null ? <p>Unable to run the example. Try the SQLite program below.</p> :
          results && <><span className="sr-only">{branches[selected]} key</span>
          {results.map(({branch,reads})=><div className="store-result" key={branch}>
            <span><DatabaseIcon aria-hidden="true" size={16}/>{branch}</span>
            <code>{reads[selected] ?? "Locked"}</code>
          </div>)}</>}
      </div>
      {results && <p>Switch keys to compare access. Both examples run in your browser.</p>}
    </div>
    <p>Keep each key outside its database. Your app controls access. Señuelo doesn’t split a key across stores.</p>
    <a href="./guides.html#independent-stores">Try two SQLite databases <ArrowRightIcon aria-hidden="true" size={16}/></a>
  </aside>
}
