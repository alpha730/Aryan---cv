import { bones, jointCount, makeWalker } from "./walkerMesh"

export type Stride = {
  heading: number
  pace: number
  weight: number
  grade: number
  sideSlope: number
}
type V = [number,number,number]
const { sin, cos, atan2, hypot, max, min } = Math
const plus = (a:V,b:V):V => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const minus = (a:V,b:V):V => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const times = (v:V,t:number):V => [v[0]*t,v[1]*t,v[2]*t]
const norm = (v:V):V => times(v,1/(hypot(...v)||1))
const cross = ([x,y,z]:V,[a,b,c]:V):V => [y*c-z*b,z*a-x*c,x*b-y*a]

// Column-major joint frames. The pose is evaluated in metres relative to the
// contact point. The camera only rotates the finished model, never its gait.
function pose(m:Float32Array, stride:Stride, time:number) {
  const { pace, weight:w, grade, sideSlope }=stride
  const frame=(joint:number,o:V,x:V,y:V,z:V)=>{
    m.set([...x,0,...y,0,...z,0,...o,1],joint*16)
    return (p:V):V=>plus(o,plus(times(x,p[0]),plus(times(y,p[1]),times(z,p[2]))))
  }
  function rotate(joint:number,o:V,tilt=0,yaw=0,roll=0) {
    const a:V=[cos(yaw),sin(yaw),0], b:V=[-sin(yaw),cos(yaw),0]
    const y:V=[b[0]*cos(tilt),b[1]*cos(tilt),-sin(tilt)]
    const z=cross(a,y)
    return frame(joint,o,minus(times(a,cos(roll)),times(z,sin(roll))),y,plus(times(z,cos(roll)),times(a,sin(roll))))
  }
  // Two-link inverse kinematics. Bend the knee forward and elbow backward
  // while holding the end of each limb on the planted foot or staff.
  function limb(joint:number,a:V,b:V,bend:V,length:number) {
    const delta=minus(b,a), direction=norm(delta)
    const flex=norm(cross(direction,cross(bend,direction)))
    const middle=plus(plus(a,times(delta,.5)),times(flex,Math.sqrt(max(.0003,length**2-(hypot(...delta)*.5)**2))))
    function segment(index:number,p:V,q:V){
      const z=norm(minus(p,q)), y=norm(cross(z,[1,0,0]))
      frame(index,p,cross(y,z),y,times(z,hypot(...minus(p,q))/.305))
    }
    segment(joint,a,middle)
    segment(joint+1,middle,b)
  }
  const wave=sin(pace)*w, reach=cos(pace)*w
  const breath=sin(time*2.3)*.007
  const lean=.035+w*(.096+grade*.27)
  const twist=-reach*.14
  const hip:V=[wave*.032,0,.68+breath-w*(.021*cos(2*pace)+.023+Math.abs(grade)*.05)]
  const coat=rotate(bones.coat,hip,lean,twist,-wave*.039)
  const root=coat([0,0,-.68])
  rotate(bones.coat,root,lean,twist,-wave*.039)
  rotate(bones.head,coat([0,.024,.66]),-.07+wave*.024-grade*.24,twist*.32+.10*sin(time*.91)*(1-w),wave*.035)
  rotate(bones.pack,plus(root,[0,0,.012*wave]),lean,twist,-wave*.042)
  const collar=coat([0,0,.61])
  const flap=lean-.07-w*(.14+.046*sin(2*pace))-.02*sin(time*1.7)
  const drape=rotate(bones.cloak,collar,flap,twist+wave*.13)
  rotate(bones.cloak,drape([0,0,-1.29]),flap,twist+wave*.13)
  for(let i=0;i<2;i++){
    const s=i?1:-1
    const x=s*.142, y=s*reach*.223, lift=max(0,-s*wave)
    const ankle:V=[x,y,.076+grade*y+sideSlope*x+.16*lift]
    limb(bones.leg+i*3,plus(hip,[s*.136,s*.051*reach,0]),ankle,[s*.23,1,0],.314)
    rotate(bones.leg+i*3+2,ankle,-atan2(grade,1)-s*reach*lift*.58,-s*.09,-atan2(sideSlope,1))
    const shoulder=coat([s*.288,0,.54])
    let hand:V=[s*.372,.13-s*reach*.226,.698+reach*reach*.063]
    if(i===1){
      // The pole and the opposite foot share a contact phase.
      const pole:V=[.425,.39-reach*.263,.425*sideSlope+(.39-reach*.263)*grade+.10*max(0,wave)]
      const poleFrame=rotate(bones.staff,pole,(-.095+reach*.142),0,-.038)
      hand=poleFrame([0,.012,.976])
    }
    limb(bones.arm+i*2,shoulder,hand,[s*.68,-1,-.4],.293)
  }
}

const vertex=`
attribute vec3 position, normal, pigment;
attribute float bone;
uniform mat4 joints[${jointCount}];
uniform mediump vec4 eye;
varying mediump vec3 tint, n, local;
varying mediump float height;
void main(){
  mat4 frame=joints[int(bone)];
  vec3 p=(frame*vec4(position,1.)).xyz;
  mat3 turn=mat3(eye.x,eye.y,0., -eye.y,eye.x,0., 0.,0.,1.);
  vec3 q=turn*p;
  float depth=q.y*eye.z+q.z*eye.w;
  float perspective=1.-depth*.075;
  gl_Position=vec4(q.x*.755,(q.z*eye.z-q.y*eye.w)*.755-.647*perspective,-depth*.28,perspective);
  tint=pigment;
  local=position;
  n=turn*mat3(frame)*normal;
  height=p.z;
}`
const fragment=`
precision mediump float;
varying vec3 tint,n,local;
varying float height;
uniform mediump vec4 eye;
void main(){
  vec3 N=normalize(n), V=vec3(0.,eye.z,eye.w);
  vec3 L=normalize(vec3(-.72,.46,1.));
  float light=max(0.,dot(N,L));
  float sky=.5+.5*N.z;
  float rim=pow(1.-max(0.,dot(N,V)),3.) * max(0.,dot(N,normalize(vec3(-.55,-.6,.75))));
  float shine=pow(max(0.,dot(N,normalize(L+V))),24.);
  float occlusion=mix(.68,1.,smoothstep(.0,.43,height));
  // Fine mottling in joint space keeps the grain fixed to the clothing.
  vec3 grain=fract(floor(local*110.)*vec3(.1031,.11369,.13787));
  grain+=dot(grain,grain.yzx+3.3);
  float weave=fract((grain.x+grain.y)*grain.z)-.5;
  float wool=step(tint.r,tint.g);
  float fold=sin(71.*local.x+4.*local.z)*cos(22.*local.y);
  float shade=(1.+weave*.145+wool*(weave*.095+.066*fold));
  float collar=smoothstep(1.,1.26,height)*(1.-smoothstep(1.26,1.46,height));
  vec3 color=tint*shade*(1.-.19*collar)*(vec3(.48,.44,.45)+vec3(.18,.22,.25)*sky+vec3(.68,.61,.49)*light);
  color+=vec3(1.,.79,.45)*(.74*rim+.093*shine);
  gl_FragColor=vec4(color*occlusion,1.);
}`

let model:ReturnType<typeof makeWalker> | undefined
export function createWalker(canvas:HTMLCanvasElement){
  const gl=canvas.getContext("webgl",{ alpha:true,antialias:true,powerPreference:"low-power" })
  if(!gl) return
  const program=gl.createProgram(), points=gl.createBuffer(), elements=gl.createBuffer()
  function dispose(){
    gl?.deleteProgram(program)
    gl?.deleteBuffer(points)
    gl?.deleteBuffer(elements)
  }
  if(!program || !points || !elements) { dispose(); return }
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(type)
    if(!shader) { dispose(); return }
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn("Walker shader unavailable",gl.getProgramInfoLog(program))
    dispose()
    return
  }
  const mesh=model ??= makeWalker()
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,points)
  gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW)
  for(const [i,name] of ["position","normal","pigment","bone"].entries()){
    const a=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12)
  }
  const joints=gl.getUniformLocation(program,"joints[0]"), eye=gl.getUniformLocation(program,"eye")
  const matrices=new Float32Array(16*jointCount)
  gl.enable(gl.DEPTH_TEST)
  return {
    dispose,
    paint(step:Stride,yaw:number,pitch:number,clock:number) {
      pose(matrices,step,clock)
      const angle=step.heading+yaw-Math.PI/2
      // Match the oblique painted buildings, showing more of the character's
      // crown in overview and dropping to eye level as the orbit tilts.
      const elevation=.44-.35*pitch
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix4fv(joints,false,matrices)
      gl.uniform4f(eye,cos(angle),sin(angle),cos(elevation),sin(elevation))
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0)
    }
  }
}

