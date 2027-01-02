import { emailField, contextFor, describeValues } from "./demo"
import { hex } from "./fixture"
import { encrypt, generateKey, recover, rowIdsV2 } from "./sdk"
import { verifiedInputs } from "./sdk/demo"
import { joinRowsV2 } from "./sdk/rows"

// This is the same public fixture used by all seven downloadable examples.
export { emailField }
const context = contextFor(emailField,emailField.id)
export const decoyCount = emailField.decoys.length

export function encryptSample(email:string) {
  const key = generateKey()
  try {
    const decoys = emailField.decoys.map((address,i)=>address===email ? emailField.extra(i) : address)
    const {reference,rows} = encrypt(key,context,email,decoys)
    // Present the database in ID order. It never stores the position or role.
    rows.sort((a,b)=>hex(a.id).localeCompare(hex(b.id)))
    const stored = rows.map(({id,slot})=>({id:hex(id),value:hex(slot)}))
    return {
      reference:hex(reference), rows:stored,
      read() {
        const value = recover(key,context,reference,decoyCount,rows)
        // The public API returns only the original. For the diagram, verify the
        // labels on the same rows, including when two inputs happen to match.
        const ids = rowIdsV2(key,context,reference,decoyCount).map(hex)
        const record = joinRowsV2(key,context,reference,decoyCount,rows)
        const labels = verifiedInputs(key,context,reference,record)
        const entries = describeValues(labels.decoys,value,labels.position)
        return {
          value,
          entries:stored.map(({id})=>{
            const index = ids.indexOf(id)
            return {address:entries[index].text, original:index===labels.position}
          })
        }
      },
      clear() { key.fill(0) }
    }
  } catch (error) {
    key.fill(0)
    throw error
  }
}

export type EncryptedSample = ReturnType<typeof encryptSample>
export type EmailRead = ReturnType<EncryptedSample["read"]>
