import {T,group,box,mesh,geometry,lit,shine,solid,surface,texture,disposeTree} from './graphics.js'
import {PI} from './roads.js'
const paints=[0xcfcfc7,0x943934,0x236283,0xe6e4d7,0x3e4951,0xe3a43e]
function shell(g,m,rings){
  let pos=[],idx=[]
  const n=8
  rings.forEach(([z,w,y,t],i)=>{
    let s=y+(t-y)*.44
    pos.push(-w*.86,y,z,w*.86,y,z,w,s,z,w,t-.045,z,w*.88,t,z,-w*.88,t,z,-w,t-.045,z,-w,s,z)
    if(i)for(let j=0;j<n;j++){
      const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
      idx.push(a,a+n,b,b,a+n,b+n)
    }
  })
  for(let k=1;k<n-1;k++){
    let f=(rings.length-1)*n
    idx.push(0,k+1,k,f,f+k,f+k+1)
  }
  mesh(g,geometry(pos,idx),m)
}
function createCar(parent,idx){
  let g=group(parent),paint=shine(paints[idx],42,0x7c868d,{side:T.DoubleSide})
  const glass=shine(0x233648,52,0x96aebc,{side:T.DoubleSide}),dark=lit(0x15191c),trim=lit(0x858884)
  const lamps=solid(0xfff1cc),tail=solid(0xa8201a)
  g.userData.indicators=[]
  const van=idx===3,suv=idx===2||idx===4,w=van?1.015:.885,l=van?2.68:2.1
  const top=van?2.74:suv?1.74:1.46
  if(van){
    box(g,paint,0,1.48,.435,2.04,2.53,4.48)
    box(g,paint,0,.66,-2.22,1.94,.88,.98)
    box(g,paint,0,2.29,-1.93,2.04,.66,1.05)
    box(g,glass,0,1.53,-2.17,1.87,.92,.1).rotation.x=.31
    box(g,glass,0,1.56,2.682,1.51,.64,.02)
    for(let d of [-1,1]){
      box(g,glass,d*1.033,1.66,.49,.04,.74,2.26)
      box(g,glass,d*.96,1.50,-1.88,.038,.79,.91)
      box(g,paint,d*.972,1.55,-2.17,.084,.92,.087).rotation.x=.31
      box(g,paint,d*.94,1.28,-1.65,.11,1.48,1.21)
      box(g,lit(0x48999a),d*1.036,.9,.44,.032,.25,4.4)
    }
  }else{
    shell(g,paint,[[-l,.76,.21,.747],[-1.83,w,.17,.84],[-.91,w,.18,.948],[.96,w,.17,.976],[1.81,w,.20,.954],[l,.79,.27,.92]])
    shell(g,glass,[[-1.04,.84,.888,.948],[-.46,.751,.891,top-.049],[.65,.743,.91,top-.01],[suv?1.62:1.24,.75,.93,top-.052],[suv?1.88:1.64,.826,.86,.988]])
    box(g,paint,0,top-.04,suv?.59:.39,1.42,.078,suv?2.12:1.63)
    for(let d of [-1,1]){
      box(g,dark,d*.785,1.16,.51,.091,top-.9,.115)
      box(g,paint,d*.771,(top+.91)/2,-.742,.07,Math.hypot(top-.92,.56),.09).rotation.x=Math.atan2(.56,top-.92)
      box(g,paint,d*.782,(top+.91)/2,suv?1.76:1.44,.14,top-.81,.19).rotation.x=-.52
      for(let z of [.15,1.14])box(g,trim,d*.891,.841,z,.031,.036,.18)
    }
  }
  for(let side of [-1,1]){
    box(g,dark,0,.31,side*l,1.57,.167,.074)
    box(g,solid(0xe4e4dd),0,.434,side*(l+.052),.426,.133,.024)
    for(let d of [-1,1]){
      let wheel=mesh(g,new T.CylinderGeometry(.335,.335,.211,20),dark,d*(w-.087),.336,side*l*.644)
      wheel.rotation.z=PI/2
      mesh(g,new T.CylinderGeometry(.20,.20,.235,16),trim,wheel.position.x,.336,wheel.position.z).rotation.z=PI/2
      mesh(g,new T.CylinderGeometry(.076,.076,.246,10),dark,wheel.position.x,.336,wheel.position.z).rotation.z=PI/2
    }
  }
  box(g,dark,0,.615,-l-.036,.851,.224,.068)
  if(idx===5){
    for(let j=0;j<3;j++)box(g,trim,0,.548+.066*j,-l-.077,.788,.012,.008)
    for(let s of [-1,1]){
      box(g,dark,.58*s,.378,-l-.05,.281,.088,.044)
      box(g,lamps,.57*s,.379,-l-.075,.16,.044,.028)
      box(g,lamps,.76*s,.725,-l-.059,.043,.13,.031)
    }
  }
  for(let d of [-1,1]){
    box(g,lamps,d*.598,.668,-l-.04,.369,.145,.042)
    box(g,tail,d*.585,.672,l+.03,.386,.162,.041)
    const indicator=solid(0x965124)
    g.userData.indicators.push(indicator)
    for(let end of [-1,1])box(g,indicator,d*.777,.65,end*(l+.073),.122,.115,.036)
    box(g,indicator,d*(w+.013),.736,-l+.5,.022,.065,.129)
    box(g,dark,d*(w+.07),van?1.34:1.07,van?-2.12:-.728,.195,.125,.131)
    box(g,paint,d*(w+.07),van?1.38:1.11,van?-2.144:-.747,.20,.081,.118)
  }
  g.traverse(o=>{if(o.isMesh)o.castShadow=true})
  let ctx=surface(64),grad=ctx.createRadialGradient(32,32,1,32,32,31)
  grad.addColorStop(0,'#050504df');grad.addColorStop(.65,'#05050493');grad.addColorStop(1,'#05050400')
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
  mesh(g,new T.PlaneGeometry(3.6,l*2.7),solid(0xffffff,{map:texture(ctx,false),transparent:true,depthWrite:false}),0,.045,0).rotation.x=-PI/2
  g.userData.tail=tail
  return g
}
function movingBody(parent,sheep){
  const g=group(parent)
  const cloth=lit(sheep?0xe9e7d9:0xe6ad29),skin=lit(sheep?0x42382b:0xab7051),dark=lit(0x26333e)
  function oval(col,x,y,z,w,h,d){
    let m=mesh(g,new T.IcosahedronGeometry(1,1),col,x,y,z)
    m.scale.set(w,h,d);return m
  }
  const limbs=[]
  if(sheep){
    oval(cloth,0,.616,0,.378,.396,.648)
    oval(skin,0,.69,-.548,.183,.246,.273).rotation.x=-.32
    oval(cloth,0,.878,-.528,.19,.14,.176)
    for(let side of [-1,1]){
      oval(skin,side*.19,.817,-.546,.113,.05,.066)
      for(let z of [-.337,.337]){
        const p=group(g,side*.149,.461,z)
        box(p,skin,0,-.211,0,.086,.441,.098)
        limbs.push(p)
      }
    }
  }else{
    oval(skin,0,1.596,0,.123,.168,.149)
    oval(dark,0,1.68,.012,.126,.105,.154)
    oval(cloth,0,1.121,0,.246,.374,.156)
    oval(dark,0,1.185,.121,.196,.311,.127)
    for(let side of [-1,1]){
      let g1=group(g,side*.114,.892,0)
      box(g1,dark,0,-.41,0,.154,.827,.164)
      box(g1,skin,0,-.819,-.053,.17,.103,.283)
      let arm=group(g,side*.228,1.37,0)
      box(arm,cloth,0,-.207,0,.114,.439,.145)
      box(arm,skin,0,-.508,0,.095,.193,.104)
      limbs.push(g1,arm)
    }
  }
  g.traverse(o=>{if(o.isMesh)o.castShadow=true})
  g.userData.limbs=limbs
  return g
}
export class CarViews{
  constructor(scene,route){
    this.root=group(scene);this.pool=[];this.animals=[];this.route=route
    if(route.airport){
      for(let side of [-1,1])for(let j=-13;j<13;j++){
        if((j*7+side)%5===0||Math.abs(j)%3===1)continue
        let car=createCar(this.root,(Math.abs(j*7+side))%5)
        car.position.set(side*7.47,12.03,2.97*(j+.5));car.rotation.y=PI/2*side
      }
    }
  }
  update(traffic,rear){
    const {cars,flock,walker,light}=traffic
    function move(g,q){
      g.visible=true;g.position.set(q.x,q.y+.033*Math.abs(Math.sin(q.phase)),q.z);g.rotation.y=-q.h
      g.userData.limbs.forEach((o,i)=>o.rotation.x=.39*Math.sin(q.phase+(i===0||i===3?0:PI)))
    }
    if(this.route.airport||this.route.journey){
      for(let {m,cross,k} of this.route.lamps||[]){
        const idx=cross?traffic.crossLight:light
        m.color.set(k===idx?[0xff2222,0xffaf18,0x48ff74][k]:[0x45161a,0x35260f,0x07301f][k])
      }
      if(walker){
        this.ped??=movingBody(this.root,false);move(this.ped,walker)
      }else if(this.ped)this.ped.visible=false
    }
    for(let m of this.animals)m.visible=false
    flock.forEach((q,i)=>{
      this.animals[i]??=movingBody(this.root,true)
      move(this.animals[i],q)
    })
    for(let m of this.pool)m.visible=false
    for(let c of rear?.enabled?[...cars,rear]:cars){
      let q=this.pool.find(o=>!o.visible&&o.userData.type===c.kind)
      if(!q){q=createCar(this.root,c.kind);q.userData.type=c.kind;this.pool.push(q)}
      q.visible=true
      q.position.set(c.x,c.y+.027,c.z);q.rotation.set(Math.atan(c.grade),-c.h,0,'YXZ')
      q.userData.tail.color.set(c.brake?0xff2e19:0x861915)
      q.userData.indicators.forEach((mat,i)=>mat.color.set(c.signal===i*2-1&&c.flash?0xffbb22:0x955020))
    }
  }
}
