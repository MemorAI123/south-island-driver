import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRoute,lessons,random} from '../src/roads.js'
import {Simulation,blankInput} from '../src/simulation.js'

// Reproducible driver approximation. Geometry, marker positions and traffic
// state stand in for perception. Decisions use rounded readings every 0.19–0.40 s.
// Like a learner using lane keep, we only operate the pedals, lights and views.
// No demonstration controller, teleporting or changes to scores or traffic.
function driveLesson(id,seed,weather=0){
  const [road,start,end,,,variant]=lessons[id],rng=random(seed*9167+id)
  const r=makeRoute(road,variant),a=new Simulation(r,r.points[start][0],end,3)
  const marks=r.marks||{},line=({0:marks.exit,2:marks.stop,3:marks.enter,4:r.bridges[0]?.a-23,5:r.bridges[1]?.a-23,7:968,8:r.tunnel?.line,9:r.rail?.line,12:marks.enter,13:marks.enter,14:r.bay?.center,15:marks.enter,16:marks.enter,17:r.bay?.center-28})[id]
  const behind=id===10||id===11
  const ring=[3,12,13,15,16].includes(id)
  const signal=ring?(r.roundExit===1?-1:r.roundExit===3?1:0):id===0?-1:id===2?1:0
  let tick=0,next=0,looked=false,release=0,indicated=false,checked=false,changed=false
  let input=blankInput(),stoppedAt,hold=0,braking=false
  const opts={assist:2,weather}
  while(!a.hit&&!a.finished&&tick<90*145){
    if(tick>=next){
      next=tick+Math.round(17+rng()*19)
      const speed=Math.round(a.car.v*3.6),v=speed/3.6,s=a.loc.s,t=a.traffic
      const front=id===14||id===17?0:2.1
      const gap=Math.round((behind?208:line)-s-front+(rng()-.5)*.6)
      input={...blankInput(),keyThrottle:true}
      if(signal&&!indicated&&gap<60){a.toggleSignal(signal);indicated=true}
      if(!looked&&gap<(behind?103:weather===2?64:49)){
        a.review.toggleMirror(a.time);release=tick+40;looked=true
      }
      if(release&&tick>=release){a.review.toggleMirror(a.time);release=0}
      const conflict=ring?t.circle:id===0?t.cross:id===2?t.cross||!a.stopped:
        id===4||id===5?t.bridgeStates[id-4].blocked:id===7?t.stock:
        id===8?t.light!==2:id===9?t.railClosed:id===14||id===17?t.bayBlocked:false
      const margin=id===7?11:id===14||id===17?1:3
      const need=conflict&&gap>=-1
      if(need&&gap<=margin+v*v/(weather===2?3.6:5.1)+v*.28)braking=true
      if(braking&&speed===0&&stoppedAt==null){
        stoppedAt=gap;hold=tick+115
      }
      if(braking&&speed===0&&gap>margin+2){
        braking=false;stoppedAt=null;input.creep=true;hold=0
      }
      if(!need&&tick>=hold)braking=false
      if(!checked&&gap<10&&speed<5&&[0,2,3,12,13,15,16].includes(id)){
        a.controls.press(id===0?'KeyJ':'KeyL');checked=true
      }
      if(ring&&s>=marks.change+1.7&&!changed){
        if(a.car.signal!==-1)a.toggleSignal(-1)
        changed=true
      }
      const town=id===0||id===2
      const target=behind?(gap>87?55:27):town?(gap< -17?34:id===0?16:gap>20?23:15):ring?(gap>22?22:16):id===1?58:id===6?32:id===7?28:id===14||id===17?18:id===8?34:id===4||id===5?39:37
      if(behind&&gap<=71&&speed>28)input.brake=.3
      else if(braking)input.brake=gap<=1&&speed>2?1:.3
      else if(need&&gap<=margin+4){input.creep=true;input.gas=1}
      else if(speed<target-1)input.gas=1
    }
    a.tick(1/90,input,opts);tick++
  }
  return a
}

for(const [id,lesson] of lessons.entries()){
  test('Drive with delayed keyboard inputs: '+lesson[3],()=>{
    for(let seed=1;seed<=16;seed++){
      const a=driveLesson(id,seed,seed%2===0?2:0)
      const label=lesson[3]+' run '+seed+' at '+Math.round(a.loc.s)+' m'
      assert.equal(a.hit,null,label)
      assert.ok(a.finished,label)
      // This driver deliberately checks only once on each approach.
      assert.ok(a.review.looks<=1,label)
      assert.equal(a.points,100,label+' '+JSON.stringify(a.reports))
      assert.ok(a.observations.every(e=>e.seen||e.urgent),label)
    }
  })
}

// Estimate where the centre of our lane will appear just over a second
// ahead, allowing a little error. Correct with full keyboard pulses, never
// analogue steering, the demonstration controller or lane keep.
function followBends(id,assist,delay,trial){
  const [road,start,end]=lessons[id],r=makeRoute(road)
  const a=new Simulation(r,r.points[start][0],end,3)
  const jitter=random(22000+trial),maximum=id===1?55:29
  let next=0,gas=0,dir=0,release=0,peak=0,actions=0
  for(let t=0;!a.finished&&!a.hit&&t<90*80;t++){
    if(t>=next){
      const {car:c,loc:l}=a
      next=t+Math.round((delay+.06*(jitter()-.5))*90)
      const distant=r.at(l.s+Math.max(6,c.v*1.1))
      const ahead=(distant.x-c.x)*Math.cos(c.h)+(distant.z-c.z)*Math.sin(c.h)
      const estimated=Math.round((ahead+(jitter()-.5)*.15)*10)/10
      dir=Math.abs(estimated)>.15?Math.sign(estimated):0
      release=t+Math.round(90*Math.min(delay,.065+Math.abs(estimated)*.097))
      if(dir)actions++
      gas=c.v*3.6<maximum?1:0
    }
    a.tick(1/90,{...blankInput(),steer:t<release?dir:0,keyThrottle:true,gas},{assist,weather:trial%2?2:0})
    const yaw=a.car.h-a.loc.p.h
    const halfWidth=.90*Math.abs(Math.cos(yaw))+2.12*Math.abs(Math.sin(yaw))
    peak=Math.max(peak,Math.abs(a.loc.err)+halfWidth)
  }
  assert.ok(a.finished&&!a.hit&&actions>0)
  assert.ok(peak<=1.8,'outside 3.6 m lane, maximum lateral extent '+peak)
}
for(const id of [1,6])for(const assist of [0,1]){
  test(lessons[id][3]+' with steering level '+assist+' and delayed steering keys',()=>{
    for(const delay of [.23,.32,.41,.5]){
      for(let trial=0;trial<12;trial++)followBends(id,assist,delay,trial)
    }
  })
}
