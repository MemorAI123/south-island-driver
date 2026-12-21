import {PI,clamp,step,random,offset} from './roads.js'
import {turnTraffic} from './uturn.js'

function place(car,p,back=false){
  car.x=p.x;car.z=p.z;car.y=p.y;car.h=p.h+(back?PI:0);car.grade=(p.grade||0)*(back?-1:1)
}
function townCar(c,x,z,h){place(c,{x,z,h,y:12})}
// Is the whole car in the actual widening, with room for the approaching
// camper? The bay tapers, so the two ends can have different clearances.
export function clearOfCamper(driver){
  const {r,loc:{s,d,p},car:c}=driver
  if(!r.bay||r.bay.side>0||r.bayWidth(s)<.1)return false
  const a=c.h-p.h,cs=Math.cos(a),sn=Math.sin(a)
  for(const end of [-2.12,2.12])for(const side of [-.9,.9]){
    const at=s+end*cs-side*sn
    const lateral=d+side*cs+end*sn
    if(lateral< -r.edge(at,-1)-.05||lateral>-.88)return false
  }
  return true
}
export class Traffic{
  constructor(r,s){
    this.r=r;this.cars=[];this.id=0;this.random=random(88+r.seed)
    this.bridgeStates=r.bridges.map(b=>({b,begun:false,blocked:false}))
    this.clocks={};this.cross=false;this.circle=false;this.flock=[];this.light=0;this.walker=null
    this.front=Infinity;this.frontV=0;this.crossLight=2
    this.railClosed=false;this.railArm=0;this.trainPos=-300
    if(r.journey){this.cool=Infinity;return}
    if(r.bay){
      this.bayBlocked=true;this.bayHold=0;this.bayReady=false
      this.van=this.road(r.bay.b+16,-1,0,3)
      return
    }
    if(r.tunnel||r.rail){
      if(r.rail&&s<r.rail.at-270)this.road(s+120,-1,14,3)
      if(r.tunnel&&s>r.tunnel.b+48||r.rail&&s>r.rail.at+15)this.road(s+135,-1,12,4)
      this.cool=4;return
    }
    if(r.town)return
    if(r.farm){
      if(s<650)this.road(s+175,-1,9,4)
      if(s>1050)this.road(s+156,-1,8,3)
    }else if(!r.bridges.length){
      this.road(s+106,-1,16,2)
      this.road(s+275,-1,14,0)
      this.road(s+440,-1,18,4)
      this.road(s+88,1,r.id===0?16:13,1)
    }
    this.cool=4
  }
  car(kind,props={}){
    const c={id:this.id++,kind,brake:false,...props}
    this.cars.push(c)
    return c
  }
  road(s,dir,v,kind,props={}){
    let c=this.car(kind,{s,dir,v,...props})
    place(c,this.r.at(s,dir<0&&this.r.extraLane?.(s)>0?1.8:this.r.lane(s)*dir),dir<0)
    return c
  }
  tick(dt,s,now,driver=null){
    if(this.r.journey)this.cars=this.cars.filter(c=>!c.local)
    else if(this.r.bay){this.bayTick(dt,s,driver);return}
    if(this.r.airport){this.airportTick(s,now);return}
    if(this.r.town){this.townTick(dt,s,now);return}
    if(this.r.farm||this.r.stockAt)this.farmTick(s,now)
    if(this.r.tunnel)this.tunnelTick(s,now)
    if(this.r.rail)this.railTick(s,now)
    this.cool-=dt
    let r=this.r
    if(this.cool<0){
      this.cool=5+this.random()*8
      let dist=s+405
      if((!r.rail||s>r.rail.at+12)&&(!r.tunnel||s>r.tunnel.b+43)&&(!r.farm||s<326||s>1045)&&dist<r.length+90&&(!r.bridges.length||s>r.bridges.at(-1).b+20))
        this.road(dist,-1,r.farm?8:14+this.random()*5,Math.floor(this.random()*6))
    }
    for(let st of this.bridgeStates){
      let b=st.b
      if(!st.begun&&s>b.a-132&&s<b.b+20){
        st.begun=true
        if(s<b.a-26){
          if(b.yield){
            this.road(b.b+12,-1,12,3,{st})
            this.road(b.b+63,-1,12,2,{st})
          }else{
            this.road(b.a+74,-1,10,0,{st})
            this.road(b.b+80,-1,11,4,{st,wait:true})
          }
        }
      }
      st.blocked=false
    }
    this.cars=this.cars.filter(c=>c.s>s-95&&c.s<r.length+125&&c.s<s+700&&!(c.wasRear&&r.journey&&c.s>c.clearAt+91))
    this.front=Infinity
    for(let c of this.cars){
      let v=c.v,b=c.st?.b
      if(c.wait){
        // Blue sign on our side. Release the opposing vehicle only once the
        // last car committed to the narrow section has cleared the far taper.
        const rear=driver?.rear
        const following=rear?.enabled&&rear.s>b.a-75&&rear.s<b.b+27
        if(s>=b.b+27&&!following)c.wait=false
      }
      if(c.wait){
        v=Math.min(c.v,Math.max(0,(c.s-b.b-29)*.9))
        c.brake=v<c.v-.2
      }else c.brake=false
      if(c.wasRear&&r.journey&&c.s>c.clearAt-76){
        const left=c.clearAt-c.s
        c.signal=left> -12?-1:0
        c.flash=Math.floor(now*2.75)%2===0
        v=Math.min(v,Math.sqrt(7.5**2+4.5*Math.max(0,left)))
      }
      if(c.wasRear&&r.journey&&c.s>c.clearAt){
        const turn=r.at(c.clearAt)
        c.s+=v*dt
        const t=c.s-c.clearAt
        const p=offset(turn,-Math.min(t*.58,t*t*.023),t)
        p.h-=Math.min(.52,t*.042)
        place(c,p);continue
      }
      if(!b){
        v=Math.min(v,r.limit(c.s)/3.6*.93)
        for(const [k,,n] of r.bends)if(Math.abs(c.s-k)<62)v=Math.min(v,n/3.6)
        for(const a of this.cars)if(a!==c&&a.dir===c.dir&&(a.s-c.s)*c.dir>0){
          v=Math.min(v,Math.max(0,((a.s-c.s)*c.dir-11)*.85))
        }
      }
      if(!b){
        const before=c.rolling??v
        if(v<before-.06)c.brakingUntil=now+.64
        c.brake=now<(c.brakingUntil??0)
        c.rolling=before+clamp(v-before,-3.45*dt,1.73*dt)
        v=c.rolling
      }
      c.s+=dt*v*c.dir
      if(b&&c.s>b.a-23&&c.s<b.b+(b.yield?80:23))c.st.blocked=true
      if(c.dir===1&&c.s>s){this.front=Math.min(this.front,c.s-s);this.frontV=v}
      place(c,r.at(c.s,c.dir<0&&r.extraLane?.(c.s)>0?1.8:r.lane(c.s)*c.dir),c.dir<0)
    }
    if(r.journey)this.sceneTraffic(dt,s,now,driver)
  }
  sceneTraffic(dt,s,now,sim){
    const r=this.r
    this.cross=false;this.circle=false;this.walker=null
    this.cars=this.cars.filter(c=>!c.local)
    const local=(kind,p,props={})=>{
      const c=this.car(kind,{local:true,...props})
      place(c,p)
      return c
    }
    const elapsed=(key,start)=>{
      if(s>=start&&this.clocks[key]==null)this.clocks[key]=now
      return now-(this.clocks[key]??Infinity)
    }
    turnTraffic(this,r.uturn,s,elapsed,local)
    // On the narrow road avoid sending a second car in behind the camper.
    if(r.bay&&s>=r.bay.a-155&&s<r.bay.b+105){
      if(!this.van){
        this.van=this.road(r.bay.b+16,-1,0,3,{local:true})
        this.bayBlocked=true;this.bayHold=0;this.bayReady=false
      }else if(this.van.s>r.bay.a-86)this.cars.push(this.van)
      this.bayTick(dt,s,sim)
    }
    for(const j of r.junctions){
      if(s<j.line-100||s>j.end+85)continue
      const circle=j.kind==='round'
      const u=elapsed('j'+j.line,j.line-(circle?72:78))
      if(u<0)continue
      const o=j.origin
      if(circle){
        for(let i=0;i<2;i++){
          const age=u-6.65-i*3.72,up=Math.max(0,age-3.8)
          const t=age*6.5+(up<=3?up*up:6*up-9)
          if(t< -86||t>106)continue
          const f=a=>-1.8-10.2*step(25,0,Math.abs(a))
          const p=offset(o,-t,f(t))
          p.h=o.h-Math.PI/2+Math.atan((f(t+.1)-f(t-.1))*5)
          const car=local(i?1:3,p,{v:6.5+Math.min(6,up*2)})
          if(j.turn===1&&t>13){car.dir=1;car.s=j.leave+t-15}
          if(t> -23&&t<11)this.circle=true
        }
      }else{
        for(let side of [-1,1]){
          const d=side*(u-(side===1?6.15:8.85))*10.2
          if(Math.abs(d)>125)continue
          const p=offset(o,d,side*1.8)
          p.h=o.h+Math.PI/2*side
          const car=local(side===1?0:4,p,{v:10.2})
          if(side===j.turn&&d*side>5){car.dir=1;car.s=j.leave+Math.abs(d)-6.37}
          if((j.turn>0||side<0)&&d*side> -41&&d*side<12)this.cross=true
        }
      }
    }
    for(const a of r.crossings){
      if(s<a.at-82||s>a.at+45)continue
      const sec=elapsed('x'+a.at,a.at-77)
      if(sec<0||sec>13.6)continue
      const d=a.side*(6.5-Math.max(0,sec-2.1)*1.25)
      const p=r.at(a.at,d);p.h-=a.side*PI/2
      this.walker={...p,phase:sec*4.7,waiting:Math.abs(d)>3.6&&d*a.side>0}
      this.cross=sec<11
    }
    const zone=sim?.parking
    for(const q of r.park?.parked||[])if(q.s>s-155&&q.s<s+275)local(q.kind,r.at(q.s,q.d),{parked:true,s:q.s,v:0})
    if(zone?.parkedAt!=null&&now-zone.parkedAt<16){
      const t=now-zone.parkedAt,at=zone.stopS-65+11.35*t
      const p=r.at(at,-1.8)
      local(2,p,{merge:true,v:11.35,s:at,dir:1})
      this.mergeGap=s-at
    }else this.mergeGap=Infinity
    for(const g of r.scenic){
      if(g.b-g.a<290||s<g.a-160||s>g.b+56)continue
      const elapsedTime=elapsed('curve'+g.a,g.a-120)
      const at=g.b+50-elapsedTime*14
      if(at>g.a-65&&at<=g.b+50)local(4,r.at(at,1.8),{s:at,v:14,dir:-1}).h+=PI
    }
    for(const p of r.passes){
      if(s<p.a-120||s>p.b+110)continue
      const elapsedTime=elapsed('overtake'+p.a,p.a-78)
      for(let k=0;k<3;k++){
        const at=p.b-12-(elapsedTime-12*k)*16
        if(at>p.a-60&&at<=p.b+85)local([0,1,3][k],r.at(at,1.8),{s:at,v:16,dir:-1}).h+=PI
      }
    }
    for(const a of this.cars){
      if(a.local&&a.dir===1&&a.s>s&&sim.loc.d>-3.7){
        this.front=Math.min(this.front,a.s-s);this.frontV=a.v
      }
    }
  }
  bayTick(dt,s,driver){
    const r=this.r,b=r.bay,c=this.van,here=s-b.center
    if(b.side>0){
      // The camper pulls into the bay on its own left. It stays put until
      // the entire player vehicle is well beyond the taper.
      if(this.bayReady&&here>32)this.vanLeaving=true
      const target=this.vanLeaving?7.2:Math.min(5.45,Math.sqrt(3.6*Math.max(0,c.s-b.center)))
      c.v+=clamp(target-c.v,-2.82*dt,1.66*dt)
      c.s-=c.v*dt
      if(!this.vanLeaving&&c.s<=b.center+.10&&c.v<.7){
        c.v=0;this.bayReady=true;this.bayBlocked=false
      }
      const lateral=at=>1.63-1.41*r.neck(at)+r.bayWidth(at,1)*.94
      const p=r.at(c.s,lateral(c.s)),q=r.at(c.s-.25,lateral(c.s-.25))
      place(c,p,true);c.h=Math.atan2(q.x-p.x,p.z-q.z)
      c.brake=c.v<.2||target<c.v
      if(c.s<b.a-86)this.cars=this.cars.filter(car=>car!==c)
      return
    }
    const parked=driver&&Math.abs(driver.car.v)<.04&&clearOfCamper(driver)
    this.bayHold=parked?this.bayHold+dt:0
    if(this.bayHold>.55)this.bayReady=true
    const target=this.bayReady?7.2:Math.min(7.2,Math.sqrt(4.6*Math.max(0,c.s-b.center-39)))
    c.v+=clamp(target-c.v,-3.4*dt,2.15*dt)
    c.s-=c.v*dt;c.brake=c.v<target-.1||c.v<.2
    const lateral=1.63-1.41*r.neck(c.s)
    place(c,r.at(c.s,lateral),true)
    if(c.s<b.center-17)this.bayBlocked=false
    if(c.s<b.a-86)this.cars=this.cars.filter(car=>car!==c)
  }
  tunnelTick(s,now){
    const {a,b,line}=this.r.tunnel
    if(s>=line-122&&s<line&&this.clocks.portal==null){
      this.clocks.portal=now
      for(let i=0;i<3;i++)this.road(a+33+40*i,-1,11,i===2?3:i)
    }
    let t=now-(this.clocks.portal??now)
    this.light=t<17?0:t<45?2:1
    if(t>=48&&s+2.15<line){this.clocks.portal=null;this.light=0}
    if(s+2.15>=line&&s<b)this.light=2
    if(s>b+2&&this.clocks.outside==null){
      this.clocks.outside=now;this.road(s+215,-1,11,2)
    }
  }
  railTick(s,now){
    const {at,line}=this.r.rail
    if(s>=line-111&&s<line&&this.clocks.rail==null)this.clocks.rail=now
    let t=now-(this.clocks.rail??Infinity)
    this.railClosed=t>=0&&t<23.5
    this.railArm=step(2.1,5.8,t)*(1-step(19.2,23,t))
    this.trainPos=(t-8.4)*16
    if(t<0)this.trainPos=-300
    if(!this.r.journey&&s>at+12&&this.clocks.coast==null){
      this.clocks.coast=now;this.road(s+218,-1,13,5)
    }
  }
  airportTick(s,now){
    const {exit,light}=this.r.marks
    if(s>=exit-31&&this.clocks.exit==null)this.clocks.exit=now
    if(s>=light-92&&this.clocks.light==null)this.clocks.light=now
    let t=now-(this.clocks.exit??Infinity),u=(now-(this.clocks.light??now))%33
    this.cross=false;this.walker=null;this.cars=[]
    const spawn=(id,kind,x,z,h)=>{
      const c={id,kind};townCar(c,x,z,h);this.cars.push(c)
    }
    if(s<exit+180&&t>=0){
      const p=-10.3+1.57*t
      if(p<17)this.walker={x:p,z:-67.72,y:12,h:PI/2,phase:t*8.3}
      if(p>=-10.3&&p<.53)this.cross=true
      for(let j=0;j<2;j++){
        let x=48+j*34-10*t
        if(x> -231)spawn(2101+j,j?5:2,x,-71.2,-PI/2)
        if(x>-9&&x<27)this.cross=true
      }
      let car=-77+12*t
      if(car<145)spawn(2104,0,car,-74.8,PI/2)
    }
    this.light=u<14||u>=31?0:u<28?2:1
    this.crossLight=u<10.8?2:u<13?1:0
    if(this.clocks.light!=null&&s<light+120){
      for(let j=0;j<3;j++){
        const d=(u-(2.4+3.8*j))*11
        if(d> -126&&d<172)spawn(2120+j,j+1,-245+(j===1?1.8:-1.8),-73+d*(j===1?1:-1),j===1?PI:0)
      }
      if(u>=14&&u<31)spawn(2130,3,-290+11*(u-14),-74.8,PI/2)
    }
    if(s>light+67){
      this.clocks.outer??=now
      const x=-475+10*(now-this.clocks.outer)
      if(x< -260)spawn(2141,4,x,-74.8,PI/2)
    }
  }
  farmTick(s,now){
    const at=this.r.stockAt||968
    if(s>=at-78&&s<at+2&&this.clocks.stock==null)this.clocks.stock=now
    if(!this.r.journey&&s>=1140&&!this.clocks.farmMeet){
      this.clocks.farmMeet=now;this.road(s+248,-1,9,2)
    }
    const t=now-(this.clocks.stock??Infinity)
    this.flock=[];this.stock=false
    if(t<0||t>24)return
    for(let j=0;j<14;j++){
      let lane=-8+(t-.71*j)*1.34
      if(lane>10||lane< -10)continue
      const y=at+(j%3-1)*1.46+Math.sin(j*53.23)*.38
      let p=this.r.at(y,lane)
      this.flock.push({x:p.x,z:p.z,y:p.y-.042,phase:t*7+j,h:p.h+PI/2})
    }
    this.stock=t<18.85
  }
  townTick(dt,s,now){
    const {stop,enter,left}=this.r.marks
    const start=(key,dist)=>{
      if(s>=dist&&this.clocks[key]==null)this.clocks[key]=now
      return now-(this.clocks[key]??Infinity)
    }
    let t=start('junction',stop-48),u=start('ring',enter-65)
    let j=start('left',left-112)
    const prev=this.cars
    this.cars=[];this.cross=false;this.circle=false
    const spawn=(id,kind,x,z,h)=>{
      let c=prev.find(c=>c.id===id)||{id,kind}
      townCar(c,x,z,h);this.cars.push(c)
    }
    if(s<stop+144&&t>=0){
      const x1=53-10*t, x2=-81+10*t
      if(x1>-140)spawn(1001,1,x1,-166.2,-PI/2)
      if(x2<280)spawn(1002,4,x2,-169.8,PI/2)
      this.cross=(x1>-6&&x1<39)||(x2<10&&x2>-40)
    }
    if(s>stop+85&&s<enter-65&&!this.r.double){
      let w=start('main',stop+85)
      const x=276-w*11
      if(x>-80)spawn(1003,2,x,-166.2,-PI/2)
    }
    if(u>=0&&s<enter+60){
      for(let i=0;i<2;i++){
        const t=(u-6.4-i*3.7)*6.8
        if(t< -90||t>95)continue
        const z=-168-t
        const xAt=a=>320-(this.r.outer?5.4:1.8)-10.2*step(25,0,Math.abs(a))
        spawn(1005+i,i?1:3,xAt(t),z,Math.atan((xAt(t+.1)-xAt(t-.1))*5))
        if(t> -23&&t<11)this.circle=true
      }
    }
    if(j>=0&&s<left+30&&j<20)spawn(1007,5,660-j*12,-166.2,-PI/2)
  }
}
// Test two oriented vehicle footprints against all four separating axes.
export function touching(a,b){
  const dx=b.x-a.x,dz=b.z-a.z
  if(dx*dx+dz*dz>44)return false
  const la=2.12,lb=b.kind===3?2.87:2.1
  const c=Math.abs(Math.cos(a.h-b.h)),s=Math.abs(Math.sin(a.h-b.h))
  const overlap=(h,l,k)=>Math.abs(dx*Math.cos(h)+dz*Math.sin(h))<.9+.9*c+k*s&&
    Math.abs(dx*Math.sin(h)-dz*Math.cos(h))<l+k*c+.9*s
  return overlap(a.h,la,lb)&&overlap(b.h,lb,la)
}
