import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {examSettings,driveSettings,recentErrors,examSummary} from '../src/exam.js'
import {trainingPage} from '../src/training.js'
import {scorecard} from '../src/assessment.js'

const road=makeDrive('exam',202612)
const attempt=(config,start=0)=>new Simulation(road,start,road.length,0,config)
function advance(sim,seconds,keys={}){
  const options=driveSettings(sim,{demo:false,assist:1,weather:0})
  for(let i=0;i<Math.round(seconds*90)&&!sim.hit&&!sim.failed;i++){
    sim.tick(1/90,{...blankInput(),...keys},options)
  }
}
test('Exam defaults to lane keeping, parking assistance and feedback. Only valid per-attempt preferences are accepted',()=>{
  const original={assist:2,weather:0,feedback:true,parkingAid:true,englishVoice:false,chineseHints:true}
  assert.deepEqual(examSettings(),original)
  assert.deepEqual(examSettings({assist:3,weather:10,feedback:'false'}),original)
  assert.deepEqual(examSettings(null,2),{...original,weather:2})
  const draft={assist:2,feedback:true,weather:1,parkingAid:false}
  const a=attempt(draft)
  draft.assist=0;draft.feedback=false
  assert.equal(examSummary(a.examConfig),'车道保持　·　即时提醒　·　黄昏　·　手动停车')
  assert.equal(Object.isFrozen(a.examConfig),true)
  assert.deepEqual(attempt().examConfig,original)
  const opts={demo:true,assist:1,weather:0,seat:1}
  const live=driveSettings(a,opts)
  assert.deepEqual(live,{...original,weather:1,parkingAid:false,demo:false,seat:1})
  assert.equal(opts.assist,1)
  const menu=trainingPage('exam',a,{examDraft:a.examConfig,checks:7},'')
  assert.equal(menu.match(/role="radiogroup"/g).length,4)
  assert.equal(menu.match(/type="radio"/g).length,10)
  assert.equal(menu.match(/type="checkbox"/g).length,3)
  assert.equal(menu.match(/data-ready=/g).length,1)
  assert.doesNotMatch(menu,/data-action="sit"[^>]*disabled/)
  assert.match(trainingPage('exam',a,{checks:0},''),/data-action="sit"[^>]*disabled/)
  assert.match(trainingPage('pause',a,opts,''),/车道保持　·　即时提醒　·　黄昏/)
})
test('Feedback shows graded observations without affecting the assessment, the examiner or the final report',()=>{
  const runs=[false,true].map(feedback=>{
    const a=attempt({assist:1,feedback})
    advance(a,.46,{gas:1});advance(a,.6,{brake:1})
    assert.equal(a.message,null)
    assert.equal(a.warn,null)
    assert.equal(a.points,100)
    assert.deepEqual(a.reports.map(e=>[e.severity,e.key,e.lose]),[['关键','park0-moveSignal',0],['关键','park0-moveLook',0]])
    assert.deepEqual(recentErrors(a),feedback?a.reports:[])
    const report=trainingPage('finish',a,{weather:0},'')
    assert.match(report,/起步前未打右灯/)
    assert.match(report,/未检查内镜或右镜、右后盲区/)
    assert.doesNotMatch(report,/−0|\/ 100|undefined|NaN|80 分/)
    assert.match(report,feedback?/即时提醒/:/仅复盘/)
    advance(a,5)
    assert.deepEqual(recentErrors(a),[])
    return a
  })
  assert.deepEqual(runs[0].reports,runs[1].reports)
  assert.deepEqual(scorecard(runs[0]),scorecard(runs[1]))
})
test('Normal practice and the silent mixed route do not inherit exam configuration',()=>{
  const opts={assist:2,weather:2,demo:true,examDraft:{feedback:true,assist:2,weather:1}}
  const mixed=new Simulation(makeDrive('mix',813225))
  const parking=new Simulation(makeDrive('depart'))
  assert.strictEqual(driveSettings(parking,opts),opts)
  assert.equal(driveSettings(mixed,opts).assist,0)
  assert.equal(driveSettings(mixed,opts).demo,false)
  assert.equal(driveSettings(mixed,opts).weather,2)
  mixed.mark('mirror','刹车前未查看后视镜',2)
  assert.deepEqual(recentErrors(mixed),[])
  assert.equal(mixed.message,null)
  assert.equal(mixed.points,98)
})
test('Three correction strengths yield distinct trajectories. The driver always steers away from the kerb',()=>{
  const deviation=[]
  for(const assist of [0,1,2]){
    const a=attempt({assist},road.stage2-110)
    a.car.h+=.12;a.car.v=9
    advance(a,1.22)
    deviation.push(Math.abs(a.loc.err))
    const b=attempt({assist})
    advance(b,.91,{gas:1})
    assert.equal(b.car.wheel,0)
  }
  assert.ok(deviation[0]>deviation[1]&&deviation[1]>deviation[2])
  assert.ok(deviation[2]<.35)
})
test('Lane keeping waits for deliberate steering in the two-lane exam section',()=>{
  for(const move of [false,true]){
    const a=attempt({assist:2,feedback:true},road.change.a+111)
    a.stageOne={items:0,critical:0};a.car.v=10
    const drive=(secs,extra={})=>{
      for(let tick=0;tick<Math.round(secs*90);tick++)advance(a,1/90,{gas:a.car.v<10?1:0,...extra})
    }
    drive(2.7);a.toggleSignal(1);drive(1.62)
    a.review.toggleMirror(a.time,0);drive(.6)
    a.review.toggleMirror(a.time,1);drive(.6)
    a.review.toggleMirror(a.time,1);drive(.57,{look:1.87});drive(.35)
    if(move)drive(.68,{steer:1})
    drive(9.5)
    assert.ok(a.loc.s>road.change.a+260)
    assert.equal(!!a.manoeuvre.changed,move)
    assert.ok(Math.abs(a.loc.d-(move?-1.8:-5.4))<.05)
    assert.deepEqual(a.reports,[])
  }
})
