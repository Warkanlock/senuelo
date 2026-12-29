// Only public fixture fields are embedded by the build. A slot's position in
// this viewer never identifies the role of its encrypted value.
declare const SAMPLE: {
  code: string, token: string, context: string, value: string, record: string
}

export const email = SAMPLE
export const slots = Array.from({length: 4}, (_, index) => {
  const start = 4 + 296 * index
  const bytes = (offset: number, length: number) =>
    email.record.slice(2 * (start + offset), 2 * (start + offset + length))
  return {index, start, nonce: bytes(0, 24), ciphertext: bytes(24, 256), tag: bytes(280, 16)}
})

export type Selection = {selected: number, select: (index: number) => void}
