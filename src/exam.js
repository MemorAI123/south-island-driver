export const steeringLevels=['手动转向','轻度辅助','车道保持']
export const feedbackLevels=['仅复盘','即时提醒']
export const examWeather=['晴天','黄昏','雨天']
export const listeningOnly=setup=>!!setup?.englishVoice&&setup.chineseHints===false
export const examPrefKey='southern-road-test-settings-v1'

// Keep the configuration on each attempt, not on the cached road. A menu
// opened during another drive edits a draft only, until the user starts.
export function examSettings(raw={},fallbackWeather=0){
  const valid=v=>Number.isInteger(v)&&v>=0&&v<=2
  return Object.freeze({
    assist:valid(raw?.assist)?raw.assist:2,
    feedback:raw?.feedback!==false,
    englishVoice:raw?.englishVoice===true,chineseHints:raw?.chineseHints!==false,
    parkingAid:raw?.parkingAid!==false,
    weather:valid(raw?.weather)?raw.weather:valid(fallbackWeather)?fallbackWeather:0
  })
}
export function driveSettings(sim,opts){
  if(sim.r.exam)return {...opts,...sim.examConfig,demo:false}
  if(sim.r.mixed)return {...opts,assist:opts.mixAssist??0,demo:false,feedback:false,parkingAid:false}
  return opts
}
export function examSummary(setup){
  const items=[steeringLevels[setup.assist],feedbackLevels[Number(setup.feedback&&!listeningOnly(setup))],examWeather[setup.weather],setup.parkingAid?'泊车辅助可用':'手动停车']
  if(setup.englishVoice)items.push(listeningOnly(setup)?'纯英文听力':'英文播报＋中文提示')
  return items.join('　·　')
}
// Show only actual assessment events. The route remains silent, so enabling this
// cannot expose coach hints, navigation, scoring totals or scripted hazards.
export function recentErrors(sim){
  if(!sim.r.exam||!sim.examConfig?.feedback||listeningOnly(sim.examConfig))return []
  const recent=[]
  for(let i=sim.reports.length-1;i>=0&&recent.length<4;i--){
    const event=sim.reports[i]
    if(sim.time-event.time>=4.5)break
    if(event.severity)recent.unshift(event)
  }
  return recent
}
