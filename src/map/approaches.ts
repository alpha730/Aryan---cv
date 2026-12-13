// Local coordinates in each scene are measured from the centre line of
// a 1536 × 1024 painting. Screen rays pass through to the live terrain.
// All layers use premultiplied alpha, including light scattered in the air.
export const approaches = `
vec4 over(vec4 a, vec4 b) { return a+b*(1.-a.a); }

vec4 cutout(vec2 p) {
  vec3 c=plate(p);
  float key=min(c.r,c.b)-c.g;
  float opacity=1.-smoothstep(.19,.82,key);
  // Suppress reflected key colour on antialiased foliage, rigging and stone.
  float fringe=smoothstep(.025,.20,key);
  c.b=mix(c.b,min(c.b,c.g*.82),fringe);
  c.r=mix(c.r,min(c.r,c.g*1.34+.08),fringe);
  return vec4(c*opacity,opacity);
}

float flicker(float t) {
  return .68+.15*sin(5.2*t)+.09*sin(9.8*t)+.08*sin(t*15.4);
}
float halo(vec2 p, vec2 light, float radius) {
  vec2 d=(p-light)/radius;
  return 1./(1.+dot(d,d));
}

// Advect particles in depth as well as across the frame. Each cell is
// jittered independently so the gusts have no visible leading edge.
float mote(vec2 xy,float speed,float seed,float streak) {
  vec2 cell=xy*(11.+seed*3.)/(1.+progress*seed*.8);
  cell+=vec2(-clock*.32,clock*speed)+seed*17.;
  vec2 i=floor(cell), f=fract(cell);
  float phase=hash(i)*6.283;
  vec2 d=f-vec2(.5+.31*sin(phase+clock*1.6),.2+.56*hash(i+15.));
  d.y/=streak;
  float r=length(d);
  return (1.-smoothstep(.002,.045,r))*(.5+.5*sin(phase+clock*3.))*
    smoothstep(.22,.58,hash(i-1.));
}

// The study has a round timber reveal. A ray through the opening may
// still intersect the wood behind the front wall before reaching daylight.
vec4 hillDoor(vec2 ray,float narrow) {
  float pass=ramp(.32,.81);
  float z=865.-1180.*pass;
  vec2 eye=vec2(37.-(64.+350.*narrow)*(1.-ramp(.24,.54)),483.+48.*cos(6.*progress));
  vec2 p=eye+ray*max(0.,z);
  vec4 room=z>0.?cutout(p):vec4(0.);
  if(room.a<1.) {
    vec2 origin=eye-vec2(37.,482.);
    float a=dot(ray,ray)+.00001, b=dot(origin,ray);
    float t=(-b+sqrt(max(0.,b*b+a*(331.*331.-dot(origin,origin)))))/a;
    if(t<z+175.) {
      vec2 v=origin+t*ray;
      float angle=atan(v.y,v.x);
      float along=t-z;
      float grain=noise2(vec2(angle*182.,along*.048));
      float seam=smoothstep(.95,1.,abs(sin(angle*18.)));
      float brass=1.-smoothstep(2.,5.,abs(along-143.));
      vec3 wood=mix(vec3(.24,.095,.034),vec3(.84,.43,.12),grain*.55+along*.002);
      wood+=vec3(.5,.38,.17)*brass;
      room=over(room,vec4(wood*(1.-.35*seam),1.));
    }
  }
  float flame=halo(p,vec2(-656.,516.),86.)+halo(p,vec2(739.,213.),75.);
  room.rgb+=room.a*vec3(1.,.51,.12)*flame*flicker(clock);
  float pollen=mote(ray,.38,1.,1.)+mote(ray,.24,2.,1.);
  room.rgb+=vec3(1.,.81,.39)*(.8*pollen+.16*halo(ray,vec2(-.23,-.24),.21));
  return room;
}

// Raise the lens from the hot ingot to the balcony. Sparks lift faster
// at the brazier and cool as they rise past the workbench.
vec4 forge(vec2 ray,float narrow) {
  float rise=ramp(.32,.655);
  float reach=1.-ramp(.47,.815);
  float depth=mix(538.,838.,ramp(.19,.385))*reach;
  float swing=sin(3.14159*ramp(.22,.59));
  vec2 eye=vec2(-(65.+422.*narrow)*swing,560.-309.*rise);
  vec2 p=eye+ray*depth;
  float heat=halo(p,vec2(-698.,471.),145.);
  float blaze=wisps(p*.021+vec2(0.,clock*3.4));
  p+=heat*vec2(13.*(blaze-.5),8.*sin(clock*6.+p.x*.072));
  vec4 room=cutout(p);
  float pulse=flicker(clock);
  room.rgb*=1.+(.22*pulse-.14)*room.a;
  room.rgb+=vec3(1.,.34,.024)*heat*(pulse*.61+blaze*.37);
  float steel=halo(p*vec2(.36,1.),vec2(0.,739.),68.);
  room.rgb+=vec3(.85,.26,.04)*steel*pulse;
  float spark=mote(ray,2.4,2.,3.)+mote(ray,3.6,1.,2.3);
  room.rgb+=vec3(1.,.53,.083)*spark*(1.6-rise);
  return room;
}

// The mountain gate is a deep octagonal shaft. Intersect the side,
// floor, ceiling and four bevel planes and keep the nearest exit time.
vec4 deepGate(vec2 ray,float narrow) {
  float plunge=ramp(.28,.86);
  float z=879.-1960.*plunge;
  vec2 eye=vec2(-narrow*183.*(1.-ramp(.25,.52)),542.-22.*plunge);
  vec2 p=eye+ray*max(z,0.);
  float fire=halo(vec2(abs(p.x),p.y),vec2(383.,624.),108.);
  float pulse=flicker(clock+sign(p.x));
  float blaze=noise2(p*.037+vec2(0.,clock*5.));
  vec4 gate=z>0.?cutout(p+vec2((blaze-.5)*15.,pulse*12.)*fire):vec4(0.);
  gate.rgb+=vec3(1.,.31,.04)*fire*(pulse+.22*blaze)*gate.a;
  if(gate.a<1.) {
    vec2 o=eye-vec2(0.,520.);
    vec2 wall=(vec2(240.,353.)-sign(ray)*o)/max(abs(ray),vec2(.0001));
    vec2 d=vec2(ray.x+ray.y,ray.x-ray.y);
    vec2 bevel=(vec2(488.)-sign(d)*vec2(o.x+o.y,o.x-o.y))/max(abs(d),vec2(.0001));
    float t=min(min(wall.x,wall.y),min(bevel.x,bevel.y));
    vec2 h=o+t*ray;
    float depth=max(0.,t-z);
    if(depth<980.) {
      float u=atan(h.y,h.x)*250.;
      float band=abs(mod(depth+95.,190.)-95.);
      float rib=1.-smoothstep(14.,18.,band);
      float metal=1.-smoothstep(1.,2.8,abs(band-9.));
      float stone=wisps(vec2(u,depth)*.04);
      float seam=smoothstep(.93,1.,abs(sin(u*.041)));
      vec3 c=vec3(.21,.25,.28)*(.52+.63*stone-.21*seam-.29*rib);
      c+=vec3(.74,.36,.089)*(metal*.71+.17*rib);
      float lamp=halo(vec2(abs(h.x)-232.,h.y-86.),vec2(0.),48.)*exp(-band*.022);
      c+=vec3(1.,.37,.055)*lamp*(.52+pulse);
      c*=.41+.63*abs(depth-490.)/490.;
      c+=vec3(.47,.25,.09)*smoothstep(801.,980.,depth);
      gate=over(gate,vec4(c,1.));
    }
  }
  gate.rgb+=vec3(.95,.41,.085)*mote(ray,1.36,2.,1.95);
  return gate;
}


// Follow the track through the horse standards. The poles are fixed,
// with wave amplitude increasing toward the free edges of each banner.
vec4 riddermark(vec2 ray,float narrow) {
  float run=ramp(.32,.815);
  float side=(78.+250.*narrow)*(1.-ramp(.32,.64));
  vec2 eye=vec2(-side,532.+26.*(1.-run));
  vec2 p=eye+ray*820.*(1.-run);
  float edge=smoothstep(348.,732.,abs(p.x));
  float flag=edge*(1.-smoothstep(560.,655.,p.y));
  float wave=sin(.028*abs(p.x)-clock*4.6+1.2*sin(p.y*.009-clock));
  p.y+=flag*wave*17.;
  p.x+=smoothstep(877.,1012.,p.y)*sin(p.x*.02-clock*3.)*5.;
  vec4 camp=cutout(p);
  camp.rgb*=1.+flag*.15*wave;
  float gold=wisps(ray*vec2(4.,13.)-vec2(clock*.7,clock*.14))*smoothstep(.04,.55,ray.y);
  camp=over(vec4(vec3(1.,.71,.31)*gold*.39,gold*.39),camp);
  camp.rgb+=vec3(.95,.69,.24)*mote(ray.yx,1.8,1.,3.);
  return camp;
}

// The close parapet drops out of frame before the spires. Rise beside
// the left tower and look back across the city from above the battlements.
vec4 citadel(vec2 ray,float narrow) {
  float lift=ramp(.27,.745);
  float sweep=ramp(.25,.65);
  float reach=1.-ramp(.50,.80);
  vec2 eye=vec2(-(196.+212.*narrow)*(1.-sweep),724.-632.*lift);
  float z=830.*reach;
  vec2 p=eye+ray*z;
  float cloth=smoothstep(476.,720.,p.y)*(1.-smoothstep(732.,770.,p.y))*
    (1.-smoothstep(39.,67.,abs(abs(p.x)-597.)));
  p.x+=cloth*4.*sin(clock*3.2-p.y*.04);
  vec4 towers=cutout(vec2(p.x,max(0.,p.y)));
  towers*=smoothstep(-1.,8.,p.y);
  float glint=halo(vec2(abs(p.x),p.y),vec2(608.,41.),35.);
  towers.rgb+=vec3(1.,.84,.43)*glint*(.72+.28*sin(clock*4.));
  float altitude=wisps(ray*vec2(3.,9.)-vec2(.41*clock,2.*lift));
  float haze=smoothstep(.40,.83,altitude)*smoothstep(.14,.65,ray.y+lift*.32)*.54;
  return over(vec4(vec3(.92,.944,1.)*haze,haze),towers);
}

// The boat and quay lie at different distances. The ship rolls around
// its waterline while the harbour wall remains fixed to the shore.
vec4 harbour(vec2 ray,float narrow) {
  float sail=ramp(.33,.815);
  float glance=ramp(.345,.536)-ramp(.536,.704);
  float x=(55.+382.*narrow)*glance-(52.+360.*narrow)*(1.-ramp(.323,.507));
  float y=534.+7.*sin(clock*1.7)-74.*sail;
  vec2 eye=vec2(x,y);
  float depth=833.*(1.-sail);
  vec2 p=eye+ray*depth;
  vec2 ship=eye+ray*max(0.,depth-133.*ramp(.28,.58));
  ship+=vec2(831.-ship.y,ship.x+560.)*.012*sin(clock*1.23);
  ship.y+=5.*sin(clock*1.68);
  ship.y+=smoothstep(-560.,-250.,ship.x)*(1.-smoothstep(149.,189.,ship.y))*sin(ship.x*.033-clock*5.)*9.;
  vec4 boat=cutout(ship)*(1.-smoothstep(-308.,-255.,ship.x));
  vec4 quay=cutout(p)*smoothstep(277.,322.,p.x);
  vec4 port=over(boat,quay);
  vec2 light=p-vec2(540.,193.);
  float beam=exp(-abs(light.y-light.x*.16)*.066)*exp(-abs(light.x)*.003);
  port.rgb+=vec3(1.,.67,.21)*(.86*halo(light,vec2(0.),54.)+.53*beam)*flicker(clock*.64);
  // Water at y=835. Distant swells get smaller toward the harbour mouth.
  if(p.y>835.) {
    float t=(835.-eye.y)/max(.001,ray.y);
    vec2 sea=vec2(eye.x+t*ray.x,t-depth);
    float chop=noise2(sea*vec2(.036,.085)+vec2(.24,1.14)*clock);
    float gust=noise2(sea*vec2(.017,.046)-clock*.43);
    vec2 q=vec2(p.x+10.*chop,p.y+8.*(gust-.5)+6.*(chop-.5));
    vec3 water=plate(vec2(q.x,max(838.,q.y)));
    water+=vec3(1.,.63,.22)*smoothstep(.68,.96,.63*chop+.37*gust);
    float boundary=835.+(1.-smoothstep(150.,324.,abs(p.x)))*(42.+18.*chop);
    port=mix(port,vec4(water,1.),smoothstep(835.,boundary+21.,p.y));
  }
  return port;
}

void main() {
  if(destination==1) { gl_FragColor=rivendell(); return; }
  vec2 xy=(gl_FragCoord.xy/size-.5)*vec2(1.,-1.)*size/max(size.x,1.47*size.y)*1.62;
  float portrait=1.-smoothstep(.56,1.34,size.x/size.y);
  vec4 layer=vec4(0.);
  float bank=(destination==3 || destination==5) ? 0. :
    .014*ramp(.22,.48)*(1.-ramp(.48,.8));
  vec2 ray=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*xy;
  if(progress>.13) {
    if(destination==0) layer=hillDoor(ray,portrait);
    else if(destination==2) layer=forge(ray,portrait);
    else if(destination==3) layer=deepGate(ray,portrait);
    else if(destination==4) layer=riddermark(ray,portrait);
    else if(destination==5) layer=citadel(ray,portrait);
    else layer=harbour(ray,portrait);
    layer*=ramp(.13,.263)*(1.-ramp(.665,.90));
  }
  // The transition medium belongs to the place: morning sun, forge
  // smoke, shadow, windblown dust, high cloud, or cool salt spray.
  if(progress<.38) {
    vec2 wind=xy*(3.8-2.4*ramp(.04,.34));
    vec3 tint=vec3(1.,.82,.46);
    if(destination==2 || destination==3) {
      wind+=vec2(0.,clock*.62);
      tint=destination==2 ? vec3(.73,.28,.07) : vec3(.065,.085,.11);
    } else if(destination==5 || destination==6) {
      wind.y+=3.*progress;
      tint=destination==5 ? vec3(.94,.956,1.) : vec3(.67,.81,.88);
    } else {
      wind.x-=clock*.74;
      if(destination==4) wind.y*=3.;
    }
    float density=wisps(wind)+.25*wisps(wind*3.7-clock*.22);
    float fog=smoothstep(.055,.207,progress+.085*(density-.61))*(1.-ramp(.215,.365));
    float shaft=noise2(vec2(xy.x*9.-xy.y*5.,clock*.38));
    vec3 medium=tint*(.56+.54*density+.17*shaft);
    if(destination==3 || destination==2) medium+=vec3(1.,.37,.04)*mote(xy,2.35,1.,3.);
    layer=mix(layer,vec4(medium,1.),fog*.92);
  }
  gl_FragColor=layer;
}
`

