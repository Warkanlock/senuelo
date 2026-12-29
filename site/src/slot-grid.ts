// A square of 18 x 18 cells with an 8 x 8 central recess and four
// registration points leaves exactly one cell per ciphertext byte.
// Build one coordinate map for all four layers.
function grid() {
  const cells = []
  const positions = new Map<number,number>()
  for (let y = 0; y < 18; y++) {
    for (let x = 0; x < 18; x++) {
      if (x >= 5 && x < 13 && y >= 5 && y < 13) continue
      if ((x === 0 || x === 17) && (y === 0 || y === 17)) continue
      positions.set(y*18+x, cells.length)
      cells.push({x:x*11-98, y:y*11-98})
    }
  }
  return {cells, positions}
}

export const {cells, positions} = grid()
