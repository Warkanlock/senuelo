const description = "The customer table holds a random reference. Each value and decoy has its own encrypted row in a shared table. The service keeps its key outside the database and checks all four rows before returning one value."
const blue = "#244adc"

function Node({x, y, title, detail, keyed = false}:{
  x:number, y:number, title:string, detail:string, keyed?:boolean
}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-80" width="160" height="62" rx="10" fill={keyed ? blue : "#fff"}
      stroke={keyed ? blue : "#a6b7df"}/>
    <text y="26" fontSize="16" fontWeight="650" fill={keyed ? "#fff" : "#101b35"}>{title}</text>
    <text y="46" fontSize="14" fill={keyed ? "#fff" : "#39465e"}>{detail}</text>
  </g>
}

// The graph must remain legible when opened directly, without the site's fonts or scripts.
export function StorageFallback() {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 344 356" role="img"
    aria-label={description} fontFamily="system-ui, sans-serif" textAnchor="middle">
    <title>{description}</title>
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0 0L10 5 0 10Z" fill={blue}/>
      </marker>
    </defs>
    <rect width="344" height="356" fill="#fdfcf8"/>
    <g fill="none" stroke={blue} strokeWidth="1.6" markerEnd="url(#arrow)">
      <path d="M84 66C84 86 132 80 132 98"/>
      <path d="M260 66C260 86 212 80 212 98"/>
      <path d="M132 162C132 182 84 176 84 194"/>
      <path d="M212 162C212 182 260 176 260 194"/>
      <path d="M84 258C84 278 132 272 132 290"/>
      <path d="M260 258C260 278 212 272 212 290"/>
    </g>
    <Node x={84} y={4} title="Input value" detail="Phone number"/>
    <Node x={260} y={4} title="Decoys" detail="Fictional numbers"/>
    <Node x={172} y={100} title="Señuelo" detail="Encrypt with key" keyed/>
    <Node x={84} y={196} title="Customer table" detail="Random reference"/>
    <Node x={260} y={196} title="Shared table" detail="Encrypted rows"/>
    <Node x={172} y={292} title="Service" detail="Recover with key" keyed/>
  </svg>
}
