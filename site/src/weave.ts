// One stroke per byte. Brightness encodes the high two bits of the byte.
// The three views change the geometry only. No role information is used.
export function weave(slot: number, bytes: string, view: string) {
  const paths = ["", "", "", ""]
  const { PI, sin, cos } = Math
  const point = (n: number) => Math.round(10 * n) / 10
  const count = bytes.length / 2
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const phase = 2 * PI * t
    const a = slot - 1.5
    const arch = sin(PI * t)
    const angle = phase * 0.96 + slot * 0.24
    const width = 24 + 35 * arch
    const x = 36 + t * 628
    const level = parseInt(bytes.slice(i * 2, i * 2 + 2), 16) >> 6
    if (view === "stored") {
      const y = 70 + 70 * slot
      paths[level] += `M${point(x)} ${y-22}v44`
      continue
    }
    const center = x + 11 * a * sin(phase)
    const y = view === "lookup"
      ? 175 + a * (8 + 68 * (1 - t)) - 56 * sin(phase) * arch
      : 162 - 68 * sin(phase - 0.38 + a * 0.15) + a * (38 + 14 * cos(phase + 1.1))
    const dx = width * sin(angle) * 0.87
    const dy = width * cos(angle) * 0.75
    const bend = 14 * cos(angle + 0.32)
    paths[level] += `M${point(center-dx)} ${point(y-dy)}Q${point(center+bend)} ${point(y+12)} ${point(center+dx)} ${point(y+dy)}`
  }
  return paths
}
