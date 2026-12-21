import {routes,lessons,basicCount} from './roads.js'
import {destinations} from './journey.js'
import {steeringLevels,feedbackLevels,examWeather} from './exam.js'
import {followerNames} from './following.js'
import {controlHint,touchDevice} from './coaching.js'

export const practicePrefKey='southern-practice-v2'
export const uturnLesson=lessons.length
export const parkingTasks=['curb','reverse','depart']
export const isTrip=p=>p.group===0&&p.route===routes.length
export function practiceSettings(raw){
  const pick=(field,size,initial=0)=>Number.isInteger(raw?.[field])&&raw[field]>=0&&raw[field]<size?raw[field]:initial
  const route=pick('route',routes.length+1)
  return {
    group:pick('group',3),route,from:pick('from',routes[route]?.points.length||1),
    lesson:pick('lesson',lessons.length+1),task:pick('task',3),
    stay:[5,20,45].includes(raw?.stay)?raw.stay:20,
    assist:pick('assist',3,1),mixAssist:pick('mixAssist',3),weather:pick('weather',3),rearMode:pick('rearMode',4),
    feedback:raw?.feedback!==false,parkingAid:raw?.parkingAid!==false,
    seat:[-1,0,1].includes(raw?.seat)?raw.seat:0
  }
}
export function practicePlan(raw,seed){
  const p=practiceSettings(raw)
  if(isTrip(p))return {mode:'mix',seed,minutes:20}
  if(p.group===2)return {mode:parkingTasks[p.task],seed:818,minutes:p.task===0?p.stay:20}
  if(p.group===1&&p.lesson===uturnLesson)return {mode:'uturn',seed:818,minutes:20}
  if(p.group===1)return {id:lessons[p.lesson][0],start:lessons[p.lesson][1],lesson:p.lesson}
  return {id:p.route,start:p.from,lesson:-1}
}
// A shortcut to existing lessons, using the same editable settings.
export const firstDrive={group:1,lesson:0,assist:2,feedback:true,rearMode:3,weather:0}
export const parkingChoices=['自己操作',touchDevice()?'按住辅助按钮':'按住 U 辅助']
export function choices(label,field,options,value,kind='practice'){
  return `<div class="examRow" role="radiogroup" aria-label="${label}">
    <b>${label}</b><div>${options.map((option,i)=>{
      const [id,text]=Array.isArray(option)?option:[i,option]
      return `<label><input type="radio" name="${kind}-${field}" data-${kind}-choice="${field}" value="${id}" ${Number(value)===id?'checked':''}><span>${text}</span></label>`
    }).join('')}</div>
  </div>`
}
const option=(i,label,value)=>`<option value="${i}"${i===value?' selected':''}>${label}</option>`
const select=(label,field,options)=>`<label class="selector"><span>${label}</span><select data-practice-choice="${field}">${options}</select></label>`
const note=text=>`<p class="setupInfo">${text}</p>`
const button=(action,label,style='')=>`<button data-action="${action}" class="${style}">${label}</button>`
function routesForm(p,opts,thumb,bests){
  const list=routes.map((r,i)=>option(i,r.name+' · '+r.tag,p.route)).join('')+option(routes.length,'随机综合路线 · 全程无提示',p.route)
  const route=select('路线','route',list)
  if(isTrip(p))return `<div class="selectors">${route}${button('reroll','换一条路线')}</div>
    <div class="tripBill"><div><small>沿绿色路牌驶往</small><strong id="tripPlace">${destinations[opts.seed%destinations.length]}</strong></div>
      <div><label>编号 #<input id="tripCode" inputmode="numeric" aria-label="六位路线编号" maxlength="6" pattern="[1-9][0-9]{5}" value="${opts.seed}"></label></div></div>
    <div class="codeNote"><span>输入相同编号可重练。</span>${opts.lastTrip?button('lasttrip','上次路线 #'+opts.lastTrip):''}</div>`+
    note('约 7 公里，环岛、单车道桥、窄路会车与后方车流随机穿插。途中无提示，结束后评分复盘。')
  const r=routes[p.route]
  const starts=select('起点','from',r.points.map((q,i)=>option(i,q[1],p.from)).join(''))
  const best=bests[p.route]
  return `<div class="selectors">${route}${starts}</div>
    <div class="routePreview"><div>${thumb(p.route)}</div><div><b>${r.en}　·　${((r.km*1000-r.points[p.from][0])/1000).toFixed(1)} km${best!=null?'　·　最佳 '+best+' 分':''}</b>
      <small>${r.info}</small></div></div>`
}
function lessonForm(p,opts){
  const list=(start,end)=>lessons.slice(start,end).map((l,i)=>{
    const n=start+i,score=opts.scores?.[n]
    return option(n,l[3]+'　·　'+routes[l[0]].name+(score!=null?'　'+score+' 分':''),p.lesson)
  }).join('')
  const groups=`<optgroup label="基础操作">${list(0,basicCount)}</optgroup><optgroup label="跟车、环岛与让行">${list(basicCount)}${option(uturnLesson,'U 形掉头　·　中央分隔带开口',p.lesson)}</optgroup>`
  if(p.lesson===uturnLesson)return select('练习项目','lesson',groups)+note(controlHint('确认双向车流及开口空间。看镜，E 打右灯满 3 秒，按 L 查右后盲区，安全时低速掉头，回到左车道。'))
  const progress=p.lesson<4?`<div class="starterSteps" aria-label="右舵入门练习">${['机场取车','靠左会车','停车右转','环岛直行'].map((title,i)=>
    `<button data-action="focus-${i}" class="${i===p.lesson?'current':''}" aria-current="${i===p.lesson?'step':'false'}"><b>${opts.scores?.[i]!=null?'✓':i+1}</b>${title}</button>`).join('')}</div>`:''
  return select('练习项目','lesson',groups)+progress+note(controlHint(lessons[p.lesson][4]))
}
function parkingForm(p){
  const task=select('练习项目','task',['读牌靠边停车与起步','倒车侧方停车与起步','仅练从路边起步'].map((t,i)=>option(i,t,p.task)).join(''))
  const stay=p.task===0?select('停留时间','stay',[5,20,45].map(t=>option(t,t+' 分钟',p.stay)).join('')):''
  return `<div class="selectors">${task}${stay}</div><div class="parkingGoal">${note([
    '选左侧可免费停留的车位，停车后再驶回主路。',
    '倒入红车后方，距路缘 30 厘米内，距前车 1–2 米。',
    '车已停好。检查右后方，等主路来车通过后起步。'
  ][p.task])}${button('signs','停车标志图解')}</div>`
}
export function practicePage(opts,close,thumb=()=>'',bests={}){
  const p=practiceSettings(opts.practiceDraft),trip=isTrip(p),park=p.group===2
  const fixed=p.group===1&&['close','spaced'].includes(lessons[p.lesson]?.[5])
  const group=choices('练习内容','group',['自驾路线','路况专项','停车起步'],p.group)
  const content=park?parkingForm(p):p.group===1?lessonForm(p,opts):routesForm(p,opts,thumb,bests)
  return close+`<div class="eyebrow">SOUTH ISLAND　 /　 PRACTICE</div><div class="practiceHeading"><h2>练习模式</h2>${button('memo','新手备忘录','starterLink')}${button('warmup','右舵入门 · 从机场练起','starterLink')}</div>
    <div class="setupGroup">${group}${content}</div>
    <div class="examSettings">
      ${park?choices('泊车辅助','parkingAid',parkingChoices,p.parkingAid):choices('车道辅助',trip?'mixAssist':'assist',steeringLevels,trip?p.mixAssist:p.assist)}
      ${trip?'':choices('驾驶提醒','feedback',feedbackLevels,p.feedback)}
      ${choices('天气','weather',examWeather,p.weather)}
      ${park||trip||fixed?'':choices('后方车流','rearMode',followerNames,p.rearMode)}
      ${choices('驾驶坐姿','seat',[[-1,'低'],[0,'标准'],[1,'高']],p.seat)}
    </div>
    <p class="quiet">${controlHint(park?(p.parkingAid?'按住 U 辅助转向、换挡和驻车，松开即刹车。打灯、看镜及回头观察由你完成。':'Shift + W 缓行，V 切换前进和倒车，空格确认驻车。'):p.group===1&&p.lesson<4?('W 油门，B 轻刹，S 刹车。Q 左灯，E 右灯。'+(p.assist===2?'车道保持会辅助转向，观察、打灯和让行由你完成。':'短按 A 或 D 微调方向，按住转弯。')):trip?'按 P 可以提前结束并复盘，按 R 就近复位。':fixed?'本项固定后车距离，方便对照练习。':'选择「仅复盘」可隐藏即时提醒和练习分数。')}</p>
    <footer>${trip?'':button('watch','观看示范')}${button('startPractice','开始练习','primary')}</footer>`
}
