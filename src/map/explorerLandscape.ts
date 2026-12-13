import { terrainField, terrainGrid, terrainHeight, terrainSizes } from "./terrainGeometry"

// Each ring shares the painting's perimeter samples. Farther rings spread out
// into the haze, so the mesh stays continuous even at a low orbit angle.
export function landscapeRings() {
  const [width, height] = terrainSizes.world
  const { columns, rows } = terrainGrid
  const { stepX, stepY } = terrainField("world")
  const vertices: number[] = []
  function edge(x: number, y: number, dx: number, dy: number, count: number) {
    function point(i: number, distance: number) {
      const u = (x + i * dx) * stepX
      const v = (y + i * dy) * stepY
      const px = u + distance * (2 * u / width - 1)
      const py = v + distance * (2 * v / height - 1)
      const ridge = terrainHeight("world", u, v)
      const hills = px < 0 ? 0 : 12 + 9 * Math.sin(px * .03) * Math.cos(py * .04)
      const z = hills + (ridge - hills) * Math.exp(-distance / 95)
      return [px, py, z, 1]
    }
    let inner = 0
    for (const outer of [16, 36, 65, 100, 150, 220, 320, 480, 720, 1100, 1800, 3200, 6400]) {
      for (let i = 0; i < count; i++) {
        const a = point(i, inner), b = point(i + 1, inner)
        const c = point(i, outer), d = point(i + 1, outer)
        vertices.push(...a, ...b, ...c, ...c, ...b, ...d)
      }
      inner = outer
    }
  }
  edge(0, 0, 1, 0, columns)
  edge(columns, 0, 0, 1, rows)
  edge(columns, rows, -1, 0, columns)
  edge(0, rows, 0, -1, rows)
  return new Float32Array(vertices)
}

export const landscapeShader = `
// Sample grassland from the original painting, stopping short of the towns.
vec2 foldMap(vec2 p, vec2 span) {
  return span - abs(mod(p, 2. * span) - span);
}

vec3 outskirts(vec2 p) {
  float outside = length(p - clamp(p, vec2(0.), uSize));
  float skyLine = uSize.y > 1200. ? 600. : 135.;
  if (p.y < skyLine) {
    vec2 sampleAt = foldMap(p, uSize);
    vec2 wind = p * vec2(.007,.019) - vec2(uTime*.025,0.);
    float clouds = .52 * eddy(wind) + .31 * eddy(wind*2.4) + .17 * eddy(wind*6.);
    sampleAt += (clouds - .5) * min(outside, 40.);
    vec3 horizon = texture2D(uMap, sampleAt/uSize).rgb;
    vec3 sky = mix(vec3(.28,.47,.67),vec3(.95,.76,.58),smoothstep(.34,.8,clouds));
    return mix(horizon,sky,smoothstep(0.,55.,outside));
  }
  float rough = eddy(p * .024);
  vec2 offset = vec2(rough - .5, eddy(p * .037) - .5) * smoothstep(0., 75., outside);
  vec2 sampleAt = uSize - foldMap(uSize - p + 9. * offset, uSize);
  if (p.x > uSize.x) sampleAt.x = uSize.x - foldMap(p - uSize, vec2(85.)).x;
  if (p.y > uSize.y) sampleAt.y = uSize.y - foldMap(p - uSize, vec2(102.)).y;
  vec3 paint = texture2D(uMap, sampleAt / uSize).rgb;
  // A canopy below the near edge obscures reflected treetops when banking.
  float canopy = smoothstep(0., 56., outside * (.7 + rough));
  vec2 patch = foldMap(p * 1.35 + 6. * offset, vec2(110., 78.));
  vec2 forest = uSize.y > 1200. ? vec2(93.,1210.) : vec2(477.,525.);
  vec3 leaves = texture2D(uMap,(forest+patch)/uSize).rgb;
  leaves *= .4 + .37 * eddy(p*.009) + .18 * rough;
  float fog = smoothstep(35., 320., outside);
  return mix(mix(paint,leaves,canopy), vec3(.24,.32,.29), fog * .75);
}

vec3 openSea(vec2 p) {
  vec2 swell = p * vec2(.14,.43) + vec2(.15,-.26) * uTime;
  float waves = eddy(swell) * .58 + eddy(swell * 2.5 + uTime * .58) * .42;
  float wind = eddy(p * .019 + uTime * .027);
  vec3 sea = mix(vec3(.13,.21,.26), vec3(.39,.50,.54), .13 + .75*waves + .21*wind);
  sea += .28 * smoothstep(.62, .94, waves);
  return mix(sea, vec3(.59,.68,.71), .48 * smoothstep(0.,600.,-p.x));
}

vec3 atmosphere(vec3 paint) {
  vec2 p = vMap;
  // Rays fan out from the fixed sun, waxing and waning as cloud banks pass.
  vec2 sun = uSize.y > 1200. ? vec2(104.,91.) : vec2(109.,98.);
  vec2 ray = p - sun;
  if (ray.y > 0. && p.x < 650. && p.y < 490.) {
    float slope = ray.x / (ray.y+16.);
    float shafts = eddy(vec2(slope*4.6-uTime*.25,uTime*.33));
    float dust = eddy(vec2(slope*18.+uTime*.17,uTime*.43));
    float fade = smoothstep(0.,62.,ray.y)*(1.-smoothstep(110.,390.,length(ray)));
    paint += vec3(1.,.69,.30)*fade*(.14*shafts+.081*dust);
  }
  if (p.y > 135. && p.x < 300.) {
    float sea = smoothstep(135.,195.,p.y) * (1. - smoothstep(0.,28.,p.x));
    if (sea > 0.) paint = mix(paint, openSea(p), sea);
  }
  // Cloud shadows cross the ridge first and spill into the lower fields.
  if (p.y > 74.) {
    vec2 shade = (p + vElevation*vec2(.78,.33))*vec2(.005,.009) - vec2(.21,.062)*uTime;
    float light = smoothstep(.23,.78,.71*eddy(shade)+.29*eddy(shade*2.6));
    float land = smoothstep(74.,155.,p.y) * smoothstep(92.,270.,p.x);
    paint *= 1. + land*(light-.5)*vec3(.308,.255,.177);
    // Low cloud streams curl around peaks. The exposed summits stay crisp.
    float mountain = smoothstep(12.,52.,vElevation);
    float valley = land * (1.-smoothstep(72.,109.,vElevation))*(1.-smoothstep(655.,935.,p.y));
    if (valley > .001) {
      vec2 air = vec2(p.x, p.y + .31*vElevation) * vec2(.011,.046);
      vec2 wind = uTime*vec2(.25,.063);
      float vapor = .54*eddy(air-wind) + .31*eddy(air*2.3-wind*3.) + .15*eddy(air*5.-wind*4.);
      float mist = smoothstep(.48,.84,vapor)*(.19+.31*mountain)*valley;
      paint = mix(paint,mix(vec3(.76,.81,.87),vec3(1.,.94,.84),light),mist);
    }
  }
  // The hearth under the hill and the light inside the mountain.
  vec2 plume = p - vec2(716.,347.);
  if (plume.y < 0. && plume.y > -75. && abs(plume.x)<98.) {
    float rise = -plume.y / 75.;
    float drift = plume.x - 78.*rise + 9.*rise*sin(uTime*1.8 - rise*6.);
    float smoke = 1. - smoothstep(0.,5.+22.*rise,abs(drift));
    paint = mix(paint,vec3(.94,.91,.82),smoke*(1.-rise)*(.38+.26*sin(uTime*3.-rise*13.)));
  }
  float fire = 1. - smoothstep(0.,25.,length(p-vec2(1174.,495.)));
  return paint + fire * vec3(.23,.11,.02) * (.62+.29*sin(uTime*4.)+.17*sin(uTime*7.4));
}
`
