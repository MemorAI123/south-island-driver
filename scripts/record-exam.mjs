// Optional Windows-only tool. The shipped HTML and normal builds use the
// existing recordings. No speech service or network is needed to play them.
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {voiceText} from '../src/voice-lines.js'

const script=String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$lines=ConvertFrom-Json ([Console]::In.ReadToEnd())
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice.SelectVoice('Microsoft Zira Desktop')
  $voice.Rate=-1
  foreach ($line in $lines) {
    $stream=New-Object System.IO.MemoryStream
    try {
      $voice.SetOutputToWaveStream($stream)
      $voice.Speak($line)
      $voice.SetOutputToNull()
      [Console]::WriteLine([Convert]::ToBase64String($stream.ToArray()))
    } finally { $stream.Dispose() }
  }
} finally { $voice.Dispose() }
`
const inputs=Object.entries(voiceText)
const {status,error,stdout,stderr}=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{
  input:JSON.stringify(Object.values(voiceText)),encoding:'utf8',maxBuffer:24*1024*1024,windowsHide:true
})
if(error||status!==0)throw error||new Error(stderr)
const recordings=stdout.trim().split(/\r?\n/)
if(recordings.length!==inputs.length)throw Error('Incomplete speech output')
let seconds=0
const bank=Object.fromEntries(inputs.map(([key,text],i)=>{
  const wav=recordings[i],pcm=Buffer.from(wav,'base64')
  const at=pcm.indexOf('data'),rate=pcm.readUInt32LE(24)
  if(at<0||pcm.toString('ascii',0,4)!=='RIFF'||pcm.length<rate||pcm.readUInt16LE(34)!==16)throw Error(key)
  seconds+=pcm.readUInt32LE(at+4)/(rate*2)
  return [key,{text,wav}]
}))
const dir=new URL('../assets/',import.meta.url)
await mkdir(dir,{recursive:true})
await writeFile(new URL('exam-en.json',dir),JSON.stringify(bank,null,1)+'\n')
console.log('Offline English recordings:',inputs.length,'duration:',seconds.toFixed(1),'s')
