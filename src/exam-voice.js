import {examCommand} from './assessment.js'
import {parkingInstruction} from './park-assist.js'
import {aidLines} from './voice-lines.js'

// A single Web Audio source plays at a time. Decode only recordings the
// current test uses. Cancelling a decode must also cancel its eventual start.
export class ExamVoice{
  constructor(recordings,open,changed=()=>{}){
    this.recordings=recordings
    this.open=open
    this.changed=changed
    this.decoded=new Map()
    this.serial=0
    this.active='';this.preview=false;this.failed=false
    this.command='';this.aid='';this.given=false
  }
  unlock(){
    // Called directly from a start, preview, resume or replay gesture.
    try{
      this.ac??=this.open()
      if(this.ac?.state==='suspended')this.ac.resume().catch(()=>{})
    }catch{this.ac=null}
  }
  stop(){
    ++this.serial
    clearTimeout(this.timer)
    const node=this.source
    if(node){
      node.onended=null
      node.stop()
      node.disconnect()
    }
    this.source=null
    this.active=''
    this.preview=false
  }
  pause(){
    if(this.failed&&!this.preview)this.command=''
    if(this.active&&!this.preview){
      if(this.active===this.command)this.command=''
      else this.given=false
    }
    this.stop()
    this.failed=false
    this.changed()
  }
  reset(){
    this.command='';this.aid='';this.given=false
    this.pause()
  }
  decode(id){
    if(!this.decoded.has(id)){
      const bytes=Uint8Array.from(atob(this.recordings[id].wav),c=>c.charCodeAt(0))
      this.decoded.set(id,this.ac.decodeAudioData(bytes.buffer))
    }
    return this.decoded.get(id)
  }
  async play(id,preview=false){
    this.stop()
    const serial=this.serial
    this.active=id;this.preview=preview;this.failed=false
    this.changed()
    const fail=()=>{
      if(serial!==this.serial)return
      this.stop()
      this.decoded.delete(id)
      this.failed=true;this.preview=preview
      this.changed()
    }
    try{
      if(!this.ac)this.unlock()
      const ac=this.ac
      if(!ac||ac.state==='closed')return fail()
      // A blocked device must never leave the driver without a direction.
      this.timer=setTimeout(fail,3000)
      const [buffer]=await Promise.all([this.decode(id),ac.state==='running'?null:ac.resume()])
      if(serial!==this.serial)return
      if(ac.state!=='running')return fail()
      clearTimeout(this.timer)
      const node=ac.createBufferSource()
      node.buffer=buffer
      node.connect(ac.destination)
      node.onended=()=>{
        if(serial!==this.serial)return
        node.disconnect();this.source=null;this.active='';this.preview=false
        this.changed()
      }
      node.start()
      this.source=node
    }catch{fail()}
  }
  sample(){
    if(this.preview&&this.active){this.pause();return}
    this.unlock()
    return this.play('third',true)
  }
  repeat(sim){
    if(!sim.r.exam||!sim.examConfig?.englishVoice||sim.hit||sim.finished||sim.failed||sim.abandoned)return
    this.unlock()
    this.command=examCommand(sim)
    this.given=false
    return this.play(this.command)
  }
  update(sim,holding=false){
    if(!sim.r.exam||!sim.examConfig?.englishVoice||sim.hit||sim.finished||sim.failed||sim.abandoned){
      if(this.active||this.command)this.reset()
      return
    }
    const id=examCommand(sim)
    // Drivers who release U as soon as parking ends do not need the prompt.
    // If it has already started, let it finish before giving the next task.
    if(id==='parked'&&sim.time-sim.parking.parkedAt<.75)return
    if(id==='resume'&&this.active==='parked')return
    if(id!==this.command){
      this.command=id
      this.aid='';this.given=false
      this.play(id)
    }
    if(id==='parked')return
    // Aids may request a check while stationary. Discard outdated steps
    // instead of queuing them behind a longer examiner instruction.
    const m=sim.parking,a=m?.aid
    let cue=''
    if(sim.examConfig.parkingAid&&m&&!m.finished&&(a?.active||a?.cancelled)&&Math.abs(sim.car.v)<.06){
      const step=parkingInstruction(sim)
      if(step)cue=step.voice||(!holding?'assist':'')
      if(holding&&cue==='move')cue=''
    }
    if(cue!==this.aid){
      // Short checks can finish naturally. Interrupt an obsolete instruction
      // to move if traffic arrives or the driver takes control.
      if(aidLines[this.active]&&['brake','release','adjust','wait'].includes(cue)){
        this.stop()
        this.changed()
      }
      this.aid=cue;this.since=sim.time;this.given=false
    }
    if(cue&&!this.given&&!this.active&&!this.failed&&sim.time-this.since>1){
      this.given=true
      this.play(cue)
    }
  }
}
