import { useRef, useState } from "react"
import { MinusIcon, PlusIcon } from "@phosphor-icons/react/ssr"

type CountProps = {
  count:number
  decoys?:readonly string[]
  changeCount:(count:number,retained?:readonly string[])=>void
}

export function DecoyCount({count,changeCount,decoys}:CountProps) {
  // Typing 10 passes through 1. Keep the original inputs through that edit.
  const retained = useRef<readonly string[]>(undefined)
  const [blank,setBlank] = useState(false)
  function update(value:number) {
    setBlank(false)
    if (!Number.isFinite(value)) return
    if (retained.current && decoys && decoys.length>retained.current.length) retained.current = decoys
    changeCount(Math.min(255,Math.max(1,Math.round(value))),retained.current)
  }
  return <div className="decoy-count">
    <button type="button" aria-label="Remove decoy" disabled={count===1} onClick={()=>update(count-1)}>
      <MinusIcon size={14} weight="bold" aria-hidden="true"/>
    </button>
    <label>
      <input id="decoy-count" name="decoy-count" type="number" inputMode="numeric" autoComplete="off" min={1} max={255} required
        title="Choose 1 to 255 decoys" aria-label="Decoy count" value={blank?"":count}
        style={{width:(String(count).length+.35)+"ch"}}
        onFocus={e=>{retained.current=decoys; e.currentTarget.select()}}
        onBlur={()=>{retained.current=undefined; setBlank(false)}}
        onChange={e=>e.currentTarget.value==="" ? setBlank(true) : update(e.currentTarget.valueAsNumber)}/>
      <span>{count===1?"decoy":"decoys"}</span>
    </label>
    <button type="button" aria-label="Add decoy" disabled={count===255} onClick={()=>update(count+1)}>
      <PlusIcon size={14} weight="bold" aria-hidden="true"/>
    </button>
  </div>
}
