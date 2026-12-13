import { noiseShader } from "./windNoise"

// All sampling is in map coordinates, before the orbit camera projects the terrain.
export const terrainWater = `
uniform sampler2D uFlow;
${noiseShader}
float eddy(vec2 p) { return noise2(p); }

vec2 ripples(vec2 q, float t) {
  return vec2(eddy(q*vec2(.46,1.1)),eddy(q*vec2(1.1,2.4)+vec2(t*.7,-t)));
}

// Long swells roll towards the headlands. The short, cross-wind ripples
// break up their crests, including in the gold reflection at sunset.
vec3 tide(vec3 paint, sampler2D art, vec2 uv, vec2 unit) {
  vec2 p = vMap;
  float t = uTime;
  float chop = eddy(p * vec2(.056,.21) - t * vec2(.51,.8));
  float foam = eddy(p * vec2(.19,.87) - t * vec2(1.1,1.8));
  float front = sin(dot(p,vec2(.077,.37)) + 3.5*chop - 1.9*t);
  float swell = .62*front + .38*sin(p.y*.76 - p.x*.055 - 2.4*t + 2.*foam);
  vec2 offset = vec2(1.9*(chop-.5), 1.45*swell + foam-.5);
  vec3 water = texture2D(art,uv + unit*offset).rgb;
  float lit = smoothstep(.48,1.04,foam + swell*.38);
  float crest = smoothstep(.66,.94,.66*chop+.34*foam+.19*swell);
  float sunset = (1.-smoothstep(15.,83.,abs(p.x-101.+chop*19.))) *
    (1.-smoothstep(272.,480.,p.y));
  water = mix(paint,water,.86) * (.92 + .13*swell);
  water = mix(water,vec3(.86,.97,.96),.39*crest+.14*lit);
  return water + vec3(1.,.78,.4)*sunset*lit*.57;
}

vec3 waterfall(vec3 paint, float t, float across, float drop, float curtain, sampler2D art, vec2 uv, vec2 unit) {
  if (curtain > .001) {
    float travel = sqrt(drop+1.)*3.6;
    float lane = across + .26*sin(travel*1.4-t*8.+across);
    float sheet = eddy(vec2(lane*.94, travel*.62-t*8.));
    float spray = eddy(vec2(lane*2.1,travel*1.3-t*19.));
    vec2 offset = vec2((sheet-.5)*1.1,(spray-.5)*2.4);
    vec3 water = texture2D(art,uv + offset * unit).rgb;
    water = mix(water,vec3(.37,.57,.61),.31);
    water = mix(water,vec3(1.,.99,.91),smoothstep(.25,.89,sheet*.65+spray*.35)*.88);
    paint = mix(paint,water,curtain);
  }

  return paint;
}

vec3 flowingWater(vec2 p, vec3 paint, float t, vec4 flow, sampler2D art, vec2 uv, vec2 unit) {
  if (flow.a > .04) {
    float mask = flow.b*smoothstep(.04,.24,flow.a);
    float drop = flow.g*63.75;
    float across = (flow.r-.5)*28.3;
    paint = waterfall(paint,t,across,drop,mask,art,uv,unit);
    float mist = eddy(p*vec2(.48,.64)+vec2(0.,t*3.4));
    float foam = smoothstep(.82,1.,flow.a+.09*(mist-.5));
    return mix(paint,vec3(1.,.99,.92),mask*foam*(.26+.54*mist));
  }

  // Use the pigment to keep each current inside the painted banks.
  bool world = uSize.x > 1200. || uSize.y > 1200.;
  if (flow.b < .001) return paint;
  float blue = min(paint.b,paint.g)-paint.r;
  vec2 current = flow.rg*2.-1.;
  bool coast = length(current) < .6;
  float channel = smoothstep(.003,.072,blue)*flow.b;
  if (world && coast) {
    // The sunlit strip of open water extends up to the offshore rocks.
    float gold = (1.-smoothstep(92.,149.,vMap.x)) * (1.-smoothstep(310.,380.,vMap.y));
    channel = max(channel, gold*flow.b);
    if (channel > .001) return mix(paint,tide(paint,art,uv,unit),channel);
    return paint;
  }
  if (channel < .001) return paint;
  // Crossfade two short advection cycles to avoid stretching around bends.
  float phase = fract(t*.48);
  vec2 q = p*(world ? .42 : .85);
  vec2 a = ripples(q-current*phase*10.,t);
  vec2 b = ripples(q-current*fract(phase+.5)*10.+13.,t);
  vec2 waves = mix(a,b,abs(phase*2.-1.));
  vec2 offset = (waves-.5)*vec2(1.35,1.);
  vec3 water = texture2D(art,uv + offset * unit).rgb;
  float glint = smoothstep(.47,.79,.63*waves.x+.37*waves.y);
  water *= .89+.16*waves.y;
  water = mix(water,vec3(.98,1.,.91),glint*(coast ? .26 : .62));
  return mix(paint,water,channel);
}
`
