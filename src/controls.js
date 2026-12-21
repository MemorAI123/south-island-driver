import {clamp,mix,step} from './roads.js'
import {gentleBrake} from './following.js'

// Latch a very short key press so even a down/up pair between rendered
// frames reaches the view, wheel or pedals. The camera still has to reach the target
// before the observation is recorded by RearReview.
const headKeys={KeyJ:-1.87,KeyK:2.89,KeyL:1.87}
const arrowKeys={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1}
export class DriverControls{
  constructor(){this.clear()}
  clear(){
    this.head=0;this.headTime=0;this.held=0
    this.tapped=0;this.steering=0;this.duration=0;this.throttleTime=0
    this.brakeTap=0;this.gasTap=false
  }
  press(code){
    if(headKeys[code]){this.head=headKeys[code];this.headTime=.38}
    if(arrowKeys[code])this.tapped=arrowKeys[code]
    if(code==='KeyS'||code==='ArrowDown')this.brakeTap=1
    if(code==='KeyB')this.brakeTap=Math.max(this.brakeTap,gentleBrake)
    if(code==='KeyW'||code==='ArrowUp')this.gasTap=true
  }
  sample(input,dt,speed=0){
    let {look=0,steer=0,gas=0}=input
    const brake=Math.max(input.brake||0,this.brakeTap)
    const keyboard=this.gasTap||input.keyThrottle
    if(this.gasTap)gas=1
    this.gasTap=false;this.brakeTap=0
    if(look&&look!==this.held){
      this.head=look
      this.headTime=(Math.abs(look)===1.87||Math.abs(look)===2.89) ? .38 : 0
    }
    this.held=look
    if(!look&&this.headTime>0)look=this.head
    this.headTime=Math.max(0,this.headTime-dt)
    if(!steer&&this.tapped)steer=this.tapped
    this.tapped=0
    this.duration=steer&&this.steering===Math.sign(steer)?this.duration+dt:steer?dt:0
    this.steering=Math.sign(steer)
    // Overlapping keys are common on a keyboard. The brake always wins.
    if(brake>.06||input.hand)gas=0
    // Keyboards lack pedal travel. Give a short accelerator press a gentle
    // tip-in, leaving analogue pedals and the dedicated crawl control alone.
    this.throttleTime=gas&&keyboard?this.throttleTime+dt:0
    if(this.throttleTime&&!input.creep){
      const initial=mix(.49,.8,step(2,14,speed))
      gas*=mix(initial,1,step(.1,1.55,this.throttleTime))
    }
    return look===input.look&&steer===input.steer&&gas===input.gas&&brake===input.brake?input:{...input,look,steer,gas,brake}
  }
  steeringAxis(raw,speed,parking){
    if(parking||Math.abs(raw)!==1)return raw
    // Give a brief tap a fine range. Keep full lock at parking speed and
    // the full wheel travel on sustained inputs. Analogue axes pass through.
    const transition=step(2.8,12,speed)*(1-step(.09,.45,this.duration))
    return raw*mix(1,.29,transition)
  }
}

// The lane-keeping aid previously chose whichever lane was closest on each
// frame. That pulled a normal steering tap back towards the closed lane.
// Commit to a smooth trajectory only when the driver actually steers.
export function guidedChange(sim,steer,assist,dt=0){
  const {r,loc:{s,d},car:c,manoeuvre:u}=sim,p=r.change
  if(p&&!u.changed&&s>=p.a+132&&s<p.b-70&&c.v>0&&c.gear>0){
    // Include a manual steering input in the start time, even before the
    // car has moved far enough laterally for the lane sensor to notice.
    if(assist!==2&&steer>.2)u.changeAt??=sim.time-dt
    // A cancelled attempt followed by a fresh one needs a fresh clock.
    if(d<=-5.25&&steer<=0&&(steer<-.2||!u.shift&&c.wheel<.003))u.changeAt=null
  }
  if(!p||assist!==2||s<p.a+132||s>=p.b-70||c.gear<0){
    if(u.shift)u.shift=null
    return false
  }
  if(steer<-.2){u.shift=null;return false}
  if(!u.shift&&!u.changed&&d< -3.6&&steer>.2&&
      (c.signal===1||sim.controls.duration>.25)){
    const length=clamp(c.v*3.45,22,56)
    u.shift={start:s,from:d,length}
  }
  if(!u.shift)return false
  if(steer<=.2&&s>u.shift.start+u.shift.length+5){u.shift=null;return false}
  return true
}
export function changePath(shift,s){
  return mix(shift.from,-1.8,step(shift.start,shift.start+shift.length,s))
}
