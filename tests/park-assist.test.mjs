import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,blankInput} from '../src/simulation.js'
import {makeDrive} from '../src/journey.js'
import {parkingInfo} from '../src/parking.js'
import {parkingPrompt} from '../src/park-assist.js'
import {driveSettings} from '../src/exam.js'
import {scorecard} from '../src/assessment.js'
import {trainingPage} from '../src/training.js'

const options={assist:2,parkingAid:true,weather:0}
const dt=1/90
function run(a,ticks,input,opts=options){
  for(let i=0;i<ticks&&!a.hit&&!a.finished&&!a.failed;i++)a.tick(dt,{...blankInput(),...input},opts)
}
test('Holding U alone never invents a signal, mirror view, blind-spot check or unsafe pull-out',()=>{
  const a=new Simulation(makeDrive('exam',202612))
  run(a,1000,{parkAssist:true})
  assert.equal(a.car.signal,0)
  assert.equal(a.review.looks,0)
  assert.equal(a.review.shoulders[1],-Infinity)
  assert.equal(a.loc.s,0)
  assert.ok(a.car.parked)
  assert.equal(a.reports.length,0)
  a.toggleSignal(1)
  run(a,350,{parkAssist:true})
  assert.equal(a.loc.s,0)
  assert.match(parkingPrompt(a),/内镜/)
  assert.equal(a.parkHelpUsed,true)
})
test('Release brakes to rest. Manual inputs override the aid even if U is still held',()=>{
  const a=new Simulation(makeDrive('curb',818,20))
  a.toggleSignal(-1)
  run(a,200,{parkAssist:true})
  assert.ok(a.car.v>4)
  const before=a.loc.s
  run(a,150,{})
  assert.equal(a.car.v,0)
  assert.ok(a.loc.s>before&&a.loc.s<before+4)
  assert.equal(a.observations.length,0)
  run(a,70,{parkAssist:true})
  assert.ok(a.car.v>0)
  run(a,14,{parkAssist:true,steer:1})
  assert.ok(a.car.wheel>.02)
  assert.ok(a.parking.aid.cancelled)
  run(a,100,{parkAssist:true,brake:1})
  assert.equal(a.car.v,0)
  run(a,36,{parkAssist:true})
  assert.equal(a.car.v,0)
  run(a,1,{})
  run(a,20,{parkAssist:true})
  assert.ok(a.car.v>0)
})
test('Disabling the parking aid leaves U inert',()=>{
  const a=new Simulation(makeDrive('reverse'))
  run(a,240,{parkAssist:true},{...options,parkingAid:false})
  assert.equal(a.loc.s,0)
  assert.equal(a.parkHelpUsed,undefined)
  assert.equal(a.log.filter(e=>e.kind==='assist').length,0)
})
// Follow only the visible parking prompts, using genuine toggle and head
// movement inputs. Pause mid-manoeuvre in half the runs.
for(const [mode,minutes] of [['curb',5],['curb',20],['curb',45],['depart',20],['reverse',20],['exam',20]]){
  for(const weather of [0,2])for(const delay of [1,2,8,15])for(const interruption of [true,false]){
    test('Guided parking '+[mode,minutes,weather,delay,interruption].join(' / '),()=>{
      const a=new Simulation(makeDrive(mode,202612,minutes))
      if(mode==='exam')a.spawn(a.r.park.start)
      let pos,release=0,prev='',when=0,holdK=0,holdL=0,toggle=0
      for(let i=0;i<90*130&&!a.hit&&!a.finished&&!a.failed&&!a.parking?.finished;i++){
        const c=a.car,m=a.parking,hint=parkingPrompt(a)
        if(hint!==prev){when=i;prev=hint}
        if(i===when+30*delay){
          if(hint.includes('Q 打'))a.toggleSignal(-1)
          else if(hint.includes('E 打'))a.toggleSignal(1)
          else if(hint.includes('X 看')){
            if(!a.review.pinned||a.review.side!==0)a.review.toggleMirror(a.time,0)
            toggle=i+19
          }else if(hint.includes('C 看')){a.review.toggleMirror(a.time,1);toggle=i+20}
          else if(hint.includes('K 回头')){
            if(delay>2)a.controls.press('KeyK')
            else holdK=i+48
          }
          else if(hint.includes('L 看')){
            if(delay>2)a.controls.press('KeyL')
            else holdL=i+41
          }
          else if(hint.includes('已停稳'))release=i+65
        }
        if(toggle===i&&a.review.pinned)a.review.toggleMirror(a.time,a.review.side)
        if(interruption&&i%1039===586)release=i+65
        const key={...blankInput(),parkAssist:release<=i,look:i<holdK?2.89:i<holdL?1.87:0}
        if(m?.parkedAt!=null&&!pos)pos=parkingInfo(a)
        const {x,z}=c
        a.tick(dt,key,{...options,weather})
        assert.ok(Math.hypot(c.x-x,c.z-z)<.11)
        if(m?.aid?.waitRelease)assert.ok(c.parked&&!m.departed)
        if(m?.departed)assert.ok(a.traffic.mergeGap< -7||a.traffic.mergeGap>45)
      }
      assert.equal(a.hit,null)
      assert.equal(a.failed,undefined)
      assert.equal(a.parking?.phase,'done')
      assert.equal(a.finished,mode!=='exam')
      assert.equal(a.log.filter(e=>e.kind==='assist').length,1)
      assert.equal(a.log.filter(e=>e.kind==='depart').length,1)
      assert.deepEqual(a.reports,[])
      assert.ok(pos.inBay&&pos.free&&pos.legal&&pos.parallel)
      assert.ok(pos.gap>=0&&pos.endGap<=.305)
      if(mode==='curb')assert.equal(a.parking.sign,minutes===5?'P10':minutes===20?'P30':'P60')
      if(a.parking.zone.reverse){
        assert.ok(pos.front>=1&&pos.front<=2)
        assert.equal(a.parking.moves,2)
        assert.ok(a.parking.parkedAt-a.parking.started<120)
      }
      assert.equal(a.review.pinned,false)
      assert.equal(a.observations.length,0)
      assert.equal(a.car.signal,0)
      assert.ok(Math.abs(a.loc.d+1.8)<.22)
      assert.match(trainingPage('finish',a,{weather},''),/使用了泊车辅助/)
    })
  }
}

// Automated throttle/signal inputs on the open road use the route's speed
// planner. During parking the hold switch, lamps and actual observations are
// independent inputs. No demo, steering or observation shortcuts are enabled.
for(const weather of [0,1,2])test('Complete two-stage drive using lane and parking assistance / '+weather,()=>{
  const r=makeDrive('exam',202612)
  const a=new Simulation(r,0,r.length,0,{...options,weather,feedback:true})
  const opts=driveSettings(a,{})
  assert.equal(opts.demo,false)
  let steering=0,started=false
  for(let i=0;i<90*680&&!a.finished&&!a.hit&&!a.failed;i++){
    const m=a.parking,s=a.loc.s
    let key
    if(m&&!m.finished&&m.zone===r.atPark(s)){
      if(m.parkedAt==null&&a.car.signal!==-1)a.toggleSignal(-1)
      if(m.parkedAt!=null&&a.car.signal!==1)a.toggleSignal(1)
      key={...blankInput(),parkAssist:!m.aid?.waitRelease,mirror:i%91===0||i%91===45,mirrorSide:i%91===0?0:1}
      if(m.zone.reverse&&(m.parkedAt==null||!m.aid?.cleared))key.look=i%160<68?2.89:0
      else if(m.parkedAt!=null)key.look=i%160<68?1.87:0
    }else{
      key=a.demoDriver(weather===2)
      key.mirror=i%168===0||i%168===78||key.brake>.06
      key.mirrorSide=i%168===78?1:0
      const approaching=r.junctions.find(j=>j.line>s&&j.line-s<20)
      if(approaching)key.look=approaching.kind==='round'?1.87:approaching.turn*1.87
      else if(s>r.uturn.entry-16&&s<r.uturn.entry-3)key.look=1.87
      else if(s>r.change.a+162&&s<r.change.a+201)key.look=1.87
      if(s>=r.change.a+190&&!started){started=true;steering=62}
      if(steering>0){steering--;key.steer=1}
    }
    a.tick(dt,key,opts)
  }
  assert.equal(a.finished,true)
  assert.equal(a.log.filter(e=>e.kind==='assist').length,2)
  assert.equal(a.log.filter(e=>e.kind==='uturn').length,1)
  assert.equal(scorecard(a).passed,true)
  assert.deepEqual(a.reports,[])
  assert.match(scorecard(a).title,/含辅助/)
})

test('U accepts stops alongside the red car and waits for a fresh press after braking mid-arc',()=>{
  for(const offset of [5.1,7.2,7.51,7.56,8.35,9.5,10.2]){
   const a=new Simulation(makeDrive('reverse',202612))
   a.spawn(a.r.park.center+offset)
   a.toggleSignal(-1)
   let paused=0,start=null,prev='',when=0
   for(let i=0;i<90*75&&!a.hit&&a.parking.parkedAt==null;i++){
     const hint=parkingPrompt(a)
     if(hint!==prev){when=i;prev=hint}
     if(i===when+70){
       if(hint.includes('X 看'))a.review.toggleMirror(a.time)
       if(hint.includes('K 回头')){
         if(a.review.pinned)a.review.toggleMirror(a.time)
         a.controls.press('KeyK')
       }
     }
     if(!paused&&a.parking.reversed&&a.loc.s<a.r.park.center+3)paused=i
     const since=i-paused,brake=paused&&since<70?1:0,parkAssist=!paused||since<170||since>220
     a.tick(1/90,{...blankInput(),brake,parkAssist},options)
     if(paused&&since===80)start=a.loc.s
     if(paused&&since===156)assert.equal(a.loc.s,start)
   }
   assert.notEqual(start,null)
   assert.ok(a.parking.parkedAt>0,'offset '+offset+' last prompt '+prev)
   assert.ok(parkingInfo(a).parallel)
   assert.equal(a.parking.moves,2)
   assert.equal(a.hit,null)
   assert.deepEqual(a.reports,[])
  }
})
