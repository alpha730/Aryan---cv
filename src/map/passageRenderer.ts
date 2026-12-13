import { loadPainting } from "./loadPainting"
import { CHAPTERS, type ChapterId } from "./chapters"
import type { Passage, PassageReady } from "./passageTracks"
import { rivendellPass } from "./rivendellPass"
import { approaches } from "./approaches"
import { noiseShader } from "./windNoise"

const passageShader = `
precision highp float;
uniform sampler2D facade;
uniform vec2 size;
uniform float progress;
uniform float clock;
float hash(vec2 p) {
  vec3 q = fract(p.xyx*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
${noiseShader}
float wisps(vec2 p) {
  return .49*noise2(p)+.28*noise2(2.1*p+13.)+.15*noise2(4.8*p)+.08*noise2(10.4*p);
}
float ramp(float a,float b) {return smoothstep(a,b,progress);}
vec3 plate(vec2 p) {
  return texture2D(facade,(p+vec2(768.,0.))/vec2(1536.,1024.)).rgb;
}

uniform int destination;
${rivendellPass}
${approaches}
`

export function compilePassages(gl: WebGLRenderingContext) {
  const program = gl.createProgram()
  if (!program) return
  function compile(type: number, source: string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program!,shader)
    gl.deleteShader(shader)
  }
  compile(gl.VERTEX_SHADER, "attribute vec2 corner; void main(){gl_Position=vec4(corner,0.,1.);}")
  compile(gl.FRAGMENT_SHADER, passageShader)
  gl.linkProgram(program)
  return program
}

export function createPassage(gl: WebGLRenderingContext, program: WebGLProgram, onReady: PassageReady) {
  const quad = gl.createBuffer()
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn("Passage shader failed",gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    gl.deleteBuffer(quad)
    return
  }
  const coord = gl.getAttribLocation(program,"corner")
  const uniform = (name: string) => gl.getUniformLocation(program,name)
  const facade = uniform("facade"), destination = uniform("destination")
  const noise = uniform("uNoise")
  const clock = uniform("clock"), progress = uniform("progress"), size = uniform("size")
  gl.bindBuffer(gl.ARRAY_BUFFER,quad)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)

  // Reuse a single sampler slot, including on eight-unit WebGL 1 devices.
  const textures = new Map<ChapterId,WebGLTexture>()
  const loading = new AbortController()
  CHAPTERS.forEach(({id}) => {
    const path = id === "research" ? "rivendell-arch" : "passages/"+id
    loadPainting(import.meta.env.BASE_URL+"map/"+path+".webp", loading.signal, image => {
      const texture = gl.createTexture()
      if (!texture || gl.isContextLost()) return
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      textures.set(id,texture)
      onReady(new Set(textures.keys()))
    })
  })

  return {
    draw(pass: Passage, time: number) {
      const texture = textures.get(pass.id)
      if (!texture || pass.progress <= .03 || pass.progress >= .92) return
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.uniform1i(facade,5)
      gl.uniform1i(noise,6)
      gl.uniform1i(destination,CHAPTERS.findIndex(item => item.id === pass.id))
      gl.uniform1f(clock,time)
      gl.uniform1f(progress,pass.progress)
      gl.uniform2f(size,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.bindBuffer(gl.ARRAY_BUFFER,quad)
      gl.enableVertexAttribArray(coord)
      gl.vertexAttribPointer(coord,2,gl.FLOAT,false,0,0)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.disable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
    },
    dispose() {
      loading.abort()
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.deleteBuffer(quad)
      gl.deleteProgram(program)
    }
  }
}
