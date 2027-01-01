import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr"
import type { Sample, Stage } from "./fixture"

// Both lists follow the slot selected in the stack, including after a read.
export const pageSize=4
const pageStart=(selected:number)=>selected-selected%pageSize
export function visibleSlots({sample,selected}:Pick<WindowProps,"sample"|"selected">) {
  const start=pageStart(selected)
  return sample.slots.slice(start,start+pageSize)
}

type WindowProps = {stage:Stage, sample:Sample, selected:number, inspect:(index:number)=>void}

export function SlotWindow({sample,stage,selected,inspect}:WindowProps) {
  const count=sample.slots.length
  if (count<=pageSize) return null
  const first=pageStart(selected)
  const noun=stage==="field"?"input":"slot"
  const label=stage==="field"?"Input":"Slot"
  return <div className="slot-window">
    <button type="button" aria-label={"Previous "+noun+"s"} disabled={!first}
      onClick={()=>inspect(first-pageSize)}><CaretLeftIcon size={16}/></button>
    <select aria-label={"Show "+noun+"s"} value={first} onChange={e=>inspect(Number(e.target.value))}>
      {Array.from({length:Math.ceil(count/pageSize)},(_,i)=>{
        const start=i*pageSize, end=Math.min(count,start+pageSize)-1
        return <option key={start} value={start}>{start===end?`${label} ${start}`:`${label}s ${start}–${end}`}</option>
      })}
    </select>
    <button type="button" aria-label={"Next "+noun+"s"} disabled={first+pageSize>=count}
      onClick={()=>inspect(first+pageSize)}><CaretRightIcon size={16}/></button>
  </div>
}
