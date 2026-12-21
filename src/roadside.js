import {T,mesh,grid,lit,solid,texture,surface} from './graphics.js'
import {PI,offset} from './roads.js'
import {stripeWidth} from './stopping.js'

const white=0xfff9ea,yellow=0xffce21
const ink='#152528',blue='#1058a2',red='#ce201b',paper='#fffefb'
export function paintRoadSign(c,kind,txt){
  if(!['kerb','passlane','merge','dest','finish','closed','crossing','turnback'].includes(kind))return false
  const rect=(bg,edge=bg)=>{
    c.beginPath();c.roundRect(-248,-248,496,496,14);c.fillStyle=bg;c.fill()
    c.strokeStyle=edge;c.lineWidth=14;c.stroke()
  }
  const label=(t,y,size,fill=ink,w=436)=>{
    c.fillStyle=fill;c.font='bold '+size+'px Arial, sans-serif';c.fillText(t,0,y,w)
  }
  if(kind==='turnback'){
    rect('#116445',paper)
    c.strokeStyle=paper;c.lineWidth=29;c.beginPath()
    c.moveTo(-144,114);c.lineTo(-144,-43)
    c.arc(-81,-43,63,PI,2*PI);c.lineTo(-18,60);c.stroke()
    c.fillStyle=paper;c.beginPath();c.moveTo(-61,50);c.lineTo(-18,142);c.lineTo(25,50);c.fill()
    c.translate(130,0);c.scale(.82,1.5)
    label('U-turn',-41,65,paper,225);label('60 m',35,58,paper,217)
  }else if(kind==='dest'||kind==='finish'){
    rect('#11734d',paper)
    c.scale(.98,1.86)
    if(kind==='dest'){
      label(txt[0],-38,87,paper)
      if(txt[1].length===1){
        c.translate(0,62);c.rotate(txt[1]==='↑'?0:txt[1]==='→'?PI/2:-PI/2)
        c.fillStyle=paper;c.beginPath()
        for(const [x,y] of [[-9,49],[9,49],[9,-10],[34,-10],[0,-50],[-34,-10],[-9,-10]])c.lineTo(x,y)
        c.fill()
      }else label(txt[1],64,98,paper)
    }else{
      label(txt[0],-38,88,paper)
      label(txt[1],55,57,paper)
    }
  }else if(kind==='passlane'){
    rect(paper,ink);c.scale(1,1.38)
    label('KEEP LEFT',-94,89);label('UNLESS',0,87);label('PASSING',95,88)
  }else if(kind==='merge'||kind==='closed'){
    rect(kind==='closed'?'#ff8917':'#ffcc28',ink);c.scale(1,1.34)
    label(kind==='closed'?'LEFT LANE':'PASSING LANE',-80,102)
    label(kind==='closed'?'CLOSED':'ENDS',24,100)
    label(kind==='closed'?'AHEAD':'200 m',116,66)
  }else if(kind==='crossing'){
    c.rotate(PI/4);c.fillStyle='#ffbe19';c.fillRect(-169,-169,338,338)
    c.strokeStyle=ink;c.lineWidth=13;c.strokeRect(-165,-165,330,330);c.rotate(-PI/4)
    c.strokeStyle=c.fillStyle=ink;c.lineWidth=22;c.lineCap='round'
    c.beginPath();c.arc(-14,-108,22,0,2*PI);c.fill()
    for(let a of [[-8,-72,-1,-4,-48,73],[-1,-4,49,73],[-81,-8,-11,-66,56,-21]]){
      c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.stroke()
    }
    for(let i=-2;i<=2;i++)c.fillRect(i*38-12,105,28,14)
  }else{
    // Same sign artwork on the street and in the bilingual reference panel.
    const restricted=['no','bus','goods'].includes(txt)
    rect(paper,restricted?red:blue)
    c.scale(1.17,1)
    if(txt==='no'){
      c.fillStyle=blue;c.beginPath();c.arc(0,-74,126,0,2*PI);c.fill()
      c.lineWidth=30;c.strokeStyle=red;c.stroke()
      for(let d of [-1,1]){
        c.beginPath();c.moveTo(-89,-74+d*89);c.lineTo(89,-74-d*89);c.stroke()
      }
    }else if(txt==='bus'||txt==='goods'){
      label(txt==='bus'?'BUS':'LOADING',-143,100,red,360)
      label(txt==='bus'?'STOP':'ZONE P5',-36,96,red,370)
      label(txt==='bus'?'ONLY':'GOODS VEHICLES ONLY',63,50,ink,376)
    }else if(txt==='access'){
      c.fillStyle=blue;c.fillRect(-183,-220,366,275)
      c.strokeStyle=c.fillStyle=paper;c.lineWidth=22
      c.beginPath();c.arc(-23,-64,74,-.15,PI*1.46);c.stroke()
      c.beginPath();c.arc(-32,-179,21,0,PI*2);c.fill()
      c.beginPath();c.moveTo(-35,-150);c.lineTo(-23,-76);c.lineTo(57,-76);c.lineTo(100,1);c.lineTo(132,-13);c.stroke()
      label('PERMIT ONLY',91,50,blue,375)
    }else{
      label('P',-148,174,blue)
      label(txt==='pay'?'60':txt.slice(1),12,173,blue)
      if(txt==='pay')label('PAY BY PLATE',117,45,ink,370)
    }
    c.fillStyle=restricted?red:blue
    c.translate(0,txt==='pay'?187:164);c.scale(1,txt==='pay'?.66:.93)
    c.beginPath()
    for(let [x,y] of [[-13,57],[13,57],[13,-3],[44,-3],[0,-55],[-44,-3],[-13,-3]])c.lineTo(x,y)
    c.fill()
  }
  return true
}

function paintOnRoad(scene,p,words,clr=paper,w=2.72,d=3){
  const c=surface(512);c.textAlign='center';c.textBaseline='middle'
  c.font='bold 183px Arial';c.fillStyle=clr;c.fillText(words,256,256,476)
  const m=mesh(scene,new T.PlaneGeometry(w,d),solid(white,{map:texture(c,false),alphaTest:.4}),p.x,p.y+.047,p.z)
  m.rotation.set(-PI/2,-p.h,0,'YXZ')
}

export function paintStopApproach(scene,p,stop=true){
  paintOnRoad(scene,p,stop?'STOP':'▽',paper,3.08,5.15)
}

export function roadside(scene,B,r,road,{sign,at,strip}){
  const mark=(p,w,d,c=white,y=.05,h=.012)=>B.cube(c,p.x,p.y+y,p.z,w,h,d,p.h,0,0,B.paint,false)
  const median=(p,w,d)=>mark(p,w,d,0xc4bfb3,.072,.155)
  const rect=(p,w,d,y)=>{
    const g=new T.PlaneGeometry(w,d),uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/8,uv.getY(i)*d/8)
    const m=mesh(scene,g,road,p.x,p.y+y,p.z)
    m.rotation.set(-PI/2,-p.h,0,'YXZ')
  }
  for(const z of r.passes){
    const {a,b,taper:t,change}=z
    at(a-41,-5.45,'place',[change?'Two lanes':'Passing lane','Ahead  ↑'],2.93,1.37)
    at(a+t+22,-8.8,'passlane','',2.18,1.61)
    at(change?a+158:b-200,-8.8,change?'closed':'merge','',2.15,1.59)
    for(let s=a+t*.68;s<b-t*.68;s+=9)strip(B,r,s,s+3,-3.6,white,.124)
    if(change){
      for(let s=a+290;s<b-t;s+=6){
        const d=-6.94+Math.min(3.44,(s-a-290)*.112)
        const p=r.at(s,d)
        mark(p,.49,.49,0x262d33,.065,.105)
        B.put('cone',0xff611e,p.x,p.y+.48,p.z,.5,.95,.5)
        B.put('cone',white,p.x,p.y+.61,p.z,.365,.717,.365)
        B.put('cone',0xff611e,p.x,p.y+.76,p.z,.217,.44,.217)
      }
      for(let s of [a+196,a+242])paintOnRoad(scene,r.at(s,-5.4),'↗',paper,2.5,10)
    }
    if(r.journey&&!change){
      // An actual branch for the passing vehicle, clear of the next junction.
      const turn=r.at(b+92)
      const branch=grid(1,50,(i,j)=>{
        const t=j*1.82,p=offset(turn,-Math.min(t*.58,t*t*.023)+(i-.5)*5,t)
        return {...p,y:Math.min(p.y-.02,11.98),u:i,v:j/4}
      })
      mesh(scene,branch,road)
    }
  }
  if(!r.journey)return
  if(r.stockAt){
    at(r.stockAt-117,-4.98,'stock','',1.61)
    for(const side of [-1,1]){
      const p=r.at(r.stockAt,side*11.2)
      rect(p,14.1,5.7,-.034)
      for(const k of [-1,1])for(let f=0;f<5;f++){
        const post=r.at(r.stockAt+3.4*k,side*(5.5+3*f))
        B.cube(0x745747,post.x,post.y+.55,post.z,.18,1.48,.18,post.h)
        if(f>0)for(let h of [.5,1]){
          let q=offset(post,-1.5*side)
          B.cube(0x8f7358,q.x,q.y+h,q.z,3.14,.116,.12,q.h)
        }
      }
    }
  }
  if(r.uturn){
    // Render both directions on a single surface. The route doubles back
    // here, so drawing a normal ribbon twice would create flickering paint.
    const u=r.uturn,o=u.origin,from=u.lo-u.entry,to=242
    const pave=grid(8,to-from,(i,j)=>{
      const f=from+j,d=(u.spread(f)+3.92)*(i/4-1)
      return {...offset(o,d,f),u:d/7.84+.5,v:f/7.6}
    })
    mesh(scene,pave,road)
    const stroke=(p,q,w=.115,y=.028,col=white)=>{
      const dx=q.x-p.x,dz=q.z-p.z
      const mid={...p,x:(p.x+q.x)/2,z:(p.z+q.z)/2,h:Math.atan2(dx,-dz)}
      mark(mid,w,Math.hypot(dx,dz)+.014,col,y)
    }
    // A continuous tapered kerb follows the same edge as the turn check.
    // Extra rows at the ends close the vertical faces across the opening.
    const divider=(start,end)=>{
      const length=end-start
      const kerb=grid(3,length+2,(i,j)=>{
        const f=start+Math.max(0,Math.min(length,j-1))
        const w=Math.max(.04,u.spread(f)-.27)
        const raised=i>0&&i<3&&j>0&&j<length+2
        return {...offset(o,i<2?-w:w,f),y:o.y+(raised?.14:0)}
      })
      mesh(scene,kerb,lit(0xcecabc,{flatShading:true,side:T.DoubleSide}))
      const lawn=grid(1,length-2,(i,j)=>{
        const f=start+1+j,w=Math.max(0,u.spread(f)-.60)
        return {...offset(o,i?w:-w,f),y:o.y+.15}
      })
      mesh(scene,lawn,lit(0x839753))
    }
    let tip=from
    while(tip< -6&&u.spread(tip)<=.5)tip++
    divider(tip,-6);divider(14,to)
    for(let f=from;f<to;f++){
      const gap=f>=-6&&f<14
      for(const side of [-1,1]){
        const edge=(z,lateral)=>offset(o,side*(u.spread(z)+lateral),z)
        stroke(edge(f,3.6),edge(f+1,3.6))
        stroke(edge(f,4.08),edge(f+1,4.08),.33,.03,0xd4cdbb)
        if(f>=tip&&!gap)stroke(edge(f,0),edge(f+1,0),.125)
      }
      if(f<tip&&f%10>=-2&&f%10<=0)mark(offset(o,0,f+.5),.115,1.01)
    }
    for(const f of [-7.2,15.2]){
      for(const side of [-1,1]){
        const p=offset(o,side*(u.radius-1),f)
        mark(p,.13,.14,0xf2efde,.49,1)
        mark(p,.14,.15,0x303434,.79,.32)
        mark(p,.154,.16,0xffbb14,.79,.125)
      }
    }
    // Short guide marks locate the opening and leave the oncoming lane clear.
    for(let i=0;i<7;i++){
      const a=i*PI/7
      stroke(offset(o,-u.radius*Math.cos(a),u.radius*Math.sin(a)),
        offset(o,-u.radius*Math.cos(a+.19),u.radius*Math.sin(a+.19)),.11)
    }
    at(u.entry-60,-5.54,'turnback','',3.02,1.67,2.22)
  }
  const parking=[r.departure,r.park].filter(Boolean)
  for(const a of parking){
    const from=a.lo+9,end=a.hi-9
    median(r.at((from+end)/2,-7.46),2.81,end-from)
    median(r.at((from+end)/2,5.09),2.39,end-from)
    for(let s=from;s<end;s+=3){
      const p=r.at(s,-6.15)
      mark(p,.18,2.96,0xeee7d5,.1,.20)
    }
    for(const z of a.zones){
      const pos=z.a+.6
      const special=z.key==='bus'||z.key==='goods'
      at(pos,-6.37,'kerb',z.key,1.22,1.55,2.06)
      if(z.key==='no'){
        for(let s=z.a;s<z.b;s+=2)strip(B,r,s,Math.min(s+1,z.b),-5.72,yellow,.17,.043)
      }else{
        const c=special?yellow:white
        strip(B,r,z.a,z.b,a.edge,c,.10,.042)
        for(let s of [z.a,z.b])mark(r.at(s,(a.curb+a.edge)/2),a.edge-a.curb,.126,c)
        if(special||z.key==='access'||z.key==='pay'){
          const txt=z.key==='bus'?'BUS':z.key==='goods'?'LOAD':z.key==='access'?'♿':'PAY'
          paintOnRoad(scene,r.at(z.a+10,-4.87),txt,special?'#ffcf16':paper,2,6.6)
        }
      }
    }
  }
  for(const q of r.crossings){
    at(q.at-73,-4.88,'crossing','',1.52)
    for(let i=-4;i<=4;i++)mark(r.at(q.at,i*.812),.422,3.84)
    for(let k of [-1,1]){
      const p=r.at(q.at,k*4.2)
      for(let j=0;j<6;j++)mark(p,.105,.105,j%2?white:0x20262d,.19+j*.375,.38)
      B.put('ball',0xff890b,p.x,p.y+2.38,p.z,.39,.39,.39)
      mark(r.at(q.at-3.2*k,-k*1.78),3.41,.23)
      for(let j=0;j<6;j++)strip(B,r,q.at-12+j*4,q.at-10+j*4,k*3.39,yellow,.125)
      median(r.at(q.at,k*5.3),2.45,52)
    }
  }
  for(const j of r.junctions){
    const o=j.origin,round=j.kind==='round',way=round?j.turn-2:j.turn
    const direction=way<0?'←':way>0?'→':'↑'
    const label=[r.target,direction]
    if(round)at(j.line-111,-5.12,'roundwarn','',1.56)
    at(j.line-76,-5.82,'dest',label,3.16,1.57,2.3)
    if(r.mixed)at(j.line-34,-5.62,'dest',label,2.83,1.42,2.19)
    for(let k=0;k<4;k++){
      const h=o.h+k*PI/2
      const arm={...o,h,c:Math.cos(h),s:Math.sin(h)}
      const approach=round?16:6.36
      rect(offset(arm,0,-59),7.92,118,.016+.002*k)
      for(let s=approach+3;s<49;s+=9)mark(offset(arm,0,-s),.115,3)
      for(let s=53;s<108;s+=9){
        if(k===0||k===(way+2)%4)break
        mark(offset(arm,0,-s),.11,3)
      }
      for(let side of [-1,1]){
        const edge=round?28:8
        mark(offset(arm,3.6*side,-(edge+48)*.5),.11,48-edge)
        median(offset(arm,4.9*side,-(edge+46)*.5),2.03,46-edge)
      }
      if(round){
        // Flared approaches are aligned with the actual traffic path.
        for(let side of [-1,1]){
          const g=grid(1,16,(i,n)=>{
            const p=offset(arm,side*i*(4+Math.max(0,15-n)*.35),-12-n)
            return {...p,y:p.y+.026+k*.001,u:i,v:n/8}
          })
          mesh(scene,g,road)
        }
        const m=offset(arm,-4.98,-13.97);m.h-=.52
        mark(m,4.09,.28)
        sign(offset(arm,-8.49,-14.86),'giveway','',1.47)
        sign(offset(arm,0,-8.04),'keep','',1.03,1.03,1.16)
        for(let s=16;s<24;s+=1)median(offset(arm,0,-s),.27+(24-s)*.23,1.02)
      }else if(k%2===0){
        const stop=j.kind==='stop'
        sign(offset(arm,-4.69,-6.65),stop?'stop':'giveway','',1.52)
        mark(k===0?j.bar:offset(arm,-1.79,-6.37),3.61,stripeWidth,stop?yellow:white)
        const p=offset(arm,-1.79,-10.6)
        paintStopApproach(scene,p,stop)
      }
    }
    if(round){
      const g=new T.CircleGeometry(15.36,88),uv=g.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*4)
      const m=mesh(scene,g,road,o.x,o.y+.031,o.z);m.rotation.x=-PI/2
      for(const [radius,height,tone] of [[8.81,.18,0xd6d0bd],[8.33,.29,0x728844]]){
        mesh(scene,new T.CylinderGeometry(radius,radius,height,72),lit(tone),o.x,o.y+height/2,o.z)
      }
    }
  }
  at(r.length-19,-5.74,'finish',[r.practice?'Wānaka':r.target,'Town centre  ↑'],3.1,1.45,2.25)
}
