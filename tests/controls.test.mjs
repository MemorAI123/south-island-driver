import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {DriverControls} from '../src/controls.js'
import {gentleBrake} from '../src/following.js'
import {instructor} from '../src/assessment.js'
import {firstDrive,practicePlan,practiceSettings} from '../src/setup.js'
import {placementCue,controlHint} from '../src/coaching.js'
import {moveChecks} from '../src/rubric.js'

const dt=1/90
test('Touch prompts name actual controls while keyboard prompts keep their key bindings',()=>{
  assert.equal(controlHint('Q 打左灯，按住 U 靠边',true),'点「左灯」，按住辅助按钮靠边')
  assert.equal(controlHint('按 L 看右后盲区',true),'按「右看」看右后盲区')
  assert.equal(controlHint('X 看内镜或 C 看右镜，再按原键回正',true),'点「内镜」或点「右镜」，再点一次回正')
  assert.equal(controlHint('X 看内镜或 Z 看左镜，再按原键回正',true),'点「内镜」或点「左镜」，再点一次回正')
  assert.equal(controlHint('STOP · D 挡',true),'STOP · D 挡')
  assert.equal(controlHint('按住 U 辅助转向',false),'按住 U 辅助转向')
})

function advance(a,n,controls={},assist=0){
  for(let i=0;i<n;i++)a.tick(dt,{...blankInput(),...controls},{assist})
}

test('The airport shortcut uses the normal editable practice setup',()=>{
  const p=practiceSettings(firstDrive)
  assert.deepEqual(practicePlan(p),{id:5,start:0,lesson:0})
  assert.equal(p.assist,2)
  assert.equal(p.rearMode,3)
  assert.ok(p.feedback)
  assert.equal(practiceSettings({...p,assist:0}).assist,0)
  const a=new Simulation(makeRoute(0))
  assert.equal(placementCue(a,1).near,false)
  a.loc.err=.75
  assert.match(placementCue(a,1).text,/靠近中线/)
  a.loc.err=-1
  assert.match(placementCue(a,1).text,/越出左侧/)
  assert.equal(placementCue(a,4),null)
  a.r.silent=true
  assert.equal(placementCue(a,1),null)
  const turn=new Simulation(makeRoute(3))
  turn.spawn(turn.r.marks.stop-5)
  assert.equal(placementCue(turn,2),null)
})

test('Tap a shoulder or rear view between frames, physically turn, then restore the pinned mirror',()=>{
  for(const [code,side] of [['KeyJ',0],['KeyL',1],['KeyK',2]]){
    const a=new Simulation(makeRoute(0))
    a.review.toggleMirror(a.time,0)
    advance(a,60)
    a.controls.press(code)
    advance(a,1)
    assert.equal(a.review.focus,null)
    assert.deepEqual(a.review.shoulders,[-Infinity,-Infinity])
    assert.equal(a.review.backLook,-Infinity)
    advance(a,30)
    if(side<2){
      assert.ok(a.review.shoulders[side]>0)
      assert.equal(a.review.shoulders[1-side],-Infinity)
      assert.equal(a.review.backLook,-Infinity)
    }else{
      assert.deepEqual(a.review.shoulders,[-Infinity,-Infinity])
      assert.ok(a.review.backLook>0)
    }
    advance(a,90)
    assert.equal(a.review.focus,0)
    assert.ok(a.review.pinned)
  }
})

test('Hold a real head check, then release without latching it indefinitely',()=>{
  const a=new Simulation(makeRoute(3))
  advance(a,150,{look:-1.87})
  assert.ok(a.car.look< -1.8)
  advance(a,70)
  assert.ok(Math.abs(a.car.look)<.03)
  const saved=a.review.shoulders[0]
  a.controls.press('KeyL')
  a.controls.clear()
  advance(a,90)
  assert.deepEqual(a.review.shoulders,[saved,-Infinity])
})

test('A single pedal tap is not dropped. Braking cuts power, and analogue and crawl inputs keep their range',()=>{
  const controls=new DriverControls()
  const read=(extra={})=>controls.sample({...blankInput(),...extra},dt,0)
  controls.press('KeyW')
  assert.ok(read().gas>0)
  assert.equal(read().gas,0)
  controls.press('KeyB')
  assert.equal(read().brake,gentleBrake)
  assert.equal(read().brake,0)
  controls.press('KeyW')
  controls.press('ArrowDown')
  controls.press('KeyB')
  const hit=read()
  assert.equal(hit.gas,0)
  assert.equal(hit.brake,1)
  assert.equal(read({gas:1,brake:1}).gas,0)
  assert.equal(read({gas:1,hand:true}).gas,0)
  assert.equal(read({gas:.67}).gas,.67)
  assert.equal(read({gas:1,keyThrottle:true,creep:true}).gas,1)
  assert.ok(read({gas:1,keyThrottle:true}).gas<.55)
  for(let i=0;i<150;i++)read({gas:1,keyThrottle:true})
  assert.equal(read({gas:1,keyThrottle:true}).gas,1)
  assert.equal(controls.steeringAxis(.7,20,false),.7)
  assert.equal(controls.steeringAxis(1,6,true),1)
})

test('A short steering correction on a straight at 43 km/h stays in the lane without assistance',()=>{
  for(const steer of [-1,1]){
    const a=new Simulation(makeRoute(3),15,130,3)
    a.car.v=12
    for(let i=0;i<205;i++)advance(a,1,{gas:a.car.v<12?1:0,steer:i<16?steer:0})
    assert.ok(steer*a.loc.err>.1&&steer*a.loc.err<.90)
    assert.equal(a.hit,null)
  }
})

test('A check belongs to the current manoeuvre. Passing traffic renews only the affected blind spot',()=>{
  const v={mirrors:[0,20,21],shoulders:[0,22]}
  const expected={mirror:true,shoulder:true}
  assert.deepEqual(moveChecks(v,48,{since:16}),expected)
  assert.deepEqual(moveChecks(v,48,{since:16,afterTraffic:25}),{...expected,shoulder:false})
  v.shoulders[1]=45
  assert.deepEqual(moveChecks(v,48,{since:16,afterTraffic:25}),expected)
  assert.deepEqual(moveChecks(v,48,{since:46}),{mirror:false,shoulder:false})
})

test('Lane keep honours a deliberate change at different approach speeds and keyboard durations',()=>{
  const r=makeDrive('exam',202612)
  for(const speed of [5,8,10,13,15])for(const duration of [.14,.27,.45,.68,1,1.2]){
    const a=new Simulation(r,r.change.a+100)
    // Isolate the second-stage instruction after a successful first stage.
    a.stageOne={items:0,critical:0}
    a.car.v=speed
    const drive=(seconds,keys={})=>{
      for(let i=0;i<seconds*90;i++)advance(a,1,{gas:a.car.v<speed?1:0,...keys},2)
    }
    drive(35/speed)
    a.toggleSignal(1)
    drive(.6,{mirror:true})
    drive(1.1,{mirror:true,mirrorSide:1})
    drive(.6,{look:1.87})
    drive(1.3)
    assert.match(instructor(a),/右侧同向/)
    assert.ok(a.loc.d< -3.6&&!a.manoeuvre.shift)
    drive(duration,{steer:1})
    drive(12)
    assert.ok(a.manoeuvre.changed)
    assert.ok(Math.abs(a.loc.d+1.8)<.25)
    assert.doesNotMatch(instructor(a),/右侧同向/)
    assert.equal(a.hit,null)
    assert.deepEqual(a.reports,[])
  }
})
