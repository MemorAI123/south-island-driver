import {offset,PI,wrap} from './roads.js'
import {moveObservation,cancelledEarly,checkedMirror} from './rubric.js'
import {signalled,crossingTime,elapsedLabel} from './timing.js'

// Oncoming cars run straight along the far carriageway and remain on the
// road after passing the gap. They are physical cars, not a timed stop sign.
export function turnTraffic(t,u,s,elapsed,local){
  t.turnBlocked=false
  if(!u||s<u.entry-90)return
  const seconds=elapsed('uturn',u.entry-90)
  for(const [eta,kind,v] of [[8.4,0,11.3],[12.6,4,11.8]]){
    const f=(eta-seconds)*v
    if(f>170||f< -u.entry+u.lo-30)continue
    const p=offset(u.origin,u.spread(f)+1.8,f)
    p.h=u.origin.h+PI+Math.atan((u.spread(f+.5)-u.spread(f-.5)))
    local(kind,p,{v,oncoming:true})
    if(f> -12&&f<v*7)t.turnBlocked=true
  }
}

export function planTurn(a,aim,target){
  const {r:{uturn:u},loc:{s},traffic:t}=a
  if(!u||s<u.lo||s>u.leave+8)return null
  if(s<u.entry-2&&t.turnBlocked)aim(u.entry-5,0)
  aim(u.entry-11,3.18)
  if(s>=u.entry-13)target=Math.min(target,3.18)
  return {signal:s>=u.entry-58&&s<=u.leave+2?1:0,target}
}

// Collision uses the four actual corners relative to the straight boulevard.
// The median has a 20 m gap. A driver cannot cut across the island.
export function turnBoundary(u,c){
  const o=u.origin,rel=wrap(c.h-o.h)
  const d=(c.x-o.x)*o.c+(c.z-o.z)*o.s,f=(c.x-o.x)*o.s-(c.z-o.z)*o.c
  for(const x of [-.9,.9])for(const z of [-2.12,2.12]){
    const side=Math.abs(d+x*Math.cos(rel)+z*Math.sin(rel))
    const forward=f+z*Math.cos(rel)-x*Math.sin(rel)
    const w=u.spread(forward)
    if(side>w+3.96)return '掉头时驶出路缘'
    if((forward< -6||forward>14)&&side<w-.32)return '掉头时碰到中央分隔带'
  }
  return ''
}
export function assessTurn(a,prev,dt,demo){
  const {r,loc:{s,d},car:c,traffic:t,review:v,manoeuvre:m}=a,u=r.uturn
  if(!u||s<u.lo)return
  m.turnSince??=a.time-dt
  const left=u.entry-s
  if(left<118&&s<=u.leave+12){
    const boundary=turnBoundary(u,c)
    if(boundary){a.impact(boundary);return}
  }
  if(left<=118)m.approachAt??=a.time-dt
  if(left<118&&left>2){
    if(t.turnBlocked&&left<57)a.hazard('对向有车 · 在分隔带开口前减速等候',true)
    else if(c.signal!==1)a.hazard('前方开口掉头 · 看镜，E 打右灯至少 3 秒')
    else if(!checkedMirror(v,m.turnSince,1)&&!demo)a.hazard('X 看内镜或 C 看右镜，再按原键回正')
    else if(v.shoulders[1]<m.approachAt&&!demo)a.hazard('双向看清，按 L 查右后盲区，确认安全再掉头')
    else a.hazard('确认前后无冲突，低速从开口向右掉头')
  }else if(s>=u.entry-2&&s<u.leave+6)a.hazard('低速转过开口，驶入回程左车道')
  if(!m.turnEntered&&s>=u.entry-2&&prev<u.entry-2){
    m.turnEntered=true
    if(t.turnBlocked){
      a.mark('fatal-uturn','掉头未让对向来车',15,60,'危险')
      if(r.exam){c.v=0;return}
    }
    const when=crossingTime(a.time,dt,prev,s,u.entry-2)
    if(!demo){
      const [inner,right]=[v.mirrors[1],v.mirrors[2]]
      const mirror=Math.max(inner,right)<m.turnSince?'未看内镜或右镜':inner>=right?'已看内镜':'已看右镜'
      const head=v.shoulders[1]>=m.approachAt?'已查右后盲区':'未查右后盲区'
      const signal=c.signal===1?'右灯 '+elapsedLabel(when-c.turnTime)+' 秒':'未保持右灯'
      m.turnRecord=[mirror,head,signal].join(' · ')
    }
    if(!signalled(c,1,when)){
      const late=c.signal===1||cancelledEarly(a,1,m.turnSince,u.lo)
      a.mark('uturnSignal',late?'掉头前右灯不足 3 秒或过早取消':'掉头前未打右灯',4,60,late?'操作':'关键')
    }
    const miss=moveObservation(v,a.time,{since:m.turnSince,afterTraffic:m.approachAt})
    if(!demo&&miss)a.mark('uturnCheck','掉头前'+miss.text,4,60,miss.severity)
  }
  if(s>=u.entry&&s<u.leave&&m.turnEntered&&c.signal!==1&&!m.turnLampLost){
    m.turnLampLost=true
    if(!a.reports.some(e=>e.key==='uturnSignal'))a.mark('uturnSignal','掉头尚未完成就取消右灯',3,60,'操作')
  }
  if(!m.turned&&s>=u.leave+4&&prev<u.leave+4){
    if(!m.turnEntered||d>=0||Math.abs(wrap(c.h-u.origin.h-PI))>.6){
      a.impact('掉头后未驶入回程左车道')
      return
    }
    m.turned=true;c.signal=0
    a.log.push({s:Math.round(s),time:a.time,kind:'uturn',text:'完成 U 形掉头，驶回左车道',detail:m.turnRecord})
    a.notify('已完成掉头 · 继续靠左',2.5)
  }
}
