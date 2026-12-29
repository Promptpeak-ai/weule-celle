/* 24 hours, 156 strikes. Run with Node 20 or later from this directory.
 * The recorded contacts are a reference from one reconstruction, not
 * measurements of the historical clock in motion. */
import * as fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fitted,sequence,spin,state,lever,follow,other,tick,selector,drive,timeAt,apply,world,fromFrame,mod,rad} from './atelier/lauf/bewegung.mjs'
import {separation,tabPlane,lineContact,ridge} from './atelier/lauf/kontakt29.mjs'
import {armChecks,extraMatrices} from './atelier/lauf/spalt29.mjs'
import {palletEvents} from './atelier/lauf/kontakte.mjs'
import {MeshoptDecoder as decode} from './daten/meshopt_decoder.module.mjs'
const sha=a=>createHash('sha256').update(a).digest('hex')
const file=n=>fs.readFileSync(new URL(n,import.meta.url))
const read=n=>JSON.parse(file(n))
const listed=read('dateien.json')
for(const [n,digest]of Object.entries(listed)){
 assert(!n.startsWith('.')&&!n.startsWith('/')&&!n.includes('..')&&/^[a-zA-Z0-9._/-]+$/.test(n),n)
 assert.equal(sha(file(n)),digest,n)
}
const {execFileSync}=await import('node:child_process')
const week=JSON.parse(execFileSync(process.execPath,['wochenprobe.mjs'],{cwd:new URL('woche/',import.meta.url),encoding:'utf8'}))
assert.deepEqual([week.hours,week.strikes,week.steps,week.windings],[168,1092,5766253,14])
assert.deepEqual(week.firstDay.map(a=>a.steps),[33618,7234,192577])
const u=read('buehne/Uhr29.json'),m=read('buehne/Ansichten.json')
const {log,G,trace,geo,hold}=read('daten/Kontakte.json')
const d={log},J={G},study={trace}
const {phi,R,z,slack}=hold
const {abs,min,max,cos,sin,hypot,round}=Math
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
const errors={},counts={}
function bound(k,x,t){
 assert.ok(isFinite(x)&&abs(x)<=t,k+' delta '+x+' > '+t)
 errors[k]=max(abs(x),errors[k]||0)
 counts[k]=(counts[k]||0)+1
}
for(const [w,h] of study.trace)bound('pull',lever(u,w)-h,1e-8)
for(const [name,g] of Object.entries(u.pins)){
 for(const [a,b,n,x] of J.G[name].control.trace){
  const turn=follow(u,g,a),[out,dis]=other(turn)
  bound('rise',turn-b,1e-8);bound('slot',dis-x,1e-8);bound('n1',n-out,1e-8)
 }
}
// Tracked drive, work front, motor, crank, three rollers, test for an
// incorrect axis or an unnoticed change to the original gear ratio.
for(const [key,t,f,n,b,h,e,e0,motor,q,top] of d.log){
 const p=state(u,t),v=p.angles
 assert.deepEqual(Object.keys(v).sort(),Object.keys(u.axes).sort())
 bound('drive',f-p.f,1e-8);bound('drum',p.n-n,.000002)
 bound('A2',v.A2-b,.00003);bound('S5',v.S5-h,.00003)
 // Independent bisection on the unreduced input, with the original
 // angle comparisons above intact. The small extra rise uses only the
 // exported contour where the nominal force model carries the flank.
 const shown=fitted(u,p).angles.S5
 const flank=ridge(u,b,h,spin)
 let target=h
 if(flank&&flank(h)<.000009){
  let lo=h,hi=h+.00008
  assert(flank(hi)>.000009)
  for(let i=0;i<32;i++){
   const mid=.5*(lo+hi)
   if(flank(mid)<.000009)lo=mid
   else hi=mid
  }
  target=hi
 }
 assert(shown>=v.S5)
 bound('finalHook',shown-target,.00003)
 bound('finiteEdge',shown-v.S5,.00008)
 const carried=ridge(u,v.A2,v.S5,spin)
 if(carried)assert(carried(shown)>=.000009-1e-9)
 if(shown>v.S5)assert(carried&&Math.abs(carried(shown)-.000009)<1e-8)
 bound('finger',p.e-e,.000065);bound('pad',p.e0-e0,.000065)
 bound('winding',p.q-q,.00065)
 // Keep comparing the loaded force-model prediction (e) to its recorded
 // values above. Separately test the delivered travel and cable compliance.
 assert(p.actual>=0&&p.actual<=p.e+1e-10)
 bound('seating',p.e-p.actual,.015)
 bound('input',p.input-2*p.actual,1e-8)
 bound('tipMotion',hypot(...p.offsets.finger)-p.actual,1e-8)
 bound('padMotion',hypot(...p.offsets.pad)-p.input,1e-8)
 const bend=p.bend,motion=hypot(...(bend?.v??[0,0,0]))
 bound('deflection',motion,.35)
 bound('lineContact',lineContact(u.spool).demand(p.n,p.input)-motion,1e-8)
 const throat=mod(v.Rad,360),stud=+(throat>=210)
 if(p.e>0&&p.n>2.47&&p.n<2.61)assert(tabPlane(u,p.n,v.A2,spin)(p.actual)[0]>.00007)
 if(throat>=u.contact.grid[stud].start&&throat<=u.contact.grid[stud].start+27)
  assert(separation(u,stud,throat,v.S5)>0)
 bound('carrier',72*(v.wheel-v.T3)+24*(v.sun-v.T3),1e-8)
 bound('satellite',24*(v.planet-v.T3)+24*(v.sun-v.T3),1e-8)
 const pinAxis=u.axes.planet.o
 bound('planetBearing',hypot(...apply(u,p,'planet',pinAxis).map((w,k)=>w-apply(u,p,'T3',pinAxis)[k])),1e-8)
 bound('ratio1',v.wheel*78+v.mid*13,1e-8);bound('ratio2',v.mid*80+v.high*8,1e-8)
 bound('ratio3',v.mid*12+v.small*72,1e-8);bound('ratio4',v.small*12+v.scale*156,1e-8)
 bound('ratio5',v.centre*48+v.clock*96,1e-8);bound('ratio6',v.Rad-v.clock,1e-8)
 bound('going',v.going*78+v.faceTrieb*13,1e-8)
 bound('dial',v.face*72+v.faceTrieb*12,1e-8)
 const rod=world(u,...u.rod)
 bound('wire',hypot(...apply(u,p,'wire',rod).map((w,k)=>w-apply(u,p,'pull',rod)[k])),1e-8)
 bound('plate',selector(u,p.f,0)-lookup(p.f).shift,1e-8)
 const link=u.link
 for(const [key,len,deg] of [['pad',link.input,u.spool.delta],['finger',link.output,0]]){
  const frame=u.spool.drumAxes,ar=deg*rad,m=link.pivot
  const p0=[m[0]+len*cos(ar),m[1]-len*sin(ar),0]
  const input=u.origin.map((v,i)=>v+fromFrame(frame,...p0)[i])
  const a=apply(u,p,'rock',input),b=apply(u,p,key,input),normal=spin(fromFrame(frame,sin(ar),cos(ar)),frame[2],v.T3)
  bound(key+'Guide',a.reduce((s,x,i)=>s+(x-b[i])*normal[i],0),1e-7)
 }
}
const hours=[]
for(let j=0;j<24;j++){
 const seq=sequence(u,j),{a,h,total,hits,lead,wind,at}=seq
 let next=seq.frame(0),start=next.steps,strokes=0,all=[]
 assert.equal(start,0);assert.equal(a[5],h%12||12)
 assert.equal(!!wind,[9,21].includes(h))
 for(let i=0;i<=Math.ceil(total*120);i++){
  const p=seq.frame(min(total,i/120))
  const angle0=p.angles
  bound('minuteGear',angle0.minute-90.+(angle0.escape-u.cycle[0][1])*27*(2*u.assumed.swing)/3600,1e-8)
  bound('hands',12*(angle0.hour-337.5)-(angle0.minute-90),1e-8)
  bound('indication',p.seconds-(3600*h+p.sec),1.04)
  if(p.steps>strokes)all.push(p.t)
  assert.ok(p.steps>=strokes&&p.steps-strokes<=1&&p.f>=next.f-1e-9)
  next=p;strokes=p.steps
 }
 assert.equal(strokes,a[5])
 for(const z of hits){
  assert.equal(seq.frame(z+1e-5).steps,seq.frame(z-1e-5).steps+1)
 }
 bound('locked',mod(next.f,60)-u.camStop,1e-8)
 bound('leverRest',next.angles.pull,1e-7)
 bound('lockedTongue',next.lift,1e-9)
 hours.push({h,strokes,total,wind,arc:[a[3],a[4]],end:next.steps})
}
assert.equal(hours.reduce((s,x)=>s+x.strokes,0),156)

assert.equal(counts.drive,82120)
assert.equal(counts.locked,24)
assert.equal(counts.minuteGear,36647)
let contacts=0,slowed=0
for(let k=0;k<24;k++){
 const run=sequence(u,k),ticks=palletEvents(u,run)
 for(const q of ticks){
  const y=run.frame(q.at)
  assert.ok(Math.abs(y.sec-q.sec)<1e-7)
  assert.ok(q.index===352||q.index===830)
  contacts++
  if(q.speed!==1)continue
  const a=run.frame(q.at-1/480),b=run.frame(q.at+1/480)
  assert.ok(a.angles.escape<y.angles.escape&&y.angles.escape>b.angles.escape)
  slowed++
 }
}
assert.equal(contacts,5966);assert.equal(slowed,230)
const checked=read('daten/Versuch.json')
assert.deepEqual(counts,checked.counts)
let nposes=0
for(const shot of checked.shots){
 const run=sequence(u,shot.id)
 for(const [i,[n,angles,offsets]] of shot.poses.entries()){
  const p=run.frame(i/checked.rate)
  assert.equal(p.bend,null)
  bound('modelSpool',p.n-n,1e-8)
  for(const name of Object.keys(u.axes)){
   bound('modelAngle',p.angles[name]-angles[name],1e-7)
   const d=p.offsets[name]??[0,0,0],orig=offsets[name]??[0,0,0]
   bound('modelOffset',hypot(...d.map((x,j)=>x-orig[j])),1e-7)
  }
  nposes++
 }
}
assert.equal(nposes,1275)
assert.equal(m.items.filter(p=>p[2]).length,494)
assert.equal(m.items.length,2624)
assert.equal(Object.keys(u.axes).length,32)
for(const v of Object.values(m.plates)){
 for(const a of [v,...v.sides,...v.metal])assert(listed['buehne/'+a.room])
}
const compact=file('buehne/'+m.mesh)
assert.equal(sha(compact),m.sha)
const h=compact.readUInt32LE(12),doc=JSON.parse(compact.toString('utf8',20,h+20))
const corners=file('daten/Ecken29.bin'),head=corners.readUInt32LE(12)+28,bits=corners.subarray(head)
const blocks=[corners.subarray(0,head)]
const ref=read('daten/Mesh.json')
assert.equal(doc.bufferViews.length,4)
await decode.ready
for(const [j,view]of doc.bufferViews.entries()){
 const {byteOffset:o,byteLength:n,count,byteStride:stride,mode,filter}=view.extensions.EXT_meshopt_compression
 const src=compact.subarray(h+28+o,h+28+o+n)
 const a=Buffer.alloc(count*stride)
 assert.equal(sha(src),ref.proof[j].compressed)
 decode.decodeGltfBuffer(a,count,stride,src,mode,filter)
 assert.equal(sha(a),ref.proof[j].output)
 if(j===1){
  const indices=new Uint32Array(a.buffer,a.byteOffset,count)
  let changed=0
  for(let f=0;f<count/3;f++){
   const k=(bits[f>>2]>>((f%4)*2))&3
   if(!k)continue
   assert(k<3)
   const i=f*3,x=indices[i],y=indices[i+1],z=indices[i+2]
   indices[i]=k===1?y:z;indices[i+1]=k===1?z:x;indices[i+2]=k===1?x:y
   changed++
  }
  assert.equal(changed,ref.proof[1].shifts)
 }
 assert.equal(sha(a),ref.proof[j].input)
 blocks.push(a)
}
const result=createHash('sha256')
for(const a of blocks)result.update(a)
assert.equal(result.digest('hex'),ref.input)
// The first buffer view is the lossless float32 vertex stream. Extract
// the centres afresh from the public mesh and exercise both real lenses.
const projections={}
for(const site of ['links','rechts']){
 const c=m.survey[site],gaps=[]
 assert.equal(c.source,'werk/'+site+'.jpg')
 assert.equal(c.sha,sha(file(c.source)))
 assert(listed['buehne/'+c.studio])
 assert.equal(c.marks.length,16)
 assert.equal(new Set(c.marks.map(m=>m.index)).size,16)
 for(const a of c.marks){
  const first=m.items.slice(0,a.index).reduce((n,i)=>n+i[0],0),n=m.items[a.index][0]
  assert(n>0&&first+n<=m.n)
  const ctr=[0,1,2].map(j=>{
   let low=Infinity,high=-Infinity
   for(let i=first;i<first+n;i++){
    const v=blocks[1].readFloatLE(i*12+j*4)
    low=Math.min(v,low);high=Math.max(v,high)
   }
   return (low+high)/2
  })
  assert(ctr.every((t,j)=>Math.abs(a.point[j]-t)<.0002))
  const [x,y,z]=c.rot.map(axis=>axis.reduce((s,t,j)=>s+t*(ctr[j]-c.eye[j]),0))
  assert(z>0)
  const r=(x*x+y*y)/(z*z),k=c.k
  const factor=c.f*(1+r*(k[0]+r*(k[1]+r*k[2])))/z
  const px=c.c[0]+x*factor,py=c.c[1]+y*factor
  const err=Math.hypot(px-a.onPhoto[0],py-a.onPhoto[1])
  assert(Math.hypot(px-a.model[0],py-a.model[1])<.003)
  assert(Math.abs(err-a.error)<.003)
  gaps.push(err)
 }
 gaps.sort((a,b)=>a-b)
 const median=(gaps[7]+gaps[8])/2
 assert.deepEqual([median,gaps[15]].map(x=>x.toFixed(1)),site==='links'?['4.7','13.2']:['6.1','27.7'])
 projections[site]={width:c.width,landmarks:gaps.length,medianPx:median,maxPx:gaps[15]}
}
const moved=read('daten/Stellungen.json'),ks=['fixed',...Object.keys(u.axes)]
assert.deepEqual(ks,moved.ks);assert.equal(ref.input,moved.sha)
assert.equal(moved.frames.length,1963)
let p0=0,f0=0
const items=m.items.map(([count,triangles,moving])=>{
 const p={first:p0,count,face:f0,triangles,moving}
 p0+=count;f0+=triangles
 return p
})
assert.equal(m.n,p0);assert.equal(m.faces,f0)
const seq=u.calls.map((_,k)=>sequence(u,k)),full=true
const frames=moved.frames
const arm=armChecks(u,items,blocks,frames,read('atelier/lauf/nahplan29.json'))

let ans=[]
function row(...a){ans.push(a.flat(3).join(' '))}
row(m.n,m.faces,items.length,ks.length,frames.length,ks.indexOf('cord'))
for(let p of items){
 let g=ks.indexOf(p.moving||'fixed');assert(g>=0)
 row(p.first,p.first+p.count,p.face,p.face+p.triangles,g)
}
row(u.origin,u.matrix,u.spool.pitch,u.spool.rollRadius,u.spool.launchAngle,u.spool.shoe[0])
const xyz=[[1,0,0],[0,1,0],[0,0,1]],zero=[0,0,0]
for(const [k,s] of frames){
 assert.ok(s<=seq[k].total+(full?1/30:0))
 const state=seq[k].frame(s)
 row(state.n,state.bend?.v??zero);row(xyz,zero)
 for(const name of ks.slice(1)){
  const {o,z}=u.axes[name],ang=state.angles[name]
  const v=spin(o,z,ang),r=state.offsets[name]??zero
  row(xyz.map(p=>spin(p,z,ang)),o.map((x,i)=>x+r[i]-v[i]))
 }
}

const dat=ans.join('\n')+'\n'
const hashes=read('daten/Schnitte.json')
assert.equal(hashes.samples,frames.length)
assert.equal(hashes.pairs,0)
assert.equal(hashes.checks['WerkF.glb'],ref.input)
// libm may round the final digit differently on a different architecture.
const same=hashes.checks['WerkF-Gesamt.dat']===sha(dat)
console.log(JSON.stringify({week:{hours:week.hours,strikes:week.strikes,steps:week.steps,windings:week.windings},hours:hours.length,strikes:hours.reduce((n,a)=>n+a.strokes,0),
 samples:counts.drive,frames:nposes,poses:frames.length,palletContacts:contacts,normalSpeedContacts:slowed,groups:ks.length-1,parts:items.length,triangles:m.faces,
 meshSha256:ref.input,bitExactTrajectory:same,projections,maximumAngleDeviation:errors.modelAngle,
 maximumOffsetDeviation:errors.modelOffset,arm:arm.stats},null,2))
if(process.argv.includes('--geometrie')){
 const out=new URL('geometrie/',import.meta.url)
 fs.mkdirSync(out)
 const dest=new URL('WerkF.glb',out)
 const f=fs.openSync(dest,'wx')
 try{for(const a of blocks)fs.writeFileSync(f,a)}finally{fs.closeSync(f)}
 assert.equal(sha(fs.readFileSync(dest)),ref.input)
 fs.writeFileSync(new URL('Bahnen.dat',out),dat,{flag:'wx'})
 fs.writeFileSync(new URL('Zusatz.dat',out),extraMatrices(m,items,u,arm.elapsed),{flag:'wx'})
 console.log('C++ input written to ./geometrie/. Run the separate intersection test as described in README.md.')
}
