import { headerV2, parseRecord, slotSize, type Version } from "./sdk/core"

export const hex = (bytes:Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")

export const recordBytes = (slots:number) => headerV2(slots-1).length+slotSize*slots

// Both layouts include the app's reference. Each lookup ID takes 32 bytes.
export function storageSizes(slots:number) {
  const reference = 32, id = 32
  return {
    packed:reference + id + recordBytes(slots),
    rows:reference + slots*(id+slotSize)
  }
}

// Input plates are illustrations. Reuse the four decorative patterns until
// sealing replaces them with the actual bytes of the encrypted slots.
const patterns = Array.from({length:4},(_,index)=>
  Array.from({length:256},(_,i)=>((i*7+(i>>2)*3+index*11)^(i>>3))%4))

export function inputs(slotCount:number):Sample {
  return {
    code:"", token:"", recordBytes:recordBytes(slotCount),
    slots:Array.from({length:slotCount},(_,index)=>({
      index,start:0,preview:"",ciphertext:"",shades:patterns[index%patterns.length]
    }))
  }
}

export function decodeRecord({record,reference,token}:{record:Uint8Array,reference:Uint8Array,token:Uint8Array}, version:Version) {
  const {header,slots} = parseRecord(record,version)
  return {
    code:hex(reference), token:hex(token), recordBytes:record.length,
    slots:Array.from({length:slots}, (_,index) => {
      const start = header.length + slotSize * index
      const bytes = record.subarray(start+24,start+280)
      // Match the shortened complete entry shown in the separate-row table.
      const end = start+slotSize
      const preview = hex(record.subarray(start,start+4))+"…"+hex(record.subarray(end-4,end))
      return {index, start, preview, ciphertext:hex(bytes), shades:Array.from(bytes,byte=>byte>>6)}
    })
  }
}

export type Sample = ReturnType<typeof decodeRecord>
export type Selection = {sample:Sample, selected:number, select:(index:number)=>void}
export type Stage = "field" | "stored" | "lookup"
