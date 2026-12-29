import { useState } from "react"
import { PathIcon } from "@phosphor-icons/react/ssr"
import { DuckShapes } from "./ducks"
import { LilyPad, Reeds } from "./marsh"

const paper = "#fdfcf8"
const gold = "#ffbf39"
const description = "The customer table holds a random reference. A separate table holds the encrypted number and its decoys. A service with the key uses both tables to recover the number."

// Each pair travels together. The record never discloses which entry the service will return.
const routes = [
  ["M107 139C108 172 146 168 183 168", "M413 139C412 172 374 168 337 168"],
  ["M166 205C130 205 107 211 107 238", "M354 205C390 205 413 211 413 238"],
  ["M107 429C110 469 148 476 185 476", "M413 429C410 469 372 476 335 476"]
]

function Key() {
  return <g className="map-key" strokeWidth="2.6" fill={gold}>
    <path d="M-15-6H58Q63-6 63-1V5H58V19H50V12H44V19H35V5H-15Z"/>
    <path d="M-15 2H59M38 5H59M38 9v7m15-7v7" fill="none" strokeWidth="1.5"/>
    <path d="M-13-10h6V9h-6zM-3-8h5V7h-5z"/>
    <circle cx="-36" cy="0" r="24"/>
    <circle cx="-36" cy="0" r="12" fill={paper}/>
    <path d="M-55 0a19 19 0 0 0 36 8M-48-14q9-7 17-4M-10-7V6M5-3h47" strokeWidth="1.5" fill="none"/>
    <path d="M-58 6l6-6m-5 10 6-6m-4 9 5-5m-2 9 5-6m-1 9 6-7m-1 9 7-8m-2 9 8-10m-1 9 11-14" strokeWidth="1.4"/>
  </g>
}

function ReferenceTag() {
  return <g transform="translate(107 303) rotate(-12)" strokeWidth="2.5">
    <path d="M-32-37H77V35H-32L-60 9V-12Z" fill="currentColor" transform="translate(0 6)"/>
    <path d="M-32-37H77V35H-32L-60 9V-12Z" fill={paper}/>
    <path d="M-29-31H71V29H-29L-54 6V-9Z" strokeWidth="1.5"/>
    <circle cx="-37" cy="-1" r="9" fill={gold}/>
    <circle cx="-37" cy="-1" r="4" fill={paper} strokeWidth="1.4"/>
    <path d="M-37-1C-106-38-115 32-78 18Q-64 12-56 4M-39 0Q-86-14-86 6q2 18 26-3" strokeWidth="2.1"/>
    <path d="M-16-19v30m5-30v30m11-30v30m14-30v30m6-30v30m13-30v30m10-30v30m14-30v30" strokeWidth="2"/>
    <path d="M-6-18v28M6-18v28m21-28v28m11-28v28m13-28v28" strokeWidth="5"/>
    <path d="M-15 19h10m6 0h17m6 0h4m6 0h12m5 0h7" strokeWidth="3"/>
    <path d="M-28 32h101m-96-66h64" strokeWidth="1"/>
  </g>
}

function RecordBox() {
  return <g transform="translate(411 305)" strokeWidth="2.5">
    <path d="M-78-17L-60-42H61L78-17V37H-78Z" fill="currentColor"/>
    {[-48,-16,16,48].map(x=><g key={x} transform={`translate(${x} -28)`}>
      <rect x="-14" y="-19" width="28" height="40" rx="3" fill={paper}/>
      <path d="M-9-12H8m-17 5H3m-12 5H9" strokeWidth="1.7"/>
      <path d="M-9 3H9v8H-9Z" fill="url(#engraving)"/>
    </g>)}
    <path d="M-78-17H78V38H-78Z" fill={paper}/>
    <path d="M-77 23H77V37H-77Z" fill="url(#engraving)" stroke="none"/>
    <path d="M-78-18H78V-8L16 4H-16L-78-8Z" fill="currentColor"/>
    <path d="M-71-13L-19-3M71-13L19-3" stroke={paper} strokeWidth="1.5"/>
    <path d="M-10 0V-8a10 10 0 0 1 20 0V0Z" fill={paper}/>
    <path d="M-5 0V-8a5 5 0 0 1 10 0V0Z" fill="currentColor"/>
    <rect x="-16" y="-1" width="32" height="27" rx="4" fill={gold}/>
    <circle cy="9" r="2.8" fill="currentColor"/>
    <path d="M0 11v7" strokeWidth="4"/>
    <path d="M-70 0V28m140-28V28M-60 7h12m-12 5h22m76-5h22m-12 5h12" strokeWidth="1.3"/>
    <path d="M-75 39H74" strokeWidth="5"/>
  </g>
}

function Telephone() {
  return <g transform="translate(260 488)" strokeWidth="2.5">
    <path d="M-36-23H36Q35-7 52 10L59 24V35Q0 45-59 35V24L-52 10Q-35-7-36-23Z" fill={paper}/>
    <path d="M-36-22H36V-12H-36ZM-59 23Q0 30 59 23V35Q0 45-59 35Z" fill="currentColor"/>
    <path d="M-32-9Q-37 4-52 21L-25 23Q-34 11-22-9ZM32-9Q37 4 52 21L25 23Q34 11 22-9Z" fill="url(#engraving)" stroke="none"/>
    <ellipse cy="7" rx="25" ry="19" fill="currentColor"/>
    <ellipse cy="7" rx="20" ry="14" stroke={paper} strokeWidth="4.5" strokeDasharray="0.6 10.2"/>
    <ellipse cy="7" rx="11" ry="7" fill={paper}/>
    <path d="M-53 29Q-10 35 42 30m5-1 5-1" stroke={paper} strokeWidth="1.4"/>
    <g className="receiver">
      <path d="M-61-28Q-63-49 0-49T61-28L62-18H34Q31-32 0-32T-34-18H-62Z" fill={gold}/>
      <path d="M-61-24l27-1m68 0 27 1M-59-18h24m70 0h24" strokeWidth="4"/>
      <path d="M-55-30Q-31-45 26-41m6 1 8 2m-91 8 16-2M36-32l16 2" strokeWidth="1.4"/>
      <path d="M-69-37l-9-5m16-3-8-11m18 5-2-9M69-37l9-5m-16-3 8-11m-18 5 2-9"/>
    </g>
  </g>
}

function Waterline({x,y}:{x:number,y:number}) {
  return <g transform={`translate(${x} ${y})`} strokeWidth="1.5">
    <path d="M-92-3h14m7 0h129m7 0h22M-77 1h49m6 0h14m6 0h67m6 0h6M-56 5h15m9 0h62m8 0h11M-22 9h14m7 0h19"/>
  </g>
}

export function StorageMap({standalone = false}:{standalone?:boolean}) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 600" className="storage-map"
    role="img" aria-label={description} color="#244adc" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
    <title>{description}</title>
    {standalone && <DuckShapes/>}
    <defs>
      <pattern id="engraving" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
        <path d="M0 0V4" strokeWidth="3"/>
      </pattern>
      <g id="swimmer"><use href="#wake"/><use href="#duck"/><use href="#wing"/></g>
      <marker id="barb" viewBox="0 0 12 12" markerWidth="6" markerHeight="6" refX="10" refY="6" orient="auto">
        <path d="M0 0L12 6 0 12 3 6Z" stroke="none" fill="currentColor"/>
      </marker>
    </defs>
    <g strokeWidth="2.4" markerEnd="url(#barb)">
      {routes.flat().map(d=><path key={d} d={d}/>)}
    </g>
    {!standalone && <g className="travel">
      {routes.map((pair,i)=><g key={i} style={{animationDelay:i+"s"}}>
        {pair.map(d=><path key={d} d={d} pathLength="100"/>)}
      </g>)}
    </g>}
    <use href="#swimmer" transform="translate(170 6) scale(-.63 .60)"/>
    <use href="#swimmer" transform="translate(328 5) scale(.33)"/>
    <use href="#swimmer" transform="translate(426 5) scale(.33)"/>
    <use href="#swimmer" transform="translate(370 43) scale(.39)"/>
    <g transform="translate(260 167)"><Key/></g>
    <g className="tables">
      <ReferenceTag/>
      <RecordBox/>
    </g>
    <Waterline x={107} y={355}/>
    <Waterline x={411} y={353}/>
    <g transform="translate(260 314) scale(.47)"><LilyPad/></g>
    <g transform="translate(235 326) scale(.23)"><LilyPad/></g>
    <g transform="translate(49 526) scale(.57 .45)"><Reeds/></g>
    <g transform="translate(471 526) scale(-.51 .39)"><Reeds/></g>
    <g transform="translate(135 522) scale(.58)"><LilyPad/></g>
    <g transform="translate(394 524) scale(.67)"><LilyPad/></g>
    <Telephone/>
    <Waterline x={260} y={533}/>
    <g fontFamily="Manrope, system-ui, sans-serif" stroke="none" fill="#101b35" textAnchor="middle" fontSize="22" fontWeight="650" letterSpacing="-.65">
      <text x="107" y="127">Phone number</text>
      <text x="413" y="127">Decoys</text>
      <text x="260" y="215">Señuelo + key</text>
      <text x="107" y="390">Customer table</text>
      <text x="413" y="390">Separate table</text>
      <text x="260" y="566">Service with the key</text>
      <g fontSize="21" fill="#244adc" fontWeight="500">
        <text x="107" y="416">Random reference</text>
        <text x="413" y="416">Encrypted record</text>
        <text x="260" y="592">Recovers the number</text>
      </g>
    </g>
  </svg>
}

export function StorageFigure() {
  const [run, replay] = useState(0)
  return <figure className="storage-figure">
    <StorageMap key={run}/>
    <figcaption>
      One database, two tables. The key stays with the service.
      <button type="button" onClick={()=>replay(n=>n+1)}><PathIcon aria-hidden="true" size={18}/>Trace the path</button>
    </figcaption>
  </figure>
}
