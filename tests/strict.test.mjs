import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute,lessons} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {activeTimers,signalled,complete,crossingTime,timerLabel} from '../src/timing.js'
import {recoveryTip,assessDrive} from '../src/assessment.js'
import {stopGap} from '../src/stopping.js'
import {Follower} from '../src/following.js'

const dt=1/90
const drive=(a,n,keys={},extra={})=>{
  for(let i=0;i<n&&!a.hit&&!a.failed&&!a.finished;i++)
    a.tick(dt,{...blankInput(),...keys},{assist:2,weather:0,...extra})
}
const gas={gas:1,creep:true}
const exam=makeDrive('exam',202612)
const town=makeRoute(3)

test('Numerical boundary uses unrounded driving time and the actual instant of crossing',()=>{
  for(const elapsed of [0,.9,2.949,2.95,2.99,2.999,2.999999]){
    assert.ok(!complete(elapsed))
    assert.ok(!timerLabel(elapsed).startsWith('3'))
  }
  assert.equal(timerLabel(269*dt),'2.9 / 3 秒')
  assert.equal(timerLabel(270*dt),'3.0 / 3 秒')
  assert.ok(complete(Array(270).fill(dt).reduce((a,b)=>a+b,0)))
  assert.ok(!complete(crossingTime(3.005,.01,0,10,4)))
  assert.ok(complete(crossingTime(3.005,.01,0,10,5)))
})

function beforeStop(r,metres=1){
  const bar=r.stopBar||r.junctions.find(j=>j.kind==='stop').bar
  const a=new Simulation(r,bar.line-2.28-metres,r.length,3)
  a.traffic.clocks[r.town?'junction':'j'+bar.line]=-60
  return {a,line:bar.line,bar}
}
for(const [name,r] of [['town',town],['exam',exam],['trip',makeDrive('mix',8)]]){
  test(name+' / stop and lamp clocks are independent, with 270 stationary ticks required',()=>{
    const {a,line}=beforeStop(r)
    a.toggleSignal(1)
    a.controls.press('KeyL')
    drive(a,269,{brake:1})
    const state=a.junctionState[line]
    assert.ok(state.paused&&!state.stopped)
    assert.deepEqual(activeTimers(a).map(([label,t])=>[label,complete(t)]),[['右灯',false],['STOP',false]])
    a.toggleSignal(-1)
    drive(a,1)
    assert.equal(state.stopped,true)
    assert.deepEqual(activeTimers(a).map(([label,t])=>[label,complete(t)]),[['左灯',false],['STOP',true]])
    a.toggleSignal(1)
    drive(a,270)
    drive(a,200,gas)
    assert.ok(state.passed)
    assert.equal(activeTimers(a).some(([label])=>label==='STOP'),false)
    assert.equal(a.log.filter(e=>e.kind==='stop').length,1)
    assert.deepEqual(a.reports,[])
  })
  test(name+' / short stop, small nudge and a second short stop never add up',()=>{
    const {a,line}=beforeStop(r,1.9)
    a.toggleSignal(1)
    drive(a,269)
    drive(a,22,gas)
    drive(a,14,{brake:1})
    drive(a,195)
    const state=a.junctionState[line]
    assert.ok(state.waited<2.5&&!state.stopped)
    drive(a,270,gas)
    const issue=a.reports.find(e=>e.key==='stop'+line||e.key==='stop')
    assert.ok(state.passed)
    assert.equal(a.log.filter(e=>e.kind==='stop').length,0)
    assert.match(issue.text,/连续停车不足 3 秒.*最长 2.9 秒/)
    assert.match(recoveryTip(issue.text),/黄线前连续停满 3 秒/)
    if(r.exam)assert.equal(issue.severity,'操作')
  })
  test(name+' / the last braking tick does not count towards stationary time',()=>{
    const {a,line}=beforeStop(r)
    a.car.v=.04
    drive(a,1,{brake:1})
    assert.equal(a.car.v,0)
    assert.equal(a.junctionState[line].waited,0)
    drive(a,269)
    assert.ok(!a.junctionState[line].stopped)
    drive(a,1)
    assert.ok(a.junctionState[line].stopped)
  })
}
test('Three seconds at STOP never grants priority over crossing traffic',()=>{
  const {a,bar,line}=beforeStop(exam,.35)
  a.toggleSignal(1)
  drive(a,300)
  const state=a.junctionState[line]
  assert.ok(state.stopped)
  const previous=a.loc.s
  Object.assign(a.car,exam.at(line-1))
  a.loc=exam.nearest(a.car.x,a.car.z,previous)
  assert.ok(stopGap(a.car,bar)<-.32)
  a.traffic.cross=true
  assessDrive(a,dt,previous,false,false)
  assert.match(a.failed,/未让主路来车/)
  assert.ok(!a.reports.some(e=>e.key.startsWith('stop')))
})
test('No stop timer at a GIVE WAY T junction',()=>{
  const line=exam.junctions.find(j=>j.kind==='give').line
  const a=new Simulation(exam,line-3,exam.length,3)
  drive(a,360)
  assert.deepEqual(activeTimers(a),[])
  assert.equal(a.log.some(e=>e.kind==='stop'),false)
})
test('A follower also waits at the sign and does not treat creep as stopped',()=>{
  const f=new Follower(town,town.marks.stop+16,1)
  const t={cross:false,circle:false,bridgeStates:[]}
  f.s=town.marks.stop-3
  f.v=.01
  for(let k=0;k<320;k++)assert.equal(f.capForSignals(t,dt),0)
  f.v=0
  for(let k=0;k<269;k++)assert.equal(f.capForSignals(t,dt),0)
  assert.ok(f.capForSignals(t,dt)>0)
  t.cross=true
  assert.equal(f.capForSignals(t,dt),0)
})
test('Switching sides or cancelling a lamp starts a fresh three-second interval',()=>{
  const a=new Simulation(makeDrive('depart'))
  for(const side of [1,-1,1]){
    a.toggleSignal(side)
    drive(a,269)
    assert.ok(!signalled(a.car,side,a.time))
    drive(a,1)
    assert.ok(signalled(a.car,side,a.time))
    assert.ok(!signalled(a.car,-side,a.time))
  }
  a.toggleSignal(1)
  assert.deepEqual(activeTimers(a),[])
  a.toggleSignal(1)
  drive(a,2)
  assert.ok(!signalled(a.car,1,a.time))
})

for(const n of [269,270]){
  const label=n===269?'2.989 s':'3.000 s'
  test('Departure measured at first movement, not a later speed threshold / '+label,()=>{
    const a=new Simulation(exam,0,exam.length,3)
    a.toggleSignal(1)
    drive(a,n)
    drive(a,22,{gas:1,keyThrottle:true})
    assert.ok(a.parking.departed)
    assert.equal(a.reports.some(e=>e.key.endsWith('moveSignal')),n===269)
  })
  test('Parking measured at the start of lateral movement / '+label,()=>{
    const r=makeDrive('curb'),a=new Simulation(r,r.park.center-13,r.length,3)
    a.toggleSignal(-1)
    drive(a,n)
    drive(a,110,{...gas,steer:-1})
    drive(a,440,gas)
    assert.ok(a.parking.arrivalChecked)
    assert.equal(a.reports.some(e=>e.key.endsWith('-signal')),n===269)
  })
  test('Selecting R can be done while signalling, reverse motion still needs three seconds / '+label,()=>{
    const r=makeDrive('reverse'),a=new Simulation(r,r.park.center+7.2,r.length,3)
    a.toggleSignal(-1)
    a.reverse()
    drive(a,n)
    assert.ok(!a.parking.arrivalChecked)
    drive(a,40,gas)
    assert.ok(a.parking.reversed)
    assert.equal(a.reports.filter(e=>/左灯/.test(e.text)).length,n===269?1:0)
  })
  for(const assist of [0,1,2])test('Lane change timing at steering onset / level '+assist+' / '+label,()=>{
    const a=new Simulation(exam,exam.change.a+100,exam.length,3)
    a.stageOne={items:0,critical:0}
    const run=(ticks,steer=0)=>{
      for(let i=0;i<ticks&&!a.manoeuvre.changed;i++)drive(a,1,{steer,gas:a.car.v<9?1:0},{assist})
    }
    a.car.v=9
    run(360)
    a.toggleSignal(1)
    a.review.toggleMirror(a.time)
    a.review.toggleMirror(a.time)
    a.controls.press('KeyL')
    run(n)
    run(38,1)
    run(500)
    assert.ok(a.manoeuvre.changed)
    assert.ok(Math.abs(a.manoeuvre.changeAt-4-n*dt)<1e-8)
    assert.deepEqual(a.reports.map(e=>e.key),n===269?['lateChange']:[])
  })
}

test('Aborting a lane change before leaving the lane clears the previous attempt',()=>{
  const a=new Simulation(exam,exam.change.a+100,exam.length,3)
  a.stageOne={items:0,critical:0}
  const run=(n,steer=0)=>{for(let i=0;i<n;i++)drive(a,1,{steer,gas:a.car.v<9?1:0})}
  a.car.v=9
  run(360)
  a.toggleSignal(1)
  run(30)
  run(1,1)
  assert.ok(a.manoeuvre.shift)
  run(1,-1)
  assert.ok(!a.manoeuvre.shift&&!a.manoeuvre.changeAt)
  a.review.toggleMirror(a.time)
  a.review.toggleMirror(a.time)
  a.controls.press('KeyL')
  run(250)
  run(25,1)
  run(220)
  assert.ok(a.manoeuvre.changed)
  assert.deepEqual(a.reports,[])
})
test('Turning on a road, at a roundabout or at its exit cannot gain the remainder of the physics tick',()=>{
  for(const kind of ['give','round','exit'])for(const onTime of [true,false]){
    const j=exam.junctions.find(j=>j.kind===(kind==='give'?'give':'round'))
    const entry=kind!=='exit',side=kind==='round'?1:-1
    const s=entry?j.line-2.12:j.leave
    const a=new Simulation(exam,s-.03,exam.length,3)
    a.stageOne={items:0,critical:0}
    a.toggleSignal(side)
    a.time=onTime?3.005:3.003
    Object.assign(a.car,exam.at(s+.03))
    // Force an exact mid-tick crossing. The front corner projection on
    // a curved roundabout is not exactly half-way between two samples.
    a.loc={...exam.nearest(a.car.x,a.car.z,s),s:s+.03}
    assessDrive(a,.01,s-.03,false,false)
    const issue=a.reports.find(e=>/不足 3 秒/.test(e.text))
    assert.equal(!!issue,!onTime,kind)
  }
})
test('An exit lamp given before the previous exit is misleading, even if it lasts 3 seconds',()=>{
  for(const variant of [null,'third']){
    const r=variant?makeRoute(lessons.find(q=>q[5]===variant)[0],variant):town
    const a=new Simulation(r,r.marks.change-5,r.length,3)
    a.toggleSignal(-1)
    drive(a,1)
    assert.ok(a.reports.some(e=>e.key==='earlylamp'))
  }
})
