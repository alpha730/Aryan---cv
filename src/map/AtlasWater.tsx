// Each ledge has its own lip, horizontal throw, drop and curtain width.
const ledges = { rivendell: [
  [851, 132, -5, 40, 7],
  [871, 133, -3.5, 39, 5],
  [859, 151, 0, 21, 2],
], rohan: [
  [560, 320, 6, 15, 2],
  [566, 335, 6, 13, 3],
  [572, 348, 9, 11, 4],
  [581, 359, 8, 8, 4],
  [591, 367, 5, 12, 10],
], eregion: [
  [549, 366, -2, 11, 11],
  [538, 382, -3, 9, 7],
] } as const

function Cascade({ site }: { site: keyof typeof ledges }) {
  return <g className="atlas-cascade" stroke="none">
    {ledges[site].map(([x,y,dx,dy,width], i) => (
      <g key={x} data-ledge={i} transform={`translate(${x} ${y})`}>
        {Array.from({ length: Math.ceil(width * 1.4) }, (_, j) => {
          const u = j / Math.ceil(width * 1.4) - .5
          const start = u * width
          const end = dx + start * 1.22
          const d = `M${start} 0 Q${end} ${dy * .18} ${end} ${dy + Math.sin(j) * .7}`
          return <g key={j}>
            <path d={d} stroke={j % 3 ? "#e0efea" : "#a6c9ca"} strokeWidth="1.35" opacity=".28" />
            <path className="cascade-jet" d={d} stroke="#fffef1" strokeWidth="1.18" pathLength="100"
              style={{ animationDuration: (1.07 + j % 4 * .15) + "s", animationDelay: (-j * .37 - i * .21) + "s" }} />
          </g>
        })}
        <g transform={`translate(${dx} ${dy})`} fill="#ffffef">
          <ellipse rx={width * .8} ry="1.2" opacity=".55" />
          {[0,1,2,3,4,5].map(j => <ellipse key={j} className="cascade-foam" cx={(j - 2.5) * width / 5}
            cy={-Math.abs(Math.sin(j))} rx={width*.32} ry={width*.23} style={{animationDelay: -j*.28 + "s"}} />)}
        </g>
      </g>
    ))}
  </g>
}

// Lightweight fallback for browsers without WebGL. Never trace the river
// with a dashed stroke when the painted terrain is unavailable.
export type AtlasWaterway = keyof typeof ledges
export default function AtlasWater({ waterways }: { waterways: readonly AtlasWaterway[] }) {
  return <g className="atlas-water" aria-hidden="true">
    {waterways.map(site => <Cascade key={site} site={site} />)}
  </g>
}
