/* A clock trip asks for ONE start. The next stop is searched only from
   the current angular position of S1. The dial, step number, period
   and simulation time are not inputs to the count decision. A complete
   through interval covers exactly six degrees per fast revolution.
   The plate and the delayed upper stop are tested on actual K27 meshes
   in rueckweg_schluss.py. Covers, switches and drive remain assumptions. */
import * as fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {d,g,Z,hash,rad,dir} from './rueckweg_feder.mjs'
import {hypothesis,simulate,files,src} from './rueckweg_motor.mjs'
const {abs,min,max,round,cos,sin,PI}=Math
export const probe=JSON.parse(fs.readFileSync(Z+'Schlussrad.json'))
const geo=probe.shape
const hold=JSON.parse(fs.readFileSync(dir+'Freistellung.json'))
const {phi,R,z,slack}=hold.geometry
export function principal(x){return x-360*round(x/360)}
const depth=geo.depth
function rim(theta,profile,width){
 let height=1.
 for(let [center,h,ramp] of profile){
  const u=(abs(principal(theta-center))+width*.5-h)/ramp
  height=min(height,max(0.,u))
 }
 return depth*height**2*(3.-2*height)
}
function heart(f){
 return max(0.,R*cos(max(0.,phi-abs(principal(f*6)))*rad)-z-slack)
}
export function lookup(drive,end=0,trial={}){
 const width=trial.width??geo.heelWidth
 const profile=trial.profile??geo.profile
 const ratio=trial.ratio??1/13
 const theta=drive*ratio+(trial.offset||0)
 const scale=rim(theta,profile,width)
 const delayed=heart(drive)
 const shift=max(scale,delayed,end)
 return {drive,theta,scale,delayed,end,shift}
}
const [clearOn,clearOff]=probe.flatDominates
const decision=(clearOff-60*d.stop)/60,after=60-d.stop
assert.ok(clearOn<90&&clearOff>3510&&decision<0)
function slot(drive,trial={}){
 // Both decision windows are short. Check the continuous range
 // of S1 positions and require a complete floor or a complete land.
 // An untested transition is reported rather than rounded to a stop.
 const q=lookup(drive,0,trial),lo=lookup(drive+decision,0,trial),hi=lookup(drive+after,0,trial)
 const w=.5*(trial.width??geo.heelWidth)
 const span=hi.theta-lo.theta
 let allFree=true,allLow=false
 for(const [center,half,ramp] of (trial.profile??geo.profile)){
  const delta=abs(principal(.5*(lo.theta+hi.theta)-center))
  if(delta+.5*span+w<half)allLow=true
  if(max(0,delta-.5*span)+w<half+ramp)allFree=false
 }
 // A trough clears the COUNT rim throughout this interval. At its
 // leading endpoint the independent D-follower still holds the full
 // drop. It returns to zero before the certified K27 contact.
 if(allLow){
  assert.ok([lo,q,hi].every(x=>x.scale===0))
  assert.ok(abs(lo.delayed-depth)<1.e-9&&lo.shift===lo.delayed)
  assert.equal(q.shift,0)
  assert.equal(hi.shift,0)
  return 1
 }
 if(allFree){assert.ok([lo,q,hi].every(x=>abs(x.shift-depth)<1e-9&&x.scale===depth));return 0}
 return -1
}
export function start(f,trial={},hits=null){
 // Current rotor can be at the photographic pose, or anywhere within
 // one period behind the next hard stop. No reset of wheel angle.
 const k=Math.floor((f-d.stop+1.e-7)/60.)+1
 const first=k*60.+d.stop
 const flash=trial.trip??depth
 if(flash<=hold.threshold[1])return 0
 if(trial.reach!==undefined&&trial.reach+1e-9<clearOn/60.)return 0
 for(let j=0;j<78;j++){
  const a=first+j*60.,endi=slot(a,trial)
  if(hits)hits.push({f:a,...lookup(a,0,trial),state:endi})
  if(endi<0)return 0
  if(endi)return j+1
 }
 return 0
}
function countOnly(opt={},f=0,calls=24){
 const a=[]
 for(let i=0;i<calls;i++){
  const v=start(f,opt)
  if(v===0)break
  a.push(v)
  f=(Math.floor((f-d.stop+1e-7)/60)+v)*60+d.stop
 }
 return a
}
export const artFiles=()=>Object.fromEntries([...Object.keys(files()),dir+'Freistellung.json',Z+'Schlussrad.json','rueckweg_zaehler.mjs'].map(k=>[k,hash(k)]))
export function examine(config={},trial={},options={}){
 const probes=[],rows=[],groups=[],back=[]
 let last=null,reverseMotion=false,nReverse=null
 const {range=false}=options
 function scan({f}){
  let j=start(f,trial,probes)
  groups.push(j)
  return j
 }
 function sink(key,...t){
  const [time,f,w,n,b,h,u,v,speed,mode,q,top,low,e,j,N]=t
  if(key==='reverse-touch')reverseMotion=true
  if(reverseMotion){
   if(b-top>1e-6&&top<d.B-1.e-6&&b<d.B-1.e-6&&n>src.end&&mode===0){
    if(!nReverse){
     nReverse={minB:b,depth:0,x:0,s:0,a:t}
     back.push(nReverse)
    }
    if(b<nReverse.minB){nReverse.minB=b;nReverse.low=t}
    nReverse.depth=max(nReverse.depth,(b-top)*rad*(config.arm??hypothesis.arm)/(config.ratio??hypothesis.ratio))
    nReverse.s++
   }else if(top>=d.B&&nReverse){
    nReverse.end=t;nReverse=null;reverseMotion=false
   }
  }
  if(!range)return
  // Fine resolution on the two catches and the physical reverse touch.
  let fast=b>0.01||h>.4||top<d.rail||mode!==0||n>1.6
  const tick=top<d.rail||h>d.H+.05||b<d.B-.01||abs(u)>.001||abs(v)>.001?.24:fast?3.:20.
  if(key||!last||time-last>=tick-1e-10){
   rows.push([key,...t])
   last=time
  }
 }
 const run=simulate(config,sink,scan)
 assert.equal(run.series.length,groups.length)
 if(run.passes){
  assert.equal(back.length,run.s.bumps)
  assert.ok(back.every(r=>r.s>2&&r.minB<d.B&&r.end&&r.depth>0))
 }
 return {run,groups,probes,back,rows}
}
export function main(){
 assert.equal(probe.shape.profile.length,11)
 const order=Array.from({length:24},(_,i)=>(i%12)||12)
 const ref=countOnly()
 assert.deepEqual(order,ref)
 let switched=[]
 for(let i=0;i<12;i++){
  let f=d.stop+(probe.baseline.stops[i]-1)*60
  const s=countOnly({},f,12)
  assert.deepEqual(s,order.slice(i+1,i+13))
  switched.push(s)
 }
 // Controls alter the ring, the trigger or angular coupling.
 let errors={}
 for(let k of [{trip:.015},{reach:0},{profile:[]},{ratio:169/1872},{width:4.5},{offset:.85}]){
  const s=countOnly(k)
  assert.notDeepEqual(s,ref);errors[JSON.stringify(k)]=s
 }
 for(let e of probe.controls.filter(c=>'remove' in c.options)){
  let s=countOnly({profile:e.profile})
  assert.notDeepEqual(s,ref)
  assert.deepEqual(s.slice(0,e.series.length),e.series)
 }
 let q=examine({flex:1,dt:.025},{},{range:true})
 let r=q.run
 assert.ok(r.passes&&r.s.releases===2&&r.s.catches===2&&r.s.rests===2)
 assert.equal(q.probes.length,156)
 assert.ok(q.probes.every((v,i)=>v.state===(probe.reading[i].call==='seat'?1:0)))
 assert.deepEqual(q.groups,ref)
 let repeated=examine({flex:1,dt:.05,groups:168})
 assert.ok(repeated.run.passes&&repeated.run.s.releases===14&&repeated.run.s.catches===14&&repeated.run.s.rests===14)
 assert.deepEqual(repeated.groups,Array(7).fill(ref).flat())
 assert.equal(repeated.back.length,14)
 const {rows,...nominal}=q
 const {groups,back,run}=repeated
 const prior=Z+'Dauerlauf.json'
 const startShot=JSON.parse(fs.readFileSync(prior)).cases[2].run
 assert.deepEqual(nominal.run.s,startShot.s)
 const summary={files:{...artFiles(),[prior]:hash(prior)},nominal,week:{groups,back,stats:run.s,pass:run.passes},switched,errors}
 console.log('ref',ref,'calls',q.probes.length,'snapshots',rows.length,'reverse',q.back.map(b=>[b.s,b.minB,b.depth]),r.s.minN)
 console.log('week',run.s.steps,run.s.catches,run.s.releases,run.s.rests,back.length)
 fs.writeFileSync(Z+'Eigenlauf.json',JSON.stringify(summary),{flag:'wx'})
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main()
