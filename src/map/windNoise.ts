// Store the lattice once instead of making the driver inline four hashes
// for every octave of every cloud, gust, ripple and waterfall.
const side = 512
let lattice: Uint8Array | undefined

function makeLattice() {
  const values = new Uint8Array(side * side)
  const fract = (v: number) => v - Math.floor(v)
  const f = Math.fround
  for (let y = 0; y < side; y++) {
    const b = fract(f(y * f(.1030)))
    for (let x = 0; x < side; x++) {
      const a = fract(f(x * f(.1031)))
      const c = fract(f(x * f(.0973)))
      const k = f(a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33))
      values[y * side + x] = Math.round(255 * fract(f(f(f(a+k) + f(b+k)) * f(c+k))))
    }
  }
  return values
}

export const noiseShader = `
uniform highp sampler2D uNoise;
float noise2(vec2 p) {
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  return texture2D(uNoise,(floor(p)+f+.5)/${side}.).r;
}
`

export function bindNoise(gl: WebGLRenderingContext, texture: WebGLTexture) {
  gl.activeTexture(gl.TEXTURE6)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, side, side, 0, gl.LUMINANCE,
    gl.UNSIGNED_BYTE, lattice ??= makeLattice())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
}
