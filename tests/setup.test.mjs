import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {practiceSettings,practicePlan,isTrip,practicePage,practicePrefKey} from '../src/setup.js'
import {examSettings,examPrefKey,driveSettings} from '../src/exam.js'
import {routes,lessons} from '../src/roads.js'
import {makeDrive} from '../src/journey.js'
import {Simulation} from '../src/simulation.js'
import {trainingPage} from '../src/training.js'

test('Home exposes two drive entries and no former quick-launch buttons or missing fixed UI controls',()=>{
  const html=readFileSync(new URL('../src/layout.html',import.meta.url),'utf8')
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const launch=html.split('id="launch"')[1].split('</div>')[0]
  assert.deepEqual([...launch.matchAll(/<button id="([^"]+)"/g)].map(m=>m[1]),['examIntro','practiceIntro'])
  assert.doesNotMatch(html,/id="(parkIntro|courseIntro|newModes|mixIntro|advancedIntro|demo|begin)"/)
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  for(const [,id] of main.matchAll(/\$\('([^']+)'\)/g)){
    if(!['tripPlace','tripCode','examSettingNote'].includes(id))assert.ok(ids.includes(id),id)
  }
})
test('Practice setup preserves all eight roads, all 32 starts and all 18 lessons',()=>{
  assert.equal(routes.length,8)
  let count=0
  for(const [route,r] of routes.entries())for(const [from,point] of r.points.entries()){
    const p=practiceSettings({group:0,route,from})
    assert.deepEqual(practicePlan(p),{id:route,start:from,lesson:-1})
    const html=practicePage({practiceDraft:p},'')
    assert.ok(html.includes(point[1])&&html.includes(r.name))
    assert.match(html,/车道辅助/)
    assert.match(html,/驾驶提醒/)
    count++
  }
  assert.equal(count,32)
  assert.equal(lessons.length,18)
  for(const [lesson,l] of lessons.entries()){
    const p=practiceSettings({group:1,lesson})
    assert.deepEqual(practicePlan(p),{id:l[0],start:l[1],lesson})
    const html=practicePage({practiceDraft:p},'')
    assert.ok(html.includes(l[3])&&html.includes(l[4]))
    assert.equal(html.includes('后方车流'),!['spaced','close'].includes(l[5]))
  }
})
test('Curb, reverse, departure, parking duration and signs are options under the same practice page',()=>{
  for(const [task,mode] of ['curb','reverse','depart'].entries()){
    const p=practiceSettings({group:2,task,stay:45})
    const opts={practiceDraft:p}
    assert.deepEqual(practicePlan(p),{mode,seed:818,minutes:task===0?45:20})
    const html=practicePage(opts,'')
    assert.match(html,/练习模式/)
    assert.match(html,/按住 U 辅助/)
    assert.equal(html.includes('停留时间'),task===0)
    assert.match(html,/停车标志图解/)
    const signs=trainingPage('signs',null,opts,'')
    assert.equal(signs.match(/class="signGuide"/g).length,8)
    assert.ok(signs.includes((task===0?'45':'20')+' 分钟'))
  }
})
test('A mixed trip can change weather and steering independently, remains silent and cannot run as a demo',()=>{
  const p=practiceSettings({route:routes.length,group:0,feedback:true,assist:1,mixAssist:2,weather:2,seat:1})
  assert.equal(isTrip(p),true)
  assert.deepEqual(practicePlan(p,938141),{mode:'mix',seed:938141,minutes:20})
  const html=practicePage({practiceDraft:p,seed:938141},'')
  assert.match(html,/938141/)
  assert.doesNotMatch(html,/观看示范|即时提醒/)
  const a=new Simulation(makeDrive('mix',938141))
  const live=driveSettings(a,{...p,demo:true})
  assert.deepEqual([live.weather,live.assist,live.feedback,live.parkingAid,live.demo],[2,2,false,false,false])
})
test('Stored practice choices are validated. An exam has its own settings even while another draft is open',()=>{
  const p=practiceSettings({route:98,from:-1,lesson:888,stay:99,weather:'rain',parkingAid:null})
  assert.deepEqual(p,practiceSettings(null))
  assert.notEqual(examPrefKey,practicePrefKey)
  const config=examSettings({weather:1,assist:2,feedback:false,parkingAid:false})
  const a=new Simulation(makeDrive('exam',202612),0,Infinity,0,config)
  const live=driveSettings(a,{...p,practiceDraft:{weather:0,assist:0,parkingAid:true}})
  assert.deepEqual([live.weather,live.assist,live.feedback,live.parkingAid],[1,2,false,false])
  assert.deepEqual([p.weather,p.assist,p.feedback,p.parkingAid],[0,1,true,true])
})
