// Only the teaching view needs the writer's placement. Never persist it.
import { openBytes } from "./core"
import { encode, operation, write } from "./text"

export function sealDemo(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => {
    const [sealed, position] = write(key, context, value, decoys, 2)
    return {...sealed, position}
  })
}

// Rebuild the illustration from the authenticated labels. Generated decoys
// can repeat, even matching the input, so their text cannot tell us the role.
export function verifiedInputs(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  let position = -1
  const decoys:string[] = []
  const decoder = new TextDecoder("utf-8", {fatal:true, ignoreBOM:true})
  openBytes(key, encode(context), reference, record, 2, frames=>{
    for (const [index,frame] of frames.entries()) {
      if (frame[0]===1) position = index
      else decoys.push(decoder.decode(frame.subarray(3,3+frame[2])))
    }
  }).fill(0)
  return {position,decoys}
}
