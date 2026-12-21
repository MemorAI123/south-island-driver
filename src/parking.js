import {clamp,wrap,step,mix,PI} from './roads.js'
import {isLegal} from './journey.js'
import {signalled} from './timing.js'
import {moveObservation,moveChecks,checkedMirror,cancelledEarly} from './rubric.js'

const carHalf=2.12,side=.90
const windowFor=(p,s)=>p.zones.find(q=>s>=q.a&&s<q.b)
export function parkingInfo(sim){
  const m=sim.parking,p=m?.zone
  if(!p)return null
  const {loc:{s,d,p:axis},car:c}=sim,a=wrap(c.h-axis.h)
  const len=carHalf*Math.abs(Math.cos(a))+side*Math.abs(Math.sin(a))
  const width=side*Math.abs(Math.cos(a))+carHalf*Math.abs(Math.sin(a))
  const zone=windowFor(p,s),fit=!!zone&&s-len>=zone.a&&s+len<=zone.b
  const gap=d-width-p.curb
  // Whole rotated footprint inside the white parking bay. Fee, time,
  // alignment and clearance are assessed separately when parking is confirmed.
  const inBay=fit&&!!(zone.time||zone.key==='access')&&gap>=-.009&&d+width<=p.edge
  const endGap=gap+2*carHalf*Math.abs(Math.sin(a))
  const front=Math.min(Infinity,...p.parked.filter(v=>v.s>s).map(v=>v.s-s-2.1-len))
  const back=Math.min(Infinity,...p.parked.filter(v=>v.s<s).map(v=>s-v.s-2.1-len))
  return {s,d,a,len,width,gap,endGap,zone,fit,inBay,front,back,legal:fit&&isLegal(zone,p.minutes),
    parallel:Math.abs(a)<.055&&gap>=-.009&&endGap<=.305,free:front>=1&&back>=1}
}
export function beginParking(p,time){
  return {zone:p,arrived:time,phase:p.depart?'parked':'find',parkedAt:p.depart?time:null,stopS:p.center,
    moves:0,lastGear:0,applied:false,reversed:false,departed:false,held:0,finished:false,aligned:0}
}
export function departureContext(m){
  return {since:m.parkedAt,afterTraffic:Math.max(m.clearanceAt??0,m.lastConflict??0)}
}
export function departureChecks(sim){
  return moveChecks(sim.review,sim.time,departureContext(sim.parking))
}
// Parking and pulling away are separate tasks. Aligning beside the red car,
// reversing and forward corrections all belong to the same task.
export function reversingChecks(sim){
  const {review:v,parking:m}=sim
  const since=m.parkedAt??m.arrived
  return {mirror:checkedMirror(v,since,m.parkedAt==null?-1:1),behind:v.backLook>=since}
}
function parkingFault(sim,m,k,text,points,tier){
  if(m[k])return
  m[k]=true
  sim.mark('park'+m.zone.start+'-'+k,text,points,300,tier)
}
export function parkingTick(sim,dt,input,demo,prev){
  const {r,loc:{s,d},car:c,time,traffic:t,review:v}=sim
  const p=r.atPark?.(s)
  if(!p)return
  if(sim.parking?.zone!==p)sim.parking=beginParking(p,time)
  const m=sim.parking
  const k=parkingInfo(sim)
  const speed=Math.abs(c.v),stop=speed<.09
  const right=signalled(c,1,time)
  const say=(txt,red=false)=>sim.hazard(txt,red)
  const fault=(key,txt,points,tier)=>{if(!demo)parkingFault(sim,m,key,txt,points,tier)}
  if(s>p.lo+6&&s<p.hi-6){
    // Project each tyre onto the kerb. The small tolerance avoids treating
    // a graze during a parking manoeuvre as mounting the footpath.
    const wheels=[]
    for(const axle of [-1.36,1.36])for(const x of [-side,side]){
      if(d+axle*Math.sin(k.a)+x*Math.cos(k.a)-p.curb<-.055)wheels.push([axle,x])
    }
    if(wheels.length>1||wheels.length&&m.finished){sim.impact('车轮越上路缘');return}
    if(wheels.length){
      fault('kerb','停车时单轮越上路缘，请退回车位',4,'关键')
      say('一只车轮已越过路缘，缓慢退回',true)
    }
  }
  if(m.finished)return
  if(m.parkedAt==null){
    if(!k.inBay&&!input.parkingAid&&input.brake>.06&&speed>.6&&s>p.lo+6&&(!p.reverse||s>p.center-27)){
      if(m.approachSignal==null||time-m.lastBrake>5){
        m.approachSignal=signalled(c,-1,time-dt)
        m.hadSignal=c.signal===-1
      }
      m.lastBrake=time
    }
    const scan=reversingChecks(sim)
    // Record the onset of the manoeuvre, not the much later instant
    // that the whole vehicle is inside the bay. A gear selection at
    // rest is not movement, and changing lights restarts the interval.
    if(!m.arrivalChecked){
      if(c.gear>0&&d> -2.05&&input.steer>=0&&c.wheel>-.01)m.pullInAt=null
      if(c.gear>0&&c.v>0&&(input.steer<-.2||d< -2.05))m.pullInAt??=time-dt
      if(c.gear<0&&c.v<0)m.pullInAt??=time-dt
    }
    if(!m.arrivalChecked&&(d< -2.94||p.reverse&&s>p.center+2&&c.gear<0&&c.v<0)){
      m.arrivalChecked=true
      if(!signalled(c,-1,m.pullInAt??time-dt)||m.approachSignal===false){
        const given=c.signal===-1||m.hadSignal||cancelledEarly(sim,-1,0,p.lo-24)
        fault('signal',given?'靠边前左灯未提前 3 秒或过早取消':'靠边停车前未打左灯',3,given?'操作':'关键')
      }
      // The approach brake already evaluated the check for this manoeuvre.
      if(!p.reverse&&!k.inBay&&!m.guidedLook&&m.lastBrake==null&&!scan.mirror)
        fault('arrivalLook','靠边前未看内镜或左镜',2,'操作')
    }
    if(p.reverse){
      if(c.gear<0&&speed>.11&&!m.reversed){
        m.reversed=true;m.phase='reverse';m.started=time
        const turned=scan.behind||Math.max(...v.shoulders)>=m.arrived
        if(!scan.mirror||!turned)fault('rearCheck',!turned&&!scan.mirror?'倒车前未看镜、未回头观察':!turned?'倒车前未回头观察':'倒车前未看内镜或左镜',4)
        if(!m.signal&&!signalled(c,-1,m.pullInAt??time-dt))fault('reverseSignal','开始倒车时左灯未满 3 秒或过早取消',3,'操作')
      }
      if(m.reversed&&speed>.11&&m.lastGear!==c.gear){m.lastGear=c.gear;m.moves++}
      if(m.reversed&&k.front>7&&Number.isFinite(k.front))fault('far','倒车过远，距前车超过 7 米',3)
    }
    if(p.reverse&&!m.reversed){
      if(s<p.center-13)say('在左侧红车旁停车，准备倒车入位')
      else if(s<p.center+6)say('左灯，观察后方 · 缓行到红车旁')
      else if(!stop)say('先刹停，与红车并排')
      else if(!scan.mirror)say('X 看内镜或 Z 看左镜，再按原键回正')
      else if(!scan.behind)say('已看镜 · 按 K 回头观察')
      else say('已观察后方 · 确认安全后按 V 挂倒挡')
    }else if(d> -3.45&&!m.reversed){
      say('找可免费停 '+p.minutes+' 分钟的车位 · '+(c.signal!==-1?'打左灯':scan.mirror?'已看镜，缓慢靠边':'X 看内镜或 Z 看左镜'))
    }else if(!k.legal&&d< -3.45){
      if(k.zone&&!isLegal(k.zone,p.minutes))say(k.zone.note,true)
      else say('车身需完全进入白线范围')
    }else if(m.reversed&&c.gear<0&&!k.parallel)say('小幅调整方向，倒车时注意前后间距')
    else if(!k.parallel)say('摆正车身，靠左停在离路缘 30 厘米内')
    else if(!k.free)say('与前后车各留至少 1 米',true)
    else if(p.reverse&&k.front>2)say(c.gear<0?(stop?'按 V 挂前进挡，缓慢向前调整':'先刹停，再按 V 换到前进挡'):'缓慢前移，离前车 1–2 米时停稳')
    else if(!stop)say('缓慢刹停')
    else say('停稳后按空格确认驻车')
    if(input.hand&&stop&&!m.handDown){
      let error=''
      if(!k.legal)error=k.zone&&!isLegal(k.zone,p.minutes)?'这个车位不符合停留要求':'请把车身完整停进允许区域'
      else if(!k.parallel)error='车身需平行，距路缘不超过 30 厘米'
      else if(!k.free)error='前后车辆间距不足 1 米'
      else if(p.reverse&&!m.reversed)error='请完成倒车侧方停车'
      else if(p.reverse&&k.front>2.02)error='距前车需为 1–2 米'
      if(error){
        if(!k.legal||!k.free)fault('choice',error,5)
        else if(r.exam)fault('position',error,3)
        sim.notify(error,3)
      }
      if(!error||r.exam&&k.legal&&k.free&&k.inBay&&m.reversed){
        if(p.reverse&&m.moves>4)fault('moves','倒车入位调整超过 4 次移动',3)
        if(p.reverse&&time-m.started>120)fault('duration','倒车入位超过 2 分钟',3)
        m.parkedAt=time;m.stopS=s;m.phase='parked';m.sign=k.zone.mark
        c.parked=true;c.signal=0;c.v=0;c.gear=1
        sim.log.push({s:Math.round(s),time,kind:'park',text:m.sign+' 驻车 · 离路缘 '+Math.round(k.gap*100)+' 厘米'+(p.reverse?' · 距前车 '+k.front.toFixed(1)+' 米 · '+m.moves+' 次移动':'')})
      }
    }
    m.handDown=input.hand&&stop
    if(s>p.hi-2){
      fault('skip','未完成指定停车',12);m.finished=true;m.phase='skip'
      if(r.practice)sim.impact('驶过了本次停车区域')
    }
    return
  }
  if(!m.departed){
    const hazard=t.mergeGap<37&&t.mergeGap> -7
    if(t.mergeGap<18&&t.mergeGap> -5)m.lastConflict=time
    if(c.gear<0&&speed>.11)m.clearanceAt=time
    const checks=departureChecks(sim)
    if(hazard)say('主路有车，保持停车让它先行',true)
    else if(!right)say('E 打右灯至少 3 秒，留意右方与后方')
    else if(p.reverse&&k.front<3.7){
      const scan=reversingChecks(sim)
      if(!m.backOut&&!scan.mirror)say('驶离前 X 看内镜或 C 看右镜，再按原键回正')
      else if(!m.backOut&&!scan.behind)say('已看镜 · 按 K 回头观察')
      else say(c.gear<0?'留意后车，倒出足够的转向空间':'确认安全后按 V 挂倒挡，短距离后退')
    }
    else if(c.gear<0)say(stop?'按 V 换到前进挡，再按 L 查右后盲区':'缓慢刹停，准备换前进挡')
    else if(!checks.mirror)say('X 看内镜或 C 看右镜，再按原键回正')
    else if(!checks.shoulder)say('按 L 查看右后盲区，回正后确认安全')
    else say('确认安全后轻踩油门，向右驶离路缘')
    if(c.gear<0&&speed>.11&&!m.backOut){
      m.backOut=true
      const scan=reversingChecks(sim)
      if(!scan.behind||!scan.mirror)fault('backOut',!scan.behind?'驶离前倒车未回头观察':'驶离前倒车未看内镜或右镜',3)
    }
    if(c.v>0&&c.gear>0)m.pullAt??=time-dt
    if(speed>.13&&c.gear>0){
      m.departed=true;m.phase='leaving'
      if(!signalled(c,1,m.pullAt)){
        const early=cancelledEarly(sim,1,m.parkedAt)
        const text=c.signal===1?'起步前右灯不足 3 秒':early?'起步前右灯过早取消':'从路边起步前未打右灯'
        fault('moveSignal',text,4,c.signal===1||early?'操作':'关键')
      }
      if(r.exam){
        const missed=moveObservation(v,time,departureContext(m))
        if(missed)fault('moveLook','路边起步前'+missed.text,0,missed.severity)
      }else{
        if(!checks.mirror)fault('moveMirror','路边起步前未看内镜或右镜',3)
        if(!checks.shoulder)fault('shoulder','起步前未转头检查右后盲区',4)
      }
      if(hazard)fault('merge','未等主路来车通过便起步',8,'操作')
    }
  }else{
    if(t.mergeGap> -5&&t.mergeGap<18&&d> -3.82)fault('merge','驶入主路时未给来车留足空间',8)
    if(s>p.hi+20&&!m.finished){
      fault('incomplete','驶离车位后未回到左侧车道',6)
      m.finished=true;m.phase='skip'
      if(r.practice)sim.impact('未安全回到左侧车道')
      return
    }
    if(Math.abs(d+1.8)<(input.parkingAid ? .22 : .85)&&Math.abs(k.a)<(input.parkingAid ? .065 : .21)&&s>m.stopS+4){
      m.finished=true;m.phase='done';c.signal=0
      sim.log.push({s:Math.round(s),time,kind:'depart',text:'从路边驶回左侧车道'})
      sim.notify('已驶回左侧车道',2)
    }else say('缓慢驶回左侧车道，注意前车')
  }
}

// The parking demonstration uses the same gearbox, geometry, steering and tyre
// model as the manual driver. It follows a cubic reverse arc, then straightens.
export function parkingDriver(sim,m){
  const p=m.zone,c=sim.car,s=sim.loc.s,now=sim.time
  let track=()=>-1.8,stopAt=Infinity,signal=-1,gear=1,hold=false,command=6,look=0
  const arc=(start,end,from,to)=>k=>mix(from,to,step(start,end,k))
  if(m.parkedAt==null){
    if(p.reverse){
      const align=p.center+7.20,behind=p.center-2.35
      if(!m.reversed&&!m.reverseNow){
        stopAt=align
        if(Math.abs(s-align)<.30&&c.v<.06){
          m.aligned+=1/90;look=2.88
          if(m.aligned>1.6)m.reverseNow=true
        }
      }else if(!m.adjust){
        track=arc(align,behind,-1.8,p.d);stopAt=behind;gear=-1;command=1.13
        if(Math.abs(s-behind)<.23&&Math.abs(c.v)<.06)m.adjust=true
        if((now-m.started)%3<1)look=2.72
      }else{
        track=()=>p.d;stopAt=p.center+2.65;command=.9
        hold=Math.abs(s-stopAt)<.28&&Math.abs(c.v)<.07
      }
    }else{
      track=arc(p.center-16.5,p.center-3.55,-1.8,p.d)
      stopAt=p.center+.20
      if(s>p.center-25)command=1.75
      hold=Math.abs(s-stopAt)<.35&&Math.abs(c.v)<.07
    }
  }else{
    signal=1
    if(!m.departed){
      if(now-m.parkedAt<7.2||sim.traffic.mergeGap> -8&&sim.traffic.mergeGap<45){
        command=0;track=()=>p.d
        if(now-m.parkedAt>6.25)look=1.83
      }else if(p.reverse&&!m.cleared){
        gear=-1;stopAt=p.center-1.85;track=()=>p.d;command=.85
        if(Math.abs(s-stopAt)<.26&&Math.abs(c.v)<.06)m.cleared=true
      }else m.go=true
    }
    if(m.go||m.departed){
      const begin=p.reverse?p.center-1.85:m.stopS
      track=arc(begin,begin+(p.reverse?9.65:10.1),p.d,-1.8)
      command=p.reverse?1.13:2.2
    }
  }
  if(c.signal!==signal)sim.toggleSignal(signal)
  const control=parkingMotor(sim,track,command,stopAt,gear,hold)
  if(control.brake>.12&&now-sim.review.lastLook>8)sim.review.glance(now,true)
  return {...control,look}
}

// Both the demonstration and the optional hold-to-move aid use the same
// gearbox interlock, path tracking and normal vehicle physics.
export function parkingMotor(sim,track,command,stopAt,gear,hold=false){
  const c=sim.car,s=sim.loc.s
  if(c.gear!==gear&&Math.abs(c.v)<.085){c.v=0;c.gear=gear}
  const v=Math.abs(c.v)
  const cap=Number.isFinite(stopAt)?Math.sqrt(2.28*Math.max(0,(stopAt-s)*gear)):command
  const target=Math.min(command,cap)
  let brake=clamp((v-target)*.78+(target<.04?.62:0),0,1)
  const gas=target<.04||c.gear!==gear?0:clamp((target-v)*1.9+.094,0,1)
  const preview=gear*(v>3?3.95:1.05+v*.45),q=sim.r.at(s+preview,track(s+preview))
  const dx=q.x-c.x,dz=q.z-c.z
  const lateral=dx*Math.cos(c.h)+dz*Math.sin(c.h)
  const wheel=Math.atan2(5.44*lateral,Math.max(.6,dx*dx+dz*dz))
  return {gas,brake,hand:hold,steer:0,wheel,parking:true}
}
