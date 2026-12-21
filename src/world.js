import {T,Batch,disposeTree,color} from './graphics.js'
import {eyeX,eyeY,eyeZ,restPitch} from './driver-view.js'
import {PI,clamp,step} from './roads.js'
import {landscape,terrain} from './landscape.js'
import {scenery} from './scenery.js'
import {highways} from './highway.js'
import {CarViews} from './vehicles.js'
import {cockpit,updateCockpit} from './cockpit.js'
import {createMirrorBody,placeMirrorBody,placeMirrorCamera} from './mirrors.js'
import {updateSpecial} from './special.js'

export class World{
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
    const renderer=this.renderer
    renderer.autoClear=false
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.info.autoReset=false
    this.cam=new T.PerspectiveCamera(60,16/9,.31,16000)
    this.cab=cockpit()
    this.mirrorBody=createMirrorBody()
    this.ray=new T.Raycaster()
    this.quality=1;this.createLights()
    this.resize()
  }
  createLights(){
    const key=new T.DirectionalLight(0xfff6df,2.05)
    key.castShadow=true
    const sh=key.shadow
    sh.mapSize.set(2048,2048)
    Object.assign(sh.camera,{near:1,far:325,left:-63,right:63,top:63,bottom:-63})
    sh.camera.updateProjectionMatrix()
    sh.bias=-.00026;sh.normalBias=.031
    this.key=key;this.skyLight=new T.HemisphereLight(0xe2f2ff,0xbbaf98,1.72)
  }
  load(r){
    if(this.scene){
      this.scene.remove(this.key,this.key.target,this.skyLight,this.mirrorBody)
      disposeTree(this.scene);this.env.tex.dispose()
    }
    const scene=this.scene=new T.Scene()
    scene.background=color(0xd9eaf4)
    scene.fog=new T.FogExp2(0xd1e4f4,.00061)
    scene.add(this.key,this.key.target,this.skyLight,this.mirrorBody)
    this.env=landscape(scene,r)
    terrain(scene,r)
    let B=new Batch(scene)
    this.road=highways(scene,B,r)
    scenery(scene,B,r);B.flush()
    this.traffic=new CarViews(scene,r)
    this.r=r;this.frame=0
  }
  resize(){
    let w=window.innerWidth,h=window.innerHeight
    const ratio=Math.min(devicePixelRatio||1,1.7,Math.sqrt(2490000/(w*h)))*this.quality
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w,h,false)
    for(let cam of [this.cam,this.cab.eye]){
      cam.aspect=w/h
      cam.fov=clamp(60+(1.56-w/h)*17,60,78)
      cam.updateProjectionMatrix()
    }
    this.frame=0
  }
  mirrorAt(x,y){
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.cab.eye)
    for(let [unit,side] of [[this.cab.rear,0],[this.cab.wing,1],[this.cab.leftWing,-1]]){
      if(this.ray.intersectObject(unit.glass,false).length)return side
    }
    return null
  }
  draw(sim,opts){
    const {car:c,time,loc:{s}}=sim,{scene,renderer,cab,cam,env,frame}=this
    let {rain,gold,clock}=env.uniforms,w=opts.weather
    rain.value=+(w===2);gold.value=+(w===1);clock.value=time
    this.key.intensity=[2.25,2.46,.56][w]
    this.key.color.set([0xfff3da,0xffb96c,0xe5f4ff][w])
    this.skyLight.intensity=[1.63,1.34,1.97][w]
    this.skyLight.color.set([0xe2eeff,0xffdfd1,0xc3d9f2][w])
    this.road.specular.set(w===2?0x777d85:0x090907)
    this.road.shininess=w===2?47:15
    this.road.color.set(w===2?0xa2afbf:0xf1f6ff)
    scene.fog.color.set([0xc4dbe7,0xe7b887,0x9badbd][w])
    scene.fog.density=[.00069,.00091,.00355][w]
    this.traffic.update(sim.traffic,sim.rear)
    updateSpecial(this.r,sim)
    const heading=c.h,cs=Math.cos(heading),sn=Math.sin(heading)
    const head=clamp(c.look,-3,3)
    const basePitch=restPitch(opts.seat)+c.pitchOffset
    const lift=(.002*Math.sin(time*13)+(sim.r.gravel(s)?.004*Math.sin(37*time)+.0025*Math.sin(53*time):0))*Math.min(1,Math.abs(c.v)/16)
    const x=eyeX(head),y=eyeY(opts.seat)+lift,z=eyeZ
    cab.eye.position.set(x,y,z)
    cab.eye.rotation.set(basePitch,-head,0,'YXZ')
    cam.position.set(c.x+cs*x-sn*z,c.y+y,c.z+sn*x+cs*z)
    const grade=Math.atan(c.grade)*Math.cos(head+heading-sim.loc.p.h)
    cam.rotation.set(basePitch+grade+c.tilt,-heading-head,c.roll,'YXZ')
    const focus=this.r.get(s+28)
    const sx=Math.round(focus.x),sy=Math.round(focus.y),sz=Math.round(focus.z)
    this.key.target.position.set(sx,sy,sz)
    this.key.position.set(sx+104,sy+(w===1?51:124),sz-44)
    env.sky.position.copy(cam.position)
    updateCockpit(cab,sim,opts,frame)
    if(this.r.tunnel){
      const {a,b}=this.r.tunnel
      const dim=step(a-13,a+10,s)*step(b+11,b-12,s)
      const lamp=(1+Math.cos((s-a)*PI*.1))**4/16
      cab.hemi.intensity*=1-(.845-.14*lamp)*dim
      cab.key.intensity*=1-(.89-.20*lamp)*dim
    }
    renderer.info.reset()
    placeMirrorBody(this.mirrorBody,c,sim.loc.p.h,lift)
    const dip=!!(c.gear<0&&sim.r.atPark?.(s)?.reverse)
    const renderMirror=unit=>{
      placeMirrorCamera(this.mirrorBody,unit.cam,unit.mount,dip)
      renderer.setRenderTarget(unit.target)
      renderer.clear()
      env.sky.scale.setScalar(.085)
      renderer.render(scene,unit.cam)
    }
    if(!frame||frame%3===0||sim.review.focus===0||sim.rear.risk===2)renderMirror(cab.rear)
    if(!frame||frame%4===2||sim.review.focus===1)renderMirror(cab.wing)
    const leftVisible=head<-.14||cab.eye.aspect>2.55
    if(!frame||dip!==this.lastDip||leftVisible&&!this.leftVisible||(leftVisible||c.gear<0)&&frame%4===1||sim.review.focus===-1)renderMirror(cab.leftWing)
    this.leftVisible=leftVisible
    this.lastDip=dip
    env.sky.scale.setScalar(1)
    renderer.setRenderTarget(null)
    renderer.shadowMap.needsUpdate=frame%3===0
    renderer.clear()
    renderer.render(scene,cam)
    renderer.clearDepth()
    renderer.render(cab.scene,cab.eye)
    this.frame++
  }
}
