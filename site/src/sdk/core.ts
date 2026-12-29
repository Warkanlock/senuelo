// Wire format v1. Keep the byte operations independent of the UTF-8 interface.
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js"
import { equalBytes } from "@noble/ciphers/utils.js"
import { extract, expand } from "@noble/hashes/hkdf.js"
import { hmac } from "@noble/hashes/hmac.js"
import { sha256 } from "@noble/hashes/sha2.js"

const encoder = new TextEncoder()
const header = Uint8Array.of(0x53, 0x4e, 0x4c, 1)
const lookupLabel = encoder.encode("senuelo/v1/lookup")
const slotsLabel = encoder.encode("senuelo/v1/slots")
const slotSize = 296
const recordSize = header.length + 4 * slotSize

function check(valid: boolean) {
  if (!valid) throw new Error("Field operation failed")
}

export function random(length: number) {
  const bytes = new Uint8Array(length)
  check(globalThis.crypto.getRandomValues(bytes) === bytes)
  return bytes
}

function validate(key: Uint8Array, context: Uint8Array) {
  check(key instanceof Uint8Array && key.length === 32)
  check(context instanceof Uint8Array && context.length > 0 && context.length <= 65535)
}

function withKeys<T>(key: Uint8Array, context: Uint8Array, reference: Uint8Array,
                     use: (token: Uint8Array, slotsKey: Uint8Array) => T): T {
  check(reference instanceof Uint8Array && reference.length === 32)
  const prk = extract(sha256, key, reference)
  let lookupKey, slotsKey
  try {
    lookupKey = expand(sha256, prk, lookupLabel, 32)
    slotsKey = expand(sha256, prk, slotsLabel, 32)
    const length = Uint8Array.of(context.length >>> 8, context.length)
    const token = hmac.create(sha256, lookupKey)
      .update(header).update(reference).update(length).update(context).digest()
    return use(token, slotsKey)
  } finally {
    prk.fill(0)
    lookupKey?.fill(0)
    slotsKey?.fill(0)
  }
}

export function lookupBytes(key: Uint8Array, context: Uint8Array, reference: Uint8Array) {
  validate(key, context)
  return withKeys(key, context, reference, token => token)
}

function aad(token: Uint8Array, index: number) {
  const data = new Uint8Array(37)
  data.set(header)
  data.set(token, 4)
  data[36] = index
  return data
}

function distinct(nonces: Uint8Array[]) {
  let duplicate = 0
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < i; j++) duplicate |= Number(equalBytes(nonces[i], nonces[j]))
  }
  return duplicate === 0
}

function frame(role: number, value: Uint8Array) {
  const bytes = new Uint8Array(256)
  bytes[0] = role
  bytes[2] = value.length
  bytes.set(value, 3)
  return bytes
}

export function sealBytes(key: Uint8Array, context: Uint8Array, value: Uint8Array, decoys: Uint8Array[]) {
  validate(key, context)
  check(Array.isArray(decoys) && decoys.length === 3)
  const candidates = [value, decoys[0], decoys[1], decoys[2]]
  for (const item of candidates) check(item instanceof Uint8Array && item.length <= 253)
  const draws = random(129)
  const frames = candidates.map((item, index) => frame(Number(index === 0), item))
  try {
    // A copy prevents the reference's backing buffer from revealing the position draw.
    const reference = draws.slice(0, 32)
    const position = draws[32] & 3
    const nonces = frames.map((_, i) => draws.subarray(33 + 24*i, 57 + 24*i))
    check(distinct(nonces))
    // SPEC 5.2. Move a whole frame across each adjacent boundary using a mask.
    for (let i = 0; i < 3; i++) {
      const mask = (i - position) >> 31
      for (let j = 0; j < 256; j++) {
        const swap = (frames[i][j] ^ frames[i+1][j]) & mask
        frames[i][j] ^= swap
        frames[i+1][j] ^= swap
      }
    }
    return withKeys(key, context, reference, (token, slotsKey) => {
      const record = new Uint8Array(recordSize)
      record.set(header)
      for (let i = 0; i < 4; i++) {
        const offset = 4 + i * slotSize
        const cipher = xchacha20poly1305(slotsKey, nonces[i], aad(token, i))
        record.set(nonces[i], offset)
        record.set(cipher.encrypt(frames[i]), offset + 24)
      }
      return [{reference, token, record}, position] as const
    })
  } finally {
    draws.fill(0)
    for (const bytes of frames) bytes.fill(0)
  }
}

// SPEC 6.1. Scan all authenticated frames and all padding before slicing a value.
// The fixed scan avoids a role-dependent index. JavaScript makes no timing guarantee.
export function selectFrame(frames: Uint8Array[], authenticated: boolean) {
  check(frames.length === 4 && frames.every(frame => frame.length === 256))
  const selected = new Uint8Array(256)
  let count = 0, invalid = Number(!authenticated)
  try {
    for (const bytes of frames) {
      const role = bytes[0]
      const length = bytes[1] * 256 + bytes[2]
      invalid |= role >>> 1
      invalid |= Number(length > 253)
      count += role
      for (let j = 0; j < 256; j++) {
        const padding = (2 + length - j) >> 31
        invalid |= bytes[j] & padding
        selected[j] |= bytes[j] & -role
      }
    }
    check(invalid === 0 && count === 1)
    return selected.slice(3, 3 + selected[2])
  } finally {
    selected.fill(0)
  }
}

export function openBytes(key: Uint8Array, context: Uint8Array, reference: Uint8Array, record: Uint8Array) {
  validate(key, context)
  check(record instanceof Uint8Array && record.length === recordSize && equalBytes(header, record.subarray(0, 4)))
  return withKeys(key, context, reference, (token, slotsKey) => {
    const frames: Uint8Array[] = []
    const nonces: Uint8Array[] = []
    let authenticated = true
    try {
      for (let i = 0; i < 4; i++) {
        const offset = 4 + i * slotSize
        const nonce = record.subarray(offset, offset + 24)
        nonces.push(nonce)
        try {
          const cipher = xchacha20poly1305(slotsKey, nonce, aad(token, i))
          frames.push(cipher.decrypt(record.subarray(offset + 24, offset + slotSize)))
        } catch {
          authenticated = false
          frames.push(new Uint8Array(256))
        }
      }
      return selectFrame(frames, distinct(nonces) && authenticated)
    } finally {
      for (const bytes of frames) bytes.fill(0)
    }
  })
}
