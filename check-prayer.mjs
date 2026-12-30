// Reproduce the pin-and-feeler test and the illustrated calls, offline.
// Pure kinematics up to the moving feeler. The subsequent nine strikes
// are the museum's account, not a reconstruction of the hidden train.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {displayed} from './clock/atelier/lauf/auflage29.mjs'
import {prayerDay,prayerClip,bellSample} from './prayer-bell.mjs'

const read=n=>fs.readFileSync(new URL('./clock/'+n,import.meta.url))
const manifest=JSON.parse(read('dateien.json'))
for(const name of ['atelier/lauf/auflage29.mjs','atelier/lauf/bewegung.mjs',
 'atelier/lauf/kontakt29.mjs','atelier/lauf/profil29.mjs',
 'twin/doppelschlag.mjs','buehne/Uhr29.json']){
 assert.equal(createHash('sha256').update(read(name)).digest('hex'),manifest[name],name)
}
const u=JSON.parse(read('buehne/Uhr29.json'))
const calls=prayerDay(u,displayed)
const reference={morgen:['Morgen',6,7,9.40],mittag:['Front',12,12,9.93],abend:['Abend',17,18,11.58]}
assert.deepEqual(Object.keys(calls),Object.keys(reference))
const hitAngles=[],contact={},release={},rows=[]
let held='',samples=0
// Check across adjacent sequences without treating a sustained lift
// as another release. Both endpoints of each interval are sampled.
for(let k=0;k<u.calls.length;k++){
 const run=displayed(u,k)
 assert.equal(run.hits.length,run.h%12||12)
 for(const t of run.hits)hitAngles.push(run.frame(t).angles.clock)
 const end=Math.ceil(run.total*60)
 for(let j=0;j<=end;j++){
  const p=run.frame(Math.min(j/60,run.total))
  assert.equal(p.angles.S6<0,!!p.pin)
  if(held!==p.pin){
   if(held)(release[held]??=[]).push(run.h)
   if(p.pin)(contact[p.pin]??=[]).push(run.h)
   held=p.pin
  }
  samples++
 }
}
assert.equal(held,'')
assert.equal(hitAngles.length,156)
const first=hitAngles[0]
// Measure equivalent phases at consecutive hour strikes. Close the
// cycle at the next day's first strike, not at an arbitrary video frame.
for(let i=1;i<hitAngles.length;i++)assert(Math.abs(hitAngles[i]-hitAngles[i-1]-360/156)<1e-8)
const degrees=hitAngles.at(-1)-first+360/156
assert(Math.abs(degrees-360)<1e-8)
assert.equal(Object.keys(release).length,3)
let strokes=0
for(const [key,e]of Object.entries(calls)){
 const [name,startHour,endHour,maxLift]=reference[key]
 assert.equal(e.name,name);assert.deepEqual(contact[name],[startHour]);assert.deepEqual(release[name],[endHour])
 assert.equal(e.hour,endHour);assert.equal(Number(e.lift.toFixed(2)),maxLift)
 const clip=prayerClip(e)
 assert.equal(clip.hits.length,9)
 assert(clip.hits[0]>clip.restored)
 let last=-1,previous=0
 for(let i=0;i<=Math.ceil(clip.total*60);i++){
  const t=Math.min(i/60,clip.total),p=clip.frame(t)
  assert(p.sample>=last-1e-8)
  const expected=e.run.frame(p.sample)
  assert.deepEqual(p.angles,expected.angles)
  assert.deepEqual(p.offsets,expected.offsets)
  assert(p.steps===previous||p.steps===previous+1)
  if(p.held)assert(Math.abs(p.angles.S6)<1e-8)
  if(p.steps)assert(p.held)
  previous=p.steps;last=p.sample
 }
 for(const [i,t]of clip.hits.entries()){
  assert.equal(clip.frame(t-.0001).steps,i)
  assert.equal(clip.frame(t).steps,i+1)
  assert.equal(clip.frame(t+.0001).steps,i+1)
 }
 assert.equal(previous,9)
 strokes+=previous
 rows.push({pin:key,firstContact:startHour,releaseInModel:endHour,liftDeg:maxLift,prayerStrikes:previous})
}
assert.equal(strokes,27)
// Check actual generated PCM summed with the same gain as in the browser.
const audio=[]
for(const sr of [44100,48000]){
 let y
 bellSample({sampleRate:sr,createBuffer:(channels,n)=>({getChannelData:()=>y=new Float32Array(n)})})
 const hits=prayerClip(calls.mittag).hits
 const z=new Float32Array(14*sr)
 for(const hit of hits){
  const at=Math.round((hit-hits[0])*sr)
  for(let i=0;i<y.length;i++)z[at+i]+=.78*y[i]
 }
 let largest=0,rms=0
 for(const x of z){largest=Math.max(largest,Math.abs(x));rms+=x*x}
 assert(largest>.1&&largest<1)
 assert.equal(z[0],0);assert.equal(z.at(-1),0)
 audio.push({sampleRate:sr,peak:+largest.toFixed(4),rms:+Math.sqrt(rms/z.length).toFixed(4)})
}
console.log(JSON.stringify({samples,modelDegreesPerCycle:+degrees.toFixed(8),hourStrikes:hitAngles.length,rows,
 illustratedPrayerStrikes:strokes,audio},null,2))
