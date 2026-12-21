import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,blankInput} from '../src/simulation.js'
import {makeRoute} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {parkingInstruction} from '../src/park-assist.js'
import {departureChecks,reversingChecks} from '../src/parking.js'
import {brakeTable} from '../src/training.js'
import {examCommand} from '../src/assessment.js'

const opts={assist:2,weather:0,parkingAid:true}
const dt=1/90
function drive(a,seconds,keys={}){
  for(let i=0;i<Math.round(seconds*90)&&!a.hit&&!a.finished&&!a.failed;i++)
    a.tick(dt,{...blankInput(),...keys},opts)
}
function glance(a,side=0){
  a.review.toggleMirror(a.time,side)
  drive(a,.35)
  a.review.toggleMirror(a.time,side)
  assert.equal(a.review.pinned,false)
}
const exam=makeDrive('exam',202612)

test('One early glance survives stopping, waiting 50 s and a second acceleration at the STOP sign',()=>{
  const r=makeRoute(3)
  for(const side of [0,1]){
    const a=new Simulation(r,r.marks.stop-14,228,3)
    a.toggleSignal(1)
    glance(a,side)
    drive(a,1.8,{gas:1})
    drive(a,1.3,{brake:1})
    assert.equal(a.car.v,0)
    drive(a,50)
    drive(a,1.02,{gas:1})
    drive(a,1,{brake:1})
    assert.equal(a.review.looks,1)
    assert.equal(a.hit,null)
    assert.equal(a.observations.length,2)
    assert.ok(a.observations[1].age>50)
    assert.ok(a.loc.s<r.marks.stop-2)
    assert.ok(a.observations.every(e=>e.seen&&e.mirror===side))
    assert.match(brakeTable(a),/同一动作内有效/)
    assert.deepEqual(a.reports,[])
  }
})

test('A mirror remains valid across a change of heading and follower within every junction, not at the next one',()=>{
  for(const j of exam.junctions){
    const a=new Simulation(exam,j.line-110,exam.length,1)
    a.stageOne={critical:0}
    const side=j.kind==='round'?1:j.turn
    glance(a,side)
    const advanceTo=s=>{
      a.distance+=s-a.loc.s
      const p=exam.at(s)
      a.loc=exam.nearest(p.x,p.z,s)
      Object.assign(a.car,{x:p.x,z:p.z,h:p.h})
    }
    a.time+=75
    a.rear.id--
    advanceTo(j.leave+1)
    const check=a.review.brakeObservation(a)
    assert.equal(check.seen,true)
    assert.equal(check.age,75)
    assert.equal(check.mirror,side)
    const next=exam.junctions.find(q=>q.line>j.line)
    if(next){
      advanceTo(next.line-35)
      assert.equal(a.review.brakeObservation(a).seen,false)
    }
  }
})

test('A new bend cannot truncate the 30 s brake allowance, but does not inherit the old task indefinitely',()=>{
  const r=makeRoute(2),a=new Simulation(r,947,1500,3)
  glance(a)
  a.loc.s=1124
  a.distance=177
  a.time+=14
  assert.equal(a.review.brakeObservation(a).seen,true)
  a.time+=20
  assert.equal(a.review.brakeObservation(a).seen,false)
})

test('A brake without a glance still counts once per approach, and looking later cannot change the log',()=>{
  const a=new Simulation(makeRoute(3),82,228,3)
  for(let n=0;n<3;n++){
    if(n===2)glance(a)
    drive(a,1.4,{gas:1})
    drive(a,1,{brake:1})
  }
  assert.deepEqual(a.observations.map(e=>e.seen),[false,false,true])
  assert.equal(a.reports.filter(e=>e.key==='mirror').length,1)
  assert.equal(a.points,98)
  a.spawn(82)
  assert.equal(a.review.brakeObservation(a).seen,false)
})

for(const side of [0,1,-1]){
  test('Early mirror '+side+' when the examiner first announces two lanes',()=>{
    const r=exam,p=r.change,a=new Simulation(r,p.a-32,r.length,3)
    a.stageOne={critical:0}
    assert.equal(examCommand(a),'twoLanes')
    glance(a,side)
    let indicated=false,head=false,steer=false
    for(let i=0;i<90*80&&!a.manoeuvre.changed&&!a.hit&&!a.failed;i++){
      const s=a.loc.s
      if(!indicated&&s>p.a+135){a.toggleSignal(1);indicated=true}
      if(!head&&s>p.a+163){a.controls.press('KeyL');head=true}
      if(!steer&&s>p.a+186){a.controls.press('KeyD');steer=true}
      drive(a,dt,{gas:a.car.v<5?1:0})
    }
    assert.ok(a.manoeuvre.changed)
    assert.equal(a.review.looks,1)
    assert.ok(a.time-a.review.lastManual>30)
    assert.equal(a.hit,null)
    assert.equal(a.reports.some(e=>e.key==='changeCheck'),side===-1)
    if(side!==-1)assert.deepEqual(a.reports,[])
  })
}

for(const mode of ['curb','reverse','exam']){
  for(const inner of [true,false]){
    test(mode+' / one '+(inner?'inner':'side')+' mirror per parking and pull-away, with an interrupted reverse',()=>{
      const r=mode==='exam'?exam:makeDrive(mode)
      const a=new Simulation(r,r.park.start)
      a.toggleSignal(-1)
      glance(a,inner?0:-1)
      drive(a,38)
      const held={parkAssist:true}
      let paused=false,backChecks=0,shoulders=0,parked=false
      for(let i=0;i<90*95&&!a.parking.finished&&!a.hit&&!a.failed;i++){
        const m=a.parking,cue=parkingInstruction(a)?.voice
        if(m.parkedAt!=null&&!parked){
          parked=true
          drive(a,.5)
          assert.equal(departureChecks(a).mirror,false)
          a.toggleSignal(1)
          glance(a,inner?0:1)
          drive(a,38)
          continue
        }
        if(cue==='behind'||cue==='shoulder'){
          if(cue==='behind')backChecks++
          else shoulders++
          a.controls.press(cue==='behind'?'KeyK':'KeyL')
          drive(a,.75,held)
          continue
        }
        if(m.reversed&&!paused&&a.loc.s<r.park.center+4){
          drive(a,5)
          paused=true
          assert.equal(reversingChecks(a).mirror,true)
        }
        assert.ok(!['parkMirror','moveMirror','again'].includes(cue),String(cue))
        drive(a,dt,held)
      }
      assert.equal(a.parking.phase,'done')
      assert.equal(a.review.looks,2)
      assert.equal(backChecks,mode==='curb'?0:2)
      assert.equal(shoulders,1)
      assert.equal(paused,mode!=='curb')
      assert.deepEqual(a.reports,[])
      assert.equal(a.hit,null)
    })
  }
}

test('Manual reverse beyond six metres accepts one mirror and one head turn, even after a long wait',()=>{
  const r=makeDrive('reverse')
  for(const side of [0,-1]){
    const a=new Simulation(r,r.park.center+7.2,r.length,3)
    a.toggleSignal(-1)
    glance(a,side)
    drive(a,39)
    a.controls.press('KeyK')
    drive(a,.8)
    a.reverse()
    drive(a,6.3,{gas:1,creep:true})
    drive(a,1,{brake:1})
    assert.ok(a.parking.reversed&&a.distance>6)
    assert.equal(a.review.looks,1)
    assert.equal(a.hit,null)
    assert.deepEqual(a.reports,[])
  }
})

test('Manual pull-away accepts either designated mirror before traffic passes and a later shoulder check',()=>{
  for(const r of [makeDrive('depart'),exam])for(const side of [0,1,-1]){
    const a=new Simulation(r)
    a.toggleSignal(1)
    glance(a,side)
    drive(a,42)
    a.controls.press('KeyL')
    drive(a,.75)
    drive(a,.5,{gas:1})
    assert.equal(a.parking.departed,true)
    assert.equal(a.review.looks,1)
    const misses=a.reports.filter(e=>/moveLook|moveMirror/.test(e.key))
    assert.equal(misses.length,side===-1?1:0)
    if(side!==-1)assert.deepEqual(a.reports,[])
  }
})

test('Wrong side never satisfies the parking aid and never cancels an earlier valid check',()=>{
  for(const mode of ['reverse','curb','depart']){
    const a=new Simulation(makeDrive(mode)),side=mode==='depart'?1:-1
    a.toggleSignal(side)
    glance(a,-side)
    drive(a,40,{parkAssist:true})
    assert.equal(parkingInstruction(a).voice,side===1?'moveMirror':'parkMirror')
    assert.equal(a.car.v,0)
    glance(a,side)
    glance(a,-side)
    assert.equal(reversingChecks(a).mirror,true)
    assert.equal(parkingInstruction(a).voice,side===1?'shoulder':mode==='reverse'?'behind':'')
  }
})
