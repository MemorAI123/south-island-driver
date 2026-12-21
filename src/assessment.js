import {roadTestEvent,stageDecision,moveObservation,cancelledEarly} from './rubric.js'
import {observeStop,stopMiss} from './stopping.js'
import {directions} from './voice-lines.js'
import {signalled,crossingTime} from './timing.js'
import {assessTurn,planTurn} from './uturn.js'
// The on-screen examiner and the English audio share one decision.
export function examCommand(a){
  const {r,loc:{s},parking:m}=a
  if(!r.exam)return ''
  if(m&&!m.finished&&r.atPark(s)){
    if(m.parkedAt!=null){
      if(m.aid?.waitRelease)return 'parked'
      return m.zone.depart?'depart':'resume'
    }
    return a.examConfig.parkingAid?'parallel':'manual'
  }
  for(const j of r.junctions){
    if(s<j.line-114||s>j.leave+6)continue
    return j.kind==='round'?['','first','second','third'][j.turn]:j.turn>0?'right':'left'
  }
  if(r.uturn&&s>=r.uturn.entry-118)return s<r.uturn.leave+4?'uturn':'finish'
  const b=r.change
  if(b&&s>b.a-35&&s<b.b){
    if(s<b.a+132)return 'twoLanes'
    if(s<b.a+300&&!a.manoeuvre?.changed)return 'change'
  }
  return s>r.length-78?'finish':'proceed'
}
export function instructor(a){
  return directions[examCommand(a)]?.[1]||''
}
function category(key,lost){
  if(key==='crash'||key.startsWith('fatal'))return '危险'
  if(/^(mirror|verge|lane|follow|speed|lamp|exit|earlylamp|late|exam-look|park.*(?:position|duration|moves))/.test(key))return '操作'
  return lost>=4||/signal|Signal|Look|check|mirror|shoulder|merg/i.test(key)?'关键':'操作'
}
export function rate(a,event,tier){
  if(a.r.exam)return roadTestEvent(a,event,tier)
  const stage=event.s>=a.r.stage2?2:1
  event.severity=category(event.key,event.lose)
  event.stage=stage
}
export function scorecard(a){
  const {r,reports,observations}=a
  let rows=[]
  for(const f of r.features||[]){
    const past=a.maxS>=f.hi-.4
    const reached=a.maxS>=(rows.at(-1)?.hi??0)
    // Include the connector before this task in its row, so the breakdown
    // also accounts for penalties incurred outside a junction or narrow road.
    const start=rows.at(-1)?.hi??0
    const list=reports.filter(z=>z.s>=start&&(z.s<f.hi||f===r.features.at(-1)))
    rows.push({...f,past,reached,issues:list.length,lost:list.reduce((n,e)=>n+e.lose,0)})
  }
  const severe=reports.filter(q=>q.severity==='危险').length
  const critical=reports.filter(q=>q.severity==='关键').length
  const assessed=observations.filter(q=>!q.urgent)
  const seen=assessed.filter(q=>q.seen).length
  const items=reports.filter(q=>q.severity==='操作').length
  const passed=a.finished&&!a.failed&&!a.abandoned&&!severe&&critical<3&&
    (r.exam?!!a.stageOne&&!a.stageOne.reason&&a.stageOne.critical<=1:a.points>=80)
  const successful=a.parkHelpUsed?'完成模拟路考 · 含辅助':items||critical?'完成模拟路考':'完成模拟路考 · 无错误记录'
  const reason=r.exam&&critical>2?'全程累计 '+critical+' 次关键错误，超过模拟上限。':''
  return {rows,severe,critical,items,seen,total:assessed.length,passed,reason,
    title:a.abandoned?'提前结束':a.review.contact&&!a.review.contact.reverse&&r.exam?'路考中断':a.failed?'模拟路考未通过':r.exam?(passed?successful:'模拟路考未通过'):a.finished?'综合练习完成':'本次驾驶结束'}
}
export function recoveryTip(text){
  if(/掉头|分隔带/.test(text))return '先确认开口允许掉头、转弯空间足够。看镜，打右灯满 3 秒，按 L 查右后盲区，等双向都安全再低速通过开口。'
  if(/等主路|起步|驶入主路/.test(text))return '右灯开启至少 3 秒，看一次内镜或右镜，转头确认右后盲区，等主路有足够空隙再起步。'
  if(/超车|占用右侧/.test(text))return '有人从右侧超过时，保持靠左和稳定车速，让对方留出距离再并回。'
  if(/变道/.test(text))return '打右转灯至少 3 秒，看一次内镜或右镜，转头检查右后盲区，再平稳换道。'
  if(/刹车前/.test(text))return '计划减速前看相关后视镜，留意后车距离和速度。遇险应立即制动。'
  if(/左转前未记录|右转前未记录/.test(text))return '先看镜、打灯，观察两侧来车和行人。左转轻点 J、右转轻点 L 检查同侧盲区，再看向要驶入的方向。'
  if(/倒车前未|驶离前倒车未/.test(text))return '倒入车位看内镜或左镜，驶离时看内镜或右镜。每个动作只查一次镜，倒车前另按 K 回头观察。'
  if(/靠边前未看/.test(text))return '靠边时按 X 看内镜或按 Z 看左镜，再按原键回正。'
  if(/盲区|未检查|未观察|未看镜|转头/.test(text))return '用 X 看内镜或看移动方向一侧的外镜，再转头检查盲区。'
  if(/环岛/.test(text))return '看箭头选车道，让右方冲突车辆先行。过前一出口后尽快打左灯。模拟加练要求满 3 秒，进环岛前先减速。'
  if(/桥/.test(text))return '小红箭头的一方让行。即使有优先权，也要先确认桥面清空。'
  if(/房车|避车湾|窄路/.test(text))return '提前判断避车湾在哪一侧，留足错车距离后再通过。'
  if(/转灯|打灯|左灯|右灯/.test(text))return '在需要转向或横移时，提前连续打灯至少 3 秒，完成动作后关闭。'
  if(/列车|铁路|道口/.test(text))return '在白线前停车，等闪灯熄灭、铃声停下和栏杆完全升起，再查看两边和出口。'
  if(/羊群|牲畜/.test(text))return '看到警示标志提早减速，给正在横穿的牲畜留出空间，听从现场人员指挥。'
  if(/斑马线|行人/.test(text))return '扫视横道两侧，提前减速，在横道前给行人留出空间。'
  if(/STOP|停稳/.test(text))return '模拟加练要求黄线前连续停满 3 秒，期间留意两侧来车。时间到了仍要让行。'
  if(/停车|路缘|前车 1|倒车|车位/.test(text))return '先读停车牌和箭头，再低速调整车身，预留前后距离。'
  if(/限速|车速|超速/.test(text))return '注意沿途限速变化，提前减速并留出下坡制动距离。'
  if(/车道|中线|路面|道路/.test(text))return '放远视线，小幅修正方向。遇到弯道先控制速度。'
  if(/间距|跟车/.test(text))return '拉开与前车的间隔，雨天或后车过近时留出更多空间。'
  return '放慢接近速度，先观察并确认安全空间，再完成动作。'
}
function log(a,kind,text){a.log.push({kind,text,time:a.time,s:Math.round(a.loc.s)})}
export function assessDrive(a,dt,prev,demo,wet){
  const {r,loc:{s,d},car:c,traffic:t,review:v}=a
  const kph=c.v*3.6,speed=kph-r.limit(s),front=s+2.12
  const fatal=(key,txt)=>{
    if(a.hit||a.failed)return
    a.mark('fatal-'+key,txt,15,120)
    if(r.exam){a.failed=txt;c.v=0}
  }
  const mark=(...args)=>a.mark(...args)
  if(r.silent){
    const u=a.manoeuvre
    u.excess=speed>=5?(u.excess||0)+dt:0
    if(r.exam){
      if(speed>=10||u.excess>=5){
        if(u.excessEvent){
          a.reports=a.reports.filter(e=>e!==u.excessEvent)
          u.excessEvent=null
        }
        fatal('speed','超速达到立即不通过标准')
        return
      }
      if(speed>=5&&!u.excessEvent)u.excessEvent=mark('excess','超出限速至少 5 km/h',0,0,'关键')
      if(speed<5)u.excessEvent=null
    }else if(speed>=10||u.excess>=5)fatal('speed','超速达到模拟危险阈值')
    if(speed>1&&speed<(r.exam?5:10)&&u.excess<4.9)a.sustain('examSpeed',true,dt,2,'持续超过限速',4)
    else a.hold.examSpeed=0
    const following=c.v>3&&t.front<130?(t.front-4.2)/c.v:Infinity
    if(r.exam){
      u.tailTime=following<2?(u.tailTime||0)+dt:0
      if(u.tailTime>=1.35&&!u.tailEvent)u.tailEvent=mark('tail','持续跟车不足 2 秒',0,0,'关键')
      if(following>=2)u.tailEvent=null
      a.sustain('follow',wet&&following>=2&&following<4,dt,1.35,'湿滑路面跟车间距不足',4)
    }else a.sustain('follow',following<(wet?4:2),dt,1.35,'与前车的跟车间距不足',4)
    if(following<1&&c.v>5){
      u.close=(u.close||0)+dt
      if(u.close>1.2){
        if(u.tailEvent)a.reports=a.reports.filter(e=>e!==u.tailEvent)
        fatal('close','持续跟车不足 1 秒')
        if(r.exam)return
      }
    }else u.close=0
    if(r.exam&&s>=r.stage2&&!a.stageOne){
      a.stageOne=stageDecision(a)
      if(a.stageOne.reason){a.failed=a.stageOne.reason;return}
      log(a,'stage','完成第一阶段，进入第二阶段')
    }
  }
  for(const j of r.junctions){
    if(s<j.line-85||s>j.end+7)continue
    const state=a.junctionState[j.line]??={waited:0}
    const round=j.kind==='round',turn=round?j.turn-2:j.turn
    const crossed=j.kind==='stop'?observeStop(a,state,j.bar,dt,prev):front>=j.line&&prev+2.12<j.line
    if(round&&Math.hypot(c.x-j.origin.x,c.z-j.origin.z)<9.68){a.impact('碰到环岛中央安全岛');return}
    if(crossed){
      const when=state.crossedAt??crossingTime(a.time,dt,prev+2.12,front,j.line)
      if(j.kind==='stop'&&!state.stopped){
        const issue=stopMiss(state)
        if(c.v>2&&state.minimum>1)fatal('stop',issue)
        else mark('stop'+j.line,issue,state.paused?3:8,6,state.paused?'操作':undefined)
      }
      if(round?t.circle:t.cross)fatal('yield'+j.line,round?'入环岛未让右侧来车':'路口未让主路来车')
      if(c.signal!==turn){
        if(cancelledEarly(a,turn))mark('late'+j.line,'转向灯过早取消',3,6,'操作')
        else mark('turnSignal'+j.line,turn===0?'环岛直行进入前误打灯':(round?'环岛':'路口')+'未打'+(turn>0?'右灯':'左灯'),4)
      }
      else if(turn!==0&&!signalled(c,turn,when))mark('late'+j.line,'转向灯开启不足 3 秒',3)
      if(!demo&&!round&&!v.checkedTurn(turn,j.line)){
        const hint=turn<0?'左转前未记录到左后盲区检查（轻点 J）':'右转前未记录到右后盲区检查（轻点 L）'
        mark('exam-look'+j.line,hint,3,6,'操作')
      }
      log(a,'junction',round?'进入环岛 · 第 '+j.turn+' 出口':j.kind==='stop'?'STOP 路口右转':'让行路口左转')
    }
    if(round&&turn!==-1&&s>=j.line&&front<j.change){
      if(c.signal===-1)mark('earlylamp'+j.line,'出环岛过早打左灯，尚未经过前一出口',3,120)
      else if(turn===1&&s>j.first&&c.signal!==1)mark('earlylamp'+j.line,'环岛右转过早关闭右灯',3,120)
    }
    if(prev<j.leave&&s>=j.leave){
      if(round&&c.signal===-1&&!signalled(c,-1,crossingTime(a.time,dt,prev,s,j.leave))){
        mark('exit'+j.line,'出环岛左灯不足 3 秒（模拟加练）',3,6,'操作')
      }else if(round&&c.signal!==-1){
        const early=cancelledEarly(a,-1,0,j.line)
        mark('exit'+j.line,early?'出环岛时左灯过早取消':'出环岛时未打左灯',3,6,early?'操作':'关键')
      }
      c.signal=0
    }
    if(Math.abs(a.loc.err)>3.48&&s>j.line-6&&s<j.leave+12)a.impact('偏离路口指定方向')
  }
  assessTurn(a,prev,dt,demo)
  if(a.hit||a.failed)return
  for(const q of r.crossings){
    if(s<q.at-82||s>q.at+12)continue
    if(t.walker&&Math.hypot(t.walker.x-c.x,t.walker.z-c.z)<2.27){a.impact('与行人发生碰撞');return}
    if(front>=q.at-2&&prev+2.12<q.at-2&&t.cross){
      if(r.exam&&t.walker?.waiting)mark('walkWait'+q.at,'没有让在斑马线旁等候的行人先行',0,8,'关键')
      else fatal('walk'+q.at,'未让斑马线上的行人先行')
    }
    if(s>q.at-3&&s<q.at+3&&Math.abs(c.v)<.05)mark('walkStop','停车阻塞人行横道',6,120)
    if(prev<q.at&&s>=q.at)log(a,'walk','通过斑马线')
  }
  for(const zone of r.passes){
    if(zone.change)continue
    const open=s>zone.a+zone.taper+40&&s<zone.b-zone.taper-45
    const clear=t.front>100&&!a.rear?.passing
    a.sustain('keepLeft',open&&clear&&d> -3.26&&d<0&&c.v>3,dt,4.25,'无超车需要时长时间占用右侧车道',4)
  }
  const p=r.change
  if(p&&s>=p.a-35&&s<=p.b){
    const u=a.manoeuvre
    u.changeSince??=a.time-dt
    if(s>=p.a+85&&s<p.a+132&&d< -3.6){u.startedLeft=true;u.inLeftSince??=a.time-dt}
    if(s>=p.a+132&&!u.changed&&(u.shift||d> -5.15))u.changeAt??=a.time-dt
    if(s>=p.a+132&&d> -3.6&&!u.changed){
      u.changed=true
      if(!u.startedLeft)mark('changeLane','没有先进入左侧车道',5)
      if(c.signal!==1){
        const early=cancelledEarly(a,1,0,p.a+85)
        mark('changeSignal',early?'向右变道前右灯过早取消':'向右变道前未打右灯',4,6,early?'操作':'关键')
      }
      else if(!signalled(c,1,u.changeAt??a.time))mark('lateChange','变道前右灯不足 3 秒',3,6,'操作')
      const missed=moveObservation(v,a.time,{since:u.changeSince,afterTraffic:u.inLeftSince})
      if(!demo&&missed)mark('changeCheck','变道前'+missed.text,5,6,missed.severity)
      log(a,'change','驶入右侧同向车道')
    }
    if(s>p.a+290&&s<p.b-70&&d< -3.36)a.impact('驶入锥桶封闭车道')
    if(d> -2.5&&u.changed)c.signal=0
  }
  if(r.rail&&prev<r.rail.at+7&&s>=r.rail.at+7)log(a,'rail','通过铁路道口')
  if(r.stockAt&&prev<r.stockAt+8&&s>=r.stockAt+8)log(a,'stock','经过牧场通道')
  for(const b of r.bridges)if(prev<b.b+21&&s>=b.b+21)log(a,'bridge',b.yield?'通过红圈单车道桥':'通过蓝牌单车道桥')
  if(r.bay&&prev<r.bay.center+48&&s>=r.bay.center+48)log(a,'bay','完成窄路错车')
}

export function plannedDrive(a,aim,target){
  const {r,loc:{s},traffic:t}=a
  let signal=0
  for(const j of r.junctions){
    if(s<j.line-125||s>j.leave+6)continue
    const round=j.kind==='round',turn=round?j.turn-2:j.turn
    if(s>j.line-62&&s<j.leave)signal=round&&s>=j.change?-1:turn
    aim(j.line-10,3.7)
    if(s>j.line-12)target=Math.min(target,round?4.2:3.5)
    if((round?t.circle:t.cross||j.kind==='stop'&&!a.junctionState[j.line]?.stopped)&&s<j.line)aim(j.line-3.55,0)
  }
  for(const q of r.crossings){
    if(s>=q.at-82&&s<q.at&&t.cross)aim(q.at-5.62,0)
  }
  const u=planTurn(a,aim,target)
  if(u)return {signal:u.signal,target:Math.min(u.target,target)}
  if(r.change&&s>r.change.a+139&&s<r.change.a+243)signal=1
  return {signal,target}
}
