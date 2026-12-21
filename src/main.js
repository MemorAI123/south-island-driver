import {makeRoute,clamp,routes,lessons} from './roads.js'
import {makeDrive,destinations} from './journey.js'
import {instructor} from './assessment.js'
import {placementCue,lessonTip,controlHint} from './coaching.js'
import {gradeName} from './rubric.js'
import {parkingPrompt} from './park-assist.js'
import {reversingChecks} from './parking.js'
import {practicePrefKey,practiceSettings,practicePlan,isTrip,firstDrive} from './setup.js'
import {examSettings,examPrefKey,driveSettings,recentErrors,listeningOnly} from './exam.js'
import {ExamVoice} from './exam-voice.js'
import examRecordings from '../assets/exam-en.json'
import {examNote,voiceNote,updateParkingHUD} from './training.js'
import {World} from './world.js'
import {Simulation,blankInput} from './simulation.js'
import {Ambience} from './ambience.js'
import {gentleBrake} from './following.js'
import {activeTimers,complete,timerLabel} from './timing.js'
import {$,icon,menu,top,assistNames} from './menu.js'

function roll(previous){
  const seed=100000+Math.floor(Math.random()*900000)
  return seed===previous?100000+(seed-99999)%900000:seed
}
const opts={seed:roll(),checks:0,rearMode:0,lesson:-1,scores:[],weather:0,assist:1,seat:0,feedback:true,parkingAid:true,demo:false,sound:false,usedDemo:false}
let world,sim,panel='',running=false,loading=true,needDraw=true
let holdingAssist=false
let recovery=0,lastTime=0,accum=0,pan=0,mouse=null,liveTick=0,qualityTicks=0,qualityTime=0
const keys=new Set(),sound=new Ambience($('rain'))
const speaker=new ExamVoice(examRecordings,()=>{
  sound.audio()
  return sound.ac
},voiceState)
function voiceState(){
  const playing=!!speaker.active
  $('repeatVoice').classList.toggle('playing',playing&&!speaker.preview)
  const sample=$('card').querySelector('[data-action="voiceSample"]')
  if(!sample)return
  const listening=playing&&speaker.preview
  sample.setAttribute('aria-pressed',String(listening))
  sample.innerHTML=listening?'■ 停止':'<span aria-hidden="true">▶</span> 试听'
  const setup=panel==='exam'?opts.examDraft:sim?.examConfig
  if(!setup)return
  const note=$('card').querySelector('[data-voice-note]')
  note.textContent=speaker.failed&&speaker.preview?'试听未能播放，请检查浏览器声音权限，再点试听。':
    listening?(listeningOnly(setup)?'正在试听英文口令…':'试听 · 前方环岛走第三出口。'):voiceNote(setup,panel==='pause')
}
function saveExam(setup){
  lastExam=examSettings(setup,opts.weather)
  try{localStorage.setItem(examPrefKey,JSON.stringify(lastExam))}catch{}
  return lastExam
}
function voiceOptionChanged(el){
  const key=el.dataset.voiceOption,paused=panel==='pause'&&sim.r.exam
  if(!['englishVoice','chineseHints'].includes(key)||(!paused&&panel!=='exam'))return
  const setup=paused?sim.examConfig:opts.examDraft
  const updated={...setup,[key]:el.checked}
  if(!updated.englishVoice)updated.chineseHints=true
  speaker.pause()
  if(paused){
    sim.examConfig=saveExam(updated)
    if(key==='englishVoice')speaker.reset()
    renderMenu()
    $('card').querySelector('[data-voice-option="'+key+'"]')?.focus({preventScroll:true})
  }else{
    opts.examDraft=updated
    const zh=$('card').querySelector('[data-voice-option="chineseHints"]')
    zh.disabled=!updated.englishVoice;zh.checked=updated.chineseHints
    $('card').querySelector('[data-feedback-row]').hidden=listeningOnly(updated)
    $('examSettingNote').textContent=examNote(updated)
    voiceState()
  }
}
const bests={}
let lastExam=null,lastPractice=practiceSettings()
try{lastPractice=practiceSettings(JSON.parse(localStorage.getItem(practicePrefKey)))}catch{}
try{lastExam=JSON.parse(localStorage.getItem(examPrefKey))}catch{}
try{
  const last=localStorage.getItem('southern-drive-last-route')
  if(/^[1-9][0-9]{5}$/.test(last))opts.lastTrip=Number(last)
}catch{}
try{Object.assign(bests,JSON.parse(localStorage.getItem('southern-routes-best-v1')||'{}'))}catch{}
for(let el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i)
function fail(err){
  console.error(err);$('loading').hidden=false
  $('loadText').textContent='无法启动 3D 驾驶画面。请用启用硬件加速的 Edge 或 Chrome 打开。 '+err.message
}
function dismissMenu(){
  // Do not let a hidden radio or select swallow the next driving shortcut.
  if($('card').contains(document.activeElement))document.activeElement.blur()
  panel='';$('shade').hidden=true
}
function load(id,start=0,play=false,demo=false,lesson=-1,drive=null){
  speaker.reset()
  if(drive?.mode==='exam'&&drive.examConfig.englishVoice)speaker.unlock()
  recovery=0;$('curtain').hidden=true
  loading=true;running=false;dismissMenu();$('loading').hidden=false
  $('loadText').textContent='正在准备山路和车辆…'
  sound.hush()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    try{
      if(!world)world=new World($('road'))
      const variant=drive?[drive.mode,drive.seed,drive.minutes].join('-'):lessons[lesson]?.[5]??null
      const r=world.r?.id===id&&world.r.variant===variant?world.r:drive?makeDrive(drive.mode,drive.seed,drive.minutes):makeRoute(id,variant)
      if(r!==world.r)world.load(r)
      opts.lesson=lesson
      sim=new Simulation(r,r.points[start][0],lessons[lesson]?.[2],drive&&drive.mode!=='uturn'?0:opts.rearMode,drive?.examConfig)
      opts.demo=opts.usedDemo=demo
      world.frame=0;release()
      $('hud').hidden=false
      loading=false;running=play;top(sim,driveSettings(sim,opts))
      draw();$('loading').hidden=true
      lastTime=performance.now();accum=0;qualityTicks=qualityTime=0
    }catch(err){fail(err)}
  }))
}
function training(mode,seed,minutes=20,demo=false,examConfig=null){
  if(mode==='exam'){
    saveExam(examConfig)
  }
  if(mode==='mix'){
    opts.seed=opts.lastTrip=seed
    try{localStorage.setItem('southern-drive-last-route',String(seed))}catch{}
  }
  if(opts.sound)sound.audio()
  load(8,0,true,demo,-1,{mode,seed,minutes,examConfig:mode==='exam'?lastExam:null})
}
function again(demo=false){
  const r=sim.r
  training(r.mode,r.seed,r.park?.minutes||20,demo&&r.practice,sim.examConfig)
}
const ended=()=>sim.finished||sim.hit||sim.failed||sim.abandoned
function toggleMirror(side=0){
  if(loading||panel)return
  if(!running)return
  sim.controls.headTime=0
  sim.review.toggleMirror(sim.time,side)
  needDraw=true
}
function practice(index,demo=false){
  const [id,from]=lessons[index]
  if(opts.sound)sound.audio()
  $('hud').hidden=false
  load(id,from,true,demo,index)
}
function begin(demo=false){
  if(loading||panel||demo&&sim.r.silent)return
  if(opts.sound)sound.audio()
  if(!running)return show('practice')
  opts.demo=demo;opts.usedDemo||=demo
  if(demo&&sim.car.gear<0){sim.car.v=0;sim.car.gear=1}
  needDraw=true
}
function release(){holdingAssist=false;sim?.controls.clear();keys.clear();parkPress=false;mouse=null;pan=0;padSignal=[false,false];padMirror=null}
function renderMenu(){
  opts.inDrive=running
  menu(panel,sim,opts,bests)
}
function show(type,preset){
  if(loading)return
  if(type==='memo'){
    opts.memoFrom=panel
    opts.memoScroll=$('card').scrollTop
  }
  if(type==='exam'&&panel!=='exam'){
    opts.checks=0
    opts.examDraft={...examSettings(sim.examConfig||lastExam,0)}
  }
  if(type==='practice'){
    if(!['practice','signs'].includes(panel)){
      opts.practiceDraft=practiceSettings(lastPractice)
      if(sim.r.mixed)opts.seed=sim.r.seed
    }
    if(preset)opts.practiceDraft=practiceSettings({...opts.practiceDraft,...preset})
    if(preset&&isTrip(opts.practiceDraft))opts.seed=roll(opts.seed)
  }
  if((type==='help'||type==='pause')&&running&&sim.r.silent)type='pause'
  speaker.pause()
  panel=type;release()
  sound.hush();$('hud').hidden=true
  renderMenu()
}
function startPractice(demo){
  const p=practiceSettings(opts.practiceDraft)
  if(isTrip(p)&&(!/^[1-9][0-9]{5}$/.test($('tripCode')?.value)||demo))return
  const plan=practicePlan(p,opts.seed)
  lastPractice=p
  try{localStorage.setItem(practicePrefKey,JSON.stringify(p))}catch{}
  for(const key of ['assist','mixAssist','weather','rearMode','feedback','parkingAid','seat'])opts[key]=p[key]
  if(plan.mode)return training(plan.mode,plan.seed,plan.minutes,demo)
  if(opts.sound)sound.audio()
  load(plan.id,plan.start,true,demo,plan.lesson)
}
function resume(){
  if(speaker.preview)speaker.pause()
  if(sim.examConfig?.englishVoice)speaker.unlock()
  if(panel==='memo'){
    panel=opts.memoFrom
    renderMenu()
    $('card').scrollTop=opts.memoScroll
    $('card').querySelector('[data-action=memo]')?.focus({preventScroll:true})
    return
  }
  if(panel==='signs')return show('practice')
  if(ended()&&!(sim.r.mixed&&sim.hit&&!sim.abandoned)){show(sim.hit?'hit':'finish');return}
  dismissMenu();$('hud').hidden=false;needDraw=true;world.frame=0
  top(sim,driveSettings(sim,opts))
}
function togglePause(){
  if(panel)resume()
  else if(running)show('pause')
}
function reset(){
  if(sim.r.exam)return
  if(sim.r.practice){again();return}
  sim.reset();release();opts.demo=false;running=true;resume()
}
function assist(v){
  opts.assist=v;top(sim,driveSettings(sim,opts));needDraw=true
  if(!panel)sim.notify(assistNames[v],1.7)
}
function weather(v){opts.weather=v;world.frame=0;needDraw=true;top(sim,driveSettings(sim,opts))}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{sim.notify('当前窗口不支持全屏，请在浏览器中按 F11');needDraw=true}
}
$('card').oninput=e=>{
  if(e.target.id!=='tripCode')return
  const good=/^[1-9][0-9]{5}$/.test(e.target.value)
  $('card').querySelector('[data-action="startPractice"]').disabled=!good
  $('tripPlace').textContent=good?destinations[Number(e.target.value)%destinations.length]:'请输入六位编号'
  if(good)opts.seed=Number(e.target.value)
}
$('card').onchange=e=>{
  const el=e.target,field=el.dataset.examChoice||el.dataset.practiceChoice
  if(el.dataset.voiceOption)return voiceOptionChanged(el)
  if(field&&['exam','practice'].includes(panel)){
    const value=Number(el.value),draft=panel==='exam'?opts.examDraft:opts.practiceDraft
    draft[field]=['feedback','parkingAid'].includes(field)?!!value:value
    if(panel==='exam')$('examSettingNote').textContent=examNote(draft)
    else if(['group','lesson','task','route','from','stay','parkingAid'].includes(field)){
      if(field==='route'){
        draft.from=0
        if(isTrip(draft))opts.seed=roll(opts.seed)
      }
      renderMenu()
      const selector='[name="practice-'+field+'"]:checked,select[data-practice-choice="'+field+'"]'
      $('card').querySelector(selector)?.focus({preventScroll:true})
    }
    return
  }
  if(el.dataset.ready!=null){
    opts.checks=Number(el.checked)
    $('card').querySelector('[data-action="sit"]').disabled=!opts.checks
  }
}
$('card').onclick=e=>{
  const action=e.target.closest('button')?.dataset.action
  if(!action)return
  const [k,a]=action.split('-'),n=Number(a)
  if(k==='voiceSample'&&(panel==='exam'||panel==='pause'&&sim.r.exam))return speaker.sample()
  if(k==='exam'||k==='signs'||k==='help'||k==='memo')return show(k)
  if(k==='practiceSetup')return show('practice')
  if(k==='warmup')return show('practice',firstDrive)
  if(k==='continueLesson'){
    opts.practiceDraft=practiceSettings({...lastPractice,group:1,lesson:n,assist:opts.assist,weather:opts.weather,seat:opts.seat,rearMode:opts.rearMode})
    return startPractice(false)
  }
  if(k==='focus')return show('practice',{group:1,lesson:n})
  if(k==='uturn')return show('practice',{group:1,lesson:lessons.length,assist:2,feedback:true})
  if(k==='parking')return show('practice',{group:2,...(a?{task:n}:sim.r.exam?{task:1}:{})})
  if(k==='home')return load(0)
  if(k==='fresh')return show('practice',{group:0,route:routes.length})
  if(k==='reroll')opts.seed=roll(opts.seed)
  if(k==='lasttrip'&&opts.lastTrip)opts.seed=opts.lastTrip
  if(k==='parkdemo')return again(true)
  if(k==='startPractice'||k==='watch')return startPractice(k==='watch')
  if(k==='sit'&&opts.checks)return training('exam',202612,20,false,opts.examDraft)
  if(k==='again')return again()
  if(k==='end'){sim.abandoned=true;recovery=0;$('curtain').hidden=true;return show('finish')}
  if(k==='replay')return practice(opts.lesson,true)
  if(k==='showdemo'){
    if(opts.lesson>=0)return practice(opts.lesson,true)
    resume();begin(true);return
  }
  if(k==='restart'&&opts.lesson>=0)return practice(opts.lesson)
  if(k==='next')return show('practice',{group:0,route:(sim.r.id+1)%routes.length,from:0})
  if(k==='restart'){
    if(opts.sound)sound.audio()
    return load(sim.r.id,sim.r.points.findIndex(([s])=>s===sim.start),true)
  }
  if(k==='reset')return reset()
  if(k==='close')return resume()
  if(k==='assist')assist(n)
  if(k==='eye'){opts.seat=n-1;needDraw=true;world.frame=0}
  if(k==='weather')weather(n)
  if(k==='rear'&&sim.r.rearMode==null){
    opts.rearMode=n;sim.setRear(n);needDraw=true;world.frame=0
  }
  renderMenu()
}
$('shade').onclick=e=>{if(e.target===$('shade')&&!sim.hit&&!sim.finished)resume()}
$('routes').onclick=()=>show(sim.r.exam?'exam':'practice')
$('examIntro').onclick=()=>show('exam')
$('practiceIntro').onclick=()=>show('practice')
$('checkBack').onclick=()=>toggleMirror(0)
$('rearDetail').onclick=()=>toggleMirror(sim.review.side)
function repeatCommand(){
  if(running&&!panel&&!loading&&sim.r.exam&&sim.examConfig.englishVoice)speaker.repeat(sim)
}
$('repeatVoice').onclick=repeatCommand
$('pause').onclick=togglePause
$('help').onclick=()=>show('help')
$('full').onclick=fullscreen
$('quick').onclick=()=>assist((opts.assist+1)%3)
$('weather').onclick=()=>!sim.r.silent&&weather((opts.weather+1)%3)
$('demoFlag').onclick=()=>begin(false)
$('sound').onclick=()=>{
  opts.sound=!opts.sound
  if(opts.sound){try{sound.audio()}catch{opts.sound=false;sim.notify('此设备未开启声音')}}
  top(sim,driveSettings(sim,opts));needDraw=true
}
let padSignal=[false,false],padMirror=null,parkPress=false
const mirrorKeys=['KeyZ','KeyX','KeyC']
const touchPointer=matchMedia('(pointer:coarse)')
const touchMirrors=mirrorKeys.map(k=>document.querySelector('[data-key='+k+']'))
const drive=new Set('ArrowUp ArrowDown ArrowLeft ArrowRight KeyW KeyA KeyS KeyD KeyB KeyU Space'.split(' '))
function down(key){
  if(loading)return
  if(key==='Escape'||key==='KeyP'){togglePause();return}
  if(key==='KeyR'&&running&&(!panel||sim.hit)&&!sim.r.exam&&!sim.abandoned&&!recovery){reset();return}
  if(panel&&['KeyM','KeyY','KeyH'].includes(key)&&panel===({KeyM:'practice',KeyY:'exam',KeyH:'help'})[key])return resume()
  if(key==='KeyY')return show('exam')
  if(key==='KeyM')return show('practice')
  if(key==='KeyT')return show('practice',{group:1})
  if(key==='KeyI')return show('practice',{group:2})
  if(key==='KeyN')return show('practice',{group:0,route:routes.length})
  if(panel)return
  if(key==='KeyO'&&sim.r.exam&&sim.examConfig.englishVoice)return repeatCommand()
  if(key==='KeyH')return show('help')
  if(key==='KeyF')return fullscreen()
  if(!running){
    if(key==='Enter'||key==='KeyG'||drive.has(key))show('practice')
    return
  }
  if(drive.has(key)&&opts.demo)begin(false)
  if(mirrorKeys.includes(key))return toggleMirror(mirrorKeys.indexOf(key)-1)
  if(!opts.demo)sim.controls.press(key)
  if(key==='KeyG')begin(!opts.demo)
  else if(key==='KeyQ'||key==='KeyE'){
    if(opts.demo)begin(false)
    sim.toggleSignal(key==='KeyQ'?-1:1)
  }else if(key==='KeyV'){begin(false);sim.reverse()}
  keys.add(key)
  if(key==='Space'&&sim.parking&&!sim.parking.finished)parkPress=true
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||panel&&e.target.matches?.('input,select')&&e.code!=='Escape')return
  if((e.code==='Space'||e.code==='Enter')&&e.target.closest?.('button')&&e.target.matches(':focus-visible'))return
  if(drive.has(e.code))e.preventDefault()
  if(!e.repeat)down(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
for(let btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);down(btn.dataset.key)}
  btn.onlostpointercapture=()=>keys.delete(btn.dataset.key)
}
$('road').onpointerdown=e=>{
  if(panel||loading||!running)return
  const mirror=world.mirrorAt(e.clientX,e.clientY)
  if(mirror!=null){toggleMirror(mirror);return}
  mouse={x:e.clientX};$('road').setPointerCapture(e.pointerId)
}
$('road').onpointermove=e=>{if(mouse)pan=clamp((e.clientX-mouse.x)/innerWidth*4.5,-2.94,2.94)}
$('road').onlostpointercapture=()=>{mouse=null;pan=0}
const autoPause=()=>{
  if(speaker.preview)speaker.pause()
  release()
  if(running&&!panel&&!loading)show('pause')
}
window.addEventListener('blur',autoPause)
window.addEventListener('pagehide',()=>speaker.pause())
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause()})
window.addEventListener('resize',()=>{world?.resize();needDraw=true})
document.addEventListener('click',e=>{if(e.detail>0)e.target.closest?.('button')?.blur()})
function input(){
  const hit=(a,b)=>Number(keys.has(a)||keys.has(b))
  const i=blankInput()
  i.gas=hit('ArrowUp','KeyW');i.brake=hit('ArrowDown','KeyS')||(keys.has('KeyB')?gentleBrake:0)
  i.keyThrottle=!!i.gas
  i.steer=hit('ArrowRight','KeyD')-hit('ArrowLeft','KeyA')
  i.parkAssist=keys.has('KeyU')
  i.creep=keys.has('ShiftLeft')||keys.has('ShiftRight')
  i.hand=parkPress||keys.has('Space');i.look=pan||(hit('KeyK')?2.89:(hit('KeyL')-hit('KeyJ'))*1.87)
  const pad=navigator.getGamepads?.()[0]
  if(pad&&pad.mapping==='standard'&&pad.axes.length>=3&&pad.buttons.length>=8){
    const dead=v=>Math.abs(v)<.12?0:Math.sign(v)*((Math.abs(v)-.12)/.88)**1.55
    i.gas=Math.max(i.gas,pad.buttons[7].value);i.brake=Math.max(i.brake,pad.buttons[6].value)
    const side=pad.buttons[15]?.pressed?1:pad.buttons[14]?.pressed?-1:pad.buttons[3]?.pressed?0:null
    if(side!=null&&side!==padMirror)toggleMirror(side)
    padMirror=side
    i.parkAssist||=!!pad.buttons[1]?.pressed
    i.hand||=!!pad.buttons[0]?.pressed;i.creep||=!!pad.buttons[2]?.pressed
    i.steer=dead(pad.axes[0])||i.steer;i.look=dead(pad.axes[2])*1.87||i.look
    for(let k=0;k<2;k++){
      const press=pad.buttons[4+k].pressed
      if(press&&!padSignal[k]){if(opts.demo)begin(false);sim.toggleSignal(k===0?-1:1)}
      padSignal[k]=press
    }
    if(opts.demo&&(i.gas>.1||i.brake>.1||Math.abs(i.steer)>.16))begin(false)
  }else padMirror=null
  return i
}
function showErrors(){
  const errors=recentErrors(sim),box=$('examErrors')
  box.hidden=!errors.length
  const text=errors.map(e=>gradeName[e.severity]+'　'+e.text).join('\n')
  if(box.textContent!==text)box.textContent=text
}
function draw(){
  const {r,car:c,loc:{s},time}=sim
  const back=sim.rear,showMirror=running&&sim.review.focus!=null&&!panel
  const settings=driveSettings(sim,opts)
  const quiet=!!r.silent||settings.feedback===false&&!opts.demo
  if(running&&!panel&&!loading&&r.exam)speaker.update(sim,holdingAssist)
  const failedAudio=r.exam&&settings.englishVoice&&speaker.failed&&!speaker.preview
  const only=r.exam&&listeningOnly(settings)&&!failedAudio
  $('voiceIssue').hidden=!failedAudio
  const selected=sim.review.pinned?sim.review.side:null
  const detail=$('rearDetail'),check=$('checkBack')
  detail.hidden=!showMirror||quiet;check.hidden=!running||quiet
  for(let i=0;i<touchMirrors.length;i++){
    const pressed=String(selected===i-1)
    if(touchMirrors[i].getAttribute('aria-pressed')!==pressed)touchMirrors[i].setAttribute('aria-pressed',pressed)
  }
  $('startBrand').hidden=running
  $('routes').hidden=!running
  $('pause').hidden=!running
  $('weather').hidden=!running
  $('driveStatus').hidden=!running
  const parkingButton=$('parkAssist')
  let guidance=running&&settings.parkingAid&&!opts.demo?parkingPrompt(sim):''
  if(guidance&&settings.feedback===false&&!sim.parking.aid?.active)guidance='松开即刹车，可随时手动接管'
  parkingButton.hidden=!guidance
  if(guidance){
    guidance=controlHint(guidance,touchPointer.matches)
    const active=holdingAssist
    const action=sim.parking?.parkedAt==null?'泊车':'驶离'
    const label=only?(active?'Assist on':'Hold for assist'):active?'松开即制动':'按住辅助'+action
    if(only)guidance=''
    $('parkStep').hidden=only
    const title=parkingButton.querySelector('b')
    if(title.textContent!==label)title.textContent=label
    parkingButton.setAttribute('aria-pressed',String(active))
    if($('parkStep').textContent!==guidance)$('parkStep').textContent=guidance
  }
  document.body.classList.toggle('tested',!!r.silent)
  $('weather').disabled=!!r.silent
  if(!quiet)updateParkingHUD(sim,$('parkingHUD'))
  else $('parkingHUD').hidden=true
  check.setAttribute('aria-pressed',String(selected===0))
  check.dataset.risk=back.enabled?back.risk:0
  const inParking=sim.parking&&!sim.parking.finished&&sim.parking.zone===r.atPark?.(s)
  const seen=!check.hidden&&!opts.demo&&(inParking?reversingChecks(sim).mirror:sim.review.brakeObservation(sim).seen)
  const rearText=back.enabled&&back.risk===2?'后车逼近':back.enabled&&back.risk===1?'跟车近':seen?'已看镜':back.enabled?'看后车':'后视镜'
  if(check.querySelector('span').textContent!==rearText)check.querySelector('span').textContent=rearText
  document.body.classList.toggle('mirroring',showMirror)
  if(showMirror&&!quiet){
    const side=sim.review.side
    $('returnKey').textContent=mirrorKeys[side+1].at(-1)
    $('mirrorAction').textContent=sim.review.pinned?'再按回正':'示范看镜'
    detail.dataset.risk=check.dataset.risk
    detail.dataset.side=String(side)
    const tracking=back.enabled&&!back.offLane
    $('rearLabel').textContent=side?(side<0?'左外后视镜':'右外后视镜'):tracking?'车距 '+back.gap.toFixed(1)+' m':back.passing?'后车正在超车':'内后视镜'
    $('rearSpeed').textContent=!side&&tracking?'后车 '+Math.round(back.v*3.6)+' km/h':''
    $('rearGain').textContent=side||!tracking?'':back.closing>.5?'接近 '+Math.round(back.closing*3.6)+' km/h':back.closing<-.5?'距离拉开':'相对平稳'
  }
  const reference=$('placement')
  const pose=running&&!quiet&&!showMirror&&Math.abs(c.look)<.18?placementCue(sim,opts.lesson):null
  reference.hidden=!pose
  if(pose){
    $('myPosition').setAttribute('transform',`translate(${pose.x} 41) rotate(${pose.angle})`)
    $('placementText').textContent=pose.text
    reference.classList.toggle('near',pose.near)
  }
  world.draw(sim,settings)
  sound.weather(sim,settings);sound.update(sim,settings,running&&!panel,!!speaker.active)
  showErrors()
  $('launch').hidden=running;$('demoFlag').hidden=!opts.demo
  $('quick').hidden=!running||opts.demo||!!r.silent||!!r.practice
  document.body.classList.toggle('live',running&&!panel)
  let pct=clamp((s-sim.start)/(sim.goal-sim.start),0,1)
  $('bar').style.width=(pct*100)+'%'
  let txt=running&&!quiet?'练习分 <b>'+sim.points+'</b>':''
  if($('points').innerHTML!==txt)$('points').innerHTML=txt
  const evt=sim.nav(),nav=$('mobileNav')
  nav.hidden=!!(quiet||r.practice&&!r.uturn)
  const timers=$('actionTimers')
  const rows=running&&!r.mixed&&!only&&(settings.feedback!==false||opts.demo)?activeTimers(sim):[]
  timers.hidden=!rows.length
  const content=rows.map(([name,t])=>`<span class="${complete(t)?'elapsed':''}">${name}<b>${timerLabel(t)}</b></span>`).join('')
  if(timers.innerHTML!==content)timers.innerHTML=content
  const meters=Math.ceil(sim.navDistance(evt))
  const next='<b>'+(meters>=1000?(meters/1000).toFixed(1)+' km':meters+' m')+'</b>'+evt.text
  if(nav.innerHTML!==next)nav.innerHTML=next
  const n=$('instruction'),m=$('notify')
  let hazard=sim.warn
  let tip=running&&!opts.demo&&time<7&&sim.distance<2?'按住 ↑ 或 W 起步，按 ↓ 或 S 刹车':''
  if(tip&&touchPointer.matches)tip='按住油门起步，松开油门后按刹车减速'
  if(running&&!opts.demo&&!quiet&&!showMirror)tip=lessonTip(sim,opts.lesson)||tip
  if(!tip&&running&&c.signal)tip=c.signal===1?'右转灯已开启':'左转灯已开启'
  n.hidden=!hazard&&!tip;n.classList.toggle('red',!!hazard?.red)
  n.textContent=controlHint(hazard?.text||tip,touchPointer.matches)
  const msg=sim.message||(!hazard?.red&&sim.review.notice)
  m.hidden=!msg||!!r.silent;m.textContent=r.silent?'':controlHint(msg?.text||'',touchPointer.matches)
  if(guidance&&!hazard?.red)n.hidden=true
  if(quiet){
    m.hidden=true;m.textContent=''
    n.hidden=!r.exam||only;n.classList.remove('red')
    n.textContent=r.exam&&!only?instructor(sim):''
    nav.textContent=''
  }
  for(let el of document.querySelectorAll('[data-key=KeyQ],[data-key=KeyE]'))el.classList.toggle('on',c.signal===(el.dataset.key==='KeyQ'?-1:1))
  needDraw=false
}
function loop(now){
  const wall=(now-lastTime)/1000;lastTime=now
  if(!loading){
    const live=running&&!panel
    if(live){
      const i=input()
      holdingAssist=i.parkAssist
      if(recovery){
        if(now>=recovery){
          recovery=0;sim.reset();release();$('curtain').hidden=true;world.frame=0
        }
        accum=0
      }else{
        accum+=clamp(wall,0,.125)
        const settings=driveSettings(sim,opts)
        while(accum>=1/90){sim.tick(1/90,i,settings);parkPress=false;accum-=1/90}
      }
      if(sim.r.mixed&&sim.hit&&!recovery){
        recovery=now+850;$('curtain').hidden=false;release()
      }else if(sim.r.journey&&!recovery&&ended()){
        show(sim.hit?'hit':'finish')
      }else if(sim.finished){
        if(opts.lesson>=0){
          if(!opts.usedDemo)opts.scores[opts.lesson]=Math.max(opts.scores[opts.lesson]??0,sim.points)
        }else if(!opts.usedDemo&&!sim.start&&sim.points>(bests[sim.r.id]??-1)){
          bests[sim.r.id]=sim.points
          try{localStorage.setItem('southern-routes-best-v1',JSON.stringify(bests))}catch{}
        }
        show('finish')
      }else if(sim.hit&&!recovery)show('hit')
      if(wall<.25&&wall>0){
        qualityTicks++;qualityTime+=wall
        if(qualityTicks>=90){
          if(qualityTime>3.25&&world.quality>.72){
            world.quality*=.84;world.resize()
          }
          qualityTicks=qualityTime=0
        }
      }
    }
    if(!live&&!panel&&!running&&navigator.getGamepads){
      const pad=navigator.getGamepads()[0]
      if(pad?.mapping==='standard'&&pad.buttons[7]?.value>.15)show('practice')
    }
    if(live||needDraw)draw()
  }
  requestAnimationFrame(loop)
}
try{
  load(0)
  requestAnimationFrame(loop)
}catch(err){fail(err)}
