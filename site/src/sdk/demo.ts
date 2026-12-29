// Only the teaching view needs the writer's placement. Never persist it.
import { operation, write } from "./text"

export function sealDemo(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => {
    const [sealed, position] = write(key, context, value, decoys, 2)
    return {...sealed, position}
  })
}
