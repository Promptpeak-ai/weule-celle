/* Finite contacts in the frame used by the exported 3D surfaces.
 * Distances are in the survey coordinate system. No clock times enter here.
 */
import {pinProfile,strands} from './profil29.mjs'
const {cos,sin,abs,min,max,sqrt,floor,hypot}=Math
const TAU=2*Math.PI,rad=TAU/360
const rim=pinProfile.head.map(([x,y],j,arr)=>{
 const [u,v]=arr[(j+1)%arr.length],dx=u-x,dy=v-y
 return {x,y,dx,dy,k:1/(dx*dx+dy*dy)}
})
// Distance from a supporting line at the nearest point of the S5 outline
// to the actual facets of the active pin. Both caps share this profile.
export function separation(u,idx,angle,beta){
 const pin=pinProfile.studs[idx]
 const O=u.axes.Rad.o,T=u.axes.S5.o
 const fx=pin.centre[0]-O[0],fy=pin.centre[1]-O[1]
 const a=angle*rad,b=-beta*rad
 const dx=O[0]-T[0]+fx*cos(a)-fy*sin(a)
 const dy=O[1]-T[1]+fx*sin(a)+fy*cos(a)
 const X=T[0]+dx*cos(b)-dy*sin(b),Y=T[1]+dx*sin(b)+dy*cos(b)
 let best=Infinity,ox,oy
 for(const e of rim){
  const px=X-e.x,py=Y-e.y,f=max(0,min(1,(px*e.dx+py*e.dy)*e.k))
  const x=px-e.dx*f,y=py-e.dy*f,k=x*x+y*y
  if(k<best){best=k;ox=x;oy=y}
 }
 const len=sqrt(best)
 const nx=(ox*cos(a+b)+oy*sin(a+b))/len
 const ny=(oy*cos(a+b)-ox*sin(a+b))/len
 let v=0
 for(const p of pin.points)v=min(v,(p[0]-pin.centre[0])*nx+(p[1]-pin.centre[1])*ny)
 return len+v
}

// Preserve the original unilateral constraints. Only lift the hook if its
// finite mesh would otherwise touch the pin from the wrong side.
export function studFloor(u,idx,w,limit,h){
 if(limit<=0||h-limit>.0001)return limit
 const reserve=.000004
 let a=limit
 for(let j=0;j<3;j++){
  const x=separation(u,idx,w,a)
  if(x>=reserve-1e-10)return a
  const m=separation(u,idx,w,a+.00001)-x
  if(!(m>0))throw Error('stud tangent')
  a+=.00001*(reserve-x)/m
 }
 if(separation(u,idx,w,a)<0)throw Error('pin support')
 return a
}
const lip=Array.from({length:97},(_,i)=>[sin((i-48)*Math.PI/96),1-cos((i-48)*Math.PI/96)])
// Tab and A2. Work in the UNROTATED frame of the bowed plate. In this
// frame the upper face lies at or under a concave parabola. Minimise
// vertical distance on every finite edge, including the two ends of the
// tab. The minimum over each planar facet reduces to its boundary.
export function tabPlane(u,n,beta,rotate){
 const {tab:t,plate:p,drumAxes:A}=u.spool,{o,z}=u.axes.A2,fall=-p[5]/(p[3]*p[3])
 const O=rotate(u.origin.map((x,j)=>x-o[j]),z,-beta).map((x,j)=>x+o[j]-p[j])
 const rows=[O,...A.map(q=>rotate(rotate(q,A[2],-360*n),z,-beta))].map(q=>[q[0],q[1]-q[0]*z[1]/z[0]])
 const [[a,b],[dx,dy],[tx,ty],[zx,zy]]=rows
 const w=(t[6]-t[5])*zx,r=(t[6]-t[5])*zy
 const cap=lip.map(([v,g])=>[a+dx*(t[0]+t[3]*v)+tx*(t[1]+t[4]*g)+zx*t[5],
  b+dy*(t[0]+t[3]*v)+ty*(t[1]+t[4]*g)+zy*t[5]-(p[6]-p[5])])
 return e=>{
  let best=1e6,gradient=0
  function line(x,y,d,f){
   let u=d===0?+(f<0):max(0,min(1,-(f+2*fall*x*d)/(2*fall*d*d)))
   const q=x+u*d,g=y+u*f+fall*q*q
   if(g<best){best=g;gradient=ty+2*fall*q*tx}
  }
  for(let i=0;i<cap.length;i++){
   const X=cap[i][0]-tx*e,Y=cap[i][1]-ty*e
   line(X,Y,w,r)
   if(i===0)continue
   const D=cap[i-1][0]-cap[i][0],F=cap[i-1][1]-cap[i][1]
   line(X,Y,D,F);line(X+w,Y+r,D,F)
  }
  return [best,gradient]
 }
}
export function delivered(u,n,beta,e,rotate){
 // A nonzero rise only persists between the measured take-up and release.
 // The plate can meet the tab only within +-24 degrees of approach.
 const theta=u.contact.peak+360*n
 if(!(e>0)||abs(theta-360*Math.round(theta/360))>24)return e
 const gap=tabPlane(u,n,beta,rotate)
 // Loaded stroke in the force model uses a constant lever arm. At the
 // inclined ends of the contact the effective arm is slightly different.
 const safe=.000075
 let a=e
 for(let j=0;j<3;j++){
  const [g,m]=gap(a)
  if(g>=safe-1e-8)return a
  if(!(m>.5))throw Error('tab tangent')
  a-=(safe-g)/m
 }
 if(!(a>=0&&gap(a)[0]>=safe-1e-7))throw Error('tab contact')
 return a
}
// The upper envelope of the small ribbed pressure shoe is piecewise
// linear in axial Z. The working half-width is measured along local X.
// Test complete triangles. Looking only at vertices misses the crests.
const samples=new WeakMap()
function workingSurface(s){
 const [phi,r,w,mid,step]=s.shoe,[z0,z1]=s.shoeZ
 const h=(z1-z0)/112
 const y=Array.from({length:113},(_,j)=>r-.325*(1+cos(TAU*((z0+h*j)-mid)/step)))
 // Include the export rounding of the supporting profile.
 const xMax=w*.5+.000045,lo=z0-.000045,hi=z1+.000045
 function height(z){
  const u=max(0,min(112,(z-z0)/h)),j=min(111,floor(u))
  return y[j]+(y[j+1]-y[j])*(u-j)
 }
 const space=Array.from({length:3},()=>new Float64Array(3))
 function clip(poly,k){
  const out=[]
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length]
   const x=k*a[0]-xMax,t=k*b[0]-xMax
   if(x<=0)out.push(a)
   if((x<0&&t>0)||(x>0&&t<0)){
    const c=x/(x-t)
    out.push([k*xMax,a[1]+(b[1]-a[1])*c,a[2]+(b[2]-a[2])*c])
   }
  }
  return out
 }
 function contact(P,xa,xb,xc,needed){
  const X=P[xa],U=P[xb],J=P[xc]
  if(min(X,U,J)>xMax||max(X,U,J)<-xMax)return needed
  const Y=P[xa+1],V=P[xb+1],K=P[xc+1]
  if(min(Y,V,K)+needed>r||max(Y,V,K)<29)return needed
  const Z=P[xa+2],W=P[xb+2],L=P[xc+2]
  if(min(Z,W,L)>hi||max(Z,W,L)<lo)return needed
  space[0][0]=X;space[0][1]=Y;space[0][2]=Z
  space[1][0]=U;space[1][1]=V;space[1][2]=W
  space[2][0]=J;space[2][1]=K;space[2][2]=L
  let polygon=space
  if(min(X,U,J)<-xMax)polygon=clip(polygon,-1)
  if(max(X,U,J)>xMax)polygon=clip(polygon,1)
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length]
   const d=b[2]-a[2]
   if(abs(d)<1.e-10){
    if(a[2]>=lo&&a[2]<=hi)needed=max(needed,height(a[2])-min(a[1],b[1]))
    continue
   }
   const l=max(lo,min(a[2],b[2])),q=min(hi,max(a[2],b[2]))
   if(l>q)continue
   const m=(b[1]-a[1])/d
   needed=max(needed,height(l)-a[1]-m*(l-a[2]),height(q)-a[1]-m*(q-a[2]))
   const first=max(0,Math.ceil((l-z0)/h)),last=min(112,floor((q-z0)/h))
   for(let j=first;j<=last;j++)needed=max(needed,y[j]-a[1]-m*((z0+j*h)-a[2]))
  }
  return needed
 }
 const turn=s.rollRadius*TAU
 const phase=1+((phi-s.launchAngle)/360+1)%1
 const cross=Array.from({length:12},(_,j)=>[s.rollRadius+s.cable*cos(j*TAU/12),s.cable*sin(j*TAU/12)])
 const coords=new Float64Array(max(72,...strands.map(o=>o.V.length)))
 const lastRing=new Float64Array(36)
 function demand(n,load){
  const offset=s.launch-n*s.pitch
  if(offset-1.71>hi)return 0
  let need=load-.00019
  // Phase of a ring relative to the facing normal. Positive tangent
  // points along the free tail. Only the near winding can reach this Z.
  const a=TAU*(n-phase),step=(22+n)/2200
  const da=TAU*step,nn=s.pitch*step
  const last=min(2200,Math.ceil((hi+s.cable+.000045-offset)/nn))
  let prev=-100
  for(let j=0;j<=last;j++){
   const angle=a-da*j,x=sin(angle),y0=cos(angle)
   if(y0<.89||abs(x)>.205)continue
   if(prev===j-1)coords.set(lastRing,0)
   for(let i=0;i<12;i++){
    const [rr,dz]=cross[i],t=3*i
    lastRing[t]=rr*x;lastRing[t+1]=rr*y0;lastRing[t+2]=offset+nn*j+dz
   }
   coords.set(lastRing,36)
   if(prev===j-1)for(let k=0;k<36;k+=3){
    const t=(k+3)%36
    need=contact(coords,k,t,t+36,need)
    need=contact(coords,k,t+36,k+36,need)
   }
   prev=j
  }
  // The six strands and the core have an irregular lay and a short
  // transition. Their actual fitted GLB vertices determine the envelope.
  if(cos(a)>.72&&sin(a)<.16){
   const b=rad*phi-TAU*n,x=-sin(b),y0=cos(b)
   for(const {V,F}of strands){
    for(let i=0;i<V.length;i+=3){
     coords[i]=x*V[i]+y0*V[i+1]
     coords[i+1]=y0*V[i]-x*V[i+1]
     coords[i+2]=V[i+2]-s.pitch*n
    }
    for(let i=0;i<F.length;i+=3)need=contact(coords,3*F[i],3*F[i+1],3*F[i+2],need)
   }
  }
  return max(0,need-load+.00016)
 }
 return {turn,phase,demand}
}
export function lineContact(s){
 let f=samples.get(s)
 if(!f){f=workingSurface(s);samples.set(s,f)}
 return f
}
// A small transverse compliance of the taut line was already present
// in the force model. Shape the loaded turn in *arc length*. The centre
// section covers the shoe and one mesh cell on either side. Both joins
// are C1. The adjacent turns stay on the original winding cylinder.
export function gain(arc){
 const q=max(0,min(1,(abs(arc)-9.25)/9))
 return 1-q*q*(3-2*q)
}
export function deflect(u,n,input,normal){
 const g=lineContact(u.spool),need=g.demand(n,input)
 if(!need)return null
 const v=normal.map(x=>x*need),centre=g.turn*max(0,n-g.phase)
 return {need,v,centre,free:gain(centre),end:g.turn*(22+n)}
}

/* At the return, the inclined lip of S5 runs on the top right ridge of
 * the A2 counter-arm. These are the actual vertices of 0 and 57 in the
 * checked GLB. The arm is a ruled surface with two triangles per strip.
 * Its nearest section is at the lower end of the straight hook edge.
 * Intersect the actual strip by that plane, not a circle fit. */
export const cornerProfile={"h":[[-103.31300354003906,-181.1674041748047,1.5949766635894775],[-103.12000274658203,-183.4199981689453,1.5949766635894775],[-98.93961334228516,-181.06443786621094,1.5949766635894775]],"a":[[[-98.8841552734375,-172.70321655273438,12.84375],[-98.87193298339844,-181.2129364013672,12.84375]],[[-98.86016082763672,-172.67684936523438,11.390625],[-98.84807586669922,-181.20327758789062,11.390625]],[[-98.83617401123047,-172.65048217773438,9.9375],[-98.82421875,-181.19363403320312,9.9375]],[[-98.81217956542969,-172.62411499023438,8.484375],[-98.80036163330078,-181.18397521972656,8.484375]],[[-98.7881851196289,-172.59776306152344,7.03125],[-98.77650451660156,-181.17431640625,7.03125]],[[-98.76419830322266,-172.57139587402344,5.578125],[-98.75264739990234,-181.1646728515625,5.578125]],[[-98.74020385742188,-172.54502868652344,4.125],[-98.72879791259766,-181.15501403808594,4.125]],[[-98.71621704101562,-172.5186767578125,2.671875],[-98.70494079589844,-181.14535522460938,2.671875]],[[-98.69222259521484,-172.4923095703125,1.21875],[-98.68108367919922,-181.13571166992188,1.21875]],[[-98.66822814941406,-172.4659423828125,-0.234375],[-98.6572265625,-181.1260528564453,-0.234375]],[[-98.64424133300781,-172.4395751953125,-1.6875],[-98.63336944580078,-181.11639404296875,-1.6875]],[[-98.62024688720703,-172.41322326660156,-3.140625],[-98.60951232910156,-181.10675048828125,-3.140625]]]}
export function ridge(u,b,h,rotate){
 // Outside the overlapping angular sectors the two features cannot meet.
 if(b<2.6||b>3.6||h<3.6)return null
 const T=u.axes.A2,S=u.axes.S5,z=cornerProfile.h[0][2]
 function place(axis,x,angle){
  return rotate(x.map((c,i)=>c-axis.o[i]),axis.z,angle).map((c,i)=>c+axis.o[i])
 }
 const points=cornerProfile.a
 let B=place(T,points[0][0],b),D,X,Y
 function section(a,d){
  const k=(z-a[2])/(d[2]-a[2])
  return [a[0]+k*(d[0]-a[0]),a[1]+k*(d[1]-a[1])]
 }
 for(let i=1;i<points.length;i++){
  D=place(T,points[i][0],b)
  if(D[2]<=z){
   X=section(B,D)
   // At an exact strip boundary the outgoing edge has finite length.
   Y=section(B,place(T,points[i][1],b))
   break
  }
  B=D
 }
 if(!X||B[2]<z)throw Error('edge bracket')
 return angle=>{
  const P=place(S,cornerProfile.h[0],angle),Q=place(S,cornerProfile.h[1],angle)
  const dx=Q[0]-P[0],dy=Q[1]-P[1],U=X[0]-P[0],V=X[1]-P[1],length=hypot(dx,dy)
  const sx=Y[0]-X[0],sy=Y[1]-X[1],span=hypot(sx,sy)
  // Two separating directions: the hook flank, and the side of the
  // counter-arm after the contact rolls past the end of the flank.
  return max((dy*U-dx*V)/length,span>1e-10?(sy*U-sx*V)/span:-U)
 }
}
export function seatedHook(u,b,h,rotate){
 const gap=ridge(u,b,h,rotate)
 if(!gap)return h
 const tol=.000009,free=gap(h)
 if(free>=tol)return h
 // Keep the original axis and pair of rigid bodies. Advance only until
 // the separating plane has a positive distance in exported coordinates.
 let x=h
 for(let k=0;k<4;k++){
  const g=gap(x)
  if(g>=tol-1e-10)return x
  const d=(gap(x+.000001)-g)*1e6
  if(d<.9||d>1.3)throw Error('contact normal')
  x+=(tol-g)/d
 }
 if(gap(x)<tol-1e-9)throw Error('support')
 return x
}
