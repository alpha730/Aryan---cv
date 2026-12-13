// Screen rays in bridge coordinates, looking down +Z. The arch is an
// extruded half cylinder with vertical piers. Its opening composites over
// the live terrain, so the valley beyond never stops animating.
export const rivendellPass = `
vec3 cascade(vec3 base,vec2 p) {
  float d=abs(p.x)-524.;
  float drop=p.y-300.;
  if(abs(d)>106. || drop<0. || drop>582.) return base;
  float blend=(1.-smoothstep(32.,78.,abs(d)))*smoothstep(0.,27.,drop);
  float water=blend*smoothstep(.36,.73,base.b);
  float streak=sqrt(drop+5.)*5.3;
  vec2 stream=vec2(p.x*.125,streak*.31-clock*15.);
  float sheet=noise2(stream);
  float lace=noise2(stream*vec2(3.,1.8)-vec2(0.,clock*6.));
  vec3 fall=plate(p+vec2(4.*(sheet-.5),14.*(lace-.5)));
  fall=mix(fall,vec3(.95,.98,1.),smoothstep(.19,.92,sheet*.68+lace*.32));
  fall*=.79+.27*lace;
  vec3 spray=vec3(.94,.96,1.);
  float mist=wisps(p*.024+vec2(clock*.44,clock*.96));
  return mix(mix(base,fall,water),spray,smoothstep(395.,595.,drop)*mist*blend);
}
vec3 vault(vec3 hit) {
  // Unwrap stone courses around the arch and carry them down the piers.
  float arc=374.*atan(hit.x,max(.01,685.-hit.y))+sign(hit.x)*max(0.,hit.y-685.);
  vec2 st=vec2(arc,hit.z);
  float grain=wisps(st*.15);
  vec2 blocks=st/vec2(59.,82.);
  blocks.x+=.5*mod(floor(blocks.y),2.);
  vec2 edge=abs(fract(blocks+.009*grain)-.5);
  float joint=smoothstep(.46,.5,max(edge.x,edge.y));
  float band=abs(mod(hit.z+90.,180.)-90.);
  float rib=1.-smoothstep(11.,14.,band);
  float gold=1.-smoothstep(.5,1.8,abs(band-7.));
  float inlay=(1.-smoothstep(.6,1.7,abs(band-3.*sin(arc*.15))))*rib;
  vec3 rock=vec3(.62,.535,.395)*(.43+.28*hash(floor(blocks))+.55*grain);
  rock*=1.-.55*joint;
  rock=mix(rock,vec3(.45,.32,.17)*(.74+.4*grain),rib);
  rock+=vec3(.68,.44,.16)*(gold+inlay);
  float sun=pow(abs(hit.z-270.)/270.,3.);
  float caustic=noise2(st*.036-clock*.4)+noise2(st*.06+clock*.55);
  return rock*(vec3(.27,.31,.35)+sun*vec3(.94,.76,.52)+.22*caustic)
    +vec3(.08,.16,.18)*smoothstep(1.24,1.73,caustic);
}
vec3 river(vec3 p) {
  vec2 q=p.xz*vec2(.027,.055);
  float swell=noise2(q+vec2(.52,.94)*clock);
  float wave=noise2(q*3.5+vec2(-.42,2.1)*clock);
  float foam=noise2(q*8.+clock*2.);
  float ripple=.52*swell+.32*wave+.16*foam;
  vec3 water=mix(vec3(.05,.16,.21),vec3(.51,.72,.74),smoothstep(.12,.89,ripple));
  float shade=smoothstep(-100.,95.,p.z)*(1.-smoothstep(390.,640.,p.z));
  float reflection=smoothstep(.41,.8,ripple+.12*sin(p.x*.029));
  float reflectedSky=1.-smoothstep(.04,.46,abs(p.x*.002+ripple*.38-.11));
  water+=vec3(.68,.61,.45)*reflection*smoothstep(.25,.91,wave)*(.48+.58*reflectedSky);
  water+=vec3(.34,.41,.38)*smoothstep(.77,.95,foam+.23*swell);
  return water*(1.-.66*shade);
}
vec4 rivendell() {
  vec2 screen=gl_FragCoord.xy/size;
  vec2 xy=(screen-.5)*vec2(1.,-1.)*size/max(size.x,1.47*size.y)*1.62;
  float bank=.052*sin(15.*progress)*ramp(.19,.36)*(1.-ramp(.66,.84));
  xy=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*xy;
  // Sweep left toward the spray, bank under the keystone and climb out.
  float portrait=1.-smoothstep(.55,1.34,size.x/size.y);
  float along=clamp((progress-.263)/.61,0.,1.);
  vec3 eye=vec3(-298.*ramp(.29,.52)+322.*ramp(.52,.83),
    483.+143.*ramp(.28,.49)-94.*ramp(.54,.84),-873.+1547.*along);
  // A narrower lens looks toward the near falls before banking right.
  float look=-.13*ramp(.305,.39)+.37*ramp(.41,.56)-.24*ramp(.63,.83);
  look-=portrait*.52*ramp(.25,.36)*(1.-ramp(.42,.55));
  vec3 ray=vec3(xy+vec2(look,.045-.253*ramp(.43,.63)+.208*ramp(.65,.86)),1.);
  vec4 layer=vec4(0.);
  if(progress>.205 && progress<.92) {
    vec2 face=eye.xy-eye.z*ray.xy;
    vec3 tex=plate(face);
    bool key=tex.g-tex.r>.34 && tex.g-tex.b>.14;
    if(eye.z<0. && face.y<876. && !key) {
      // Suppress chroma spill along the carved edge.
      if(tex.g>max(tex.r,tex.b)+.04) tex.g=(tex.r+tex.b)*.5;
      layer=vec4(cascade(tex,face),1.);
    } else {
      vec2 o=eye.xy-vec2(0.,685.);
      float a=max(.000001,dot(ray.xy,ray.xy)), b=dot(o,ray.xy);
      float t=(-b+sqrt(max(0.,b*b-a*(dot(o,o)-374.*374.))))/a;
      if(o.y+ray.y*t>0.) t=(374.-sign(ray.x)*o.x)/max(.0001,abs(ray.x));
      vec3 hit=eye+t*ray;
      float floorT=(875.-eye.y)/max(.0001,ray.y);
      vec3 pool=eye+floorT*ray;
      if(t<floorT && pool.z>0. && hit.z<540.) layer=vec4(vault(vec3(hit.xy,max(0.,hit.z))),1.);
      else if(pool.z<1060.) layer=vec4(river(pool),1.-smoothstep(525.,1060.,pool.z));
    }
    float spray=wisps(xy*vec2(4.,6.)+vec2(clock*.21,.31*clock));
    float glow=smoothstep(.18,.83,spray)*(.11+.36*smoothstep(.1,.55,xy.y));
    vec3 haze=mix(vec3(.84,.91,.95),vec3(1.,.84,.58),.5-.53*xy.x);
    float shaft=noise2(vec2((xy.x-.43*xy.y)*9.,clock*.42));
    glow+=.17*shaft*(1.-smoothstep(-.78,.36,xy.x));
    glow*=1.-ramp(.74,.91);
    layer.rgb=layer.rgb*layer.a*(1.-glow)+haze*glow;
    layer.a=mix(layer.a,1.,glow);
    layer*=1.-ramp(.8,.92);
  }
  // Two moving cloud banks hide the change from aerial to river scale.
  if(progress<.38) {
    float distanceToBank=abs(progress-.212);
    vec2 uv=xy*(2.9-1.86*ramp(.07,.37))-vec2(2.3*progress+clock*.084,progress);
    // Separate layers expand at different rates as the camera descends.
    float veil=wisps(uv*vec2(2.4,3.6));
    vec2 nearCloud=xy*(6.4-5.6*ramp(.08,.29))+vec2(4.,clock*.16);
    float billow=.61*veil+.67*wisps(nearCloud+veil*.6);
    float fog=1.-smoothstep(.023,.105,distanceToBank-(billow-.63)*.16);
    fog=max(fog,1.-smoothstep(.012,.062,distanceToBank));
    float sunlit=wisps(nearCloud+veil*.6-vec2(.17,.21));
    float light=.39+.52*sunlit-.21*xy.x-.26*xy.y+.35*(veil-.5);
    vec3 cloud=mix(vec3(.40,.50,.62),vec3(1.,.953,.85),smoothstep(.16,.99,light));
    layer=mix(layer,vec4(cloud,1.),fog);
  }
  return layer;
}
`
