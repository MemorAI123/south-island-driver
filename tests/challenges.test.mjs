import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute,lessons,basicCount,PI,wrap} from '../src/roads.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {touching} from '../src/traffic.js'

const dt=1/90
const scene=variant=>{
  const [id,from,end]=lessons.find(q=>q[5]===variant),r=makeRoute(id,variant)
  return new Simulation(r,r.points[from][0],end)
}
const auto=a=>a.tick(dt,null,{demo:true,weather:0})
const manual=(a,input={})=>a.tick(dt,{...blankInput(),...input},{assist:2,weather:0})

test('The original course and the eight direct-entry exercises are separate',()=>{
  assert.equal(basicCount,10)
  assert.deepEqual(lessons.slice(3,6).map(q=>q[3]),['环岛第二出口','红圈单车道桥','蓝牌单车道桥'])
  assert.deepEqual(lessons.slice(basicCount).map(q=>q[5]),['spaced','close','first','third','bay','double','outer','opposite'])
  for(const q of lessons.slice(basicCount)){
    const a=scene(q[5])
    a.spawn(a.goal-1)
    a.reset()
    assert.ok(Math.abs(a.loc.s-a.start)<.1)
    assert.equal(a.review.lastStop,null)
    assert.equal(a.hit,null)
  }
})
for(const [variant,entry,heading] of [['first',-1,0],['third',1,PI],['double',1,PI],['outer',-1,0]]){
  test('Clockwise approach, actual destination and turn signals / '+variant,()=>{
    const a=scene(variant),r=a.r,m=r.marks
    assert.ok(Math.abs(r.at(a.start).h-PI/2)<.001)
    const exit=r.at(a.goal)
    assert.ok(Math.abs(wrap(exit.h-heading))<.001)
    assert.ok(entry===1?exit.x>320&&exit.z>-150:exit.x<320&&exit.z<-192)
    let waited=false,entered=false,signalled=false
    for(let k=0;k<90*70&&!a.finished&&!a.hit;k++){
      auto(a)
      const s=a.loc.s
      if(s>m.enter-6&&s<m.enter&&a.traffic.circle&&a.car.v<.25)waited=true
      if(s>m.enter-6&&s<m.enter){
        assert.equal(a.car.signal,entry)
        entered=true
      }
      if(entry===1&&s>m.firstExit&&s<m.change-.1)assert.equal(a.car.signal,1)
      if(s>m.change+.2&&s<m.leave-1){
        assert.equal(a.car.signal,-1)
        signalled=true
      }
    }
    assert.ok(waited&&entered&&signalled&&a.finished)
    assert.equal(a.car.signal,0)
    assert.deepEqual(a.reports,[])
  })
  test('Entering without the appropriate indicator is detected / '+variant,()=>{
    const a=scene(variant),m=a.r.marks
    a.spawn(m.enter-3)
    a.car.v=3.5
    for(let i=0;i<40;i++)manual(a)
    assert.ok(a.reports.some(e=>e.text.includes(entry===1?'未打右灯':'未打左灯')))
  })
}
test('A right turn requires staying in the indicated lane and exiting with a left signal',()=>{
  const a=scene('double'),m=a.r.marks
  a.spawn(m.enter-40)
  const q=a.r.at(m.enter-40,-3.6)
  Object.assign(a.car,{x:q.x,z:q.z,h:q.h})
  for(let i=0;i<52;i++)manual(a)
  assert.ok(!a.hit&&a.reports.some(e=>e.text.includes('右转车道')))
  a.spawn(m.firstExit+1);a.car.v=3.5
  a.toggleSignal(-1);manual(a)
  assert.ok(a.reports.some(e=>e.text.includes('过早')))
  a.spawn(m.leave-1.4)
  a.toggleSignal(1);a.car.v=3.5
  for(let i=0;i<60;i++)manual(a)
  assert.ok(a.reports.some(e=>e.text.includes('出环岛前未打左灯')))
})
test('The bay is a real widening; a full stop releases the camper and then the queued driver',()=>{
  const a=scene('bay'),r=a.r,b=r.bay
  assert.ok(r.bayWidth(b.center)>2.3&&r.bayWidth(b.a)===0)
  assert.ok(r.width(b.center)<2&&r.lane(b.center)<-2)
  let waiting=false,passed=false,departed=false
  for(let k=0;k<90*110&&!a.finished&&!a.hit;k++){
    auto(a)
    const {van,bayBlocked,bayReady}=a.traffic
    assert.ok(!touching(a.rear,van))
    if(bayReady&&bayBlocked){
      waiting=true
      assert.ok(Math.abs(a.loc.s-b.center)<9.5&&a.loc.d< -1.95)
      assert.ok(Math.abs(a.car.v)<.22)
    }
    if(!bayBlocked&&van.s>b.a-22){
      passed=true
      assert.ok(a.rear.s<b.a-21)
    }
    if(van.s<b.a-22&&a.rear.s>b.a)departed=true
  }
  assert.ok(waiting&&passed&&departed&&a.finished)
})
test('The opposite driver waits inside the other bay until the practice car has passed',()=>{
  const a=scene('opposite'),r=a.r,b=r.bay
  assert.equal(r.bayWidth(b.center,-1),0)
  assert.ok(r.bayWidth(b.center,1)>2.3)
  let cleared=false,passed=false,leaving=false
  for(let i=0;i<100/dt&&!a.hit&&!a.finished;i++){
    auto(a)
    const t=a.traffic,c=t.van
    assert.equal(touching(a.rear,c),false)
    if(t.bayBlocked)assert.ok(a.loc.s<b.center-16)
    else if(!t.vanLeaving){
      cleared=true
      const loc=r.nearest(c.x,c.z,b.center)
      assert.ok(loc.d>2.4&&Math.abs(loc.s-b.center)<.2)
      assert.equal(c.v,0)
      if(Math.abs(a.loc.s-b.center)<1)passed=true
    }else{
      assert.ok(a.loc.s>b.center+32)
      if(c.s<b.center-25)leaving=true
    }
  }
  assert.ok(cleared&&passed&&leaving&&a.finished)
})
test('Stopping just inside the old invisible boundary leaves space for the other camper to pull in',()=>{
  const a=scene('opposite'),mid=a.r.bay.center
  a.spawn(mid-17);a.car.v=4
  manual(a,{mirror:true})
  for(let i=0;i<90;i++)manual(a)
  assert.ok(a.loc.s>mid-16)
  assert.equal(a.hit,null)
  assert.ok(a.traffic.bayBlocked)
  for(let i=0;i<90*36;i++)manual(a,{brake:1})
  assert.equal(a.hit,null)
  assert.equal(a.traffic.bayBlocked,false)
  assert.ok(a.traffic.bayReady)
  assert.equal(a.reports.length,0)
})
test('A stopped car in the safe part of the bay can give way away from its centre',()=>{
  const a=scene('bay'),b=a.r.bay
  for(const offset of [-14,12,15]){
    a.spawn(b.center+offset)
    for(let i=0;i<90*33;i++)manual(a,{brake:1})
    assert.equal(a.hit,null)
    assert.equal(a.traffic.bayReady,true)
    assert.equal(a.traffic.bayBlocked,false)
  }
  a.reset()
  assert.equal(a.traffic.bayReady,false)
  assert.ok(a.loc.s<b.a)
})
test('The camper waits when a stationary car still obstructs the road',()=>{
  const a=scene('bay'),b=a.r.bay
  a.spawn(b.center)
  Object.assign(a.car,{...a.r.at(b.center,-.3),v:0})
  for(let i=0;i<90*26;i++)manual(a,{brake:1})
  assert.equal(a.hit,null)
  assert.equal(a.traffic.bayReady,false)
  assert.equal(a.traffic.bayBlocked,true)
  assert.ok(a.traffic.van.s>b.center+26)
})
test('Driving past the usable bay counts as failure to give way, contact still ends the lesson',()=>{
  const a=scene('bay'),b=a.r.bay
  a.spawn(b.center+9);a.car.v=4
  for(let i=0;i<90*30&&!a.hit;i++)manual(a,{gas:a.car.v<4?1:0})
  assert.ok(a.reports.some(e=>e.key==='bayMiss'))
  assert.match(a.hit,/碰撞/)
})
