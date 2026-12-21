import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,blankInput} from '../src/simulation.js'
import {parkingSigns,makeDrive,isLegal} from '../src/journey.js'
import {parkingInfo} from '../src/parking.js'

const step=1/90
const drive=(a,seconds,input={},opts={})=>{
  for(let i=0;i<Math.round(seconds*90)&&!a.hit&&!a.finished&&!a.failed;i++){
    a.tick(step,{...blankInput(),...input},{assist:1,weather:0,...opts})
  }
}
for(const [minutes,accepted] of [[5,['p10','p30','p60']],[20,['p30','p60']],[45,['p60']]]){
  test('Daytime parking duration and vehicle restrictions / '+minutes+' min',()=>{
    assert.equal(new Set(parkingSigns.map(q=>q.key)).size,8)
    assert.deepEqual(parkingSigns.filter(q=>isLegal(q,minutes)).map(q=>q.key),accepted)
    assert.equal(isLegal(null,minutes),false)
    assert.equal(isLegal({key:'p30',time:30},30),true)
    assert.equal(isLegal({key:'p30',time:30},31),false)
  })
}

for(const [mode,minutes,sign] of [['curb',5,'P10'],['curb',20,'P30'],['curb',45,'P60'],['reverse',20,'P30'],['depart',20]]){
  for(const weather of [0,1,2])test('Parking lesson '+mode+' / '+minutes+' min / weather '+weather,()=>{
    const a=new Simulation(makeDrive(mode,818,minutes))
    let parked=false,through=false,reverse=false
    for(let i=0;i<90*160&&!a.hit&&!a.finished;i++){
      const c=a.car,prev={x:c.x,z:c.z}
      a.tick(step,null,{assist:1,weather,demo:true})
      const m=a.parking
      assert.ok(Math.hypot(c.x-prev.x,c.z-prev.z)<.35,'parking follows normal vehicle physics')
      if(c.gear<0&&c.v<-.4)reverse=true
      if(m.parkedAt!=null&&!parked){
        parked=true
        assert.equal(c.parked,true)
        const k=parkingInfo(a)
        assert.ok(k.legal&&k.parallel&&k.free)
        assert.ok(k.endGap<=.305&&k.gap>=-.01)
        if(sign)assert.equal(m.sign,sign)
        if(mode==='reverse'){
          assert.equal(reverse,true)
          assert.equal(m.moves,2)
          assert.ok(k.front>=1&&k.front<=2)
          assert.ok(a.time-m.started<120)
        }
      }
      if(a.traffic.mergeGap<12&&a.traffic.mergeGap> -4){
        through=true
        assert.ok(!m.departed)
        assert.ok(a.traffic.cars.some(q=>q.merge))
      }
    }
    assert.equal(a.hit,null)
    assert.ok(parked&&through&&a.finished)
    assert.equal(a.parking.phase,'done')
    assert.equal(a.points,100)
    assert.equal(a.log.filter(e=>e.kind==='depart').length,1)
  })
}

function enterP30(a){
  const p=a.r.park
  const hold=(seconds,input)=>drive(a,seconds,input)
  function to(where,speed){
    for(let i=0;i<90*45&&a.loc.s<where&&!a.hit;i++)hold(step,{gas:a.car.v<speed?1:0})
  }
  const creep={creep:true,gas:1}
  a.toggleSignal(-1)
  to(p.center-21,7);hold(step,{mirror:true});hold(1.35,{brake:1})
  to(p.center-13,1.22)
  hold(1.19,{...creep,steer:-1,mirror:true})
  hold(7.11,creep);hold(1.19,{...creep,steer:1});hold(.7,creep)
}
test('Manual keys only — normal approach, P30 brake, park, signal, two mirrors, shoulder and move off',()=>{
  const a=new Simulation(makeDrive('curb',818,20))
  const hold=(seconds,input)=>drive(a,seconds,input)
  const creep={creep:true,gas:1}
  enterP30(a)
  hold(.3,{brake:1});hold(step,{hand:true})
  assert.equal(a.parking.sign,'P30')
  assert.equal(a.car.parked,true)
  assert.ok(parkingInfo(a).gap<.23)
  hold(3.6);a.toggleSignal(1)
  hold(1.9);hold(step,{mirror:true});hold(.7,{mirror:true,mirrorSide:1})
  hold(.5,{look:1.87});hold(.38)
  hold(.55,creep);hold(2.1,{...creep,steer:1});hold(2.95,creep)
  hold(2.1,{...creep,steer:-1});hold(1.6,creep)
  assert.equal(a.parking.phase,'done')
  assert.equal(a.car.signal,0)
  assert.deepEqual(a.reports,[])
  assert.equal(a.points,100)
})

test('P10, paid parking, bus, mobility, loading and yellow lines reject a 20-minute ordinary stop',()=>{
  for(const key of ['no','bus','p10','access','goods','pay']){
    const r=makeDrive('curb'),p=r.park,q=p.zones.find(z=>z.key===key)
    const a=new Simulation(r,(q.a+q.b)/2)
    const pt=r.at(a.loc.s,p.d);a.car.x=pt.x;a.car.z=pt.z
    drive(a,.25,{hand:true})
    assert.equal(a.parking.parkedAt,null,key)
    assert.equal(a.reports.filter(e=>e.key.endsWith('choice')).length,1,key)
  }
})

test('Cannot claim a reverse park by driving in, hanging over the bay edge or touching the kerb',()=>{
  const r=makeDrive('reverse'),p=r.park
  for(const [s,d] of [[p.center,p.d],[p.zones[1].a+.5,p.d],[p.center,p.curb+.6]]){
    const a=new Simulation(r,s)
    const pt=r.at(s,d);a.car.x=pt.x;a.car.z=pt.z
    drive(a,.25,{hand:true})
    assert.equal(a.parking.parkedAt,null)
    if(d<p.curb+.8)assert.match(a.hit,/路缘/)
  }
})

test('Pulling out while traffic is approaching grades signal, mirror, shoulder and gap separately',()=>{
  const a=new Simulation(makeDrive('depart'))
  drive(a,4)
  assert.ok(a.traffic.mergeGap>0&&a.traffic.mergeGap<35)
  drive(a,.6,{gas:1})
  assert.deepEqual(a.reports.map(q=>q.key.split('-').at(-1)),['moveSignal','moveMirror','shoulder','merge'])
})

test('Reversing and looking straight back alone do not count as a deliberate right shoulder check',()=>{
  const a=new Simulation(makeDrive('depart'))
  drive(a,.58,{look:2.89});drive(a,.36)
  assert.ok(a.time-a.review.backLook<1)
  assert.ok(a.review.shoulders[1]===-Infinity)
  drive(a,.39,{look:1.87})
  assert.ok(a.time-a.review.shoulders[1]<.1)
})

test('Creep and gear interlock work with actual pedals',()=>{
  const a=new Simulation(makeDrive('reverse'))
  drive(a,2,{gas:1,creep:true})
  assert.ok(a.car.v>=1.18&&a.car.v<1.25)
  a.reverse();assert.equal(a.car.gear,1)
  drive(a,1,{brake:1});a.reverse()
  drive(a,.83,{gas:1,creep:true})
  assert.ok(a.car.v<0)
})

// Set up a forward adjustment above the normal 5 km/h observation threshold.
// The parking controller still receives real pedal input through Simulation.tick.
function placeForStop(mode='curb',{d,s,key,angle=0}={}){
  const r=makeDrive(mode,818,20),p=r.park
  const q=p.zones.find(z=>key?z.key===key:z.a<=p.center&&z.b>p.center)
  const at=s===undefined?(q.a+q.b)/2:q.a+s
  const a=new Simulation(r,at),pt=r.at(at,d??p.d)
  a.loc=r.nearest(pt.x,pt.z,at)
  Object.assign(a.car,{x:pt.x,z:pt.z,h:a.loc.p.h+angle,v:2.4})
  a.toggleSignal(-1);a.time=8
  return a
}
for(const mode of ['curb','reverse','exam']){
  test(mode+' / an in-bay stop before confirming parking is excluded from the brake score',()=>{
    for(const pedals of [{brake:1},{brake:.36},{hand:true},{brake:1,mirror:true}]){
      const a=placeForStop(mode)
      assert.equal(parkingInfo(a).inBay,true)
      assert.equal(a.parking.parkedAt,null)
      drive(a,.24,pedals)
      assert.deepEqual(a.observations,[])
      assert.equal(a.points,100,JSON.stringify(a.reports))
      assert.ok(!a.hit)
    }
  })
}
test('Bay boundaries use all four corners, not the vehicle centre or a parking task flag',()=>{
  for(const [input,inside] of [
    [{d:-1.8},false],[{d:-4.25},false],[{d:-4.57},false],[{d:-4.59},true],
    [{d:-4.8,angle:.07},true],[{d:-4.8,angle:.14},false],
    [{s:2.1},false],[{s:2.2},true],[{s:27.9},false],[{d:-5.21},false],
    [{key:'no'},false],[{key:'bus'},false],[{key:'goods'},false],
    [{key:'p10'},true],[{key:'pay'},true],[{key:'access'},true]
  ]){
    const a=placeForStop('curb',input)
    assert.equal(parkingInfo(a).inBay,inside,JSON.stringify(input))
    a.review.beforeMotion(a,{brake:1},false)
    assert.equal(a.observations.length,inside?0:1)
    assert.equal(a.points,inside?100:98)
  }
})
test('A brake begun on the approach still counts, even when the stop ends wholly in the bay',()=>{
  const a=placeForStop('curb',{s:2.02})
  drive(a,.6,{brake:1})
  assert.equal(parkingInfo(a).inBay,true)
  assert.equal(a.points,98)
  assert.deepEqual(a.reports.map(x=>x.key),['mirror'])
  assert.deepEqual(a.observations.map(x=>x.seen),[false])
  drive(a,5.5)
  a.car.v=2.4
  drive(a,.6,{brake:1})
  assert.equal(a.points,98)
  assert.equal(a.observations.length,1)
})
test('A new unsighted brake outside the bay counts even after an unscored in-bay adjustment',()=>{
  const a=placeForStop()
  drive(a,.5,{brake:1});drive(a,.7)
  const pt=a.r.at(a.loc.s,-2.3)
  a.loc=a.r.nearest(pt.x,pt.z,a.loc.s)
  Object.assign(a.car,{x:pt.x,z:pt.z,v:2.4})
  drive(a,.5,{brake:1})
  assert.equal(a.points,98)
  assert.deepEqual(a.reports.map(x=>x.key),['mirror'])
  assert.deepEqual(a.observations.map(x=>x.seen),[false])
})
test('Glancing on approach is counted. In-bay adjustment does not excuse the wrong parking sign',()=>{
  const a=placeForStop('curb',{d:-2.1})
  drive(a,.1,{mirror:true});drive(a,.3,{brake:1})
  assert.deepEqual(a.observations.map(x=>x.seen),[true])
  assert.equal(a.points,100)
  const b=placeForStop('curb',{key:'p10'})
  drive(b,.7,{brake:1});drive(b,.1,{hand:true})
  assert.deepEqual(b.observations,[])
  assert.deepEqual(b.reports.map(x=>x.key.split('-').at(-1)),['choice'])
})

test('Continuous drive into P30: an early approach glance does not penalise the final forward adjustment',()=>{
  const a=new Simulation(makeDrive('curb',818,20))
  enterP30(a)
  drive(a,.38,{gas:1})
  assert.ok(a.time-a.review.lastManual>5)
  assert.ok(a.car.v>1.4)
  assert.equal(parkingInfo(a).inBay,true)
  assert.ok(a.parking.arrivalChecked)
  const count=a.observations.length
  assert.ok(count>0)
  drive(a,.65,{brake:1})
  drive(a,step,{hand:true})
  assert.equal(a.parking.sign,'P30')
  assert.equal(a.points,100)
  assert.deepEqual(a.reports,[])
  assert.equal(a.observations.length,count)
})
