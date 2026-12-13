import { useLayoutEffect, useRef } from "react"
import CoastalShip, { sail } from "./CoastalShip"
import { projectTerrain, type Point, type TerrainView } from "./terrainGeometry"

// A sheltered leg past the headlands and a return leg farther out to sea.
function course(seconds: number): Point {
  const angle = seconds * .133 + .65
  const y = 557 - 31 * Math.cos(angle)
  const x = 102 + 27 * Math.sin(angle) + (y - 557) * .44
  return [x, y]
}

type Props = { view: TerrainView; scale: number; scaleY: number; tall: boolean; terrain: boolean; motion: boolean }

// Staggered glides with short bursts of wingbeats along the coastal updraft.
const flock = [[0, 0, 1], [-42, -13, .73], [-69, 11, .81], [-115, 3, .55], [-133, 24, .64]]

// Thermals over the passes. Small changes in the radius let the birds
// bank and glide across the slopes without flying in lockstep.
const thermals = [[922, 321, 113], [1305, 208, 88], [832, 654, 104], [1288, 580, 87]]
const groves = [[296,389], [590,348], [1184,224], [1404,356], [617,512],
  [817,436], [1095,526], [481,699], [904,758], [1244,706], [324,1075], [951,1176]]
const leaves = groves.flatMap(([x,y], grove) => Array.from({length: 5}, (_,i) => {
  const seed = grove*7.123 + i*2.371
  return { x: x + 42*Math.sin(seed), y: y + 37*Math.cos(seed*3), seed }
}))

export default function ExplorerLife(props: Props) {
  const group = useRef<SVGGElement>(null)
  const current = useRef(props)
  const elapsed = useRef(0)
  const redraw = useRef<() => void>()
  useLayoutEffect(() => {
    current.current = props
    redraw.current?.()
  })

  useLayoutEffect(() => {
    const root = group.current!
    const birds = root.querySelectorAll<SVGPathElement>(".coastal-bird")
    const gliders = root.querySelectorAll<SVGPathElement>(".ridge-bird")
    const foliage = root.querySelectorAll<SVGPathElement>(".wind-leaf")
    const boat = root.querySelector<SVGGElement>(".coastal-boat")!
    const ship = root.querySelector<SVGGElement>(".atlas-ship")!
    const foam = root.querySelectorAll<SVGPathElement>(".coastal-wake")
    function draw() {
      const { view, scale, scaleY, terrain, tall } = current.current
      const t = elapsed.current
      const project = (p: Point, lift = 0) => terrain ? projectTerrain("world", view, p, lift) : p
      const heading = ((t * 71 + 584) % 2340) - 290
      birds.forEach((bird, i) => {
        const [offsetX, offsetY, size] = flock[i]
        const phase = t + i * .61
        const altitude = (tall ? -125 : 103) + 22 * Math.sin(phase * .72)
        const [bx, by] = project([heading + offsetX, altitude + offsetY])
        const flap = Math.max(0, Math.sin(phase * 1.36)) * Math.sin(phase * 12)
        const wing = -4 + 8 * flap
        const span = size * Math.max(1, .61 / scale)
        bird.setAttribute("transform", `translate(${bx} ${by}) scale(${span} ${span * scale / scaleY}) rotate(${9 * Math.sin(phase)})`)
        bird.setAttribute("d", `M-15 ${wing} Q-6 ${wing - 2} 0 -1 Q7 ${wing - 2} 15 ${wing}
          Q7 ${wing + 1} 1 2 L-2 2 Q-8 ${wing + 1} -15 ${wing}Z`)
      })
      gliders.forEach((bird, i) => {
        const [cx, cy, radius] = thermals[i]
        const angle = i*2.7 + t*(.41+i*.041)
        const bank = Math.sin(angle)
        const [x,y] = project([cx + radius*Math.cos(angle), cy + 41*bank + 12*Math.sin(2*angle)], 26)
        const beat = Math.max(0, Math.sin(t*1.7+i)-.49)*Math.sin(t*12+i)
        const span = Math.max(.48,.32/scale) * (1.+.15*bank)
        const wing = -3 + beat*12
        bird.setAttribute("transform", `translate(${x} ${y}) scale(${span} ${span*scale/scaleY}) rotate(${-24*Math.cos(angle)})`)
        bird.setAttribute("d", `M-17 ${wing} Q-11 ${wing-2} -2 -2 L0 -4 2 -2 Q11 ${wing-2} 17 ${wing} L6 1 2 1 3 4 -3 4 -2 1 -6 1Z`)
      })
      // Each leaf tumbles for a few seconds, rising and settling on the
      // same breeze as the canopy. Cull distant groves at chapter zoom.
      foliage.forEach((leaf,i) => {
        const { x, y, seed } = leaves[i]
        const age = (t*(.16+.025*Math.cos(seed)) + seed) % 1
        const swirl = t*2.4 + seed
        const [lx,ly] = project([x+139*age, y+19*age+9*Math.cos(swirl)-21*Math.sin(age*Math.PI)], 9)
        const visible = Math.abs(lx-view.x) < view.width/2+8 && Math.abs(ly-view.y) < view.height/2+8
        if (!visible) {
          if (!leaf.style.display) leaf.style.display = "none"
          return
        }
        if (leaf.style.display) leaf.style.display = ""
        const size = Math.min(1.5,Math.max(.68,.78/scale))*(.79+.21*Math.cos(seed))
        const flip = .22+.78*Math.abs(Math.cos(swirl*1.86))
        leaf.setAttribute("transform", `translate(${lx} ${ly}) scale(${size} ${size*scale/scaleY}) rotate(${57*Math.sin(swirl)}) scale(1 ${flip})`)
        leaf.setAttribute("opacity", String(.87*Math.sin(age*Math.PI)))
      })
      const [mx, my] = course(t)
      const [x, y] = project([mx, my])
      const visible = Math.abs(x-view.x) < view.width/2+115 && Math.abs(y-view.y) < view.height/2+115
      boat.style.display = visible ? "" : "none"
      if (!visible) return

      // Keep the rigging upright while the waterline follows the camera.
      const [rx, ry] = project([mx+Math.cos(view.yaw), my-Math.sin(view.yaw)])
      const size = Math.min(.93, Math.max(.52*Math.hypot(rx-x, ry-y), .29 + .18/scale))
      ship.setAttribute("transform", `translate(${x} ${y}) scale(${size} ${size * scale / scaleY})`)
      sail(ship, t)

      // Sample past water positions so the wake curves through the turns
      // and stays on the sea when the camera moves independently.
      foam.forEach((path, i) => {
        const age = ((t*.43 + Math.floor(i/2)/9) % 1)
        const side = i%2 ? 1 : -1
        const sample = (a: number) => {
          const [u, v] = course(t-a*2.35)
          return project([u + side*(6+14*a+Math.sin(a*13+i)), v]).join(" ")
        }
        path.setAttribute("d", `M${sample(age)} Q${sample(age+.04)} ${sample(age+.085)}`)
        path.setAttribute("opacity", String(.52*Math.sin(Math.PI*age)*(1-age)))
      })
    }
    redraw.current = draw
    draw()
    let frame = 0
    let last = performance.now()
    function tick(now: number) {
      if (!document.hidden) {
        elapsed.current += Math.max(0, Math.min(.08, (now-last)/1000))
        draw()
      }
      last = now
      frame = requestAnimationFrame(tick)
    }
    if (props.motion) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      redraw.current = undefined
    }
  }, [props.motion])

  return <g ref={group} aria-hidden="true" pointerEvents="none">
    <g fill="#322723" opacity=".9">
      {flock.map((_, i) => <path key={i} className="coastal-bird" />)}
      {thermals.map((_, i) => <path key={i} className="ridge-bird" stroke="#ffdfa0" strokeWidth=".55" />)}
    </g>
    <g>
      {leaves.map((_,i) => <path key={i} className="wind-leaf" fill={["#ffdf81","#ffc255","#ec913a"][i%3]}
        d="M-3 0Q0-2.5 3 0Q0 2.5-3 0Z" />)}
    </g>
    <g className="coastal-boat">
      <g stroke="#f3f2de" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {Array.from({length:18}, (_,i) => <path key={i} className="coastal-wake" />)}
      </g>
      <CoastalShip />
    </g>
  </g>
}
