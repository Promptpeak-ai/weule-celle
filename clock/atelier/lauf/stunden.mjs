// Sample one of the 24 selectable hours at 30 Hz, with the final stop.
// The only output on stdout is input for the independent C++ mesh check.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {sequence,spin} from './bewegung.mjs'
const args=process.argv.slice(2)
const detail=args[1]==='--contacts'
if(detail)args.pop()
assert.ok(args.length===1&&/^([01][0-9]|2[0-3])$/.test(args[0]),'Usage: node atelier/lauf/stunden.mjs HH  (00 ... 23) [--contacts for 09, 10, 21 or 22]')
const h=Number(args[0]),ix=(h+12)%24
const list=JSON.parse(fs.readFileSync('dateien.json'))
const read=n=>{
 const body=fs.readFileSync(n)
 assert.equal(createHash('sha256').update(body).digest('hex'),list[n])
 return JSON.parse(body)
}
const m=read('buehne/Ansichten.json'),u=read('buehne/Uhr29.json'),ks=['fixed',...Object.keys(u.axes)]
const turn=sequence(u,ix)
assert.equal(turn.h,h)
const count=Math.ceil(turn.total*30)+1
assert(count<900)
if(detail)assert([9,10,21,22].includes(h))
const range=(start,end,hz)=>Array.from({length:Math.round((end-start)*hz)+1},(_,i)=>(Math.round(start*hz)+i)/hz)
// Optional targeted oversampling, IN ADDITION TO all 24 full time traces.
// 120 Hz across the stud and hook. 600 Hz across the loaded return.
const frames=detail?(turn.wind?[...range(2.8,13.2,120),...range(21.4,23.1,600)]:range(2.8,12.2,120)):
 Array.from({length:count},(_,i)=>Math.min(turn.total,i/30))
const length=frames.length
const last=turn.frame(turn.total)
assert.equal(last.steps,h%12||12)
assert(frames.at(-1)<=turn.total)
let p0=0,f0=0
const all=m.items.map(([count,triangles,moving],id)=>{
 const p={first:p0,count,face:f0,triangles,moving,id}
 p0+=count;f0+=triangles
 return p
})
assert.equal(m.n,p0);assert.equal(m.faces,f0)
// Keep the full face and vertex indices of the actual GLB. The optional
// local test narrows only the set of bodies and increases sample rate.
const group=['S5','A2','finger','pad','rock','cord','tail']
const items=detail?all.filter(p=>group.includes(p.moving)||[16,39,40].includes(p.id)||(p.id>=2597&&p.id<=2609)):all
process.stderr.write(JSON.stringify({hour:h,length,end:frames.at(-1),strikes:last.steps,
 ...(detail?{ids:items.map(p=>p.id),frames}:{} )})+'\n')
let ans=[]
function row(...a){ans.push(a.flat(3).join(' '))}
row(m.n,m.faces,items.length,ks.length,frames.length,ks.indexOf('cord'))
for(let p of items){
 let g=ks.indexOf(p.moving||'fixed');assert(g>=0)
 row(p.first,p.first+p.count,p.face,p.face+p.triangles,g)
}
row(u.origin,u.matrix,u.spool.pitch,u.spool.rollRadius,u.spool.launchAngle,u.spool.shoe[0])
const xyz=[[1,0,0],[0,1,0],[0,0,1]],zero=[0,0,0]
for(const t of frames){
 const state=turn.frame(t)
 row(state.n,state.bend?.v??zero);row(xyz,zero)
 for(const name of ks.slice(1)){
  const {o,z}=u.axes[name],ang=state.angles[name]
  const v=spin(o,z,ang),r=state.offsets[name]??zero
  row(xyz.map(p=>spin(p,z,ang)),o.map((x,i)=>x+r[i]-v[i]))
 }
}
process.stdout.write(ans.join('\n')+'\n')
