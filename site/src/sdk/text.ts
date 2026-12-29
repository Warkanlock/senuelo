import { checkDecoys, sealBytes, type Version } from "./core"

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

export function write(key: Uint8Array, context: string, value: string, decoys: readonly string[], version: Version = 1) {
  checkDecoys(version, decoys)
  const candidates: Uint8Array[] = []
  try {
    candidates.push(encode(value, 253))
    for (let i = 0, count = decoys.length; i < count; i++) candidates.push(encode(decoys[i], 253))
    return sealBytes(key, encode(context), candidates[0], candidates.slice(1), version)
  } finally {
    for (const bytes of candidates) bytes.fill(0)
  }
}
