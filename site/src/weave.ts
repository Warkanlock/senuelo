import { slots } from "./fixture"

export type Stage = "field" | "stored" | "lookup"
type Stroke = [number, number, number, number, number, number]

export const slotSize = 296
const round = (n: number) => Math.round(n * 10) / 10

// Keep the same quadratic path commands and byte order in every view, so the
// browser can interpolate one record between the three layouts.
function stroke(view: Stage, slot: number, i: number): Stroke {
  const t = i / (slotSize - 1)
  const x = 36 + 628 * t
  if (view === "stored") {
    const y = 70 + 70 * slot
    return [x, y - 22, x, y, x, y + 22]
  }

  const {sin, cos, PI} = Math
  const phase = 2 * PI * t
  const a = slot - 1.5
  const arch = sin(PI * t)
  const angle = phase * .96 + slot * .24
  const width = 24 + 35 * arch
  const center = x + 11 * a * sin(phase)
  const y = view === "lookup"
    ? 175 + a * (8 + 68 * (1 - t)) - 56 * sin(phase) * arch
    : 162 - 68 * sin(phase - .38 + a * .15) + a * (38 + 14 * cos(phase + 1.1))
  const dx = width * sin(angle) * .87
  const dy = width * cos(angle) * .75
  const bend = 14 * cos(angle + .32)
  return [center - dx, y - dy, center + bend, y + 12, center + dx, y + dy]
}

export function path([x, y, cx, cy, endX, endY]: Stroke) {
  return `M${round(x)} ${round(y)}Q${round(cx)} ${round(cy)} ${round(endX)} ${round(endY)}`
}

function bands(view: Stage) {
  return slots.map(({index, nonce, ciphertext, tag}) => {
    const bytes = nonce + ciphertext + tag
    const shades = ["", "", "", ""]
    const strokes = Array.from({length: slotSize}, (_, i) => {
      const curve = stroke(view, index, i)
      const value = parseInt(bytes.slice(i*2, i*2+2), 16)
      shades[value >> 6] += path(curve)
      return curve
    })
    return {shades, strokes}
  })
}

export const layouts = {field: bands("field"), stored: bands("stored"), lookup: bands("lookup")}

// The strokes lean and overlap. Match the pointer to the nearest curve,
// rather than interpreting its horizontal position as a byte offset.
export function nearest(view: Stage, x: number, y: number) {
  let best = Infinity
  let hit = {slot: 0, byte: 0}
  layouts[view].forEach(({strokes}, slot) => {
    strokes.forEach(([ax, ay, bx, by, cx, cy], byte) => {
      // A quadratic stays inside the bounds of its three control points.
      const outside = Math.max(0, Math.min(ax, bx, cx) - x, x - Math.max(ax, bx, cx))
      if (outside * outside >= best) return
      // Eight segments approximate these short quadratic curves within one SVG unit.
      let px = ax, py = ay
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, u = 1 - t
        const qx = u*u*ax + 2*u*t*bx + t*t*cx
        const qy = u*u*ay + 2*u*t*by + t*t*cy
        const dx = qx - px, dy = qy - py
        const k = Math.min(1, Math.max(0, ((x-px)*dx + (y-py)*dy) / (dx*dx + dy*dy || 1)))
        const distance = (x-px-k*dx)**2 + (y-py-k*dy)**2
        if (distance < best) {
          best = distance
          hit = {slot, byte}
        }
        px = qx
        py = qy
      }
    })
  })
  return hit
}
