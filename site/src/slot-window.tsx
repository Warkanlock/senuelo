import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr"
import type { Sample, Stage } from "./fixture"

// Both lists follow the slot selected in the stack, including after a read.
export const pageSize=4
const pageStart=(selected:number,size:number)=>selected-selected%size
export function visibleSlots({sample,selected,pageSize:size=pageSize}:Pick<WindowProps,"sample"|"selected"|"pageSize">) {
  const start=pageStart(selected,size)
  return sample.slots.slice(start,start+size)
}

type WindowProps = {pageSize?:number, stage:Stage, sample:Sample, selected:number, inspect:(index:number)=>void}

export function SlotWindow({sample,stage,selected,inspect,pageSize:size=pageSize}:WindowProps) {
  const count=sample.slots.length
  if (count<=size) return null
  const first=pageStart(selected,size)
  const noun=stage==="field"?"input":"slot"
  const label=stage==="field"?"Input":"Slot"
  return <div className="slot-window">
    <button type="button" aria-label={"Previous "+noun+"s"} disabled={!first}
      onClick={()=>inspect(first-size)}><CaretLeftIcon size={16}/></button>
    <select aria-label={"Show "+noun+"s"} value={first} onChange={e=>inspect(Number(e.target.value))}>
      {Array.from({length:Math.ceil(count/size)},(_,i)=>{
        const start=i*size, end=Math.min(count,start+size)-1
        return <option key={start} value={start}>{start===end?`${label} ${start}`:`${label}s ${start}–${end}`}</option>
      })}
    </select>
    <button type="button" aria-label={"Next "+noun+"s"} disabled={first+size>=count}
      onClick={()=>inspect(first+size)}><CaretRightIcon size={16}/></button>
  </div>
}
