// All layers share one world-space wind direction, even during an orbit.
export const worldWind = `
vec3 woodland(vec3 paint, sampler2D art, vec2 uv, vec2 unit) {
  vec2 p = vMap;
  if (p.y < 130.) return paint;
  float green = paint.g - paint.b;
  float leaf = smoothstep(.023,.106,green) *
    smoothstep(-.031,.018,paint.g - paint.r + .36*green);
  // Include the amber larches that line the eastern hills.
  if (p.x > 1110. && p.y < 430.) {
    float grove = smoothstep(1110.,1180.,p.x) * (1.-smoothstep(372.,430.,p.y));
    leaf = max(leaf,grove*smoothstep(.14,.30,green));
  }
  if (leaf < .01) return paint;
  float t = uTime;
  float gust = eddy(p*vec2(.018,.034) - vec2(.79,.16)*t);
  float flutter = sin(p.x*.47+p.y*.18-5.3*t);
  float sway = sin(p.x*.067-p.y*.033-2.5*t+.82*flutter);
  float bend = (.42+gust)*(.79*sway+.21*flutter);
  float nearTrees = smoothstep(660.,965.,p.y);
  vec2 shift = vec2(bend,.22*flutter) * (.88+nearTrees*1.13);
  vec3 canopy = texture2D(art,uv+shift*unit).rgb;
  canopy *= .86 + .26*gust + .052*flutter;
  canopy += vec3(.13,.098,.033)*smoothstep(.56,.98,gust+.23*flutter);
  return mix(paint,canopy,leaf*.86);
}

// Two overlapping passes advect only the sky above the painted skyline.
// Attenuate near the sun so its disk stays fixed behind passing clouds.
vec3 skyWind(vec3 paint, vec2 p) {
  bool portrait = uSize.y > 1200.;
  float ridge = portrait
    ? mix(584.,554.,smoothstep(265.,507.,p.x))
    : 110. - 17.*smoothstep(290.,525.,p.x) - 41.*smoothstep(710.,1010.,p.x)
      + 14.*smoothstep(1110.,1250.,p.x);
  if (p.y >= ridge) return paint;
  vec2 sun = portrait ? vec2(57.,565.) : vec2(109.,98.);
  float sky = smoothstep(0.,35.,ridge-p.y)*smoothstep(10.,88.,distance(p,sun));
  float height = smoothstep(0.,portrait ? 400. : 82.,ridge-p.y);
  float cycle = fract(uTime*.126 + .27*height);
  vec2 wind = vec2(44.+42.*height,-4.-3.*height) * sky;
  vec2 a = p - (cycle-.5)*wind;
  vec2 b = p - (fract(cycle+.5)-.5)*wind;
  vec3 cloud = mix(texture2D(uMap,abs(a)/uSize).rgb,
                   texture2D(uMap,abs(b)/uSize).rgb,smoothstep(.12,.88,abs(cycle*2.-1.)));
  return mix(paint,cloud,sky);
}
`
