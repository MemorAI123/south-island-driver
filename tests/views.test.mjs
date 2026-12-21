import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Simulation,blankInput} from '../src/simulation.js'
import {makeRoute} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {eyeX,eyeY,eyeZ,restPitch,mirrorMounts,mirrorPose} from '../src/driver-view.js'

function advance(sim,secs,input={},seat=0){
  for(let k=0;k<Math.round(secs*90);k++){
    sim.tick(1/90,{...blankInput(),...input},{assist:0,weather:0,seat,demo:false})
  }
}
function tap(sim,side){sim.review.toggleMirror(sim.time,side)}
for(const [name,mount] of Object.entries(mirrorMounts)){
  const {side}=mount
  test(name+' / a tap selects the physical mirror until the next tap, including after a long stop',()=>{
    const sim=new Simulation(makeDrive('depart'))
    const {review,car}=sim
    tap(sim,side);advance(sim,14)
    const pose=mirrorPose(side)
    assert.ok(review.visible(sim.time)&&review.pinned)
    assert.equal(review.focus,side)
    assert.equal(review.looks,1)
    assert.equal(review.mirrors[side+1],sim.time)
    assert.ok(Math.abs(car.look-pose.yaw)<.001)
    assert.ok(Math.abs(car.pitchOffset-pose.pitchOffset)<.001)
    assert.deepEqual(review.shoulders,[-Infinity,-Infinity])
    tap(sim,side);advance(sim,1)
    assert.equal(review.visible(sim.time),false)
    assert.equal(review.focus,null)
    assert.ok(Math.abs(car.look)<.001&&Math.abs(car.pitchOffset)<.001)
    assert.equal(review.looks,1)
  })
  test(name+' / the unchanged cockpit projection frames the real glass at all seat heights',()=>{
    for(const seat of [-1,0,1])for(const aspect of [16/9,4/3,390/844]){
      const {yaw,pitchOffset}=mirrorPose(side,seat)
      const cam=new T.PerspectiveCamera(Math.min(78,Math.max(60,60+(1.56-aspect)*17)),aspect,.025,4)
      cam.position.set(eyeX(yaw),eyeY(seat),eyeZ)
      cam.rotation.set(restPitch(seat)+pitchOffset,-yaw,0,'YXZ')
      cam.updateMatrixWorld()
      const {x,y,z,w,h,turn}=mount
      const mid=new T.Vector3(x,y,z).project(cam)
      assert.ok(Math.abs(mid.x)<.01&&Math.abs(mid.y)<.34)
      if(side)assert.equal(Math.sign(yaw),side)
      const glass=new T.PlaneGeometry(w,h).rotateY(turn).translate(x,y,z)
      for(let i=0;i<4;i++){
        const point=new T.Vector3().fromBufferAttribute(glass.attributes.position,i).project(cam)
        assert.ok(Math.abs(point.x)<.96&&Math.abs(point.y)<.63)
      }
      glass.dispose()
    }
  })
}
test('Switching mirrors replaces the previous selection. A temporary shoulder or rear check returns to it',()=>{
  const a=new Simulation(makeDrive('depart'))
  tap(a,-1);advance(a,.5);tap(a,0);advance(a,.5);tap(a,1);advance(a,.8)
  assert.equal(a.review.focus,1)
  assert.equal(a.review.looks,3)
  const last=a.review.lastManual
  advance(a,6,{look:1.87})
  assert.equal(a.review.lastManual,last,'no false mirror credit during the head check')
  assert.ok(a.time-a.review.shoulders[1]<.01)
  assert.equal(a.review.focus,null)
  advance(a,.8)
  assert.equal(a.review.focus,1)
  assert.ok(a.car.look>.55&&a.car.look<.8)
  advance(a,.55,{look:2.89});advance(a,.8)
  assert.ok(a.time-a.review.backLook<1)
  assert.equal(a.review.focus,1)
  tap(a,1);advance(a,.9)
  assert.ok(Math.abs(a.car.look)<.001)
  assert.equal(a.review.focus,null)
})
test('Changing rear traffic and scripted looks do not release the driver’s selected mirror',()=>{
  const a=new Simulation(makeRoute(0))
  tap(a,-1);advance(a,.5)
  a.setRear(3);advance(a,.5)
  a.review.glance(a.time,true,0);advance(a,3)
  assert.equal(a.review.focus,-1)
  assert.ok(a.review.pinned)
  a.setRear(1);advance(a,.5)
  assert.equal(a.review.focus,-1)
  assert.equal(a.review.looks,1)
})
test('Holding a mirror and closing it on the same approach both count past five seconds',()=>{
  for(const closed of [false,true]){
    const a=new Simulation(makeRoute(0),0,260,3)
    tap(a,1);advance(a,8)
    if(closed){tap(a,1);advance(a,5.3)}
    a.car.v=7
    advance(a,.2,{brake:1})
    assert.equal(a.observations.length,1)
    assert.equal(a.observations[0].seen,true)
    assert.equal(a.points,100)
    assert.equal(a.observations[0].mirror,1)
    assert.equal(a.observations[0].age>5,closed)
  }
})
