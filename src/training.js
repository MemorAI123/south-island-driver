import {PI} from './roads.js'
import {examSettings,examSummary,steeringLevels,feedbackLevels,examWeather,listeningOnly} from './exam.js'
import {parkingSigns,isLegal} from './journey.js'
import {choices,parkingChoices} from './setup.js'
import {touchDevice,controlHint} from './coaching.js'
import {gradeName} from './rubric.js'
import {brakeGrace} from './following.js'
import {paintRoadSign} from './roadside.js'
import {scorecard,recoveryTip} from './assessment.js'
import {parkingInfo} from './parking.js'

const button=(action,text,style='')=>`<button data-action="${action}" class="${style}">${text}</button>`
const foot=(...items)=>'<footer>'+items.join('')+'</footer>'
const head=(label,title)=>`<div class="eyebrow">${label}</div><h2>${title}</h2>`
const shortcuts=()=>touchDevice()?'<p class="quiet">轻点镜面或镜子按钮查看，再点一次回正。用「左看」「回头」「右看」转头，按住持续观察。</p>':`<div class="recapKeys"><span><kbd>Q</kbd> <kbd>E</kbd> 转向灯</span><span><kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> 左镜 / 内镜 / 右镜，再按回正</span><span><kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> 左后 / 正后 / 右后，长按保持</span><span><kbd>B</kbd> 轻刹　<kbd>S</kbd> 刹车</span></div>`
const parkKeys=()=>touchDevice()?'<p class="quiet">开启辅助后，按住辅助按钮移动，松开即刹车。手动挪车时按住「缓行」和「油门」，停稳用「D/R」换挡或点「驻车」。</p>':`<p class="quiet">开启泊车辅助时，按住 <kbd>U</kbd> 移动，松开即刹停。手动操作时，<kbd>Shift</kbd> + 油门低速挪车　<kbd>V</kbd> 停稳后换 D / R　<kbd>空格</kbd> 驻车，踩油门解除</p>`
const numeral=t=>String(Math.floor(t)).padStart(2,'0')
const clock=t=>numeral(t/60)+':'+numeral(t%60)
const reportHome=()=>button('home','返回首页')
export function paintSigns(root){
  for(let el of root.querySelectorAll('canvas[data-sign]')){
    const ctx=el.getContext('2d')
    ctx.save();ctx.translate(256,256);ctx.textAlign='center';ctx.textBaseline='middle'
    paintRoadSign(ctx,'kerb',el.dataset.sign);ctx.restore()
  }
}
const plate=key=>`<canvas class="plate" width="512" height="512" data-sign="${key}" aria-hidden="true"></canvas>`
function signsPage(opts,close){
  const p=opts.practiceDraft
  const minutes=p.task===0?p.stay:20
  return close+head('PARKING　 /　 SIGN GUIDE','哪些地方可以停车')+
    `<p>非公休工作日 10:00　·　普通小客车　·　免费停留 ${minutes} 分钟</p>
      <div class="signGrid">${parkingSigns.map(q=>{
        const allowed=isLegal(q,minutes)
        const why=allowed?'可选':q.key==='pay'?'需付费':q.time?'时长不足':'不可选'
        return `<div class="signGuide">${plate(q.key)}<div><b>${q.mark}</b> <em class="${allowed?'ok':''}">${why}</em><small>${q.note}</small></div></div>`
      }).join('')}</div>
      <p class="quiet">按箭头判断适用方向。没有另标时段时，红边禁停牌全天适用。其他停车牌通常为上午 8 点到下午 6 点，公共假日除外。牌面另有规定时以牌面为准。黄虚线旁不能停车。</p>`+
      foot(button('practiceSetup','返回练习设置'),button('startPractice','开始练习','primary'))
}
function voiceOptions(config,paused=false){
  const enabled=!!config.englishVoice
  return `<div class="voiceOptions" role="group" aria-label="考官口令">
    <b>考官口令</b>
    <div>
      <label><input type="checkbox" data-voice-option="englishVoice" ${enabled?'checked':''}>英文播报</label>
      <label title="开启英文后可取消勾选，练习纯听力"><input type="checkbox" data-voice-option="chineseHints" ${listeningOnly(config)?'':'checked'} ${enabled?'':'disabled'}>中文提示</label>
      <button type="button" data-action="voiceSample" aria-pressed="false"><span aria-hidden="true">▶</span> 试听</button>
    </div>
    <small role="status" data-voice-note>${voiceNote(config,paused)}</small>
  </div>`
}
export function voiceNote(config,paused=false){
  const action=paused?'继续后':'驾驶时'
  if(!config.englishVoice)return '开启英文播报后，可取消中文提示，练习纯听力。'
  return (listeningOnly(config)?'只听英文，错误留到复盘。':'听英文，看中文提示。')+action+'按 O 或点 ↻ 重听。'
}
export function examNote(config){
  const {assist,feedback,parkingAid}=config
  const handling=['自己控制方向。','直行时轻微修正，弯道和路口自己转向。','右变道先看镜、打右灯满 3 秒，查右后盲区，确认安全后点按 D 或 →。'][assist]
  return controlHint(handling+(parkingAid?'按住 U 辅助泊车和驶离，松开即制动。':'停车和驶离时手动操作。')+
    (listeningOnly(config)?'':feedback?'出错后显示具体原因。':'错误只在结束后显示。'))
}
function examPage(opts,close){
  const setup=opts.examDraft||examSettings(null,opts.weather)
  const row=(label,field,options)=>choices(label,field,options,setup[field],'exam')
  return close+`<div class="eyebrow">CLASS 1　 /　 RESTRICTED LICENCE</div><div class="practiceHeading"><h2>路考模式</h2>${button('memo','新手备忘录','starterLink')}</div>`+
    `<div class="stageBox"><div><i>01</i><b>市区基本操作</b><small>路边起步、路口转弯、行人让行、倒车侧方停车。</small></div>
      <div><i>02</i><b>复杂道路驾驶</b><small>变道、环岛、单车道桥，最后加练 U 形掉头。</small></div></div>
      <div class="examSettings">
        ${row('车道辅助','assist',steeringLevels)}
        ${row('泊车辅助','parkingAid',parkingChoices)}
        <div data-feedback-row ${listeningOnly(setup)?'hidden':''}>${row('错误提醒','feedback',feedbackLevels)}</div>
        ${row('天气','weather',examWeather)}
        ${voiceOptions(setup)}
        <p id="examSettingNote" aria-live="polite">${examNote(setup)}</p>
      </div>
      <details class="examRules"><summary>路考怎样评判？</summary>
        <p>项目改进只在相关任务中记录，同一任务内的同一项目只记一次。比如打灯晚了会记录在信号项目里，完全没打灯可能构成关键错误。</p>
        <p>同一个转弯、倒车或变道，看一次内镜或对应外镜即可。回正、等车、点刹都保留记录。驻车后驶离另算一次。转头查盲区单独记录。普通路段刹车有 ${brakeGrace} 秒宽限。</p>
        <p>转向灯连续满 3 秒。模拟器还把 STOP 连续停稳 3 秒、环岛出口左灯满 3 秒和 U 形掉头列为加练。实际 STOP 要停稳、看清、让行。三点掉头是倒车泊位不合适时的替代项目，不能用 U 形掉头代替。</p>
        <p>本模拟要求完成停车和两次驶离。第一阶段最多 1 次关键错误，全程合计最多 2 次。发生立即不通过的错误时终止路考。</p>
        <p class="quiet">参照新西兰交通局小客车限制驾照路考指南。实际路考还会综合评估任务表现。此处缩短了路线，未还原官方总评，辅助操作会单独标注。</p>
        ${shortcuts()}${parkKeys()}
      </details>
      <label class="readyCheck"><input type="checkbox" data-ready="0" ${opts.checks?'checked':''}>已检查坐姿、后视镜、安全带、灯光、轮胎和制动</label>`+
    foot(button('parking','先练停车'),button('uturn','先练掉头'),`<button data-action="sit" class="primary" ${opts.checks?'':'disabled'}>开始路考</button>`)
}
export function mirrorRecord(ev){
  const when=ev.age==null?'':['左镜','内镜','右镜'][ev.mirror+1]+' · '+ev.age.toFixed(1)+' 秒前'
  if(ev.urgent)return [when,'紧急制动，免评查镜'].filter(Boolean).join('，')
  if(!ev.seen)return [when,ev.reason||'刹车前未查看后视镜'].filter(Boolean).join('，')
  return when+'，'+(ev.note||'已计入')
}
export function brakeTable(sim){
  if(!sim.observations.length)return ''
  const observations=sim.observations.map(ev=>{
    const check=mirrorRecord(ev)+(ev.adjusted?' · 含停车线前低速微调':'')
    const rear=Number.isFinite(ev.gap)?
      `<span>后车 ${ev.rearSpeed} km/h</span><span>车距 ${ev.gap.toFixed(1)} m → 最近 ${ev.minimum.toFixed(1)} m</span>`:'<span>无同道跟车</span>'
    return `<li>
      <strong class="${ev.urgent?'':ev.seen?'ok':'minus'}">${check}</strong>
      <div><time>${clock(ev.time)} · ${ev.s} m</time><span>本车 ${ev.speed} km/h</span>${rear}</div>
    </li>`
  })
  return `<details class="brakeList"><summary>制动与查镜明细　·　${observations.length} 次</summary>
    <ol>${observations.join('')}</ol><p class="quiet">同一动作只需看镜一次，等待和点刹不会清除记录。普通路段保留 ${brakeGrace} 秒，连续点刹合并。整车入位后刹车及辅助制动免评。遇险立即制动。</p></details>`
}
function reviewPage(sim,opts){
  const r=sim.r,z=scorecard(sim),park=r.practice&&!r.uturn,exam=r.exam
  const title=r.mode==='uturn'?(sim.hit||(opts.demo?'示范结束':sim.finished?'掉头练习完成':'本次练习结束')):park?(sim.hit||(opts.demo?'示范结束':sim.parking?.phase==='done'?'停车练习完成':'本次练习结束')):z.title
  const items=[...sim.log,...sim.reports].sort((a,b)=>a.time-b.time)
  const exempt=sim.observations.length-z.total
  const subtitle=r.mixed?((sim.finished?'到达 ':'目的地 ')+r.target+'　 ·　 #'+r.seed):r.name
  const reason=sim.abandoned?'提前结束，仅展示已驾驶的部分。':sim.failed||sim.hit||z.reason
  const rank=e=>exam?({危险:3,关键:2,操作:1}[e.severity]||0):e.lose
  const lost=sim.reports.slice().sort((a,b)=>rank(b)-rank(a))[0]
  const feature=lost&&r.features.find(q=>q.hi>lost.s)
  let recommended=''
  if(lost){
    const n=lost.key==='mirror'?10:({stop:2,bridge:r.bridges.find(q=>lost.s<q.b+100)?.yield?4:5,
      round:({1:12,2:3,3:13})[r.junctions.find(j=>j.kind==='round')?.turn],
      bay:r.bay?.side<0?14:17,rail:9,stock:7,bends:6})[feature?.type]
    if(feature?.type==='uturn')recommended=button('uturn','复练 U 形掉头')
    else if(n!=null)recommended=button('focus-'+n,'复练相关专项')
    else if(feature?.type==='parking')recommended=button('parking-'+(feature.lo===0&&r.departure?2:r.park?.reverse?1:0),'复练停车与起步')
  }
  const stage=exam?`<p class="quiet">${examSummary(sim.examConfig)}<br>第一阶段　${sim.stageOne?sim.stageOne.critical+' 次关键错误，'+sim.stageOne.items+' 项改进':'未完成'}　 / 　第二阶段　${!sim.stageOne||sim.stageOne.reason||sim.maxS<r.stage2?'未进入':sim.finished?'完成':'未完成'}<br>实际路考另有综合任务评估。本次模拟仅检查所列项目，不能据此预测真实路考结果。</p>`:''
  const checked=z.total?z.seen+' / '+z.total:'—'
  const assist=opts.usedDemo?'包含示范，本次不计为独立成绩。':sim.parkHelpUsed?'使用了泊车辅助，辅助完成的转向、换挡及制动不计作独立操作。':''
  const metric=exam?`<div><span class="value">${z.critical}</span> 次关键错误</div>`:`<div><span class="value">${sim.points}</span> / 100</div>`
  const breakdown=exam?`<span>项目改进<b>${z.items}</b></span><span>立即不通过<b>${z.severe}</b></span>`:`<span>关键错误<b>${z.critical}</b></span><span>危险行为<b>${z.severe}</b></span>`
  const section=q=>{
    const issues=exam?q.issues+' 条记录':'−'+q.lost
    return `<div>${exam?'<i>0'+q.stage+'</i>':''}${q.name}<b class="${q.issues?'minus':''}">${q.issues?issues:q.past?'完成':q.reached?'未完成':'未进入'}</b></div>`
  }
  const event=e=>{
    const tag=exam?gradeName[e.severity]:e.severity+' −'+e.lose
    return `<div><time>${clock(e.time)}<small>${Math.max(0,e.s)} m</small></time><span>${e.text}${e.detail?'<small>入弯前　'+e.detail+'</small>':''}${e.severity?'<small>'+recoveryTip(e.text)+'</small>':''}</span>${e.severity?'<b class="minus">'+tag+'</b>':'<b>记录</b>'}</div>`
  }
  return head(exam?'ROAD TEST　 /　 RESULT':park?'PARKING　 /　 REVIEW':'JOURNEY　 /　 REVIEW',title)+
    `<div class="scoreTop">${metric}<div>${subtitle}<small>${(sim.distance/1000).toFixed(2)} km　·　${clock(sim.time)}　·　${examWeather[sim.examConfig?.weather??opts.weather]}</small></div></div>
    ${reason?`<p class="banner">${reason}</p>`:''}
    ${assist?`<p class="quiet">${assist}</p>`:''}
    <div class="scoreTriplet">${breakdown}<span>制动前查镜<b>${checked}</b></span></div>
    ${exempt?'<p class="quiet">另有 '+exempt+' 次紧急制动，免评查镜，未计入比例。</p>':''}
    ${stage}${brakeTable(sim)}
    ${lost?`<div class="quietBox"><b>优先复练　·　${lost.text}</b><small>${recoveryTip(lost.text)}</small>${recommended}</div>`:''}`+
    foot(reportHome(),button(exam?'exam':'practiceSetup',exam?'路考设置':'练习设置'),button('again',r.mixed?'原路线重练':exam?'按原设置重考':'再练一次','primary'))+
    (park?'':`<h3 class="rule">分段表现</h3><div class="sections">${z.rows.map(section).join('')}</div>`)+
    `<h3 class="rule">驾驶复盘</h3><div class="timeline">${items.map(event).join('')||'<p>暂无驾驶记录。</p>'}</div>`+
    (r.practice?foot(button('parkdemo','观看示范')):r.mixed?foot(button('fresh','换一条路线')):'')
}
export function trainingPage(type,sim,opts,close){
  if(type==='signs')return signsPage(opts,close)
  if(type==='exam')return examPage(opts,close)
  if(!sim.r.journey)return ''
  if(type==='pause'){
    const r=sim.r
    const actions=foot(button('end','结束并复盘'),button('again','重新开始'),button('close','继续驾驶','primary'))
    const settings=button(r.exam?'exam':'practiceSetup',r.exam?'路考设置':'练习设置')
    return close+head('PAUSED','已暂停')+`<p>${r.name}　·　${(Math.max(0,sim.loc.s)/1000).toFixed(2)} / ${r.km.toFixed(2)} km${r.mixed?'　·　'+r.target+'　 #'+r.seed:''}</p>`+(r.exam?`<p class="quiet">${examSummary(sim.examConfig)}</p>`+voiceOptions(sim.examConfig,true):'')+shortcuts()+(r.mixed||r.mode==='uturn'?'':parkKeys())+actions+foot(reportHome(),settings,button('memo','新手备忘录'),r.practice?button('parkdemo','观看示范'):r.mixed&&touchDevice()?button('reset','回到检查点'):'')
  }
  if(type==='finish'||type==='hit')return reviewPage(sim,opts)
  return ''
}

// A training-only overhead view uses the same physical front, rear, corner
// and kerb measurements as the parking assessment.
export function updateParkingHUD(sim,box){
  const m=sim.parking,show=sim.r.practice&&m&&!m.finished&&Math.abs(sim.car.look)<1.1
  box.hidden=!show
  if(!show)return
  const p=m.zone,k=parkingInfo(sim)
  const q=k.zone||p.zones.find(t=>t.a>k.s)
  const sign=box.querySelector('canvas.plate')
  if(q&&sign.dataset.sign!==q.key){
    sign.dataset.sign=q.key;sign.getContext('2d').clearRect(0,0,512,512);paintSigns(box)
  }
  sign.hidden=!q
  const text=box.querySelector('.plateInfo')
  const good=isLegal(q,p.minutes)
  const desc=q?.key==='goods'?'装卸区 · 限货车':q?.key==='no'?'禁止停车':q?.key==='access'?'无障碍车位':q?.key==='bus'?'公交专用':q?.key==='pay'?'付费 · 60 分钟':q?.mark+' · '+q?.time+' 分钟'
  const msg=q?`<b>${desc}</b><small>${k.inBay?'已入位':k.zone?'本段':'前方 '+Math.ceil(q.a-k.s)+' m'}　<span class="${good?'ok':'minus'}">${good?'可选':q.key==='pay'?'需付费':q.time?'时间不足':'不可选'}</span></small>`:'<b>已驶过停车区</b>'
  if(text.innerHTML!==msg)text.innerHTML=msg
  const cm=Math.round(k.gap*100),angle=Math.round(k.a*180/PI)
  const metric=(id,value,ok)=>{
    const el=box.querySelector('.'+id)
    el.textContent=value;el.className=id+(ok?' ok':'')
  }
  const far=Math.round(k.endGap*100)
  metric('kerb',(far-cm>3?cm+'–'+far:cm)+' cm',k.parallel)
  metric('angle',angle+'°',Math.abs(k.a)<.055)
  metric('front',k.front<0?'并排':k.front<100?k.front.toFixed(1)+' m':'—',k.front>=1&&(!p.reverse||k.front<=2))
  metric('back',k.back<0?'并排':k.back<100?k.back.toFixed(1)+' m':'—',k.back>=1)
  metric('gear',sim.car.gear<0?'R 挡':sim.car.parked?'驻车':'D 挡',true)
  const c=box.querySelector('.birds').getContext('2d')
  const x=d=>15+(d-p.curb)*21.3,y=s=>137-(s-k.s)*16
  c.fillStyle='#243c48';c.fillRect(0,0,184,274)
  c.fillStyle='#b4c1ba';c.fillRect(0,0,15,274)
  c.fillStyle='#93a5aa';c.fillRect(x(0),0,2,274)
  for(const z of p.zones){
    const top=y(z.b),h=y(z.a)-top
    if(top>274||top+h<0)continue
    c.fillStyle=isLegal(z,p.minutes)?'#265950':'#59424a'
    const width=x(p.edge)-x(p.curb)
    c.fillRect(x(p.curb),top,width,h)
    c.lineWidth=1.6;c.strokeStyle=['no','bus','goods'].includes(z.key)?'#f3bd42':'#e6ede9'
    c.strokeRect(x(p.curb),top,width,h)
  }
  const car=(s,d,a,tint)=>{
    c.save();c.translate(x(d),y(s));c.scale(21.3,16);c.rotate(a)
    c.fillStyle=tint;c.beginPath();c.roundRect(-.9,-2.12,1.8,4.24,.33);c.fill()
    c.fillStyle='#162c37';c.fillRect(-.77,-1.42,1.54,.72);c.fillRect(-.77,1.08,1.54,.49)
    c.fillStyle='#fff4bc';c.fillRect(-.71,-2.08,.42,.16);c.fillRect(.29,-2.08,.42,.16)
    c.restore()
  }
  for(const v of p.parked)car(v.s,v.d,0,v.kind===1?'#f4785b':'#c0cbd2')
  if(Number.isFinite(sim.traffic.mergeGap))car(k.s-sim.traffic.mergeGap,-1.8,0,'#f8ac49')
  // Project the body corners along the current steering angle at low speed.
  if(Math.abs(sim.car.v)<3.4){
    const g=sim.car.gear
    for(const side of [-1,1]){
      c.beginPath()
      let yaw=k.a,d=k.d,s=k.s
      for(let i=0;i<32;i++){
        const u=d+Math.sin(yaw)*2.12*g+side*.9*Math.cos(yaw)
        const w=s+Math.cos(yaw)*2.12*g-side*.9*Math.sin(yaw)
        c.lineTo(x(u),y(w))
        d+=Math.sin(yaw)*.16*g;s+=Math.cos(yaw)*.16*g
        yaw+=Math.tan(sim.car.wheel)*.16*g/2.72
      }
      c.setLineDash([5,3]);c.strokeStyle='#ffee9e';c.lineWidth=2.4;c.stroke();c.setLineDash([])
    }
  }
  car(k.s,k.d,k.a,'#65efd2')
}
