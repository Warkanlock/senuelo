import { ArrowRightIcon, ArrowCounterClockwiseIcon, CaretDownIcon,
  CheckCircleIcon, DatabaseIcon, KeyIcon } from "@phosphor-icons/react/ssr"
import { Button } from "./ui/button"
import { Stack, type StackProps } from "./stack"
import { fields, short, type Opened } from "./demo"

type Props = StackProps & {
  field:number, changeField:(index:number)=>void, draft:string, edit:(text:string)=>void,
  opened:Opened | null, error:string, advance:()=>void
}

export function Walkthrough({field,changeField,draft,edit,opened,error,advance,...stack}:Props) {
  const {stage,sample} = stack
  const input = stage==="field"
  return <section id="storage" className="hero">
    <div className="walkthrough">
      <div className="intro">
        <p className="medium"><span aria-hidden="true"/>Database field encryption</p>
        <h1>Store secrets<br/>by reference.</h1>
        <p className="summary">Your app replaces a secret with a random reference. Señuelo encrypts the secret and three made-up values called decoys, then packs all four into one record.</p>
        <form className="try" onSubmit={e=>{e.preventDefault();advance()}} autoComplete="off">
          <div className="try-heading">
            <label htmlFor={input?"secret":"result"}>{input?"Real value":opened?"Recovered secret":"Saved reference"}</label>
            {input ? <div className="chooser">
              <select aria-label="Sample field" value={field} onChange={e=>changeField(Number(e.target.value))}>
                {fields.map(({name},i)=><option key={name} value={i}>{name}</option>)}
              </select>
              <CaretDownIcon size={14} weight="bold" aria-hidden="true"/>
            </div> : <a href="#slots">{opened?"See all four slots":"See what’s stored"} ↓</a>}
          </div>
          <div className="try-value">
            {input ? <><KeyIcon size={20}/><input id="secret" value={draft} onChange={e=>edit(e.target.value)}
              autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="off" aria-describedby="demo-help" aria-invalid={!!error}/></> :
              <>{opened ? <CheckCircleIcon size={20}/> : <DatabaseIcon size={20}/>}
                <output id="result">{opened?.value ?? short(sample.code)}</output></>}
            <Button type="submit" className="advance primary">
              {input ? "Add secret" : opened ? "Start over" : "Open secret"}
              {opened ? <ArrowCounterClockwiseIcon size={18}/> : <ArrowRightIcon size={18}/>}
            </Button>
          </div>
          <p id="demo-help" className="hint" role="status">{error || (input ?
            "Use test data only. The demo runs in this tab." : opened ?
            `Your secret was in slot ${opened.position}. Señuelo checked all four slots and returned only your secret.` :
            "One record now holds all four encrypted values. Open it to see which slot holds your secret.")}</p>
        </form>
        <a className="quick-link" href="#start">Use Señuelo in your app <ArrowRightIcon size={16}/></a>
      </div>
      <Stack {...stack}/>
    </div>
  </section>
}
