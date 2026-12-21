import {T,mesh,grid,panel,box,surface,texture,grit,color,lit,solid,shine,group} from './graphics.js'
import {PI,random,offset,circle,crossX,clamp} from './roads.js'
import {roadside,paintRoadSign,paintStopApproach} from './roadside.js'
import {specialRoads} from './special.js'
import {stripeWidth} from './stopping.js'

function asphalt(town){
  const ctx=grit(189,54,105),rnd=random(411)
  for(let i=0;i<7500;i++){
    ctx.fillStyle=i%2?'#1617262e':'#eeeeee22'
    ctx.fillRect(rnd()*512,rnd()*512,1+rnd()*2,1+rnd()*2)
  }
  if(!town){
    for(let x of [68,182,330,444]){
      let g=ctx.createLinearGradient(x-39,0,x+39,0)
      g.addColorStop(0,'#14101c00');g.addColorStop(.5,'#1e181d38');g.addColorStop(1,'#21172100')
      ctx.fillStyle=g;ctx.fillRect(x-39,0,78,512)
    }
    for(let i=0;i<18;i++){
      let x=rnd()*512
      ctx.fillStyle='#2d292914';ctx.fillRect(x,0,rnd()*4,512)
    }
  }
  let t=texture(ctx);t.anisotropy=8
  return shine(0xf2f6ff,15,0x090907,{map:t,side:T.DoubleSide})
}
function line(batch,p1,p2,c,w=.11,h=.016,height=.019){
  const dx=p2.x-p1.x,dz=p2.z-p1.z,dy=p2.y-p1.y,dist=Math.hypot(dx,dz)
  batch.cube(c,(p1.x+p2.x)*.5,(p1.y+p2.y)*.5+height,(p1.z+p2.z)*.5,w,h,Math.hypot(dx,dy,dz)+.018,Math.atan2(dx,-dz),Math.atan2(dy,dist),0,batch.paint,false)
}
export function strip(batch,r,a,b,d,c,w=.11,y=.022,h=.013){
  for(let s=a;s<b;s+=2){
    const pt=s=>offset(r.get(s),typeof d==='function'?d(s):d)
    line(batch,pt(s),pt(Math.min(b,s+2)),c,w,h,y)
  }
}
const white=0xfaf9e8, yellow=0xfbc833
function post(B,p,side){
  B.cube(0xeeeada,p.x,p.y+.414,p.z,.112,.85,.075,p.h,0,.038*side)
  B.cube(side<0?0xbf2b1d:0xe2e4d7,p.x,p.y+.67,p.z+.002,.119,.13,.082,p.h,0,.038*side)
  B.cube(0x252b2b,p.x,p.y+.57,p.z,.12,.055,.081,p.h)
}
function polygon(c,n,r,ang,x=0,y=0){
  c.beginPath()
  for(let j=0;j<n;j++)c.lineTo(x+Math.cos(ang+2*PI*j/n)*r,y+Math.sin(ang+2*PI*j/n)*r)
  c.closePath()
}
function arrow(ctx,x,y,h,w,c,up=true){
  ctx.save();ctx.translate(x,y);if(!up)ctx.rotate(PI)
  ctx.fillStyle=c;ctx.beginPath()
  ctx.moveTo(-w/2,h/2);ctx.lineTo(-w/2,-h*.14);ctx.lineTo(-w*1.38,-h*.14);ctx.lineTo(0,-h*.5)
  ctx.lineTo(w*1.38,-h*.14);ctx.lineTo(w/2,-h*.14);ctx.lineTo(w/2,h/2);ctx.fill();ctx.restore()
}
function artwork(kind,txt){
  const c=surface(512,512)
  c.translate(256,256);c.textAlign='center';c.textBaseline='middle'
  if(paintRoadSign(c,kind,txt))return texture(c,false)
  let red='#ce201c',black='#121717',cream='#fffef6',gold='#ffbd13'
  const shape=(fill,stroke,w)=>{c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}}
  const text=(msg,font,y=8,fill=black)=>{c.fillStyle=fill;c.font='900 '+font+'px Arial';c.fillText(msg,0,y)}
  if(kind==='stock'||kind==='loose'){
    polygon(c,4,244,0);shape(kind==='stock'?'#ff8514':gold,black,13)
    if(kind==='stock'){
      c.fillStyle=black
      for(let i=0;i<9;i++){polygon(c,22,42,0,Math.cos(i*2*PI/9)*58-13,Math.sin(i*2*PI/9)*19-9);shape(black)}
      for(let i of [-81,-51,23,46])c.fillRect(i,22,14,72)
      c.beginPath();c.ellipse(96,-34,41,26,.52,0,PI*2);shape(black)
    }else{text('GRAVEL',63,-27);text('ROAD',60,43)}
    return texture(c,false)
  }
  switch(kind){
    case 'tunnel':
      polygon(c,4,244,0);shape(gold,black,13)
      c.beginPath();c.arc(0,15,111,PI,2*PI);c.lineTo(111,105);c.lineTo(-111,105);shape(black)
      c.beginPath();c.arc(0,15,88,PI,2*PI);c.lineTo(88,105);c.lineTo(-88,105);shape(gold)
      c.beginPath();c.arc(0,15,75,PI,2*PI);c.lineTo(75,105);c.lineTo(-75,105);shape(black)
      break
    case 'lamps':
      c.fillStyle=cream;c.fillRect(-256,-256,512,512)
      c.strokeStyle=black;c.lineWidth=12;c.strokeRect(-245,-245,490,490)
      c.scale(.86,1.32);text('USE',90,-114);text('HEADLAMPS',78,-13);text('IN TUNNEL',79,98)
      break
    case 'rail':
      polygon(c,4,244,0);shape(gold,black,13)
      c.fillStyle=black;c.fillRect(-73,-60,65,127);c.fillRect(-57,-10,136,76)
      c.fillRect(32,-61,29,61);c.fillRect(24,-63,44,20)
      for(let k of [-43,0,43]){polygon(c,34,19,0,k,81);shape(black)}
      c.fillStyle=gold;c.fillRect(-59,-49,34,35)
      for(let k=0;k<4;k++){polygon(c,26,13+k*1.2,0,40-k*24,-83-8*k);shape(black)}
      break
    case 'railStop':
      c.fillStyle=cream;c.fillRect(-256,-256,512,512)
      c.strokeStyle=black;c.lineWidth=12;c.strokeRect(-244,-244,488,488)
      c.scale(.95,1.32);text('STOP',108,-101,red);text('ON RED',93,2);text('SIGNAL',92,99)
      break
    case 'limit':case 'yieldbridge':
      polygon(c,96,225,0);shape(cream,red,48)
      if(kind==='limit')text(txt,235,15)
      else{arrow(c,-78,0,232,40,red);arrow(c,73,0,306,56,black,false)}
      break
    case 'priority':
      c.fillStyle='#145ca2';c.fillRect(-256,-256,512,512)
      c.strokeStyle=cream;c.lineWidth=11;c.strokeRect(-246,-246,492,492)
      arrow(c,-99,0,386,69,cream);arrow(c,102,0,290,45,red,false)
      break
    case 'keep':
      polygon(c,100,250,0);shape('#124f9a');c.rotate(-PI*.75);arrow(c,0,0,352,76,cream);break
    case 'stop':
      polygon(c,8,245,PI/8);shape(red,cream,13);text('STOP',145,12,cream);break
    case 'giveway':
      polygon(c,3,240,PI/2,0,-52);shape(cream,red,34);text('GIVE',65,-89,red);text('WAY',62,-24,red);break
    case 'speed':
      c.fillStyle=gold;c.fillRect(-256,-256,512,512)
      c.strokeStyle=black;c.lineWidth=12;c.strokeRect(-242,-238,484,476)
      text(txt,320,16);break
    case 'chev':
      c.fillStyle=gold;c.fillRect(-256,-256,512,512)
      c.scale(+txt,1);c.beginPath()
      for(let [x,y] of [[-224,-253],[5,-253],[233,0],[5,253],[-224,253],[5,0]])c.lineTo(x,y)
      shape(black);break
    case 'bridgewarn':case 'roundwarn':case 'bend':
      polygon(c,4,243,0);shape(gold,black,13)
      c.lineWidth=35;c.lineCap='butt';c.strokeStyle=black
      if(kind==='bridgewarn'){
        for(let d of [-1,1]){
          c.beginPath();c.moveTo(d*78,102);c.lineTo(d*42,40);c.lineTo(d*42,-40);c.lineTo(d*78,-102);c.stroke()
        }
      }else if(kind==='bend'){
        c.scale(+txt,1);c.beginPath();c.moveTo(-45,130);c.lineTo(-45,7);c.quadraticCurveTo(-45,-55,27,-55);c.lineTo(54,-55);c.stroke()
        c.beginPath();c.moveTo(41,-114);c.lineTo(132,-55);c.lineTo(41,3);shape(black)
      }else{
        for(let i=0;i<3;i++){
          c.beginPath();c.arc(0,0,96,.05,1.46);c.stroke()
          c.beginPath();c.moveTo(21,40);c.lineTo(-47,99);c.lineTo(26,142);shape(black)
          c.rotate(PI*2/3)
        }
      }
      break
    case 'bridge':
      c.fillStyle=cream;c.fillRect(-256,-256,512,512)
      c.strokeStyle=red;c.lineWidth=17;c.strokeRect(-242,-241,484,482);c.scale(.85,2.36);text('GIVE WAY',100,6,red);break
    case 'place':
      c.fillStyle='#126846';c.fillRect(-256,-256,512,512)
      c.strokeStyle=cream;c.lineWidth=11;c.strokeRect(-245,-236,490,472)
      c.scale(.95,1.96);text(txt[0],Math.min(87,709/txt[0].length),-53,cream)
      text(txt[1],Math.min(70,705/txt[1].length),53,cream)
      break
    case 'end':
      c.fillStyle='#196993';c.fillRect(-256,-256,512,512);text('P',350,18,cream);break
  }
  return texture(c,false)
}
function makeSigns(scene,B,r){
  const mats={}
  function sign(p,kind,txt,w=1.18,h=w,cy=2.06,addPole=true){
    const key=kind+txt
    let m=mats[key]
    if(!m)m=mats[key]=solid(0xffffff,{map:artwork(kind,txt),alphaTest:.45})
    const face=panel(scene,m,p.x,p.y+cy,p.z,w,h)
    face.rotation.y=-p.h;face.receiveShadow=false
    if(addPole){
      const pt=offset(p,0,.075)
      B.cube(0x979fa0,pt.x,p.y+cy/2-.16,pt.z,.069,cy+.35,.069,p.h)
    }
    return face
  }
  function at(s,d,...args){return sign(offset(r.get(s),d),...args)}
  return {sign,at}
}
export function highways(scene,B,r){
  const road=asphalt(r.town)
  B.paint=lit(0xffffff)
  const {sign,at}=makeSigns(scene,B,r)
  if(r.town){townRoads(scene,B,r,sign,at,road);return road}
  const shoulder=lit(0xc5b497,{map:texture(grit(846,108,231)),side:T.DoubleSide})
  const start=-88,end=r.uturn?.lo??r.length+115
  const gravel=r.farm||r.journey&&r.bay?lit(0xc8b79d,{map:texture(grit(501,93,248)),side:T.DoubleSide}):null
  for(let a=start;a<end;a+=120){
    let length=Math.min(120,end-a)
    const ribbon=(edge1,edge2,mat,y)=>{
      let geo=grid(1,length*2,(i,j)=>{
        let s=a+j/2,k=i?edge2:edge1,p=r.at(s,k*(r.edge(s,k)+.32))
        return {x:p.x,y:p.y+y,z:p.z,u:i,v:s/7.6}
      })
      mesh(scene,geo,mat)
    }
    ribbon(-1,1,road,0)
    const gravelStart=r.journey?r.bay?.a-40:385,gravelEnd=r.journey?r.bay?.b+40:end
    if(gravel&&a+length>gravelStart&&a<gravelEnd){
      let lo=Math.max(a,gravelStart),hi=Math.min(a+length,gravelEnd)
      let geo=grid(6,(hi-lo)*2,(i,j)=>{
        const s=lo+j*.5,d=(i/3-1)*(r.edge(s,i-3)+.32),p=r.at(s,d)
        return {x:p.x,y:p.y+.022,z:p.z,u:i/3,v:s/3.4}
      })
      mesh(scene,geo,gravel)
    }
    ribbon(-1.115,-1,shoulder,-.012);ribbon(1,1.115,shoulder,-.012)
    for(let d of [-1,1])for(let s=a;s<a+length;s+=2){
      if(!r.gravel(s+1)&&!r.inGap?.(s+1)&&!(d<0&&r.extraPark?.(s+1)))strip(B,r,s,Math.min(s+2,a+length),u=>d*r.edge(u,d),white,.112)
    }
  }
  for(let s=start;s<end;s+=10){
    if(!r.atJunction?.(s,5)&&!r.crossings?.some(q=>Math.abs(q.at-s)<10)&&!r.bridge(s,29)&&!r.gravel(s+9)&&!(r.tunnel&&s>r.tunnel.line-10&&s<r.tunnel.b+43)&&!(r.rail&&Math.abs(s-r.rail.at)<14)){
      const blind=r.bends.some(([p,,v])=>Math.abs(p-s)<(v<=45?85:62))
      if(blind){
        strip(B,r,s,s+10,-.085,yellow,.106)
        strip(B,r,s,s+10,.085,yellow,.106)
      }else strip(B,r,s,s+3,0,white,.115)
      let p=r.at(s+4.7,0)
      B.cube(0xfffddd,p.x,p.y+.018,p.z,.114,.026,.11,p.h,p.grade)
    }
    if(s%20===12&&!r.village?.(s)&&!r.atJunction?.(s,20)&&!r.bridge(s,24)&&!(r.tunnel&&s>=r.tunnel.a-9&&s<=r.tunnel.b+3)&&!(r.rail&&Math.abs(s-r.rail.at)<14))for(let d of [-1,1])post(B,r.at(s,d*(r.edge(s,d)+(r.bay?.85:.56))),d)
  }
  for(let [s,n] of r.limits){
    const pos=s||(r.practice&&r.mode!=='depart'?13:23)
    for(let d of [-1,1])at(pos,d*(r.edge(pos,d)+1.23),'limit',n,1.16)
  }
  const names=[['Lake Pukaki','Aoraki  ↑'],['Haast Pass','Haast  ↑'],['Lindis Pass','Tarras  ↑'],null,['Moke Lake','Campsite  ↑'],null,['Homer Tunnel','Milford Sound ↑'],['Kaikōura','Coast  ↑']]
  if(!r.journey)at(r.id===0?52:44,-5.8,'place',names[r.id],3.1,1.38,2.12)
  if(!r.journey)at(r.length-31,-4.94,'end','',1)
  if(r.passes||r.journey)roadside(scene,B,r,road,{sign,at,strip})
  if(r.farm||r.journey&&r.bay){
    if(r.farm)at(315,-4.68,'loose','',1.51)
    if(r.bay){
      const {a,center:m,b,side:turnout}=r.bay
      at(a-24,-4.94,'place',['ONE LANE','Passing bay ↑'],2.72,1.32)
      at(m-42,-3.56,'place',turnout<0?['Passing bay','← Keep left']:['Oncoming','Passing bay'],2.54,1.16)
      for(let side of [-1,1])strip(B,r,a-18,b+18,s=>side*r.edge(s,side),white,.092,.04)
      for(let s=m-16;s<m+16;s+=4)strip(B,r,s,s+1.5,turnout*1.47,white,.098,.041)
      for(let d of [-1,1]){
        let p=r.at(m+d*11,turnout*(r.edge(m,turnout)+.47))
        post(B,p,turnout)
      }
    }else at(895,-4.52,'stock','',1.51)
  }
  for(const [s,dir,spd] of r.bends){
    at(s-106,-4.78,'bend',dir,1.45,1.45,2.27)
    at(s-106,-4.78,'speed',spd,1.02,.62,1.18,false)
    for(let j=-1;j<=2;j++)at(s+j*17,-dir*4.52,'chev',dir,.74,1.01,1.2)
  }
  const rail=(s1,s2,d,off=4.45,high=.68,c=0xc9ced0)=>{
    strip(B,r,s1,s2,d*off,c,.117,high,.233)
    strip(B,r,s1,s2,d*off,0x80898d,.112,high-.155,.049)
    for(let s=s1;s<=s2;s+=3.2){
      const p=r.at(s,d*(off+.105))
      B.cube(0x949690,p.x,p.y+high*.37,p.z,.15,high+.25,.13,p.h)
    }
  }
  for(let q of r.rails)rail(q.lo,q.hi,q.side,q.offset,q.height)
  if(r.tunnel||r.rail)specialRoads(scene,B,r,at)
  for(const b of r.bridges){
    const a=b.a,end=b.b
    for(let side of [-1,1]){
      const give=side===-1?b.yield:!b.yield
      const point=(dist,d)=>{
        let p=r.at(side===-1?a-dist:end+dist,d*side)
        if(side===1)p.h+=PI
        return p
      }
      sign(point(132,4.77),'bridgewarn','',1.48,1.48,2.8)
      sign(point(132,4.77),give?'yieldbridge':'priority','',1.05,1.05,1.47,false)
      sign(point(25,4.82),give?'yieldbridge':'priority','',1.28,1.28,2.07)
      if(give)sign(point(25,4.82),'bridge','',1.44,.48,1.18,false)
      let stop=point(23,1.83)
      B.cube(white,stop.x,stop.y+.022,stop.z,3.55,.015,.22,stop.h)
      for(let d of [-1,1]){
        const p=point(1,2.34*d)
        B.cube(0xe4e6e3,p.x,p.y+.56,p.z,.38,1.12,.47,p.h)
        for(let j=0;j<3;j++)B.cube(0x181c1d,p.x,p.y+.20+j*.32,p.z,.39,.145,.48,p.h)
      }
      rail(a,end,side,2.29,.91,0xf4f3df)
      strip(B,r,a,end,side*2.29,0xe5e3d2,.17,.28,.15)
      for(let s=a;s<=end;s+=12){
        let p=r.at(s,side*1.52)
        B.cube(0xcac7b6,p.x,p.y-6,p.z,.66,12,.68,p.h)
      }
    }
    let p=r.get((a+end)/2)
    B.cube(0xadaea5,p.x,p.y-.39,p.z,4.91,.74,end-a+.8,p.h)
  }
  return road
}
function townRoads(scene,B,r,sign,at,road){
  const y=12
  function rect(x,z,w,d,h=0){
    const g=new T.PlaneGeometry(w,d)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/8,uv.getY(i)*d/8)
    let m=mesh(scene,g,road,x,y+h,z);m.rotation.x=-PI/2
  }
  const street=(x1,z1,x2,z2,h=0)=>{
    let l=Math.hypot(x2-x1,z2-z1),vert=x1===x2
    const multi=r.double&&(x1===320||z1===-168&&z2===-168)
    const half=multi?7.61:4.1,kerb=half+.06
    rect((x1+x2)/2,(z1+z2)/2,vert?2*half:l,vert?l:2*half,h)
    for(let i=0;i<l-3;i+=9){
      const x=x1+(x2-x1)*(i+1.5)/l,z=z1+(z2-z1)*(i+1.5)/l
      if(Math.hypot(x-320,z+168)<22||Math.hypot(x,z+168)<6||Math.hypot(x-590,z+168)<6)continue
      B.cube(white,x,y+.024,z,vert?.102:3,.014,vert?3:.102)
      if(multi&&Math.hypot(x-320,z+168)>27.2){
        for(let side of [-1,1])B.cube(white,x+(vert?3.6*side:0),y+.026,z+(vert?0:3.6*side),vert?.12:3,.014,vert?3:.12)
      }
    }
    for(let side of [-1,1])for(let i=1;i<l;i+=2){
      const x=x1+(x2-x1)*i/l+(vert?kerb*side:0),z=z1+(z2-z1)*i/l+(vert?0:kerb*side)
      if(Math.hypot(x-320,z+168)<23.5||Math.hypot(x,z+168)<6.4||Math.hypot(x-590,z+168)<6.4)continue
      B.cube(0xc5c1b5,x,y-.036,z,vert?.23:2,.18,vert?2:.23)
      B.cube(0xaaa99f,x+(vert?side:0),y-.01,z+(vert?0:side),vert?1.8:1.99,.10,vert?1.99:1.8)
    }
  }
  if(r.airport){airportRoads(scene,B,sign,r,rect,at);return}
  street(0,90,0,-164)
  street(-240,-168,900,-168,.004)
  street(320,-580,320,130,.009)
  street(crossX,-172,crossX,-577)
  // The circular carriageway sits above the four approach rectangles.
  const ring=mesh(scene,new T.CircleGeometry(r.double?17.7:circle.outer,96),road,320,y+.015,-168);ring.rotation.x=-PI/2
  let uv=ring.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*4)
  B.put('cylinder',0xc6c2b2,320,y+.04,-168,17.6,.173,17.6)
  let island=mesh(scene,new T.CylinderGeometry(8.55,8.8,.28,80),lit(0x7d9c48),320,y+.095,-168)
  function circlePaint(r0,r1,mat){
    let ring=mesh(scene,new T.RingGeometry(r0,r1,96),mat,320,y+.055,-168);ring.rotation.x=-PI/2
  }
  if(r.double){
    circlePaint(8.82,10.08,lit(0xc5b9a3))
    circlePaint(10.08,10.22,lit(white))
    // Mark the separation between the two lanes along the relevant approach and exit.
    for(let k=461;k<(r.outer?495:539);k+=3.64)strip(B,r,k,k+1.75,r.outer?1.8:-1.8,white,.126,.069)
    const arrowMark=(p,side)=>{
      const at=(d,z)=>offset(p,d,z)
      const draw=(a,b,w=.22)=>line(B,a,b,white,w,.014,.042)
      const stem=at(0,1.18)
      draw(at(0,-2.14),stem)
      draw(stem,at(1.18*side,1.18))
      for(let j of [-1,1])draw(at(1.18*side,1.18),at(.52*side,1.18+j*.62),.24)
      if(side<0){
        draw(stem,at(0,2.7))
        for(let j of [-1,1])draw(at(0,2.7),at(j*.48,1.77))
      }
    }
    for(let s of [408,439]){
      arrowMark(r.at(s,r.outer?3.6:0),1)
      arrowMark(r.at(s,r.outer?0:-3.6),-1)
    }
  }else circlePaint(8.85,9.08,lit(white))
  for(let i=0;i<4;i++){
    let h=i*PI/2,p={x:320,z:-168,y,h,c:Math.cos(h),s:Math.sin(h),grade:0}
    const marker=r.double?offset(p,-10.43,-21.6):offset(p,-6.98,-16.94)
    sign(marker,'giveway','',1.27,1.27,1.97)
    sign(offset(p,0,-8.5),'keep','',.99,.99,1.25)
    const q=r.double?offset(p,-5.13,-18.01):offset(p,-3.84,-14.24)
    // Flared entries: the approach curves around the island before the circular paving begins.
    for(let side of [-1,1]){
      const apron=grid(1,22,(k,j)=>{
        const d=((r.double?6.88:3.4)+k*(.73+Math.pow(j/22,2)*(r.double?5.73:5.21)))*side
        let v=offset(p,d,-24+j*.612)
        return {x:v.x,y:y+.013,z:v.z,u:d/8,v:j*.08}
      })
      mesh(scene,apron,road)
    }
    B.cube(white,q.x,y+.046,q.z,r.double?7.36:5.72,.018,.25,h-(r.double?.36:.47))
  }
  const flat=(x,z,h)=>({x,z,h,c:Math.cos(h),s:Math.sin(h),y,grade:0})
  sign(flat(-4.9,-163.45,0),'stop','',1.22,1.22,2)
  B.cube(yellow,r.stopBar.x,y+.043,r.stopBar.z,4.02,.015,stripeWidth)
  paintStopApproach(scene,flat(r.stopBar.x,r.stopBar.z+4.23,0))
  B.cube(white,0,y+.025,-155.5,.118,.014,16)
  sign(flat(-5,26-44,0),'limit','50',1.06)
  sign(flat(-5.7,-65,0),'place',['Wānaka','Town centre →'],3.14,1.39,2.25)
  const setback=r.double?3.6:0
  sign(flat(223,-173.1-setback,PI/2),'roundwarn','',1.45)
  const label=r.roundExit===1?'← Lakefront':r.roundExit===3?'Town centre →':'↑ Lakefront'
  sign(flat(248,-174.2-setback,PI/2),'place',['Wānaka',label],3.1,1.45)
  if(!r.roundExit){
    sign(flat(535,-173.7,PI/2),'place',['Lakefront','←   Parking'],3.05,1.34)
    at(816,-3.2,'limit',30,1.08)
    at(970,-3.2,'end','',1)
  }
}
function airportRoads(scene,B,sign,r,rect,at){
  const {light}=r.marks,xLight=r.get(light).x
  const base=(x,z,h)=>({x,z,h,c:Math.cos(h),s:Math.sin(h),y:12,grade:0})
  rect(0,0,38,96)
  rect(0,-58.8,7.8,21.8,.002)
  rect(-225,-73,980,8.2,.004)
  rect(-245,-73,8.2,510,.008)
  for(let s=-698;s<245;s+=10){
    if(Math.abs(s+245)<10||Math.abs(s)<8)continue
    B.cube(white,s,12.02,-73,3.1,.016,.105)
  }
  for(let s=-280;s<155;s+=10){
    if(Math.abs(s+73)<10)continue
    B.cube(white,-245,12.023,s,.108,.017,3.11)
  }
  for(let side of [-1,1]){
    B.cube(0xbebfb4,side*18,12.04,0,.19,.12,95)
    B.cube(0xbcbeb4,side*11,12.04,-48,13.9,.12,.2)
    for(let j=-14;j<13;j++){
      B.cube(white,side*7.41,12.025,j*2.97,5.7,.012,.116)
    }
    B.cube(white,side*4.57,12.025,0,.117,.012,83)
    for(let x=-703;x<251;x+=4){
      if(Math.abs(x+245)<7||side===1&&Math.abs(x)<6)continue
      B.cube(0xccc5b5,x,12.01,-73+side*5.1,3.99,.088,2.02)
    }
  }
  B.cube(0xc3bdaa,0,12.003,-67.87,8.2,.021,1.8)
  B.cube(white,-2,12.022,-65,3.84,.018,.20)
  B.cube(white,0,12.02,-55,.126,.017,20)
  B.cube(white,xLight,12.024,-70.99,.29,.022,4)
  B.cube(white,-252,12.024,-75.1,.29,.022,3.9)
  for(let d of [-1,1])B.cube(white,-245+2*d,12.024,-73-7*d,3.97,.02,.25)
  sign(base(-4.86,-65,0),'giveway','',1.23,1.23,2.15)
  sign(base(-5.85,-45,0),'place',['←   City','Car park exit'],2.86,1.29)
  sign(base(-12,-78,0),'place',['Christchurch','←   City centre'],3.7,1.63,2.17)
  sign(base(-4.78,-16,0),'limit',20,1.04)
  for(let [s,n] of r.limits.slice(1))at(s,-3.55,'limit',n,1.12)
  at(559,-3.46,'end','',1)
  r.lamps=[]
  function lights(x,z,h,cross){
    const g=group(scene,x,12,z)
    g.rotation.y=-h
    const dark=lit(0x212526)
    box(g,dark,0,1.91,0,.11,3.82,.105)
    box(g,dark,0,3.33,.02,.636,1.67,.188)
    box(g,lit(0xf7f2db),0,3.33,.006,.709,1.73,.084)
    for(let k=0;k<3;k++){
      let m=solid(0x252626),l=mesh(g,new T.CircleGeometry(.181,28),m,0,3.84-.504*k,.121)
      box(g,dark,0,4.064-.504*k,.187,.421,.024,.236)
      r.lamps.push({m,cross,k})
    }
  }
  for(let d of [-1,1]){
    lights(-245+7*d,-73+5.12*d,-d*PI/2,false)
    lights(-245-6.4*d,-73-5.18*d,-d*PI/2,false)
    lights(-245-5.26*d,-73+6.5*d,d>0?0:PI,true)
  }
}
