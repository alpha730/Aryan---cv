import { memo, useLayoutEffect, useRef } from "react"
import { scene } from "../motion/scene"
import { BEACONS } from "../motion/eggs"
import { STOPS } from "../motion/world"
import { COAST, COMPASS, MAP, REGION, ROUTE, SEA, SHORELINE } from "./geo"
import Landmarks, { starPath } from "./landmarks"
import { Banner, Storybook } from "./extras"

const TERRAIN_URL = `${import.meta.env.BASE_URL}map/terrain.webp`
const RHUMB_LINES = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 8
  const dx = Math.round(Math.cos(angle) * 2200)
  const dy = Math.round(Math.sin(angle) * 2200)
  const [x, y] = COMPASS
  return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}`
}).join("")

/** the chapter each stop on the road opens */
const CHAPTERS = [
  { id: "education", num: "I", name: "Hobbiton", chapter: "Education", label: [1290, 503] },
  { id: "research", num: "II", name: "Rivendell", chapter: "Research", label: [1740, 423] },
  { id: "projects", num: "III", name: "Eregion", chapter: "Projects", label: [1700, 660] },
  { id: "skills", num: "IV", name: "Moria", chapter: "Skills", label: [2022, 744] },
  { id: "experience", num: "V", name: "Edoras", chapter: "Experience", label: [1896, 1180] },
  { id: "certifications", num: "VI", name: "Minas Tirith", chapter: "Certifications", label: [2190, 1049] },
  { id: "contact", num: "", name: "Grey Havens", chapter: "Contact", label: [1000, 493] },
]

const BIG: [string, number, number, number?][] = [
  ["Eriador", 1470, 748],
  ["Rhovanion", 2590, 580],
  ["Gondor", 1990, 1302],
  ["Mordor", 2530, 1292],
  ["Harad", 2380, 1620],
  ["Enedwaith", 1540, 1042, 0.66],
]

/** [text, x, y, anchor, blue ink?] */
const MID: [string, number, number, ("start" | "middle" | "end")?, boolean?][] = [
  ["Mirkwood", 2290, 486],
  ["The Shire", 1262, 672],
  ["White Mountains", 1770, 1290],
  ["Bay of Belfalas", 1520, 1464, "middle", true],
  ["The Great Sea", 1010, 1452, "middle", true],
]

const SMALL: [string, number, number, ("start" | "middle" | "end")?, boolean?][] = [
  ["Bree", 1466, 578, "end"],
  ["Weathertop", 1598, 603],
  ["Tharbad", 1510, 876, "start"],
  ["Fornost", 1462, 417, "end"],
  ["Lake Evendim", 1310, 316],
  ["Isengard", 1757, 1050, "end"],
  ["Mount Doom", 2470, 1245],
  ["Barad-dûr", 2574, 1136, "start"],
  ["Erebor", 2480, 172],
  ["Long Lake", 2484, 306, "start"],
  ["Lothlórien", 2036, 784],
  ["Fangorn", 1952, 894],
  ["Dol Amroth", 1712, 1350, "end"],
  ["Umbar", 2030, 1692, "start"],
  ["Tower Hills", 1176, 556],
  ["Angmar", 1640, 152],
  ["Ered Luin", 1066, 216, "start"],
  ["Ice Bay of Forochel", 1150, -70, "middle", true],
  ["Iron Hills", 2690, 222],
  ["Brown Lands", 2380, 906],
  ["Emyn Muil", 2186, 972],
  ["Dunland", 1700, 962],
  ["Dol Guldur", 2210, 748, "start"],
  ["Carn Dûm", 1586, 150, "end"],
]

/**
 * The drawing itself. It is laid down twice, once small for the whole map and
 * once large for the close views, and each copy is painted only once: the
 * scene then slides and scales the painted sheets, which costs nothing.
 */
const MapArt = memo(function MapArt({ layer }: { layer: "far" | "near" }) {
  return (
    <svg className={"map map-art " + layer} viewBox={`${REGION.x} ${REGION.y} ${REGION.w} ${REGION.h}`} preserveAspectRatio="none" focusable="false">
      <defs>
        <path id={"lp-misty-" + layer} d="M1968 236C1982 360 1998 480 2002 600" />
        <path id={"lp-anduin-" + layer} d="M2090 560C2106 640 2124 720 2136 800" />
        <clipPath id={"sea-" + layer}>
          <path d={SEA} />
        </clipPath>
      </defs>

      {/* Flat fills keep the geography legible while the relief loads. */}
      <path className="land" d={COAST} />
      <path className="sea" d={SEA} />
      <image href={TERRAIN_URL} x={REGION.x} y={REGION.y} width={REGION.w} height={REGION.h} />
      <path className="rhumb-lines" d={RHUMB_LINES} clipPath={`url(#sea-${layer})`} />
      <g className="shore">
        {SHORELINE.map((l, i) => (
          <path key={i} d={l} />
        ))}
      </g>

      <g className="rivers">
        {MAP.rivers.map((r) => (
          <g key={r.name} className={r.wide ? "wide" : undefined}>
            <path className="river-bank" d={r.d} />
            <path className="river" d={r.d} />
          </g>
        ))}
      </g>
      {MAP.lakes.map((l, i) => (
        <path key={i} className="lake" d={l} />
      ))}
      {MAP.ways.map((w, i) => (
        <path key={i} className="way" d={w} />
      ))}
      <path className="i n f" d={MAP.marsh} />

      <g className="places">
        <Storybook />
        <Landmarks />
      </g>

      {/* names: realms, the great features, the small places, and a ribbon for each stop of the road */}
      <g className="labs-big">
        {BIG.map(([text, x, y, k]) => (
          <text key={text} className="lab lab-big" x={x} y={y} textAnchor="middle" style={k ? { fontSize: `calc(var(--big) * ${k})` } : undefined}>
            {text}
          </text>
        ))}
      </g>
      <g className="labs-mid">
        <text className="lab lab-mid">
          <textPath href={"#lp-misty-" + layer} startOffset="50%" textAnchor="middle">
            Misty Mountains
          </textPath>
        </text>
        <text className="lab lab-mid blue">
          <textPath href={"#lp-anduin-" + layer} startOffset="50%" textAnchor="middle">
            Anduin
          </textPath>
        </text>
        {MID.map(([text, x, y, anchor, blue]) => (
          <text key={text} className={blue ? "lab lab-mid blue" : "lab lab-mid"} x={x} y={y} textAnchor={anchor ?? "middle"}>
            {text}
          </text>
        ))}
      </g>
      <g className="labs-small">
        {SMALL.map(([text, x, y, anchor, blue]) => (
          <text key={text} className={blue ? "lab lab-small blue" : "lab lab-small"} x={x} y={y} textAnchor={anchor ?? "middle"}>
            {text}
          </text>
        ))}
      </g>
      <g className="route-plan">
        {ROUTE.pieces.map((l, i) => (
          <path key={i} d={l} />
        ))}
      </g>
      <g className="labs-stop">
        {CHAPTERS.map((c) => (
          <Banner key={c.id} x={c.label[0]} y={c.label[1]} name={c.name} chapter={c.num ? `${c.num} · ${c.chapter}` : c.chapter} />
        ))}
      </g>
    </svg>
  )
})

/**
 * The map that lies behind every page: a fixed leaf, drawn once. The scene
 * moves the view across it as the page scrolls, and inks in the red road.
 */
function MapStage() {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = ref.current!
    const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!
    scene.map = {
      leaf: q<HTMLElement>(".map-leaf"),
      far: q<SVGSVGElement>(".map-art.far"),
      near: q<SVGSVGElement>(".map-art.near"),
      road: q<SVGSVGElement>(".map-road"),
      route: q<SVGPathElement>(".route-done"),
      head: q<SVGGElement>(".route-head"),
      needle: q<SVGGElement>(".head-needle"),
      traces: Array.from(root.querySelectorAll<SVGGElement>(".route-trace")),
      marks: Array.from(root.querySelectorAll<SVGGElement>(".mark")),
      fires: Array.from(root.querySelectorAll<SVGGElement>(".fire")),
      dusk: q<HTMLElement>(".dusk"),
      fogB: q<HTMLElement>(".fog-b"),
      fogL: q<HTMLElement>(".fog-l"),
    }
    scene.relayout(true)
    const onResize = () => scene.relayout()
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
      scene.map = null
    }
  }, [])

  return (
    <div ref={ref} className="stage" aria-hidden="true">
      <div className="map-leaf">
        <MapArt layer="far" />
        <MapArt layer="near" />
        <div className="dusk" />
        {/* the red road, as far as it has been travelled, and the places along it */}
        <svg className="map map-road" viewBox="700 0 2200 1500" preserveAspectRatio="xMidYMid slice" focusable="false">
          <defs>
            <radialGradient id="fire-glow">
              <stop offset="0" stopColor="#ffdf9b" stopOpacity="0.76" />
              <stop offset="0.31" stopColor="#f7a14a" stopOpacity="0.38" />
              <stop offset="1" stopColor="#ce5e26" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fire-heat" x1="0" x2="0" y1="1" y2="0">
              <stop offset="0" stopColor="#ffdb86" />
              <stop offset="0.52" stopColor="#ff9b38" />
              <stop offset="1" stopColor="#d95128" />
            </linearGradient>
          </defs>
          <path className="route-done" d={ROUTE.d} />
          <g className="route-decoration">
            {Array.from({ length: 6 }, (_, i) => (
              <g key={i} className="route-trace">
                <path className="route-steps" d="M-6-5.8h1.7v2.3H-6ZM-3.3-5.8c1.5-.8 4-.5 4.2.8.3 1.4-1.7 2-4 1.5ZM-1 4h1.7v2.3H-1ZM1.7 4c1.5-.8 4-.5 4.2.8.3 1.4-1.7 2-4 1.5Z" />
                <path className="route-wake" d="M-6-6c2 0 2.5 1.6 4.5 1.6S1-6 3-6M-3 5.5c2 0 2.5 1.6 4.5 1.6S4 5.5 6 5.5" />
              </g>
            ))}
          </g>
          {CHAPTERS.map((c, i) => (
            <a key={c.id} href={"#" + c.id} tabIndex={-1} className="mark-link">
              <g className="mark" data-x={STOPS[i].door[0]} data-y={STOPS[i].door[1]}>
                <circle className="mark-hit" r="17" />
                <circle className="mark-stamp" r="13.5" />
                <circle className="mark-ring" r="10" />
                {c.num ? (
                  <text className="mark-num" y="3.400" textAnchor="middle">
                    {c.num}
                  </text>
                ) : (
                  <path className="mark-star" d={starPath(0, 0, 6.5, 2.6)} />
                )}
              </g>
            </a>
          ))}
          {/* the beacon-fires of Gondor, unlit until they are called for */}
          {BEACONS.map((b, i) => (
            <g key={b.name} className="fire" data-x={b.x} data-y={b.y} style={{ "--fire-phase": `${i * -0.19}s` } as React.CSSProperties}>
              <g className="fire-light" fill="url(#fire-glow)">
                <ellipse cx="0" cy="4" rx="65" ry="27" />
                <circle className="fire-halo" r="39" cy="-10" />
              </g>
              <path className="fire-pyre" d="M-12 7l3-4 4-3h10l4 3 3 4-4 2H-8Z" />
              <path className="fire-logs" d="M-7 5 5 2M-5 1 7 5" />
              <g className="fire-flame">
                <path fill="url(#fire-heat)" d="M-7 2C-14-6-3-14-4-21c5 3 4 7 5 10 4-5 5-10 3-16 10 10 2 16 7 19C12-3 10 1 5 3Z" />
                <path fill="#fff2c4" d="M-3 1C-7-5 1-7 1-15 7-9 3-5 6-3c1 5-5 7-9 4Z" />
              </g>
              <g className="fire-embers" fill="#ffd390">
                <circle cx="-5" cy="-12" r="1.2" />
                <circle cx="3" cy="-15" r="1" />
                <circle cx="-1" cy="-19" r="0.8" />
              </g>
              <text className="fire-name" y={i % 2 ? -66 : -37} textAnchor="middle">
                {b.name}
              </text>
            </g>
          ))}
          <g className="route-head">
            <circle className="head-face" r="9.5" />
            <path className="head-ticks" d="M0-7v1.5M0 5.5V7M-7 0h1.5M5.5 0H7" />
            <g className="head-needle">
              <g className="head-bearing">
                <path d="M6.8 0 0-2.6V2.6Z" />
                <path className="head-tail" d="M-6.8 0 0-2.6V2.6Z" />
              </g>
              <path className="head-sail" d="M5.2 2.5H-5l2.1 2.2h6.4ZM.4-5.3-3.7.8H3Z" />
            </g>
          </g>
        </svg>
      </div>
      <div className="fog-l" />
      <div className="fog-b" />
    </div>
  )
}

export default memo(MapStage)
