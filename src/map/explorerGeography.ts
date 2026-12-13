import type { Pt } from "../motion/world"
import type { ChapterId } from "./chapters"
import { d, smooth } from "./geo"
import { terrainSizes } from "./terrainGeometry"

export const [WORLD_WIDTH, WORLD_HEIGHT] = terrainSizes.world
export const WORLD_ART = `${import.meta.env.BASE_URL}map/open-world.webp`

// Pins sit at the entrances to the painted landmarks, in the overview image's coordinates.
export const WORLD_STOPS = {
  contact: [362, 448],
  education: [710, 399],
  research: [1351, 363],
  projects: [770, 588],
  skills: [1174, 518],
  experience: [945, 757],
  certifications: [1399, 801],
} satisfies Record<ChapterId, Pt>

type Road = {
  from: ChapterId
  to: ChapterId
  points: Pt[]
  distances: number[]
  length: number
  path: string
}

function road(from: ChapterId, to: ChapterId, bends: Pt[]): Road {
  const { pts: points } = smooth([WORLD_STOPS[from], ...bends, WORLD_STOPS[to]], 5)
  const distances = [0]
  for (let i = 1; i < points.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  }
  return { from, to, points, distances, length: distances[distances.length - 1], path: d(points) }
}

// The coast road and the way to Rivendell branch off the southbound road at Hobbiton.
export const WORLD_ROADS = [
  road("contact", "education", [[405,398], [472,391], [518,394], [591,412], [645,417]]),
  road("education", "research", [[771,389], [856,357], [934,333], [1000,303], [1095,315], [1184,367], [1257,379]]),
  road("education", "projects", [[675,432], [616,463], [606,497], [653,531], [678,574], [718,595]]),
  road("projects", "skills", [[847,566], [916,564], [975,536], [1052,550], [1121,532]]),
  road("skills", "experience", [[1167,556], [1091,602], [1057,678], [1035,729], [987,752]]),
  road("experience", "certifications", [[1002,776], [1082,775], [1115,801], [1183,817], [1271,801], [1330,811]]),
]

type Leg = { road: Road; from: number; to: number }
export type WorldLocation = ChapterId | { road: Road; offset: number }

function legsFrom(from: ChapterId, destination: ChapterId, previous?: Road): Leg[] | undefined {
  if (from === destination) return []
  for (const road of WORLD_ROADS) {
    if (road === previous || (road.from !== from && road.to !== from)) continue
    const forward = road.from === from
    const onward = legsFrom(forward ? road.to : road.from, destination, road)
    if (onward) return [{ road, from: forward ? 0 : road.length, to: forward ? road.length : 0 }, ...onward]
  }
}

function pointAt(road: Road, offset: number): Pt {
  if (offset <= 0) return road.points[0]
  const upper = road.distances.findIndex(distance => distance > offset)
  if (upper < 0) return road.points[road.points.length - 1]
  const lower = upper - 1
  const amount = (offset - road.distances[lower]) / (road.distances[upper] - road.distances[lower])
  const [x, y] = road.points[lower]
  const [toX, toY] = road.points[upper]
  return [x + (toX - x) * amount, y + (toY - y) * amount]
}

export function planJourney(origin: WorldLocation, destination: ChapterId) {
  let legs: Leg[]
  if (typeof origin === "string") {
    legs = legsFrom(origin, destination) ?? []
  } else {
    // An interrupted traveller starts from their exact spot. Because the roads branch
    // without loops, only one end of their current road leads onward to the destination.
    const west = legsFrom(origin.road.from, destination, origin.road)
    const onward = west ?? legsFrom(origin.road.to, destination, origin.road) ?? []
    legs = [{ road: origin.road, from: origin.offset, to: west ? 0 : origin.road.length }, ...onward]
  }

  legs = legs.filter(leg => Math.abs(leg.to - leg.from) > 0.01)
  const points = legs.flatMap(({ road, from, to }) => {
    const interior = road.points.filter((_, index) => road.distances[index] > Math.min(from, to) &&
      road.distances[index] < Math.max(from, to))
    return [pointAt(road, from), ...(to > from ? interior : interior.reverse()), pointAt(road, to)]
  })
  const length = legs.reduce((sum, leg) => sum + Math.abs(leg.to - leg.from), 0)
  let walked = 0
  const distances = points.map((point, i) => {
    if (i > 0) walked += Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1])
    return walked
  })

  function sample(progress: number): { position: Pt; location: WorldLocation } {
    let remaining = progress * length
    for (const leg of legs) {
      const span = Math.abs(leg.to - leg.from)
      if (remaining < span) {
        const offset = leg.from + Math.sign(leg.to - leg.from) * remaining
        return { position: pointAt(leg.road, offset), location: { road: leg.road, offset } }
      }
      remaining -= span
    }
    return { position: WORLD_STOPS[destination], location: destination }
  }

  function trace(progress: number, position: Pt) {
    const next = distances.findIndex(distance => distance > progress * length)
    return next < 0 ? points : [...points.slice(0, next), position]
  }

  // The traveller follows every bend. Guide the camera along a much wider,
  // C2-continuous cubic spline sampled at regular distances along the road.
  // Reflect the end controls so the camera starts and ends on the exact pins.
  const spans = Math.max(1, Math.round(length / 195))
  const controls = Array.from({ length: spans + 1 }, (_, i) => sample(i / spans).position)
  const reflect = (end: Pt, neighbor: Pt): Pt => [2*end[0]-neighbor[0], 2*end[1]-neighbor[1]]
  const guide = [reflect(controls[0], controls[1]), ...controls, reflect(controls[spans], controls[spans-1])]

  function cameraAt(progress: number): Pt {
    const u = progress * spans
    const i = Math.min(spans - 1, Math.floor(u))
    const t = u - i
    const a = (1-t)**3 / 6
    const b = (4-6*t*t+3*t**3) / 6
    const c = (1+3*t+3*t*t-3*t**3) / 6
    const d = t**3 / 6
    const axis = (k: number) => a*guide[i][k] + b*guide[i+1][k] + c*guide[i+2][k] + d*guide[i+3][k]
    return [axis(0), axis(1)]
  }

  return { points, length, sample, trace, cameraAt }
}
