import type { Passage, PassageReady } from "./passageTracks"
import { createDetail, detailShader } from "./worldDetail"
import { terrainWater } from "./terrainWater"
import { worldWind } from "./worldWind"
import { bindNoise } from "./windNoise"
import { compilePassages, createPassage } from "./passageRenderer"
import { landscapeRings, landscapeShader } from "./explorerLandscape"
import { portraitSize, waterField } from "./waterField"
import { terrainField, terrainGrid, terrainHeight, terrainSizes, type TerrainKind, type TerrainView } from "./terrainGeometry"

const vertexSource = `
attribute vec4 aVertex;
uniform vec4 uView;
uniform vec4 uAngles;
uniform float uDistance;
varying highp vec2 vMap;
varying mediump float vLight;
varying highp float vElevation;
void main() {
  vec3 terrain = aVertex.xyz;
  vec2 p = terrain.xy - uView.xy;
  vec2 rotated = vec2(p.x*uAngles.z-p.y*uAngles.w, p.x*uAngles.w+p.y*uAngles.z);
  float y = rotated.y*uAngles.x-terrain.z*uAngles.y;
  float depth = rotated.y*uAngles.y+terrain.z*uAngles.x;
  float w = 1.0-depth/uDistance;
  gl_Position = vec4(rotated.x*2.0/uView.z, -y*2.0/uView.w, w-.32, w);
  vMap = terrain.xy;
  vElevation = terrain.z;
  vLight = aVertex.w;
}`

const fragmentSource = `
precision highp float;
uniform sampler2D uMap;
uniform vec2 uSize;
uniform float uTime;
varying vec2 vMap;
varying mediump float vLight;
varying highp float vElevation;
${terrainWater}
${worldWind}
${detailShader}
${landscapeShader}
void main() {
  bool closeUp = uTile.w > 0.;
  float alpha = closeUp ? tileOpacity(vMap-uTile.xy) : 1.;
  if (alpha <= 0.) discard;
  bool portrait = !closeUp && uSize.y > 1200.;
  vec2 p = portrait ? vec2(vMap.x * uSize.x / 1672., vMap.y * .8 + 492.) : vMap;
  bool outside = any(lessThan(p,vec2(0.))) || any(greaterThan(p,uSize));
  vec2 unit = closeUp ? 1./vec2(480.,360.) : 1./uSize;
  vec2 uv = closeUp ? (p-uTile.xy)*unit : p*unit;
  vec3 color;
  if (!closeUp && outside) {
    color = outskirts(p);
  } else {
    color = texture2D(uMap,uv).rgb;
    if (uSize.x > 1200. || uSize.y > 1200.) {
      if (!closeUp) color = skyWind(color,p);
      color = woodland(color,uMap,uv,unit);
    }
    color = flowingWater(p,color,uTime*.60,texture2D(uFlow,closeUp ? p/vec2(1672.,941.) : uv),uMap,uv,unit);
  }
  color *= vLight;
  if (uSize.x > 1200. || uSize.y > 1200.) color = atmosphere(color);
  gl_FragColor = vec4(color, alpha);
}`

function mesh(kind: TerrainKind) {
  const { border, heights, stepX, stepY } = terrainField(kind)
  const { columns, rows } = terrainGrid
  const vertices = new Float32Array((columns + 1) * (rows + 1) * 4)
  const indices = new Uint16Array(columns * rows * 6)
  let vi = 0
  let ii = 0
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const x = col * stepX - border
      const y = row * stepY - border
      const z = heights[row * (columns + 1) + col]
      const dx = (terrainHeight(kind, x + stepX, y) - terrainHeight(kind, x - stepX, y)) / (2 * stepX)
      const dy = (terrainHeight(kind, x, y + stepY) - terrainHeight(kind, x, y - stepY)) / (2 * stepY)
      const facing = (.41 * dx + .45 * dy + .77) / Math.hypot(dx, dy, 1)
      vertices.set([x, y, z, Math.max(.67, Math.min(1.14, .78 + facing * .27))], vi)
      vi += 4
      if (col < columns && row < rows) {
        const i = row * (columns + 1) + col
        const j = i + columns + 1
        indices.set([i, j, i + 1, i + 1, j, j + 1], ii)
        ii += 6
      }
    }
  }
  return { vertices, indices }
}

const meshes = new Map<TerrainKind, ReturnType<typeof mesh>>()

function beginTerrain(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" })
  if (!gl) return
  const program = gl.createProgram()
  const vertex = gl.createShader(gl.VERTEX_SHADER)
  const fragment = gl.createShader(gl.FRAGMENT_SHADER)
  if (!program || !vertex || !fragment) {
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    gl.deleteProgram(program)
    return
  }
  const parallel = gl.getExtension("KHR_parallel_shader_compile")
  gl.shaderSource(vertex, vertexSource)
  gl.shaderSource(fragment, fragmentSource)
  gl.compileShader(vertex)
  gl.compileShader(fragment)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  gl.flush()
  return { gl, program, parallel }
}

// Start the actual world canvas alongside the app bundle. React adopts it
// once visible, so there is no second GPU context or throwaway shader.
let opening: HTMLCanvasElement | undefined
const prepared = new WeakMap<HTMLCanvasElement, ReturnType<typeof beginTerrain>>()

export function prepareWorld() {
  if (document.hidden || opening) return
  opening = document.createElement("canvas")
  prepared.set(opening, beginTerrain(opening))
}

export function terrainSurface(kind: TerrainKind) {
  if (kind !== "world" || !opening) return document.createElement("canvas")
  const canvas = opening
  opening = undefined
  return canvas
}

export async function createTerrainRenderer(canvas: HTMLCanvasElement, kind: TerrainKind, image: HTMLImageElement,
  signal: AbortSignal, invalidate: () => void, onPassage?: PassageReady) {
  const initial = prepared.has(canvas) ? prepared.get(canvas) : beginTerrain(canvas)
  prepared.delete(canvas)
  if (!initial) return
  const { gl, program, parallel } = initial
  const vertices = gl.createBuffer()
  const elements = gl.createBuffer()
  const borderBuffer = gl.createBuffer()
  const texture = gl.createTexture()
  const flow = gl.createTexture()
  const noise = gl.createTexture()
  const dispose = () => {
    gl.deleteProgram(program)
    gl.deleteBuffer(vertices)
    gl.deleteBuffer(elements)
    gl.deleteBuffer(borderBuffer)
    gl.deleteTexture(texture)
    gl.deleteTexture(flow)
    gl.deleteTexture(noise)
  }
  if (!vertices || !elements || !borderBuffer || !texture || !flow || !noise) {
    dispose()
    return
  }
  const painting = typeof createImageBitmap === "function"
    ? createImageBitmap(image).catch(() => image)
    : Promise.resolve(image)
  // Prepare the mesh while the driver links the terrain program.
  const data = meshes.get(kind) ?? mesh(kind)
  meshes.set(kind, data)
  const landscape = kind === "world" ? landscapeRings() : undefined
  const portrait = kind === "world" && image.naturalHeight > image.naturalWidth
  const [mapWidth, mapHeight] = portrait ? portraitSize : terrainSizes[kind]
  const field = waterField(portrait ? "portrait" : kind)
  while (parallel && !signal.aborted && !gl.isContextLost() &&
    !gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)) {
    await new Promise(requestAnimationFrame)
  }
  const source = await painting
  const release = () => { if ("close" in source) source.close() }
  if (signal.aborted || gl.isContextLost()) {
    release()
    dispose()
    return
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    release()
    console.warn("Atlas terrain shader could not link.", gl.getProgramInfoLog(program))
    dispose()
    return
  }
  gl.useProgram(program)
  const coord = gl.getAttribLocation(program, "aVertex")
  const view = gl.getUniformLocation(program, "uView")
  const angles = gl.getUniformLocation(program, "uAngles")
  const distance = gl.getUniformLocation(program, "uDistance")
  const size = gl.getUniformLocation(program, "uSize")
  const time = gl.getUniformLocation(program, "uTime")
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
  gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW)
  if (landscape) {
    gl.bindBuffer(gl.ARRAY_BUFFER, borderBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, landscape, gl.STATIC_DRAW)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  } catch {
    dispose()
    return
  } finally {
    release()
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, "uMap"), 0)
  gl.uniform2f(size, mapWidth, mapHeight)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, flow)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mapWidth, mapHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, field)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, "uFlow"), 1)
  bindNoise(gl, noise)
  gl.uniform1i(gl.getUniformLocation(program, "uNoise"), 6)
  const detail = kind === "world" ? createDetail(gl, program, invalidate) : undefined
  // Flights are independent of the live map. Submit their shader only
  // after the terrain has had a frame to reach the screen.
  let passages: ReturnType<typeof createPassage>
  let flightFrame = 0
  let pending: WebGLProgram | undefined
  function prepareFlights() {
    if (!onPassage || !gl || signal.aborted || gl.isContextLost()) return
    pending ??= compilePassages(gl)
    if (!pending) return
    if (parallel && !gl.getProgramParameter(pending,parallel.COMPLETION_STATUS_KHR)) {
      flightFrame = requestAnimationFrame(prepareFlights)
      return
    }
    passages = createPassage(gl, pending, onPassage)
    pending = undefined
  }
  gl.enable(gl.DEPTH_TEST)
  gl.enableVertexAttribArray(coord)
  gl.clearColor(0, 0, 0, 0)

  return {
    draw(camera: TerrainView, clock: number, passage?: Passage) {
      gl.useProgram(program)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform4f(view, camera.x, camera.y, camera.width, camera.height)
      gl.uniform4f(angles, Math.cos(camera.pitch), Math.sin(camera.pitch), Math.cos(camera.yaw), Math.sin(camera.yaw))
      gl.uniform1f(distance, Math.max(camera.width, camera.height) * 1.7)
      gl.uniform1f(time, clock)
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
      gl.vertexAttribPointer(coord, 4, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
      gl.drawElements(gl.TRIANGLES, data.indices.length, gl.UNSIGNED_SHORT, 0)
      if (!flightFrame && onPassage) flightFrame = requestAnimationFrame(prepareFlights)
      detail?.draw(camera.width)
      if (landscape) {
        gl.bindBuffer(gl.ARRAY_BUFFER, borderBuffer)
        gl.vertexAttribPointer(coord, 4, gl.FLOAT, false, 0, 0)
        gl.drawArrays(gl.TRIANGLES, 0, landscape.length / 4)
      }
      if (passage) passages?.draw(passage,clock)
    },
    dispose(loseContext = true) {
      cancelAnimationFrame(flightFrame)
      if (pending) gl.deleteProgram(pending)
      passages?.dispose()
      detail?.dispose()
      dispose()
      if (loseContext) gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}
