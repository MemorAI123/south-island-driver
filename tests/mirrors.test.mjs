import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mirrorMounts,createMirrorBody,placeMirrorBody,placeMirrorCamera} from '../src/mirrors.js'

const level={x:0,y:0,z:0,h:0,grade:0,tilt:0,roll:0}
const mountain={x:1745.6,y:56.1,z:-513.3,h:2.4,grade:-.12,tilt:.009,roll:-.034}
function view(mount,car=level,dip=false){
  const body=createMirrorBody(),cam=new T.PerspectiveCamera(mount.fov,mount.w/mount.h,.3,1100)
  placeMirrorBody(body,car,car.h+.09,.001)
  placeMirrorCamera(body,cam,mount,dip)
  cam.updateMatrixWorld();body.updateMatrixWorld()
  const ray=new T.Raycaster()
  ray.layers.mask=cam.layers.mask
  ray.near=cam.near
  // Screen coordinates after the glass has horizontally flipped its texture.
  function hit(x,y){
    ray.setFromCamera({x:1-x*2,y:1-y*2},cam)
    return ray.intersectObject(body,true).length>0
  }
  return {body,cam,hit}
}

for(const [name,mount] of Object.entries(mirrorMounts)){
  test(name+' / own vehicle is confined to the correct part of the reflection',()=>{
    const {hit,cam,body}=view(mount)
    assert.ok(cam.layers.isEnabled(0),'world and traffic remain visible')
    body.traverse(m=>{if(m.isMesh)assert.equal(m.layers.isEnabled(0),false,'no ghost body in main camera')})
    for(const y of [.2,.4,.6,.8]){
      for(const x of [.24,.4,.5,.6,.76])assert.equal(hit(x,y),false,'central roadway is unobstructed')
    }
    if(mount.side){
      const inside=mount.side<0 ? .96 : .04
      assert.ok(hit(inside,.28)&&hit(inside,.74),'side glass and door')
      assert.equal(hit(1-inside,.74),false)
    }else{
      assert.ok(hit(.02,.5)&&hit(.98,.5),'C pillars')
      assert.ok(hit(.5,.005)&&hit(.5,.995),'upper frame and sill')
      for(let i=0;i<=100;i++){
        assert.ok(hit(i/100,.005),'no light leaks along the headliner')
        assert.ok(hit(.005,i/100)&&hit(.995,i/100),'pillars reach the frame')
      }
      assert.ok(hit(.19,.94)&&hit(.81,.94),'rear headrests')
      assert.ok(!hit(.5,.91))
    }
  })
  test(name+' / elevation, steering, braking and body roll cannot detach the reflected car',()=>{
    const still=view(mount),moving=view(mount,mountain)
    for(let x=0;x<19;x++)for(let y=0;y<11;y++){
      const u=(x+.5)/19,v=(y+.5)/11
      assert.equal(moving.hit(u,v),still.hit(u,v))
    }
  })
}
test('In reverse only the kerb-side mirror dips and the driver can still see the body',()=>{
  for(const m of Object.values(mirrorMounts)){
    const normal=view(m),reverse=view(m,level,true)
    const angle=normal.cam.quaternion.angleTo(reverse.cam.quaternion)
    if(m.side<0){
      assert.ok(Math.abs(angle-.15)<1e-6)
      assert.ok(reverse.hit(.96,.85))
      assert.ok(!reverse.hit(.76,.85))
      assert.ok(reverse.cam.getWorldDirection(new T.Vector3()).y<-.16)
    }else assert.ok(angle<1e-6)
  }
})
