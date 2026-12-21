import {complete,timerLabel,elapsedLabel,crossingTime} from './timing.js'

// Distances are in metres. This is a training window for the simulated
// junctions, not a statutory NZ stopping distance or minimum dwell time.
export const stripeWidth=.32
export const stopWindow=6
const halfLength=2.12,halfWidth=.9
export const atRest=speed=>Math.abs(speed)<1e-6
export function displaySpeed(speed){
  const kph=Math.abs(speed)*3.6
  if(atRest(speed))return '0'
  return kph<1?Math.max(.1,kph).toFixed(1):String(Math.round(kph))
}
// Signed perpendicular distance to the near edge of the painted bar.
// Use the leading corner, including steering angle, not distance along the
// route spline: the Wānaka turning arc starts before the painted line.
export function stopGap(car,bar){
  const a=car.h-bar.h
  const reach=halfLength*Math.abs(Math.cos(a))+halfWidth*Math.abs(Math.sin(a))
  return (bar.x-car.x)*bar.s-(bar.z-car.z)*bar.c-reach-stripeWidth/2
}
export function stopDistance(gap){
  if(gap<0)return '车头触线'
  if(gap<1)return '距黄线 '+Math.round(100*gap)+' 厘米'
  return '距黄线 '+gap.toFixed(1)+' 米'
}
export function observeStop(sim,state,bar,dt,previousS){
  const {car:c,loc:{s},time}=sim
  const gap=stopGap(c,bar)
  const rest=atRest(c.v)
  // The paint itself is the tolerance, so touching it is distinct from
  // having cleared its far edge. Do not reassess after a nudge or a wait.
  const past=gap< -stripeWidth-1e-6
  if(state.passed)return false
  if(state.gap==null&&previousS>bar.line+1){state.passed=true;return false}
  const previousGap=state.gap
  state.gap=gap
  if(past){
    state.crossedAt=previousGap==null?time:crossingTime(time,dt,-previousGap,-gap,stripeWidth)
    state.passed=true
    state.crossSpeed=Math.abs(c.v)
    if(!state.stopped)state.minimum=Math.min(state.minimum??Infinity,state.crossSpeed)
    return true
  }
  if(state.stopped)return false
  if(gap>stopWindow){
    state.waited=0
    if(rest&&gap<25)state.early=gap
    return false
  }
  state.minimum=Math.min(state.minimum??Infinity,Math.abs(c.v))
  if(!rest){
    state.waited=0
    return false
  }
  // Count only full stationary intervals, including when the driver
  // lets go of the pedal but the vehicle remains completely still.
  state.waited=(state.waited||0)+(atRest(c.previousSpeed??0)?dt:0)
  state.longest=Math.max(state.longest||0,state.waited)
  state.paused=true
  if(complete(state.waited)){
    state.stopped=true
    state.stoppedAt=time
    state.stopGap=gap
    const text='STOP 已停稳 · '+stopDistance(gap)+' · 连续满 3 秒'+(gap<0?'，下次留些余量':'')
    sim.log.push({s:Math.round(s),time,kind:'stop',text,gap})
  }
  return false
}
export function stopMiss(state){
  const rolling=state.minimum??state.crossSpeed
  if(state.paused)return 'STOP 连续停车不足 3 秒 · 最长 '+elapsedLabel(state.longest)+' 秒（模拟加练）'
  if(state.early!=null)return 'STOP 停得较远 · '+stopDistance(state.early)+'时停过，接近路口时未再停稳'
  return 'STOP 黄线前未停稳 · 最低车速 '+displaySpeed(rolling)+' km/h'
}
export function stopHint(state,sim){
  const gap=state.gap
  if(state.passed)return
  if(state.stopped){
    const status=atRest(sim.car.v)?'已停稳 3 秒':'已记录停车'
    if(sim.traffic.cross)sim.hazard(status+' · 主路有车，继续让行',true)
    else sim.hazard(status+(sim.review.checkedTurn(1,sim.r.marks.stop)?' · 再确认两侧来车，安全时右转':' · 观察两侧，按 L 查右后盲区'))
  }else if(gap<=stopWindow&&atRest(sim.car.v)){
    sim.hazard('STOP 停稳 '+timerLabel(state.waited)+' · 继续观察，暂勿起步')
  }else if(gap>stopWindow&&gap<25&&atRest(sim.car.v)){
    sim.hazard('停车偏远 · '+stopDistance(gap)+'，看清路口后在黄线前再停稳')
  }else if(gap<=stopWindow){
    sim.hazard((state.paused?'挪车后重新计时':'仍在移动')+' · '+stopDistance(gap)+'，请刹至 0 km/h',true)
  }else{
    const action=sim.car.signal===1?'在 STOP 黄线前停满 3 秒':'按 E 打右灯，准备停车'
    sim.hazard(action+' · '+stopDistance(gap),gap<15)
  }
}
