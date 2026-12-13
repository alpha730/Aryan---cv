export type Point = readonly [number, number]
export type TerrainKind = "world" | "west" | "east"
export type TerrainView = { x: number; y: number; width: number; height: number; pitch: number; yaw: number }
export const terrainSizes = { world: [1672, 941], west: [1000, 425], east: [1000, 425] } as const

// Summits and foothills are placed on the painted ridgelines, in sheet coordinates.
const ridges = {
  world: [
    [348, 209, 86, 54, 45], [545, 158, 104, 52, 49], [789, 140, 170, 55, 60],
    [1054, 151, 118, 69, 104], [1211, 129, 86, 47, 43], [1483, 121, 138, 56, 66],
    [1077, 282, 117, 77, 122], [1004, 370, 108, 81, 88], [1148, 381, 75, 66, 98],
    [1051, 465, 95, 86, 124], [974, 523, 80, 70, 64], [1118, 592, 95, 75, 98],
    [1260, 552, 77, 82, 57], [1516, 269, 119, 85, 53], [1515, 448, 92, 82, 37],
    [331, 291, 76, 58, 49], [433, 542, 141, 78, 54], [340, 759, 114, 88, 42],
    [749, 602, 142, 55, 32], [939, 737, 114, 69, 41], [1372, 727, 144, 88, 40],
  ],
  west: [
    [410, 10, 110, 32, 46], [354, 63, 77, 38, 32], [570, 28, 97, 35, 37],
    [721, 24, 58, 39, 52], [665, 76, 57, 40, 58], [618, 103, 54, 44, 45],
    [693, 124, 61, 44, 54], [644, 173, 60, 39, 42], [584, 225, 61, 43, 37],
    [713, 287, 65, 46, 59], [649, 333, 58, 43, 59], [593, 400, 95, 44, 49], [460, 373, 64, 30, 25],
  ],
  east: [
    [325, 22, 132, 42, 35], [510, 32, 111, 48, 48], [658, 29, 85, 53, 58], [786, 27, 85, 49, 46],
    [665, 100, 69, 53, 62], [611, 166, 68, 58, 54], [587, 222, 61, 41, 43], [564, 300, 69, 44, 49],
    [448, 335, 73, 39, 28], [382, 263, 57, 36, 25], [276, 237, 84, 37, 19],
  ],
} as const

export const terrainGrid = { columns: 144, rows: 104 }
const fields = new Map<TerrainKind, ReturnType<typeof makeField>>()
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high))

function makeField(kind: TerrainKind) {
  const [width, height] = terrainSizes[kind]
  // Extend the illustrated plates slightly beyond the frame for close camera moves.
  const border = kind === "world" ? 0 : 48
  const { columns, rows } = terrainGrid
  const stepX = (width + border * 2) / columns
  const stepY = (height + border * 2) / rows
  const heights = new Float32Array((columns + 1) * (rows + 1))
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const x = clamp(i * stepX - border, 0, width)
      const y = clamp(j * stepY - border, 0, height)
      let hills = 0
      let summit = 0
      for (const [cx, cy, rx, ry, peak] of ridges[kind]) {
        const radius = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        hills += peak * Math.exp(-radius * 1.15)
        summit = Math.max(summit, peak * Math.exp(-radius * 2))
      }
      const grain = Math.sin(x * .046 + y * .05) * Math.sin(y * .075 - x * .02)
      heights[j * (columns + 1) + i] = hills * .46 + summit * (.69 + .075 * grain)
    }
  }
  return { border, heights, stepX, stepY }
}

export function terrainField(kind: TerrainKind) {
  let field = fields.get(kind)
  if (!field) {
    field = makeField(kind)
    fields.set(kind, field)
  }
  return field
}

export function terrainHeight(kind: TerrainKind, x: number, y: number) {
  const { border, heights, stepX, stepY } = terrainField(kind)
  const { columns, rows } = terrainGrid
  const u = clamp((x + border) / stepX, 0, columns)
  const v = clamp((y + border) / stepY, 0, rows)
  const i = Math.min(Math.floor(u), columns - 1)
  const j = Math.min(Math.floor(v), rows - 1)
  const s = u - i
  const t = v - j
  const a = j * (columns + 1) + i
  const b = a + columns + 1
  // Sample the same triangles used in WebGL to place the routes and landmarks.
  return s + t <= 1
    ? heights[a] * (1 - s - t) + heights[a + 1] * s + heights[b] * t
    : heights[b + 1] * (s + t - 1) + heights[b] * (1 - s) + heights[a + 1] * (1 - t)
}

export function projectTerrain(kind: TerrainKind, view: TerrainView, [x, y]: Point, lift = 0): [number, number] {
  const px = x - view.x
  const py = y - view.y
  const rollX = px * Math.cos(view.yaw) - py * Math.sin(view.yaw)
  const rollY = px * Math.sin(view.yaw) + py * Math.cos(view.yaw)
  const z = terrainHeight(kind, x, y) + lift
  const distance = Math.max(view.width, view.height) * 1.7
  const depth = rollY * Math.sin(view.pitch) + z * Math.cos(view.pitch)
  const factor = 1 / Math.max(.16, 1 - depth / distance)
  return [view.x + rollX * factor, view.y + (rollY * Math.cos(view.pitch) - z * Math.sin(view.pitch)) * factor]
}

export function groundUnderPoint(kind: TerrainKind, view: TerrainView, [x, y]: Point): Point {
  const distance = Math.max(view.width, view.height) * 1.7
  const cos = Math.cos(view.pitch)
  const xOffset = x - view.x
  const yOffset = y - view.y
  const sinYaw = Math.sin(view.yaw)
  const cosYaw = Math.cos(view.yaw)
  let ground: Point = [x, y]
  for (let pass = 0; pass < 5; pass++) {
    const z = terrainHeight(kind, ...ground)
    const divisor = Math.max(.18, 1 + yOffset * Math.tan(view.pitch) / distance)
    const weight = (1 - z / (distance * cos)) / divisor
    const a = xOffset * weight
    const b = (yOffset * weight + z * Math.sin(view.pitch)) / cos
    ground = [view.x + a * cosYaw + b * sinYaw, view.y - a * sinYaw + b * cosYaw]
  }
  return ground
}

export function sampleTerrainPath(d: string, step = 5): Point[] {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
  path.setAttribute("d", d)
  const length = path.getTotalLength()
  const count = Math.max(1, Math.ceil(length / step))
  return Array.from({ length: count + 1 }, (_, i) => {
    const { x, y } = path.getPointAtLength(length * i / count)
    return [x, y]
  })
}

export function terrainPath(kind: TerrainKind, view: TerrainView, points: readonly Point[], lift = 1.2) {
  return points.map((point, i) => {
    const [x, y] = projectTerrain(kind, view, point, lift)
    return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`
  }).join("")
}
