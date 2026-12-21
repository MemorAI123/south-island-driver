import {clamp,wrap} from './roads.js'

// Show the same two-way-road reference only where it matches the road.
// Never show a fictitious centre line across a junction, bridge or car park.
export function placementCue(sim,lesson){
  if(!(lesson>=0&&lesson<4)||sim.r.silent)return null
  const {r,loc:{s,err,p},car:c}=sim,m=r.marks
  if(lesson===0&&(!r.airport||s<m.exit+16))return null
  if(lesson===1&&(r.id!==0||r.extraLane?.(s)))return null
  if(lesson===2&&(!m||s>=m.stop-10&&s<=m.stop+18))return null
  if(lesson===3&&(!m||s>=m.enter-26&&s<=m.leave+20))return null
  const yaw=wrap(c.h-p.h)
  const reach=.90*Math.abs(Math.cos(yaw))+2.12*Math.abs(Math.sin(yaw))
  const left=1.8+err-reach,right=1.8-err-reach
  const text=right<0?'车身越过中线':left<0?'车身越出左侧':right<.38?'偏右 · 靠近中线':left<.38?'偏左 · 靠近路边':'左车道 · 右舵'
  return {text,near:Math.min(left,right)<.38,x:42+clamp(err,-2.15,4.9)*16,angle:yaw*180/Math.PI}
}

export function lessonTip(sim,lesson){
  if(sim.r.silent)return ''
  const {r,loc:{s},car:c}=sim
  if(lesson===0){
    if(s<2)return '坐在右侧，靠左行驶 · 轻按 W 起步，S 刹车'
    if(s<20&&c.signal!==-1)return sim.review.brakeObservation(sim).seen?'已看镜 · Q 打左灯':'限速 20 · X 看内镜，再按 X 回正，Q 打左灯'
    if(s>r.marks.exit+14&&s<r.marks.exit+40)return '驶入左侧车道 · 对向车辆在你的右边'
  }
  if(lesson===1&&sim.distance<48)return '放远视线，让整个车身居中 · 对向车在右边'
  if(lesson===2&&s>r.marks.stop+15&&s<r.marks.stop+45)return '右转后仍靠左行驶，注意右侧中线'
  return ''
}

// A touchscreen has named controls. Refer to them by their on-screen names
// instead of asking the driver to find keys on a physical keyboard.
export const touchDevice=()=>globalThis.matchMedia?.('(pointer:coarse)').matches===true
const touchKeys={Z:'左镜',X:'内镜',C:'右镜',J:'左看',K:'回头',L:'右看',Q:'左灯',E:'右灯',
  A:'←',W:'油门',S:'刹车',B:'轻刹',V:'D/R',U:'辅助按钮',P:'暂停',Shift:'缓行'}
export function controlHint(text,touch=touchDevice()){
  if(!touch||!text)return text
  return text
    .replace('W 油门，B 轻刹，S 刹车。Q 左灯，E 右灯。','左下转向，中间打灯，右下控制油门和刹车。')
    .replace('轻按 W 起步，S 刹车','轻按「油门」起步，按「刹车」减速')
    .replace('点按 D 或 →','点按「→」').replace('按住 U 辅助泊车','按住辅助按钮泊车')
    .replace('按住 U 辅助转向','长按辅助按钮控制转向')
    .replace('Shift + W 缓行，V 切换前进和倒车，空格确认驻车。','按住「缓行」和「油门」挪车，「D/R」换挡，停稳点「驻车」。')
    .replace('按 P 可以提前结束并复盘，按 R 就近复位。','点「暂停」可以提前结束并复盘。')
    .replace('按 R 可重试','暂停后可重试').replace('按 R 回到本段起点','暂停后重新开始')
    .replace(/按住 K 回头/g,'按住「回头」').replace(/按 K 回头/g,'点「回头」')
    .replace(/按住 U /g,'按住辅助按钮').replace(/松开 U/g,'松开辅助按钮')
    .replace('短按 A 或 D 微调方向','轻点左右箭头微调方向')
    .replace(/按? ?Q 打左灯/g,'点「左灯」').replace(/按? ?E 打右灯/g,'点「右灯」')
    .replace(/按? ?X 看内镜/g,'点「内镜」').replace(/按? ?Z 看左镜/g,'点「左镜」').replace(/再按原键回正/g,'再点一次回正').replace(/按? ?C 看右镜/g,'点「右镜」')
    .replace(/按? ?B 轻刹/g,'点「轻刹」')
    .replace(/按? ?空格/g,'点「驻车」')
    .replace(/\b(Shift|[ZXCJKLQEAWSBVUP])\b/g,k=>touchKeys[k]?'「'+touchKeys[k]+'」':k)
    .replace(/ *「/g,'「').replace(/」 */g,'」')
}
