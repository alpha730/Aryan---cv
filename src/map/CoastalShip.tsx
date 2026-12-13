import { useId } from "react"

// The waterline is y = 0. Keep the hull, its reflected silhouette and the
// independent surface ripples in the same local coordinate system.
export default function CoastalShip() {
  const id = useId().replace(/:/g,"")
  const paint = (name: string) => "url(#" + id + name + ")"
  return <g className="atlas-ship" transform="translate(310 264) scale(.47)">
    <defs>
      <linearGradient id={id+"silk"} x1="0" x2="1" y1="0" y2=".18">
        <stop stopColor="#977044" /><stop offset=".12" stopColor="#e6c88d" />
        <stop offset=".36" stopColor="#fff3c9" /><stop offset=".72" stopColor="#fff8da" />
        <stop offset=".94" stopColor="#e0bd7c" /><stop offset="1" stopColor="#9f7141" />
      </linearGradient>
      <linearGradient id={id+"oak"} x2="0" y2="1">
        <stop stopColor="#b26e35"/><stop offset=".38" stopColor="#783e20"/>
        <stop offset=".7" stopColor="#4a281d"/><stop offset="1" stopColor="#301d19"/>
      </linearGradient>
      <radialGradient id={id+"shade"}>
        <stop stopColor="#193032" stopOpacity=".88"/><stop offset="1" stopColor="#223535" stopOpacity="0"/>
      </radialGradient>
      <clipPath id={id+"breakers"}>
        {Array.from({length:10},(_,i)=><rect key={i} x="-65" y={4+i*3.7} width="130" height={2.9-i*.19}/>)}
      </clipPath>
      <g id={id+"vessel"} stroke="#4d2d1d" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round">
        {/* Forestays, running rigging and the two spars. */}
        <path fill="none" strokeWidth="1.1" d="M-47-15L-6-86 53-18M-6-87L-18-7M-6-87L22-8M-32-53L-48-16M-32-53L-6-76" />
        <path strokeWidth="2.8" d="M-6-7V-95M-32-11V-57M27-12L57-19"/>
        <path stroke="#f8cf7b" strokeWidth=".85" d="M-5-89V-12M-31-53V-15"/>
        <path className="ship-pennant" d="M-6-94Q-16-98-23-94T-42-95L-32-88-40-84Q-30-80-20-85T-6-85Z" fill="#97291f" stroke="#672219" strokeWidth=".95"/>
        <path d="M-6-97l2 3-2 3-2-3Z" fill="#ffc85d" strokeWidth=".7"/>
        <path d="M-33-50Q-46-43-49-22Q-42-20-34-24Z" fill={paint("silk")}/>
        <g className="ship-canvas">
          <path fill={paint("silk")} d="M-9-81Q-40-59-37-23Q-24-27-9-19Z"/>
          <path fill={paint("silk")} d="M-3-80Q27-58 32-25Q15-29-3-18Z"/>
          <path d="M-10-73Q-24-57-26-26M-10-61Q-17-43-17-24M-2-69Q15-48 17-26M0-57Q8-38 8-24" fill="none" stroke="#a58053" opacity=".6" strokeWidth=".85"/>
          <path d="M-35-27Q-23-31-10-23M-2-22Q15-32 31-28" fill="none" stroke="#b38141" strokeWidth="1.25"/>
          <path d="M-21-55L-19-46-12-49-17-43-12-38-19-40-21-31-23-40-30-38-25-43-30-49-23-46Z" fill="#984127" stroke="#b2894b" strokeWidth=".7"/>
        </g>
        <path d="M14-58Q36-43 46-22L34-24Q29-44 14-58Z" fill={paint("silk")}/>
        <path d="M-46-17Q-6-12 41-16L33-9H-39Z" fill="#c59955"/>
        <path d="M-49-22Q-25-5 30-13Q42-15 46-23Q52-32 57-25L51-25Q46-13 35-6Q20 4-25 0Q-40-3-49-22Z" fill={paint("oak")} strokeWidth="2"/>
        <path d="M-45-17Q-19 0 33-10Q43-13 48-20M-39-10Q-12 4 34-6" fill="none" stroke="#f0bd65" strokeWidth="1.8"/>
        <path d="M-49-23Q-44-24-41-18M46-21Q50-33 57-25L52-25" fill="none" stroke="#f5d088" strokeWidth="2.3"/>
        {[-28,-19,-10,-1,8,17,26].map((x,i)=><ellipse key={x} cx={x} cy={-6.5-Math.pow(i-3,2)*.28} rx="1.65" ry="1.35" fill="#281a17" stroke="#c28b47" strokeWidth=".55"/>)}
      </g>
    </defs>
    <ellipse cx="-3" cy="2" rx="59" ry="9" fill={paint("shade")}/>
    <g clipPath={paint("breakers")} opacity=".32">
      <use className="ship-reflection" href={"#"+id+"vessel"} transform="translate(0 3) scale(1 -.41)"/>
    </g>
    <g fill="none" strokeLinecap="round" stroke="#fff2cf">
      {Array.from({length:7},(_,i)=><path key={i} className="ship-swell" strokeWidth={i%2 ? 1.7 : 1.1}
        d={i%2 ? "M-47 1Q-55 3-67 1" : "M36 0Q44 1 49-2"}/>)}
    </g>
    <use className="ship-roll" href={"#"+id+"vessel"}/>
    <path fill="none" stroke="#fff6d9" strokeWidth="1.7" strokeLinecap="round" d="M-43-2Q-37 1-25 1M-13 2L-4 2M14 1Q32 2 42-6L39-2 48-5"/>
  </g>
}

// Wind and swell use different periods so the mast, cloth, and reflection
// never swing as one rigid piece. Time comes from the visible terrain clock.
export function sail(ship: SVGGElement, t: number) {
  const swell = Math.sin(t*2.24)
  const heave = 1.42*swell + .47*Math.sin(t*3.7)
  const roll = 3.4*Math.cos(t*2.24) + 1.1*Math.sin(t*1.31)
  const gust = Math.sin(t*2.8) + .35*Math.sin(t*5.1)
  ship.querySelector(".ship-roll")!.setAttribute("transform", "translate(0 "+heave+") rotate("+roll+")")
  ship.querySelector(".ship-canvas")!.setAttribute("transform","translate(-6 0) scale("+(1+.044*gust)+" 1) translate(6 0)")
  const wave = (phase: number) => 3*Math.sin(t*6.7-phase) + 1.1*Math.sin(t*10-phase)
  const a = wave(0), b = wave(2), c = wave(4)
  ship.querySelector(".ship-pennant")!.setAttribute("d",
    `M-6-94Q-15 ${-96+a} -23 ${-94+b}T-43 ${-95+c}L-33 ${-89+c} -41 ${-85+c}Q-30 ${-82+b} -21 ${-85+b}T-6-85Z`)
  ship.querySelector(".ship-reflection")!.setAttribute("transform",
    `translate(0 ${3-heave*.42}) scale(1 ${-.39-.05*swell}) rotate(${roll}) skewX(${5*Math.sin(4*t)})`)
  ship.querySelectorAll<SVGPathElement>(".ship-swell").forEach((path,i) => {
    const bow = i%2 === 0
    const phase = (t*(bow ? .57 : .36)+i*.279)%1
    const start = (bow ? 43 : -26) - phase*(bow ? 31 : 29)
    const y = 2+phase*(i%3===0 ? -8 : 19)
    const length = 7+phase*(bow ? 28 : 45)
    path.setAttribute("d",`M${start} ${y}q${-length*.55} ${1.8+Math.sin(t*3+i)} ${-length} ${phase*3}`)
    path.setAttribute("opacity",String(.8*Math.sin(phase*Math.PI)))
  })
}
