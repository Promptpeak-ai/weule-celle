// Count the states committed by the reduced drum and winding model.
// The hour releases the mechanism. Only the current wheel phase enters
// the stop decision. Read expected counts after the final movement.
// No resets between sequences. Overlap is counted only once.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {start} from './rueckweg_zaehler.mjs'
import {simulate} from './rueckweg_motor.mjs'
const parts=Array.from({length:168},(_,i)=>({sequence:i+1,hour:(12+i)%24,steps:0,motion:0,waiting:0,winding:0,coasting:0,mixed:0,substeps:0,halvings:0}))
const observed=[]
const committed=(j,df,mode,dt,level)=>{
 const a=parts[j-1]
 a.steps++
 if(df!==0)a.motion++
 else if(!mode)a.waiting++
 if(mode===1)a.winding++
 if(mode===2)a.coasting++
 if(mode!==0&&df!==0)a.mixed++
 if(level>0){
  a.substeps++
  a.halvings=Math.max(a.halvings,level)
 }
}

const run=simulate({flex:1,dt:.05,groups:168,committed},null,({f,j})=>{
 const result=start(f)
 parts[j-1].strikes=result
 observed.push(result)
 return result
})
assert.equal(run.passes,true);assert.deepEqual(observed,Array.from({length:168},(_,i)=>i%12||12))
const marks=run.events.filter(q=>['on','cut','rest','caught','release','return'].includes(q.key)).map(q=>[q.key,q.a[14]])
for(const q of parts){
 q.switches=marks.filter(e=>e[1]===q.sequence).map(e=>e[0])
 assert.ok(q.steps>0 && q.motion>0)
 assert.equal(q.steps,q.motion+q.waiting+q.winding+q.coasting-q.mixed)
}
const sum=Object.fromEntries(['steps','strikes','motion','waiting','winding','coasting','mixed','substeps'].map(k=>[k,parts.reduce((s,q)=>s+q[k],0)]))
assert.equal(sum.steps,run.s.steps)
assert.equal(sum.strikes,1092)
assert.equal(marks.length,14*6)
for(const key of ['on','cut','rest','caught','release','return'])assert.equal(marks.filter(([k])=>k===key).length,14)

const result={maximumStep:run.c.dt,summary:sum,parts}
const predicted=JSON.parse(fs.readFileSync('Schrittliste.json'))
assert.deepEqual(result,predicted)
assert.equal(sum.steps,5766253)
assert.equal(run.s.catches,14)
assert.equal(Math.max(...parts.map(x=>x.halvings)),7)
const report={hours:parts.length,strikes:sum.strikes,steps:sum.steps,windings:run.s.catches,subdividedSteps:sum.substeps,firstDay:[parts[0],parts[1],parts[9]]}
process.stdout.write(JSON.stringify(report,null,2)+'\n')
