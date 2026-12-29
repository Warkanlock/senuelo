import { sealBytes } from "./core"

const encoder = new TextEncoder()

export function operation<T>(run: () => T): T {
  try {
    return run()
  } catch {
    // Do not expose the failing slot, input or underlying library error.
    throw new Error("Field operation failed")
  }
}

export function encode(text: string, limit = 65535) {
  // TextEncoder would silently replace an unpaired UTF-16 surrogate with U+FFFD.
  if (typeof text !== "string" || text.length > limit || /[\ud800-\udfff]/u.test(text)) throw new Error()
  return encoder.encode(text)
}

export function write(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  if (!Array.isArray(decoys) || decoys.length !== 3) throw new Error()
  const candidates: Uint8Array[] = []
  try {
    for (const text of [value, decoys[0], decoys[1], decoys[2]]) candidates.push(encode(text, 253))
    return sealBytes(key, encode(context), candidates[0], candidates.slice(1))
  } finally {
    for (const bytes of candidates) bytes.fill(0)
  }
}
