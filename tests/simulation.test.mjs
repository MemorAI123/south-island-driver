import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {routes,makeRoute,PI,lessons} from '../src/roads.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {Traffic,touching} from '../src/traffic.js'

const dt=1/90
const course=routes.map((_,i)=>makeRoute(i))
const simAt=(id,at=0)=>new Simulation(course[id],at)
function advance(sim,seconds,input={},opts={}){
  const controls={...blankInput(),...input}
  for(let i=0;i<Math.round(seconds/dt);i++)sim.tick(dt,controls,{assist:0,demo:false,weather:0,...opts})
}
function demo(sim,weather=0){
  const stops=[],o={weather,demo:true}
  let braking=false
  for(let i=0;i<550/dt&&!sim.finished&&!sim.hit;i++){
    sim.tick(dt,null,o)
    if(!sim.finished&&sim.car.v<.02&&i>90&&!braking){
      braking=true
      stops.push(Math.round(sim.loc.s))
    }
    if(braking&&sim.car.v>.4)braking=false
  }
  assert.equal(sim.hit,null)
  assert.ok(sim.finished,'demo stalled at '+sim.loc.s)
  assert.deepEqual(sim.reports,[])
  assert.equal(sim.points,100)
  return stops
}
for(const r of course){
  for(let [index,[start,name]] of r.points.entries())for(let weather of [0,1,2]){
    test(`${r.en} / ${name} / ${['day','dusk','rain'][weather]}`,()=>{
      const stops=demo(new Simulation(r,start),weather)
      if(!index&&!weather){
        const planned=[[],[268],[],[161,471],[956],[61,301],[403],[607]]
        for(let s of planned[r.id])assert.ok(stops.some(k=>Math.abs(k-s)<2),'missing stop at '+s)
      }
    })
  }
}
for(let [id,from,end,title,,variant] of lessons)for(let weather of [0,2]){
  test('Short practice / '+title+' / '+weather,()=>{
    const r=variant?makeRoute(id,variant):course[id],a=new Simulation(r,r.points[from][0],end)
    assert.ok(a.start<end&&end<=r.length)
    assert.ok(a.nav().s<=end)
    demo(a,weather)
    assert.ok(a.loc.s>=end&&a.loc.s<end+.5)
    assert.equal(a.nav().s,a.goal)
  })
}
test('Each starting position and every road point is finite, continuous and recoverable',()=>{
  assert.equal(course.reduce((v,r)=>v+r.length,0),16400)
  for(const r of course){
    assert.equal(r.points.length,4)
    let prev=r.at(-1)
    for(let s=0;s<=r.length;s++){
      const p=r.at(s)
      assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<1.28)
      assert.ok(Math.abs(p.grade)<.2)
      assert.ok(Math.abs(r.nearest(p.x,p.z,s).err)<.001)
      assert.ok(r.lane(s)<=0)
      prev=p
    }
  }
})
test('Throttle, brake, gear lock, reverse and parking brake',()=>{
  const sim=simAt(5)
  advance(sim,2,{gas:1})
  assert.ok(sim.car.v>6&&sim.loc.s>5)
  sim.reverse();assert.equal(sim.car.gear,1)
  advance(sim,1.6,{brake:1});assert.equal(sim.car.v,0)
  const s=sim.loc.s
  sim.reverse();assert.equal(sim.car.gear,-1)
  advance(sim,1.1,{gas:1});assert.ok(sim.car.v<0&&sim.loc.s<s)
  advance(sim,.9,{hand:true});assert.equal(Math.abs(sim.car.v),0)
})
test('Both steering directions, mirrors, indicator toggle and recovery',()=>{
  for(let steer of [-1,1]){
    const sim=simAt(0)
    sim.toggleSignal(steer);assert.equal(sim.car.signal,steer)
    sim.toggleSignal(steer);assert.equal(sim.car.signal,0)
    advance(sim,1.15,{steer,gas:1,look:steer})
    assert.ok(sim.car.look*steer>.99&&sim.loc.err*steer>.1&&sim.car.h*steer>.25)
    advance(sim,3,{steer,gas:1});assert.ok(sim.hit)
    let score=sim.points
    sim.reset()
    assert.equal(sim.car.v,0);assert.equal(sim.hit,null)
    assert.equal(sim.points,score);assert.equal(sim.resets,1)
    assert.ok(Math.abs(sim.loc.err)<.001)
  }
})
test('Wet pavement and gravel need more stopping room',()=>{
  const stop=(id,s,weather)=>{
    const a=simAt(id,s);a.car.v=12;advance(a,5,{brake:1},{weather});return a.distance
  }
  const road=stop(5,0,0),rain=stop(5,0,2),dirt=stop(4,829,0),wetDirt=stop(4,829,2)
  assert.ok(road<rain&&rain<dirt&&dirt<wetDirt)
})
test('Skipping STOP and indicator at a junction incurs both penalties',()=>{
  const a=simAt(3,149)
  a.car.v=6;advance(a,2.65,{}, {assist:2})
  assert.ok(a.reports.some(x=>x.text.includes('STOP')))
  assert.ok(a.reports.some(x=>x.text.includes('右灯')))
})
test('Late or absent yielding is detected at a red signal and a single-lane bridge',()=>{
  const a=simAt(5,293);a.car.v=6;advance(a,2)
  assert.ok(a.reports.some(x=>x.text.includes('红灯')))
  const b=simAt(1,262);b.car.v=6
  advance(b,2,{}, {assist:2})
  assert.ok(b.reports.some(x=>x.text.includes('桥面')))
})
test('Lane assistance can turn a corner, light assistance cannot replace turning',()=>{
  for(let assist of [1,2]){
    const sim=simAt(5,59)
    sim.toggleSignal(-1)
    // Let the pedestrian and both cars go first. Steering assistance does not brake.
    advance(sim,11,{brake:1},{assist})
    assert.ok(!sim.traffic.cross)
    sim.car.v=3.5;advance(sim,7.25,{}, {assist})
    if(assist===1)assert.match(sim.hit,/驶离/)
    else {
      assert.equal(sim.hit,null)
      assert.ok(Math.abs(sim.car.h+PI/2)<.38)
      assert.equal(sim.points,100)
    }
  }
})
test('Lane assistance alone does not protect a pedestrian at the airport exit',()=>{
  const sim=simAt(5,59)
  sim.car.v=3.5
  advance(sim,6,{}, {assist:2})
  assert.match(sim.hit,/行人/)
  assert.ok(sim.reports.some(e=>e.text.includes('出口')||e.text.includes('停车场')))
})
test('Footprint intersections work head-on, broadside and side-by-side',()=>{
  let a={x:0,z:0,h:0}
  assert.equal(touching(a,{x:0,z:4,h:PI}),true)
  assert.equal(touching(a,{x:2.9,z:0,h:PI/2}),true)
  assert.equal(touching(a,{x:3.6,z:0,h:PI}),false)
  assert.equal(touching(a,{x:0,z:4.75,h:0,kind:3}),true)
})
test('The red lights remain on until the train and both arms are clear',()=>{
  const t=new Traffic(course[7],475)
  for(let i=0;i<=250;i++){
    t.tick(.1,603,i/10)
    if(t.railArm>0||(t.trainPos>=-4&&t.trainPos<=150))assert.ok(t.railClosed)
  }
  assert.equal(t.railClosed,false)
  const a=simAt(7,587)
  a.car.v=12;advance(a,2.5)
  assert.match(a.hit,/铁路道口/)
})
test('Entering a closed tunnel stops the exercise, no tunnel rain and no dual green',()=>{
  const a=simAt(6,394)
  a.car.v=8;advance(a,2)
  assert.match(a.hit,/红灯/)
  assert.equal(simAt(6,970).roof(),true)
  assert.equal(simAt(6,320).roof(),false)
  const t=new Traffic(course[5],240)
  for(let i=0;i<760;i++){
    t.tick(.1,255,i/10)
    assert.ok(t.light===0||t.crossLight===0)
  }
})
test('Road users, lane departures, speeding and guardrail contact are scored',()=>{
  const sheep=simAt(4,906);sheep.car.v=14;advance(sheep,6,{gas:1},{assist:2})
  assert.match(sheep.hit,/牧群/)
  const off=simAt(0)
  off.car.x=1.8;advance(off,.7);assert.ok(off.points<100)
  off.car.x=3.6;advance(off,.2);assert.match(off.hit,/护栏/)
  const speed=simAt(5);advance(speed,4.34,{gas:1});assert.ok(speed.reports.some(x=>x.text.includes('限速')))
})
test('The standalone HTML loads no external scripts, styles or media',async()=>{
  let html=await readFile(new URL('../南岛自驾模拟器.html',import.meta.url),'utf8')
  assert.doesNotMatch(html,/<(?:script|link|iframe|img|video|audio|source)\b[^>]*\b(?:src|href)\s*=\s*["'](?!data:)/i)
  assert.doesNotMatch(html,/\/\* (JS|CSS) \*\/|@import ['"]/)
  assert.match(html,/Permission is hereby granted/)
  assert.match(html,/WebGL/)
  assert.ok(html.length>400000)
})
