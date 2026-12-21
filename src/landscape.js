import {T,vec,mesh,grid,noiseTexture,noise,hash2,lit,grit,texture,color} from './graphics.js'
import {PI,mix,clamp,step,random,offset} from './roads.js'
const field=`
  uniform sampler2D grain;
  uniform float rain,gold,clock;
  varying vec3 vP;
  float n(vec2 p){return texture2D(grain,(p+.5)/512.).r;}
  float fbm(vec2 p){
    mat2 m=mat2(1.67,-1.27,1.27,1.67);
    return .50*n(p)+.25*n(m*p)+.125*n(m*m*p)+.0625*n(m*m*m*p)+.03125*n(m*m*m*m*p);
  }
  vec3 haze(){
    return mix(mix(vec3(.80,.90,.97),vec3(1.,.78,.56),gold),vec3(.64,.71,.74),rain);
  }
`
const skyFS=field+`
  void main(){
    vec3 d=normalize(vP-cameraPosition);float u=max(.0,d.y);
    vec3 sun=normalize(mix(vec3(.67,.66,-.46),vec3(.52,.19,-.78),gold));
    float a=max(.00001,dot(d,sun));
    vec3 top=mix(vec3(.12,.40,.70),vec3(.24,.34,.54),gold);
    top=mix(top,vec3(.32,.405,.47),rain);
    vec3 col=mix(haze(),top,1.-exp(-u*4.7));
    float glow=pow(a,18.);
    vec2 p=d.xz*2.55/(u+.045)+vec2(clock*.006,0.);
    float base=fbm(p*1.22+vec2(76.,0.));
    float cloud=smoothstep(.49-.23*rain,.71,base+fbm(p*6.)*.17-.066);
    vec3 cloudColor=mix(vec3(1.,.993,.97),vec3(.82,.874,.94),smoothstep(.51,.75,base));
    cloudColor=mix(cloudColor,vec3(1.,.776,.57),gold*.69);
    cloudColor=mix(cloudColor,vec3(.68,.735,.75)-base*.21,rain);
    col=mix(col,cloudColor,cloud*smoothstep(.025,.19,u));
    col+=vec3(1.,.76,.48)*(glow*.31+pow(a,220.)*.55+smoothstep(.9998,.99995,a))*(1.-rain*.95);
    gl_FragColor=vec4(col,1.);
  }
`
const mtnFS=field+`
  varying vec3 vN;
  varying vec2 vUV;
  uniform float pass;
  void main(){
    vec3 nrm=normalize(vN);
    if(nrm.y<0.)nrm=-nrm;
    vec3 lightDir=normalize(vec3(.76,.64,.17));
    vec2 p=vUV;
    float rocks=fbm(p*vec2(.041,.12));
    float ice=fbm(p*.015+rocks*1.4);
    float layer=n(p*.002);
    float shade=dot(nrm,lightDir)+.32*(rocks-.5);
    float diffuse=smoothstep(-.18,.45,shade);
    float h=vP.y;
    float snow=smoothstep(.34,.52,(h-785.)*.00137+.62*(nrm.y-.64)+.72*(ice-.5)+.11*rocks);
    vec3 stone=mix(vec3(.18,.255,.345),vec3(.49,.505,.52),diffuse)*(.73+rocks*.51);
    vec3 low=mix(vec3(.115,.24,.225),vec3(.37,.405,.315),diffuse);
    low=mix(low,mix(vec3(.34,.25,.20),vec3(.68,.52,.31),diffuse),pass);
    stone=mix(low*(.69+.45*layer+.16*ice),stone,smoothstep(290.,820.,h+ice*200.));
    vec3 glacier=mix(vec3(.53,.66,.81),vec3(1.,.997,.974),diffuse)*(.9+.19*rocks);
    vec3 base=mix(stone,glacier,snow);
    base=mix(base,base*vec3(1.17,.92,.74)+vec3(.10,.028,.023),gold);
    base=mix(base,base*vec3(.65,.74,.81),rain);
    base=mix(base,base*vec3(.68,.76,.91),.34+.35*n(p*.0014));
    float depth=length(vP-cameraPosition);
    float fog=clamp(.05+depth*.000022+.32*exp(-h*.0022)+rain*(.21+depth*.00004),.0,.99);
    gl_FragColor=vec4(mix(base,haze(),fog),1.);
  }
`
const waterFS=field+`
  uniform float ocean;
  void main(){
    vec3 V=normalize(vP-cameraPosition);float L=length(vP-cameraPosition);
    vec2 p=vP.xz;float ripple=n(p*vec2(.8,4.)+clock*.19)+.5*n(p*.6-clock*.12)-.75;
    vec3 deep=mix(vec3(.042,.52,.66),vec3(.064,.40,.47),rain);
    vec3 col=mix(deep,vec3(.27,.82,.83),.34+.49*n(p*.017));
    vec3 sea=mix(vec3(.05,.28,.49),vec3(.13,.48,.59),.35+.41*n(p*.012));
    float waves=sin(p.x*1.8+p.y*.33+clock*1.7+7.*n(p*.06))*.08;
    col=mix(col,sea+waves+.22*smoothstep(.65,.75,n(p*.4)+waves),ocean);
    float ref=1.-smoothstep(.0,.045,-V.y+.016*ripple);
    col=mix(col,mix(vec3(.36,.62,.77),vec3(.86,.63,.42),gold),ref*.64);
    col+=ripple*.105;
    col+=smoothstep(.46,.71,ripple)*(.15+gold*.24);
    col=mix(col,haze(),1.-exp(-L*(.00023+rain*.00061)));
    gl_FragColor=vec4(col,1.);
  }
`
const mtnVS=`
  varying vec3 vN;
  varying vec3 vP;
  varying vec2 vUV;
  void main(){
    vP=position+vec3(cameraPosition.x*.86,0.,cameraPosition.z*.86);
    vN=normal;vUV=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }
`
const basicVS=`
  varying vec3 vP;
  void main(){
    vP=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }
`
function ridge(a,t,seed){
  const x=Math.sin(a)*5.6,z=Math.cos(a)*5.6
  let f=1,w=.59,v=0
  let sn=noise(4*x+2*t,4*z+6*t+seed)-.5
  for(let i=0;i<6;i++){
    const m=noise((x+.45*t+.13*sn)*f+seed,(z+t*3.8)*f+seed)
    v+=w*(1-Math.abs(2*m-1))
    f*=2.15;w*=.458
  }
  return v
}
export function landscape(scene,r){
  const tex=noiseTexture()
  const uniforms={grain:{value:tex},clock:{value:0},gold:{value:0},rain:{value:0},ocean:{value:r.rail?1:0},pass:{value:r.id===2?1:0}}
  const shader=(vertexShader,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  let sky=mesh(scene,new T.SphereGeometry(11000,24,12),shader(basicVS,skyFS))
  sky.renderOrder=-8;sky.material.depthWrite=false;sky.frustumCulled=false
  const mountainMaterial=shader(mtnVS,mtnFS)
  let seed=r.seed
  const n=168,rows=84
  for(let sector=0;sector<9;sector++){
    let geo=grid(n,rows,(i,j)=>{
      let a=((sector+i/n)/9-.5)*2*PI,t=j/rows
      let rad=1950+6280*t+(r.journey?Math.max(0,r.radius-1300):0)
      let wx=Math.sin(a),wz=Math.cos(a)
      let bump=noise(wx*4+seed,wz*4+seed)
      let v=ridge(a,t,seed)
      let peak=Math.max(0,1-Math.abs(a-.162)*3.4-Math.abs(t-.581)*2.7)
      let range=step(.08,.60,t)*(1-step(.60,1.08,t))
      let h=-225+step(0,.23,t)*(196+v*145+115*bump)
      let ridgeline=.5+.5*Math.sin(8*a+.62+noise(wx*11,wz*11)*1.6)
      h+=range*(388+595*v+193*ridgeline+245*bump+Math.pow(peak,1.35)*662)
      h+=range*(noise(wx*58+t*21,wz*58+20*t)*48-24.)
      if(r.rail)h=mix(h*.85,-230,step(-.4,.18,wx))
      if(r.tunnel)h*=1.34
      if(r.id===2)h*=.75
      if(r.id===1)h*=1.04
      return {x:wx*rad,z:-wz*rad,y:h,u:a*rad,v:rad+.74*h}
    })
    const part=mesh(scene,geo,mountainMaterial);part.frustumCulled=false
  }
  const water=mesh(scene,new T.PlaneGeometry(13500,13500),shader(basicVS,waterFS),0,0,-1100)
  water.rotation.x=-PI/2
  if(r.id===2||r.tunnel)water.visible=false
  return {uniforms,sky,tex}
}
export function groundY(r,s,d){
  const p=r.get(s),ad=Math.abs(d)
  let base=p.y-.077
  if(r.town)return 11.91
  const clearance=4.24+r.bayWidth(s,d)+(d<0&&r.extraLane?r.extraLane(s):0)
  if(ad<=clearance&&!r.bridge(s,4))return base
  let x=p.x+Math.sign(d)*Math.min(ad,8)*p.c+Math.sign(d)*Math.max(0,ad-8)
  let z=p.z+Math.sign(d)*Math.min(ad,8)*p.s
  const seed=r.seed,n=noise(x*.016,z*.016+seed),f=noise(x*.004+seed,z*.004)
  const u=Math.max(0,ad-clearance)
  let h=(n-.46)*.75+(noise(x*.19,z*.15)-.5)*.16
  let rise=(r.id===2?.42:r.id===1?.60:.32)*(f+.48*n)
  let plateau=Math.min(1,u/100)*2+Math.min(1,u/360)*2
  h+=Math.max(0,u-1)*rise*(.60+noise(z*.002,x*.009)*.7)
  h+=plateau*(n-.5)*12
  if(r.id===0){
    if(d>0)return base-step(0,5,u)*Math.min(3,u*.5)-u*(.52+.24*n)-step(28,70,u)*54
    h*=.56+f
  }
  if(r.tunnel){
    let {a,b}=r.tunnel
    let cliff=step(a-175,a+10,s)*step(b+184,b-5,s)
    const back=Math.max(0,u-3.8-5.7*f)
    h+=back*(.56+.81*n)*(.74+f)+Math.min(178,back*2.3)*cliff*(.73+n*.47)
    if(s>b)h*=.43+.53*step(0,1,Math.cos(s*.008)*Math.sign(d))
  }
  if(r.rail){
    const reach=Math.abs(s-r.rail.at)
    if(d>0)h=mix(-u*(.67+.27*n),h*.88,step(220,98,reach))
    else h*=1.6
    h*=step(7,46,reach)
  }
  if(r.farm){
    if(d>0&&s>1100)h=mix(h,-u*.48,step(1100,1280,s))
    else h*=.47
  }
  if(r.id===2){
    h*=((Math.sin(s*.006+1.5)*Math.sign(d))+.6)
    h=mix(h,Math.min(268,ad*.31)*(noise(x*.0027,z*.0017)*.78+.4+.22*Math.sin(z*.004)),step(73,260,ad))
    h=Math.max(-base+10,h)
  }
  if(r.id===1){
    let b=r.bridge(s,40)
    if(b){
      const gap=step(b.a-15,b.a+10,s)*step(b.b+15,b.b-10,s)
      return mix(base+h*step(0,4,u)*(1-.84*step(b.a-40,b.a-6,s)*step(b.b+40,b.b+6,s)),-6+n*3,gap*step(450,90,ad))
    }
  }
  return base+h*step(0,.95,u)*(1-step(680,1750,ad))
}
export function groundPoint(r,s,d){
  const edge=clamp(d,-8,8)
  let p=offset(r.get(s),edge)
  p.x+=d-edge;p.y=groundY(r,s,d)
  return p
}
function soilColor(r,s,d,h){
  const a=noise(s*.026,d*.03),b=noise(s*.17,d*.21),e=noise(s*.002,d*.004)
  let c=color(r.id===1?0x486532:r.id===2?0xcd9950:0xc6a251)
  if(r.farm)c=color(0x92ad54)
  if(r.rail)c=color(d>0&&h<7?0x857f76:0x85a65c)
  if(r.tunnel)c=color(0x6c7562)
  c.lerp(color(r.id===1?0x1c4025:r.id===2?0x856237:0x707734),a*.55+e*.42)
  if(r.id===1&&r.bridge(s,9)&&h<8||r.id===0&&d>0&&h<5)c.lerp(color(0x918e7e),.86)
  if(r.tunnel){
    c.lerp(color(0x65635f),.25+step(5,26,Math.abs(d))*.74)
    c.lerp(color(0xf0f5ff),step(330,460,h+81*(a-.44)))
  }
  c.multiplyScalar(.61+.6*b+.25*a)
  if(Math.abs(d)<4.65)c.lerp(color(0x978673),.86)
  return c
}
export function terrain(scene,r){
  let ctx=grit(40,160,255),rng=random(r.seed)
  for(let i=0;i<17000;i++){
    ctx.fillStyle=rng()<.5?'#fffff52a':'#2019081c'
    ctx.fillRect(rng()*512,rng()*512,2+rng()*8,1+rng()*4)
  }
  let tex=texture(ctx)
  let mat=lit(0xffffff,{map:tex,vertexColors:true,side:T.DoubleSide})
  if(r.journey){driveGround(scene,r,mat);return}
  if(r.town){
    const m=mesh(scene,grid(52,60,(i,j)=>({x:i*40-700,z:640-j*40,y:11.919-22*step(28,31,j),
      u:i*6,v:j*6,col:color(0x749449).multiplyScalar(.69+rng()*.26)})),mat)
    return
  }
  const bands=[0,3.6,4.23,4.65,5.3,6.3,7.5,9,11,14,17,22,29,38,52,70,96,124,165,220,282,365,475,620,810,1080,1460,1880]
  for(let side of [-1,1])for(let s0=-90;s0<r.length+126;s0+=180){
    const end=Math.min(s0+180,r.length+130)
    let geo=grid(bands.length-1,Math.ceil((end-s0)/2),(i,j)=>{
      let s=s0+j*2,d=side*bands[i],p=groundPoint(r,s,d)
      return {...p,u:d/8,v:s/8,col:soilColor(r,s,d,p.y)}
    })
    mesh(scene,geo,mat)
  }
}
function driveGround(scene,r,mat){
  const tiles=new Set()
  const river=r.bridges.map(b=>({p:r.get((b.a+b.b)/2),half:(b.b-b.a)*.5}))
  const lakes=r.scenic.filter(q=>q.b-q.a>275).map(q=>({p:r.get((q.a+q.b)/2),a:q.a,b:q.b}))
  const swatches=[0x839944,0x859548,0x819646,0xa8a45b].map(q=>color(q))
  const ground=(x,z)=>{
    const n=noise(x*.011,z*.011),g=noise(x*.08,z*.08)
    let y=11.875
    for(const {p,half} of river){
      const dx=x-p.x,dz=z-p.z
      const along=Math.abs(dx*p.s-dz*p.c),side=Math.abs(dx*p.c+dz*p.s)
      y-=step(half,half-12,along)*step(350,235,side)*18.6
    }
    for(const {p} of lakes){
      const dx=x-p.x,dz=z-p.z
      const along=Math.abs(dx*p.s-dz*p.c),side=dx*p.c+dz*p.s
      y-=step(78,139,side)*step(440,335,side)*step(300,190,along)*21
    }
    const col=swatches[Math.floor(n*3.999)].clone().lerp(color(0xbb9d5d),.38*n)
    col.multiplyScalar(.73+.3*g+.20*n)
    if(y<10)col.lerp(color(0xafa48c),.72)
    return {x,y,z,u:x/9,v:-z/9,col}
  }
  for(let s=-75;s<r.length+100;s+=82){
    const p=r.get(s)
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const x0=Math.floor(p.x/195)+i,z0=Math.floor(p.z/195)+j,key=x0+','+z0
      if(tiles.has(key))continue
      tiles.add(key)
      const close=river.some(({p})=>Math.hypot(p.x-(x0+.5)*195,p.z-(z0+.5)*195)<520)
      const n=close?49:16
      mesh(scene,grid(n,n,(u,v)=>ground(195*(x0+u/n),195*(z0+1-v/n))),mat)
    }
  }
  // Embankments meet the common field at each tangent. No seams at turns.
  for(const {a,b} of r.scenic)for(const side of [-1,1]){
    const geo=grid(11,(b-a),(i,j)=>{
      const d=side*[0,3.8,4.4,5,8,14,19,29,45,65,91,135][i]
      const p=r.at(a+j,d),f=step(4.25,82,Math.abs(d))
      p.y=mix(p.y-.064,11.78,f)
      const n=noise(p.x*.05,p.z*.05)
      return {...p,u:d/7,v:j/7,col:color(0xaeaa57).multiplyScalar(.61+n*.43)}
    })
    mesh(scene,geo,mat)
  }
}
