import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute,offset} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {stopGap,stopWindow,stripeWidth,displaySpeed} from '../src/stopping.js'
import {brakeTable,trainingPage} from '../src/training.js'
import {scorecard} from '../src/assessment.js'

const step=(a,seconds,input={})=>{
  for(let n=0;n<Math.round(seconds*90)&&!a.hit&&!a.failed;n++)
    a.tick(1/90,{...blankInput(),...input},{assist:2,weather:0})
}
const mirrors=a=>a.reports.filter(x=>x.key==='mirror')
const misses=a=>a.reports.filter(x=>/^(?:fatal-)?stop/.test(x.key))
const straight=makeRoute(0)
function glance(a,side=0){
  a.review.toggleMirror(a.time,side)
  step(a,1/90)
  a.review.toggleMirror(a.time,side)
}

for(const seconds of [4.9,5,5.2,7.5,9,13]){
  test('Same approach, '+seconds+' s after closing X counts for braking',()=>{
    const a=new Simulation(straight,0,400,3)
    a.car.v=11
    glance(a)
    step(a,seconds)
    step(a,.15,{brake:.3})
    const ev=a.observations[0]
    assert.equal(a.points,100)
    assert.equal(ev.seen,true)
    assert.ok(Math.abs(ev.age-seconds)<.02)
    assert.match(brakeTable(a),/内镜 · .*秒前，已计入/)
    assert.equal(mirrors(a).length,0)
  })
}
test('One slowdown can include several brake applications, even without a second look',()=>{
  for(const checked of [true,false]){
    const a=new Simulation(straight,0,400,3)
    a.car.v=11
    if(checked)glance(a,-1)
    for(let n=0;n<3;n++){
      step(a,.25,{brake:.22})
      step(a,2.7)
    }
    assert.equal(a.observations.length,1)
    assert.equal(a.observations[0].seen,checked)
    assert.equal(mirrors(a).length,checked?0:1)
  }
})
test('Coasting more than 60 m at road speed between brake applications is still one slowdown',()=>{
  for(const speed of [12,15,18,22]){
    const a=new Simulation(straight,0,400,3)
    a.car.v=speed
    step(a,.2,{mirror:true})
    step(a,.4,{brake:.2})
    const first=a.distance
    step(a,5.4)
    if(speed>=15)assert.ok(a.distance-first>60)
    step(a,.6,{brake:.2})
    assert.equal(a.observations.length,1)
    assert.equal(a.points,100)
  }
})
test('Emergency stops appear in the log but never lower the mirror ratio',()=>{
  const a=new Simulation(makeDrive('mix',1))
  a.traffic.front=6;a.car.v=9
  a.review.beforeMotion(a,{...blankInput(),brake:1},false)
  assert.ok(a.observations[0].urgent)
  assert.equal(scorecard(a).total,0)
  const html=trainingPage('finish',a,{weather:0},'')
  assert.match(html,/紧急制动，免评查镜/)
  assert.doesNotMatch(html,/刹车前未查看|0 \/ 1</)
})
test('A glance covers both a slow nudge and a fresh acceleration towards the same STOP line',()=>{
  const r=makeRoute(3)
  for(const [gasTime,adjustment] of [[.59,true],[1.05,false]]){
    const a=new Simulation(r,r.marks.stop-12,228,3)
    a.car.v=5
    a.toggleSignal(1)
    glance(a)
    step(a,1.3,{brake:1})
    assert.equal(a.car.v,0)
    step(a,4)
    step(a,gasTime,{gas:1})
    assert.ok(a.car.v>1.4)
    step(a,.9,{brake:1})
    assert.equal(a.observations.length,adjustment?1:2)
    assert.equal(mirrors(a).length,0)
    assert.ok(a.observations.every(ev=>ev.seen))
    assert.equal(brakeTable(a).includes('停车线前低速微调'),adjustment)
    assert.ok(a.loc.s<r.marks.stop-2.12)
  }
})

test('A stop or re-acceleration does not consume a glance in the thirty-second window',()=>{
  for(const halt of [false,true]){
    const a=new Simulation(straight,0,400,3)
    a.car.v=6;glance(a,1)
    step(a,halt?1.1:.32,{brake:1})
    if(halt)assert.equal(a.car.v,0)
    step(a,1.1,{gas:1})
    step(a,.2,{brake:.3})
    assert.equal(a.observations.length,2)
    assert.deepEqual(a.observations.map(e=>e.seen),[true,true])
    assert.equal(mirrors(a).length,0)
    assert.match(brakeTable(a),/右镜 · .*已计入/)
  }
})
test('On the open road a direction, traffic or distance change only expires a look beyond 30 s',()=>{
  for(const seconds of [14,29.9,30,31])for(const [situation,expected] of [['turn',/新方向/],['car',/车流已变化/],['trip',/已行驶/]]){
    const a=new Simulation(straight,0,500,1)
    a.car.v=9;glance(a)
    a.time+=seconds
    a.distance+=situation==='trip'?220:40
    if(situation==='car')a.rear.id--
    if(situation==='turn')a.car.h+=Math.PI/2
    a.review.beforeMotion(a,{...blankInput(),brake:.4},false)
    assert.equal(a.observations[0].seen,seconds<=30)
    if(seconds<=30){
      assert.equal(mirrors(a).length,0)
      continue
    }
    assert.match(mirrors(a)[0].text,expected)
    assert.match(brakeTable(a),expected)
    assert.match(brakeTable(a),/内镜 · 31.0 秒前/)
  }
})
test('Speed display never rounds a moving car down to zero',()=>{
  for(const v of [.01,.03,.045,.055,.10,.13,-.07])assert.ok(Number(displaySpeed(v))>0)
  assert.equal(displaySpeed(0),'0')
  assert.equal(displaySpeed(.1),'0.4')
})

const routes={town:makeRoute(3),exam:makeDrive('exam',202612),mix:makeDrive('mix',8)}
const barFor=r=>r.stopBar||r.junctions.find(j=>j.kind==='stop').bar
const setUp=(r,line,d)=>{
  const a=new Simulation(r,line-2.12-d,r.length,3)
  if(r.town)a.traffic.clocks.junction=-40
  else a.traffic.clocks['j'+line]=-40
  return a
}
const creep={gas:1,creep:true}
for(const [mode,r] of Object.entries(routes)){
  const bar=barFor(r),line=bar.line
  test(mode+' / a stop 3.5 m back survives a long wait and another nudge',()=>{
    const a=setUp(r,line,3.5)
    a.toggleSignal(1)
    step(a,.3,{look:1.87})
    step(a,9,{brake:1})
    const state=a.junctionState[line]
    assert.equal(state.stopped,true)
    assert.ok(Math.abs(state.stopGap-3.34)<.03)
    assert.equal(state.passed,undefined)
    if(r.town){
      assert.match(a.warn.text,/已停稳/)
      assert.ok(Math.abs(a.navDistance(a.nav())-state.stopGap)<.001)
    }else assert.equal(a.warn,null)
    step(a,1,creep);step(a,1,{brake:1});step(a,3.2,creep)
    assert.equal(state.passed,true)
    assert.equal(misses(a).length,0)
    assert.equal(a.log.filter(e=>e.kind==='stop').length,1)
    assert.equal(a.reports.some(x=>x.key.startsWith('exam-look')),false)
    assert.ok(!a.failed&&!a.hit)
    if(!r.town){
      assert.match(trainingPage('finish',a,{weather:0},''),/STOP 已停稳 · 距黄线 3.3 米/)
      assert.doesNotMatch(trainingPage('pause',a,{},''),/STOP 已停稳/)
    }
  })
  test(mode+' / a moment at rest is recorded as short of the extra 3 seconds',()=>{
    const a=setUp(r,line,.65)
    a.toggleSignal(1)
    step(a,1/90,{brake:1})
    step(a,1.7,creep)
    assert.equal(a.junctionState[line].passed,true)
    assert.equal(misses(a).length,1)
    assert.match(misses(a)[0].text,/不足 3 秒/)
    assert.equal(a.log.filter(x=>x.kind==='stop').length,0)
  })
  test(mode+' / a distant stop alone is distinct from rolling through',()=>{
    for(const recheck of [false,true]){
      const a=setUp(r,line,stopWindow+3)
      a.toggleSignal(1)
      step(a,.5,{brake:1})
      assert.ok(a.junctionState[line].early>stopWindow)
      step(a,4.8,creep)
      if(recheck)step(a,3.6,{brake:1})
      step(a,5,creep)
      assert.ok(a.junctionState[line].passed)
      assert.equal(misses(a).length,recheck?0:1)
      if(!recheck)assert.match(misses(a)[0].text,/停得较远.*8.8 米/)
    }
  })
  test(mode+' / a rolling approach is not silently counted as a stop',()=>{
    const a=setUp(r,line,1)
    a.car.v=.1
    step(a,1/90)
    assert.ok(!a.junctionState[line].stopped)
    const lowest=displaySpeed(a.car.v)
    assert.ok(Number(lowest)>0)
    if(r.town)assert.match(a.warn.text,/仍在移动/)
    step(a,2,creep)
    assert.equal(misses(a).length,1)
    assert.ok(misses(a)[0].text.includes('最低车速 '+lowest+' km/h'))
    assert.equal(a.log.some(e=>e.kind==='stop'),false)
  })
  test(mode+' / distance uses the leading corner and the actual angle of the paint',()=>{
    for(const angle of [-.3,0,.3]){
      const reach=2.12*Math.cos(angle)+.9*Math.abs(Math.sin(angle))
      const c=offset(bar,0,-1-reach-stripeWidth/2)
      c.h+=angle
      assert.ok(Math.abs(stopGap(c,bar)-1)<1e-6)
    }
  })
}
for(const side of [-1,1]){
  test((side<0?'Left GIVE WAY':'Right STOP')+' / only a same-side shoulder check counts',()=>{
    const r=routes.exam,j=r.junctions.find(v=>v.kind!=='round'&&v.turn===side)
    for(const look of [1.87*side,-1.87*side,2.89,0]){
      const a=setUp(r,j.line,4)
      a.toggleSignal(side)
      if(side>0)step(a,3.2,{brake:1})
      else a.car.v=1.22
      if(look===0)a.review.toggleMirror(a.time,side)
      step(a,.45,{look,...creep})
      if(look===0)a.review.toggleMirror(a.time,side)
      step(a,4,creep)
      assert.ok(a.log.some(e=>e.kind==='junction'))
      assert.equal(misses(a).length,0)
      assert.equal(a.log.some(e=>e.kind==='stop'),side>0)
      const flag=a.reports.find(x=>x.key.startsWith('exam-look'))
      assert.equal(!!flag,look!==1.87*side)
      if(flag){
        assert.match(flag.text,side>0?/右后盲区.*L/:/左后盲区.*J/)
        assert.equal(flag.severity,'操作')
        assert.equal(flag.lose,0)
      }
    }
  })
}
