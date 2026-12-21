import {routes,lessons,basicCount} from './roads.js'
import {followerNames,brakeGrace} from './following.js'
import {trainingPage,paintSigns,brakeTable,mirrorRecord} from './training.js'
import {practicePage} from './setup.js'
import {recoveryTip} from './assessment.js'
import {controlHint} from './coaching.js'
import {listeningOnly} from './exam.js'
import {beginnerMemo} from './memo.js'
const paths={
  listen:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/><path fill="currentColor" d="M10 9l5 3-5 3z"/>',
  park:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 1 1 0 6h-3"/>',
  exam:'<path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 13l3 3 5-6"/>',
  trip:'<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.6 6h8a3 3 0 0 1 0 6h-9a3 3 0 0 0 0 6h8"/>',
  mirror:'<path d="M5 7h14c1.5 0 2.1.7 2.3 2l.7 5c.2 2-1.3 3-3 3H5c-1.8 0-3.2-1-3-3l.7-5C2.9 7.7 3.5 7 5 7zM12 3v4M6 14l3-4m1 4 3-4"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
  play:'<path d="M6 4l13 8-13 8z"/>',
  full:'<path d="M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 116 0c0 3-3 2.8-3 5M12 17h.01"/>',
  mute:'<path d="M11 4 6 9H3v6h3l5 5ZM16 10l5 5m0-5-5 5"/>',
  sound:'<path d="M11 4 6 9H3v6h3l5 5ZM16 8q3 4 0 8M19 5q6 7 0 14"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  gold:'<path d="M3 16h18M6 20h12M6 13a6 6 0 0112 0M12 2v2M4 5l1 2M20 5l-1 2"/>',
  rain:'<path d="M5 14a4 4 0 010-8 6.1 6.1 0 0111 1 4 4 0 012 8M8 13l-2 5m7-5-3 8m8-4-1 3"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  wheel:'<circle cx="12" cy="12" r="9.3"/><circle cx="12" cy="12" r="2.4"/><path d="M3 10q9-4 18 0M12 15v6M5 12l5 2m4 0 5-2"/>',
}
export const icon=(id,w=20)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[id]}</svg>`
export const $=sel=>document.querySelector('#'+sel)
export const weatherNames=['晴天','黄昏','雨天'],assistNames=['手动转向','轻度辅助','车道保持']
const lessonProgress=index=>index<4?'右舵入门  '+(index+1)+' / 4':'路况专项  '+(index+1)+' / '+lessons.length
const touchEnglish={KeyZ:'L mir',KeyX:'Rear',KeyC:'R mir',KeyJ:'L side',KeyK:'Back',KeyL:'R side',
  ShiftLeft:'Crawl',Space:'Park',KeyQ:'L ◀',KeyE:'▶ R',KeyB:'Soft',ArrowDown:'Brake',ArrowUp:'Gas'}
function touchLabels(only){
  for(const el of document.querySelectorAll('#mirrorControls [data-key],#controls [data-key]')){
    const en=touchEnglish[el.dataset.key]
    if(!en)continue
    el.dataset.zh??=el.textContent
    el.textContent=only?en:el.dataset.zh
  }
}
export function top(sim,opts){
  const short=lessons[opts.lesson]
  $('place').textContent=short?short[3]:sim.r.name
  $('subtitle').textContent=short?sim.r.name+'  ·  '+lessonProgress(opts.lesson):sim.r.tag+'  ·  '+sim.r.km.toFixed(1)+' km'
  $('weather').innerHTML=`<i>${icon(['sun','gold','rain'][opts.weather])}</i><span>${weatherNames[opts.weather]}</span>`
  $('sound').innerHTML=icon(opts.sound?'sound':'mute')
  const english=sim.r.exam&&sim.examConfig.englishVoice
  $('repeatVoice').hidden=!english
  const only=sim.r.exam&&listeningOnly(sim.examConfig)
  touchLabels(only)
  document.body.classList.toggle('listening',!!only)
  document.body.classList.toggle('spoken',!!english)
  if(only){
    $('place').textContent='Road test'
    $('subtitle').textContent='CLASS 1'
    $('weather').querySelector('span').textContent=['Clear','Dusk','Rain'][opts.weather]
  }
  $('sound').title=english?(only?(opts.sound?'Mute vehicle sounds':'Enable vehicle sounds'):(opts.sound?'关闭车辆音效':'开启车辆音效')):(opts.sound?'关闭声音':'开启声音')
  $('quick').textContent=assistNames[opts.assist]
}
const button=(act,text,cls='')=>`<button data-action="${act}" class="${cls}">${text}</button>`
function thumb(i){
  const c=[['#498497','#274556','#326e7e'],['#568d87','#203f43','#1e4343'],['#ca8850','#976445','#715037'],['#7ea6c0','#4a6773','#334850'],['#91b999','#708352','#52653c'],['#bec4dc','#536a86','#485066'],['#a6b8cd','#637380','#3e484d'],['#85bdd6','#487e97','#286671']][i]
  let el=`<svg class="mini" viewBox="0 0 310 116" preserveAspectRatio="xMidYMid slice"><rect width="310" height="116" fill="${c[0]}"/><circle cx="261" cy="24" r="12" fill="#ffebba"/>
  <path d="M0 48L100 5L166 51L193 34L216 44L244 16L276 53L292 34L317 56V120H0Z" fill="${c[1]}"/>
  <path d="M217 43L244 16L266 42L244 31L243 40L236 33Z" fill="#ebece1"/><path d="M50 65L140 45L223 72L300 48L332 67V125H0Z" fill="${c[2]}"/>`
  if(i===0||i===3||i===7)el+='<path d="M0 72H310V116H0" fill="#46acb0"/><path d="M253 81h52m-25 9h40m-60 11h25" stroke="#9bcacc" stroke-width="2"/>'
  if(i===1)for(let j=0;j<14;j++)el+=`<path d="M${116+j*16} 90l14 -${18+j*29%58} 13 ${18+j*29%58}z" fill="#10302f"/>`
  if(i===5)el+='<path d="M169 60h115v31H169zM290 39h10v54h-10zM284 34h22v9h-22z" fill="#b9ced1"/><path d="M158 73h126M289 39h13" stroke="#1d3948" stroke-width="8"/><path d="M211 27l20-6-12-8 5-1 17 6 15-4 4 2-18 7-12 17-6 1 7-16-17 5z" fill="#fff"/>'
  if(i===6)el+='<path d="M180 104L196 49 225 22 269 40 325 96z" fill="#545f68"/><path d="M196 100V75a32 32 0 0164 0v25Z" fill="#b2bdbe"/><path d="M203 100V75a25 25 0 0150 0v25Z" fill="#0c141c"/><circle cx="190" cy="72" r="5" fill="#ff7341"/>'
  if(i===7)el+='<path d="M260 88V37m-15 11 30-16m-30 0 30 16" stroke="#efe9d6" stroke-width="6"/><path d="M199 84l64-12" stroke="#e7e5d8" stroke-width="6"/><path d="M199 84l64-12" stroke="#c64133" stroke-width="6" stroke-dasharray="9 6"/><circle cx="252" cy="60" r="7" fill="#ff4824"/><circle cx="268" cy="60" r="7" fill="#482f33"/>'
  if(i===4)for(let j=0;j<4;j++)el+=`<ellipse cx="${241+17*j}" cy="${80+j*4}" rx="7" ry="5" fill="#eee9ce"/><circle cx="${247+17*j}" cy="${79+j*4}" r="2.6" fill="#332b2a"/>`
  if(i===3)for(let j=0;j<4;j++)el+=`<path d="M${170+j*34} 83v-23l15 -13 16 13v23z" fill="${j%2?'#d2be9e':'#dddeda'}"/><path d="M${181+j*34} 82V64h8v18" fill="#30414e"/>`
  return el+`<path d="M90 120Q170 86 224 88T166 69Q200 62 247 72Q296 94 218 98L250 122" fill="#1a2a31"/><path d="M173 118Q188 94 220 94T227 78L166 69" fill="none" stroke="#f5ebc6" stroke-width="2" stroke-dasharray="9 7"/></svg>`
}
function gapChart(z){
  if(!z||z.trace.length<4)return ''
  const trace=z.trace,end=trace.at(-1),duration=end.time-z.time
  const top=Math.max(.1,...trace.map(v=>v.gap))
  const points=trace.map(v=>[3+342*(v.time-z.time)/duration,40-36*v.gap/top])
  const path=points.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')
  const color=z.contact?'#ff936f':z.alerted?'#f5c16b':'#70e4c6'
  return `<div class="gapChart"><div><span>后车距离变化</span><span>制动后 ${duration.toFixed(1)} 秒 · ${end.gap.toFixed(1)} m</span></div>
    <svg viewBox="0 0 348 44" role="img" aria-label="制动时车距 ${z.gap.toFixed(1)} 米，${duration.toFixed(1)} 秒后车距 ${end.gap.toFixed(1)} 米">
    <path d="M3 4H345 M3 22H345 M3 40H345" stroke="#bad4dc32" stroke-dasharray="3 4"/>
    <polygon points="3,40 ${path} 345,40" fill="${color}" fill-opacity=".10"/>
    <polyline points="${path}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linejoin="round"/>
    <circle cx="3" cy="${points[0][1]}" r="2.6" fill="${color}"/><circle cx="345" cy="${points.at(-1)[1]}" r="2.8" fill="${color}"/>
    </svg></div>`
}
export function rearSummary(sim){
  const {lastStop,contact}=sim.review
  const z=contact&&!lastStop?.contact?null:lastStop
  if(!sim.rear.enabled||!z&&!contact)return ''
  const km=v=>Math.round(v*3.6)+' km/h'
  const rows=[]
  if(z){
    rows.push(['刹车前车速',km(z.v)],['当时后车速度',km(z.rearV)],['当时后车距离',z.gap.toFixed(1)+' m'],['最近距离',z.minimum.toFixed(1)+' m'])
  }
  const hit=contact?'接触时相对速度 '+km(contact.closing)+'。':''
  const seen=z?(z.demo?'示范驾驶。':mirrorRecord(z.observation)+'。'):''
  const msg=contact||!z?'':z.hazard?'前方需要让行或制动，请优先处理前方情况。':z.alerted?'后车接近较快，计划降速时可以提前收油。':''
  return `<div class="review"><strong>${contact?'碰撞复盘':'最近一次减速'}</strong>
    ${rows.length?'<div class="reviewGrid">'+rows.map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')+'</div>':''}
    ${gapChart(z)}<p>${hit}${seen}${msg}</p></div>`
}
function nextTip(sim,opts){
  if(opts.usedDemo)return ''
  const issue=sim.reports.find(q=>q.key!=='reset')
  const note=issue?recoveryTip(issue.text):opts.assist===2?'本段转向有车道保持辅助。熟悉路线后，可用轻度辅助再练一次，自己控制转弯。':''
  return note?`<div class="quietBox">${controlHint(note)}</div>`:''
}
function drivingReview(sim){
  const stop=sim.r.stopBar&&sim.junctionState[sim.r.stopBar.line]?.stopped&&sim.log.filter(e=>e.kind==='stop').at(-1)
  return (stop?`<div class="review"><strong>${stop.text}</strong></div>`:'')+rearSummary(sim)+brakeTable(sim)
}
export function menu(type,sim,opts,bests){
  const card=$('card'),close='<button class="close" data-action="close" aria-label="关闭菜单">'+icon('close')+'</button>'
  if(card.dataset.panel!==type)card.scrollTop=0
  card.dataset.panel=type
  const head=(tag,title)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
  const foot=(...buttons)=>`<footer>${buttons.join('')}</footer>`
  const select=(key,choices,a)=>`<div class="choices">${choices.map((n,i)=>button(key+'-'+i,n,a===i?'selected':'')).join('')}</div>`
  const back=button('close',opts.inDrive?'返回驾驶':'返回首页','primary')
  const extra=opts.lesson>=basicCount
  const first=extra?basicCount:0,limit=extra?lessons.length:basicCount
  const short=lessons[opts.lesson]
  const paired=sim.r.rearMode===2?button('focus-'+basicCount,'改练正常跟车'):sim.r.rearMode===1?button('focus-'+(basicCount+1),'改练近距跟车'):null
  const lessonLabel=lessonProgress(opts.lesson)
  const restart=button('restart','重新开始'),routesBtn=button('practiceSetup','练习设置'),home=button('home','返回首页')
  const history=items=>`<div class="results">${items.map(a=>`<div><span>${a.s} m</span>${a.text}<b>−${a.lose}</b></div>`).join('')||'本段没有触发扣分项。'}</div>`
  const from={exam:'路考设置',practice:'练习设置',pause:'暂停菜单',help:'驾驶帮助'}[opts.memoFrom]||'上页'
  let html=type==='memo'?`<div class="nzBack">${button('close','‹ 返回'+from)}<span>行前或安全停车后阅读</span></div>`+beginnerMemo():type==='practice'?practicePage(opts,close,thumb,bests):trainingPage(type,sim,opts,close)
  card.classList.toggle('narrow',!html&&type!=='help')
  if(html){
    card.innerHTML=html;paintSigns(card);$('shade').hidden=false;return
  }
  if(type==='help'){
    html=close+head('DRIVING GUIDE','驾驶设置与操作')+
      (opts.inDrive?select('assist',assistNames,opts.assist)+
      `<p>${['自行控制方向，松开方向键后车轮回正。','轻微修正方向。弯道和路口需要自己转向，建议短按方向键微调。','松开方向键时辅助跟随练习车道。油门、刹车和让行由你控制。'][opts.assist]}</p>`+
      select('eye',['低坐姿','标准坐姿','高坐姿'],opts.seat+1)+
      select('weather',weatherNames,opts.weather)+
      (sim.r.journey?'<p class="quiet">泊车时可按住 U 使用已开启的辅助，松开即制动。</p>':sim.r.rearMode==null?select('rear',followerNames,opts.rearMode):'<p>本段固定为「'+followerNames[sim.r.rearMode]+'」，可在路况专项中切换。</p>'):'<p>先选路考或练习。出发前可设置车道保持、停车辅助、错误提醒和天气。</p>')+
      '<p class="quiet">Z / X / C 转向左镜、内镜、右镜，按一次保持，再按同一键回正。也可以直接点镜面。J 看左后盲区，L 看右后盲区，K 看正后方。轻点会完成一次转头，长按可持续观察。</p>'+
      '<p class="quiet">同一转弯、倒车或变道只需看一次内镜或相应外镜，回正后仍有效。驶离车位单独计算。普通路段刹车保留 '+brakeGrace+' 秒，点刹合并。练习漏查扣 2 分，路考按任务记录。入位后免评制动查镜。遇险立即制动。</p>'+
      '<p class="quiet">有 STOP 牌时，在黄线前能看清来车的位置完全停稳。仪表显示 0 才算停稳。模拟器在线前 6 米内计时，连续停够 3 秒才达标，提前移动会重新计时。这是加练要求。GIVE WAY 路口需让行，必要时停车。</p>'+
      `<div class="keys">${[
      ['油门 / 刹车','↑ ↓ W S'],['转向','← → A D'],['左镜 / 内镜 / 右镜','Z X C'],['轻刹','B'],['按住辅助泊车，松开即停','U'],['左灯 / 右灯（再按取消）','Q E'],['向左 / 后 / 右转头','J K L'],['停车后切换前进 / 倒车','V'],['驻车 / 确认停车','空格'],['低速挪车','Shift W'],['路考设置 / 练习设置','Y M'],['回到附近检查点','R'],['暂停 / 继续','P Esc'],['全屏','F'],['查看帮助 / 示范','H G']
      ].map(([k,v])=>`<div>${k}<span>${v.split(' ').map(t=>'<kbd>'+t+'</kbd>').join('')}</span></div>`).join('')}</div>
      <p class="quiet">标准手柄可用左摇杆转向，RT / LT 加减速，LB / RB 打灯。示范中按油门、刹车或方向键即可接管。得分仅供练习，全程最佳保存在本机。</p>`+
      foot(button('memo','新手备忘录'),opts.inDrive?routesBtn:'',back)
  }else if(type==='pause'){
    html=close+head('PAUSED','已暂停')+(short?`<p>${short[3]} · 剩余 ${Math.ceil(sim.goal-sim.loc.s)} m</p><p>${controlHint(short[4])}</p>`:`<p>${sim.r.name} · ${(Math.max(0,sim.loc.s)/1000).toFixed(2)} / ${sim.r.km.toFixed(1)} km</p>`)+
      (opts.feedback&&sim.reports.length?'<h3 class="rule">最近的扣分</h3>'+history(sim.reports.slice(-4)):'')+
      (opts.feedback?drivingReview(sim):'')+foot(home,button('memo','新手备忘录'),button('help','设置与操作'),routesBtn)+
      foot(restart,button('showdemo','观看示范'),button('close','继续驾驶','primary'))
  }else if(type==='hit'){
    let tip=short?.[4]||sim.r.info
    if(sim.review.contact)tip=sim.review.contact.reverse?'倒车前确认后方有足够空间，低速观察。':'后车未能及时刹停。本次追尾不额外扣分。日常减速可以提前收油，遇到紧急危险请立即制动。'
    else if(/驶离|护栏|安全岛/.test(sim.hit))tip='先减速，再短按方向键。转弯有困难时，按 H 可切换到车道辅助。'
    else if(/车辆发生/.test(sim.hit))tip='观察对向和前方车辆，留出足够的停车距离。'
    else if(/铁路/.test(sim.hit))tip='在白线前停车，等栏杆完全升起、红灯和铃声停止，再看两侧和出口。'
    else if(/隧道口/.test(sim.hit))tip='在白线前刹停。对向车队驶离后，等到绿灯亮起再观察通行。'
    else if(/行人/.test(sim.hit))tip='驶出时先看人行道，再观察两侧来车。遇到行人请提前在出口前停车。'
    html=head('PRACTICE STOP',sim.hit)+`<p>${tip}</p>`+drivingReview(sim)+
      foot(short?button('replay','观看示范'):routesBtn,button('reset','重试本段','primary'))+foot(paired||restart,short?routesBtn:'',home)
  }else if(type==='finish'&&short){
    const last=opts.lesson===limit-1
    html=head(lessonLabel,opts.demo?'示范结束':short[3]+' · 完成')+
      `<div><span class="value">${sim.points}</span> / 100</div>
        <p>${controlHint(short[4])}</p>${history(sim.reports)}${nextTip(sim,opts)}${drivingReview(sim)}
        <p class="quiet">${opts.usedDemo?'含示范，不计入个人成绩。':'本段用时 '+Math.round(sim.time)+' 秒。'}${last?'本次独立完成 '+opts.scores.slice(first,limit).filter(n=>n!=null).length+' 个场景。':''}</p>`+
      foot(button('restart','自己再练一次'),last?button('practiceSetup','选择专项','primary'):button('continueLesson-'+(opts.lesson+1),'下一段　'+lessons[opts.lesson+1][3],'primary'))+foot(home,last?'':routesBtn,opts.lesson===basicCount+1?paired:'',button('replay','观看示范'))
  }else if(type==='finish'){
    html=head('ROUTE COMPLETE',opts.demo?'示范结束':'到达终点')+
      `<div><span class="value">${sim.points}</span> / 100</div><p>${sim.r.name}　${(sim.distance/1000).toFixed(2)} km　${Math.floor(sim.time/60)} 分 ${Math.floor(sim.time%60)} 秒</p>
      ${history(sim.reports)}${nextTip(sim,opts)}${drivingReview(sim)}
      <p class="quiet">${opts.demo||opts.usedDemo?'包含驾驶示范，不计入个人最佳。':sim.start>0?'分段练习，不计入全程最佳。':'得分仅供模拟训练参考。'}</p>`+
      foot(home,restart,routesBtn)+foot(button('next','下一条路线','primary'))
  }
  card.innerHTML=html
  $('shade').hidden=false
}
