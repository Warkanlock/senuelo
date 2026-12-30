// Keep the wire operations independent of the UTF-8 interface.
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js"
import { equalBytes } from "@noble/ciphers/utils.js"
import { extract, expand } from "@noble/hashes/hkdf.js"
import { hmac } from "@noble/hashes/hmac.js"
import { sha256 } from "@noble/hashes/sha2.js"

const encoder = new TextEncoder()
export type Version = 1 | 2

function parameters(version: Version) {
  return {
    prefix: Uint8Array.of(0x53, 0x4e, 0x4c, version),
    lookupLabel: encoder.encode(`senuelo/v${version}/lookup`),
    slotsLabel: encoder.encode(`senuelo/v${version}/slots`),
  }
}

const formats = {1: parameters(1), 2: parameters(2)}
const rowsLabel = encoder.encode("senuelo/v2/rows/1")
export const slotSize = 296

export function check(valid: boolean): asserts valid {
  if (!valid) throw new Error("Field operation failed")
}

export function checkCountV2(count: number) {
  check(Number.isInteger(count) && count >= 1 && count <= 255)
}

export function checkDecoys(version: Version, decoys: readonly unknown[]) {
  check(Array.isArray(decoys))
  if (version === 1) check(decoys.length === 3)
  else checkCountV2(decoys.length)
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

function withKeys<T>(version: Version, key: Uint8Array, context: Uint8Array, reference: Uint8Array,
                     use: (token: Uint8Array, derivedKey: Uint8Array) => T,
                     label = formats[version].slotsLabel): T {
  check(reference instanceof Uint8Array && reference.length === 32)
  const {prefix, lookupLabel} = formats[version]
  const prk = extract(sha256, key, reference)
  let lookupKey, derivedKey
  try {
    lookupKey = expand(sha256, prk, lookupLabel, 32)
    derivedKey = expand(sha256, prk, label, 32)
    const length = Uint8Array.of(context.length >>> 8, context.length)
    const token = hmac.create(sha256, lookupKey)
      .update(prefix).update(reference).update(length).update(context).digest()
    return use(token, derivedKey)
  } finally {
    prk.fill(0)
    lookupKey?.fill(0)
    derivedKey?.fill(0)
  }
}

export function lookupBytes(key: Uint8Array, context: Uint8Array, reference: Uint8Array, version: Version = 1) {
  validate(key, context)
  return withKeys(version, key, context, reference, token => token)
}

export function rowIdsBytesV2(key: Uint8Array, context: Uint8Array, reference: Uint8Array, count: number) {
  validate(key, context)
  checkCountV2(count)
  return withKeys(2, key, context, reference, (token, addressKey) => {
    const message = Uint8Array.of(...token, count, 0)
    const ids: Uint8Array[] = []
    for (let i = 0; i <= count; i++) {
      message[message.length - 1] = i
      ids.push(hmac(sha256, addressKey, message))
    }
    check(distinct(ids))
    return ids
  }, rowsLabel)
}

function aad(header: Uint8Array, token: Uint8Array, index: number) {
  const data = new Uint8Array(header.length + 33)
  data.set(header)
  data.set(token, header.length)
  data[data.length - 1] = index
  return data
}

function distinct(values: Uint8Array[]) {
  // Nonces and row IDs are public. Compare exact byte sequences without a quadratic scan.
  return new Set(values.map(value => value.join(","))).size === values.length
}

function drawPosition(slots: number) {
  // SPEC 10.3. A complete set of residues avoids bias for non-power-of-two counts.
  const limit = 256 - 256 % slots
  for (;;) {
    const byte = random(1)
    const draw = byte[0]
    byte.fill(0)
    if (draw < limit) return draw % slots
  }
}

function frame(role: number, value: Uint8Array) {
  const bytes = new Uint8Array(256)
  bytes[0] = role
  bytes[2] = value.length
  bytes.set(value, 3)
  return bytes
}

export function headerV2(count: number) {
  return Uint8Array.of(...formats[2].prefix, count)
}

export function sealBytes(key: Uint8Array, context: Uint8Array, value: Uint8Array, decoys: Uint8Array[], version: Version = 1) {
  validate(key, context)
  checkDecoys(version, decoys)
  const candidates = [value, ...decoys]
  for (const item of candidates) check(item instanceof Uint8Array && item.length <= 253)
  const header = version === 1 ? formats[1].prefix : headerV2(decoys.length)
  // V1 packs the position byte before the nonces in its single draw.
  const start = version === 1 ? 33 : 32
  const draws = random(start + candidates.length * 24)
  const frames = candidates.map((item, index) => frame(Number(index === 0), item))
  try {
    // A copy prevents the reference's backing buffer from revealing the position draw.
    const reference = draws.slice(0, 32)
    const nonces = frames.map((_, i) => draws.subarray(start + 24*i, start + 24*(i+1)))
    check(distinct(nonces))
    const position = version === 1 ? draws[32] & 3 : drawPosition(frames.length)
    // SPEC 5.2. Move a whole frame across each adjacent boundary using a mask.
    for (let i = 0; i < frames.length - 1; i++) {
      const mask = (i - position) >> 31
      for (let j = 0; j < 256; j++) {
        const swap = (frames[i][j] ^ frames[i+1][j]) & mask
        frames[i][j] ^= swap
        frames[i+1][j] ^= swap
      }
    }
    return withKeys(version, key, context, reference, (token, slotsKey) => {
      const record = new Uint8Array(header.length + frames.length * slotSize)
      record.set(header)
      for (let i = 0; i < frames.length; i++) {
        const offset = header.length + i * slotSize
        const cipher = xchacha20poly1305(slotsKey, nonces[i], aad(header, token, i))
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
  check(frames.length >= 2 && frames.length <= 256 && frames.every(frame => frame.length === 256))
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

export function parseRecord(record: Uint8Array, expected: Version | "any"): {
  version: Version, header: Uint8Array, slots: number
} {
  check(record instanceof Uint8Array && record.length >= 4)
  const version = expected === "any" ? record[3] : expected
  check(version === 1 || version === 2)
  check(equalBytes(formats[version].prefix, record.subarray(0, 4)))
  const header = record.subarray(0, version === 1 ? 4 : 5)
  const slots = version === 1 ? 4 : header[4] + 1
  check(slots >= 2 && record.length === header.length + slots * slotSize)
  return {version, header, slots}
}

export function openBytes(key: Uint8Array, context: Uint8Array, reference: Uint8Array, record: Uint8Array,
                          expected: Version | "any" = 1, onVerified?: (frames:readonly Uint8Array[])=>void) {
  validate(key, context)
  const {version, header, slots} = parseRecord(record, expected)
  return withKeys(version, key, context, reference, (token, slotsKey) => {
    const frames: Uint8Array[] = []
    const nonces: Uint8Array[] = []
    let authenticated = true
    try {
      for (let i = 0; i < slots; i++) {
        const offset = header.length + i * slotSize
        const nonce = record.subarray(offset, offset + 24)
        nonces.push(nonce)
        try {
          const cipher = xchacha20poly1305(slotsKey, nonce, aad(header, token, i))
          frames.push(cipher.decrypt(record.subarray(offset + 24, offset + slotSize)))
        } catch {
          authenticated = false
          frames.push(new Uint8Array(256))
        }
      }
      const value = selectFrame(frames, distinct(nonces) && authenticated)
      // Only the guide inspects the inputs, after the complete record has passed verification.
      if (onVerified) {
        try { onVerified(frames) }
        catch (error) { value.fill(0); throw error }
      }
      return value
    } finally {
      for (const bytes of frames) bytes.fill(0)
    }
  })
}
