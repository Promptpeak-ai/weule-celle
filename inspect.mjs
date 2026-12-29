// Recompute an hour, inspect release and arrest, and check its saved poses.
// Neither a dependency install nor a connection to a server is needed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {displayed,meshPose,reserve} from './clock/atelier/lauf/auflage29.mjs'
import {sequence,apply,world} from './clock/atelier/lauf/bewegung.mjs'
const read=n=>fs.readFileSync(new URL('./clock/'+n,import.meta.url))
const manifest=JSON.parse(read('dateien.json'))
for(const name of ['atelier/lauf/auflage29.mjs','atelier/lauf/bewegung.mjs','atelier/lauf/kontakt29.mjs','atelier/lauf/profil29.mjs','twin/doppelschlag.mjs','buehne/Uhr29.json']){
 assert.equal(createHash('sha256').update(read(name)).digest('hex'),manifest[name],name)
}
const u=JSON.parse(read('buehne/Uhr29.json'))
const value=process.argv[2]??'12'
assert((/^(?:[01]?[0-9]|2[0-3]|all)$/.test(value))&&process.argv.length<=3,'Usage: node inspect.mjs [00…23 | all]')
const all=value==='all'
const timeline=fs.readFileSync(new URL('./timeline.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number))
assert.equal(timeline.length,24)
const rows=[],rod=world(u,...u.rod)
let sum=0,samples=0,flexedCablePoses=0,limitedTravelPoses=0
const round=x=>Number(x.toFixed(5))
for(let h=0;h<24;h++){
 if(!all&&h!==Number(value))continue
 const k=(h+12)%24,s=displayed(u,k),unrounded=sequence(u,k)
 const n=Math.ceil(s.total*30)+1,expect=h%12||12
 assert.equal(s.h,h)
 const [hour,first,last,strikes]=timeline[k]
 assert.deepEqual([hour,last-first+1,strikes],[h,n,expect])
 assert.equal(first,k?timeline[k-1][2]+1:1)
 assert.equal(s.frame(0).steps,0)
 assert.equal(s.frame(s.total).steps,expect)
 assert.equal(s.hits.length,expect)
 let step=0
 for(let j=0;j<n;j++){
  const p=unrounded.frame(Math.min(j/30,s.total))
  assert.equal(meshPose(u,p),p)
  assert(reserve(u,p.w,p.angles.pull)>=.000035-1e-10)
  assert(p.steps===step||p.steps===step+1)
  step=p.steps
  if(p.bend)flexedCablePoses++
  if(p.e-p.actual>1e-8)limitedTravelPoses++
 }
 assert.equal(step,expect)
 const tooth=t=>-s.frame(t).angles.centre*156/360
 const events=s.hits.map((t,i)=>{
  const prior=s.frame(t-.0001),after=s.frame(t+.0001)
  assert.equal(prior.steps,i);assert.equal(after.steps,i+1)
  // Compare like phases. The approach and the run-out to rest are partial pitches.
  const pitches=i?tooth(t)-tooth(s.hits[i-1]):null
  if(i){
   assert(Math.abs(pitches-2)<1e-8)
   // These two wheels carry different scales. During a like-for-like
   // interval the pin wheel travels half as far as the count wheel.
   const a=s.frame(s.hits[i-1]).angles,b=s.frame(t).angles
   assert(Math.abs(78*(b.Rad-a.Rad)-180)<1e-8)
   assert(Math.abs(78*(b.centre-a.centre)+360)<1e-8)
  }
  return {strike:i+1,seconds:round(t),pitchesSinceLastStrike:i?round(pitches):null,leverLift:round(after.lift)}
 })
 const stop=s.frame(s.total)
 assert(Math.abs(stop.lift)<1e-9)
 assert(Math.abs(stop.f-u.calls[k][4])<1e-8)
 if(!all)console.table(events)
 rows.push({hour:h,strikes:step,poses:n,firstFrame:first,lastFrame:last,seconds:round(s.total),winding:s.wind>0})
 samples+=n;sum+=step
}
if(all){assert.equal(samples,9192);assert.equal(sum,156);assert.equal(flexedCablePoses,15);assert.equal(limitedTravelPoses,6)}
console.table(rows)
console.log(JSON.stringify({hours:rows.length,strikes:sum,poses:samples,flexedCablePoses,limitedTravelPoses}))
if(all||Number(value)===12){
 const q=sequence(u,0).frame(3.95),p=displayed(u,0).frame(3.95)
 const old=reserve(u,q.w,q.angles.pull),now=reserve(u,p.w,p.angles.pull)
 assert.equal(p.nominalPull,q.angles.pull)
 assert(old<.000002&&now>=.000035-1e-10)
 const a=apply(u,p,'wire',rod),b=apply(u,p,'pull',rod)
 assert(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-8)
 console.log(JSON.stringify({seconds:3.95,pinClearanceBefore:old,pinClearanceAfter:now,leverAdjustmentDegrees:p.angles.pull-q.angles.pull}))
}
