import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeDrive} from '../src/journey.js'
import {makeRoute} from '../src/roads.js'
import {Simulation,blankInput} from '../src/simulation.js'
import {examSettings,driveSettings,recentErrors,listeningOnly} from '../src/exam.js'
import {instructor,examCommand,scorecard} from '../src/assessment.js'
import {practicePage} from '../src/setup.js'
import {trainingPage} from '../src/training.js'
import {ExamVoice} from '../src/exam-voice.js'
import {voiceText,directions} from '../src/voice-lines.js'

const bank=JSON.parse(readFileSync(new URL('../assets/exam-en.json',import.meta.url),'utf8'))
const r=makeDrive('exam',202612)
const only={englishVoice:true,chineseHints:false}
const attempt=(setup=only,s=0)=>new Simulation(r,s,r.length,0,setup)
const flush=()=>new Promise(resolve=>setImmediate(resolve))
function pcm(id){
  const file=Buffer.from(bank[id].wav,'base64')
  const start=file.indexOf('data')+8
  const rate=file.readUInt32LE(24)
  return {file,start,duration:(file.length-start)/(2*rate)}
}

test('Every cue has a matching non-silent offline English WAV',()=>{
  assert.deepEqual(Object.keys(bank).sort(),Object.keys(voiceText).sort())
  for(const [id,line] of Object.entries(voiceText)){
    assert.equal(bank[id].text,line)
    assert.doesNotMatch(line,/[\u4e00-\u9fff]/)
    const {file,start,duration}=pcm(id)
    assert.equal(file.toString('ascii',0,4),'RIFF')
    assert.equal(file.toString('ascii',8,12),'WAVE')
    assert.equal(file.readUInt16LE(20),1)
    assert.equal(file.readUInt16LE(22),1)
    assert.equal(file.readUInt16LE(34),16)
    assert.equal(file.readUInt32LE(start-4),file.length-start)
    assert.ok(duration>1&&duration<9,id)
    let peak=0
    for(let i=start;i<file.length;i+=2)peak=Math.max(peak,Math.abs(file.readInt16LE(i)))
    assert.ok(peak>1000,id)
  }
})

test('English is opt-in, persists per exam, and is absent from all practice modes',()=>{
  assert.equal(listeningOnly(examSettings({chineseHints:false})),false)
  assert.equal(examSettings({englishVoice:'false'}).englishVoice,false)
  assert.equal(examSettings({englishVoice:true}).chineseHints,true)
  const a=attempt(JSON.parse(JSON.stringify(examSettings(only))))
  assert.ok(listeningOnly(a.examConfig))
  assert.equal(driveSettings(a,{englishVoice:false}).englishVoice,true)
  for(const type of ['exam','pause']){
    const page=trainingPage(type,a,{examDraft:a.examConfig},'')
    assert.match(page,/data-voice-option="englishVoice" checked/)
    assert.match(page,/data-voice-option="chineseHints"\s*>/)
    assert.match(page,/只听英文/)
    assert.match(page,/data-action="voiceSample"/)
  }
  const voice=new ExamVoice(bank,()=>{throw Error('must not start')})
  let calls=0
  voice.play=()=>calls++
  for(const practiceDraft of [{group:0},{group:1},{group:2},{group:0,route:8}]){
    assert.doesNotMatch(practicePage({practiceDraft},''),/data-voice-option|voiceSample/)
  }
  for(const road of [makeRoute(0),makeDrive('mix',202612),makeDrive('depart'),makeDrive('reverse')]){
    const sim=new Simulation(road,0,road.length,0,only)
    assert.equal(examCommand(sim),'')
    assert.doesNotMatch(trainingPage('pause',sim,{},''),/data-voice-option|voiceSample/)
    voice.update(sim);voice.repeat(sim)
  }
  voice.update(attempt({}));voice.repeat(attempt({}))
  assert.equal(calls,0)
})

test('Voice and captions point to exactly the same task, intersection, lane and exit',()=>{
  const a=attempt()
  const check=key=>{
    assert.equal(examCommand(a),key)
    assert.equal(instructor(a),directions[key][1])
  }
  check('depart')
  for(const j of r.junctions){
    a.spawn(j.line-113)
    check(j.kind==='round'?'third':j.turn>0?'right':'left')
    a.spawn(j.leave+9)
    check('proceed')
  }
  a.spawn(r.park.start)
  check('parallel')
  assert.equal(examCommand(attempt({...only,parkingAid:false},r.park.start)),'manual')
  a.parking.parkedAt=30;a.parking.aid={waitRelease:true}
  check('parked')
  a.parking.aid.waitRelease=false
  check('resume')
  a.spawn(r.change.a+96);check('twoLanes')
  a.spawn(r.change.a+133);check('change')
  a.manoeuvre.changed=true;check('proceed')
  a.spawn(r.uturn.entry-110);check('uturn')
  a.spawn(r.length-70);check('finish')
  for(const turn of [1,2,3]){
    const mini={r:{exam:true,junctions:[{line:110,leave:170,kind:'round',turn}]},loc:{s:15}}
    assert.equal(examCommand(mini),['','first','second','third'][turn])
  }
})

test('Listening only defers Chinese feedback, retaining identical scoring and full review',()=>{
  const runs=[{},only,{englishVoice:true,chineseHints:true}].map(config=>{
    const a=attempt(config)
    for(let i=0;i<83;i++){
      const controls=i<41?{gas:1}:{brake:1}
      a.tick(1/90,{...blankInput(),...controls},a.examConfig)
    }
    assert.ok(a.reports.length)
    assert.equal(recentErrors(a).length,listeningOnly(a.examConfig)?0:a.reports.length)
    assert.match(trainingPage('finish',a,{},''),/未检查内镜或右镜、右后盲区/)
    return [a.reports,scorecard(a)]
  })
  assert.deepEqual(runs[0],runs[1])
  assert.deepEqual(runs[0],runs[2])
})

// Observe playback lifecycle with an asynchronous decoder and controllable
// Web Audio sources. The actual sound data is checked above.
function fakeContext(decode=async()=>({})){
  const nodes=[]
  const ac={state:'running',decodeAudioData:decode,createBufferSource(){
    return {connect(){},disconnect(){},start(){nodes.push(this)},stop(){this.stopped=true}}
  }}
  return {ac,nodes}
}
test('One command plays once. Replay interrupts, pause stops, exit clears, previews never bleed into the test',async()=>{
  const {ac,nodes}=fakeContext()
  const speaker=new ExamVoice(bank,()=>ac)
  await speaker.sample()
  assert.ok(speaker.preview)
  speaker.reset()
  assert.ok(nodes[0].stopped)
  const a=attempt()
  for(let i=0;i<300;i++)speaker.update(a)
  await flush()
  assert.equal(nodes.length,2)
  assert.equal(speaker.active,'depart')
  await speaker.repeat(a)
  assert.ok(nodes[1].stopped)
  speaker.pause()
  assert.ok(nodes[2].stopped)
  speaker.update(a);await flush()
  assert.equal(nodes.length,4)
  nodes[3].onended()
  speaker.pause();speaker.update(a)
  await flush()
  assert.equal(nodes.length,4)
  a.spawn(r.junctions[0].line-50)
  speaker.update(a);await flush()
  assert.equal(speaker.active,'left')
  a.finished=true;speaker.update(a)
  assert.ok(nodes[4].stopped)
  assert.equal(speaker.active,'')
})

test('A late audio decode cannot restart speech after switching away or play an obsolete direction',async()=>{
  const pending=[]
  const {ac,nodes}=fakeContext(()=>new Promise(resolve=>pending.push(resolve)))
  const speaker=new ExamVoice(bank,()=>ac)
  const next=speaker.play('left')
  const latest=speaker.play('right')
  pending[1]({});await latest
  pending[0]({});await next
  assert.equal(nodes.length,1)
  assert.equal(speaker.active,'right')
  const preview=speaker.sample()
  speaker.pause();pending[2]({})
  await preview
  assert.equal(nodes.length,1)
  assert.ok(nodes[0].stopped)
})

test('Audio failure requests fallback captions and allows a retry',async()=>{
  const {ac,nodes}=fakeContext()
  let blocked=true
  const speaker=new ExamVoice(bank,()=>blocked?null:ac)
  const a=attempt()
  speaker.update(a);await flush()
  assert.ok(speaker.failed)
  assert.equal(speaker.active,'')
  blocked=false
  await speaker.repeat(a)
  assert.equal(speaker.failed,false)
  assert.equal(nodes.length,1)
  speaker.reset()
})

// Hold U and react only to completed recordings, with no access to Chinese
// prompts. Use the actual length of each clip and leave time to respond.
for(const zone of ['departure','park'])for(const delay of [0,3]){
  test('English-only parking aid: '+zone+', extra delay '+delay+' s',()=>{
    const a=attempt(only,r[zone].start),options=driveSettings(a,{})
    const voice=new ExamVoice(bank),heard=[]
    let end=0,next='',at=0,held=true,releaseAt,holdAt
    voice.play=id=>{
      voice.active=id
      heard.push(id)
      end=a.time+pcm(id).duration
    }
    for(let i=0;i<90*160&&!a.hit&&!a.failed&&!a.parking.finished;i++){
      if(voice.active&&end<=a.time){
        next=voice.active;voice.active='';at=a.time+delay
      }
      if(next&&a.time>=at){
        switch(next){
          case 'leftSignal':a.toggleSignal(-1);break
          case 'rightSignal':a.toggleSignal(1);break
          case 'parkMirror':case 'moveMirror':
            a.review.toggleMirror(a.time,delay===0?0:next==='parkMirror'?-1:1)
            releaseAt=i+40
            break
          case 'forward':if(a.review.pinned)a.review.toggleMirror(a.time,a.review.side);break
          case 'shoulder':a.controls.press('KeyL');break
          case 'behind':a.controls.press('KeyK');break
          case 'parked':case 'release':held=false;holdAt=i+70;break
          case 'assist':case 'move':held=true;break
        }
        next=''
      }
      if(i===holdAt)held=true
      if(i===releaseAt&&a.review.pinned)a.review.toggleMirror(a.time,a.review.side)
      a.tick(1/90,{...blankInput(),parkAssist:held},options)
      if(i%3===0)voice.update(a,held)
    }
    assert.equal(a.parking.phase,'done',heard.join(' '))
    assert.equal(a.hit,null)
    assert.deepEqual(a.reports,[])
    assert.ok(heard.includes('shoulder'))
    assert.equal(heard.filter(k=>k==='moveMirror').length,1,heard.join(' '))
    assert.equal(a.review.looks,zone==='park'?2:1)
    if(zone==='park'){
      assert.ok(heard.includes('parked')&&heard.indexOf('parked')<heard.indexOf('resume'))
      assert.equal(heard.filter(k=>k==='parkMirror').length,1)
      assert.equal(heard.filter(k=>k==='behind').length,2,heard.join(' '))
      assert.ok(!heard.includes('again'))
    }
  })
}
