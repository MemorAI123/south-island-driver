import {clamp,mix,step,wrap} from './roads.js'
import {initialiseFlow,trafficFlow} from './flow.js'
import {parkingInfo} from './parking.js'
import {complete} from './timing.js'
import {atRest} from './stopping.js'

// Distances are measured along the route. Only a contact between the two actual
// vehicle footprints is a collision. A rear-view command never affects this model.
const lengthSum=4.22
export const followerNames=['自然车流','正常跟车','近距跟车','无后车']
export const gentleBrake=.30
// Context thresholds belong to the simulation, not to the NZ Road Code.
const newDirection=(travel,heading,initial)=>travel>15&&Math.abs(wrap(heading-initial))>1.16
export const brakeGrace=30
const longDrive=(travel,elapsed)=>travel>180&&elapsed>brakeGrace
// Keep the same identity from the approach through the exit. A completed
// park splits one stretch of road into parking and pulling away.
function observationTask(sim){
  const {r,loc:{s},parking:m}=sim
  if(m&&!m.finished&&r.atPark?.(s)===m.zone)return m.parkedAt==null?m:m.zone
  if(r.uturn&&s>=r.uturn.lo&&s<=r.uturn.leave+12)return r.uturn
  const j=r.junctions?.find(j=>s>=j.lo&&s<=j.leave+12)
  if(j)return j
  const z=r.change
  if(z&&s>=z.a-35&&s<z.a+300&&!sim.manoeuvre.changed)return z
  const k=r.marks
  if(r.airport){
    if(s<=k.exit+17)return 'airportExit'
    if(s>=k.light-120&&s<=k.light+12)return 'lights'
  }else if(r.town){
    if(s<=k.stop+17)return 'stop'
    if(s>=k.enter-140&&s<=k.leave+12)return 'round'
    if(s>=k.left-120&&s<=k.left+17)return 'left'
  }
  if(r.rearMode!=null&&s<=229)return 'slowdown'
  if(r.rail&&s>=r.rail.line-140&&s<=r.rail.at+12)return r.rail
  if(r.tunnel&&s>=r.tunnel.line-140&&s<=r.tunnel.a+14)return r.tunnel
  if(r.bay&&s>=r.bay.a-120&&s<=r.bay.b+12)return r.bay
  const stock=r.stockAt??(r.farm?968:null)
  if(stock!=null&&s>=stock-140&&s<=stock+12)return 'stock'
  return r.bridges.find(b=>s>=b.a-145&&s<=b.b+22)
    ??r.crossings?.find(q=>s>=q.at-100&&s<=q.at+12)
    ??r.bends.find(([at])=>s>=at-95&&s<=at+45)
    ??null
}

export class Follower{
  constructor(r,s,mode=0){
    this.r=r;this.start=s
    this.mode=r.rearMode??mode
    this.id=-12;this.kind=5
    const close=this.mode===2
    this.s=s-(close?9.4:15.4)
    this.v=0;this.a=0;this.brake=false;this.gap=s-this.s-lengthSum
    this.closing=0;this.headway=Infinity;this.risk=0
    this.pressure=close?1:0
    this.history=[];this.stoppedAtSign=0
    this.position()
    initialiseFlow(this,s)
  }
  get enabled(){return this.mode!==3&&this.state!=='empty'}
  get offLane(){return this.state==='fork'||this.state==='passing'}
  position(){
    const p=this.r.at(this.s),q=this.r.at(this.s+.25)
    this.x=p.x;this.z=p.z;this.y=p.y
    this.h=Math.atan2(q.x-p.x,p.z-q.z);this.grade=p.grade
  }
  // The other driver can see signs and queue at junctions independently.
  capForSignals(t,dt){
    const r=this.r,s=this.s,mark=r.marks
    let cap=Infinity
    const stop=line=>{
      if(s+2<line)cap=Math.min(cap,Math.sqrt(5*Math.max(0,line-3-s)))
    }
    const waiting=line=>{
      if(this.stopLine!==line){this.stopLine=line;this.stoppedAtSign=0}
      if(!complete(this.stoppedAtSign)){
        if(s>=line-5&&s<line&&atRest(this.v))this.stoppedAtSign+=dt
        else this.stoppedAtSign=0
      }
      return !complete(this.stoppedAtSign)
    }
    if(r.airport){
      if(t.cross)stop(mark.exit)
      if(t.light!==2)stop(mark.light)
    }else if(r.town){
      if(waiting(mark.stop)||t.cross)stop(mark.stop)
      if(t.circle)stop(mark.enter)
    }
    if(r.journey){
      if(r.uturn&&t.turnBlocked)stop(r.uturn.entry-2)
      for(const q of r.crossings)if(t.walker&&t.cross)stop(q.at-3.8)
      for(const j of r.junctions){
        if(s<j.line-98||s>j.end)continue
        if(j.kind==='stop'&&waiting(j.line)||j.kind==='round'&&t.circle||t.cross)stop(j.line)
        if(s>j.line-11)cap=Math.min(cap,4.65)
      }
    }
    for(const st of t.bridgeStates)if(st.blocked)stop(st.b.a-23)
    if(r.rail&&t.railClosed)stop(r.rail.line)
    if(r.tunnel&&t.light!==2&&s<r.tunnel.line)stop(r.tunnel.line)
    if(t.stock)stop((r.stockAt||968)-8)
    if(r.bay&&t.van?.s>r.bay.a-22)stop(r.bay.a-25)
    return cap
  }
  tick(dt,sim,wet){
    if(trafficFlow(this,dt,sim))return
    const {time,loc,car:c,traffic:t}=sim
    const r=this.r
    const speed=c.v*Math.cos(c.h-loc.p.h)
    const sample={time,s:loc.s,v:Math.max(0,speed),a:clamp(c.a,-10,4)}
    this.history.push(sample)
    // In natural traffic there are both patient and close-following stretches.
    const rural=!r.town&&(!r.bay||r.journey&&!r.village(loc.s)&&!r.neck(loc.s))
    const zone=(Math.max(0,loc.s-this.start)+r.id*61)%730
    const close=this.mode===2?1:this.mode===0&&rural?step(18,52,zone)*step(274,208,zone):0
    this.pressure+=clamp(close-this.pressure,-dt*.6,dt*.67)
    const k=this.pressure
    const delay=this.delay=mix(.72,1.14,k)
    while(this.history.length>1&&this.history[1].time<=time-delay)this.history.shift()
    const past=this.history[0]
    const loose=r.gravel(this.s),slippery=wet||loose
    const seconds=mix(slippery?4:2.05,slippery?.93:.77,k)
    const standstill=mix(3.6,3.0,k)
    // Once the follower notices a deceleration, extrapolate it only to the
    // point where the observed car would stop. Never use a future position.
    const braking=clamp(past.a,-9,0)
    const age=Math.min(time-past.time,past.v/Math.max(.001,-braking))
    const estimated=past.s+past.v*age+.5*braking*age*age-this.s-lengthSum
    const predictedV=Math.max(0,past.v+braking*age)
    const err=estimated-standstill-seconds*this.v
    const desired=.61*err+1.55*(predictedV-this.v)+.79*braking
    const decel=loose?(wet?3.25:4.22):wet?4.64:6.7
    const limit=r.limit(this.s)/3.6
    let cap=Math.min(limit*(1+.03*k),this.capForSignals(t,dt))
    if(this.falling)cap=Math.min(cap,Math.max(3.4,speed*.48))
    if(r.town&&!r.airport){
      const m=r.marks
      if(this.s>m.enter-9&&this.s<m.leave+3)cap=Math.min(cap,5.0)
    }
    if(r.bay&&this.s>r.bay.a-13&&this.s<r.bay.b+12)cap=Math.min(cap,5.7)
    let target=clamp(desired,-decel,3.28+.57*k)
    if(this.v>cap-.12)target=Math.min(target,clamp((cap-this.v)*4,-decel,1))
    if(estimated<1.1&&this.v>=past.v)target=-decel
    this.a+=clamp(target-this.a,-dt*26,dt*13)
    const v0=this.v
    this.v=Math.max(0,this.v+this.a*dt)
    if(this.v<.055&&target<=.08)this.v=0
    this.s+=.5*(this.v+v0)*dt
    this.brake=this.a<-.65||this.v<.06
    this.position()
    this.gap=Math.max(0,loc.s-this.s-lengthSum)
    this.closing=this.v-speed
    this.headway=this.v>1.5?this.gap/this.v:Infinity
    this.ttc=this.closing>.25?this.gap/this.closing:Infinity
    this.risk=this.closing>1.25&&this.ttc<1.65?2:
      this.v>4.3&&(this.headway<1.2||this.ttc<3.1)?1:0
  }
}

// A small correction towards the same stop line is still the end of the
// same braking manoeuvre. Restrict this to a real control line in this lane.
function waitingLine(sim){
  const {r,loc:{s},traffic:t}=sim
  const close=line=>line>=s+1.9&&line<=s+12.2
  if(t.railClosed&&close(r.rail?.line))return r.rail.line
  if(t.light!==2&&close(r.tunnel?.line))return r.tunnel.line
  if(r.airport&&t.light!==2&&close(r.marks.light))return r.marks.light
  if(r.stopBar&&close(r.stopBar.line))return r.stopBar.line
  if(r.airport&&t.cross&&close(r.marks.exit))return r.marks.exit
  const j=r.junctions?.find(q=>close(q.line))
  if(j&&(j.kind==='stop'||t.cross||t.circle))return j.line
  const bridge=t.bridgeStates.find(st=>st.blocked&&close(st.b.a-23))
  return bridge?bridge.b.a-23:null
}
const vehicleBehind=f=>f.enabled&&!f.offLane?f.id:null
// This record is deliberately separate from the driver's physics. The simulator
// records mirror controls but cannot measure the driver's eye gaze.
export class RearReview{
  constructor(){
    this.lastLook=-Infinity;this.lastManual=-Infinity
    this.side=0;this.mirrors=[-Infinity,-Infinity,-Infinity]
    this.shoulders=[-Infinity,-Infinity];this.backLook=-Infinity
    this.shoulderS=[-Infinity,-Infinity]
    this.brakeLook=null;this.usedLook=null;this.brakeGroup=null
    this.task=null;this.missedBrake=false
    this.openUntil=-Infinity;this.pinned=false;this.focus=null;this.looks=0
    this.braking=false;this.released=10;this.clearTraffic()
  }
  clearTraffic(){
    this.lastStop=null;this.nearMisses=0;this.pressureTime=0
    this.lastAdvice=-Infinity;this.contact=null;this.notice=null
  }
  // A deliberate button press toggles a view. Switching directly to another
  // mirror replaces the previous selection, even while the car is stationary.
  toggleMirror(now,side=0){
    const close=this.pinned&&this.side===side
    this.pinned=false;this.openUntil=-Infinity;this.focus=null
    if(close)return
    this.glance(now,false,side)
    this.pinned=true;this.focus=side
  }
  // Brief scripted glances must never overwrite a driver's selection.
  glance(now,demo=false,side=0){
    if(this.pinned)return
    if(!demo){
      if(!this.visible(now)||this.side!==side)this.looks++
      this.mirrors[side+1]=this.lastManual=now
    }
    this.side=side
    this.lastLook=now
    this.openUntil=now+(demo?1.25:.2)
  }
  visible(now){return this.pinned||now<this.openUntil}
  // Capture a driver's glance independently of mirror animations and keep
  // the actual mirror identity when the camera subsequently returns to centre.
  captureLook(sim){
    const task=observationTask(sim)
    if(task!==this.task){
      this.missedBrake=false
      // A glance just before the approach starts also belongs to this task.
      const look=this.brakeLook
      if(task&&look&&!look.task&&sim.distance-look.distance<=60&&sim.time-look.time<=brakeGrace)look.task=task
      this.task=task
    }
    if(!Number.isFinite(this.lastManual)||this.brakeLook?.time===this.lastManual)return
    const f=sim.rear
    this.brakeLook={task,time:this.lastManual,side:this.mirrors.indexOf(this.lastManual)-1,
      distance:sim.distance,heading:sim.car.h,vehicle:vehicleBehind(f)}
    if(this.mirrors[this.side+1]===this.lastManual)this.brakeLook.side=this.side
  }
  brakeObservation(sim){
    const look=this.brakeLook
    if(!look)return {seen:false,mirror:null,age:null,reason:'刹车前未查看后视镜'}
    const age=sim.time-look.time,travel=sim.distance-look.distance,f=sim.rear
    const changed=look.vehicle!==vehicleBehind(f)
    // Never spend a glance on the first pedal press. Inside a task it
    // remains valid through stops, changing traffic and changes of heading.
    const task=observationTask(sim),same=task!=null&&look.task===task
    let reason=''
    // Crossing a route marker cannot cut the brake grace period short.
    // The mirror required for parking or changing lanes is checked separately.
    const recent=age<=brakeGrace+1e-6
    if(!same&&!recent){
      if(task&&look.task)reason='已进入下一项操作，刹车前未查看后视镜'
      else if(newDirection(travel,sim.car.h,look.heading))reason='转入新方向后，刹车前未重新查看后视镜'
      else if(changed)reason='上次看镜后后方车流已变化，刹车前未再确认'
      else if(longDrive(travel,age))reason='上次看镜后已行驶 '+Math.round(travel)+' 米，刹车前未再确认'
      else if(this.usedLook===look)reason='上次看镜后已完成一轮减速，本次刹车前未再查看'
    }
    const note=same?'已计入，同一动作内有效':recent?'已计入，处于 '+brakeGrace+' 秒宽限期':'已计入'
    return {seen:!reason,mirror:look.side,age,reason,note:reason?'':note}
  }
  updateBraking(sim,input,demo,applied){
    const group=this.brakeGroup
    if(!group)return
    const speed=sim.car.v
    group.slowest=Math.min(group.slowest,speed)
    if(applied){
      group.lastDistance=sim.distance;group.heading=sim.car.h
    }
    // Coasting downhill or feathering the pedal on the same approach is
    // still one action. A reset needs a change in driving context.
    const travel=sim.distance-group.lastDistance
    const accelerated=input.gas>.01&&!applied&&speed>group.slowest+1.2
    if(speed===0&&group.line==null){
      group.line=waitingLine(sim)
      group.stoppedBehind=vehicleBehind(sim.rear)
    }
    if(group.line!=null&&speed>=0&&speed<2.78&&!demo&&!input.parkingAid&&
       vehicleBehind(sim.rear)===group.stoppedBehind&&waitingLine(sim)===group.line)return
    if(group.line!=null||speed<=0||demo||input.parkingAid||accelerated||
       newDirection(travel,sim.car.h,group.heading)||longDrive(travel,this.released)){
      this.usedLook=group.look
      this.brakeGroup=null
    }
  }
  checkedTurn(turn,line){
    const position=this.shoulderS[turn>0?1:0]
    return position>=line-114&&position<=line+2
  }
  beforeMotion(sim,input,demo){
    const f=sim.rear,applied=!!input.hand||input.brake>.06
    const time=sim.time
    if(!demo&&input.mirror)this.glance(time,false,input.mirrorSide||0)
    // A shoulder check or a mouse pan temporarily takes precedence. Merely
    // leaving a mirror selected while looking away earns no observation time.
    this.focus=this.visible(time)&&!input.look?this.side:null
    if(!demo){
      if(this.pinned&&this.focus!=null){
        this.lastManual=this.mirrors[this.side+1]=this.lastLook=time
      }
      if(Math.abs(sim.car.look)>1.35&&Math.abs(sim.car.look)<2.25&&Math.abs(input.look)<2.25&&Math.abs(input.look)>1.25&&input.look*sim.car.look>0){
        const index=sim.car.look>0?1:0
        this.shoulders[index]=time;this.shoulderS[index]=sim.loc.s
      }
      this.captureLook(sim)
      if(Math.abs(sim.car.look)>2.30)this.backLook=time
    }
    if(applied&&!input.parkingAid&&!this.braking&&this.released>.55&&sim.car.v>1.4){
      // Classify at pedal-down, before physics moves the car. Do not turn a
      // stop inside a bay into either a missed glance or a successful glance.
      if(sim.parking&&!sim.parking.finished&&parkingInfo(sim)?.inBay){
        if(this.lastStop)this.lastStop.active=false
        return
      }
      if(!demo&&this.brakeGroup&&(!this.task||!this.brakeGroup.task||this.brakeGroup.task===this.task)){
        if(this.brakeGroup.line!=null)sim.observations.at(-1).adjusted=true
        return
      }
      const check=this.brakeObservation(sim),seen=check.seen
      // Never reward delaying emergency braking to operate a camera.
      const t=sim.traffic,s=sim.loc.s
      const urgent=t.front<sim.car.v*.95+4.22||t.walker&&Math.hypot(t.walker.x-sim.car.x,t.walker.z-sim.car.z)<sim.car.v+4||
        t.cars.some(v=>!v.parked&&v.dir===-1&&v.s>s&&v.s<s+sim.car.v+4&&Math.abs(sim.loc.d-sim.r.nearest(v.x,v.z,v.s).d)<1.75)
      let observation=null
      if(!demo){
        this.brakeGroup={task:this.task,slowest:sim.car.v,lastDistance:sim.distance,heading:sim.car.h,look:this.brakeLook}
        observation={time,s:Math.round(s),...check,urgent:!!urgent,speed:Math.round(sim.car.v*3.6)}
        if(f.enabled&&!f.offLane)Object.assign(observation,{gap:f.gap,rearSpeed:Math.round(f.v*3.6),minimum:f.gap})
        sim.observations.push(observation)
        if(!seen&&!urgent&&(!this.task||!this.missedBrake)){
          const event=sim.mark('mirror',check.reason,2,0)
          if(event)this.missedBrake=true
        }
      }
      if(!f.enabled||f.offLane){this.lastStop=null;return}
      this.lastStop={observation,time,s:Math.round(sim.loc.s),gap:f.gap,closing:f.closing,seconds:f.headway,
        seen,v:sim.car.v,rearV:f.v,vehicle:f.id,
        minimum:f.gap,peak:0,hazard:false,demo,alerted:false,active:true,
        sampleTime:time,trace:[{time,gap:f.gap}],lastBrake:time}
    }
  }
  tick(dt,sim,input,demo){
    const {time,car:c,rear:f,loc:{s},traffic:t,r}=sim
    const applied=!!input.hand||input.brake>.06
    this.braking=applied
    this.released=applied?0:this.released+dt
    this.updateBraking(sim,input,demo,applied)
    if(!f.enabled||f.offLane||this.lastStop?.vehicle!=null&&this.lastStop.vehicle!==f.id){
      if(this.lastStop)this.lastStop.active=false
      this.notice=null;this.pressureTime=0
      if(!f.enabled||f.offLane)return
    }
    const incoming=Boolean(t.bayBlocked||t.stock||t.circle||t.cross||t.railClosed||t.bridgeStates.some(b=>b.blocked)||
      (r.tunnel&&s<r.tunnel.line&&r.tunnel.line-s<85&&t.light!==2)||
      (r.airport&&s<r.marks.light&&r.marks.light-s<85&&t.light!==2)||
      t.front<Math.max(8,c.v*2+4))
    if(demo&&r.rearMode!=null&&s>=84&&s<=105&&this.lastLook<0)this.glance(time,true)
    const z=this.lastStop
    if(z?.active){
      // Follow the same manoeuvre through a prolonged gentle stop, including
      // the time the car behind still needs to come to rest.
      z.minimum=Math.min(z.minimum,f.gap)
      if(z.observation)z.observation.minimum=z.minimum
      if(applied){z.peak=Math.max(z.peak,-c.a);z.lastBrake=time}
      if(time-z.sampleTime>=.12){
        z.trace.push({time,gap:f.gap})
        z.sampleTime=time
      }
      if((time-z.time>1&&c.v<.07&&f.v<.07)||time-z.time>=25||
         (time-z.lastBrake>1.5&&f.closing<=0)||time-z.lastBrake>8||c.v<0)z.active=false
      if(incoming&&applied)z.hazard=true
      if(!z.alerted&&f.risk===2&&z.peak>3.3&&z.v-c.v>1.65){
        z.alerted=true;this.nearMisses++
        if(!z.hazard&&!demo){
          this.notice={text:'后车迅速接近 · 注意前方，遇险优先制动',end:time+2.25,urgent:true}
          this.lastAdvice=time
        }
      }
    }
    this.pressureTime=f.risk===1?this.pressureTime+dt:0
    if(this.pressureTime>.85&&time-this.lastAdvice>18&&!demo&&!incoming&&!applied&&c.v>6){
      this.notice={text:'后车跟得近 · 留足前方空间，提前收油',end:time+2.7}
      this.lastAdvice=time
    }
    if(this.notice&&time>=this.notice.end)this.notice=null
  }
  impact(sim,reverse){
    const f=sim.rear
    this.contact={reverse,closing:Math.max(0,f.closing),v:f.v,at:sim.time}
    if(!reverse&&this.lastStop?.active){
      this.lastStop.minimum=0
      if(this.lastStop.observation)this.lastStop.observation.minimum=0
      this.lastStop.trace.push({time:sim.time,gap:0})
      this.lastStop.active=false
      this.lastStop.contact=true
    }
  }
}
