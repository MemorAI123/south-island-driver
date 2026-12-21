import {T,group,mesh,box,grid,color,shine,lit} from './graphics.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {PI,step,mix} from './roads.js'

export {mirrorMounts} from './driver-view.js'

function rounded(g,m,x,y,z,w,h,d,r){
  return mesh(g,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
}
function flankGeometry(g){
  const both={side:T.DoubleSide}
  const paint=shine(0xffffff,52,0x708799,{...both,vertexColors:true})
  const tint=shine(0xffffff,80,0x91a5b5,{...both,vertexColors:true})
  const dark=lit(0x111920,both),gasket=lit(0x06090d,both)
  const metal=shine(0xa5b4c0,60,0xe9f3fa,both),handle=shine(0x526f81,37,0xd8e4eb)
  // Cross-section of the doors, shoulder, waist trim and curved side glass.
  // The rear wheel opening rises into the lower panel.
  const section=[
    [.177,.814,0x101820],[.219,.849,0x19252e],[.26,.874,0x52636d],
    [.292,.881,0x23323b],[.64,.893,0x233541],[.72,.898,0x324857],
    [.79,.895,0x516978],[.87,.891,0x374e5f],[.89,.889,0x6a8495],
    [.923,.877,0x8ba0ad],[.95,.852,0x465665]
  ]
  const sidePoint=(z,i)=>{
    const [height,x,shade]=section[i]
    const arch=Math.sqrt(Math.max(0,.36**2-(z-1.37)**2))
    const bulge=step(.94,1.33,z)*step(1.76,1.5,z)
    const lift=.023*(z+.3)*step(.5,.94,height)
    return {x:x-.114*step(1.66,2.12,z)+bulge*.006,
      y:height+(arch>0&&i<4?(arch+.123)*(1-i/4):0)+lift,z,col:color(shade)}
  }
  mesh(g,grid(96,section.length-1,(i,j)=>sidePoint(mix(-.66,2.12,i/96),j)),paint)
  const windowPoint=(z,t)=>{
    const x=.839-.106*t-.093*step(1.46,2.02,z)
    return {x,y:.951+.023*(z+.3)+.63*t,z}
  }
  const belt=(mat,from,to,out)=>mesh(g,grid(32,1,(i,j)=>{
    const p=windowPoint(mix(-.67,1.94,i/32),j?to:from);p.x+=out;return p
  }),mat)
  belt(dark,-.015,.058,.011)
  belt(metal,.003,.019,.016)
  mesh(g,grid(40,7,(i,j)=>{
    const t=j/7,p=windowPoint(mix(-.63,1.84-.47*t,i/40),t)
    p.col=color(0x203141).lerp(color(0x91b4c6),.62*step(.01,.87,t)+.13*Math.cos(3*p.z+.9*t))
    return p
  }),tint)
  for(const [z,width,slope] of [[.365,.105,-.02],[1.34,.035,-.12],[1.82,.21,-.47]]){
    mesh(g,grid(1,8,(i,j)=>{
      const t=j/8,p=windowPoint(z+width*(i-.5)+slope*t,t);p.x+=.012;return p
    }),dark)
  }
  for(const z of [.365,1.39]){
    mesh(g,grid(1,6,(i,j)=>{
      const p=sidePoint(z+.011*i-.075*(1-j/6)**2,j+4)
      p.x+=.002;return p
    }),gasket)
  }
  for(const z of [.15,1.16]){
    const y=.821+.023*z
    rounded(g,gasket,.894,y,z,.019,.056,.213,.009)
    rounded(g,handle,.905,y,z,.032,.035,.211,.014)
    rounded(g,metal,.919,y+.009,z,.006,.009,.166,.0025)
  }
  mesh(g,new T.CylinderGeometry(.332,.332,.213,36),gasket,.778,.331,1.37).rotation.z=PI/2
  mesh(g,new T.CylinderGeometry(.218,.218,.015,32),metal,.881,.331,1.37).rotation.z=PI/2
}
function rearWindow(g){
  const frame=lit(0x37414a,{side:T.DoubleSide}),seal=lit(0x0b1015,{side:T.DoubleSide})
  const fabric=shine(0x273038,9,0x172330),piping=lit(0x414c55)
  // Form the rear aperture with a bowed header and raked C pillars.
  const pane=(u,v)=>{
    // Continue the trim past the opening without extrapolating the curve
    // of the window into the upper corners of the headliner.
    const bend=Math.min(1,u*u),t=Math.min(1,Math.max(0,v))
    const y=mix(1.008,1.423,v)-.044*bend*bend*t+.01*bend
    return {x:u*(mix(.789,.633,t)-.03*step(.75,1,t)),y,z:1.75-(y-1.22)*.52-.037*bend}
  }
  for(const side of [-1,1]){
    for(const [mat,start,end] of [[seal,1,1.026],[frame,1.026,1.56]]){
      mesh(g,grid(1,36,(i,j)=>pane(side*(i?end:start),(j-11)/16)),mat)
    }
    const x=side*.477
    rounded(g,fabric,x,.983,1.407,.28,.25,.142,.052)
    rounded(g,piping,x,.994,1.397,.283,.232,.11,.047)
    rounded(g,fabric,x,.995,1.384,.273,.222,.12,.045)
  }
  for(const [mat,start,end] of [[seal,1,1.023],[frame,1.023,1.58],[seal,0,-.043],[frame,-.043,-.68]]){
    mesh(g,grid(48,1,(i,j)=>pane(i/24-1,j?end:start)),mat)
  }
  box(g,frame,0,.972,1.683,1.84,.071,.365)
}
export function createMirrorBody(){
  const root=new T.Group(),right=group(root),back=group(root)
  flankGeometry(right)
  rearWindow(back)
  // Both sides share all their geometry and materials.
  const left=right.clone()
  left.scale.x=-1;root.add(left)
  for(const [i,part] of [left,back,right].entries()){
    part.traverse(o=>o.layers.set(1+i))
  }
  return root
}
export function placeMirrorBody(root,c,roadHeading,lift){
  root.position.set(c.x,c.y+lift,c.z)
  const pitch=Math.atan(c.grade)*Math.cos(c.h-roadHeading)+c.tilt
  root.rotation.set(pitch,-c.h,c.roll,'YXZ')
}
export function placeMirrorCamera(root,cam,mount,reverseParking){
  const {side,x,y,z}=mount
  cam.layers.set(0)
  cam.layers.enable(side+2)
  if(side)cam.position.set(x,y,z)
  else cam.position.set(0,1.28,.4) // virtual eye inside, looking through the rear glass
  cam.position.applyQuaternion(root.quaternion).add(root.position)
  // Allow the car's own flank to occupy a small strip along the inner edge
  // after the glass flips the image. The two mirrors have different fields of view.
  const yaw=side*(Math.atan(.68*cam.aspect*Math.tan(cam.fov*PI/360))-.066)
  const dip=side<0&&reverseParking ? .19 : .04
  cam.rotation.set(-dip,PI+yaw,0,'YXZ')
  cam.quaternion.premultiply(root.quaternion)
}
