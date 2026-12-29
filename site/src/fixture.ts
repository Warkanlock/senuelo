import { headerV2, parseRecord, slotSize } from "./sdk/core"

export const hex = (bytes:Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")

const recordBytes = (slots:number) => headerV2(slots-1).length+slotSize*slots

// Input plates are illustrations. Reuse the four decorative patterns until
// sealing replaces them with the actual bytes of the encrypted slots.
const patterns = Array.from({length:4},(_,index)=>
  Array.from({length:256},(_,i)=>((i*7+(i>>2)*3+index*11)^(i>>3))%4))

export function inputs(slotCount:number):Sample {
  return {
    code:"", token:"", recordBytes:recordBytes(slotCount),
    slots:Array.from({length:slotCount},(_,index)=>({
      index,start:0,ciphertext:"",shades:patterns[index%patterns.length]
    }))
  }
}

// Only the demo writer supplies this view. The SDK authenticates the entire
// record separately when the visitor opens it.
export function decodeRecord({record,reference,token}:{record:Uint8Array,reference:Uint8Array,token:Uint8Array}) {
  const {header,slots} = parseRecord(record,2)
  return {
    code:hex(reference), token:hex(token), recordBytes:record.length,
    slots:Array.from({length:slots}, (_,index) => {
      const start = header.length + slotSize * index
      const bytes = record.subarray(start+24,start+280)
      return {index, start, ciphertext:hex(bytes), shades:Array.from(bytes,byte=>byte>>6)}
    })
  }
}

export type Sample = ReturnType<typeof decodeRecord>
export type Selection = {sample:Sample, selected:number, select:(index:number)=>void}
export type Stage = "field" | "stored" | "lookup"
