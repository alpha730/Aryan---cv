import { useEffect, useRef } from "react"
import { CHAPTERS, type ChapterId } from "./chapters"
import { ATLAS_SHEETS, ATLAS_STOPS, EREGION_ROUTE, GREY_HAVENS_ROAD, MORIA_ROAD } from "./atlasGeography"
import { sail } from "./CoastalShip"
import AtlasLife from "./AtlasLife"
import { projectTerrain, sampleTerrainPath, terrainPath, type Point, type TerrainView } from "./terrainGeometry"
import TerrainCanvas from "./TerrainCanvas"
import { stories } from "./chapterStories"

const openingLinks = [CHAPTERS[1], CHAPTERS[2]]
const roads = [EREGION_ROUTE, GREY_HAVENS_ROAD, MORIA_ROAD]
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const samples = new Map<string, Point[]>()

function coordinates(d: string) {
  let points = samples.get(d)
  if (!points) {
    points = sampleTerrainPath(d, 3)
    samples.set(d, points)
  }
  return points
}

export default function TerrainPlate({ chapter, focusPoint }: { chapter?: ChapterId; focusPoint?: Point }) {
  const camera = useRef<{
    view: TerrainView
    point?: Point
    flight?: { start: number; from: TerrainView; viaOverview: boolean }
  }>()
  const clock = useRef(0)
  const plate = useRef<HTMLDivElement>(null)
  const overlay = useRef<SVGSVGElement>(null)
  const pointer = useRef<Point>([0, 0])
  const easedPointer = useRef<Point>([0, 0])
  const stop = chapter ? ATLAS_STOPS[chapter] : undefined
  const kind = stop?.sheet ?? "west"
  const [left, top, width, height] = (stop?.view ?? "0 0 1000 425").split(" ").map(Number)
  const labels = chapter ? [] : openingLinks
  useEffect(() => {
    const root = plate.current?.parentElement
    if (chapter || !root) return
    const fine = matchMedia("(hover: hover) and (pointer: fine)")
    const reset = () => { pointer.current = [0, 0] }
    const move = (event: PointerEvent) => {
      if (!fine.matches || event.pointerType === "touch") return
      const { left, top, width, height } = root.getBoundingClientRect()
      pointer.current = [clamp((event.clientX - left) / width - .5, -.5, .5), clamp((event.clientY - top) / height - .5, -.5, .5)]
    }
    root.addEventListener("pointermove", move, { passive: true })
    window.addEventListener("blur", reset)
    root.addEventListener("pointerleave", reset)
    return () => {
      root.removeEventListener("pointermove", move)
      root.removeEventListener("pointerleave", reset)
      window.removeEventListener("blur", reset)
    }
  }, [chapter])

  function frame(screenX: number, screenY: number, seconds: number): TerrainView {
    clock.current = seconds
    const motion = document.documentElement.dataset.atlasMotion === "on"
    const rect = plate.current!.getBoundingClientRect()
    if (!chapter) {
      const narrow = window.innerWidth < 960
      const [a, b] = easedPointer.current
      const [x, y] = pointer.current
      easedPointer.current = motion ? [a + (x - a) * .10, b + (y - b) * .10] : [0, 0]
      const opening = motion ? Math.exp(-seconds * 1.35) : 0
      const drift = motion ? Math.sin(seconds * .56) : 0
      return {
        x: (narrow ? 566 : 486) - opening * 11 + drift * 10,
        y: (narrow ? 203 : 202) - opening * 3 + drift * 3,
        width: narrow ? 704 : 941,
        height: narrow ? 353 : 366,
        pitch: .20 + opening * .22 + drift * .048 + b * .12,
        yaw: -opening * .062 + drift * .034 + a * .105,
      }
    }
    const scroll = motion ? clamp((innerHeight / 2 - rect.top - screenY / 2) / innerHeight, -.82, .82) : 0
    const aspect = screenX / screenY
    const wide = window.innerWidth >= 960
    const cx = left + width / 2
    const cy = top + height / 2
    const cropWidth = Math.min(width, height * aspect)
    const cropHeight = Math.min(height, width / aspect)
    const points = stories[chapter].map(stop => stop.point)
    const right = Math.max(...points.map(point => point[0]))
    const bottom = Math.max(...points.map(point => point[1]))
    const topPoint = Math.min(...points.map(point => point[1]))
    const span = Math.max(cropHeight, (bottom - topPoint) * 1.6)
    const across = Math.max(cropWidth, (right - Math.min(...points.map(point => point[0]))) * (wide ? 2.2 : 1.55))
    const overview: TerrainView = chapter === "experience" ? {
      x: (wide ? 407 : 480) + scroll * 9, y: 253 + scroll * 8,
      width: wide ? 760 : 365, height: 332, pitch: .15 + scroll * .13, yaw: scroll * -.08,
    } : {
      x: Math.max(cx, right - across * .32) + scroll * 13,
      y: clamp(cy, bottom - span * .32, topPoint + span * .32) + scroll * 10,
      width: across, height: span, pitch: .20 + scroll * .27, yaw: scroll * -.22,
    }
    const view = { ...overview }
    if (focusPoint) {
      view.width *= .57
      view.height *= .57
      view.x = clamp(focusPoint[0] - (wide ? .19 : 0) * view.width + scroll * 6,
        view.width / 2, 1000 - view.width / 2)
      view.y = clamp(focusPoint[1] + scroll * 6, view.height / 2, 412 - view.height / 2)
      view.pitch = .31 + scroll * .12
    }

    // A new selection interrupts the current flight at its rendered position.
    const last = camera.current
    const now = performance.now()
    let flight = last?.flight
    if (last && last.point !== focusPoint) {
      flight = { start: now, from: last.view, viaOverview: !!last.point && !!focusPoint }
    }
    if (!motion) flight = undefined
    if (flight) {
      const elapsed = now - flight.start
      const outward = flight.viaOverview && elapsed < 390
      const from = outward || !flight.viaOverview ? flight.from : overview
      const to = outward ? overview : view
      const t = clamp((elapsed - (flight.viaOverview && !outward ? 390 : 0)) / (outward ? 390 : 590), 0, 1)
      const eased = t * t * (3 - 2 * t)
      for (const key of ["x", "y", "width", "height", "pitch", "yaw"] as const) {
        view[key] = from[key] + (to[key] - from[key]) * eased
      }
      if (!outward && t === 1) flight = undefined
    }
    camera.current = { view, point: focusPoint, flight }
    return view
  }

  function position(view: TerrainView) {
    const root = overlay.current!
    const element = plate.current!
    const w = element.clientWidth
    const h = element.clientHeight
    const x = view.x - view.width / 2
    const y = view.y - view.height / 2
    root.setAttribute("viewBox", `${x} ${y} ${view.width} ${view.height}`)
    if (chapter) {
      const buttons = element.closest(".chapter-plate")!.querySelectorAll<HTMLElement>(".story-pin")
      stories[chapter].forEach(({ point }, i) => {
        const [px, py] = projectTerrain(kind, view, point, 1.2)
        const pinX = (px - x) / view.width * w
        const pinY = (py - y) / view.height * h
        const obscured = pinX < (window.innerWidth >= 960 && focusPoint ? w * .49 : 20) ||
          pinX > w - 20 || pinY < 38 || pinY > h - 22
        buttons[i].style.visibility = obscured ? "hidden" : ""
        buttons[i].style.setProperty("--pin-x", `${pinX}px`)
        buttons[i].style.setProperty("--label-shift", `${clamp(pinX, 78, w - 78) - pinX}px`)
        buttons[i].style.setProperty("--pin-y", `${(py - y) / view.height * 100}%`)
      })
    }
    for (const path of root.querySelectorAll<SVGPathElement>("[data-geography]")) {
      path.setAttribute("d", terrainPath(kind, view, coordinates(path.dataset.geography!)))
    }
    if (!chapter || chapter === "contact") {
      const ship = root.querySelector<SVGGElement>(".atlas-ship")!
      const mobile = window.innerWidth < 960
      const t = clock.current
      const drift = Math.sin(t*.34)
      const harbor = !!chapter
      const track: Point = harbor
        ? [281 + 18*drift, 257 + 5*Math.sin(t*.34-.75)]
        : [304 + (mobile ? 10 : 13)*drift, 264 + 5*Math.sin(t*.34-.65)]
      const [sx,sy] = projectTerrain(kind, view, track, 1)
      // Correct for the rectangular viewBox so sails retain their proportions.
      const beam = Math.min(h*.2, w/view.width*(harbor ? 41 : mobile ? 57 : 47),
        mobile ? (harbor ? 65 : 49) : (harbor ? 132 : 90))
      const scale = beam / 106
      let waterline = sy
      if (!harbor && !mobile) {
        // Ease above the button when there isn't room to sail beside it.
        const button = element.closest(".hero")!.querySelector(".world-open")!.getBoundingClientRect()
        const bounds = element.getBoundingClientRect()
        const clearance = (sx-x)*w/view.width + bounds.left - button.right
        const proximity = clamp((beam*1.15-clearance)/(beam*.6),0,1)
        const limit = y + (button.top-bounds.top-beam*.31)*view.height/h
        waterline -= Math.max(0,sy-limit)*proximity
      }
      ship.setAttribute("transform",`translate(${sx} ${waterline}) scale(${scale*view.width/w} ${scale*view.height/h})`)
      sail(ship,t)
    }
    if (!chapter) {
      const raven = projectTerrain(kind, view, [513, 64], 13)
      root.querySelector(".atlas-raven-origin")?.setAttribute("transform", `translate(${raven.join(" ")})`)
    }
    for (const { id } of labels) {
      const [px, py] = projectTerrain(kind, view, ATLAS_STOPS[id].pin, 1.2)
      const pin = root.querySelector<SVGGElement>(`[data-terrain-pin="${id}"]`)!
      const screenPinX = (px - x) * w / view.width
      const screenPinY = (py - y) * h / view.height
      const link = element.querySelector<HTMLElement>(`[data-terrain-link="${id}"]`)
      const dx = id === "research" ? -34 : -20
      const dy = -clamp(h * .11, 40, 88)
      const halfWidth = (link?.offsetWidth ?? 110) / 2
      const tagX = clamp(screenPinX + dx, halfWidth + 10, w - halfWidth - 10)
      const tagY = clamp(screenPinY + dy, 25, h - 25)
      pin.setAttribute("transform", `translate(${px} ${py}) scale(${view.width / w} ${view.height / h})`)
      pin.querySelector("path")?.setAttribute("d", `M0 0L${tagX - screenPinX} ${tagY - screenPinY}`)
      if (link) {
        link.style.left = `${tagX}px`
        link.style.top = `${tagY}px`
      }
    }
  }

  return (
    <div ref={plate} className={`terrain-plate${chapter ? " terrain-chapter" : " terrain-opening"}`}>
      <TerrainCanvas kind={kind} image={ATLAS_SHEETS[kind]} view={frame} onDraw={position} />
      {!chapter && <div className="terrain-opening-air atlas-mist" aria-hidden="true" />}
      {!chapter && <div className="terrain-opening-air atlas-wash" aria-hidden="true" />}
      <svg className="terrain-plate-pins" ref={overlay} preserveAspectRatio="none" aria-hidden="true">
        {!chapter && roads.map(road => <path key={road} className="terrain-plate-road" data-geography={road} />)}
        {(!chapter || chapter === "contact") && <AtlasLife raven={!chapter} />}
        {labels.map(({ id }) => (
          <g key={id} data-terrain-pin={id}>
            <path className="terrain-leader" />
            <circle r={5.5} />
          </g>
        ))}
      </svg>
      {!chapter && openingLinks.map(({ id, place, name, num }) => (
        <a key={id} className="chapter-ribbon terrain-landmark-link" data-terrain-link={id} data-atlas-destination href={`#${id}`}
          aria-current={id === "research" ? "location" : undefined}>
          <span aria-hidden="true">{num}</span><b>{place} · {name}</b>
        </a>
      ))}
    </div>
  )
}
