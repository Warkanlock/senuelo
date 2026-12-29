function Shore() {
  return <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path fill="#ffbf39" stroke="none" d="M106 94a46 46 0 1 1 86 0Z"/>
    <path strokeWidth="1.5" d="M80 59h43m5 0h11M96 63h18m46 10h48m5 0h3M125 80h67m-81 4h79m-84 4h83m-82 4h78"/>
    <path fill="currentColor" stroke="none" d="M209 38q11-4 18 3q2-8 11-11q-8 5-10 15q-7-8-19-7Zm35-15q8-3 13 2q2-7 8-8q-5 4-7 11q-6-5-14-5Zm198 44q17-12 31-3q6-12 22-13q-15 5-19 15l-3 2q-11-10-31-1Zm53-20q9-7 19-3q4-10 14-11q-9 4-12 13l-2 1q-7-5-19 0Z"/>
    <path d="M80 102q37-9 72-6t62-5q18-4 26-3M424 98q30-3 73-13q20-4 43 2q19 5 43 3M101 106h103m7 0h14m224-4h109m7 0h15M88 113h38m8 0h58m258-4h37m9 0h32"/>
    <path fill="currentColor" stroke="none" d="M37 105q27-2 40-7l-4-4 10 4-1-9 5 8 5-2-3-4 7 3q17-5 38-1l8-1 6-6-2 6 6-3-1 4 7-1 5-4v5q23-3 57 6l11 2-85 1 26-3-60 2-9-2ZM444 107q23-1 39-6l-4-7 8 6-2-11 7 10 6-3-1-10 6 9q27-8 41-5l8-6-3 6 9 3q18-2 29 1l7-6-2 6 15 4 8-6-4 6 14 5 7 1-58 3 8-2-33-1 3 3-43-1-34 7 2-3Z"/>
    <path strokeWidth="1.6" d="M64 109h40m12 0h3m51 0h48M460 118h30m5 0h11m-7-4h29m10 0h38m11-4h16"/>
  </g>
}

export function MarshBank() {
  return <svg viewBox="0 0 640 124" width="100%" aria-hidden="true"><Shore/></svg>
}

export function Reeds() {
  return <g stroke="currentColor" fill="currentColor">
    <path fill="none" strokeWidth="2" d="M0 0Q-11-117-43-180M4 0Q2-101-9-138M8 0Q23-89 41-102M-3 0Q-13-49-56-79"/>
    <path d="M-36-160q-7-11-10-22q-2-10 5-6q8 13 11 26q1 8-6 2ZM-13-136q0-6 5-5q4 2 6 27q-4 9-7 0ZM34-101q10-10 10-2l-12 19q-7 5-5-4Z"/>
    <path d="M-12 0Q-31-38-63-41Q-27-43-7-8Q-30-97-54-119Q-20-98-3-13Q-15-121-3-194Q-9-74 3-26Q8-109 28-139Q11-98 9-28Q20-70 58-79Q27-62 11-5Q34-37 65-37Q26-25 15 1Z"/>
    <path d="M-13 1Q-32-20-46-18Q-24-22-4-1Q-8-75-33-105Q-3-71 1-20Q23-69 48-60Q26-63 7 0Q29-18 42-17Q28-15 15 2Z"/>
    <path fill="none" stroke="#fdfcf8" d="M-11-11q-14-60-25-77M1-11q-8-33-6-97M6-10q2-37 7-67M12-18q11-31 23-42M-8-1l-10-10M-41-182l7 15M-9-136l3 17"/>
    <path fill="none" strokeWidth="1.4" d="M-60 4h26m4 0h72m-68 4h55m-48 4h30m-26 4h36m-27 4h14m-11 5h7"/>
  </g>
}

export function LilyPad() {
  return <g fill="currentColor" stroke="none">
    <path d="M-8 1l-40-3C-42-18 52-12 50-1Q46 11-4 10Q-47 8-49 3Z"/>
    <path fill="none" stroke="#fdfcf8" strokeWidth="1.4" d="M-36-5l26 3m8-6l5 6m24-4L10-2m32 1L14 1m17 4L9 3m-5 4L2 3m-24 3l17-3"/>
    <path fill="none" stroke="currentColor" strokeWidth="1.4" d="M-38 11q25 5 49 3m7 0q16-1 27-7m-37 11h9"/>
  </g>
}

export function Marsh() {
  return <>
    <Shore/>
    <g strokeWidth="1.25">
      <path d="M76 124h46m5 0h20m34-7h43M59 139h40m19-3h51m14-10h32m-63 20h32m-13 8h24m-93 2h12M466 128h38m-13 8h25m6 0h34m-63 11h41m19-5h24m-79 21h55m10 0h27M149 333h31m5 0h12m-78 7h24m15 9h12m-30 15h26m-52-5h9M391 381h29m6 0h11m-48 8h24m-11 7h35M303 222h17m-8 11h18M356 275h14"/>
    </g>
    <g transform="translate(60 366) scale(.73 1.04)"><Reeds/></g>
    <g transform="translate(588 375) scale(-.60 .73)"><Reeds/></g>
    <g transform="translate(468 417)"><LilyPad/></g>
    <g transform="translate(544 408) scale(-.57 .67)"><LilyPad/></g>
    <g transform="translate(444 446) scale(-.66 .71)"><LilyPad/></g>
    <g transform="translate(112 409) scale(.65 .77)"><LilyPad/></g>
    <g transform="translate(470 413)" strokeWidth="2" fill="#ffbf39">
      <path d="M0 0Q-20-12-16-27Q-8-27 0-14Q7-27 17-26Q19-10 0 0Z"/>
      <path d="M0 0Q-14-15 0-34Q13-14 0 0Z"/>
      <path d="M0 0Q-19 0-30-17Q-12-18 0 0Q10-17 29-17Q21 1 0 0Z"/>
    </g>
  </>
}
