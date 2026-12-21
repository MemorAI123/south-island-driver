import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute} from '../src/roads.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {gentleBrake} from '../src/following.js'
import {rearSummary} from '../src/menu.js'
import {touching} from '../src/traffic.js'

const step=1/90
const road={close:makeRoute(0,'close'),spaced:makeRoute(0,'spaced')}
function drive(a,seconds,controls,weather=0){
  for(let k=0;k<Math.round(seconds/step)&&!a.hit&&!a.finished;k++){
    const input=typeof controls==='function'?controls(a,k):controls
    a.tick(step,{...blankInput(),...input},{assist:2,weather,demo:false})
  }
}
function approach(mode,weather=0,look=false,target=57){
  const a=new Simulation(road[mode],0,259)
  drive(a,11,(a,k)=>({gas:a.car.v<target/3.6?1:0,mirror:look&&k===920}),weather)
  assert.equal(a.hit,null)
  assert.ok(Math.abs(a.car.v*3.6-target)<.2)
  return a
}

for(const weather of [0,2]){
  test('Hard braking at the same speed distinguishes close and normal following / '+weather,()=>{
    const short=approach('close',weather),long=approach('spaced',weather)
    assert.equal(short.loc.s,long.loc.s)
    assert.ok(short.rear.gap<long.rear.gap*.70)
    assert.deepEqual(short.r.limits,long.r.limits)
    const initial=[short.rear.gap,short.car.v,short.rear.v]
    for(const a of [short,long])drive(a,14,{brake:1},weather)
    assert.equal(short.hit,'被后车追尾')
    assert.equal(short.points,98)
    assert.deepEqual(short.reports.map(q=>q.key),['mirror'])
    assert.ok(touching(short.car,short.rear))
    assert.equal(short.review.contact.reverse,false)
    assert.ok(short.review.contact.closing>0)
    const z=short.review.lastStop
    assert.deepEqual([z.gap,z.v,z.rearV],initial)
    assert.equal(z.minimum,0)
    assert.equal(z.trace.at(-1).gap,0)
    assert.equal(long.hit,null)
    assert.equal(long.car.v,0)
    assert.ok(long.review.lastStop.minimum>0)
  })
  test('Early gentle braking gives the same close driver time to react / '+weather,()=>{
    const a=approach('close',weather)
    drive(a,16,{brake:gentleBrake},weather)
    assert.equal(a.hit,null)
    assert.equal(a.car.v,0)
    assert.ok(a.rear.gap>1)
    assert.ok(a.review.lastStop.minimum<=a.rear.gap+.2)
    assert.ok(a.review.lastStop.minimum<a.review.lastStop.gap)
    assert.ok(a.review.lastStop.trace.length>45)
    assert.ok(!a.review.lastStop.alerted)
    assert.equal(a.points,98)
  })
  test('Opening the mirror changes the observation score and review, never the physics / '+weather,()=>{
    for(const brake of [1,gentleBrake]){
      const a=approach('close',weather,true),b=approach('close',weather,false)
      for(const sim of [a,b])drive(sim,10,{brake},weather)
      assert.equal(a.review.lastStop.seen,true)
      assert.equal(b.review.lastStop.seen,false)
      assert.deepEqual(a.review.lastStop.trace,b.review.lastStop.trace)
      assert.equal(a.time,b.time)
      assert.equal(a.hit,b.hit)
      assert.equal(a.points,100);assert.equal(b.points,98)
      assert.match(rearSummary(b),/未查看后视镜/)
      assert.match(rearSummary(a),/后车距离变化/)
      assert.doesNotMatch(rearSummary(a),/NaN|Infinity|undefined/)
    }
  })
}
test('The driver behind responds only after a perception delay',()=>{
  const a=approach('close'),b=approach('close')
  drive(a,.9,{brake:1});drive(b,.9,{gas:.45})
  assert.ok(b.car.v-a.car.v>6)
  assert.equal(a.rear.v,b.rear.v)
  assert.equal(a.rear.s,b.rear.s)
  drive(a,.55,{brake:1});drive(b,.55,{gas:.45})
  assert.ok(a.rear.v<b.rear.v)
  assert.ok(a.rear.a>=-6.701)
})
test('A low-speed close call need not result in contact',()=>{
  const a=approach('close',0,false,15)
  drive(a,5,{brake:1})
  assert.equal(a.hit,null)
  assert.equal(a.review.nearMisses,1)
  assert.ok(a.review.lastStop.minimum>0)
  assert.equal(a.points,98)
})
test('No rear traffic, mid-drive enabling, forced settings and reset',()=>{
  const a=new Simulation(makeRoute(0),0,undefined,3)
  drive(a,6,{gas:1})
  assert.equal(a.rear.enabled,false)
  drive(a,2.5,{brake:1})
  assert.equal(a.hit,null)
  assert.equal(rearSummary(a),'')
  drive(a,2,{gas:1})
  a.setRear(1)
  assert.equal(a.rear.v,a.car.v)
  assert.ok(a.rear.gap>8)
  assert.equal(touching(a.car,a.rear),false)
  const s=a.rear.s
  a.setRear(2)
  assert.equal(a.rear.s,s)
  const b=approach('close')
  b.setRear(3)
  assert.equal(b.rear.mode,2)
  drive(b,5,{brake:1})
  assert.ok(b.hit)
  b.reset()
  assert.equal(b.hit,null);assert.equal(b.rear.mode,2)
  assert.equal(b.review.contact,null);assert.equal(b.review.lastStop,null)
  assert.equal(b.loc.s,b.start);assert.ok(!touching(b.car,b.rear))
})
test('Reversing into a stationary queue is distinguished from being hit from behind',()=>{
  const a=new Simulation(road.close,0,259)
  a.reverse();drive(a,4,{gas:1})
  assert.equal(a.hit,'倒车时碰到后车')
  assert.equal(a.review.contact.reverse,true)
  assert.ok(a.points<100)
  assert.doesNotMatch(rearSummary(a),/刹车前车速|看过后视镜/)
})
test('A glance remains on record after the mirror view closes and more than five seconds pass',()=>{
  const a=new Simulation(road.close,0,259)
  drive(a,4,{gas:1,mirror:true})
  assert.equal(a.review.looks,1)
  assert.ok(a.review.visible(a.time))
  drive(a,5.2,{gas:.28})
  assert.ok(!a.review.visible(a.time))
  drive(a,.1,{brake:gentleBrake})
  assert.equal(a.review.lastStop.seen,true)
  assert.match(rearSummary(a),/内镜 · 5\.2 秒前，已计入/)
})
test('Follower stays on the road and waits for opposing traffic on both bridges',()=>{
  for(const weather of [0,2])for(const mode of [0,1,2]){
    const r=makeRoute(1),a=new Simulation(r,0,r.length,mode)
    let bridgeSeen=false,held=false
    for(let k=0;k<90*340&&!a.finished&&!a.hit;k++){
      a.tick(step,null,{demo:true,weather})
      const f=a.rear
      if(k%50===0){
        const q=r.at(f.s)
        assert.ok(Math.hypot(f.x-q.x,f.y-q.y,f.z-q.z)<.01)
      }
      for(const car of a.traffic.cars){
        assert.equal(touching(f,car),false)
        if(car.wait&&f.s>1200&&f.s<1357){
          bridgeSeen=true
          if(a.loc.s>=1357)held=true
          assert.ok(car.s>=1358)
        }
      }
    }
    assert.ok(bridgeSeen&&held&&a.finished&&!a.hit)
  }
})
