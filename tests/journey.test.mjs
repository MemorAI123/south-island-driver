import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {instructor,scorecard} from '../src/assessment.js'
import {trainingPage} from '../src/training.js'
import {touching} from '../src/traffic.js'

const dt=1/90
const advance=(a,seconds,controls={},assist=0)=>{
  for(let i=0;i<Math.round(seconds*90)&&!a.finished&&!a.hit&&!a.failed;i++){
    a.tick(dt,{...blankInput(),...controls},{weather:0,assist,demo:false})
  }
}
test('Reproducible through routes include branches, bridges in both directions, villages and a passing lane',()=>{
  let orders=new Set(),turns=new Set(),sides=new Set(),specials=new Set()
  for(let seed=123000;seed<123050;seed++){
    const r=makeDrive('mix',seed)
    assert.equal(r.silent,true)
    assert.deepEqual(r.bridges.map(b=>b.yield).sort(),[false,true])
    assert.equal(r.passes.length,1)
    assert.ok(r.length>6200&&r.length<7700)
    assert.equal(r.crossings.length,1)
    assert.ok(!!r.rail!==!!r.stockAt)
    const j=r.junctions.find(j=>j.kind==='round')
    turns.add(j.turn);sides.add(r.bay.side);specials.add(r.rail?'rail':'stock')
    orders.add(r.features.map(q=>q.type).join())
    for(let i=1;i<r.pts.length;i++){
      const p=r.pts[i-1],q=r.pts[i]
      const ds=Math.hypot(q.x-p.x,q.z-p.z,q.y-p.y)
      assert.ok(ds>.48&&ds<1.75,'continuous axis '+i+' '+ds)
    }
    if(seed===123000)assert.deepEqual(makeDrive('mix',seed).pts,r.pts)
  }
  assert.ok(orders.size>40)
  assert.deepEqual([...turns].sort(),[1,2,3])
  assert.equal(sides.size,2)
  assert.equal(specials.size,2)
})

for(const [mode,seed] of [['exam',202612],['mix',100],['mix',818],['mix',777777]]){
  for(const weather of [0,2])test('End-to-end 90 Hz simulation / '+mode+' '+seed+' / '+weather,()=>{
    const r=makeDrive(mode,seed),a=new Simulation(r)
    const empty=new Set()
    for(let i=0;i<90*1200&&!a.hit&&!a.finished&&!a.failed;i++){
      // The reference controller is used only in this headless fixture. The
      // interactive exam and trip explicitly disable both guidance and demos.
      a.tick(dt,null,{weather,demo:true})
      if(i%6===0){
        assert.equal(a.warn,null)
        assert.equal(a.message,null)
        if(r.mixed)assert.equal(instructor(a),'')
        empty.add(a.rear.enabled)
        if(a.rear.enabled)assert.ok(!a.traffic.cars.some(c=>touching(a.rear,c)))
      }
    }
    assert.equal(a.hit,null)
    assert.equal(a.failed,undefined)
    assert.ok(a.finished)
    assert.deepEqual(a.reports,[])
    const score=scorecard(a)
    assert.equal(score.passed,true)
    assert.equal(score.rows.every(q=>q.past),true)
    assert.equal(empty.size,2)
    const actions=a.log.map(q=>q.kind)
    if(r.mixed){
      for(let key of ['walk','junction','bay',r.rail?'rail':'stock','arrival'])assert.ok(actions.includes(key),key)
      assert.equal(actions.filter(k=>k==='bridge').length,2)
      assert.ok(actions.includes('exit')||actions.includes('gone'))
    }else{
      assert.ok(a.stageOne.items===0&&a.stageOne.critical===0)
      for(let key of ['depart','park','stage','change','bridge'])assert.ok(actions.includes(key),key)
    }
  })
}

test('Random trips can start with an empty road behind or with different follower vehicles',()=>{
  const modes=new Set()
  for(let n=121201;n<=121216;n++){
    const {rear}=new Simulation(makeDrive('mix',n))
    modes.add(rear.enabled?rear.kind:'empty')
  }
  assert.ok(modes.has('empty')&&modes.size>3)
})

test('The mock test terminates for dangerous speed and the first stage cannot be skipped',()=>{
  const r=makeDrive('exam',202612),a=new Simulation(r,7)
  a.car.v=18
  advance(a,.06)
  assert.match(a.failed,/超速/)
  assert.equal(scorecard(a).severe,1)
  const b=new Simulation(r,r.stage2-1)
  advance(b,2,{gas:1})
  assert.match(b.failed,/第一阶段/)
  assert.equal(scorecard(b).passed,false)
})

test('Dangerous conflicts grade both stop signs and crossing pedestrians, without live scores',()=>{
  const r=makeDrive('exam',202612)
  const line=r.junctions.find(j=>j.kind==='stop').line
  const a=new Simulation(r,line-2.25);a.car.v=5
  advance(a,.4)
  assert.match(a.failed,/STOP/)
  const q=r.crossings[0]
  const b=new Simulation(r,q.at-4.25);b.car.v=4
  advance(b,.5)
  assert.equal(b.failed,undefined)
  assert.equal(b.reports.find(e=>e.key.startsWith('walkWait'))?.severity,'关键')
  const moving=new Simulation(r,q.at-4.25);moving.traffic.clocks['x'+q.at]=-5.5;moving.car.v=4
  advance(moving,.5)
  assert.match(moving.failed,/斑马线/)
  assert.equal(moving.reports[0].severity,'危险')
  assert.equal(b.message,null)
  assert.equal(b.warn,null)
})

test('Lane changes require the indicator, both mirrors and a directional shoulder check',()=>{
  const r=makeDrive('exam',202612)
  for(const observed of [false,true]){
    const a=new Simulation(r,r.change.a+131)
    a.stageOne={items:0,critical:0}
    a.manoeuvre.startedLeft=true
    if(observed){
      a.toggleSignal(1)
      advance(a,2.5,{mirror:true});advance(a,.3,{mirror:true,mirrorSide:1});advance(a,.5,{look:1.87})
    }
    const p=r.at(a.loc.s,-2.4)
    a.car.x=p.x;a.car.z=p.z;a.car.v=4
    advance(a,.5)
    assert.ok(a.manoeuvre.changed)
    const errors=a.reports.map(q=>q.key)
    assert.deepEqual(errors,observed?[]:['changeSignal','changeCheck'])
  }
})

test('Quiet driving, pause, manual recovery and end-of-trip debrief use the same event record',()=>{
  const r=makeDrive('mix',100),a=new Simulation(r)
  advance(a,2,{gas:1});advance(a,.7,{brake:1})
  assert.equal(a.points,98)
  assert.equal(a.warn,null);assert.equal(a.message,null)
  assert.doesNotMatch(trainingPage('pause',a,{},''),/扣分|练习分|未查看|98 分|制动与查镜/)
  const s=a.loc.s
  a.impact('模拟碰撞')
  a.reset()
  assert.ok(a.loc.s<s&&a.hit===null)
  assert.equal(a.points,80)
  assert.equal(a.observations.length,1)
  assert.equal(a.reports.length,2)
  assert.equal(scorecard(a).severe,1)
  a.abandoned=true
  const html=trainingPage('finish',a,{weather:0},'')
  for(const token of ['提前结束','制动与查镜明细','刹车前未查看','模拟碰撞','原路线重练','#100'])assert.ok(html.includes(token),token)
  assert.equal(scorecard(a).passed,false)
})

test('Checking before braking is graded independently of whether a rear car is present',()=>{
  for(const side of [-1,0,1,null]){
    const a=new Simulation(makeRoute(0),0,500,3)
    advance(a,2,{gas:1},2)
    if(side!==null)advance(a,.1,{mirror:true,mirrorSide:side},2)
    advance(a,.3,{brake:.3},2);advance(a,.2,{},2);advance(a,.5,{brake:.3},2)
    assert.equal(a.points,side===null?98:100)
    assert.equal(a.observations.length,1)
    assert.equal(a.observations[0].mirror,side)
    assert.equal(a.observations[0].gap,undefined)
  }
})

test('A mirror check before a short coast counts, and an immediate collision risk excuses braking',()=>{
  const a=new Simulation(makeRoute(0))
  a.review.glance(0)
  a.time=5.2;a.car.v=9
  a.review.beforeMotion(a,{...blankInput(),brake:1},false)
  assert.equal(a.points,100)
  assert.equal(a.observations[0].age,5.2)
  assert.equal(a.observations[0].seen,true)
  const b=new Simulation(makeRoute(0))
  b.traffic.front=7;b.car.v=9
  b.review.beforeMotion(b,{...blankInput(),brake:1},false)
  assert.equal(b.points,100)
  assert.equal(b.observations[0].urgent,true)
})

for(const mode of ['slow','accelerate','fast','indicating']){
  test('Natural traffic on the marked lakeside passing lane / '+mode,()=>{
    const r=makeRoute(0),a=new Simulation(r,600)
    let when=0,min=Infinity,lit=0,different=false,empty=false
    for(let i=0;i<90*130&&!a.hit&&a.loc.s<1500;i++){
      const f=a.rear
      if(mode==='indicating'&&a.loc.s>=760){
        a.car.signal=1;a.car.turnTime=a.time
      }
      if(f.state==='passing'){
        when||=a.time
        assert.ok(f.s>=r.passes[0].a&&f.s<=r.passes[0].b)
        assert.ok(f.v*3.6<=r.limit(f.s)+.01)
        if(Math.abs(f.s-a.loc.s)<4)min=Math.min(min,Math.hypot(f.x-a.car.x,f.z-a.car.z))
      }else if(f.signal===1)lit+=dt
      if(!f.enabled)empty=true
      if(empty&&f.enabled&&f.kind!==5)different=true
      // At 65 km/h we maintain room to the slower leading car. Staying at
      // 78 km/h throughout would run into it before the merge.
      const v=mode==='fast'?18:mode==='accelerate'&&when?21.6:10.8
      a.tick(dt,{...blankInput(),gas:a.car.v<v?1:0},{assist:2,weather:0})
    }
    assert.equal(a.hit,null)
    const events=a.log.map(q=>q.kind)
    if(mode==='slow'){
      assert.deepEqual(events,['pass','passed','arrival'])
      assert.ok(Number.isFinite(min)&&min>3.25&&lit>=3)
      assert.ok(empty&&different)
    }else if(mode==='accelerate'){
      assert.deepEqual(events,['pass','cancel'])
      assert.equal(a.reports.filter(e=>e.key==='overtake').length,1)
    }
    else assert.equal(events.includes('pass'),false)
  })
}
