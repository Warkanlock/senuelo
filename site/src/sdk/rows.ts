import { check, checkCountV2, headerV2, parseRecord, rowIdsBytesV2, slotSize } from "./core"
import { encode, operation } from "./text"

export type RowV2 = {id: Uint8Array, slot: Uint8Array}

export function rowIdsV2(key: Uint8Array, context: string, reference: Uint8Array, count: number) {
  return operation(() => rowIdsBytesV2(key, encode(context), reference, count))
}

// Only split a freshly sealed record. A layout change requires a new seal.
export function splitRowsV2(key: Uint8Array, context: string, reference: Uint8Array, record: Uint8Array): RowV2[] {
  const {header, slots} = parseRecord(record, 2)
  return rowIdsV2(key, context, reference, slots - 1).map((id, i) => {
    const start = header.length + i * slotSize
    // Copy even when record is a Node Buffer, whose slice shares its backing store.
    return {id, slot: new Uint8Array(record.subarray(start, start + slotSize))}
  })
}

export function joinRowsV2(key: Uint8Array, context: string, reference: Uint8Array, count: number, rows: readonly RowV2[]) {
  checkCountV2(count)
  check(Array.isArray(rows) && rows.length === count + 1)
  const slots = new Map<string, Uint8Array>()
  for (let i = 0; i <= count; i++) {
    const row = rows[i]
    check(row !== null && typeof row === "object")
    const {id, slot} = row
    check(id instanceof Uint8Array && id.length === 32)
    check(slot instanceof Uint8Array && slot.length === slotSize)
    const address = id.join(",")
    check(!slots.has(address))
    slots.set(address, slot)
  }

  const ids = rowIdsV2(key, context, reference, count)
  const header = headerV2(count)
  const record = new Uint8Array(header.length + ids.length * slotSize)
  record.set(header)
  for (const [i, id] of ids.entries()) {
    const slot = slots.get(id.join(","))
    check(slot !== undefined)
    record.set(slot, header.length + i * slotSize)
  }
  return record
}
