// Before a write the plates illustrate the four inputs. Their decoration is
// independent of the text. Once sealed every cell comes from the actual record.
export const inputs = {
  code:"", token:"", context:"",
  slots:Array.from({length:4},(_,index)=>({
    index,start:0,nonce:"",tag:"",ciphertext:"",
    shades:Array.from({length:256},(_,i)=>((i*7+(i>>2)*3+index*11)^(i>>3))%4)
  }))
}

type RecordView = {record:string, code:string, token:string, context:string}
export function decodeRecord({record,...fields}:RecordView) {
  return {
    ...fields,
    slots:Array.from({length:4}, (_,index) => {
      const start = 4 + 296 * index
      const bytes = (offset:number, length:number) =>
        record.slice(2 * (start + offset), 2 * (start + offset + length))
      const ciphertext=bytes(24,256)
      const shades=Array.from({length:256},(_,i)=>parseInt(ciphertext.slice(2*i,2*i+2),16)>>6)
      return {index, start, nonce:bytes(0,24), ciphertext, tag:bytes(280,16),shades}
    })
  }
}

export type Sample = ReturnType<typeof decodeRecord>
export type Selection = {sample:Sample, selected:number, select:(index:number)=>void}
export type Stage = "field" | "stored" | "lookup"
