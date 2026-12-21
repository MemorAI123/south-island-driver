import {displaySpeed} from './stopping.js'
import {PI,clamp} from './roads.js'
import {surface,texture,T} from './graphics.js'
const mint='#61f2cf', ice='#edf9ff', amber='#ffc365', font='"Segoe UI","Microsoft YaHei",sans-serif'
function label(c,str,x,y,px,fill=ice,weight=600,align='center'){
  c.fillStyle=fill;c.font=weight+' '+px+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)
}
function path(c,points,col,w,closed=false){
  c.beginPath();for(let [x,y] of points)c.lineTo(x,y)
  c.lineCap='round';c.lineJoin='round'
  if(closed)c.closePath()
  if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
  else{c.fillStyle=col;c.fill()}
}
function disc(c,x,y,r,fill,stroke,w){
  c.beginPath();c.arc(x,y,r,0,2*PI)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function arc(c,x,y,r,start,end,col,w){
  c.beginPath();c.arc(x,y,r,start,end)
  c.lineCap='butt';c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function speedSign(c,n,x,y,r){
  disc(c,x,y,r,'#fffcf6','#f84133',r*.193)
  label(c,String(n),x,y-1,r*1.21,'#162026',800)
}
export function speedPanel(c,sim){
  const {car:a,r,loc:{s,err}}=sim
  let v=Math.round(Math.abs(a.v)*3.6),limit=r.silent?Infinity:r.limit(s),col=v>limit?amber:ice
  const g=c.createLinearGradient(0,0,0,302)
  g.addColorStop(0,'#19232e');g.addColorStop(.7,'#090e15');g.addColorStop(1,'#121a23')
  c.fillStyle=g;c.fillRect(0,0,900,320)
  const x=450,y=164
  const a0=PI*.87,a1=PI*2.13
  arc(c,x,y,135,a0,a1,'#384955',10)
  arc(c,x,y,135,a0,a0+clamp(v/140,0,1)*(a1-a0),v>limit?amber:mint,9)
  for(let i=0;i<=28;i++){
    const angle=a0+(a1-a0)*i/28,k=i%4===0?13:6
    const p=r=>[x+Math.cos(angle)*r,y+Math.sin(angle)*r]
    path(c,[p(120),p(120-k)],'#7e939d',i%4===0?4:2)
  }
  label(c,displaySpeed(a.v),x,132,112,col,650)
  label(c,'km/h',x,206,30,'#a7b8bf',500)
  label(c,a.gear<0?'R':a.parked?'P':'D',x,260,37,a.gear>0?mint:amber,800)
  if(!r.silent){
    speedSign(c,limit,635,152,51)
    label(c,'限速',635,233,25,'#acbdca')
  }
  for(let side of [-1,1]){
    const xx=x+side*135
    c.save();c.translate(xx,58);c.scale(side,1)
    path(c,[[-29,-7],[2,-7],[2,-19],[29,0],[2,19],[2,7],[-29,7]],a.signal===side&&Math.floor((sim.time-a.turnTime)*2.75)%2===0?mint:'#394957')
    c.restore()
  }
  if(r.silent||r.practice&&sim.parking&&!sim.parking.finished)return
  for(let k of [-1,1])path(c,[[263+k*53,204],[263+k*23,88]],Math.sign(err)===k&&Math.abs(err)>1?amber:'#a2b4bc',5)
  const u=263+clamp(err*24,-54,54)
  c.fillStyle=mint;c.beginPath();c.roundRect(u-15,130,30,58,8);c.fill()
  label(c,'车道',263,232,26,'#acbdca')
  for(let side of [-1,1]){
    for(let j=0;j<5;j++)path(c,[[x+side*(289+j*14),216],[x+side*(311+j*14),138]],'#45525b',5)
  }
}
export function mapPanel(c,sim){
  const {car:a,r,loc:{s}}=sim
  const e=sim.nav(),dist=sim.navDistance(e)
  const scale=r.town?2.17:1.18
  const w=672,h=392
  c.fillStyle='#13232a';c.fillRect(0,0,w,h)
  if(r.practice&&sim.parking&&!sim.parking.finished){
    for(let i=0;i<16;i++)path(c,[[0,410-i*25],[672,185-i*23]],'#23383e',2)
    label(c,'10:00',562,53,36,ice)
    label(c,'P',555,195,118,mint,650)
    const p=sim.parking.zone
    label(c,p.depart?'路边起步':p.minutes+' 分钟',557,321,33,ice)
    return
  }
  if(r.silent){
    const t=Math.floor(sim.time/60)
    for(let j=0;j<7;j++){
      const line=[]
      for(let x=0;x<=682;x+=6)line.push([x,261+j*23+52*Math.sin(x/147+j*.29)+36*Math.cos(x/71+j*.14)])
      path(c,line,'#335352',2)
    }
    label(c,'TRIP  A',336,68,29,'#a1b9bbc9',600)
    label(c,(sim.distance/1000).toFixed(2)+' km',336,162,70,ice,600)
    label(c,String(10+Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'),335,337,36,mint)
    return
  }
  const pt=(x,z)=>{
    let dx=x-a.x,dz=z-a.z
    return [w*.52+(dx*Math.cos(a.h)+dz*Math.sin(a.h))*scale,273+(dz*Math.cos(a.h)-dx*Math.sin(a.h))*scale]
  }
  const line=(a,b)=>{path(c,[pt(...a),pt(...b)],'#354b53',r.double?35:29);path(c,[pt(...a),pt(...b)],'#526469',3)}
  const geo=(d,start,end)=>{
    const points=[]
    for(let k=start;k<=end;k+=2){
      const p=d===null?r.at(k):r.at(k,d)
      points.push(pt(p.x,p.z))
    }
    return points
  }
  if(r.id===0||r.rail&&Math.abs(s-r.rail.at)>168||r.farm&&s>1250){
    const coast=geo(16,s-250,s+420).concat(geo(720,s-250,s+420).reverse())
    path(c,coast,'#17495d',0,true)
    path(c,geo(16,s-250,s+420),'#285b68',4)
  }
  c.save();c.translate(330,270);c.rotate(-a.h)
  for(let i=-22;i<=22;i++){
    let j=0,points=[]
    for(j=-500;j<=500;j+=18)points.push([j,i*27+17*Math.cos(j*.015+i*.2)+19*Math.sin(j*.009+.1*i)])
    path(c,points,'#96cdbe12',1.65)
  }
  c.restore()
  if(r.airport){
    line([0,45],[0,-73]);line([-800,-73],[330,-73]);line([-245,-600],[-245,300])
  }else if(r.town){
    line([0,100],[0,-168]);line([-200,-168],[920,-168]);line([320,-500],[320,120]);line([590,-168],[590,-560])
    let [x,y]=pt(320,-168)
    disc(c,x,y,r.double?39:34,'#354b53')
    if(r.double)disc(c,x,y,30,'#354b53','#728b8b',1.5)
    disc(c,x,y,17,'#13232a')
  }else{
    for(let b of r.bridges){
      path(c,[pt(-1100,r.get(b.a).z-(b.b-b.a)*.5),pt(1100,r.get(b.a).z-(b.b-b.a)*.5)],'#176281',(b.b-b.a-10)*scale)
    }
    path(c,geo(0,s-140,s+400),'#536268',25)
    if(r.bay){
      const m=r.at(r.bay.center,r.bay.side*3.8)
      disc(c,...pt(m.x,m.z),13,'#feb650')
    }
  }
  if(r.rail){
    const p=r.get(r.rail.at)
    path(c,[pt(p.x-230,p.z),pt(p.x+230,p.z)],'#b3a798',10)
    path(c,[pt(p.x-230,p.z),pt(p.x+230,p.z)],'#253744',5)
  }
  if(r.tunnel)path(c,geo(null,r.tunnel.a,r.tunnel.b),'#647687',48)
  path(c,geo(null,s-140,s+390),'#293e40',18)
  const end=Math.min(sim.goal,s+390)
  path(c,geo(null,s-5,end),mint,10)
  path(c,geo(null,s-5,end),'#caffef',2)
  if(sim.goal<s+260){
    const goal=r.at(sim.goal)
    disc(c,...pt(goal.x,goal.z),12,'#fff',mint,5)
  }
  const x=w*.52,y=273
  disc(c,x,y,34,'#46ffe339')
  const nav=[[x,y-28],[x+21,y+21],[x,y+12],[x-21,y+21]]
  path(c,nav,'#0f282b',10,true);path(c,nav,'#e5fff7',4,true);path(c,nav,mint)
  c.fillStyle='#0b191eef';c.fillRect(0,0,w,100)
  label(c,dist>999?(dist/1000).toFixed(1)+' km':Math.ceil(dist)+' m',28,52,42,mint,720,'left')
  label(c,e.text,w-28,51,40,ice,670,'right')
  c.fillStyle='#071619e8';c.fillRect(0,h-53,w,53)
  label(c,r.en,24,h-28,25,'#b3d1d3',700,'left')
  label(c,'剩余 '+(Math.max(0,sim.goal-s)/1000).toFixed(2)+' km',w-24,h-28,25,ice,600,'right')
}
export function instrument(w,h){
  let ctx=surface(w,h),tex=texture(ctx,false)
  tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
  return {ctx,tex}
}
