import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react"
import {
  ArrowRightIcon, CaretDownIcon, CheckCircleIcon, DatabaseIcon, KeyIcon,
  LockKeyIcon, ArrowCounterClockwiseIcon
} from "@phosphor-icons/react/ssr"
import { emailField, encryptSample, type EmailRead, type EncryptedSample } from "./email-sample"
import { short } from "./demo"

export function useEmailDemo() {
  const [email,setEmail] = useState(emailField.value)
  const [sample,setSample] = useState<EncryptedSample|null>(null)
  const [opened,reveal] = useState<EmailRead|null>(null)
  const [selected,select] = useState<number|null>(1)
  const [ready,setReady] = useState(false)
  const [error,warn] = useState("")
  const [message,announce] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const saved = useRef<EncryptedSample|null>(null)

  function replace(next:EncryptedSample|null) {
    saved.current?.clear()
    saved.current = next
    setSample(next)
    reveal(null)
    select(1)
    warn("")
    announce("")
  }

  function write(address:string,initial=false) {
    try {
      replace(encryptSample(address))
      if (!initial) announce("Saved a new reference and four encrypted rows. Expand any row to inspect it.")
    } catch {
      replace(null)
      warn("This browser couldn’t encrypt the sample. Try again or run the example below.")
    }
  }

  useEffect(()=>{
    write(emailField.value,true)
    setReady(true)
    return ()=>saved.current?.clear()
  },[])

  function edit(value:string) {
    setEmail(value)
    replace(null)
  }

  function submit(event:FormEvent) {
    event.preventDefault()
    if (!email || input.current?.validity.typeMismatch) {
      warn("Enter a sample email address, such as alerts@example.org.")
    } else if (new TextEncoder().encode(email).length>253) {
      warn("This address is too long. Use a sample of 253 bytes or fewer.")
    } else {
      write(email)
      return
    }
    input.current?.focus()
  }

  function reset() {
    setEmail(emailField.value)
    write(emailField.value)
    input.current?.focus()
  }

  function toggle() {
    if (!sample) return
    if (opened) {
      reveal(null)
      announce("Showing encrypted rows. Addresses and labels are hidden.")
      return
    }
    try {
      const result = sample.read()
      reveal(result)
      announce("The app checked all four rows and returned "+result.value+".")
    } catch {
      replace(null)
      warn("The app couldn’t verify every row. Encrypt the sample again to start over.")
    }
  }

  return {email,ready,sample,opened,selected,message,error,input,select,submit,edit,reset,toggle}
}

type Demo = ReturnType<typeof useEmailDemo>

function RowContents({id,value}:{id:string,value:string}) {
  return <details className="raw-row">
    <summary>
      <span className="show-bytes">View all {id.length/2+value.length/2} bytes</span>
      <span className="hide-bytes">Hide stored bytes</span>
    </summary>
    <dl>
      <dt>Row ID · {id.length/2} bytes</dt><dd>{id}</dd>
      <dt>Encrypted value and label · {value.length/2} bytes</dt><dd>{value}</dd>
    </dl>
  </details>
}

function DatabaseRows({demo}:{demo:Demo}) {
  const {sample,selected,select,opened} = demo
  if (!sample) return null
  return <>
    <details className="record-ref" key={sample.reference}>
      <summary><span>Main table reference</span><code>{short(sample.reference)}</code>
        <CaretDownIcon size={15} aria-hidden="true"/></summary>
      <p>The email column now holds this 32-byte reference. The app needs its key and the field details to find the rows.</p>
      <code>{sample.reference}</code>
    </details>
    <div className="db-rows" data-opened={!!opened}>
      <div className="db-heading" aria-hidden="true">
        <span>Row ID</span><span>{opened ? "Address and role" : "Encrypted value"}</span>
      </div>
      <ol aria-label={opened ? "Rows after the app checked their labels" : "Encrypted rows in the second table"}>
        {sample.rows.map(({id,value},i)=>{
          const active = selected===i
          const entry = opened?.entries[i]
          return <li key={i} data-original={entry?.original || undefined}>
            <button type="button" className="db-row" aria-expanded={active} aria-controls={"row-"+i}
              onClick={()=>select(active ? null : i)}>
              <span className="sr-only">Row {i+1}, ID </span>
              <code>{id.slice(0,8)}…</code>
              {entry
                ? <span className="row-address"><code>{entry.address}</code><strong>{entry.original ? "Original" : "Decoy"}</strong></span>
                : <code className="row-value">{value.slice(0,24)}…</code>}
              <CaretDownIcon size={16} aria-hidden="true"/>
            </button>
            <div id={"row-"+i} className="row-detail" hidden={!active} tabIndex={-1}>
              {active && <>
                <p>{entry ? (entry.original ? "This is the address the app returns." : "This is a made-up address. The app discards it.")
                  : "The label that identifies the original is encrypted too."}</p>
                <RowContents key={id} id={id} value={value}/>
              </>}
            </div>
          </li>
        })}
      </ol>
    </div>
  </>
}

function ReadButton({demo,diagram=false}:{demo:Demo,diagram?:boolean}) {
  function read(event:MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget
    demo.toggle()
    if (!diagram) requestAnimationFrame(()=>{
      const result = document.querySelector(".email-result")
      const target = result ?? button
      if (target.getBoundingClientRect().bottom>innerHeight) target.scrollIntoView({block:"nearest"})
    })
  }
  return <button type="button" className="read-email" onClick={read}>
    {demo.opened ? <DatabaseIcon size={19} aria-hidden="true"/> : <KeyIcon size={19} aria-hidden="true"/>}
    {diagram
      ? (demo.opened ? "Hide row labels" : "Reveal row labels")
      : (demo.opened ? "Show encrypted rows" : "Read with app key")}
    <ArrowRightIcon size={16} aria-hidden="true"/>
  </button>
}

export function EmailDemo({demo}:{demo:Demo}) {
  const {ready,input,email,sample,opened,error} = demo
  return <section className="email-demo" aria-label="Email demo" id="demo" tabIndex={-1}>
    <form onSubmit={demo.submit} noValidate autoComplete="off">
      <div className="email-label">
        <label htmlFor="sample-email">Sample email</label>
        {ready && (error || email!==emailField.value) ?
          <button type="button" className="reset-email" onClick={demo.reset}>
            <ArrowCounterClockwiseIcon aria-hidden="true" size={15}/>Reset sample
          </button> : <span id="local-note">Runs in this tab</span>}
      </div>
      <div className="email-entry">
        <input ref={input} type="email" id="sample-email" value={email} disabled={!ready}
          placeholder={emailField.value} autoComplete="off" spellCheck={false} autoCapitalize="off"
          onChange={event=>demo.edit(event.currentTarget.value)} aria-invalid={!!error}
          aria-describedby={error ? "email-error" : "email-help"}/>
        <button type="submit" className="action" disabled={!ready}>
          <LockKeyIcon size={17} aria-hidden="true"/>Encrypt
        </button>
      </div>
      <span id="email-help" className="sr-only">Use a made-up address. The demo runs in memory in this tab.</span>
    </form>
    {sample ? <>
      <DatabaseRows demo={demo}/>
      <div className="read-line">
        <ReadButton demo={demo}/>
        <a href="#how">See the diagram</a>
      </div>
      {opened && <div className="email-result"><CheckCircleIcon size={20} aria-hidden="true"/>
        <span>App returned</span><code>{opened.value}</code>
      </div>}
    </> : <div className="no-sample">
      {error ? <p role="alert" id="email-error">{error}</p> : ready
        ? <p>Choose <strong>Encrypt</strong> to save this sample and three decoys in four new rows. Use made-up addresses only.</p>
        : <p>One address and three decoys take up four encrypted rows. The main table holds a random reference. Run the <a href="#start">JavaScript example</a> to read the address back.</p>}
    </div>}
    <span className="sr-only" role="status" aria-atomic="true">{demo.message}</span>
  </section>
}

export function LookupDiagram({demo}:{demo:Demo}) {
  const {sample,selected,opened} = demo

  function inspect(event:MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const row = document.getElementById(event.currentTarget.hash.slice(1))
    const detail = row?.querySelector("details")
    if (detail) detail.open = true
  }

  return <section className="explanation" id="how" aria-labelledby="how-title">
    <h2 id="how-title">How the app finds the email</h2>
    <p>The main table holds a reference in place of the email. The app uses its key, the reference and the field details to find the four rows in a second table.</p>
    {sample ? <>
      <figure className="lookup-map">
        <div className="map-source">
          <strong>Main table</strong>
          <div><span>{emailField.column}</span><code>{short(sample.reference)}</code></div>
        </div>
        <div className="map-process">
          <KeyIcon size={25} aria-hidden="true"/>
          <strong>App lookup</strong>
          <span>Key, tenant, record and field</span>
        </div>
        <ol aria-label="Matching rows" className="map-rows">
          {sample.rows.map(({id,value},i)=>{
            const entry = opened?.entries[i]
            return <li key={id} data-active={selected===i}>
              <button type="button" aria-pressed={selected===i} onClick={()=>demo.select(i)}>
                <span>Row {i+1}</span>
                <code>{id.slice(0,8)}…</code>
                {entry ? <strong>{entry.original ? "Original" : "Decoy"}</strong> : <code>{value.slice(0,10)}…</code>}
              </button>
            </li>
          })}
        </ol>
        <figcaption>The lines show the app’s lookup. The database doesn’t store these connections.</figcaption>
      </figure>
      <div className="map-selection">
        {selected!==null ? <div aria-live="polite" aria-atomic="true">
          <strong>Row {selected+1}</strong>
          {opened ? <code>{opened.entries[selected].address}</code> : <span>{sample.rows[selected].value.length/2} encrypted bytes. The role is hidden.</span>}
          <a href={"#row-"+selected} onClick={inspect}>Inspect row {selected+1} in the demo</a>
        </div> : <p>Select a row to follow it in the demo.</p>}
        <ReadButton demo={demo} diagram/>
      </div>
    </> : <p><a href="#demo">Encrypt a sample email</a> to trace its reference through the database.</p>}
    <p className="figure-credit">Adapted from Figure 5 in <a href="https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation">Ignacio Brasca’s essay</a>. <a href="https://github.com/Warkanlock/senuelo/blob/main/docs/prior-art.md#from-three-tables-to-a-computed-lookup">How the lookup changed</a></p>
  </section>
}
