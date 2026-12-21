import {PI,makeRoute,offset,random,step,townLine} from './roads.js'

// One sample every metre, with an apron before the starting point for
// approaching traffic. Progress, vehicle poses and road art use the same path.
export const destinations=['Wānaka','Cromwell','Kingston','Arrowtown','Fairlie','Twizel']
export const parkingSigns=[
  {key:'p10',mark:'P10',time:10,name:'限时停车',note:'普通车最多停 10 分钟。'},
  {key:'p30',mark:'P30',time:30,name:'限时停车',note:'普通车最多停 30 分钟。'},
  {key:'p60',mark:'P60',time:60,name:'限时停车',note:'普通车最多停 60 分钟。'},
  {key:'no',mark:'NO STOPPING',name:'禁止停车',note:'红圈叉号或路缘黄虚线，不可临时上下客。'},
  {key:'bus',mark:'BUS STOP',name:'公交专用',note:'普通车不可在这里停车。'},
  {key:'access',mark:'MOBILITY',name:'无障碍车位',note:'须展示有效的专用停车许可证。本车无证。'},
  {key:'goods',mark:'LOADING ZONE',name:'货车装卸区',note:'本牌限货车装卸 5 分钟，普通车不可停。'},
  {key:'pay',mark:'P60 $',time:60,name:'付费停车',note:'按牌面付费，最多 60 分钟。本练习只选免费位。'}
]
export function isLegal(zone,minutes){
  return Boolean(zone?.time>=minutes&&zone.key!=='pay')
}
const windowAt=(s,a,b,n)=>step(a,a+n,s)*step(b,b-n,s)
export function makeDrive(mode='mix',seed=1,minutes=20){
  const rng=random(seed),exam=mode==='exam',mixed=mode==='mix',practice=!exam&&!mixed
  const target=destinations[seed%destinations.length],turnOnly=mode==='uturn'
  const r={id:8,journey:true,mode,exam,mixed,practice,silent:exam||mixed,seed,variant:mode+'-'+seed+'-'+minutes,
    name:exam?'模拟路考':mixed?'南岛综合自驾':turnOnly?'U 形掉头':mode==='reverse'?'倒车侧方停车':mode==='depart'?'路边起步':'路边停车与起步',
    tag:exam?'Class 1 · 分阶段':mixed?target:turnOnly?'瓦纳卡 · 分隔带开口':'瓦纳卡 · 停车街区',en:exam?'ROAD TEST':mixed?'SOUTH ISLAND':'WĀNAKA',target,
    bridges:[],bends:[],passes:[],crossings:[],junctions:[],villages:[],scenic:[],turnoffs:[],features:[],directions:[],limits:[],points:[[0,'出发']],
    base:50,info:'按沿途标志安全行驶，注意观察后方。',samples:[],departure:null}
  let x=0,z=100,h=0,s=-100
  const pt=(height=12)=>({x,z,y:height,h,c:Math.cos(h),s:Math.sin(h),grade:0})
  const emit=(p=pt())=>{r.samples.push({x:p.x,y:p.y,z:p.z});s++}
  const line=n=>{for(let j=0;j<n;j++){emit();x+=Math.sin(h);z-=Math.cos(h)}}
  const limit=(n,at=s)=>{if(r.limits.at(-1)?.[1]!==n)r.limits.push([at,n])}
  const dir=(s,text,note='')=>r.directions.push({s,text,note,icon:'road'})
  const feature=(name,lo,hi,type)=>r.features.push({lo,hi,name,type,stage:r.stage2==null?1:2})
  const village=(lo,hi)=>r.villages.push([lo,hi])
  line(100)
  function hills(n,amplitude=.32){
    const start=s,sign=rng()>.5?1:-1
    const amp=amplitude*(.72+.28*rng())*sign
    const rise=4+Math.round(rng()*Math.min(11,n*.018))
    for(let i=0;i<n;i++){
      const f=i/n,angle=h+amp*Math.sin(f*PI*2)*Math.sin(PI*f)
      emit(pt(12+rise*Math.sin(PI*f)**2))
      x+=Math.sin(angle);z-=Math.cos(angle)
    }
    r.scenic.push({a:start,b:s,side:sign})
  }
  function crossing(){
    const k=s
    const at=s+112
    r.crossings.push({at,side:rng()>.5?1:-1})
    dir(at,'人行横道')
    line(200);village(k,s)
    feature('斑马线与行人',k,s,'cross')
  }
  function junction(kind,turn=1){
    const lo=s
    line(122+Math.floor(rng()*35))
    const entry=s,base=pt(),isRound=kind==='round'
    let origin,marks
    if(isRound){
      // Rotate the Wānaka ring tile to join the incoming tangent. The supplied
      // tile describes the left lane. Shift it to the road axis at both joins.
      const {out,marks:m}=townLine(false,turn)
      const i0=m.enter-35,i1=m.leave+34
      const xy=i=>out[i+100],travel=m.enter-i0
      const first=xy(i0)
      origin=offset(base,0,320-first.x)
      const center=i=>{
        const p=xy(i),a=xy(i-1),b=xy(i+1),bearing=Math.atan2(b.x-a.x,a.z-b.z)
        return offset(origin,p.z+168+1.8*Math.sin(bearing),p.x-320+1.8*Math.cos(bearing))
      }
      for(let i=i0;i<i1;i++)emit(center(i))
      const end=center(i1)
      x=end.x;z=end.z;h+=(turn-2)*PI/2
      const abs=t=>entry+t-i0
      marks={line:entry+travel,leave:abs(m.leave),first:abs(m.firstExit),change:abs(m.change)}
    }else{
      const n=10,R=n*2/PI
      line(42)
      // The approach ends one turn radius short of the crossing centre.
      origin=offset(pt(),0,R)
      const anchor=pt()
      for(let j=0;j<n;j++){
        const a=j*PI/(2*n)
        emit(offset(anchor,turn*R*(1-Math.cos(a)),R*Math.sin(a)))
      }
      const end=offset(origin,turn*R)
      x=end.x;z=end.z;h+=turn*PI/2
      line(42)
      marks={line:entry+42,leave:entry+42+n}
    }
    const j={...marks,entry,end:s,kind,turn,origin,lo}
    r.junctions.push(j)
    r.turnoffs.push({at:marks.line,kind,turn,exit:marks.leave})
    const label=isRound?'环岛第 '+turn+' 出口':(kind==='stop'?'STOP 路口':'让行路口')+(turn>0?'右转':'左转')
    dir(marks.line,label)
    line(96);village(lo,s)
    feature(label,lo,s,kind)
  }
  function bridge(yielding){
    const lo=s
    const a=s+190+Math.floor(rng()*45),b=a+85+Math.floor(rng()*37)
    r.bridges.push({a,b,yield:yielding})
    line(b+116-s)
    feature(yielding?'红圈桥让行':'蓝牌桥会车',lo,s,'bridge')
  }
  function narrow(){
    const lo=s,a=s+142
    r.bay={a,b:a+196,center:a+95,side:rng()>.5?1:-1}
    line(470)
    feature(r.bay.side===1?'等对向车驶入避车湾':'驶入左侧避车湾',lo,s,'bay')
  }
  function passing(change=false){
    const lo=s
    const zone={a:s+98,b:s+(change?514:755),taper:68,change}
    if(change)r.change=zone
    r.passes.push(zone)
    line(zone.b+106-s)
    feature(change?'观察与变道':'双车道与后方车流',lo,s,change?'change':'pass')
  }
  function kerb(reverse=false,depart=false){
    const begin=s,lo=depart?-42:s+20
    const order=depart?['p30']:reverse?['no','p30','no']:['no','bus','p10','p30','access','p60','goods','pay']
    let a=lo+10
    const zones=order.map(key=>{
      const b=a+(depart?64:reverse?(key==='p30'?34:36):30)
      const zone={...parkingSigns.find(p=>p.key===key),a,b}
      a=b
      return zone
    })
    const targetZone=zones.find(q=>isLegal(q,minutes))||zones.find(q=>q.key==='p30')
    const center=depart?0:(targetZone.a+targetZone.b)/2
    const bay={lo,hi:a+12,zones,center,reverse,depart,minutes:reverse?20:minutes,
      start:begin,parked:[],curb:-6.05,edge:-3.68,d:-4.96}
    if(reverse){
      bay.parked.push({s:center+8.35,d:bay.d,kind:1},{s:center-8.85,d:bay.d,kind:4})
    }else if(!depart){
      for(const q of zones)if(q.time&&q.key!=='pay'){
        bay.parked.push({s:q.b-3.55,d:bay.d,kind:q.key==='p60'?2:0})
      }
    }
    if(depart){
      r.startD=bay.d
      r.departure=bay
    }else r.park=bay
    const length=bay.hi+100-s
    line(length);village(lo-40,s)
    feature(depart?'路边安全起步':reverse?'倒车侧方停车与起步':'读牌、靠边停车与起步',begin,s,'parking')
    dir(center,depart?'从左侧路缘起步':reverse?'在红车后倒车入位':'选择停车位')
  }
  // One physical boulevard, driven in both directions. The centre of
  // the path follows the island edge, with the driver 1.8 m to its left.
  function turnBack(){
    const lo=s,entry=s+205,steps=18,radius=steps/PI,leave=entry+steps
    const origin=offset(pt(),0,entry-lo)
    const spread=f=>radius*step(-155,-78,f)
    for(let k=lo;k<entry;k++)emit(offset(origin,-spread(k-entry),k-entry))
    for(let k=0;k<steps;k++){
      const a=k/radius
      emit(offset(origin,-radius*Math.cos(a),radius*Math.sin(a)))
    }
    const returning=k=>offset(origin,spread(-k),-k)
    for(let k=0;k<88;k++)emit(returning(k))
    const end=returning(88)
    h+=PI;x=end.x;z=end.z
    r.uturn={lo,entry,leave,origin,spread,radius,end:s}
    feature('U 形掉头 · 加练',lo,s,'uturn')
    dir(entry,'前方开口掉头','右灯 · 让行 · 右后盲区')
    dir(leave,'掉头后靠左','驶入回程左车道')
    village(lo,s)
  }
  if(turnOnly){
    limit(50);turnBack()
  }else if(practice){
    limit(50);kerb(mode==='reverse',mode==='depart')
  }else if(exam){
    limit(50);kerb(false,true);junction('give',-1);crossing();junction('stop',1);kerb(true)
    feature('市区直线行驶',s,s+165,'straight')
    line(165)
    r.stage2=s
    limit(60);passing(true);limit(50);line(90);junction('round',3)
    limit(80);feature('提速、跟车与弯道',s,s+550,'bends');hills(550)
    limit(60);line(82);bridge(true);limit(50);line(90);crossing()
    line(50);turnBack()
  }else{
    limit(50)
    feature('村镇出发',s,s+180,'start');line(180);village(0,160)
    // Mix consecutive route numbers before drawing the first binary choice.
    const branch=((Math.imul(seed,0x9e3779b1)>>>0)/4294967296+rng())%1
    const parts=['round','red','blue','bay','pass','junction','cross','bends',branch<.5?'rail':'stock']
    for(let i=parts.length-1;i>0;i--){
      let k=Math.floor(rng()*(i+1));[parts[k],parts[i]]=[parts[i],parts[k]]
    }
    const exit=1+Math.floor(rng()*3)
    const turn=exit===1?1:exit===3?-1:(rng()>.5?1:-1)
    for(const key of parts){
      const zone={red:60,blue:60,pass:80,junction:50,cross:50,round:50,bay:30,bends:80,rail:60,stock:50}[key]
      if(r.limits.at(-1)[1]<zone)limit(zone)
      hills(168+Math.floor(rng()*105),.135)
      limit(zone)
      line(60)
      if(key==='round')junction('round',exit)
      if(key==='junction')junction(turn<0?'give':'stop',turn)
      if(key==='red'||key==='blue')bridge(key==='red')
      if(key==='bay')narrow()
      if(key==='pass')passing()
      if(key==='cross')crossing()
      if(key==='rail'||key==='stock'){
        const at=s+158
        if(key==='rail')r.rail={at,line:at-9}
        else r.stockAt=at
        feature(key==='rail'?'铁路道口与列车':'牧场通道与羊群',s,s+282,key)
        line(282)
      }
      if(key==='bends'){
        feature('高地连续弯',s,s+580,'bends')
        r.bends.push([s+175,1,55],[s+398,-1,55])
        hills(580,.56)
      }
    }
    limit(50);hills(185,.12);village(s-15,s+195)
    feature('镇区抵达',s,s+180,'end');line(180)
  }
  r.length=s;r.km=s/1000
  if(r.uturn){
    const u=r.uturn
    for(let k=88;k<253;k++)emit(offset(u.origin,u.spread(-k),-k))
  }else line(165)
  const parkSections=[r.park,r.departure].filter(Boolean)
  r.extraLane=s=>{const p=r.passes.find(q=>s>=q.a&&s<=q.b);return p?3.6*windowAt(s,p.a,p.b,p.taper):0}
  r.extraPark=s=>{const q=parkSections.find(p=>s>p.lo&&s<p.hi);return q?2.45*windowAt(s,q.lo,q.hi,9):0}
  r.atPark=s=>parkSections.find(q=>s>=q.lo-24&&s<q.hi+30)
  r.atJunction=(s,margin=0)=>r.junctions.find(j=>s>j.entry-margin&&s<j.end+margin)
    ??(r.uturn&&s>r.uturn.entry-10-margin&&s<r.uturn.leave+12+margin?r.uturn:null)
  r.village=s=>r.villages.some(([a,b])=>s>=a&&s<=b)
  r.feature=s=>r.features.find(q=>s>=q.lo&&s<q.hi)
  r.inGap=s=>r.junctions.some(q=>s>q.entry+1&&s<q.end-1)
  r.bounds=r.samples.reduce((m,p)=>[Math.min(m[0],p.x),Math.max(m[1],p.x),Math.min(m[2],p.z),Math.max(m[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity])
  const [xmin,xmax,zmin,zmax]=r.bounds,cx=(xmin+xmax)/2,cz=(zmin+zmax)/2
  if(r.uturn){r.uturn.origin.x-=cx;r.uturn.origin.z-=cz}
  for(const p of [...r.samples,...r.junctions.map(j=>j.origin)]){p.x-=cx;p.z-=cz}
  r.radius=Math.hypot(xmax-xmin,zmax-zmin)/2
  const path=makeRoute(8,null,r)
  for(const b of r.bends)b[1]=Math.sign(path.get(b[0]+10).h-path.get(b[0]-10).h)||1
  return path
}
