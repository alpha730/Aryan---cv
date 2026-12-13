type V = [number, number, number]
const tau = Math.PI * 2
const { sin, cos, hypot } = Math
const add = (a: V, b: V): V => [a[0]+b[0], a[1]+b[1], a[2]+b[2]]
const sub = (a: V, b: V): V => [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
const mul = (v: V, f: number): V => [v[0]*f, v[1]*f, v[2]*f]
const cross = ([x,y,z]: V, [a,b,c]: V): V => [y*c-z*b,z*a-x*c,x*b-y*a]
const unit = (v: V) => mul(v, 1/(hypot(...v) || 1))

// Model coordinates: +Y faces forward, Z is up. Every part has its own
// joint space. The whole outfit is submitted as one indexed triangle mesh.
export const bones = { coat:0, head:1, cloak:2, staff:3, leg:4, arm:10, pack:14 }
export const jointCount = 15
export function makeWalker() {
  const vertices: number[] = [], indices: number[] = []
  let joint = bones.coat
  const skin = 0xffbd86, cheek = 0xf4a371, hair = 0x693315, moss = 0x54733c
  const lining = 0x24482e, brass = 0xffcb60, leather = 0x6e3519, linen = 0xffe5b1
  // Generate smooth normals from adjacent rings, including the folded hem.
  function surface(color: number, n: number, m: number, at: (u:number,v:number)=>V, closed=true) {
    const first = vertices.length/10
    const rgb = [(color>>16)/255, (color>>8 & 255)/255, (color & 255)/255]
    const rows = Array.from({length:m+1},(_,j)=>Array.from({length:n},(_,i)=>at(i/(closed?n:n-1),j/m)))
    for (let j=0;j<=m;j++) for (let i=0;i<n;i++) {
      const next = closed ? (i+1)%n : Math.min(n-1,i+1)
      const prev = closed ? (i+n-1)%n : Math.max(0,i-1)
      const du = sub(rows[j][next],rows[j][prev])
      const dv = sub(rows[Math.min(m,j+1)][i],rows[Math.max(0,j-1)][i])
      vertices.push(...rows[j][i],...unit(cross(du,dv)),...rgb,joint)
      if (j<m && next!==i) {
        const a=first+j*n+i, b=first+j*n+next
        indices.push(a,b,a+n,b,b+n,a+n)
      }
    }
  }
  function oval(color:number, center:V, radii:V, n=12, angle=0) {
    surface(color,n,Math.ceil(n*.65),(u,v)=>{
      const a=u*tau, b=(v-.5)*3.137
      const x=radii[0]*cos(a)*cos(b), z=radii[2]*sin(b)
      return add(center,[x*cos(angle)+z*sin(angle),radii[1]*sin(a)*cos(b),z*cos(angle)-x*sin(angle)])
    })
  }
  function rod(color:number,a:V,b:V,r:number,end=r,n=9) {
    const axis=unit(sub(b,a))
    const side=unit(cross(axis,Math.abs(axis[2])>.9?[0,1,0]:[0,0,1]))
    const up=cross(axis,side)
    surface(color,n,3,(u,v)=>{
      const t=v<.5?0:1, radius=(v===0 || v===1)?.0001:t?end:r
      return add(t?b:a,add(mul(side,cos(u*tau)*radius),mul(up,sin(u*tau)*radius)))
    })
  }
  function profile(color:number, rings:V[], x=0, y=0, folds=0) {
    surface(color,24,rings.length-1,(u,v)=>{
      const [z,w,d]=rings[Math.round(v*(rings.length-1))]
      const a=u*tau, r=1+folds*(cos(8*a)+.4*sin(13*a))
      return [x+r*w*cos(a),y+r*d*sin(a),z]
    })
  }
  // Short wool jacket, waistcoat, linen shirt and tooled leather belt.
  profile(0x884420,[[.52,.23,.17],[.56,.27,.19],[.86,.232,.17],[1.15,.29,.20],[1.28,.27,.17],[1.34,.115,.105]],0,0,.024)
  oval(0xc3792c,[0,.113,.98],[.205,.098,.346],20)
  oval(linen,[0,.169,1.218],[.093,.047,.114])
  profile(leather,[[.778,.25,.192],[.787,.258,.205],[.872,.258,.205],[.88,.246,.196]])
  rod(brass,[-.065,.207,.83],[.065,.207,.83],.049)
  rod(0x613527,[-.04,.242,.83],[.04,.242,.83],.02)
  for(let i=0;i<4;i++) oval(brass,[0,.212,.93+i*.07],[.019,.015,.019],8)
  oval(skin,[0,.013,1.36],[.12,.11,.15])
  for(const s of [-1,1]){
    rod(0x53341d,[s*.215,.137,1.273],[s*.15,.17,.906],.028)
    rod(0xc29256,[s*.19,.17,1.10],[s*.184,.175,1.058],.034)
    oval(moss,[s*.175,0,1.263],[.216,.233,.112],18,s*1.01)
  }
  oval(0x922f1b,[0,0,1.334],[.233,.22,.075],20)
  oval(0x36542d,[0,.161,1.28],[.221,.085,.062],20)
  oval(brass,[0,.251,1.269],[.042,.021,.065],12,.73)
  oval(0x96bd5a,[0,.266,1.269],[.029,.014,.05],10,.73)
  // A pleated travelling cloak with a contrasting woven border and gathered hood.
  joint=bones.cloak
  function cape(u:number,v:number):V {
    const a=(u-.5)*3.72
    const flare=1+.066*sin(a*10+.5*v)+.035*cos(a*17)
    return [(.399-.134*v)*sin(a)*flare,-.34+.32*v-(.246-.022*v)*cos(a)*flare,
      .32+.98*v+(.045*cos(a*7)+.13*a*a)*(1-v)*.64]
  }
  surface(0x40633a,52,14,cape,false)
  surface(0xc5994e,52,1,(u,v)=>{
    const [x,y,z]=cape(u,.037+v*.018)
    return [x*1.016,y*1.016,z]
  },false)
  oval(lining,[0,-.208,1.243],[.29,.138,.132],18)
  joint=bones.pack
  profile(0x8d4721,[[.728,.05,.05],[.76,.197,.096],[.84,.239,.133],[1.1,.24,.142],[1.174,.2,.1],[1.189,.036,.036]],0,-.356)
  oval(0xad6432,[0,-.474,1.044],[.236,.045,.103],16)
  rod(0xb99555,[-.302,-.32,1.203],[.302,-.32,1.203],.1,.1,16)
  for (const s of [-1,1]) {
    rod(leather,[s*.158,-.32,1.203],[s*.195,-.32,1.203],.106,.106,16)
    rod(0x6d492a,[s*.302,-.32,1.203],[s*.305,-.32,1.203],.075)
    rod(0xe9ba71,[s*.305,-.32,1.203],[s*.309,-.32,1.203],.046)
    rod(leather,[s*.133,-.494,1.103],[s*.133,-.486,.827],.025)
    oval(brass,[s*.133,-.515,.957],[.034,.015,.03],8)
  }

  // Sculpted jaw, cheeks, pointed ears, brow, nose and curls. Head origin at neck.
  joint=bones.head
  profile(skin,[[.005,.03,.04],[.03,.103,.116],[.083,.173,.165],[.16,.221,.208],
    [.24,.232,.208],[.345,.227,.191],[.425,.165,.138],[.462,.008,.008]],0,.045)
  oval(skin,[0,.188,.086],[.106,.046,.066],16)
  oval(cheek,[0,.256,.167],[.043,.049,.037])
  oval(skin,[0,.243,.208],[.032,.036,.062])
  for (const s of [-1,1]) {
    oval(cheek,[s*.116,.197,.158],[.081,.043,.056])
    oval(skin,[s*.232,.024,.187],[.047,.046,.098],14,s*.79)
    oval(0xc26b46,[s*.24,.061,.181],[.024,.019,.052],10,s*.79)
    oval(0x874727,[s*.09,.233,.221],[.057,.015,.036])
    oval(0xffeaca,[s*.09,.244,.219],[.045,.014,.026])
    oval(0x362118,[s*.086,.256,.218],[.023,.014,.026])
    oval(0xfff8d5,[s*.086-.006,.268,.228],[.007,.005,.007],7)
    oval(hair,[s*.096,.232,.275],[.06,.017,.014],12,s*.13)
    rod(0x993f32,[0,.238,.103],[s*.068,.219,.112],.009,.005)
  }
  oval(hair,[0,-.04,.314],[.26,.235,.229],24)
  // Overlapping, staggered locks down the back of the head and nape.
  for (let row=0;row<4;row++) for(let k=0;k<9;k++) {
    const a=(k-4+row%2*.45)*.315
    const r=.253-.015*(row-1)**2
    const z=.417-.093*row+.018*cos(7*a+row)
    oval([0x673015,0x814019,0x552712,0x773716][(k+row*3)%4],
      [r*sin(a),-.04-r*cos(a),z],[.068,.064,.085],10,a+.4)
  }
  for(let j=0;j<4;j++) for(let i=0;i<15;i++){
    const a=(i+j*.46)*tau/15, b=.31+j*.368
    const z=.445*cos(b)+.074-.33*Math.max(0,-sin(a))*(j/4)
    const r=.267*sin(b)
    const tone=[0x74391a,0x94471c,0x512511,0x813913,0x572410][(i*3+j)%5]
    oval(tone,[r*cos(a),r*sin(a)-.004,z+.231*(1-cos(b))+.026*sin(i*7+j*4)],
      [.071+.021*cos(i),.08,.074+.023*sin(i*3)],10,a)
  }
  for (const s of [-1,1]) {
    oval(hair,[s*.2,.137,.252],[.048,.068,.098],10,-s*.31)
    oval(0x82451d,[s*.223,-.074,.15],[.064,.093,.091])
  }

  for (let i=0;i<2;i++) {
    const s=i?1:-1
    joint=bones.leg+i*3
    profile(0x67452c,[[-.36,.094,.088],[-.29,.117,.111],[-.12,.129,.123],[0,.119,.12],[.066,.04,.04]],0,0,.03)
    joint++
    oval(0x65432b,[0,0,0],[.108,.104,.099])
    rod(skin,[0,0,-.092],[0,0,-.316],.075,.058)
    rod(0x734b2b,[0,0,0],[0,0,-.137],.111,.089)
    rod(0x9f774b,[0,0,-.116],[0,0,-.158],.104,.099)
    joint++
    oval(skin,[0,.049,-.001],[.095,.155,.076],16)
    oval(cheek,[0,.124,-.021],[.113,.097,.05])
    for(let t=0;t<5;t++)
      oval(skin,[s*(t*.041-.08),.217-.009*t,-.037],[.029-.002*t,.045-.003*t,.032],8)
    for(let k=0;k<6;k++)
      oval(0x884726,[(k-2.5)*.023,.124,.043-.003*(k-2.5)**2],[.015,.037,.01],7)
    joint=bones.arm+i*2
    oval(moss,[0,0,-.125],[.109,.119,.21],14)
    rod(lining,[0,0,-.195],[0,0,-.268],.115,.1)
    joint++
    oval(0xe1ba84,[0,0,-.109],[.093,.098,.169])
    rod(linen,[0,0,-.214],[0,0,-.257],.084,.081)
    oval(skin,[0,0,-.302],[.071,.077,.086])
    for(let finger=0;finger<4;finger++) {
      oval(skin,[s*(finger-1.5)*.029,.05,-.322],[.019,.035,.052],8,s*.07)
    }
    oval(cheek,[-s*.052,.027,-.286],[.033,.043,.046])
  }
  joint=bones.staff
  rod(0x743f1c,[0,0,0],[.011,.016,.943],.023,.03)
  rod(0xbc8243,[.011,.016,.942],[-.009,.012,1.18],.031,.028)
  rod(0x925829,[-.009,.012,1.166],[.014,-.022,1.286],.028,.047)
  oval(0xae7534,[.014,-.022,1.286],[.047,.047,.05])
  for(const z of [.03,.89,1.095,1.13]) rod(brass,[0,.012,z],[0,.012,z+.024],.034)
  return { vertices:new Float32Array(vertices), indices:new Uint16Array(indices) }
}
