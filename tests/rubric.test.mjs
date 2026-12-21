import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,blankInput} from '../src/simulation.js'
import {makeDrive} from '../src/journey.js'
import {scorecard,assessDrive} from '../src/assessment.js'
import {stageDecision,taskAt,moveObservation} from '../src/rubric.js'
import {parkingTick,parkingInfo} from '../src/parking.js'
import {trainingPage} from '../src/training.js'

const r=makeDrive('exam',202612)
const dt=1/90
const step=(a,input={},ticks=1)=>{
  for(let i=0;i<ticks;i++)a.tick(dt,{...blankInput(),...input},{...a.examConfig})
}
test('Task feedback is scoped to the manoeuvre and grouped by assessed item',()=>{
  const approach=r.junctions[0].line
  const a=new Simulation(r,approach-100)
  assert.equal(taskAt(r,a.loc.s),null)
  a.mark('mirror','刹车前未查看后视镜',2)
  assert.deepEqual(a.reports,[])
  a.mark('other','关键事件',5,0,'关键')
  assert.equal(scorecard(a).critical,1)
  a.spawn(approach-60)
  a.mark('mirror','刹车前未查看后视镜',2)
  a.time+=10
  a.mark('mirror','再次刹车未查看后视镜',2)
  a.mark('exam-look1','路口前未记录到转头观察',3)
  assert.equal(scorecard(a).items,1)
  a.spawn(r.junctions[1].line-50)
  a.time+=10
  a.mark('mirror','下一路口',2)
  assert.equal(scorecard(a).items,2)
  assert.equal(a.points,100)
  assert.ok(a.reports.every(e=>e.lose===0))
})
test('Manual braking is still graded in practice but the road test only records observation on relevant tasks',()=>{
  const approach=r.junctions[0].line
  for(const start of [approach-50,approach-100]){
    const a=new Simulation(r,start);a.car.v=5
    step(a,{brake:1})
    assert.equal(a.observations.length,1)
    assert.equal(a.reports.length,start===approach-50?1:0)
    assert.equal(a.points,100)
    if(a.reports.length)assert.equal(a.reports[0].severity,'操作')
  }
  const b=new Simulation(makeDrive('curb',818,20));b.car.v=5
  step(b,{brake:1})
  assert.equal(b.points,98)
})
test('A partial check and missing all observation are distinct on departure',()=>{
  const a=new Simulation(r),v=a.review
  assert.equal(moveObservation(v,0).severity,'关键')
  v.mirrors[2]=0
  assert.equal(moveObservation(v,0).severity,'操作')
  v.mirrors[1]=0
  assert.equal(moveObservation(v,0).text,'未检查右后盲区')
  v.shoulders[1]=0
  assert.equal(moveObservation(v,0),null)
  assert.equal(moveObservation(v,60,{since:0}),null)
  assert.equal(moveObservation(v,60,{since:2}).severity,'关键')
})
for(const [kind,tier] of [['none','关键'],['late','操作'],['cancelled','操作'],['timely',null]]){
  test('Moving away signal / '+kind,()=>{
    const a=new Simulation(r)
    if(kind!=='none')a.toggleSignal(1)
    step(a,{},kind==='late'?60:300)
    if(kind==='cancelled')a.toggleSignal(1)
    step(a,{gas:1},8)
    const turn=a.reports.find(e=>e.key.endsWith('-moveSignal'))
    assert.equal(turn?.severity??null,tier)
    if(kind==='cancelled')assert.match(turn.text,/过早取消/)
    assert.equal(a.reports.filter(e=>e.key.endsWith('-moveLook')).length,1)
  })
}
test('A kerb graze, one wheel on the kerb and two wheels on it are graded separately',()=>{
  for(const [distance,yaw,severity] of [[.88,0,undefined],[.95,.12,'关键'],[.80,0,'危险']]){
    const a=new Simulation(r,r.park.center)
    const m=a.parking
    m.arrivalChecked=true
    a.loc.d=r.park.curb+distance
    a.car.h=a.loc.p.h+yaw
    parkingTick(a,dt,blankInput(),false,a.loc.s)
    assert.equal(a.reports[0]?.severity,severity)
    assert.equal(!!a.failed,severity==='危险')
  }
})
test('A legal but imprecise stop is reviewable without forcing a restart. The whole car must be in the bay',()=>{
  for(const [offset,accepted] of [[1.31,true],[1.65,false]]){
    const a=new Simulation(r,r.park.center+2.65)
    const m=a.parking
    m.arrivalChecked=m.reversed=true
    m.moves=5;m.started=0;a.time=124
    a.loc.d=r.park.curb+offset
    assert.equal(parkingInfo(a).inBay,accepted)
    parkingTick(a,dt,{...blankInput(),hand:true},false,a.loc.s)
    assert.equal(m.parkedAt!=null,accepted)
    assert.equal(a.reports.length,1)
    assert.equal(a.reports[0].item,'泊车操作')
    assert.equal(a.reports[0].severity,'操作')
  }
})
test('A sustained speeding event replaces its provisional critical error on escalation',()=>{
  const a=new Simulation(r,r.park.start-100)
  a.car.v=(r.limit(a.loc.s)+6)/3.6
  assessDrive(a,1,a.loc.s,false,false)
  assert.equal(scorecard(a).critical,1)
  assessDrive(a,4,a.loc.s,false,false)
  assert.equal(scorecard(a).critical,0)
  assert.equal(scorecard(a).severe,1)
  assert.match(a.failed,/超速/)
})
test('Short following gaps are graded once per incident, with escalation below one second',()=>{
  const a=new Simulation(r,r.stage2-110)
  a.car.v=10
  a.traffic.front=18.5
  assessDrive(a,1.5,a.loc.s,false,false)
  assessDrive(a,4,a.loc.s,false,false)
  assert.equal(scorecard(a).critical,1)
  a.traffic.front=11
  assessDrive(a,1.5,a.loc.s,false,false)
  assert.equal(scorecard(a).critical,0)
  assert.equal(scorecard(a).severe,1)
  assert.match(a.failed,/跟车/)
})
test('Simulated thresholds use completed tasks, stage-one and total critical counts, no practice point gate',()=>{
  for(const [one,two,ok] of [[1,1,true],[0,2,true],[2,0,false],[1,2,false]]){
    const a=new Simulation(r)
    a.log.push(...['depart','park','depart'].map(kind=>({time:0,s:0,kind,text:kind})))
    a.parking.phase='done'
    a.points=0
    for(let i=0;i<one;i++)a.mark('incident'+i,'第一阶段错误',6,0,'关键')
    a.stageOne=stageDecision(a)
    a.spawn(r.stage2+99)
    for(let i=0;i<two;i++)a.mark('incident'+i,'第二阶段错误',6,0,'关键')
    a.finished=true
    assert.equal(scorecard(a).passed,ok)
    const report=trainingPage('finish',a,{},'')
    assert.doesNotMatch(report,/\/ 100|80 分|undefined|NaN|−0/)
    if(one+two>2)assert.match(report,/超过模拟上限/)
  }
})
