// NZTA Class 1 Restricted Licence Test. The public test guide describes
// three different kinds of assessment, not a schedule of point deductions.
// This shortened route samples a subset of those items.
export const gradeName={操作:'项目改进',关键:'关键错误',危险:'立即不通过'}
export function taskAt(r,s){
  const f=r.feature(s)
  if(!f)return null
  if(f.type==='give'||f.type==='stop'||f.type==='round'){
    const j=r.junctions.find(j=>j.line>=f.lo&&j.line<f.hi)
    if(!j||s<j.line-85||s>j.leave+12)return null
  }
  if(f.type==='parking'&&!r.atPark(s))return null
  if(f.type==='cross'&&!r.crossings.some(q=>s>=q.at-82&&s<=q.at+12))return null
  if(f.type==='bridge'&&!r.bridges.some(q=>s>=q.a-100&&s<q.b+30))return null
  return f
}
// A cancellation belongs to this manoeuvre only while it is recent and
// within its approach. These windows approximate the intent of a key press.
export function cancelledEarly(sim,side,since=0,from=sim.loc.s-65){
  const previous=sim.car.cancelled
  return sim.r.exam&&side!==0&&previous?.side===side&&previous.time>=since&&
    previous.s>=from&&sim.time-previous.time<=8
}
const critical=/^(wrong$|bridge\d|turnSignal\d|exit\d|walkStop$|stop\d|changeLane$|changeSignal$|changeCheck$|park\d+-(moveSignal|moveLook|signal|kerb)$)/
function topicFor(key){
  if(/^(mirror$|exam-look|uturnCheck$|changeCheck$|park\d+-(arrivalLook|moveLook|moveMirror|shoulder)$)/.test(key))return '观察'
  if(/(rearCheck|backOut|reverseLook)$/.test(key))return '倒车观察'
  if(/(moves|position|choice|duration|far)$/.test(key))return '泊车操作'
  if(/signal|lamp|turn|exit|late/i.test(key))return '信号'
  if(key==='examSpeed')return '速度'
  if(key==='follow')return '跟车'
  return key
}
export function roadTestEvent(sim,event,tier){
  const {key}=event
  const task=taskAt(sim.r,sim.loc.s)
  event.severity=tier||(key==='crash'||key.startsWith('fatal-')?'危险':critical.test(key)?'关键':'操作')
  event.lose=0
  event.stage=sim.loc.s>=sim.r.stage2?2:1
  // No task marks on linking sections. Keep raw observations in the brake log.
  // In each task an item can be missed only once. Distinct safety incidents
  // are still recorded anywhere along the drive.
  if(event.severity==='操作'){
    if(!task)return false
    event.item=topicFor(key)
    event.task=task.lo
    if(sim.reports.some(e=>e.task===event.task&&e.item===event.item))return false
  }
  if(event.severity==='危险')sim.failed=event.text
  return true
}

// Closing a view or checking another mirror must not erase a useful glance.
// The manoeuvre start, not a rolling timer, determines which glances count.
export function checkedMirror(review,since,side){
  return review.mirrors[1]>=since||review.mirrors[1+side]>=since
}
export function moveChecks(review,now,context={}){
  const since=context.since??0
  return {
    mirror:checkedMirror(review,since,1),
    shoulder:review.shoulders[1]>=Math.max(since,context.afterTraffic??since)
  }
}
export function moveObservation(review,now,context){
  const {mirror,shoulder}=moveChecks(review,now,context)
  if(mirror&&shoulder)return null
  const missing=[!mirror&&'内镜或右镜',!shoulder&&'右后盲区'].filter(Boolean)
  return {severity:!mirror&&!shoulder?'关键':'操作',text:'未检查'+missing.join('、')}
}
export function stageDecision(sim){
  const critical=sim.reports.filter(e=>e.severity==='关键'&&e.stage===1).length
  const items=sim.reports.filter(e=>e.severity==='操作'&&e.stage===1).length
  const parked=sim.log.some(e=>e.kind==='park')&&sim.parking?.phase==='done'
  const departures=sim.log.filter(e=>e.kind==='depart').length
  const reason=!parked||departures<2?'第一阶段未完成停车与两次驶离':critical>1?'第一阶段累计 '+critical+' 次关键错误':''
  return {critical,items,reason,time:sim.time}
}
