// Each sample is a recorded write of synthetic data. The browser receives
// only the display fields, public context and outputs of that write.
declare const SAMPLES: {
  code:string, token:string, context:string, value:string, record:string
}[]

export const samples = SAMPLES.map(({record,...fields}) => ({
  ...fields,
  slots:Array.from({length:4}, (_,index) => {
    const start = 4 + 296 * index
    const bytes = (offset:number, length:number) =>
      record.slice(2 * (start + offset), 2 * (start + offset + length))
    return {index, start, nonce:bytes(0,24), ciphertext:bytes(24,256), tag:bytes(280,16)}
  })
}))

export type Sample = typeof samples[number]
export type Selection = {sample:Sample, selected:number, select:(index:number)=>void}
