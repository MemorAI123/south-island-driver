export const PI=Math.PI, rad=PI/180, clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export const mix=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t)
export const step=(a,b,v)=>smooth(clamp((v-a)/(b-a),0,1))
export const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function random(seed=3){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
export function curve(keys,s){
  if(s<=keys[0][0])return keys[0][1]
  for(let i=1;i<keys.length;i++){
    const [a,x]=keys[i-1],[b,y]=keys[i]
    if(s<=b)return mix(x,y,step(a,b,s))
  }
  return keys.at(-1)[1]
}
export const routes=[
  {
    name:'普卡基湖',en:'LAKE PUKAKI',tag:'湖岸公路',level:'入门',seed:198,km:3.6,
    info:'沿冰川湖向雪山行驶，练习靠左保持车道、连续缓弯和与房车会车。',
    color:'#3bebcd',base:80, limits:[[0,80],[2710,60],[3320,50]],
    headings:[[-180,-13],[0,0],[42,0],[161,21],[262,24],[421,-18],[615,-23],[710,8],[888,15],[1090,0],[1230,-22],[1350,-26],[1490,8],[1700,5],[1880,29],[2020,34],[2160,-8],[2310,-32],[2430,-33],[2650,-2],[2780,5],[2940,25],[3045,21],[3180,-18],[3320,-14],[3450,0],[3820,0]],
    heights:[[-160,17],[0,13],[169,10],[420,11],[632,21],[890,28],[1180,11],[1420,8],[1810,22],[2130,14],[2370,32],[2540,32],[2900,10],[3010,9],[3300,22],[3800,21]],
    bends:[[330,-1,65],[645,1,55],[1410,1,65],[2100,-1,55],[3110,-1,45]],
    points:[[0,'湖畔起点'],[560,'高地缓弯'],[1990,'湖湾会车'],[2630,'降速路段']]
  },{
    name:'哈斯特山口',en:'HAAST PASS',tag:'峡谷单车道桥',level:'让行',seed:709,km:2.2,
    info:'穿过西海岸山毛榉林，分辨两座单车道桥的优先权，观察对向来车。',
    color:'#a4de80',base:60, limits:[[0,60],[1610,80]],
    headings:[[-180,-4],[0,0],[78,14],[182,0],[460,0],[599,44],[724,-22],[851,-26],[1005,13],[1105,0],[1410,0],[1550,-35],[1730,-12],[1890,19],[2050,23],[2200,0],[2350,0]],
    heights:[[-160,23],[120,14],[234,11],[442,11],[630,18],[810,33],[985,26],[1160,12],[1420,12],[1700,32],[1930,24],[2240,36]],
    bridges:[{a:296,b:384,yield:true},{a:1200,b:1330,yield:false}],
    bends:[[528,1,45],[655,-1,35],[940,1,45],[1480,-1,45]],
    points:[[0,'林道起点'],[162,'红圈桥 · 我方让行'],[1060,'蓝牌桥 · 对方让行'],[1570,'雨林山谷']]
  },{
    name:'林迪斯山口',en:'LINDIS PASS',tag:'高山连续弯',level:'进阶',seed:439,km:3.2,
    info:'翻越金色草坡。上坡留意盲弯，下坡提前控速，按黄色建议速度牌过弯。',
    color:'#ffc46c',base:80,limits:[[0,80],[759,60],[2490,80]],
    headings:[[-150,-15],[0,0],[85,-3],[248,30],[362,28],[522,-35],[650,-48],[823,7],[895,10],[993,64],[1060,62],[1190,-35],[1320,-44],[1460,16],[1648,28],[1770,-37],[1880,-51],[2025,36],[2125,45],[2310,-31],[2460,-37],[2650,10],[2770,17],[2950,3],[3140,-15],[3400,-16]],
    heights:[[-150,39],[0,42],[221,49],[500,71],[775,91],[1150,120],[1490,145],[1730,141],[2100,114],[2490,83],[2850,68],[3200,43],[3400,42]],
    bends:[[172,1,65],[435,-1,55],[741,1,55],[947,1,35],[1124,-1,35],[1391,1,45],[1713,-1,45],[1944,1,35],[2223,-1,45],[2555,1,55]],
    points:[[0,'高原起点'],[800,'急弯上坡'],[1580,'山顶下坡'],[2320,'山谷出口']]
  },{
    name:'瓦纳卡',en:'WĀNAKA',tag:'小镇路口',level:'综合',seed:545,km:1.0,
    info:'从支路出发，在 STOP 线停车后右转上主路，经过环岛第二出口，再左转回湖边。',
    color:'#8cc4ff',base:50,limits:[[0,50],[816,30]],
    points:[[0,'街区起点'],[94,'停车让行'],[375,'环岛直行'],[653,'主路左转']]
  },{
    name:'莫克湖',en:'MOKE LAKE',tag:'牧场碎石路',level:'进阶',seed:117,km:1.6,
    info:'沿牧场进入无中心线的碎石路，体会附着力变化。在牧群横穿时平稳减速，等道路清空。',
    color:'#cbe187',base:50,limits:[[0,50],[825,40]],
    headings:[[-140,-12],[0,0],[45,0],[178,-39],[288,10],[342,15],[480,4],[562,-14],[689,12],[818,0],[1118,0],[1260,26],[1420,-20],[1580,0],[1800,0]],
    heights:[[-150,18],[0,22],[150,30],[346,48],[488,52],[799,22],[886,20],[1100,20],[1390,11],[1700,13]],
    bends:[[128,-1,35],[238,1,35],[626,1,35],[1343,-1,25]],
    points:[[0,'山路起点'],[286,'柏油转碎石'],[843,'牧群横穿'],[1150,'湖边会车']]
  },{
    name:'基督城',en:'CHRISTCHURCH',tag:'机场取车',level:'入门',seed:306,km:.6,
    info:'从模拟租车停车场起步，在出口提前打左转灯，观察并让行后进入主路，再通过信号灯路口。',
    color:'#a9b5fa',base:20,limits:[[0,20],[88,50],[498,40]],
    points:[[0,'取车出发'],[31,'停车场出口'],[217,'信号灯路口'],[359,'市郊直行']]
  },{
    name:'米尔福德公路',en:'MILFORD ROAD',tag:'荷马隧道',level:'进阶',seed:852,km:2.4,
    info:'从峡谷一侧驶近模拟的荷马隧道。先按信号让对向车队驶离，再下坡通过单车道隧道。近光灯自动开启。',
    color:'#91abca',base:60,limits:[[0,60],[274,40],[1514,60]],
    headings:[[-180,-6],[0,0],[104,-16],[222,0],[1530,0],[1670,48],[1770,51],[1935,-39],[2090,-45],[2220,13],[2510,5]],
    heights:[[-150,103],[0,119],[242,128],[450,128],[1410,74],[1530,68],[1810,46],[2050,33],[2250,15],[2520,11]],
    tunnel:{a:450,b:1410,line:407},
    bends:[[1595,1,35],[1850,-1,35],[2155,1,35]],
    points:[[0,'峡谷入口'],[269,'隧道红灯'],[1220,'隧道内下坡'],[1540,'连续下坡弯']]
  },{
    name:'凯库拉',en:'KAIKŌURA',tag:'海岸铁路道口',level:'让行',seed:682,km:1.8,
    info:'沿太平洋海岸前行。遇到铁路道口红灯闪烁，在停止线前等候，等栏杆完全升起、声光警示停止后再观察通行。',
    color:'#5de4e1',base:80,limits:[[0,80],[360,50],[800,80],[1510,60]],
    headings:[[-160,5],[0,0],[120,17],[237,19],[366,-9],[464,0],[793,0],[928,-22],[1010,-18],[1160,19],[1271,24],[1424,-8],[1590,-7],[1710,18],[1950,15]],
    heights:[[-160,14],[0,12],[201,19],[400,10],[814,10],[947,24],[1110,26],[1400,11],[1650,16],[2010,9]],
    rail:{at:620,line:611},
    bends:[[309,-1,55],[869,-1,55],[1080,1,55],[1349,-1,55]],
    points:[[0,'海岸起点'],[295,'驶近铁路'],[474,'火车通过'],[906,'海边弯路']]
  }
]
// Route, start, end, title, briefing and optional focused road configuration.
export const basicCount=10
export const lessons=[
  [5,0,124,"机场取车","你坐在右侧。看镜、打左灯满 3 秒，先让行人和主路车辆通过。按 J 查左后盲区，安全后左转进入最近的左车道。"],
  [0,0,232,"靠左会车","看远处，让整个车身居中。左边是路肩，右边是中线，对向车辆从右侧经过。"],
  [3,1,228,"停车后右转","看镜、打右灯满 3 秒，在 STOP 黄线前连续停稳 3 秒（模拟加练）。观察两侧来车，按 L 查右后盲区，确认安全再转入左车道。"],
  [3,2,562,"环岛第二出口","直行入岛不打灯，让右方冲突车辆先行。经过第一出口时打左灯，模拟加练满 3 秒。"],
  [1,1,430,"红圈单车道桥","辨认红圈让行牌，等对向来车通过，过桥后回到左侧。"],
  [1,2,1388,"蓝牌单车道桥","即便是我方优先，也要先等已经上桥的车辆驶离。"],
  [2,2,1830,"山口下坡急弯","弯前控制车速，留意坡度和黄色建议速度牌，避免切入对向车道。"],
  [4,2,1039,"碎石路遇牧群","松开油门，留足刹车距离，等羊群全部离开道路。"],
  [6,1,515,"隧道口等灯","按信号在白线前停车，等绿灯放行，确认隧道入口已清空后缓慢驶入。"],
  [7,2,691,"海岸铁路道口","在白线前停车，等栏杆升起、红灯和铃声停止，观察两侧后通过。"],
  [0,0,259,"后车正常跟随","留意前方 30 限速牌。按 X 看内镜，再按 X 回正，提前收油，按 B 轻刹。遇险时直接刹车。","spaced"],
  [0,0,259,"后车贴近减速","同一段降速路，后车这次跟得更近。提前看镜和收油，前方有危险时优先刹车。","close"],
  [3,2,555,"环岛第一出口","进环岛前打左灯满 3 秒，让右方冲突车辆先行，保持左灯从第一出口驶出。","first"],
  [3,2,585,"环岛第三出口","进环岛前打右灯满 3 秒，顺时针行驶。过第二出口时换左灯，模拟加练满 3 秒。","third"],
  [4,2,1142,"窄路避车湾","在左侧避车湾内停稳，等待对向房车通过。再次观察后再驶离。","bay"],
  [3,2,585,"双车道环岛右转","提前打右灯满 3 秒，按箭头走右车道进内圈。过第二出口时换左灯，模拟加练满 3 秒，走第三出口右车道。","double"],
  [3,2,552,"双车道环岛左转","提前打左灯满 3 秒，从左车道进外圈，让右方冲突车辆先行，再从第一出口左车道驶出。","outer"],
  [4,2,1142,"对向车进避车湾","避车湾位于行驶方向的右侧。先减速等房车驶入并停稳，确认通道足够宽，靠左低速通过。","opposite"]
]
// Metres in world space. Heading zero is north (-Z), increasing clockwise.
export function offset(p,d=0,forward=0){
  return {x:p.x+p.c*d+p.s*forward,z:p.z+p.s*d-p.c*forward,y:p.y+p.grade*forward,h:p.h,s:p.s,c:p.c,grade:p.grade}
}
export const circle={x:320,z:-168,inner:8.75,outer:15.2}
export const crossX=590
export function townLine(airport,exitNo=2,outer=false){
  // This centreline tracks the target LANE. The town's other roads are drawn separately.
  let path=[],marks={}
  const add=(x,z)=>path.push({x,z,y:12})
  const line=(x,z,n)=>{
    let p=path.at(-1)
    for(let i=1;i<=n;i++)add(mix(p.x,x,i/n),mix(p.z,z,i/n))
  }
  const bez=(b,c,d,n)=>{
    let p=path.at(-1)
    for(let i=1;i<=n;i++){
      let t=i/n,u=1-t
      add(p.x*u**3+3*b[0]*u*u*t+3*c[0]*u*t*t+d[0]*t**3,p.z*u**3+3*b[1]*u*u*t+3*c[1]*u*t*t+d[1]*t**3)
    }
  }
  add(-1.8,100)
  if(airport){
    line(-1.8,-65.2,166)
    for(let i=1;i<=40;i++)add(-7.8+6*Math.cos(PI*i/80),-65.2-6*Math.sin(PI*i/80))
    line(-695,-71.2,688)
  }else{
    line(-1.8,-160,260)
    for(let i=1;i<=48;i++)add(8-9.8*Math.cos(PI*i/96),-160-9.8*Math.sin(PI*i/96))
    if(outer){
      line(146,-169.8,138)
      bez([169,-169.8],[183,-173.4],[206,-173.4],75)
      line(293,-173.4,87)
      bez([300,-173.4],[305,-175.10],[308.97,-179.03],45)
      bez([313.08,-183.11],[314.6,-187.5],[314.6,-195],45)
      line(314.6,-564,369)
    }else{
      line(293,-169.8,285)
      bez([303,-169.8],[307,-173.61],[311.515,-176.485],45)
      if(exitNo===1){
        bez([316.39,-181],[318.2,-185],[318.2,-195],45)
        line(318.2,-564,369)
      }else{
        for(let i=1;i<=64*(exitNo-1);i++){
          const a=PI*(i/128-.25);add(320+Math.sin(a)*12,-168-Math.cos(a)*12)
        }
        if(exitNo===3){
          bez([323.61,-156.99],[321.8,-151],[321.8,-141],45)
          line(321.8,128,269)
        }else{
          bez([333,-173.61],[337,-169.8],[347,-169.8],45)
          line(crossX-9,-169.8,234)
          for(let i=1;i<=40;i++)add(crossX-9+7.2*Math.sin(PI*i/80),-177+7.2*Math.cos(PI*i/80))
          line(crossX-1.8,-590,413)
        }
      }
    }
  }
  let out=[],j=0,total=0
  for(let i=1;i<path.length;i++){
    let a=path[i-1],b=path[i],ds=Math.hypot(b.x-a.x,b.z-a.z)
    while(j<=total+ds){
      let t=(j-total)/ds;out.push({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:12});j++
    }
    total+=ds
  }
  if(airport){
    marks.exit=65
    marks.light=out.findIndex(p=>p.x<=-238)-100
    return {out,marks}
  }
  marks.stop=163.6
  marks.enter=out.findIndex(p=>p.x>=(outer?301.1:306))-100
  marks.firstExit=exitNo===1?marks.enter:out.findIndex(p=>p.x>=320)-100
  marks.change=exitNo===3?out.findIndex(p=>p.x>326&&p.z>=-168)-100:marks.firstExit
  marks.leave=out.findIndex(p=>exitNo===1?p.z< (outer?-185:-183):exitNo===3?p.x>316&&p.z>=-153:p.x>=335)-100
  marks.left=exitNo===2?out.findIndex(p=>p.x>=581)-100:Infinity
  return {out,marks}
}
export function makeRoute(id=0,variant=null,custom=null){
  const r=custom||{...routes[id],id,town:id===3||id===5,airport:id===5,farm:id===4,length:routes[id].km*1000,bridges:routes[id].bridges||[],bends:routes[id].bends||[]}
  if(!custom)r.variant=variant
  if(variant==='close'||variant==='spaced'){
    r.rearMode=variant==='close'?2:1
    r.limits=[[0,70],[208,30],[407,80]]
    r.headings=[[-130,0],[290,0],[421,-18],...r.headings.filter(([s])=>s>421)]
    r.heights=[[-140,13],[310,13],...r.heights.filter(([s])=>s>310)]
    r.bends=r.bends.slice(1)
  }
  if(variant==='bay'||variant==='opposite'){
    r.bay={a:900,center:995,b:1096,side:variant==='opposite'?1:-1}
    r.limits=[[0,50],[825,30]]
  }
  if(['first','third','double','outer'].includes(variant)){
    r.outer=variant==='outer'
    r.roundExit=variant==='first'||r.outer?1:3
    r.double=variant==='double'||r.outer
    r.limits=[[0,50]];r.length=615
  }
  // Shared geometry for rendering the guardrails and checking the car footprint.
  r.rails=[]
  const guard=(lo,hi,side,offset,height=.68)=>r.rails.push({lo,hi,side,offset,height})
  if(id===0)for(const [a,b] of [[-40,248],[345,709],[1067,1250],[1510,1776],[2040,2322],[2490,2940],[3260,3420]])guard(a,b,1,4.22,.61)
  if(r.rail&&!r.journey){
    guard(-60,r.rail.at-145,1,4.23,.63)
    guard(r.rail.at+185,r.length+55,1,4.23,.63)
  }
  if(id===2||r.tunnel)for(const [s,d] of r.bends)guard(s-59,s+57,-d,4.24)
  if(id===0&&!variant){
    r.passes=[{a:717,b:1341,taper:74}]
    r.extraLane=s=>3.6*step(717,791,s)*step(1341,1267,s)
    r.extraPark=()=>0
  }
  let pts=[],base=100
  if(custom)pts=custom.samples
  else if(r.town){
    const {out,marks}=townLine(r.airport,r.roundExit,r.outer);pts=out;r.marks=marks
    if(r.double&&!r.outer)marks.enter-=4
    if(!r.airport)r.points=[[0,'街区起点'],[96,'停车让行'],[marks.enter-84,'环岛直行'],[r.roundExit?marks.leave+10:marks.left-80,'主路左转']]
  }else{
    let x=0,z=100
    for(let s=-base;s<=r.length+155;s++){
      const a=curve(r.headings,s+.5)*rad
      pts.push({x,z,y:curve(r.heights,s)})
      x+=Math.sin(a);z-=Math.cos(a)
    }
    const {x:dx,z:dz}=pts[base]
    for(const p of pts){p.x-=dx;p.z-=dz}
  }
  for(let i=0;i<pts.length;i++){
    let a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)]
    let h=Math.atan2(b.x-a.x,a.z-b.z)
    Object.assign(pts[i],{s:Math.sin(h),c:Math.cos(h),h,grade:(b.y-a.y)/(i===0||i===pts.length-1?1:2)})
  }
  function get(s){
    let f=clamp(s+base,0,pts.length-1.0001),i=Math.floor(f),t=f-i,a=pts[i],b=pts[i+1]
    let h=Math.abs(b.h-a.h)>PI?a.h+wrap(b.h-a.h)*t:mix(a.h,b.h,t)
    return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t),h,c:Math.cos(h),s:Math.sin(h),grade:mix(a.grade,b.grade,t)}
  }
  function bridge(s,margin=0){return r.bridges.find(b=>s>=b.a-margin&&s<=b.b+margin)}
  function narrow(s){
    if(r.tunnel)return step(r.tunnel.line,r.tunnel.a,s)*step(r.tunnel.b+40,r.tunnel.b,s)
    const b=bridge(s,23)
    return b?step(b.a-23,b.a,s)*step(b.b+23,b.b,s):0
  }
  function gravel(s){return r.journey?!!r.bay&&s>=r.bay.a-40&&s<r.bay.b+40:r.farm&&s>385}
  function bayWidth(s,side=-1){
    if(!r.bay||side*r.bay.side<=0)return 0
    const x=s-r.bay.center
    return 2.51*step(-33,-13,x)*step(33,13,x)
  }
  function neck(s){return r.bay?step(r.bay.a-23,r.bay.a,s)*step(r.bay.b+23,r.bay.b,s):0}
  function lane(s){
    if(r.journey||r.extraLane){
      if(neck(s))return mix(-1.8,-.19,neck(s))-bayWidth(s)*.94
      return -1.8*(1-narrow(s))-r.extraLane(s)*(r.change?1-step(r.change.a+210,r.change.a+260,s):1)
    }
    if(r.bay)return mix(-1.63,-.19,neck(s))-bayWidth(s)*.94
    return r.town?0:-(1.8-(r.farm?.17*step(370,400,s):0))*(1-narrow(s))}
  function width(s){return 3.6-(r.journey?1.79:1.47)*neck(s)-(r.tunnel?.99:1.55)*narrow(s)-(r.farm?.32*step(370,400,s):0)}
  function edge(s,side){return width(s)+bayWidth(s,side)+(side<0&&r.extraLane?r.extraLane(s)+r.extraPark(s):0)}
  function at(s,d=lane(s)){return offset(get(s),d)}
  function nearest(x,z,hint=0,span=9){
    let best=Infinity,idx=0
    const from=Math.max(0,Math.floor(hint)+base-span),to=Math.min(pts.length-1,Math.ceil(hint)+base+span)
    for(let i=from;i<=to;i++){
      let q=pts[i],dd=(q.x-x)**2+(q.z-z)**2
      if(dd<best){idx=i;best=dd}
    }
    const a=pts[idx],s=clamp(idx-base+(x-a.x)*a.s-(z-a.z)*a.c,-base,pts.length-base-1)
    const p=get(s),d=(x-p.x)*p.c+(z-p.z)*p.s
    return {s,d,p,err:d-lane(s),dist:Math.sqrt(best)}
  }
  const limit=s=>r.limits.reduce((v,[k,n])=>s>=k?n:v,r.base)
  // The renderer and the STOP check use this same line in world space.
  if(r.town&&!r.airport)r.stopBar={x:-2.03,z:-r.marks.stop,h:0,s:0,c:1,line:r.marks.stop}
  for(const j of r.junctions||[]){
    if(j.kind!=='round')j.bar={...offset(j.origin,-1.79,-6.37),line:j.line}
  }
  let nav=[...(r.directions||[])]
  for(let [s,dir,speed] of r.bends)nav.push({s,icon:dir<0?'bendL':'bendR',text:dir<0?'前方左弯':'前方右弯',note:'建议 '+speed+' km/h',speed})
  for(let [s,n] of r.limits.slice(1))nav.push({s,icon:'limit',text:'限速变化',note:n+' km/h',speed:n})
  for(let b of r.bridges)nav.push({s:b.a-23,icon:'bridge',text:'单车道桥',note:b.yield?'红圈 · 让对向车先行':'蓝牌 · 查验桥面',speed:30})
  if(r.tunnel)nav.push({s:r.tunnel.line-2,icon:'light',text:'隧道信号灯',note:'等候放行'},{s:r.tunnel.b,icon:'tunnel',text:'驶出隧道',note:'控制下坡速度'})
  if(r.rail)nav.push({s:r.rail.line-2,icon:'rail',text:'铁路道口',note:'观察信号灯和栏杆'})
  if(r.bay)nav.push({s:r.bay.center,icon:'pass',text:r.bay.side<0?'左侧避车湾':'右侧避车湾',note:r.bay.side<0?'让对向车辆先行':'等对向车驶入'})
  else if(r.farm)nav.push({s:385,icon:'gravel',text:'进入碎石路',note:'减速靠左'},{s:968,icon:'flock',text:'牧场通道',note:'注意牲畜'})
  if(r.airport){
    nav.push({s:r.marks.exit-2,icon:'turnL',text:'驶出后左转',note:'观察两侧 · 让行'},{s:r.marks.light-2,icon:'light',text:'信号灯直行',note:'观察信号灯'})
  }else if(r.town){
    let m=r.marks
    nav.push({s:m.stop-2,icon:'turnR',text:'停车后右转',note:'STOP · 观察两侧',speed:0},
      {s:m.enter,icon:'round',text:r.roundExit===1?'环岛第一出口':r.roundExit===3?'环岛第三出口':'环岛直行',note:'顺时针 · 第 '+(r.roundExit||2)+' 出口',speed:17})
    if(!r.roundExit)nav.push({s:m.left,icon:'turnL',text:'左转驶入支路',note:'提前打左转灯',speed:16})
    if(r.roundExit===3)nav.push({s:m.change,icon:'round',text:'过第二口打左灯',note:'右转'})
    nav.push({s:m.leave,icon:'round',text:'从第'+(r.roundExit||2)+'出口驶出',note:'左转灯'})
  }
  nav.push({s:r.length,icon:'finish',text:'到达终点',note:'本段练习结束'})
  nav.sort((a,b)=>a.s-b.s)
  Object.assign(r,{get,at,nearest,bridge,narrow,lane,width,edge,gravel,bayWidth,neck,limit,nav,pts})
  return r
}
