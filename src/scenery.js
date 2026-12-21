import {T,color,texture,surface,lit,solid,mesh,panel,grid} from './graphics.js'
import {PI,random,clamp,offset,step} from './roads.js'
import {groundPoint as terrainPoint} from './landscape.js'
const groundPoint=(r,s,d)=>terrainPoint(r,s,d-(d<0?(r.extraLane?.(s)||0):0))

function stamp(type){
  const pine=type===0,grass=type===2,flower=type===3
  const c=surface(512,grass?256:768),rng=random(448+type),h=c.canvas.height
  c.translate(256,h);c.scale(1,-1)
  const dot=(x,y,r,col)=>{
    c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()
  }
  const stroke=(x,y,a,b,w,col)=>{
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
  }
  if(grass){
    for(let j=0;j<9;j++){
      let x=(rng()-.5)*356,scale=.27+rng()*.64
      for(let i=0;i<130;i++){
        let f=2*rng()-1,r=186*scale*(.5+.78*rng())*(1-.36*Math.abs(f))
        let cl=c.createLinearGradient(x,0,x,r)
        cl.addColorStop(0,'#564624');cl.addColorStop(.64,rng()<.6?'#c9a65e':'#bfa34f');cl.addColorStop(1,'#f8df96')
        const start=x+f*24
        c.beginPath();c.moveTo(start-2,0);c.quadraticCurveTo(x+f*64,r*.79,x+f*125*scale,r)
        c.quadraticCurveTo(x+f*64,r*.79,start+3,0);c.fillStyle=cl;c.fill()
      }
    }
  }else if(flower){
    for(let i=0;i<39;i++){
      let x=(rng()-.5)*300,y=252+rng()*494,dx=x*(.9+rng()*.4)
      stroke(x*.56,0,dx,y,6,'#4b6927')
      let purple=rng()>.2
      for(let j=0;j<35;j++){
        let u=1-j/35
        let px=dx*(1-.14*u)+Math.cos(j*2.3)*13*u
        dot(px,y-j*6,5+u*9,purple?(j%2?'#714cba':'#ae83dd'):(j%2?'#d77599':'#ffb9d9'))
      }
      for(let j=0;j<7;j++)stroke(x*.6,0,x+(rng()-.5)*138,90+rng()*230,10,rng()>.5?'#426a32':'#6d883c')
    }
  }else if(pine){
    stroke(0,0,0,705,14,'#473e2d')
    for(let i=0;i<295;i++){
      let y=90+655*i/295,w=240*Math.pow(1-(y-90)/671,.86),x=(.26+rng()*.74)*w*(i%2?-1:1)
      const bright=i/295*.6+rng()*.68+(x>0?.21:0)
      let v=28+bright*28
      const col='rgb('+v+','+(v*1.38)+','+(v*1.06)+')'
      stroke(0,y,x,y-w*.19,3,'#364533')
      for(let j=0;j<31;j++){
        let f=rng(),a=x*f,b=y-f*w*.19
        const l=(1-f*.6)*(w*.18+21)
        stroke(a,b,a+(rng()-.35)*l*Math.sign(x),b-l*(.04+rng()*.82),2+rng()*5,col)
        dot(a,b,3+rng()*6,col)
      }
    }
  }else{
    stroke(0,0,0,440,21,'#594332')
    for(let i=0;i<50;i++){
      let x=(rng()-.5)*354,y=316+rng()*325-Math.abs(x)*.48
      stroke(0,92+rng()*140,x,y,5,'#534637')
    }
    for(let i=0;i<650;i++){
      let a=rng()*2*PI,t=Math.sqrt(rng()),x=Math.sin(a)*t*220,y=468+Math.cos(a)*t*249
      let l=.36+rng()*.44+(y-468)/1180+x/890
      let col='rgb('+(125*l|0)+','+(160*l|0)+','+(78*l|0)+')'
      let r=13+rng()*29
      dot(x,y,r*.73,col)
      for(let j=0;j<27;j++)dot(x+(rng()-.5)*2*r,y+(rng()-.5)*r*1.8,1+rng()*8,col)
    }
  }
  let mat=solid(0xffffff,{map:texture(c,false),alphaTest:.39,side:T.DoubleSide})
  return mat
}
function wire(B,a,b){
  let path=[]
  for(let i=0;i<=8;i++){
    let t=i/8
    path.push(new T.Vector3(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-3.3*t*(1-t),a.z+(b.z-a.z)*t))
  }
  const g=new T.BufferGeometry().setFromPoints(path)
  B.scene.add(new T.Line(g,B.wireMat))
}
function house(B,p,rng,shop=false){
  const width=shop?14:8+rng()*6,depth=7+rng()*4
  const y=shop?4.4:3.15,roof=[0x36434c,0x526065,0x753c31,0x434441][Math.floor(rng()*4)]
  const siding=[0xd7ddd6,0x889ba0,0xe5d9be,0x716455,0xb3b4aa][Math.floor(rng()*5)]
  function cube(c,d,f,k,w,h,a,b=0){
    let q=offset(p,d,f)
    B.cube(c,q.x,p.y+k,q.z,w,h,a,p.h,0,b)
  }
  cube(siding,0,0,y/2-.16,width,y+.4,depth)
  cube(0x9b9787,0,0,.11,width+.07,.45,depth+.06)
  const n=shop?3:4
  for(let i=0;i<n;i++){
    let u=(i+.5)/n*width-width/2
    let w=width/n*.63,v=shop?2.51:1.4
    if(i===1){w=1.4;v=2.51}
    const mid=v>2?1.32:1.76
    cube(0xeeeadd,u,-depth/2,mid,w+.15,v+.21,.165)
    cube(i===1?roof:0x364854,u,-depth/2-.06,mid,w,v,.069)
    cube(0x627a87,u,-depth/2-.11,mid+v*.19,w-.04,v*.47,.02)
    cube(0xeeeadd,u,-depth/2-.122,mid,.05,v,.018)
  }
  if(shop){
    cube(roof,0,0,y,width+.48,.33,depth+.48)
    cube(roof,0,-depth/2-.9,y-.88,width+.12,.23,2.36)
    cube(0xe8e2cf,0,-depth/2-1.92,y-.92,width+.14,.12,.2)
    let ctx=surface(512,88);ctx.fillStyle='#1d4d50';ctx.fillRect(0,0,512,88)
    ctx.font='bold 46px Arial';ctx.fillStyle='#fcf3cd';ctx.textAlign='center'
    ctx.fillText(['BAKERY','KŌWHAI CAFÉ','LAKE LODGE','FRESH • MART','OUTDOORS'][Math.floor(rng()*5)],256,60)
    const spot=offset(p,0,-depth/2-.08)
    let m=panel(B.scene,solid(0xffffff,{map:texture(ctx,false)}),spot.x,p.y+y-.34,spot.z,4.3,.67)
    m.rotation.y=-p.h
  }else{
    for(let d of [-1,1]){
      let q=offset(p,0,d*depth*.25)
      B.cube(roof,q.x,p.y+y+depth*.086,q.z,width+.78,.24,depth*.539+.42,p.h,-d*.32)
    }
    cube(0x73614d,width*.27,0,y+depth*.14,1.04,2.3,.93)
    for(let j=0;j<8;j++){
      const q=offset(p,0,0)
      B.cube(siding,q.x,p.y+y+.1+depth*j/50,q.z,width,.26,depth*.87*(1-j/8),p.h)
    }
  }
}
export function scenery(scene,B,r){
  const rng=random(r.seed*71)
  const mats=[stamp(0),stamp(1),stamp(2),stamp(3)]
  function foliage(type,p,h,w,angle=0,tint=0xffffff){
    const mat=mats[type],count=type<2?3:2
    for(let i=0;i<count;i++)B.put('plane',tint,p.x,p.y+h*.475,p.z,w,h,1,angle+PI*i/count,0,0,mat,type<2)
  }
  const tree=(p,h=9,type=0)=>foliage(type,p,h,h*(type===1?.83:.59),rng()*3,color(0xffffff).multiplyScalar(.65+rng()*.51))
  B.wireMat=new T.LineBasicMaterial({color:0x2f3132,transparent:true,opacity:.56})
  let last
  function pole(p){
    B.cube(0x71593e,p.x,p.y+4.14,p.z,.22,8.4,.22,p.h)
    B.cube(0x71593e,p.x,p.y+7.61,p.z,2.91,.17,.14,p.h)
    for(let d of [-1.24,0,1.24]){
      let a=offset(p,d);a.y+=d===0?8.54:7.87
      B.cube(0x585459,a.x,a.y-.12,a.z,.12,.24,.12,p.h)
      if(last){
        let b=offset(last,d);b.y+=d===0?8.54:7.87
        wire(B,a,b)
      }
    }
    last=p
  }
  if(r.journey){
    // Build each village against its own tangent, leaving the crossing arms
    // and the passing lane clear. Nearby trees sit on the embankments.
    if(r.uturn){
      const o=r.uturn.origin
      for(let f=-146;f<236;f+=19)for(const side of [-1,1]){
        const p=offset(o,side*(24+rng()*5),f)
        p.h+=side*PI/2;p.c=Math.cos(p.h);p.s=Math.sin(p.h)
        house(B,p,rng,rng()>.8)
        tree(offset(o,side*(14+rng()*4),f+6),5+rng()*5,1)
        tree(offset(o,side*(37+rng()*9),f+9),9+rng()*6,0)
        const post=offset(o,side*10.8,f-4)
        B.cube(0x42505c,post.x,post.y+3,post.z,.12,6,.12,post.h)
        const lamp=offset(post,-side*.8)
        B.cube(0x354155,lamp.x,lamp.y+6,lamp.z,1.77,.18,.22,lamp.h)
        B.cube(0xffefbb,lamp.x,lamp.y+5.92,lamp.z,1.54,.09,.21,lamp.h)
      }
      for(let f=-80;f<173;f+=10)if(f< -26||f>30)
        foliage(3,offset(o,rng()*2-1,f),.89,1.9)
    }
    for(let s=-46;s<(r.uturn?r.uturn.lo+50:r.length+90);s+=4){
      if(r.bridge(s,17)||r.atJunction(s,10)||r.rail&&Math.abs(s-r.rail.at)<11||r.stockAt&&Math.abs(s-r.stockAt)<11)continue
      if(r.passes.some(p=>!p.change&&s>p.b+80&&s<p.b+194))continue
      const town=r.village(s)
      for(let d of [-1,1]){
        const edge=r.edge(s,d)
        const pos=(n,f=0)=>{
          const a=r.at(s+f,d*(edge+n))
          a.y-=.114
          return a
        }
        if(town){
          if((s+46)%20===0){
            const q=pos(12.8+rng()*3)
            q.h+=d*PI/2;q.c=Math.cos(q.h);q.s=Math.sin(q.h)
            if(rng()<.89)house(B,q,rng,!!r.atPark(s)||rng()>.65)
            if(rng()>.24)tree(pos(6+rng()*2,5),5+rng()*6,1)
            tree(pos(21+rng()*4,4),8+rng()*5,0)
          }
          if((s+46)%40===0&&d>0){
            const p=pos(3.23)
            B.cube(0x465158,p.x,p.y+3.43,p.z,.105,6.86,.12,p.h)
            const q=offset(p,-1.25),a=offset(p,-2.5)
            B.cube(0x465158,q.x,p.y+6.86,q.z,2.62,.136,.136,p.h)
            B.cube(0x283137,a.x,p.y+6.87,a.z,1.02,.24,.54,p.h)
            B.cube(0xffe7a5,a.x,p.y+6.74,a.z,.86,.038,.45,p.h)
          }
          if(rng()<.33)foliage(3,pos(5.2),.76,1.22,rng()*PI)
        }else{
          if(rng()<.72)foliage(2,pos(1.6+rng()*1.66),.43+rng()*.67,1.36,rng()*PI)
          if(rng()<.16)foliage(3,pos(1.4+rng()*2),.9,1.31,rng()*PI)
          if(rng()<.16)tree(pos(7+rng()*7),5+rng()*9,rng()<.4?1:0)
          if(rng()<.33){
            const q=pos(22+rng()*38);q.y=11.73
            tree(q,9+rng()*9,rng()<.15?1:0)
          }
          if(rng()<.13){
            const p=pos(4+rng()*6)
            B.put('stone',0x82776b,p.x,p.y+.07,p.z,1.68,.98,1.21,rng()*3,rng(),rng())
          }
          if(d===-1&&!r.gravel(s)&&!r.scenic.some(q=>s>=q.a&&s<q.b)){
            const p=pos(3.37)
            B.cube(0x805f4f,p.x,p.y+.48,p.z,.133,1.03,.13,p.h)
            const mid=pos(3.37,2)
            for(let h of [.38,.76])B.cube(0x6e6855,mid.x,mid.y+h,mid.z,.048,.046,4.05,mid.h)
          }
        }
      }
    }
    for(const j of r.junctions.filter(q=>q.kind==='round')){
      for(let i=0;i<43;i++){
        const a=rng()*2*PI,d=rng()*6.7
        let p=offset(j.origin,d*Math.sin(a),d*Math.cos(a));p.y+=.28
        foliage(i%3?3:2,p,.6+rng(),1.18,a)
      }
      for(let k=0;k<3;k++){
        const p=offset(j.origin,3*Math.sin(k*2.09),3*Math.cos(k*2.09));p.y+=.28
        tree(p,4.5+rng()*1.75,1)
      }
    }
    return
  }
  if(r.town){
    const point=(x,z,h=0)=>({x,z,h,y:11.97,s:Math.sin(h),c:Math.cos(h),grade:0})
    if(r.airport){
      for(let d of [-1,1]){
        for(let i=0;i<30;i++){
          let q=point(d*(22+rng()*16),49-i*3.3)
          if(d>0||i<15)tree(q,5+rng()*7,1)
        }
      }
      B.cube(0xbac3c9,-46,16,-31,42,8,24)
      B.cube(0x3a535b,-46,16,-18.92,41,6,.26)
      B.cube(0x323944,-46,20.27,-31,45,.64,27)
      B.cube(0xd2cfc5,86,25,-107,4.5,26,4.5)
      B.cube(0x3c515c,86,37,-107,9,4.2,9)
      B.cube(0x979d9e,86,39.27,-107,10,.55,10)
      B.cube(0x777b7a,86,42,-107,.17,5,.17)
      for(let x=-639;x<145;x+=21){
        if(Math.abs(x+245)<32)continue
        for(let d of [-1,1]){
          if(d>0&&Math.abs(x)<58)continue
          const pos=point(x,-73+d*17,d>0?PI:0)
          house(B,pos,rng,rng()<.52)
          tree(point(x-8,-73+d*9),7+rng()*6,1)
          tree(point(x-4,-73+d*25),10+rng()*7,0)
        }
        if(x%2)pole(point(x,-82,-PI/2))
      }
      for(let z=-260;z<110;z+=21)if(Math.abs(z+73)>30){
        for(let d of [-1,1])house(B,point(-245+15*d,z,d*PI/2),rng,true)
      }
      return
    }
    const streets=[[-205,-168,PI/2,1060],[0,65,0,213],[320,140,0,276],[320,-199,0,320],[590,-199,0,365]]
    for(let [x,z,h,len] of streets){
      const setback=r.double&&(x===320||z===-168)?3.6:0
      last=null
      for(let s=0;s<len;s+=18){
        const p=offset(point(x,z,h),0,s)
        if((Math.abs(p.x-320)<34||Math.abs(p.x)<22||Math.abs(p.x-590)<22)&&Math.abs(p.z+168)<36)continue
        for(let side of [-1,1]){
          if(rng()<.82){
            let q=offset(p,side*(14+setback+rng()*5))
            q.h=h+PI/2*side;q.c=Math.cos(q.h);q.s=Math.sin(q.h)
            house(B,q,rng,h!==0&&p.x>25&&p.x<532&&rng()>.21)
          }
          const pos=offset(p,side*(8.2+setback+rng()*1.15),rng()*5)
          if(rng()<.87)tree(pos,7+rng()*6,1)
          for(let i=0;i<5;i++){
            const q=offset(p,side*(23+setback+rng()*14),rng()*12)
            tree(q,6+rng()*9,rng()<.44?0:1)
          }
          if(s%36===0&&side===-1){
            let a=offset(p,-5.67-setback)
            B.cube(0x383d42,a.x,a.y+3.2,a.z,.11,6.4,.11,h)
            const q=offset(a,1)
            B.cube(0x494f53,q.x,a.y+6.41,q.z,2.04,.105,.103,h)
            let l=offset(a,1.95)
            B.cube(0x242835,l.x,a.y+6.45,l.z,.89,.165,.36,h)
          }
        }
        if(s%54===0)pole(offset(p,6.36+setback))
      }
    }
    for(let i=0;i<27;i++){
      let a=rng()*6.28,t=rng()*6.6
      const p=point(320+Math.sin(a)*t,-168+Math.cos(a)*t);p.y=12.21
      foliage(i%2?3:2,p,.62+rng()*.65,1.21,a)
    }
    for(let i=0;i<7;i++)tree(point(320+rng()*4-2,-168+rng()*4-2),3+rng()*3,1)
    return
  }
  for(let d of [-1,1]){
    for(let i=-42;i<r.length+65;i+=1.8){
      if(r.bridge(i,12)||r.tunnel&&i>r.tunnel.a-11&&i<r.tunnel.b+5||r.rail&&Math.abs(i-r.rail.at)<10)continue
      let s=i+rng()*1.65,p=groundPoint(r,s,d*(4.72+rng()*2.5))
      if(r.farm&&Math.abs(s-968)<6||r.bay&&d===r.bay.side&&Math.abs(s-r.bay.center)<46)continue
      const fr=r.id===1||!!r.tunnel
      if(r.rail&&d===1&&Math.abs(s-r.rail.at)>134){
        const q=groundPoint(r,s,6.4+rng()*11)
        const h=1.2+rng()*2.6
        if(q.y>-3)B.put('stone',rng()>.5?0x554e4b:0x82817b,q.x,q.y,q.z,h,h*1.3,h*1.42,rng()*3,rng(),rng())
      }
      if(r.tunnel){
        const q=groundPoint(r,s,d*(8.5+rng()*26)),h=2+rng()*7
        B.put('stone',rng()>.5?0x575756:0x858483,q.x,q.y+.29,q.z,h,h*1.5,h*1.3,rng()*3,rng(),rng())
      }
      if(p.y>1.2)foliage(2,p,.27+rng()*.72,.85+rng()*1.44,rng()*2,fr?0x82b564:r.farm?0xbedc88:0xffffff)
      if(rng()<.41&&r.id===0&&p.y>3){
        let q=groundPoint(r,s,d*(4.56+rng()*.91));foliage(3,q,.6+rng()*.63,1.07,rng()*3)
      }
      if(rng()<.34){
        const q=groundPoint(r,s,d*(5+.6*rng()+rng()*7))
        let h=.25+rng()**2*(r.id===2?1.66:1.42)
        if(q.y>-.35)B.put('stone',rng()>.4?0x77756b:0x9d9986,q.x,q.y-.07,q.z,h*1.74,h,h*1.43,rng()*3,rng(),rng())
      }
    }
    for(let s=-65;s<r.length+96;s+=r.id===1?1.5:r.id===2?11:4){
      if(r.bridge(s,31)||r.tunnel&&s>r.tunnel.a-18&&s<r.tunnel.b+15||r.rail&&Math.abs(s-r.rail.at)<8)continue
      if(r.rail&&d===1&&Math.abs(s-r.rail.at)>170)continue
      if(r.rail||r.tunnel){
        for(let j=0;j<(r.rail?3:2);j++){
          const q=groundPoint(r,s+j,d*(9+rng()*46))
          if(q.y>3&&(!r.tunnel||s>r.tunnel.b+55||rng()<.12))tree(q,4+rng()*10,1)
        }
        continue
      }
      if(r.id===0&&d>0)continue
      if(r.id===1){
        for(let j=0;j<5;j++){
          const q=groundPoint(r,s+j,d*(10.7+rng()*(j===0?5:58)))
          tree(q,6+rng()*14,rng()>.38?1:0)
        }
        const q=groundPoint(r,s,d*(6.9+rng()*2.4));tree(q,1.8+rng()*1.8,1)
      }else if(r.id===0){
        if(rng()<.29||s<32)tree(groundPoint(r,s,d*(10+rng()*21)),4+rng()*10,rng()>.8?1:0)
        if(rng()<.52)tree(groundPoint(r,s,d*(27+rng()*132)),6+rng()*14,0)
      }else if(rng()<.18)tree(groundPoint(r,s,d*(18+rng()*94)),4+rng()*8,0)
    }
    if(r.id===0&&d>0){
      for(let s of [288,291,767,811,962,1890,1904,3190,3200])tree(groundPoint(r,s,6.5),7+rng()*4,1)
    }
    if(r.id===0&&d<0||r.id===2||r.farm){
      for(let s=-40;s<=r.length+56;s+=4){
        if(r.farm&&(Math.abs(s-968)<7||s>1115&&d===1))continue
        const a=groundPoint(r,s,d*6.45),b=groundPoint(r,s+4,d*6.45)
        B.cube(0x76644c,a.x,a.y+.46,a.z,.123,1.21,.12,a.h,0,.06*rng())
        for(let h of [.43,.88]){
          const dx=b.x-a.x,dz=b.z-a.z
          B.cube(0x756d56,(a.x+b.x)/2,(a.y+b.y)/2+h,(a.z+b.z)/2,.027,.031,Math.hypot(dx,dz,b.y-a.y),Math.atan2(dx,-dz),Math.atan2(b.y-a.y,4),0,B.material,false)
        }
      }
    }
  }
  if(r.id===0||r.id===2||r.farm){
    for(let s=-27;s<r.length+50;s+=73)if(!r.farm||Math.abs(s-968)>10)pole(groundPoint(r,s,-7.6))
    for(let j=0;j<15;j++){
      let s=rng()*r.length
      for(let k=0;k<6;k++){
        let p=groundPoint(r,s+k*2,-9-rng()*13)
        B.put('ball',0xe3dfc6,p.x,p.y+.55,p.z,1.23,.72,.68,p.h)
        let q=offset(p,.52);B.put('ball',0x685e50,q.x,p.y+.56,q.z,.4,.5,.36,p.h)
        for(let d of [-.33,.33]){
          let a=offset(p,d)
          B.cube(0x685e50,a.x,p.y+.18,a.z,.11,.5,.21,a.h)
        }
      }
    }
  }
}
