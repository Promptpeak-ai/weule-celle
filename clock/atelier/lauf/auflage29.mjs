// Fit the 48-sided shank to the upper face of the arm in a second pass.
// The analytical circle and the saved faces are slightly different. Keep
// the analytical result unless the supporting plane of the polygon is
// within 35 millionths of a model unit. This is a numerical guard only.
import {fromFrame,rad,clamp,sequence as base} from './bewegung.mjs'
const {cos,sin,abs,atan2,round,min,max,hypot}=Math
export function reserve(u,w,h){
 const b=u.bolt,[px,py]=b.pivot
 const a=(b.angle-w)*rad,ang=h*rad
 const dx=-b.R*cos(a)-px,dy=b.R*sin(a)-py
 const x=px+dx*cos(ang)+dy*sin(ang),y=py-dx*sin(ang)+dy*cos(ang)
 const vx=x-clamp(x,b.xb,b.xa),vy=y-clamp(y,b.bottom,b.top)
 const D=hypot(vx,vy)
 if(!D)return -b.rp
 // The upper right edge is bevelled. Each measured vertex also satisfies
 // x+y <= xa+top-.05, within the envelope of the exported geometry.
 const trim=.05*max(0,min(vx,vy))/D
 const normal=atan2(vy,vx)/rad-w+h
 const nearest=normal-7.5*round(normal/7.5)
 return D+trim-b.rp*cos(nearest*rad)
}
const allowance=.000035
export function fitArm(u,w,h){
 if(reserve(u,w,h)>=allowance)return h
 let low=h,high=h+.000022
 if(reserve(u,w,high)<allowance)throw new Error('unsupported lever geometry')
 for(let j=0;j<20;j++){
  const m=(low+high)*.5
  if(reserve(u,w,m)<allowance)low=m
  else high=m
 }
 return high
}
// Use the same corrected pose for the linked wire and the rigid arm.
export function meshPose(u,q){
 const h=fitArm(u,q.w,q.angles.pull)
 if(h===q.angles.pull)return q
 const dx=u.rod[0]-u.bolt.pivot[0],dy=u.rod[1]-u.bolt.pivot[1],a=h*rad
 const shift=[(cos(a)-1)*dx-sin(a)*dy,sin(a)*dx+(cos(a)-1)*dy]
 return {...q,nominalPull:q.angles.pull,angles:{...q.angles,pull:h},
   offsets:{...q.offsets,wire:fromFrame(u.matrix,...shift)},shift}
}
export function displayed(u,k){
 const s=base(u,k)
 return {...s,frame:t=>meshPose(u,s.frame(t))}
}
