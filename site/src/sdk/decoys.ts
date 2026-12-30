import { bytesToHex } from "@noble/hashes/utils.js"
import { check, checkCountV2, random } from "./core"
import { operation } from "./text"

export type DecoyOptions = {count?: number, profile?: "opaque" | "email" | "phone"}

function phone() {
  // SPEC 2.5. Each suffix has exactly two accepted draws.
  for (;;) {
    const byte = random(1)[0]
    if (byte < 200) return "+120255501" + String(byte % 100).padStart(2, "0")
  }
}

export function spawnDecoys(options: DecoyOptions = {}): string[] {
  return operation(() => {
    check(options !== null && typeof options === "object")
    const prototype = Object.getPrototypeOf(options)
    check(prototype === Object.prototype || prototype === null)
    check(Reflect.ownKeys(options).every(key => key === "count" || key === "profile"))
    const count = Object.hasOwn(options, "count") ? options.count : 3
    const profile = Object.hasOwn(options, "profile") ? options.profile : "opaque"
    check(typeof count === "number")
    checkCountV2(count)
    check(profile === "opaque" || profile === "email" || profile === "phone")

    if (profile === "phone") return Array.from({length: count}, phone)
    const suffix = profile === "email" ? "@example.invalid" : ""
    return Array.from({length: count}, () => bytesToHex(random(16)) + suffix)
  })
}
