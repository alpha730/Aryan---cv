import { terrainSizes, type TerrainKind } from "./terrainGeometry"

// A low-resolution flow field in each painting's own coordinates. RG stores
// downstream direction and B limits the effect to the vicinity of a waterway.
// The shader uses the original pigment to find the actual edges of the banks.
type WaterMap = TerrainKind | "portrait"
type FlowLayer = WaterMap | "detail"
export const portraitSize = [911, 1726] as const
type Reach = [radius: number, ...coordinates: number[]]
const rivers: Record<WaterMap, Reach[]> = {
  west: [
    [7, 421,66,445,49,479,44,501,62,570,77,574,94,546,110,555,132,538,150,541,160,511,183,498,199,467,198,433,217,376,199,343,211,346,230],
    [6, 886,0,898,23,876,46,904,61,878,84],
    [11, 748,156,789,175,829,188,859,194],
    [13, 901,182,876,186,863,196,851,206],
    [8, 858,201,822,205,794,229,804,250,796,265,752,269,743,294,765,311,837,332,845,360,800,378,775,425],
    [7, 710,328,760,345,795,380],
  ],
  east: [
    [6, 388,122,499,168,465,193,504,223,524,253],
    [6, 394,318,454,349,370,379,280,414],
    [6, 560,425,574,410,551,404,585,389,597,379,644,358],
    [9, 893,0,900,21,882,42,846,49,850,59,910,70,958,85,942,96,881,105,872,118],
    [13, 872,118,884,126,947,140,956,153,925,180,932,193,980,215,990,232,977,252,915,271,894,288,900,298,942,316,934,329,830,354,808,370],
    [23, 811,364,818,378,856,398,923,417,928,425],
  ],
  portrait: [
    [9, 723,782,790,803,858,875,884,902,818,932,901,978,806,1032],
    [19, 806,1032,869,1088,818,1138,686,1170,542,1213,535,1236,734,1299],
    [32, 734,1299,646,1350,550,1373,752,1443,699,1497,484,1536,701,1600],
  ],
  world: [
    [9, 694,211,752,243,730,273,757,302,844,345,792,391,864,421],
    [11, 885,621,855,647,777,678,717,731,663,757,578,803,482,826],
    [15, 1263,344,1368,361,1425,373,1483,411,1463,439,1558,474,1617,507],
    [19, 1617,507,1561,544,1518,559,1620,605,1576,656,1500,681],
    [34, 1500,681,1497,728,1533,759,1483,796,1413,813,1320,839,1147,871,1015,897,1101,941],
  ],
}

// Lip location, horizontal throw, drop and width for each painted cascade.
type Ledge = [number, number, number, number, number]
const falls: Record<WaterMap, Ledge[]> = {
  west: [[851,132,-5,40,8],[871,133,-3.5,39,6],[859,151,0,21,3],
    [549,366,-2,11,11],[538,382,-3,9,7]],
  east: [[560,320,6,15,2],[566,335,6,13,3],[572,348,9,11,4],
    [581,359,8,8,4],[591,367,5,12,10]],
  portrait: [[663,723,-9,37,7],[701,726,-6,46,7],[730,727,-6,52,9],
    [787,731,-10,52,8],[455,953,-3,23,6],[446,978,-6,9,6],
    [725,1461,-6,18,21],[611,1566,-6,16,20]],
  world: [[1252,284,-12,44,10],[1273,283,-11,56,12],[1318,286,-6,51,13],
    [1330,290,-4,55,6],[1352,290,-7,58,10],[1363,286,-8,61,7],[1426,300,-12,47,11],
    [870,577,-5,24,7],[881,594,-3,28,11],[897,594,-4,23,7]],
}

// A coastline envelope excludes cool mountain shadows from the sea mask.
const coastline: Record<WaterMap, number[][]> = {
  west: [[0,360],[100,254],[160,278],[180,364],[270,390],[320,368],[425,278]],
  east: [],
  portrait: [[632,89],[697,113],[775,79],[825,242],[862,313],[910,126],[985,151],[1075,98],[1181,141]],
  world: [[167,88],[187,220],[232,190],[263,227],[309,147],[350,155],[405,323],
    [425,546],[462,528],[499,186],[553,316],[597,278],[665,231],[747,320],[803,313],[865,193]],
}

// Close paintings share the road coordinates, but their cascades have
// individually resolved lips and plunge pools. Never animate the bridge itself.
const nearFalls: Ledge[] = [
  [1262,280,-13,37,7], [1259,291,-6,25,5], [1319,289,-8,55,10],
  [1324,289,-7,52,5], [1353,297,-5,54,8], [1358,297,-5,52,5],
  [1430,296,-12,54,7], [1424,298,-12,50,5], [1421,310,-6,37,5],
  [858,597,-2,19,4], [871,598,-2,19,5], [888,603,-7,13,5], [899,606,-6,10,5],
]
const nearRivers: Reach[] = [
  [12, 702,214,747,238,718,273,754,296,857,347,815,383,785,392,803,415,749,435,715,451],
  [13, 885,617,850,640,800,666,758,680,720,726,669,757,581,801,482,826],
  [16, 1222,345,1311,354,1420,357,1390,383,1334,391,1375,409,1453,431,1539,463,1617,507],
  [21, 1617,507,1563,538,1520,565,1505,595,1454,615,1410,633,1434,651,1503,684],
  [34, 1503,684,1520,712,1515,751,1487,787,1414,814,1324,837,1152,870,1015,897,1101,941],
]
const cache = new Map<FlowLayer, Uint8Array>()
const clamp = (v: number) => Math.max(0, Math.min(1, v))

export function waterField(layer: FlowLayer) {
  const kind = layer === "detail" ? "world" : layer
  const cached = cache.get(layer)
  if (cached) return cached
  const [width, height] = kind === "portrait" ? portraitSize : terrainSizes[kind]
  const data = new Uint8Array(width * height * 4)
  const shore = coastline[kind]
  for (let i = 1; i < shore.length; i++) {
    const [y0,x0] = shore[i-1], [y1,x1] = shore[i]
    for (let y = y0; y < y1; y++) {
      const limit = x0 + (x1-x0)*(y-y0)/(y1-y0)
      for (let x = 0; x < limit; x++) {
        const k = (y*width+x)*4
        data[k] = 176
        data[k+1] = 146
        data[k+2] = 245*clamp((limit-x)/8)
      }
    }
  }
  for (const [r, ...line] of (layer === "detail" ? nearRivers : rivers[kind])) {
    for (let i = 2; i < line.length; i += 2) {
      const x = line[i-2], y = line[i-1], dx = line[i]-x, dy = line[i+1]-y
      const length = Math.hypot(dx, dy)
      for (let v = Math.max(0, Math.min(y,y+dy)-r); v <= Math.min(height-1,Math.max(y,y+dy)+r); v++) {
        for (let u = Math.max(0, Math.min(x,x+dx)-r); u <= Math.min(width-1,Math.max(x,x+dx)+r); u++) {
          const t = clamp(((u-x)*dx + (v-y)*dy)/(length*length))
          const d = Math.hypot(u-x-t*dx, v-y-t*dy)
          const k = (v*width+u)*4
          const weight = 255*clamp(1.8*(1-d/r))
          if (weight <= data[k+2]) continue
          data[k] = 128+127*dx/length
          data[k+1] = 128+127*dy/length
          data[k+2] = weight
        }
      }
    }
  }
  // Falling water uses RG for distance across the curtain and vertical
  // travel, with A marking its separate, accelerating flow and foamy base.
  for (const [x,y,dx,h,w] of (layer === "detail" ? nearFalls : falls[kind])) {
    for (let j = 0; j <= h+3; j++) {
      const t = j/h
      const center = x + dx*(1-Math.pow(1-clamp(t),layer === "detail" ? 2.4 : 5))
      for (let u = Math.floor(center-w); u <= center+w; u++) {
        const offset = u+.5-center
        const edge = clamp(2.3-Math.abs(offset)*3.4/w)
        const weight = edge*clamp((j+.5)/2)*clamp((h+3-j)/3)
        if (!weight) continue
        const k = ((y+j)*width+u)*4
        data[k] = 128+offset*9
        data[k+1] = j*4
        data[k+2] = 255*weight
        data[k+3] = 64+191*clamp(t)
      }
    }
  }
  cache.set(layer, data)
  return data
}
