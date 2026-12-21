import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {offset,wrap} from '../src/roads.js'
import {examCommand} from '../src/assessment.js'
import {practiceSettings,practicePlan,uturnLesson,practicePage} from '../src/setup.js'
import {trainingPage} from '../src/training.js'
import {assessTurn,turnBoundary} from '../src/uturn.js'
import {beginnerMemo,memoDocument} from '../src/memo.js'

const dt=1/90
const exam=makeDrive('exam',202612)
const practice=makeDrive('uturn',818)
function begin(r,at=r.uturn.lo,weather=0,rear=3){
  const a=new Simulation(r,at,r.length,rear,{assist:2,weather,feedback:true})
  a.stageOne={critical:0,items:0}
  return a
}

test('U-turn is last in the exam and is directly selectable in practice',()=>{
  assert.equal(exam.features.at(-1).type,'uturn')
  assert.ok(exam.uturn.lo>exam.stage2&&exam.uturn.entry>exam.crossings.at(-1).at)
  const a=begin(exam,exam.uturn.entry-95)
  assert.equal(examCommand(a),'uturn')
  const setting=practiceSettings({group:1,lesson:uturnLesson})
  assert.equal(practicePlan(setting).mode,'uturn')
  assert.match(practicePage({practiceDraft:setting},''),/U 形掉头/)
  const settings=trainingPage('exam',a,{weather:0},'')
  assert.match(settings,/先练掉头/)
  assert.match(settings,/新手备忘录/)
  assert.match(settings,/三点掉头/)
  assert.match(settings,/模拟器.*加练/)
  assert.ok(!practice.exam&&practice.practice)
  assert.equal(examCommand(begin(practice)),'')
})

test('Memo covers practical checks and distinguishes training rules from the road code',()=>{
  const body=beginnerMemo()
  assert.equal(body.match(/class="nzSheet"/g).length,2)
  assert.equal(body.match(/<svg /g).length,3)
  for(const word of ['J / K / L','Z / X / C','同侧盲区','右肩','单车道桥','实际规则未设固定秒数','GIVE WAY','三点掉头','20 km/h','小环岛'])assert.ok(body.includes(word),word)
  const standalone=memoDocument('body{}')
  assert.ok(standalone.includes(body))
  assert.match(standalone,/window.print/)
  assert.doesNotMatch(standalone,/<script|<iframe|<img /i)
  assert.ok(Array.from(body.matchAll(/href="([^"]+)"/g),m=>m[1]).every(url=>new URL(url).hostname.endsWith('nzta.govt.nz')))
})

// Keyboard pedal, brake, lamp, mirror and head inputs. No scripted driving,
// no direct vehicle position changes and no automatically supplied checks.
function drive(a,{weather=0,side=0,head='KeyL',signal=true,straight=false}={}){
  const u=a.r.uturn
  let looked=false,lit=false,checked=false,blocked=false,peak=0,passing=false,turned=false
  for(let n=0;n<90*90&&!a.hit&&!a.failed&&!a.finished;n++){
    const s=a.loc.s,dist=u.entry-s,v=a.car.v
    const input={...blankInput(),keyThrottle:true}
    if(!looked&&dist<95){
      if(side!==null)a.review.toggleMirror(a.time,side)
      looked=true
    }
    if(dist<88&&a.review.pinned)a.review.toggleMirror(a.time,side)
    if(!lit&&dist<66){if(signal)a.toggleSignal(1);lit=true}
    if(!checked&&dist<9&&!a.traffic.turnBlocked){
      if(head)a.controls.press(head)
      checked=true
    }
    const waiting=a.traffic.turnBlocked&&dist>2.3&&dist<34
    if(waiting)blocked=true
    const target=dist>51||s>u.leave+8?9.8:dist>25?5.5:3.1
    if(waiting&&dist<7+v*v/6)input.brake=1
    else if(v>target+.8)input.brake=.30
    else if(v<target-.18)input.gas=1
    a.tick(dt,input,{assist:straight&&dist<20?0:2,weather})
    passing||=a.rear.state==='fork'
    turned||=a.manoeuvre.turned===true
    peak=Math.max(peak,Math.abs(a.loc.err))
  }
  return {blocked,peak,passing,turned}
}

for(const r of [exam,practice])for(const weather of [0,1,2]){
  test(r.mode+' / manual U-turn, yields to oncoming vehicles and returns on the left / '+weather,()=>{
    const a=begin(r,r.uturn.lo,weather,1)
    const result=drive(a,{weather,side:weather===1?1:0})
    assert.ok(result.blocked)
    assert.ok(result.peak<.6)
    assert.ok(result.turned)
    assert.equal(a.hit,null)
    assert.equal(a.finished,true)
    assert.equal(a.car.signal,0)
    assert.ok(Math.abs(wrap(a.car.h-r.uturn.origin.h-Math.PI))<.1)
    assert.ok(a.loc.d<0)
    assert.equal(a.log.filter(e=>e.kind==='uturn').length,1)
    const recap=trainingPage('finish',a,{weather},'')
    assert.match(recap,weather===1?/入弯前　已看右镜/:/入弯前　已看内镜/)
    assert.match(recap,/已查右后盲区 · 右灯 [0-9.]+ 秒/)
    assert.deepEqual(a.reports,[])
    assert.equal(a.review.looks,1)
    assert.equal(a.observations.every(e=>e.seen),true)
    if(r.exam)assert.equal(examCommand(a),'finish')
    if(r.practice)assert.match(trainingPage('finish',a,{weather},''),/掉头练习完成/)
    assert.ok(result.passing,'following car continues straight')
  })
}

test('The wrong shoulder and the rear window cannot replace a right shoulder check',()=>{
  for(const head of [null,'KeyJ','KeyK']){
    const a=begin(exam)
    drive(a,{head})
    assert.equal(a.finished,true)
    assert.deepEqual(a.reports.map(e=>e.key),['uturnCheck'])
    assert.equal(a.reports[0].item,'观察')
    assert.match(a.reports[0].text,/右后盲区/)
    assert.doesNotMatch(a.reports[0].text,/右镜/)
    assert.match(a.log.find(e=>e.kind==='uturn').detail,/未查右后盲区/)
  }
})

test('U-turn mirror and lamp errors are distinct from head checks',()=>{
  const a=begin(practice)
  drive(a,{side:-1})
  assert.match(a.reports.find(e=>e.key==='uturnCheck').text,/内镜或右镜/)
  const b=begin(exam)
  drive(b,{signal:false})
  assert.deepEqual(b.reports.map(e=>e.key),['uturnSignal'])
  assert.equal(b.reports[0].severity,'关键')
  assert.equal(b.failed,undefined)
})

test('U-turn judge distinguishes 2.999 s, 3 s, and cancelling during the turn',()=>{
  const u=exam.uturn
  for(const age of [2.999,3]){
    const a=begin(exam,u.entry-2)
    a.toggleSignal(1)
    a.time=age
    a.loc.s=u.entry-2
    assessTurn(a,u.entry-2.01,dt,true)
    assert.equal(a.reports.length,age<3?1:0)
    a.toggleSignal(1)
    a.loc.s=u.entry+1
    assessTurn(a,u.entry,dt,true)
    assert.equal(a.reports.length,1)
    assert.equal(a.reports[0].item,'信号')
    assert.match(a.reports[0].text,age<3?/不足 3 秒/:/取消右灯/)
  }
})

test('Ignoring an oncoming vehicle terminates the exam even if the signal is on',()=>{
  const u=exam.uturn,a=begin(exam,u.entry-9)
  a.car.v=3.5
  a.toggleSignal(1)
  a.time=5
  a.traffic.clocks.uturn=a.time-6
  for(let i=0;i<240&&!a.failed&&!a.hit;i++)a.tick(dt,blankInput(),{weather:0,assist:2})
  assert.match(a.failed,/掉头未让对向来车/)
  assert.equal(a.reports[0].severity,'危险')
  assert.equal(a.car.v,0)
  assert.ok(!a.manoeuvre.turned)
})

test('The median blocks shortcuts, the opening is clear, and driving straight cannot finish',()=>{
  const u=practice.uturn
  for(const f of [-18,21])assert.match(turnBoundary(u,offset(u.origin,-1,f)),/分隔带/)
  assert.equal(turnBoundary(u,offset(u.origin,0,5)),'')
  assert.match(turnBoundary(u,offset(u.origin,12,4)),/路缘/)
  const a=begin(practice)
  drive(a,{straight:true})
  assert.ok(a.hit)
  assert.ok(!a.finished&&!a.log.some(e=>e.kind==='uturn'))
})
