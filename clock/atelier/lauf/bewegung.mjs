// K29 · Deterministic reconstruction, no dependency on the drawing library.
// Units are model units, degrees, and the time variable of the bench test.
// The rate at which the test is shown, pendulum period and the two free
// returns are illustrative. No timing of the Celle clock was recorded.
import {delivered,studFloor,deflect,seatedHook} from './kontakt29.mjs'
import {geometry} from '../../twin/doppelschlag.mjs'
const solvers=new WeakMap()
function constraints(u){
 let v=solvers.get(u)
 if(!v){v=geometry(u.contact);solvers.set(u,v)}
 return v
}
const {abs,sqrt,sin,cos,min,max,round,floor,atan2,asin,acos,hypot}=Math
export const rad=Math.PI/180
export const clamp=(a,b=0,c=1)=>max(b,min(c,a))
export const mod=(a,b)=>a-b*floor(a/b)
export const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const mix=(a,b,u)=>a+(b-a)*u
const principal=a=>a-360*round(a/360)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const plus=(a,b)=>a.map((v,i)=>v+b[i]),times=(a,x)=>a.map(v=>v*x)
export const fromFrame=(m,x,y,z=0)=>[0,1,2].map(i=>m[0][i]*x+m[1][i]*y+m[2][i]*z)
export const world=(u,x,y,z=0)=>plus(u.origin,fromFrame(u.matrix,x,y,z))
export function spin(v,z,deg){
 const a=deg*rad,c=cos(a),s=sin(a),f=(1-c)*dot(v,z)
 return [0,1,2].map((i)=>{const j=(i+1)%3,k=(i+2)%3
 return v[i]*c+(z[j]*v[k]-z[k]*v[j])*s+f*z[i]})
}
function index(a,t){
 let l=0,h=a.length
 while(l+1<h){const m=l+h>>1;if(a[m][0]<=t)l=m
 else h=m}
 return l
}
export function interp(a,t){
 const i=index(a,t),p=a[i],q=a[min(a.length-1,i+1)],f=clamp((t-p[0])/(q[0]-p[0]||1))
 return p.map((x,j)=>mix(x,q[j],f))
}
export function drive(u,t,call=u.calls[index(u.calls,t)]){
 const t0=max(0,t-call[0]),[w,acc]=u.ramps,p=min(w/acc,t0)
 return min(call[4],call[3]+.5*acc*p*p+(t0-p)*w)
}
export function timeAt(u,call,f){
 const [w,a]=u.ramps,d=max(0,f-call[3]),k=w*w/(2*a)
 return call[0]+(d<k?sqrt(2*d/a):(d+k)/w)
}
// The output pin comes down in the reflected bearing frame. Flat, corner,
// held position. Ease through the unobstructed return interval only.
export function lever(u,w){
 const b=u.bolt,g=u.stroke
 if(w<g.first||w>=u.camStop)return 0
 if(w>=g.peak)return g.angle*(1-smooth((w-g.radiusEnd)/(u.camStop-g.radiusEnd)))
 const a=(b.angle-w)*rad
 const x=b.pivot[0]+b.R*cos(a),y=-b.pivot[1]+b.R*sin(a)
 const X=b.pivot[0]-b.xa,Y=b.top-b.pivot[1],R=hypot(x,y),D=hypot(X,Y)
 const t=w<=g.flatEnd?asin((Y+b.rp)/R):atan2(Y,X)+acos(clamp((D*D+R*R-b.rp*b.rp)/(2*R*D),-1,1))
 return (t-atan2(y,x))/rad
}
// Planar unilateral contact on the finite toe of S6. Only the return
// beyond loss of support is prescribed. Pins have distinct measurements.
export function follow(u,g,q){
 const [start,join,peak,last]=g.turn
 if(q<start||q>last+1.1)return 0
 if(q>last)return g.lift[3]*(1-smooth((q-last)/1.1))
 const [A,T]=u.tip,dx=T[0]-A[0],dy=T[1]-A[1],a=g.a*rad
 const x=g.R*cos(q*rad)-A[0],y=g.R*sin(q*rad)-A[1]
 if(q<join){
  let l=0,h=g.lift[1]
  for(let i=0;i<34;i++){
   const k=(l+h)*.5,b=k*rad
   const gap=(x*cos(b)-y*sin(b)-dx)*sin(a)-(x*sin(b)+y*cos(b)-dy)*cos(a)-g.r
   if(gap<0)l=k
   else h=k
  }
  return (l+h)*.5
 }
 const t=hypot(dx,dy),d=hypot(x,y)
 return principal((atan2(dy,dx)-atan2(y,x)+acos(clamp((t*t+d*d-g.r*g.r)/(2*t*d),-1,1)))/rad)
}
export function other(b){
 const t=b*rad,part=asin((119*sin(t)+56.95*cos(t)-56.95)/61.89)
 return [part/rad-b,119*cos(t)-56.95*sin(t)-61.89*cos(part)]
}
export function selector(u,f,external=0){
 const t=f/13,h=u.recess,b=u.brake
 let v=1
 for(const [c,w,s] of h.profile)v=min(v,clamp((abs(principal(t-c))+h.heelWidth*.5-w)/s))
 const land=h.depth*smooth(v)
 const delay=max(0,b.R*cos(max(0,b.phi-abs(principal(6*f)))*rad)-b.z-b.slack)
 return max(land,delay,external)
}
export function tick(u,sec){
 const q=sec/(2*u.assumed.swing),n=u.cycle.length-1,w=mod(q,1)*n,i=min(n-1,floor(w)),a=u.cycle[i],b=u.cycle[i+1]
 return [mix(a[0],b[0],w-i),mix(a[1],b[1],w-i)+floor(q)*360/27]
}
export function state(u,t,opt={}){
 const call=opt.call??u.calls[index(u.calls,t)]
 t=clamp(t,call[0],call[2])
 const f=drive(u,t,call),w=mod(f,60)
 const [,b,h0,e,e0,q]=interp(u.rows,t)
 // Interpolation only selects an input state. Respect the moving stud
 // and the actual contact boundary between the hook and A2 at all times.
 const g=constraints(u),limit=u.contact,p0=mod(f/26,360),idx=+(p0>=210)
 const foot=studFloor(u,idx,p0,g.pin(p0,idx),h0)
 const [A2,S5]=g.project(b,h0,limit.rail,foot,b<limit.edge)
 const pull=lever(u,w),n=(q-.75*f)/360,T3=-360*n
 const dx=u.rod[0]-u.bolt.pivot[0],dy=u.rod[1]-u.bolt.pivot[1],h=pull*rad
 const shift=[(cos(h)-1)*dx-sin(h)*dy,sin(h)*dx+(cos(h)-1)*dy]
 const steps=clamp(1+floor((f-u.stroke.radiusEnd)/60)-call[6],0,call[5])
 const open=u.brake.shift*smooth(1-(f-call[3]-1.6)/1.2)*(opt.trip??1)
 const lift=selector(u,f,open),nn=u.brake.normal
 const clock=f/26
 let b6=0,pin=''
 for(const k in u.pins){
  const g=u.pins[k],b=follow(u,g,mod(clock+g.angle,360))
  if(b>b6){b6=b;pin=k}
 }
 const [N1,slot]=other(b6)
 const z=u.spool.drumAxes[2],d=u.spool.delta*rad
 const disp=fromFrame(u.spool.drumAxes,sin(d),cos(d))
 const link=u.link
 // At first contact the spring returns the feeler slightly. Both slides
 // start from the loaded travel e. e0 is the available unloaded travel.
 // The last correction uses the finite lip and the actual bowed plate.
 const actual=delivered(u,n,A2,e,spin)
 const input=actual*link.input/link.output
 const rock=asin(input/link.input)/rad,pivot=fromFrame(u.spool.drumAxes,...link.pivot)
 const slide=(v,x)=>spin(times(v,-x),z,T3)
 const moved=plus(spin(pivot,z,T3),times(spin(pivot,z,T3+rock),-1))
 // Map the *stepped* motion of the escapement back to the control
 // hands. One full period releases one of 27 teeth. The initial setting
 // is a model datum. The reduction from the unseen train is inferred.
 const [fork,escape]=tick(u,opt.clock??opt.swing??t/120)
 const seconds=(escape-u.cycle[0][1])*27/360*(2*u.assumed.swing)
 const minute=90-seconds/10,hour=337.5-seconds/120
 const angles={Rad:clock,S5,A2,T3,wheel:f,mid:-6*f,high:60*f,pull,wire:0,
 small:f,scale:-f/13,centre:-f/13,clock,S6:-b6,N1,minute,hour,escape,fork,
 sun:-4*q,planet:3*f-2*T3,going:minute,face:minute,faceTrieb:-6*minute,vertical:minute,lift:0,heel:0,finger:T3,pad:T3,
 rock:T3+rock,cord:0,tail:0}
 const heel=selector(u,f,open),beta=u.recess.centre*rad
 const arm=fromFrame(u.matrix,...u.epicycle)
 const offsets={planet:plus(spin(arm,z,T3),times(arm,-1)),heel:fromFrame(u.matrix,heel*cos(beta),heel*sin(beta)),wire:fromFrame(u.matrix,...shift),lift:fromFrame(u.matrix,-nn[0]*lift,-nn[1]*lift),
 finger:slide(u.spool.drumAxes[1],actual),pad:slide(disp,input),rock:moved,
 tail:times(z,-n*u.spool.pitch)}
 const bend=deflect(u,n,input,spin(disp,z,T3))
 if(bend&&bend.free>0)offsets.tail=plus(offsets.tail,times(bend.v,bend.free))
 return {angles,offsets,f,w,t,n,steps,pin,slot,shift,lift,e,e0,actual,bend,input,rock,q,seconds}
}
export function apply(u,state,key,p){
 const {o,z}=u.axes[key]
 return plus(plus(o,spin(p.map((x,i)=>x-o[i]),z,state.angles[key])),state.offsets[key]??[0,0,0])
}
// The continuous force solution remains available as state(). Resolve
// the last finite-facet contact for every displayed and exported pose.
export function fitted(u,si){
 const {A2,S5}=si.angles
 const lifted=seatedHook(u,A2,S5,spin)
 return lifted===S5?si:{...si,nominalS5:S5,angles:{...si.angles,S5:lifted}}
}
// A pure mapping enables frame-stepping, seeking, reduced motion & export.
// Short approach, drive, optional compressed winding tail and settling.
export function sequence(u,k){
 const a=u.calls[k],h=(k+12)%24
 const lead=2.86,speed=120/u.assumed.pulseSeconds,stroke=(a[1]-a[0])/speed
 const after=a[2]-a[1],wind=after>200.001?9.8:0,rest=1.5
 const afterEnd=lead+stroke+wind,total=afterEnd+rest
 const at=(t)=>t<a[1]?lead+(t-a[0])/speed:t<a[2]-200?lead+stroke+(t-a[1])/(after-200)*wind:afterEnd+rest*(t-a[2]+200)/200
 const hits=Array.from({length:a[5]},(_,i)=>at(timeAt(u,a,(a[6]+i)*60+u.stroke.radiusEnd)))
 function frame(s){
  const rel=clamp(s,0,total)-lead
  const t=rel<=0?a[0]:rel<stroke?a[0]+speed*rel:rel<stroke+wind?a[1]+(rel-stroke)*(after-200)/wind:a[2]+(rel-stroke-wind-rest)*200/rest
  // During the approach the clock advances continuously with a time
  // lapse easing to 1x. The striking interval has its own display speed.
  const sec=rel-236*smooth(-rel/lead)
  const si=state(u,t,{call:a,trip:smooth((rel+.47)/.41),clock:3600*h+sec})
  return Object.assign(fitted(u,si),{sec,second:s,total,hour:h,call:k,phase:rel<0?0:rel<stroke?1:rel<stroke+wind?2:3})
 }
 return {a,h,k,lead,stroke,hits,wind,afterEnd,total,at,frame}
}
