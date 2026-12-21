import {T,vec,mesh,group,box,panel,grid,lit,solid,shine,grit,texture} from './graphics.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {instrument,speedPanel,mapPanel} from './instruments.js'
import {PI,clamp} from './roads.js'
import {mirrorMounts} from './mirrors.js'

function rounded(parent,m,x,y,z,w,h,d,r=.006){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
}
function bar(g,m,a,b,r,segments=10){
  const p=vec(...a),q=vec(...b),v=q.clone().sub(p)
  let t=mesh(g,new T.CylinderGeometry(r,r,v.length(),segments),m)
  t.position.copy(p.addScaledVector(v,.5))
  t.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());return t
}
function torus(g,m,x,y,z,r,t,arc=2*PI){
  return mesh(g,new T.TorusGeometry(r,t,12,92,arc),m,x,y,z)
}
function trim(g,m,x,y,z,w,h){
  rounded(g,m,x,y,z,w,h,.027,.012)
}
function mirror(scene,mount){
  const {x,y,z,w,h,fov,turn}=mount
  let g=group(scene,x,y,z)
  g.rotation.y=turn
  rounded(g,shine(0x15191d),0,0,-.008,w+.019,h+.021,.034,.015)
  rounded(g,shine(0x424648),0,0,.006,w+.008,h+.009,.008,.006)
  const pixels=mount.side?202:224
  const target=new T.WebGLRenderTarget(Math.round(pixels*w/h),pixels,{minFilter:T.LinearFilter})
  target.texture.colorSpace=T.SRGBColorSpace
  const geo=new T.PlaneGeometry(w,h)
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
  const glass=mesh(g,geo,solid(0xe2edf3,{map:target.texture}),0,0,.011)
  return {target,glass,mount,cam:new T.PerspectiveCamera(fov,w/h,.3,1100)}
}
export function cockpit(){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(60,16/9,.025,4)
  const hemi=new T.HemisphereLight(0xfffaff,0x575861,1.32)
  const key=new T.DirectionalLight(0xfff1d5,1.78)
  key.position.set(1.7,4,-1.8);scene.add(hemi,key)
  const leather=texture(grit(23,157,255));leather.colorSpace=T.NoColorSpace;leather.repeat.set(6,3)
  const charcoal=shine(0x24272a,12,0x292d31,{bumpMap:leather,bumpScale:.0009})
  const jet=shine(0x101419,22,0x1a1d22),ink=lit(0x0b0e10),titanium=shine(0x73777a,30,0xc0c4c7)
  const satin=shine(0x4f5355,28,0x616569),rubber=shine(0x16191b,12,0x232729,{bumpMap:leather,bumpScale:.0012})
  const trimMat=shine(0x74604d,51,0x93896e),stitch=lit(0x8c857a),led=solid(0xa1e3dd)
  const glass=solid(0x10151a)
  // Hood, door and stitched dashboard. Units here are the same metres as the outside world.
  rounded(scene,shine(0x253745),0,.794,-1.434,1.87,.093,1.18,.046).rotation.x=-.125
  rounded(scene,jet,0,.763,-.826,1.863,.359,.685,.115)
  rounded(scene,charcoal,0,.881,-.805,1.826,.172,.666,.067)
  rounded(scene,ink,0,.702,-.609,1.898,.358,.496,.071)
  rounded(scene,ink,0,.929,-.942,1.637,.079,.20,.033)
  rounded(scene,trimMat,0,.795,-.446,1.826,.058,.077,.022)
  rounded(scene,titanium,0,.828,-.446,1.84,.007,.077,.003)
  rounded(scene,jet,0,.872,-.463,1.78,.072,.065,.006)
  for(let i=-2;i<=2;i++)rounded(scene,satin,0,.868+i*.012,-.431,1.717,.003,.035,.001)
  for(let x of [-.76,-.37,.73]){
    let p=group(scene,x,.876,-.427)
    trim(p,titanium,0,0,0,.139,.07);trim(p,ink,0,0,.003,.129,.06)
    for(let j=-2;j<=2;j++)box(p,satin,0,j*.011,.021,.12,.003,.015)
    box(p,titanium,0,0,.03,.037,.009,.018)
  }
  for(let i=-1;i<=1;i+=2){
    let side=group(scene,.932*i,.746,.125)
    rounded(side,charcoal,0,0,0,.208,.442,1.96,.061)
    rounded(side,jet,0,.209,0,.152,.046,1.96,.018)
    rounded(side,titanium,-.085*i,.117,0,.026,.016,1.976,.005)
    rounded(side,trimMat,-.083*i,.07,0,.036,.079,1.974,.011)
    rounded(side,jet,-.099*i,.067,.033,.048,.082,.235,.016)
    rounded(side,satin,-.131*i,.065,.033,.024,.024,.165,.01)
    // A-pillar with an inner soft trim and a fine rubber seal.
    let top=[.86*i,1.671,-.19],bottom=[.922*i,.935,-.911]
    bar(scene,ink,top,bottom,.041)
    bar(scene,charcoal,[.86*i,1.666,-.174],[.923*i,.925,-.888],.034)
    bar(scene,satin,[.841*i,1.661,-.203],[.9*i,.921,-.909],.005)
    rounded(scene,ink,.912*i,.996,-.779,.105,.126,.252,.043)
  }
  rounded(scene,jet,0,1.685,.003,1.949,.113,1.005,.047)
  const rear=mirror(scene,mirrorMounts.rear)
  bar(scene,jet,[.119,1.49,-.631],[.119,1.621,-.531],.017)
  box(scene,led,.203,1.453,-.61,.011,.0018,.002)
  const wing=mirror(scene,mirrorMounts.wing)
  // Keep the supports behind the housing rather than across the glass.
  bar(scene,jet,[.895,.98,-.735],[1.027,1.019,-.629],.024)
  const leftWing=mirror(scene,mirrorMounts.leftWing)
  bar(scene,jet,[-.9,.98,-.756],[-1.031,1.012,-.653],.024)
  // Raised binnacle, instrument panel and the centre map.
  const speed=instrument(900,320),gps=instrument(672,392)
  const cluster=group(scene,.385,.955,-.441)
  cluster.rotation.x=-.28
  rounded(cluster,charcoal,0,.005,-.093,.425,.183,.235,.047)
  rounded(cluster,ink,0,.006,.026,.397,.148,.035,.019)
  rounded(cluster,titanium,0,0,.044,.377,.141,.014,.012)
  rounded(cluster,ink,0,0,.049,.372,.135,.01,.011)
  panel(cluster,solid(0xffffff,{map:speed.tex}),0,0,.055,.352,.126)
  const nav=group(scene,.048,.982,-.322)
  nav.rotation.set(-.32,.364,0,'YXZ')
  nav.scale.setScalar(.69)
  rounded(nav,satin,0,0,0,.379,.229,.037,.022)
  rounded(nav,jet,0,0,.007,.374,.225,.037,.019)
  panel(nav,solid(0xffffff,{map:gps.tex}),0,0,.026,.344,.198)
  rounded(nav,ink,0,-.144,-.015,.298,.066,.103,.012)
  for(let i=-3;i<=3;i++){
    rounded(nav,charcoal,.041*i,-.138,.032,.036,.035,.013,.004)
    box(nav,i===0?solid(0xef5236):led,.041*i,-.138,.04,.009,.002,.002)
  }
  // Leather wheel and trim rotate around the tilted steering column.
  const column=group(scene,.385,.889,-.339)
  column.rotation.x=-.384
  const wheel=group(column)
  rounded(column,jet,0,-.036,-.079,.163,.164,.169,.036)
  for(let d of [-1,1]){
    bar(column,jet,[.042*d,-.009,-.087],[.237*d,.034,-.108],.011)
    rounded(column,charcoal,.223*d,.031,-.104,.075,.025,.033,.011)
    for(let i=-1;i<=1;i++)box(column,lit(0xe8eaea),.213*d+i*.007,.032,-.086,.002,.008,.001)
  }
  torus(wheel,rubber,0,0,0,.187,.0188)
  torus(wheel,jet,0,0,.011,.172,.0035)
  torus(wheel,stitch,0,0,.013,.174,.00085)
  torus(wheel,trimMat,0,0,.015,.187,.0046,.081).rotation.z=PI*.5-.0405
  let ring=torus(wheel,stitch,0,0,.017,.186,.0013,.081);ring.rotation.z=PI/2-.0405
  for(let side of [-1,1]){
    const spoke=group(wheel,.125*side,-.008,0)
    spoke.rotation.z=side*.154
    rounded(spoke,satin,0,-.006,0,.121,.061,.027,.014)
    rounded(spoke,charcoal,.001,.002,.007,.121,.052,.032,.014)
    rounded(spoke,jet,0,.003,.023,.067,.039,.011,.006)
    for(let i=0;i<=2;i++)for(let j=-1;j<=1;j+=2){
      rounded(spoke,rubber,.021*(i-1),.003+j*.009,.029,.019,.015,.005,.002)
      box(spoke,solid(0xbdc7ce),.021*(i-1),.003+j*.009,.032,.005,.0013,.001)
    }
    rounded(wheel,titanium,.035*side,-.119,0,.016,.131,.022,.007).rotation.z=-.22*side
  }
  rounded(wheel,rubber,0,-.034,.016,.148,.116,.063,.035)
  torus(wheel,titanium,0,-.006,.05,.029,.002)
  bar(wheel,titanium,[-.018,-.015,.051],[-.003,.008,.051],.002)
  bar(wheel,titanium,[-.003,.008,.051],[.012,-.015,.051],.002)
  bar(wheel,titanium,[.002,-.005,.051],[.012,.002,.051],.002)
  bar(wheel,titanium,[.012,.002,.051],[.02,-.015,.051],.002)
  const wipers=[]
  for(let side of [-1,1]){
    const g=group(scene,side*.386,.97,-1.055)
    g.rotation.order='XYZ'
    g.rotation.x=.81
    const arm=group(g);wipers.push(arm)
    bar(arm,jet,[0,0,0],[-.348,.045,.008],.007)
    rounded(arm,ink,-.378,.054,.007,.632,.019,.021,.007)
  }
  return {scene,eye,rear,wing,leftWing,hemi,key,cluster,wheel,gps,speed,wipers}
}
export function updateCockpit(cab,sim,opts,frame){
  const c=sim.car
  cab.wheel.rotation.z=-c.wheel*10.4
  cab.hemi.intensity=[1.43,1.26,1.31][opts.weather]
  cab.key.intensity=[1.67,2.21,.76][opts.weather]
  cab.key.color.set([0xfff6e6,0xffbc80,0xbac6df][opts.weather])
  const t=opts.weather===2&&!sim.roof()?(sim.time%1.58)/1.58:0
  for(let arm of cab.wipers)arm.rotation.z=-.99*(1-Math.cos(2*PI*t))
  if(frame%2===0||!frame){
    speedPanel(cab.speed.ctx,sim);cab.speed.tex.needsUpdate=true
  }
  if(frame%4===0||!frame){
    mapPanel(cab.gps.ctx,sim);cab.gps.tex.needsUpdate=true
  }
}
