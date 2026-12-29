// UTF-8 application interface. Keep the key outside the data store.
import { lookupBytes, openBytes, random, type Version } from "./core"
import { encode, operation, write } from "./text"

export function generateKey() {
  return operation(() => random(32))
}

export function seal(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => write(key, context, value, decoys)[0])
}

export function sealV2(key: Uint8Array, context: string, value: string, decoys: readonly string[]) {
  return operation(() => write(key, context, value, decoys, 2)[0])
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
