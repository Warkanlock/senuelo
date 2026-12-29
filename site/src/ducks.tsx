import { useState } from "react"

const ducks = [[228,22],[44,156],[397,174],[194,293]]

function Pond() {
  return <svg viewBox="0 0 640 490" aria-hidden="true">
    <defs>
      <pattern id="etch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M0 0V3" strokeWidth="2.5"/></pattern>
      <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M1 1h.1M3 3h.1" strokeWidth="1.35"/></pattern>
      <g id="duck" strokeWidth="2.4">
        <path fill="currentColor" d="M40 106Q25 98 31 83C36 71 51 61 44 47Q42 43 32 40L28 26C29 12 40 4 55 4C73 4 82 12 83 27Q84 33 78 45Q74 56 85 61C116 56 144 72 162 74Q178 76 193 63Q193 86 172 102Q145 119 40 106Z"/>
        <path fill="var(--bill, white)" d="M30 24Q24 32 5 35Q0 37 5 40C14 44 25 42 39 39Q32 34 30 24Z"/>
        <path d="M5 39Q19 38 27 35M30 31l-2 1" strokeWidth="1.5"/>
        <circle fill="#fff" cx="45" cy="23" r="5"/>
        <circle fill="currentColor" cx="45" cy="23" r="2.55" stroke="none"/>
        <path d="M40 14Q53 2 71 13M53 11Q63 8 73 16M68 16Q79 23 78 31M69 21L76 32M59 39Q68 30 67 23M65 39L69 33M74 38Q70 49 76 55M67 43L69 54M65 49L66 54" strokeWidth="1.2" stroke="#fff"/>
        <path fill="#fff" stroke="none" d="M46 50Q57 58 76 49L78 55Q62 64 45 56Z"/>
        <path fill="#fff" d="M60 108Q50 101 54 90C59 73 83 57 103 61C139 65 160 84 191 68Q184 86 168 97Q146 113 60 108Z"/>
        <path d="M55 86Q73 64 104 65Q136 69 158 80Q168 78 181 75Q153 96 126 101Q87 106 54 98Z" fill="url(#etch)" stroke="none"/>
        <path fill="url(#etch)" d="M46 60C52 65 64 64 78 61Q49 75 55 103L39 102Q26 89 46 60Z" stroke="none"/>
        <path d="M40 76Q25 95 48 103M41 83L36 90M45 86L38 96M47 89L42 99M49 93L46 100M51 97L49 102" strokeWidth="1.3" stroke="#fff"/>
        <path fill="url(#dots)" strokeWidth="1.2" d="M55 99C78 106 146 105 175 92Q148 112 88 109Q73 109 55 105Z"/>
        <path d="M31 102C55 110 128 112 174 101M51 111Q84 116 130 112M80 116H108M120 116H127" strokeWidth="1.6"/>
      </g>
      <g id="wing" strokeWidth="2.4">
        <path fill="white" d="M63 84Q75 64 101 65C121 65 149 84 173 82C167 88 124 101 106 102Q78 105 63 93Z"/>
        <path fill="currentColor" stroke="none" d="M93 70C122 70 143 90 162 85C128 92 117 76 93 70ZM86 72Q113 75 137 92C109 88 107 79 86 72ZM78 76Q90 71 117 94Q86 78 78 76ZM78 79Q90 79 101 94Z"/>
        <path d="M72 79Q75 87 91 92M68 83Q70 91 92 95M79 95Q86 99 114 97M102 99L145 91" strokeWidth="1.45"/>
      </g>
      <g id="wake">
        <ellipse cx="104" cy="103" rx="93" ry="13" strokeWidth="1.7"/>
        <ellipse cx="104" cy="103" rx="105" ry="21" strokeWidth="1.4"/>
        <ellipse cx="104" cy="103" rx="125" ry="33"/>
        <ellipse cx="104" cy="103" rx="145" ry="46" strokeWidth=".9"/>
        <ellipse cx="104" cy="103" rx="170" ry="58" strokeWidth=".8" opacity=".7"/>
        <ellipse cx="104" cy="103" rx="196" ry="71" strokeWidth=".7" opacity=".55"/>
        <ellipse cx="104" cy="103" rx="220" ry="85" strokeWidth=".65" opacity=".45"/>
        <ellipse cx="104" cy="103" rx="247" ry="97" strokeWidth=".55" opacity=".3"/>
        <path d="M16 100h18M70 122h45m5 0h14m-46 5h18M39 126h17M0 108h10m167-5h43m6 0h4m-54 8h17M31 110h8m-11 4h24m45 17h48" strokeWidth="1.5"/>
      </g>
      <radialGradient id="fade"><stop offset=".65" stopColor="white"/><stop offset="1"/></radialGradient>
      <mask id="edge"><rect width="640" height="490" fill="url(#fade)" stroke="none"/></mask>
    </defs>
    <g mask="url(#edge)" className="water">
      {ducks.map(([x,y])=><use key={x} href="#wake" x={x} y={y}/>)}
    </g>
  </svg>
}

export function Ducks() {
  const [real, choose] = useState<number>()
  const [active, show] = useState<number | null>(null)
  function reveal(i:number) {
    if (real===undefined) choose(crypto.getRandomValues(new Uint8Array(1))[0] % ducks.length)
    show(i)
  }
  const position = (i:number) => ({left:ducks[i][0]/640*100+"%", top:ducks[i][1]/490*100+"%"})
  return <div className="pond" role="group" aria-label="Find the real duck">
    <Pond/>
    {ducks.map((_,i)=><button type="button" key={i} aria-label={"Duck "+(i+1)}
      style={position(i)} className={active===i ? (i===real ? "alive" : "wooden") : ""}
      onPointerEnter={e=>{if(e.pointerType==="mouse") reveal(i)}}
      onPointerLeave={e=>{if(e.pointerType==="mouse") show(null)}}
      onClick={()=>reveal(i)} onFocus={()=>reveal(i)} onBlur={()=>show(null)}
      onKeyDown={e=>{if(e.key==="Escape") show(null)}}>
      <svg viewBox="0 0 200 120" aria-hidden="true">
        <use href="#duck"/>
        <use href="#wing"/>
      </svg>
    </button>)}
    <span role="status" style={active===null ? undefined : position(active)}>
      {active!==null && (active===real ? "Quack!" : "Decoy")}
    </span>
  </div>
}
