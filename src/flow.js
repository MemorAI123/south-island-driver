import {clamp,mix,step,offset,townLine,PI} from './roads.js'

function log(sim,kind,text){
  sim.log.push({kind,text,s:Math.round(sim.loc.s),time:sim.time})
}
export function initialiseFlow(f,s){
  const r=f.r
  f.taken=new Set();f.epoch=0;f.state='follow';f.signal=0;f.since=0;f.usedPass=new Set()
  f.nextChange=s+445+Math.abs(r.seed%220)
  // Parking manoeuvres have their own approaching car, so a stationary driver
  // can actually reverse into the space without the next car blocking it.
  if(f.mode===0&&r.mixed&&s===0){
    const choice=(Math.imul(r.seed,0x85ebca6b)>>>0)%7
    if(choice<2){f.state='empty';f.resumeS=95+r.seed%75}
    else f.kind=[1,4,2,0,5][choice-2]
  }
  if(f.mode===0&&r.atPark?.(s)){
    f.state='empty';f.resumeS=(r.atPark(s).hi+55)
  }
}
function vacate(f,sim,at,wait=6){
  f.state='empty';f.passing=null;f.branch=null
  f.risk=0;f.signal=0;f.v=0;f.a=0;f.gap=Infinity;f.closing=0;f.history.length=0
  f.resumeS=at;f.resumeTime=sim.time+wait
}
function arrive(f,sim){
  const {r,loc:{s},car:c,time}=sim
  f.epoch++;f.id=-12-f.epoch
  const tone=[2,1,4,0,5]
  const pick=(f.epoch-1+(r.seed%4))%tone.length
  f.kind=tone[pick]===f.kind?tone[(pick+1)%tone.length]:tone[pick]
  f.s=s-Math.min(115,Math.max(64,c.v*4+44))
  f.v=Math.min(r.limit(f.s)/3.6*.92,Math.max(7,c.v+2))
  f.a=0;f.state='follow';f.since=time;f.pressure=0
  f.gap=s-f.s-4.22;f.history.length=0;f.nextChange=s+450+Math.abs((r.seed+f.epoch*103)%210)
  f.position()
  log(sim,'arrival',f.epoch===1&&!f.taken.size?'一辆车从后方接近':'另一辆车从后方接近')
}
function fork(f,sim,j){
  f.state='fork';f.signal=0;f.risk=0
  const r=f.r
  if(j.kind==='round'){
    const alt=j.turn===1?2:1
    const {out,marks}=townLine(false,alt,r.outer&&alt===1)
    f.branch=t=>{
      const u=t-j.at+marks.enter+100,i=Math.floor(u),a=out[i],b=out[i+1]
      const d=mix(a.z,b.z,u-i)+168,z=mix(a.x,b.x,u-i)-320
      const p=offset(j.o,d,z)
      return {...p,h:j.o.h+Math.atan2(b.z-a.z,b.x-a.x)}
    }
    f.signal=alt===1?-1:0
    f.stopAt=j.at+92
  }else{
    const start=r.at(f.s),oh=j.o.h
    const p={...start,h:oh,s:Math.sin(oh),c:Math.cos(oh)}
    const s0=f.s
    f.branch=t=>offset(p,0,t-s0)
    f.stopAt=j.at+100
  }
  f.stopFollowingAt=sim.loc.s
  log(sim,'exit','后车选择了另一条路')
}
function allowPass(f,sim,p){
  const {car:c,traffic:t,r}=sim
  if(!p||p.change||c.gear<0||c.signal===1||Math.abs(sim.loc.err)>.95||c.v<1.45)return false
  const limit=r.limit(f.s)/3.6
  if(c.v>limit*.68||f.gap>44||f.gap<5||Math.abs(c.a)>2.4)return false
  if(p.b-p.taper-f.s<Math.max(305,100+(4.6+(f.gap+2*c.v+15)/Math.max(3,limit*.94-c.v))*limit))return false
  if(t.front<145||t.cross||t.circle||t.railClosed||t.bayBlocked)return false
  return !t.cars.some(q=>q.dir===1&&q.s>f.s-18&&q.s<sim.loc.s+135)
}
function passingStep(f,dt,sim){
  const pass=f.passing,r=f.r,{loc,car:c,time}=sim
  const p=pass.zone,rel=f.s-loc.s
  const limit=r.limit(f.s)/3.6,room=p.b-p.taper-f.s
  pass.t+=dt
  if(!pass.blocked&&rel<6&&c.v>pass.beganAt+3.35&&c.a>1.05){
    pass.blocked=true
    sim.mark('overtake','后车正在超车时明显提速',4,120)
  }
  const state=(name,signal=0)=>{pass.phase=name;pass.t=0;f.signal=signal}
  if(pass.phase==='out'&&pass.t>=2.65)state('along')
  if(pass.phase==='along'){
    if(rel>Math.max(15,2*c.v+5))state('left',-1)
    else if(room<155||c.v>limit*.93||sim.traffic.front<95)state('drop')
  }
  if(pass.phase==='left'){
    if(rel<Math.max(10,1.45*c.v)&&room>110)state('along')
    else if(pass.t>3.05)state('in',-1)
  }
  if(pass.phase==='drop'&&rel< -Math.max(15,c.v*1.75+6))state('abort',-1)
  if(pass.phase==='abort'&&pass.t>3.1)state('in',-1)
  let target=limit*.962
  if(pass.phase==='out')target=pass.t<1.67?Math.min(c.v+.1,f.v):target
  if(pass.phase==='drop'||pass.phase==='abort'||pass.phase==='in'&&rel<0){
    target=Math.max(0,Math.min(c.v-.4,Math.sqrt(Math.max(0,5.5*(room+35)))))
    if(pass.phase==='drop')target=Math.min(target,c.v-6)
  }
  if(pass.phase==='out'&&pass.t<1.55&&c.v<f.v-2)target=c.v
  let before=f.v
  f.v=clamp(f.v+clamp(target-f.v,-dt*5.5,dt*2.75),0,limit)
  f.a=(f.v-before)/dt;f.brake=f.a<-.65
  f.s+=(before+f.v)*.5*dt
  const sample=(s,t)=>r.at(s,mix(r.lane(s),-1.8,pass.phase==='out'?step(0,2.65,t):pass.phase==='in'?step(2.65,0,t):1))
  const a=sample(f.s,pass.t),b=sample(f.s+.05*f.v,pass.t+.05)
  f.x=a.x;f.y=a.y;f.z=a.z;f.h=f.v<.2?a.h:Math.atan2(b.x-a.x,a.z-b.z);f.grade=a.grade
  f.flash=Math.floor(time*2.75)%2===0
  f.gap=Math.max(0,loc.s-f.s-4.22);f.closing=f.v-c.v;f.risk=0
  if(pass.phase==='in'&&pass.t>=2.65){
    if(f.s>loc.s){
      const lead=sim.traffic.road(f.s,1,f.v,f.kind,{wasRear:true,clearAt:p.b+92})
      lead.rolling=f.v
      log(sim,'passed','后车从右侧超车并安全并回左侧')
      vacate(f,sim,p.b+65,7)
    }else{
      f.passing=null;f.state='follow';f.signal=0;f.history.length=0
      log(sim,'cancel','后车放弃超车，回到后方')
    }
  }
}
export function trafficFlow(f,dt,sim){
  const {r,loc:{s},time,car:c}=sim
  if(f.mode===3)return true
  if(r.uturn&&f.state==='empty'&&s>=r.uturn.entry)return true
  if(f.state==='empty'){
    if(f.mode!==0||time>=(f.resumeTime||0)&&s>=f.resumeS&&c.v>2.4&&!r.atPark?.(s)&&!r.atJunction?.(s,45)&&
      !r.bridge(s,140)&&!r.neck(s)&&!(r.rail&&Math.abs(s-r.rail.at)<140)&&!sim.traffic.stock&&!(r.bay&&s>r.bay.a-90&&s<r.bay.b+135)&&!sim.traffic.cross){
      arrive(f,sim)
    }else return true
  }
  if(f.state==='passing'){passingStep(f,dt,sim);return true}
  if(f.state==='fork'){
    f.v=Math.min(8,f.v+1.75*dt)
    f.s+=dt*f.v
    const q=f.branch(f.s)
    f.x=q.x;f.y=q.y;f.z=q.z;f.h=q.h
    f.flash=Math.floor(time*2.75)%2===0;f.brake=false
    if(f.s>=f.stopAt)vacate(f,sim,f.stopFollowingAt+84)
    return true
  }
  const u=r.uturn
  if(u&&f.s>=u.entry-3&&s>=u.entry+3){
    // The car behind continues straight rather than following the U-turn.
    f.state='fork';f.signal=0;f.risk=0
    f.branch=at=>offset(u.origin,-u.radius-1.8,at-u.entry)
    f.stopAt=u.entry+110;f.stopFollowingAt=r.length
    return true
  }
  if(f.mode!==0)return false
  const zone=(r.passes||[]).find(q=>f.s>q.a+q.taper+4&&f.s<q.b-q.taper&&!q.change&&!f.usedPass.has(q))
  if(allowPass(f,sim,zone)){
    f.planning=(f.planning||0)+dt
    if(f.planning>1.7){f.signal=1;f.flash=Math.floor((f.planning-1.7)*2.75)%2===0}
    if(f.planning>4.8){
      f.passing={phase:'out',zone,t:0,beganAt:c.v};f.state='passing'
      f.usedPass.add(zone);f.planning=0
      log(sim,'pass','后车进入右侧超车道')
      return true
    }
  }else{f.planning=0;f.signal=0}
  const exits=r.journey?r.junctions.map(j=>({at:j.line,kind:j.kind,turn:j.turn,o:j.origin})):
    r.town&&!r.airport&& !r.double?[{at:r.marks.enter,kind:'round',turn:r.roundExit||2,o:{x:320,z:-168,h:PI/2,c:0,s:1,y:12,grade:0}}]:[]
  for(const j of exits){
    if(!f.taken.has(j.at)&&f.s>=j.at&&f.s<j.at+2&&s>j.at+2){
      f.taken.add(j.at)
      fork(f,sim,j);return true
    }
  }
  // Loss of contact after a bend, a long climb or a turn. The next vehicle
  // approaches from a distance and is never substituted in the same position.
  const clear=!r.bridge(s,142)&&!r.neck(s)&&!r.tunnel&&(!r.rail||r.journey&&Math.abs(s-r.rail.at)>145)&&!r.atPark?.(s)&&!r.atJunction?.(s,120)
  const passSoon=r.passes?.some(p=>s>=p.a-172&&s<=p.b)
  if(clear&&!passSoon&&s>f.nextChange&&!r.town)f.falling=true
  if(f.falling&&passSoon)f.falling=false
  if(f.falling&&f.gap>133){
    f.falling=false;log(sim,'gone','后车落在远处')
    vacate(f,sim,s+76+Math.abs(r.seed%45),7);return true
  }
  if(r.park&&f.s<r.park.lo-13&&s>r.park.lo-13&&s<r.park.hi){
    vacate(f,sim,r.park.hi+65);return true
  }
  return false
}
