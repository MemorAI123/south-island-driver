import {mix,step} from './roads.js'
import {signalled,timerLabel} from './timing.js'
import {parkingMotor,parkingInfo,departureChecks,reversingChecks} from './parking.js'

const arc=(start,end,from,to)=>s=>mix(from,to,step(start,end,s))
const lane=()=>-1.8
// The driver may stop anywhere alongside the red car. If already past
// the start of the parking arc, reverse straight until reaching it.
const besideLimit=p=>p.parked.find(v=>v.kind===1).s+2.1
const approaching=traffic=>traffic.mergeGap> -8&&traffic.mergeGap<75
// Only the motor and steering are assisted. All observations and indicators
// come from the driver, including when the vehicle is standing still.
export function parkingPrompt(sim){
  return parkingInstruction(sim)?.text||''
}
export function parkingInstruction(sim){
  const m=sim.parking
  if(!m||m.finished||m.zone!==sim.r.atPark?.(sim.loc.s))return null
  const {car:c,review:v,traffic:t,time:now}=sim
  const p=m.zone,a=m.aid||{},scan=reversingChecks(sim)
  // Only an action the aid is waiting for needs a voice cue. The driver's
  // chosen examiner language has no effect on any of the parking checks.
  const cue=(text,voice='')=>({text,voice})
  if(a.braked)return cue('已暂停 · 松开刹车和 U，确认安全后再按 U','brake')
  if(a.cancelled)return cue('已接管 · 松开 U 后可再试','release')
  if(a.unavailable)return cue('已错过辅助位置，请手动调整或重练','adjust')
  if(a.waitRelease)return cue('已停稳 · 松开 U，准备驶离')
  if(m.parkedAt==null){
    if(!m.reversed&&c.signal!==-1)return cue('Q 打左灯，按住 U 靠边','leftSignal')
    if(a.adjust)return cue('向前摆正，停稳后自动驻车')
    if(a.reversing||m.reversed)return cue('正在倒车，留意前后间距')
    if(p.reverse&&!a.aligned)return cue('缓行至红车旁，观察后方')
    if(!p.reverse&&sim.loc.s<p.center-29)return cue('寻找免费停 '+p.minutes+' 分钟的车位')
    if(!p.reverse&&m.guidedLook)return cue('向左入位，停稳后自动驻车')
    if(!signalled(c,-1,now))return cue('保持左灯 · '+timerLabel(now-c.turnTime))
    if(!scan.mirror)return cue('X 看内镜或 Z 看左镜，再按原键回正','parkMirror')
    if(p.reverse&&!scan.behind)return cue('已看镜 · 按 K 回头观察','behind')
    return cue(p.reverse?'准备倒车入位':'准备靠左入位')
  }
  if(a.go||m.departed)return cue('平稳驶回左车道')
  if(p.reverse&&!a.cleared){
    if(!m.backOut&&!scan.mirror)return cue('X 看内镜或 C 看右镜，再按原键回正','moveMirror')
    if(!m.backOut&&!scan.behind)return cue('已看镜 · 按 K 回头观察','behind')
    return cue('短距离倒车，留出转向空间')
  }
  if(c.signal!==1)return cue('E 打右灯，观察主路来车','rightSignal')
  if(approaching(t))return cue('等主路来车通过','wait')
  const checks=departureChecks(sim)
  if(!checks.mirror)return cue('X 看内镜或 C 看右镜，再按原键回正','moveMirror')
  if(!checks.shoulder)return cue('已看镜 · 按 L 看右后盲区','shoulder')
  if(v.pinned)return cue('再按 '+['Z','X','C'][v.side+1]+' 回正，确认前方','forward')
  if(!signalled(c,1,now))return cue('保持右灯 · '+timerLabel(now-c.turnTime))
  return cue('确认安全后按住 U 驶离','move')
}
export function cancelParkingAid(sim){
  const m=sim.parking
  if(!m||!m.aid)return
  m.aid={cancelled:true}
  m.guidedLook=false
}
export function assistedParking(sim,input,dt=0){
  const {parking:m,car:c,loc:{s},review:v,traffic:t,time:now}=sim
  const p=m.zone,held=input.parkAssist
  let a=m.aid??={}
  if(a.active&&input.brake>.01&&input.gas<=.01&&Math.abs(input.steer)<=.01&&!input.hand){
    // Stopping to look again preserves the path. Never restart while U
    // remains held or the driver still has a foot on the brake.
    a.braked=true
    return {...input,gas:0,parking:true,parkingAid:true,wheel:c.wheel}
  }
  if(input.gas>.01||input.brake>.01||Math.abs(input.steer)>.01||input.hand){
    if(a.active||held)cancelParkingAid(sim)
    return input
  }
  if(!held){
    a.waitRelease=false;a.cancelled=false;a.braked=false
    if(!a.active)return input
  }
  if(a.cancelled)return input
  const speed=Math.abs(c.v),stop=speed<.06
  const halt=()=>({...input,gas:0,brake:1,parking:true,parkingAid:true,wheel:c.wheel})
  if(!held||a.waitRelease||a.braked)return halt()
  if(a.unavailable&&a.active)return halt()
  if(!a.active){
    const k=parkingInfo(sim)
    a.unavailable=m.parkedAt==null&&(
      !m.reversed&&s>(p.reverse?besideLimit(p):p.center-10)||
      !m.reversed&&(Math.abs(k.d+1.8)>1.1||Math.abs(k.a)>.29)||
      m.reversed&&k.d> -3.68)
    a.active=true
    if(a.unavailable)return halt()
    if(!m.aidUsed){
      sim.parkHelpUsed=m.aidUsed=true
      sim.log.push({s:Math.round(s),time:now,kind:'assist',text:p.depart?'使用辅助驶离路边':'使用泊车辅助'})
    }
  }
  const roll=(track,command,target=Infinity,gear=1,park=false)=>{
    const control=parkingMotor(sim,track,command,target,gear,park)
    if(park)a.waitRelease=true
    return {...input,...control,parkingAid:true}
  }
  const inPlace=target=>Math.abs(s-target)<.29&&stop
  const behind=()=>{const scan=reversingChecks(sim);return scan.mirror&&scan.behind}
  const bay=()=>p.d
  if(m.parkedAt==null){
    const signal=signalled(c,-1,now-dt)
    if(!p.reverse){
      const stage=p.center-18,target=p.center+.2
      if(!m.guidedLook&&s>=p.center-22&&signal&&reversingChecks(sim).mirror)m.guidedLook=true
      if(!m.guidedLook||!signal){
        if(s>=stage-.15)return halt()
        return roll(lane,s>p.center-25?1.75:6,stage)
      }
      return roll(arc(p.center-16.5,p.center-3.55,-1.8,p.d),s>p.center-25?1.75:6,target,1,inPlace(target))
    }
    const align=p.center+7.2,back=p.center-2.35,front=p.center+2.65
    if(!m.reversed&&!a.reversing){
      if(s>besideLimit(p)){a.unavailable=true;return halt()}
      if(s<align-.28)return roll(lane,6,align)
      if(!stop)return halt()
      a.aligned=true
      if(!signal||!behind())return halt()
      a.reversing=true
    }
    if(!a.adjust){
      if(!inPlace(back))return roll(arc(align,back,-1.8,p.d),1.13,back,-1)
      a.adjust=true
    }
    return roll(bay,.9,front,1,inPlace(front))
  }
  const begin=p.reverse?p.center-1.85:m.stopS
  if(!m.departed&&!a.go){
    if(p.reverse&&!a.cleared){
      if(!m.backOut&&!behind())return halt()
      if(!inPlace(begin)&&s>begin)return roll(bay,.85,begin,-1)
      if(!stop)return halt()
      a.cleared=true
    }
    const checks=departureChecks(sim)
    if(!signalled(c,1,now-dt)||approaching(t)||
       !checks.mirror||!checks.shoulder||v.pinned||Math.abs(c.look)>.48)return halt()
    a.go=true
  }
  return roll(arc(begin,begin+(p.reverse?9.65:10.1),p.d,-1.8),p.reverse?1.13:2.2)
}
