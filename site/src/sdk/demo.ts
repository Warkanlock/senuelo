// Only the teaching view needs the writer's placement. Never persist it.
import { openBytes } from "./core"
import { encode, operation, write } from "./text"

export function sealDemo(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => {
    const [sealed, position] = write(key, context, value, decoys, 2)
    return {...sealed, position}
  })
}

// Rebuild the illustration from the authenticated label, never from a stored index.
export function verifiedPosition(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  let position = -1
  openBytes(key, encode(context), reference, record, 2, index=>{ position=index }).fill(0)
  return position
}
