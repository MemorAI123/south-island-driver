import {random,clamp,PI} from './roads.js'
export class Ambience{
  constructor(el){
    this.el=el;this.ctx=el.getContext('2d')
    const rnd=random(549)
    this.drops=Array.from({length:495},()=>[rnd(),rnd(),rnd(),rnd()])
    this.status=false;this.bell=-1
  }
  audio(){
    if(this.ac){this.ac.resume();return}
    const ac=this.ac=new AudioContext()
    const gain=this.master=ac.createGain()
    gain.gain.value=0;gain.connect(ac.destination)
    const oscillator=(type,rate,volume)=>{
      const o=ac.createOscillator(),g=ac.createGain()
      o.type=type;o.frequency.value=rate;g.gain.value=volume
      o.connect(g);g.connect(gain);o.start();return {o,g}
    }
    this.motor=oscillator('triangle',43,.11);this.harmonic=oscillator('sine',89,.036)
    const buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
    const data=buf.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.wind=ac.createBiquadFilter();this.wind.type='lowpass'
    const source=ac.createBufferSource();source.buffer=buf;source.loop=true
    this.vol=ac.createGain();this.vol.gain.value=0
    source.connect(this.wind);this.wind.connect(this.vol);this.vol.connect(gain);source.start()
  }
  hush(){
    if(this.ac)this.master.gain.setTargetAtTime(0,this.ac.currentTime,.02)
  }
  update(sim,opts,live,speaking=false){
    if(!this.ac)return
    if(!live||!opts.sound){this.hush();return}
    let c=sim.car,t=this.ac.currentTime,v=Math.abs(c.v),wet=opts.weather===2&&!sim.roof()
    const ease=(a,b)=>a.setTargetAtTime(b,t,.066)
    ease(this.master.gain,(sim.roof()?.74:.55)*(speaking?.35:1))
    if(sim.traffic.railClosed){
      const beat=Math.floor(sim.time*2.6)
      if(beat!==this.bell){
        this.bell=beat
        for(let p of [710,1129,1890]){
          const o=this.ac.createOscillator(),g=this.ac.createGain()
          o.frequency.value=p;g.gain.value=(78/p)*clamp(1-(sim.r.rail.at-sim.loc.s)/180,.1,1)
          g.gain.exponentialRampToValueAtTime(.0001,t+.38)
          o.connect(g);g.connect(this.master);o.start();o.stop(t+.387)
        }
      }
    }
    let rev=39+v*1.72+Math.min(1,v/4)*(v%7)*3.14+Math.max(-.7,c.a)*4
    ease(this.motor.o.frequency,rev);ease(this.harmonic.o.frequency,rev*2.01)
    ease(this.motor.g.gain,.11+Math.max(c.a,0)*.021)
    ease(this.wind.frequency,wet?1750:sim.r.gravel(sim.loc.s)?1110:290+11*v)
    ease(this.vol.gain,.009+v*(sim.r.gravel(sim.loc.s)?.011:.005)+(wet?.071:0))
    let pulse=!!c.signal&&Math.floor((sim.time-c.turnTime)*2.75)%2===0
    if(pulse!==this.status){
      const o=this.ac.createOscillator(),g=this.ac.createGain()
      o.frequency.value=pulse?965:736;g.gain.value=.15
      g.gain.exponentialRampToValueAtTime(.0001,t+.046)
      o.connect(g);g.connect(this.master);o.start();o.stop(t+.048)
      this.status=pulse
    }
  }
  weather(sim,opts){
    const canvas=this.el,c=this.ctx
    if(opts.weather!==2||sim.roof()){canvas.hidden=true;return}
    canvas.hidden=false
    let w=innerWidth,h=innerHeight
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    c.clearRect(0,0,w,h)
    const speed=Math.abs(sim.car.v),time=sim.time
    let sweep=(time%1.58)/1.58
    for(let [u,v,q,k] of this.drops){
      const x=u*w,y=((v+time*(.055+q*.048))%1)*h*.68
      let side=Math.abs(x/w-.5)
      if(side<.41&&y/h>.135&&y/h<.66&&k<.73&&sweep>.14&&sweep<.95)continue
      if(x/w<.4&&x/w>.088&&y/h<.225&&y/h>.037)continue
      let r=.45+q*1.53
      c.beginPath();c.ellipse(x,y,r,r*1.36,.13,0,PI*2)
      c.fillStyle='rgba(26,56,71,.21)';c.fill()
      c.strokeStyle='#eafdff78';c.lineWidth=.68;c.beginPath();c.moveTo(x-r*.45,y+r*.72);c.lineTo(x+r*.54,y+r*.59);c.stroke()
      if(k>.5){
        const yy=(v+time*(.81+q*.36))%1*.65*h
        c.beginPath();c.moveTo(x,yy);c.lineTo(x-2+(u-.5)*speed*.35,yy+8+k*12);c.strokeStyle='#fafcff38';c.stroke()
      }
    }
  }
}
