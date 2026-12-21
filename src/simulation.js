import {clamp,mix,wrap,step,PI,circle} from './roads.js'
import {Traffic,touching,clearOfCamper} from './traffic.js'
import {Follower,RearReview} from './following.js'
import {mirrorPose} from './driver-view.js'
import {DriverControls,guidedChange,changePath} from './controls.js'
import {observeStop,stopMiss,stopHint,stopGap} from './stopping.js'
import {signalled,crossingTime} from './timing.js'
import {examSettings} from './exam.js'
import {assistedParking,cancelParkingAid} from './park-assist.js'
import {rate,assessDrive,plannedDrive} from './assessment.js'
import {beginParking,parkingTick,parkingDriver} from './parking.js'
const ease=(x,y,k,dt)=>mix(x,y,1-Math.exp(-k*dt))
const remaining=(line,front)=>{
  const d=line-front
  if(d>100||d<=0)return ''
  return ' · '+(d<5?d.toFixed(1):Math.ceil(d))+' m'
}
export const blankInput=()=>({gas:0,brake:0,steer:0,hand:false,look:0})

export class Simulation{
  constructor(r,start=0,end=r.length,rearMode=0,examConfig){
    this.examConfig=r.exam?examSettings(examConfig):null
    this.rearMode=r.rearMode??rearMode
    this.goal=clamp(end,start,r.length)
    this.finishNav={s:this.goal,icon:'finish',text:'本段终点',note:'完成练习'}
    this.r=r;this.time=0;this.points=100;this.reports=[];this.observations=[];this.log=[];this.fired={};this.hold={}
    this.start=start;this.maxS=start;this.distance=0;this.finished=false;this.resets=0
    this.spawn(start)
  }
  spawn(s){
    const r=this.r,startD=s===0?r.startD:undefined,p=r.at(s,startD)
    const q=r.at(s+1,startD)
    this.parking=r.atPark?.(s)?beginParking(r.atPark(s),this.time):null
    this.junctionState={};this.manoeuvre={};this.sideRoad=null
    this.car={x:p.x,z:p.z,h:Math.atan2(q.x-p.x,p.z-q.z),parked:startD!=null,v:0,wheel:0,a:0,y:p.y,gear:1,signal:0,turnTime:0,look:0,pitchOffset:0,tilt:0,roll:0,grade:p.grade,reverseLook:false}
    this.loc=r.nearest(p.x,p.z,s)
    this.traffic=new Traffic(r,s)
    this.rear=new Follower(r,s,this.rearMode)
    this.review=new RearReview();this.controls=new DriverControls()
    this.crossed=false;this.stopped=false;this.hit=null;this.hold={};this.warn=null;this.message=null
    this.stopTime=0
    this.slowClock=0;this.brakeLights=false
  }
  setRear(mode){
    if(this.r.rearMode!=null||this.rearMode===mode)return
    this.rearMode=mode
    if(this.rear.enabled&&mode!==3)this.rear.mode=this.rearMode
    else{
      this.rear=new Follower(this.r,this.loc.s,this.rearMode)
      this.review.clearTraffic()
      if(this.rear.enabled&&this.car.v>0){
        this.rear.v=this.car.v
        this.rear.s-=this.car.v*(mode===2?.58:1.77)
        this.rear.position()
        this.rear.gap=this.loc.s-this.rear.s-4.22
      }
    }
  }
  reset(){
    const r=this.r,s=this.loc.s
    let k=Math.max(this.start,Math.floor((s-8)/50)*50)
    for(let b of r.bridges)if(s>=b.a-52&&s<=b.b+75)k=b.a-133
    if(r.farm&&s>890&&s<1050)k=843
    if(r.tunnel&&s>r.tunnel.line-80&&s<r.tunnel.a+70)k=r.tunnel.line-140
    if(r.rail&&s>r.rail.line-78&&s<r.rail.at+59)k=r.rail.line-137
    if(r.airport){
      if(s<117)k=this.start
      else if(s>r.marks.light-50&&s<r.marks.light+50)k=r.marks.light-94
    }else if(r.town){
      for(let p of [r.marks.stop,r.marks.enter,r.marks.left])if(s>p-46&&s<p+105)k=p-82
    }
    if(r.variant)k=this.start
    if(r.silent){
      const hazard=r.feature(s)
      k=Math.max(0,Math.floor((s-22)/30)*30)
      if(hazard&&['bridge','round','give','stop','bay','cross','parking','change','stock','rail'].includes(hazard.type))k=hazard.lo
      if(!this.hit)this.mark('reset','使用道路救援复位',5,1)
    }
    this.spawn(Math.max(this.start,k))
    this.resets++
    this.notify('已回到安全起点',2)
  }
  notify(text,t=2.5){if(this.r.silent)return;this.message={text,end:this.time+t}}
  toggleSignal(v){
    const c=this.car
    if(c.signal)c.cancelled={side:c.signal,time:this.time,s:this.loc.s}
    c.signal=c.signal===v?0:v;c.turnTime=this.time
  }
  reverse(){
    let c=this.car
    if(Math.abs(c.v)>.18){this.notify('请先刹停，再切换挡位');return}
    cancelParkingAid(this)
    c.v=0;c.gear=-c.gear
    this.notify(c.gear===1?'D 挡 · 前进':'R 挡 · 注意后方，轻踩油门倒车')
  }
  mark(key,text,lose,cool=6,tier){
    if(this.time<(this.fired[key]??-1)||this.failed)return
    const event={s:Math.round(Math.max(0,this.loc.s)),time:this.time,key,text,lose}
    if(rate(this,event,tier)===false)return
    this.fired[key]=this.time+cool
    this.reports.push(event)
    if(!this.r.exam){
      this.points=Math.max(0,this.points-lose)
      this.notify('−'+lose+' 分  ·  '+text,3)
    }
    return event
  }
  hazard(text,red=false){if(this.r.silent)return;if(!this.warn||red&&!this.warn.red)this.warn={text,red}}
  sustain(key,cond,dt,duration,text,lose){
    this.hold[key]=cond?(this.hold[key]||0)+dt:0
    if(this.hold[key]>duration){
      this.mark(key,text,lose,10);this.hold[key]=0
    }
  }
  impact(reason){
    if(this.hit)return
    this.mark('crash',reason,18,0)
    this.car.v=0;this.hit=reason
  }
  roof(){
    const g=this.r.tunnel
    return !!g&&this.loc.s>g.a-9&&this.loc.s<g.b+9
  }
  nav(){
    const s=this.loc.s
    const ev=this.r.nav.find(e=>e.s>=s-3)
    return ev&&ev.s<=this.goal?ev:this.finishNav
  }
  navDistance(event){
    const bar=this.r.stopBar
    if(bar&&event.icon==='turnR')return Math.max(0,stopGap(this.car,bar))
    return Math.max(0,event.s-this.loc.s)
  }
  // Pure pursuit provides steering assistance and a deterministic demonstration driver.
  pursuit(look,keepLane=false){
    const {r,car:c,loc:{s,d}}=this,target=s+look,zone=r.change
    // The assisted driver chooses when to start changing lanes.
    const divided=keepLane&&r.exam&&zone&&s>=zone.a+85&&s<zone.b
    const shift=this.manoeuvre.shift
    const lane=divided?(shift?changePath(shift,target):d> -3.6?-1.8:-1.8-r.extraLane(target)):undefined
    const p=r.at(target,lane)
    const dx=p.x-c.x,dz=p.z-c.z
    const x=dx*Math.cos(c.h)+dz*Math.sin(c.h)
    return Math.atan2(2*2.72*x,Math.max(2,dx*dx+dz*dz))
  }
  demoDriver(wet){
    const {r,car:c,traffic:t,loc:{s}}=this
    let target=Math.max(3,r.limit(s)/3.6*(wet?.69:.81))
    let decel=wet?2.1:2.85,signal=0
    const aim=(where,goal)=>{if(where>s-3)target=Math.min(target,Math.sqrt(goal*goal+2*decel*Math.max(0,where-s)))}
    if(r.rearMode!=null)decel=wet?1.46:1.95
    for(let [k,n] of r.limits)aim(k-4,n/3.6*.84)
    for(let k=0;k<100;k+=4){
      const rot=Math.abs(wrap(r.get(s+k+3).h-r.get(s+k-3).h))/6
      aim(s+k,Math.sqrt((wet?2.2:2.9)/Math.max(rot,.0001)))
    }
    if(t.front<130)target=Math.min(target,Math.max(0,t.frontV+(t.front-4-t.frontV*2)*.42))
    for(const st of t.bridgeStates){
      const {a,b}=st.b
      if(s<b+26){
        aim(a-35,8)
        if(s>a-46)target=Math.min(target,7.5)
        if(st.blocked&&s<a-20)aim(a-28,0)
      }
    }
    if(r.tunnel){
      const {a,b,line}=r.tunnel
      if(s<line-2.1&&t.light!==2)aim(line-3.95,0)
      if(s>line-38&&s<b+45)target=Math.min(target,wet?7.4:8.95)
    }
    if(r.stockAt&&t.stock&&s<r.stockAt)aim(r.stockAt-12,0)
    if(r.rail&&t.railClosed&&s<r.rail.line)aim(r.rail.line-4.05,0)
    if(r.farm){
      if(s>365)target=Math.min(target,wet?6.2:8.25)
      if(t.stock&&s<964)aim(956,0)
    }
    if(r.bay&&s>=r.bay.a-115&&s<=r.bay.b+40){
      const {center}=r.bay
      target=Math.min(target,wet?5.2:6.2)
      if(s>center-37&&s<center+37)target=Math.min(target,4.15)
      const hold=center-(r.bay.side>0?29:0)
      if(t.bayBlocked&&s<hold+3)aim(hold,0)
    }
    if(r.airport){
      const {exit,light}=r.marks
      if(s>exit-30&&s<exit+12)signal=-1
      if(s<exit+13){
        aim(exit-9,3.3)
        if(s>exit-10)target=Math.min(target,3.3)
        if(t.cross&&s<exit)aim(exit-4,0)
      }
      if(s<light&&t.light!==2)aim(light-3.8,0)
    }else if(r.town){
      const {stop,enter,leave,left}=r.marks
      if(s>stop-46&&s<stop+12)signal=1
      if(s>enter-56&&s<leave){
        if(r.roundExit===1||s>=r.marks.change)signal=-1
        else if(r.roundExit===3)signal=1
      }
      if(s>left-48&&s<left+10)signal=-1
      if(s<stop+16){
        aim(stop-10,3.7)
        if(s>stop-12)target=Math.min(target,3.7)
        if(s<stop&&(!this.stopped||t.cross))aim(stop-3.1,0)
      }
      if(s<leave+5){
        aim(enter-12,4.6)
        if(s>enter-13)target=Math.min(target,4.6)
        if(t.circle&&s<enter)aim(enter-3.4,0)
      }
      if(s<left+17){
        aim(left-9,3.6)
        if(s>left-10)target=Math.min(target,3.6)
      }
    }
    if(r.journey){
      const plan=plannedDrive(this,aim,target)
      target=Math.min(target,plan.target);signal=plan.signal
    }
    if(c.signal!==signal)this.toggleSignal(signal)
    return {gas:clamp((target-c.v)*.98+.145,0,1),brake:clamp((c.v-target)*.75+(target===0?.60:0),0,1),steer:0,look:0}
  }
  tick(dt,input,opts){
    if(this.hit||this.finished||this.failed)return
    this.time+=dt
    const wet=opts.weather===2&&!this.roof(),demo=opts.demo,assist=opts.assist
    const r=this.r,c=this.car,loc=this.loc
    this.traffic.tick(dt,loc.s,this.time,this)
    const pArea=r.atPark?.(loc.s)
    if(pArea&&this.parking?.zone!==pArea)this.parking=beginParking(pArea,this.time)
    const parking=!!pArea&&!this.parking?.finished
    if(demo){
      if(parking)input=parkingDriver(this,this.parking)
      else{input=this.demoDriver(wet);c.gear=1}
    }else{
      input=this.controls.sample(input,dt,Math.abs(c.v))
      if(parking&&opts.parkingAid)input=assistedParking(this,input,dt)
    }
    if(input.gas>.01&&!input.hand)c.parked=false
    this.review.beforeMotion(this,input,demo)
    const {gas,brake,hand,look}=input
    const speed=Math.abs(c.v),reverse=c.gear<0
    let off=!r.town&&Math.abs(loc.d)>r.edge(loc.s,loc.d)+.22
    const maxSteer=.60/(1+.017*speed*speed)+.014
    const changing=!demo&&guidedChange(this,input.steer,assist,dt)
    const steer=changing?0:demo?input.steer:this.controls.steeringAxis(input.steer,speed,parking)
    const pp=this.pursuit(clamp(2.95+speed*.59,3.2,16),!demo&&assist>0)
    let desired=steer*maxSteer
    if(input.parking)desired=clamp(input.wheel,-maxSteer,maxSteer)
    else if(!reverse&&(assist||demo)&&(!parking||demo)){
      const factor=demo||assist===2?1:.54
      let guidance=clamp(pp,-maxSteer,maxSteer)
      if(!demo&&assist===1){
        // Small corrections only. A sharp corner or an urban turn still needs driver input.
        guidance=clamp(guidance,-.034,.034)
        // Avoid yanking the wheel back if the driver has turned well away from the road.
        guidance*=1-step(.6,1.35,Math.abs(wrap(c.h-loc.p.h)))
      }
      desired=demo?guidance:mix(desired,guidance,factor*(1-Math.abs(steer)*.86))
    }
    c.wheel=ease(c.wheel,desired,demo||input.parkingAid?11:Math.abs(steer)>.02?4.4:7.5,dt)
    const loose=r.gravel(loc.s),rolling=speed>0?(loose?.59:.265):0
    let accel=gas*(reverse?2.25:3.65/(1+speed*.018))-rolling-.0038*speed*speed-(off?1.65:0)-9.81*loc.p.grade*c.gear
    if(!gas&&speed<.22||speed<.1&&brake>.1)accel=Math.min(accel,0)
    accel-=hand?(loose?5:9):brake*(loose?(wet?3.46:4.54):wet?5.1:7.85)
    // A crawl request is a throttle limiter, not an instant high-speed brake.
    if(input.creep&&gas&&speed>1.2)accel=Math.min(accel,Math.max(-.75,(1.2-speed)*3.8))
    const old=c.v
    c.previousSpeed=old
    c.v=c.parked?0:c.gear*clamp(speed+accel*dt,0,reverse?4.4:37.5)
    c.a=ease(c.a,(c.v-old)/dt,6,dt)
    const yaw=c.v*Math.tan(c.wheel)/2.72
    const grip=(loose?(wet?2.82:3.32):wet?4.45:7.45)/(speed+.01)
    const turn=clamp(yaw,-grip,grip)
    c.h=wrap(c.h+turn*dt)
    c.x+=Math.sin(c.h)*c.v*dt;c.z-=Math.cos(c.h)*c.v*dt
    this.distance+=Math.abs(c.v)*dt
    c.tilt=ease(c.tilt,clamp(c.a,-6,4)*.0038,5,dt)
    c.roll=ease(c.roll,-clamp(turn*c.v,-7,7)*.005,6,dt)
    const view=this.review.focus==null?null:mirrorPose(this.review.focus,opts.seat)
    c.look=ease(c.look,view?.yaw??(look||0),Math.abs(look)>1.25||Math.abs(c.look)>1.2?13:9,dt)
    c.pitchOffset=ease(c.pitchOffset,view?.pitchOffset??0,9,dt)
    this.loc=r.nearest(c.x,c.z,loc.s)
    const {s,p}=this.loc
    c.grade=ease(c.grade,(r.get(s+3).y-r.get(s-3).y)/6,9,dt)
    c.y=p.y
    this.maxS=Math.max(s,this.maxS)
    if(c.signal&&this.time-c.turnTime>16&&speed>5&&!r.town&&!r.journey)c.signal=0
    this.warn=null
    if(this.message&&this.time>this.message.end)this.message=null
    this.brakeLights=!!input.hand||input.brake>.06
    this.rear.tick(dt,this,wet)
    this.review.tick(dt,this,input,demo)
    this.check(dt,loc.s,wet,yaw,grip,demo)
    if(!this.hit&&parking)parkingTick(this,dt,input,demo,loc.s)
    if(!this.hit&&r.journey)assessDrive(this,dt,loc.s,demo,wet)
    if((s>=this.goal||r.practice&&this.parking?.phase==='done')&&!this.hit&&!this.failed){this.finished=true;c.v=0}
  }
  check(dt,prev,wet,yaw,grip,demo){
    const {r,loc:{s,d,p,err,dist},car:c,traffic:t}=this
    const kph=Math.abs(c.v)*3.6,limit=r.limit(s),laneHalf=r.width(s)/2
    const m=r.marks,b=r.bridge(s,23)
    const special=r.journey?!!(r.atPark(s)||r.atJunction(s)):r.airport?(s>m.exit-10&&s<m.exit+17):r.town&&((s>m.stop-6&&s<m.stop+17)||(s>m.enter-12&&s<m.leave+8)||(s>m.left-8&&s<m.left+15))
    if(kph>limit+1)this.hazard('超过限速，请减速至 '+limit+' km/h',true)
    if(!r.silent)this.sustain('speed',kph>limit+3,dt,1.6,'超过该路段限速',5)
    if(s< -9)this.impact('已超出练习起点')
    if(t.front<Math.max(5,Math.abs(c.v)*(wet?4:2)+4)&&kph>8)this.hazard(wet?'雨天请留出更长跟车距离':'跟车过近，请松油减速',true)
    if(Math.abs(yaw)>grip*1.03&&kph>20)this.hazard('弯中抓地不足，请平稳减速',true)
    const tube=r.tunnel&&s>r.tunnel.line&&s<r.tunnel.b+40
    const narrow=r.bay&&r.neck(s)>.12
    let wrong=!b&&!tube&&!special&&!narrow&&d>=(r.outer?5.4:r.town?1.8:0)
    let verge=b||tube?Math.abs(d)>r.width(s)-.98:err< -1.04
    if(narrow||r.double||r.extraLane?.(s)>.2)verge=false
    if(r.journey&&!special&&r.extraLane(s)>.4&&d<0)wrong=false
    if(wrong)this.hazard('驶入对向车道！请安全返回左侧',true)
    else if(!special&&!b&&!tube&&!narrow&&!r.double&&!r.extraLane?.(s)&&err>.98)this.hazard('靠近中线，向左微调')
    else if(verge&&!special)this.hazard(b?'注意桥宽，保持在桥面中间':tube?'注意隧道宽度，请居中行驶':'靠近左侧路肩，向右微调')
    this.sustain('wrong',wrong,dt,.55,'驶入对向车道',10)
    this.sustain('verge',verge&&!special,dt,1.7,'偏离车道',4)
    if(Math.abs(wrap(c.h-p.h))>1.55&&c.v>0)this.hazard('方向偏离路线，按 R 回到本段起点',true)
    if((!r.town&&Math.abs(d)>r.edge(s,d)+1.3)||r.journey&&dist>7.8||(r.town&&(Math.abs(err)>5.5||dist>6||err< (r.double&&!r.outer?-5.12:-2.55)&&!special)))this.impact('驶离练习道路')
    if(r.town&&!r.airport&&Math.hypot(c.x-circle.x,c.z-circle.z)<circle.inner+.88)this.impact('碰到环岛中央安全岛')
    const yawError=c.h-p.h
    const sideReach=.89*Math.abs(Math.cos(yawError))+2.12*Math.abs(Math.sin(yawError))
    for(const q of r.rails)if(s>=q.lo&&s<=q.hi&&d*q.side+sideReach>=q.offset-.045)this.impact('碰到路侧护栏')
    for(const car of t.cars)if(touching(c,car))this.impact('与车辆发生碰撞')
    if(!this.hit&&this.rear.enabled&&this.rear.offLane&&touching(c,this.rear))this.impact('与侧方车辆发生碰撞')
    if(!this.hit&&this.rear.enabled&&!this.rear.offLane&&touching(c,this.rear)){
      const reverse=c.v<-.06
      this.review.impact(this,reverse)
      if(reverse)this.impact('倒车时碰到后车')
      else{
        this.hit='被后车追尾'
        this.log.push({s:Math.round(s),time:this.time,kind:'rearEnd',text:'被后车追尾，未因被撞额外扣分'})
        if(r.exam)this.failed='被后车追尾，本次考试中断'
        c.v=0
      }
    }
    for(const {b:g,blocked} of t.bridgeStates){
      const line=g.a-23,front=s+2.15
      if(s>g.a-145&&s<line){
        const enoughRoom=line-front>Math.max(48,c.v*c.v/(wet?3.6:5.1)+c.v*1.5+12)
        if(blocked&&enoughRoom&&!demo&&!this.review.brakeObservation(this).seen)
          this.hazard((g.yield?'红圈让行':'桥上有车')+' · 提前收油，按 X 看后车，准备停车')
        else if(blocked)this.hazard((g.yield?'对向车优先，请在白线前等候':'桥上有车，等它驶离再过桥')+remaining(line,front),true)
        else if(line-front<26)this.hazard('桥面已空，确认对向安全后居中通过')
        else this.hazard(g.yield?'红圈让行，检查对向及桥面':'我方优先，先检查桥面是否空出')
      }
      if(prev+2.15<line&&front>=line&&blocked)this.mark('bridge'+g.a,'桥面未清空时进入单车道',12,30)
      if(s>=line&&s<g.b+22){
        if(blocked)this.hazard('桥上有来车，请停车避让',true)
        else if(s>g.b)this.hazard('驶离桥面，回到左侧车道')
        else this.hazard('单车道桥 · 减速居中通过')
        if(Math.abs(d)+sideReach>r.width(s)+.12)this.impact('碰到单车道桥护栏')
      }
      if(prev<g.b+23&&s>=g.b+23)this.notify('已通过单车道桥，继续靠左',2)
    }
    if(r.tunnel){
      const {a,b,line}=r.tunnel
      if(s>line-125&&s+2.15<line){
        if(t.light===0)this.hazard('隧道红灯，白线前停车'+remaining(line,s+2.15),true)
        else if(t.light===1)this.hazard('黄灯 · 能安全停车就停车',true)
        else this.hazard('绿灯 · 检查车道后驶入，近光灯自动开启')
      }
      if(prev+2.15<line&&s+2.15>=line&&t.light===0)this.impact('在隧道口闯红灯')
      if(s>=a-20&&s<a+32)this.hazard('已开近光灯 · 隧道内下坡，保持车距')
      if(s>=a&&s<=b&&Math.abs(d)+sideReach>3.08)this.impact('碰到隧道侧壁')
      if(s>b-61&&s<b+39)this.hazard('前方出口，留意明暗变化并回到左侧车道')
    }
    if(r.stockAt&&t.stock&&s>r.stockAt-7&&s<=r.stockAt+3)this.impact('靠近正在通过的羊群')
    if(r.rail){
      const {at,line}=r.rail
      if(s>line-153&&s+2.15<line){
        if(t.railClosed)this.hazard('铁路红灯闪烁，请在白线前停车'+remaining(line,s+2.15),true)
        else if(t.clocks.rail!=null)this.hazard('栏杆已升起，观察两侧和出口后再通过')
        else this.hazard('前方铁路道口，注意红灯和栏杆')
      }
      if(t.railClosed&&s+2.15>=line&&s<at+7)this.impact('铁路道口未解除警示就越过白线')
      if(s>line&&s<at+8)this.hazard('平稳驶离铁轨，不要停在道口')
    }
    if(r.bay&&s>=r.bay.a-156&&s<=r.bay.b+66){
      const mid=r.bay.center
      if(narrow&&(d+sideReach>r.edge(s,1)+.36||d-sideReach< -r.edge(s,-1)-.36))this.impact('驶离窄路路面')
      if(r.bay.side>0){
        if(t.bayBlocked){
          if(s<mid-55)this.hazard('右侧有避车湾，减速等房车驶入')
          else this.hazard('前方通道尚未让出，先停车等候',true)
          // Give the driver room to stop. Crossing an invisible distance
          // threshold is not a collision. Physical contact is checked above.
          if(prev<mid&&s>=mid)this.mark('bayWait','未等房车让出通道就通过避车湾',6,120)
        }else if(s<mid+16){
          this.hazard('房车已停稳，观察后靠左低速通过')
          this.sustain('baySpeed',kph>21&&s>mid-18,dt,.32,'窄路错车时车速过快',4)
        }else if(s<mid+47)this.hazard('已错车，留意后方，继续靠左')
      }else if(t.bayBlocked){
        if(s<mid-32)this.hazard('前方窄路有来车，请驶入左侧避车湾')
        else if(t.bayReady)this.hazard('保持停车，等房车完全通过',true)
        else if(clearOfCamper(this))this.hazard(Math.abs(c.v)<.04?'已经停稳，等待房车通过':'已进入避车湾，轻刹停稳让行',true)
        else if(s<mid-12)this.hazard('缓慢驶入左侧加宽处，给房车留出空间')
        else if(s<mid+16)this.hazard('向左进入避车湾，摆正车身停稳',true)
        else this.hazard('已错过避车湾，先停稳 · 按 R 可重试',true)
        if(!t.bayReady&&prev<mid+22&&s>=mid+22)this.mark('bayMiss','没有在左侧避车湾让行',6,120)
        if(t.bayReady&&c.v>.5&&!clearOfCamper(this)&&t.van.s>s-8)
          this.mark('bayEarly','房车尚未通过就驶出避车湾',6,120)
      }else if(s<mid+34)this.hazard('已错车，观察后缓慢驶离避车湾')
    }
    if(r.rearMode!=null){
      if(s<67)this.hazard('前方限速将降到 30 · 练习提前减速')
      else if(s<132)this.hazard(demo?'示范 · 观察后视镜，提前收油':(this.review.brakeObservation(this).seen?'已看镜':'X 查看后车')+' · 提前收油，B 轻刹')
      else if(s<208)this.hazard('限速即将降到 30 km/h'+remaining(208,s))
      else if(s<229&&!this.review.lastStop&&!demo)this.hazard('观察后车，保持平稳')
    }
    if(r.farm){
      if(s>305&&s<398)this.hazard('前方碎石路，请平稳减速')
      if(r.gravel(s)&&kph>35)this.hazard('碎石路抓地较弱，减速靠左')
      if(t.stock&&s<969){
        this.hazard('前方牧群横穿，减速等候，避免鸣笛',true)
        if(s>961)this.impact('离牧群太近，请在远处等候')
      }
      if(t.clocks.stock&&this.time-t.clocks.stock>18.85&&s<966)this.hazard('道路已清空，观察后缓慢起步')
    }
    if(r.airport)this.airportChecks(prev,dt)
    else if(r.town)this.townChecks(prev,dt)
    if(!this.warn){
      const e=this.nav(),dist=e.s-s
      if(e.icon==='limit'&&dist<140&&e.speed<limit)this.hazard('前方限速 '+e.speed+' km/h，请提前减速')
      else if(e.icon.startsWith('bend')&&dist<95&&kph>e.speed+2)this.hazard('前方弯道，建议 '+e.speed+' km/h')
      else if(c.gear<0&&!(r.atPark?.(s)&&!this.parking?.finished))this.hazard('倒车中 · 确认后方安全')
    }
  }
  airportChecks(prev,dt){
    const {loc:{s},car:c,r:{marks:m},traffic:t}=this
    const before=prev+2.15,front=s+2.15
    if(s>m.exit-45&&s<m.exit+10){
      if(t.cross&&s<m.exit)this.hazard('有行人或来车，请在出口前等候'+remaining(m.exit,front),true)
      else if(c.signal!==-1)this.hazard('按 Q 打左灯，留意人行道和主路')
      else if(!this.review.checkedTurn(-1,m.exit))this.hazard('左灯已开 · 观察人行道和主路，按 J 查左后盲区')
      else this.hazard('再看两侧，安全时左转驶入左车道')
      if(before<m.exit&&front>=m.exit){
        if(t.cross)this.mark('parking','驶出停车场时未充分让行',12)
        if(!signalled(c,-1,crossingTime(this.time,dt,before,front,m.exit)))this.mark('departure','驶出前未提前 3 秒打左灯',3)
      }
      if(t.walker&&Math.abs(c.x-t.walker.x)<1.42&&Math.abs(c.z-t.walker.z)<2.94)this.impact('未给人行道上的行人留出空间')
    }
    if(prev<m.exit+11&&s>=m.exit+11)c.signal=0
    if(s>m.light-95&&s<m.light+4){
      if(t.light===0&&front<m.light)this.hazard('红灯 · 在白线前停车'+remaining(m.light,front),true)
      if(t.light===1&&front<m.light)this.hazard('黄灯 · 能安全停车就停车',true)
      if(t.light===2)this.hazard('绿灯 · 确认路口安全后直行')
      if(before<m.light&&front>=m.light&&t.light===0)this.mark('red','红灯时越过停止线',15)
    }
  }
  townChecks(prev,dt){
    const {r:{marks:m},traffic:t,loc:{s},car:c}=this
    const front=s+2.14
    if(s>m.stop-76&&s<m.stop+12){
      const state=this.junctionState[m.stop]??={waited:0}
      const crossed=observeStop(this,state,this.r.stopBar,dt,prev)
      this.stopped=!!state.stopped;this.stopTime=state.waited
      stopHint(state,this)
      if(crossed){
        if(!state.stopped)this.mark('stop',stopMiss(state),10)
        if(t.cross)this.mark('cross','右转未让主路来车',10)
        if(!signalled(c,1,state.crossedAt))this.mark('right','右转前未提前 3 秒打右灯',3)
      }
    }
    if(s>m.enter-100&&s<m.leave){
      const turn=this.r.roundExit===1?-1:this.r.roundExit===3?1:0
      const text=turn===-1?(this.r.outer?'左侧车道进外圈 · 打左灯走第一出口':'左转走第一出口，提前打左灯'):turn===1?(this.r.double?'右侧车道进内圈 · 打右灯走第三出口':'打右灯 · 右转走第三出口'):'直行入环岛不打灯 · 让右侧来车先行'
      if(this.r.double&&s>m.enter-50){
        this.sustain('lane',Math.abs(this.loc.err)>1.78,dt,.38,this.r.outer?'偏离环岛左转车道':'偏离环岛右转车道',5)
        if(Math.abs(this.loc.err)>1.78)this.hazard(this.r.outer?'按箭头走左转车道，留意右侧车辆':'按路面箭头走右转车道，注意旁车',true)
      }
      if(s<m.enter){
        this.hazard(t.circle?'右侧有车进入环岛，请让行'+remaining(m.enter,front):text,t.circle)
        if(front>=m.enter&&prev+2.14<m.enter){
          if(t.circle)this.mark('enter','入环岛未让右侧来车',10)
          if(c.signal!==turn)this.mark('enterlamp',turn===-1?'左转入环岛前未打左灯':turn===1?'右转入环岛前未打右灯':'直行进入环岛前不需打灯',3)
          else if(turn&&!signalled(c,turn,crossingTime(this.time,dt,prev+2.14,front,m.enter)))this.mark('enterlamp','进环岛前转向灯不足 3 秒',3)
        }
      }else if(s<m.change){
        if(front<m.change&&c.signal===-1)this.mark('earlylamp','出环岛过早打左灯，尚未经过前一出口',3,120)
        if(turn===1){
          this.hazard('保持右灯，过第二出口时换左灯')
          if(s>=m.firstExit&&front<m.change&&c.signal===0)this.mark('earlylamp','右转时过早关闭右灯',3,120)
        }else this.hazard('顺时针行驶，经过第一出口后打左灯')
      }else{
        this.hazard(turn===-1?'保持左灯，从第一出口驶出':turn===1?'改打左灯，从第三出口驶出':'打左灯，从第二出口驶出')
      }
    }
    if(prev<m.leave&&s>=m.leave&&!signalled(c,-1,crossingTime(this.time,dt,prev,s,m.leave)))
      this.mark('exit',c.signal===-1?'出环岛左灯不足 3 秒（模拟加练）':'出环岛前未打左灯',3)
    if(this.r.double&&s>=m.leave&&s<m.leave+31){
      this.hazard(this.r.outer?'沿左侧车道驶出，留意右侧车辆':'沿本车道驶出，注意左侧车辆')
      this.sustain('lane',Math.abs(this.loc.err)>1.78,dt,.38,this.r.outer?'偏离环岛左转车道':'偏离环岛右转车道',5)
    }
    if(s>m.left-68&&s<m.left+11)this.hazard(c.signal!==-1?'按 Q 打左灯，观察左侧行人':this.review.checkedTurn(-1,m.left)?'观察行人，确认安全后左转':'观察行人，按 J 查左后盲区，确认安全再转')
    if(prev<m.left&&s>=m.left&&!signalled(c,-1,crossingTime(this.time,dt,prev,s,m.left)))this.mark('left','左转前未提前 3 秒打左灯',3)
    for(const k of [m.stop+13,m.leave+2,m.left+12])if(prev<k&&s>=k)c.signal=0
  }
}
