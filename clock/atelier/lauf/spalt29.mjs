/* Independent check of the pin, flat and wire. Coordinates are in the
 * clock's local bearing frame, in arbitrary model units (not millimetres). */
import {sequence,spin,apply,world,timeAt,lever,rad} from './bewegung.mjs'
import {displayed,reserve,meshPose,fitArm} from './auflage29.mjs'
import assert from 'node:assert/strict'
const {abs,min,max,hypot,sin,cos}=Math
function bounds(u,items,blocks){
 const b=u.bolt
 const vertices=blocks[1],indices=blocks[2]
 function xyz(p){
  const v=u.origin.map((o,i)=>vertices.readFloatLE(p*12+i*4)-o)
  return u.matrix.map(row=>row.reduce((x,k,i)=>x+k*v[i],0))
 }
 function* faces(id){
  const p=items[id]
  for(let i=p.face;i<p.face+p.triangles;i++){
   yield [0,1,2].map(j=>{
    const a=indices.readUInt32LE(i*12+j*4)
    assert(a>=p.first&&a<p.first+p.count)
    return xyz(a)
   })
  }
 }
 let eps=0,limit=0,edge=Infinity,low=Infinity
 for(const f of faces(917))for(const [x,y,z]of f){
  low=min(z,low);limit=max(limit,x-b.xa,b.xb-x,y-b.top,b.bottom-y)
  edge=min(edge,b.top+b.xa-x-y)
 }
 assert(low>82.1099&&limit<.00001&&edge>.05)
 for(const [j,id]of[598,600,601,602,603,604].entries()){
  const a=(b.angle-60*j)*rad,ox=-b.R*cos(a),oy=b.R*sin(a)
  let used=0
  for(const f of faces(id)){
   if(f.every(v=>v[2]<low))continue
   used++
   for(const [x,y]of f){
    const t=Math.atan2(y-oy,x-ox)
    const phi=(Math.floor(t/(rad*7.5))+.5)*(rad*7.5)
    eps=max(eps,(x-ox)*cos(phi)+(y-oy)*sin(phi)-b.rp*cos(3.75*rad))
   }
  }
  assert(used>0)
 }
 assert(eps<.000012)
 // A convex envelope with all its half-planes offset by eps fits within
 // eps/cos(3.75°) of the theoretical polygon. Account for both pad axes.
 assert(eps/cos(3.75*rad)+Math.SQRT2*limit<.00003)
 return {pinLimit:eps,padLimit:limit,bevelCut:edge}
}
export function armChecks(u,items,blocks,baseSamples,plan){
 const geometry=bounds(u,items,blocks)
 let minGap=Infinity,maxDegrees=0,actual=0,corrected=0,identical=0
 const rod=world(u,...u.rod)
 const elapsed=[]
 for(let i=0;i<600000;i++){
  const w=i/10000,a=lever(u,w),h=fitArm(u,w,a)
  const gap=reserve(u,w,h)
  assert(gap>=.000035-1e-10)
  minGap=min(gap,minGap)
  if(h!==a){
   maxDegrees=max(maxDegrees,h-a)
   corrected++
  }
 }
 assert(corrected>0&&maxDegrees<.000011)
 const runs=u.calls.map((_,k)=>sequence(u,k))
 const live=u.calls.map((_,k)=>displayed(u,k))
 // A fixed frame really keeps its original values, including the wire.
 for(const s of runs)for(let i=0;i<=Math.ceil(30*s.total);i++){
  const p=s.frame(min(i/30,s.total))
  assert.equal(meshPose(u,p),p)
  identical++
 }
 assert.equal(identical,9192)
 const retain=(p)=>{
  const w=apply(u,p,'wire',rod),o=apply(u,p,'pull',rod)
  const r=reserve(u,p.w,p.angles.pull)
  assert(r>=.000035-1e-10&&hypot(...o.map((x,i)=>x-w[i]))<1e-8)
  elapsed.push(p)
  if('nominalPull'in p)actual++
 }
 for(const [k,s]of baseSamples)retain(live[k].frame(s))
 const baseAdjusted=actual
 const ref=runs[0].frame(3.95),fit=live[0].frame(3.95)
 const first=reserve(u,ref.w,ref.angles.pull),last=reserve(u,fit.w,fit.angles.pull)
 assert(first<.000002&&last>=.000035-1e-10&&fit.nominalPull===ref.angles.pull)
 retain(fit)
 for(let j=0;j<6;j++)for(let i=0;i<128;i++){
  const w=60*j+37.95+.01*i
  const p=live[0].frame(live[0].at(timeAt(u,live[0].a,w)))
  assert(abs(p.f-w)<1e-7)
  retain(p)
 }
 const detail=elapsed.length
 for(const scene of plan){
  const [k,start,hz]=scene.clock
  for(let j=0;j<scene.count;j++)retain(live[k].frame(hz===1?0:(start+j)/hz))
 }
 assert.equal(elapsed.length-detail,788)
 assert.equal(elapsed.length,3520)
 const stats={...geometry,phases:600000,corrected,maxDegrees,minGap,first,last,identical,baseAdjusted,samples:elapsed.length,adjusted:actual,detail:elapsed.length-detail}
 return {stats,elapsed}
}
// Reuse the geometry encoding of the day test for every additional pose.
export function extraMatrices(m,items,u,frames){
 const ks=['fixed',...Object.keys(u.axes)]
 let ans=[]
 function row(...a){ans.push(a.flat(3).join(' '))}
 row(m.n,m.faces,items.length,ks.length,frames.length,ks.indexOf('cord'))
 for(let p of items){
  let g=ks.indexOf(p.moving||'fixed');assert(g>=0)
  row(p.first,p.first+p.count,p.face,p.face+p.triangles,g)
 }
 row(u.origin,u.matrix,u.spool.pitch,u.spool.rollRadius,u.spool.launchAngle,u.spool.shoe[0])
 const xyz=[[1,0,0],[0,1,0],[0,0,1]],zero=[0,0,0]
 for(const state of frames){
  row(state.n,state.bend?.v??zero);row(xyz,zero)
  for(const name of ks.slice(1)){
   const {o,z}=u.axes[name],ang=state.angles[name]
   const v=spin(o,z,ang),r=state.offsets[name]??zero
   row(xyz.map(p=>spin(p,z,ang)),o.map((x,i)=>x+r[i]-v[i]))
  }
 }
 return ans.join('\n')+'\n'
}
