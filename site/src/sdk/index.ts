// UTF-8 application interface. Keep the key outside the data store.
import { lookupBytes, openBytes, random, type Version } from "./core"
import { spawnDecoys, type DecoyOptions } from "./decoys"
import { joinRowsV2, splitRowsV2, type RowV2 } from "./rows"
import { encode, operation, write } from "./text"

export { spawnDecoys, type DecoyOptions }
export { rowIdsV2, type RowV2 } from "./rows"
export { sealRowsV2 as encrypt, openRowsV2 as recover }

export function generateKey() {
  return operation(() => random(32))
}

export function encryptAuto(key: Uint8Array, context: string, value: string, options?: DecoyOptions) {
  return sealRowsV2(key, context, value, spawnDecoys(options))
}

export function sealAutoV2(key: Uint8Array, context: string, value: string, options?: DecoyOptions) {
  return sealV2(key, context, value, spawnDecoys(options))
}

export function seal(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => write(key, context, value, decoys)[0])
}

export function sealV2(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => write(key, context, value, decoys, 2)[0])
}

export function sealRowsV2(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => {
    const [{reference, record}] = write(key, context, value, decoys, 2)
    return {reference, rows: splitRowsV2(key, context, reference, record)}
  })
}

export function lookup(key: Uint8Array, context: string, reference: Uint8Array) {
  return operation(() => lookupBytes(key, encode(context), reference))
}

export function lookupV2(key: Uint8Array, context: string, reference: Uint8Array) {
  return operation(() => lookupBytes(key, encode(context), reference, 2))
}

export function open(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  return read(1, key, context, reference, record)
}

export function openV2(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  return read(2, key, context, reference, record)
}

export function openRowsV2(key: Uint8Array, context: string, reference: Uint8Array, count: number, rows: readonly RowV2[]) {
  return operation(() => openV2(key, context, reference, joinRowsV2(key, context, reference, count, rows)))
}

export function openAny(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  return read("any", key, context, reference, record)
}

function read(version: Version | "any", key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array) {
  return operation(() => {
    const bytes = openBytes(key, encode(context), reference, record, version)
    try {
      // Preserve a leading U+FEFF and reject malformed UTF-8.
      return new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes)
    } finally {
      bytes.fill(0)
    }
  })
}
