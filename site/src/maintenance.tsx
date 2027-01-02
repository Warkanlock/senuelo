import { Fragment } from "react"
import { repo } from "./commands"

// The index can search these public answers without reading the visitor's sample.
export const maintenance = [
  {
    id:"field-error", title:"Troubleshoot “field operation failed”",
    text:"All failed field operations return the same error. If a write fails, roll back the transaction. Reproduce the problem with synthetic data and check the byte limits, decoy count and table schema. Keep keys and field values out of logs.",
    link:"Troubleshoot read and write errors", page:"Troubleshooting.md#find-the-failing-step"
  },
  {
    id:"wrong-key", title:"Check the key after a failed read",
    text:"A wrong key, a different field context or a missing row can all stop a read. Preserve the rows. Read the reference and key version (epoch) together and check that the reader uses that epoch’s key and the original context.",
    link:"Check a read after a restart or deployment", page:"Troubleshooting.md#a-read-fails-after-a-restart-or-deployment"
  },
  {
    id:"rotate-key", title:"Rotate a key",
    text:"Keep both keys available during rotation. Update readers to accept both epochs before writers switch to the new key. Replace each field and its reference together. Retain the old key while any reader or backup still needs it.",
    link:"Rotate one field in SQLite", page:"Key-management.md#rotate-one-field"
  },
  {
    id:"migrate-v1", title:"Migrate a v1 record to v2",
    text:"Existing fixed-count records can stay in v1. Before the first v2 write, deploy readers for both formats and store the version with each reference. To migrate, verify the v1 record, then replace the record and its reference in one transaction.",
    link:"Run the SQLite migration", page:"Storage.md#migrate-a-fixed-count-record"
  }
]

export function Maintenance() {
  return <section id="maintenance">
    <h2>Field maintenance</h2>
    {maintenance.map(({id,title,text,link,page})=><Fragment key={id}>
      <h3 id={id}>{title}</h3>
      <p>{text} <a href={repo+"/blob/main/docs/wiki/"+page}>{link}</a>.</p>
    </Fragment>)}
  </section>
}
