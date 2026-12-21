import {T,mesh,box,group,grid,panel,lit,solid,surface,texture,noiseTexture,noise,color,Batch} from './graphics.js'
import {PI,step,clamp,random} from './roads.js'

// All objects here are modelled in metres. Both special crossings sit on straight stretches.
export function specialRoads(scene,B,r,sign){
  if(r.tunnel)tunnel(scene,B,r,sign)
  if(r.rail)crossing(scene,B,r,sign)
}
export function updateSpecial(r,sim){
  const t=sim.traffic
  if(r.tunnel)for(let [k,m] of r.portalLights)m.color.set(k===t.light?[0xff2010,0xffb918,0x37ff88][k]:[0x450f15,0x372816,0x0f321e][k])
  if(r.rail){
    const {arms,lamps,train}=r.crossing
    for(let [side,g] of arms)g.rotation.z=(1-t.railArm)*side*1.49
    for(let [id,m] of lamps)m.color.set(t.railClosed&&Math.floor(sim.time*2.4)%2===id?0xff210c:0x471916)
    train.visible=t.trainPos> -180&&t.trainPos<350
    if(train.visible)train.position.x=t.trainPos
  }
}
function label(parent,txt,x,y,z,w,h,fill='#fffbe8',ink='#12181b'){
  const c=surface(768,150)
  c.fillStyle=fill;c.fillRect(0,0,768,150)
  c.font='bold 107px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.fillText(txt,384,81,705)
  return panel(parent,solid(0xffffff,{map:texture(c,false)}),x,y,z,w,h)
}
function tunnel(scene,B,r,sign){
  const {a,b,line}=r.tunnel
  const entry=r.get(a),exit=r.get(b)
  const lights=solid(0xfff6cc)
  sign(284,-4.96,'tunnel','',1.55)
  sign(348,-5.19,'lamps','',1.9,1.29,2.12)
  const atLine=r.get(line)
  B.cube(0xfaf8ee,atLine.x-1.82,atLine.y+.034,atLine.z,3.6,.02,.3)
  r.portalLights=[]
  const dark=lit(0x192127)
  for(let d of [-1,1]){
    const p=r.at(line+4,d*4.85),g=group(scene,p.x,p.y,p.z)
    box(g,dark,0,2.04,0,.145,4.08,.155)
    box(g,lit(0xefeee5),0,3.47,0,.893,2.07,.12)
    box(g,dark,0,3.47,.096,.798,1.97,.25)
    for(let k=0;k<3;k++){
      const m=solid(0x030505)
      mesh(g,new T.CircleGeometry(.25,32),m,0,4.09-.615*k,.227)
      box(g,dark,0,4.37-.615*k,.276,.61,.026,.32)
      r.portalLights.push([k,m])
    }
    if(d===-1)label(g,'STOP HERE',0,1.95,.12,1.46,.39)
  }
  const grain=noiseTexture()
  // Fixed tunnel luminaires and a moving pool of light accompany the driver's camera.
  const lining=new T.ShaderMaterial({
    uniforms:{grain:{value:grain},startZ:{value:entry.z},lengthM:{value:b-a},mid:{value:entry.x}},
    side:T.DoubleSide,
    vertexShader:`varying vec3 pos; varying vec3 nor; varying vec2 st;
      void main(){pos=position;nor=normal;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D grain;uniform float startZ,lengthM,mid;
    varying vec3 pos; varying vec3 nor; varying vec2 st;
    float n(vec2 p){return texture2D(grain,p/512.).r;}
    void main(){
      float s=startZ-pos.z;
      float edge=min(s,lengthM-s);
      float x=pos.x-mid;
      vec3 dir=pos-cameraPosition;
      float d=length(dir);
      float rock=.48*n(st*2.6)+.22*n(st*8.)+.15*n(st*16.)+.1*n(st*39.)+.05*n(st*113.);
      float stripe=abs(mod(s+10.,20.)-10.);
      float lamp=1./(1.+.13*stripe*stripe);
      float beam=smoothstep(0.,3.,-dir.z)*(1.-smoothstep(12.,60.,d))*(1.-smoothstep(.4,2.2,dir.y));
      float mouth=1.-smoothstep(-2.,24.,edge);
      float side=abs(normalize(nor).x);
      vec3 hue=vec3(.57,.54,.48)*(.23+rock)*(.62+.38*side);
      if(st.y<0.)hue=vec3(.40,.41,.43)*(.55+.50*rock+.14*n(st*94.));
      vec3 col=hue*(.26+vec3(.95,.75,.56)*lamp+vec3(.53,.605,.76)*beam+.75*mouth);
      gl_FragColor=vec4(mix(col,vec3(.18,.207,.23),1.-exp(-.00165*d)),1.);
    }`
  })
  const arc=(i,rad)=>{
    if(i===0||i===26)return [(i===0?-1:1)*rad,-.11]
    const th=(i-1)*PI/24
    return [-Math.cos(th)*rad,2.55+Math.sin(th)*rad]
  }
  for(let base=a;base<b;base+=60){
    let len=Math.min(60,b-base)
    mesh(scene,grid(26,len,(i,j)=>{
      let s=base+j,u=s-a,v=i*.55,pt=r.get(s)
      let rough=step(2,15,Math.min(u,b-s))*(.41*noise(i,1.1*s)+.37*noise(i*.33,s*.37))
      const [dx,dy]=arc(i,3.18+rough)
      return {x:pt.x+dx,y:pt.y+dy,z:pt.z,u,v:i===0?.012:v+2.31}
    }),lining)
    mesh(scene,grid(1,len,(i,j)=>{
      let p=r.at(base+j,7.6*(i-.5))
      return {x:p.x,y:p.y+.014,z:p.z,u:base+j-a,v:-.5-i*7.6}
    }),lining)
  }
  const flood=solid(0xffffd2)
  for(let s=a;s<=b;s+=5){
    const p=r.get(s)
    if((s-a)%20===0){
      B.cube(0x373638,p.x,p.y+5.38,p.z,.73,.27,1.86)
      B.cube(0xfff1bb,p.x,p.y+5.229,p.z,.62,.076,1.67,0,0,0,flood,false)
    }
    for(let d of [-1,1]){
      B.cube(0x514f4b,p.x+3.094*d,p.y+.105,p.z,.46,.255,5.14,0,p.grade)
      B.cube(0x4b4b48,p.x+d*3.08,p.y+2.37,p.z,.12,.141,5.12,0,p.grade)
      B.cube(d<0?0xff5438:0xffecb2,p.x+d*3.015,p.y+.68,p.z,.166,.114,.148,0,0,0,lights,false)
    }
  }
  for(let [p,dir] of [[entry,1],[exit,-1]]){
    // The rock face follows a U-shaped portal, rising behind the concrete rim.
    const rock=lit(0xffffff,{side:T.DoubleSide,vertexColors:true,flatShading:true})
    const concrete=lit(0xaaa9a0,{side:T.DoubleSide})
    const edge=(i,j)=>{
      let t=j/44
      let noise0=noise(i*.47,j*.3),noise1=noise(i*.21,j*.13)
      let scale=3.9+t*(189+45*noise0)
      let [x,y]=arc(i,scale)
      if(i===0||i===26)y=-1
      if(i===1||i===25)y=2.55
      if(i>=2&&i<=24)y+=t*(16+137*noise1)
      let z=t*(77+56*noise0+37*noise1)+.04
      return {x:p.x+x,y:p.y+y,z:p.z-dir*z,col:color(0x888783).multiplyScalar(.45+.69*noise1+.38*noise0)}
    }
    mesh(scene,grid(26,44,edge),rock)
    mesh(scene,grid(26,1,(i,j)=>{
      let [dx,dy]=arc(i,3.15+.96*j)
      return {x:p.x+dx,y:p.y+dy,z:p.z+.12*dir}
    }),concrete)
    for(let i=0;i<3;i++){
      let z=p.z+dir*(.1+i*3.99)
      B.cube(0xbbbcb3,p.x,p.y+6.06,z,8.55,.68,4.01)
      for(let d of [-1,1])B.cube(0xaaa99f,p.x+d*3.77,p.y+2.84,z,.7,5.85,1.15)
    }
    for(let d of [-1,1]){
      B.cube(0xd7c656,p.x+d*3.77,p.y+1.25,p.z+dir*8.74,.69,2.5,.14)
      for(let i=0;i<5;i++)B.cube(0x252829,p.x+d*3.77,p.y+.24+i*.495,p.z+dir*8.83,.68,.224,.13)
    }
    if(dir===1){
      label(scene,'HOMER TUNNEL',p.x,p.y+6.096,p.z+10.105,4.31,.596,'#134c3e','#ffffff')
      for(let side of [-1,1]){
        const h=group(scene,p.x+side*2.76,p.y+5.42,p.z+9.88)
        box(h,dark,0,0,0,.86,.4,.12)
        box(h,flood,0,.006,.067,.68,.147,.008)
      }
    }
  }
}

function crossing(scene,B,r,sign){
  const {at,line}=r.rail,p=r.get(at),height=p.y
  sign(at-141,-4.93,'rail','',1.68)
  sign(at-9.7,-5.21,'railStop','',1.35,1.05,1.46)
  const base=group(scene,p.x,height,p.z)
  base.rotation.y=-p.h
  const lamps=[],arms=[]
  const black=lit(0x24272c),cream=lit(0xf9f7e9),red=lit(0xe24026)
  const train=group(base)
  r.crossing={lamps,arms,train}
  for(let side of [-1,1]){
    let g=group(base,-side*4.49,0,side*5.8)
    if(side<0)g.rotation.y=PI
    box(g,lit(0x919ca1),0,2.42,0,.145,4.84,.139)
    box(g,black,0,2.96,.08,1.48,.2,.186)
    box(g,black,0,4.82,0,.28,.31,.26)
    for(let j=0;j<2;j++){
      let dx=j?.44:-.44
      mesh(g,new T.CircleGeometry(.427,26),black,dx,2.93,.189)
      const m=solid(0x441313)
      mesh(g,new T.CircleGeometry(.293,26),m,dx,2.93,.203)
      box(g,black,dx,3.263,.346,.63,.068,.376)
      lamps.push([j,m])
    }
    for(let d of [-1,1]){
      let k=group(g,0,4.04,.195+d*.013);k.rotation.z=d*.51
      box(k,cream,0,0,-.022,2.65,.368,.024)
      const plate=label(k,d===1?'RAIL     WAY':'CROSS      ING',0,0,.002,2.59,.364)
      for(let v of [-1,1])box(k,red,1.25*v,0,.009,.137,.363,.033)
    }
    box(g,lit(0xc4c6ba),0,.72,.47,.624,1.48,.614)
    const arm=group(g,0,1.294,.81)
    arms.push([1,arm])
    box(arm,cream,2.1,0,0,4.56,.172,.12)
    for(let i=0;i<5;i++)box(arm,red,.52+i*.846,0,0,.41,.175,.125)
    box(arm,black,-.238,0,0,.633,.33,.33)
    box(base,lit(0xfbf8ee),-1.8*side,.035,side*(at-line),3.59,.022,.313)
  }
  const steel=lit(0x93969b),timber=lit(0x55483b)
  for(let d of [-1,1]){
    box(base,steel,0,.052,d*.558,391,.065,.082)
    box(base,timber,0,.026,d*1.23,8.72,.03,1.08)
    for(let j=5;j<196;j++)B.cube(0x554c43,p.x+j*d*p.c,height-.012,p.z+j*d*p.s,.29,.098,2.36,p.h)
  }
  box(base,lit(0x61564b),0,.034,0,8.8,.035,.842)
  // Side-on diesel locomotive followed by seven coaches, with no external assets.
  const cars=new Batch(train)
  const luminous=solid(0xffeb99)
  const cube=(...args)=>cars.cube(...args)
  for(let i=0;i<8;i++){
    const x=-i*18-8.84,engine=i===0
    cube(0x292c2e,x,.88,0,17.67,.587,2.55)
    cube(0x324959,x,2.335,0,17.21,2.55,2.83)
    cube(0xcdced2,x,3.714,0,17.23,.25,2.85)
    cube(0x787e7f,x,3.954,0,16.98,.27,2.22)
    if(engine){
      cube(0xd39d43,x+6.43,2.46,0,4.45,2.99,2.94)
      cube(0x344653,x+8.71,2.997,0,.139,1.115,2.574)
      cube(0xdc8c36,x+8.86,1.681,0,.453,1.2,2.82)
      cube(0xdc8c36,x-6.52,2.35,0,4.07,2.45,2.88)
    }
    for(let d of [-1,1]){
      cube(0x1c2c34,x+d*5.29,.61,0,3.46,.859,2.43)
      cube(0xbdbdb7,x,1.52,d*1.423,17.1,.244,.05)
      cube(engine?0xeb9f42:0x61bdd1,x,1.893,d*1.423,17.1,.195,.05)
      if(engine){
        cube(0x242f39,x+6.577,2.938,d*1.481,2.47,1.123,.056)
        cube(0xfff2d3,x+9.12,1.942,d*.84,.046,.28,.297,0,0,0,luminous,false)
        for(let k=0;k<19;k++)cube(0x172d38,x-5.95+k*.502,2.835,d*1.456,.278,1.13,.04)
      }else{
        cube(0x142331,x,2.77,d*1.437,17.2,1.21,.046)
        for(let k=0;k<10;k++){
          cube(k%3===0?0x496877:0x395566,x-7.43+k*1.65,2.745,d*1.475,1.385,.942,.042)
          cube(0xa2b5b8,x-7.43+k*1.65,3.123,d*1.498,1.34,.103,.03)
        }
        cube(0xd1d5d4,x+7.864,2.309,d*1.489,1.22,2.492,.062)
        cube(0x203948,x+7.864,2.858,d*1.525,.78,.98,.036)
      }
      for(let q of [-1,1])for(let f of [-1,1]){
        cars.put('cylinder',0x1b2025,x+q*5.32+f,.525,d*1.17,.922,.37,.922,0,PI/2)
        cars.put('cylinder',0x606163,x+q*5.32+f,.525,d*1.37,.422,.1,.422,0,PI/2)
      }
    }
  }
  cars.flush()
}
