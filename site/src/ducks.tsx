import { memo, useRef, useState } from "react"
import { ArrowCounterClockwiseIcon, CursorClickIcon, KeyIcon } from "@phosphor-icons/react/ssr"
import { Marsh } from "./marsh"

const ducks = [[247,51],[109,156],[340,213],[171,317]]

export function DuckArt() {
  return <defs>
      <pattern id="etch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M0 0V3" strokeWidth="2.5"/></pattern>
      <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M1 1h.1M3 3h.1" strokeWidth="1.35"/></pattern>
      <g id="duck" strokeWidth="2.4">
        <path fill="currentColor" d="M40 106Q25 98 31 83C36 71 51 61 44 47Q42 43 32 40L28 26C29 12 40 4 55 4C73 4 82 12 83 27Q84 33 78 45Q74 56 85 61C116 56 144 72 162 74Q178 76 193 63Q193 86 172 102Q145 119 40 106Z"/>
        <path fill="var(--bill, #fdfcf8)" d="M30 24Q24 32 5 35Q0 37 5 40C14 44 25 42 39 39Q32 34 30 24Z"/>
        <path d="M5 39Q19 38 27 35M30 31l-2 1" strokeWidth="1.5"/>
        <circle fill="#fdfcf8" cx="45" cy="23" r="5"/>
        <circle fill="currentColor" cx="45" cy="23" r="2.55" stroke="none"/>
        <path d="M40 14Q53 2 71 13M53 11Q63 8 73 16M68 16Q79 23 78 31M69 21L76 32M59 39Q68 30 67 23M65 39L69 33M74 38Q70 49 76 55M67 43L69 54M65 49L66 54" strokeWidth="1.2" stroke="#fff"/>
        <path fill="#fdfcf8" stroke="none" d="M46 50Q57 58 76 49L78 55Q62 64 45 56Z"/>
        <path fill="#fdfcf8" d="M60 108Q50 101 54 90C59 73 83 57 103 61C139 65 160 84 191 68Q184 86 168 97Q146 113 60 108Z"/>
        <path d="M55 86Q73 64 104 65Q136 69 158 80Q168 78 181 75Q153 96 126 101Q87 106 54 98Z" fill="url(#etch)" stroke="none"/>
        <path fill="url(#etch)" d="M46 60C52 65 64 64 78 61Q49 75 55 103L39 102Q26 89 46 60Z" stroke="none"/>
        <path d="M40 76Q25 95 48 103M41 83L36 90M45 86L38 96M47 89L42 99M49 93L46 100M51 97L49 102" strokeWidth="1.3" stroke="#fff"/>
        <path fill="url(#dots)" strokeWidth="1.2" d="M55 99C78 106 146 105 175 92Q148 112 88 109Q73 109 55 105Z"/>
        <path d="M31 102C55 110 128 112 174 101M51 111Q84 116 130 112M80 116H108M120 116H127" strokeWidth="1.6"/>
      </g>
      <g id="wing" strokeWidth="2.4">
        <path fill="#fdfcf8" d="M63 84Q75 64 101 65C121 65 149 84 173 82C167 88 124 101 106 102Q78 105 63 93Z"/>
        <path fill="currentColor" stroke="none" d="M93 70C122 70 143 90 162 85C128 92 117 76 93 70ZM86 72Q113 75 137 92C109 88 107 79 86 72ZM78 76Q90 71 117 94Q86 78 78 76ZM78 79Q90 79 101 94Z"/>
        <path d="M72 79Q75 87 91 92M68 83Q70 91 92 95M79 95Q86 99 114 97M102 99L145 91" strokeWidth="1.45"/>
      </g>
      <g id="wake">
        <path strokeWidth="2.2" d="M24 103Q40 97 107 97T187 103Q188 113 119 115Q29 117 24 103ZM52 119h79m6-1 29-3m-95 8h28m6 0h13m-34 4h17"/>
        <path strokeWidth="1.5" d="M-5 100Q6 93 38 91M159 93Q244 100 170 119M189 117q35-7 24-14M3 111Q7 121 55 124M33 115Q-12 104 28 97M41 128Q123 141 191 121M10 124q63 26 152 12"/>
        <path d="M-10 93Q4 85 28 84M12 81l17-3M183 88q55 7 46 23M178 140q48-9 61-23M-7 121q10 15 48 23M36 148l18 3M47 145q71 10 124-6M68 151q26 2 45 1"/>
      </g>
    </defs>
}

const Pond = memo(function Pond() {
  return <svg viewBox="0 0 640 490" aria-hidden="true">
    <DuckArt/>
    <g className="shallows">
      <path id="shoreline" d="M139 103C62 112 9 142 56 187C98 227 91 236 57 270C1 326 50 388 141 386C173 385 157 453 270 470C382 486 434 437 486 430C561 421 643 368 594 302C558 253 634 213 591 162C547 110 502 103 386 103Z"/>
      <use href="#shoreline" transform="translate(12 10) scale(.96 .945)"/>
      <use href="#shoreline" transform="translate(26 19) scale(.92 .89)"/>
      <use href="#shoreline" transform="translate(39 29) scale(.88 .84)"/>
    </g>
    <Marsh/>
    <g className="water">
      {ducks.map(([x,y])=><use key={x} href="#wake" x={x} y={y}/>)}
    </g>
  </svg>
})

// The four-duck illustration can reveal a position only for a four-slot sample.
export function Ducks({reference,count,onUseKey}:{reference?:string,count:number,onUseKey:()=>number|undefined}) {
  const first = useRef<HTMLButtonElement>(null)
  // An edit invalidates the guess, but the etched scene can stay mounted.
  const [guess,setGuess] = useState<{reference?:string,attempts:number,real?:number}>()
  const attempts = guess && guess.reference===reference ? guess.attempts : 0
  const real = attempts ? guess?.real : undefined
  const playable = !!reference && count+1===ducks.length
  function reset() {
    setGuess(undefined)
    requestAnimationFrame(()=>first.current?.focus())
  }
  return <div role={playable ? "group" : undefined} aria-label={playable ? "Find the real duck" : undefined}>
    <div className="pond">
      <Pond/>
      {ducks.map(([x,y],i)=><button type="button" key={i} ref={i===0 ? first : undefined}
        aria-label={"Duck "+(i+1)} disabled={!playable || real!==undefined} onClick={()=>setGuess({reference,attempts:attempts+1})}
        style={{left:x/640*100+"%", top:y/490*100+"%"}} className={i===real ? "alive" : undefined}>
        <svg viewBox="0 0 200 120" aria-hidden="true">
          <ellipse className="ripple" cx="98" cy="104" rx="93" ry="14"/>
          <use href="#duck"/>
          <use href="#wing"/>
        </svg>
        {i===real && <span aria-hidden="true">Quack!</span>}
      </button>)}
    </div>
    <div className="duck-prompt">
      {count+1!==ducks.length ? <a href="#demo">Follow all {count+1} ducks in your sample</a> : <>
        {attempts===0 && <CursorClickIcon size={18} aria-hidden="true"/>}
        <span role="status" aria-atomic="true">
          <span key={attempts}>{real!==undefined ? `Duck ${real+1} is the real one.` :
            attempts ? "You can’t tell without the key." : "Can you spot the real duck?"}</span>
        </span>
        {attempts>0 && <button type="button" onClick={real!==undefined ? reset : ()=>setGuess({reference,attempts,real:onUseKey()})}>
          {real===undefined ? <><KeyIcon size={18} aria-hidden="true"/>Use the key</> :
            <><ArrowCounterClockwiseIcon size={18} aria-hidden="true"/>Reset</>}
        </button>}
      </>}
    </div>
  </div>
}
