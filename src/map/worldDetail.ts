import { terrainGrid, terrainSizes } from "./terrainGeometry"
import { loadPainting } from "./loadPainting"
import { waterField } from "./waterField"
import type { ChapterId } from "./chapters"

// Registration rectangles in world coordinates, shared by portrait and landscape.
// Overlap boundaries run through foliage or rock, away from recognizable silhouettes.
export const tiles: { id: ChapterId; x: number; y: number; top: number; bottom: number }[] = [
  { id: "contact", x: 100, y: 222, top: 0, bottom: 360 },
  { id: "education", x: 470, y: 178, top: 0, bottom: 360 },
  { id: "skills", x: 914, y: 280, top: 0, bottom: 360 },
  { id: "research", x: 1104, y: 126, top: 0, bottom: 360 },
  { id: "projects", x: 540, y: 380, top: 30, bottom: 360 },
  { id: "experience", x: 700, y: 562, top: 58, bottom: 360 },
  { id: "certifications", x: 1152, y: 564, top: 0, bottom: 360 },
]
export function detailLevel(zoom: number) {
  const t = Math.min(1, Math.max(0, (zoom - 1.08) / .93))
  return t * t * (3 - 2 * t)
}

export const tileUrl = (id: ChapterId) => import.meta.env.BASE_URL + "map/detail/" + id + ".webp"


// Draw each close painting on the original triangles, in the same order
// as the feathered overlaps. One shader handles every location.
export const detailShader = `
uniform vec4 uTile; // origin, top inset, opacity
uniform bool uResearch;
float tileOpacity(vec2 local) {
  float bottom = uResearch ? mix(300.,360.,smoothstep(115.,225.,local.x)) : 360.;
  vec2 edge = min(local - vec2(0.,uTile.z), vec2(480.,bottom) - local);
  return smoothstep(0.,49.,edge.x) * smoothstep(0.,34.,edge.y) * uTile.w;
}
`

// Restrict each draw to the grid cells touched by this painting.
function tileIndices() {
  const { columns, rows } = terrainGrid
  const [w,h] = terrainSizes.world
  const indices: number[] = []
  const ranges = tiles.map(({x,y,top,bottom}) => {
    const first = indices.length
    for (let row = Math.floor((y+top)*rows/h); row < (y+bottom)*rows/h; row++) {
      for (let col = Math.floor(x*columns/w); col < (x+480)*columns/w; col++) {
        const i = row*(columns+1)+col, j = i+columns+1
        indices.push(i,j,i+1,i+1,j,j+1)
      }
    }
    return { offset: first * Uint16Array.BYTES_PER_ELEMENT, count: indices.length-first }
  })
  return { indices: new Uint16Array(indices), ranges }
}

export function createDetail(gl: WebGLRenderingContext, program: WebGLProgram, invalidate: () => void) {
  const tile = gl.getUniformLocation(program, "uTile")
  const research = gl.getUniformLocation(program, "uResearch")
  const map = gl.getUniformLocation(program, "uMap")
  const flow = gl.getUniformLocation(program, "uFlow")
  const { indices, ranges } = tileIndices()
  const buffer = gl.createBuffer()
  const currents = gl.createTexture()
  const textures = new Map<number, { texture: WebGLTexture; start: number }>()
  const loading = new AbortController()
  function dispose() {
    loading.abort()
    textures.forEach(({texture}) => gl.deleteTexture(texture))
    gl.deleteTexture(currents)
    gl.deleteBuffer(buffer)
  }
  if (!buffer || !currents || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 1672) {
    dispose()
    return
  }
  function bind(unit: number, texture: WebGLTexture) {
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  bind(3, currents)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1672, 941, 0, gl.RGBA, gl.UNSIGNED_BYTE, waterField("detail"))

  const width = (gl.canvas as HTMLCanvasElement).clientWidth <= 600 ? 1024 : 1448
  tiles.forEach(({id}, i) => {
    loadPainting(tileUrl(id), loading.signal, source => {
      const texture = gl.createTexture()
      if (!texture) return
      bind(2,texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      textures.set(i,{ texture, start: performance.now() })
      invalidate()
    }, width, location.hash.startsWith("#" + id))
  })

  return {
    draw(viewWidth: number) {
      const level = detailLevel(1620 / viewWidth)
      if (!level || !textures.size) return
      const now = performance.now()
      const instant = document.documentElement.dataset.atlasMotion !== "on"
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
      gl.depthFunc(gl.EQUAL)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE)
      gl.uniform1i(map,2)
      gl.uniform1i(flow,3)
      gl.activeTexture(gl.TEXTURE2)
      tiles.forEach(({id,x,y,top},i) => {
        const entry = textures.get(i)
        if (!entry) return
        const t = instant ? 1 : Math.min(1,(now-entry.start)/380)
        const alpha = level*t*t*(3-2*t)
        if (alpha <= 0) return
        gl.bindTexture(gl.TEXTURE_2D,entry.texture)
        gl.uniform1i(research,id === "research" ? 1 : 0)
        gl.uniform4f(tile,x,y,top,alpha)
        gl.drawElements(gl.TRIANGLES,ranges[i].count,gl.UNSIGNED_SHORT,ranges[i].offset)
      })
      gl.uniform4f(tile,0,0,0,0)
      gl.uniform1i(map,0)
      gl.uniform1i(flow,1)
      gl.disable(gl.BLEND)
      gl.depthFunc(gl.LESS)
    },
    dispose,
  }
}
