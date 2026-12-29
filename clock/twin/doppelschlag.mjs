/* Ein Herzschlag von Celle — an open numerical experiment, 28 December 2026.
   The state is advanced in *one* pass. Only the candidate gear train is
   speed-controlled. No b/h keyframes, motor speed in seconds, extra pin,
   coordinate reset, end-of-rope brake or pose correction is used.
   b, h = A2 and S5 angle in degrees relative to the survey. τ is chosen
   so g = 1 model length / τ². Reflected inertia in units of I_A2.
   Input geometry comes from the survey via twin/doppelt_daten.py.
   The external supporting force, the connections, the schedule and the
   actual backing & release of the upper stop are *hypotheses*. */
const {sin,cos,hypot,min,max,abs,PI,sqrt,floor,ceil}=Math, rad=PI/180
function must(t,reason,detail){if(!t)throw Error(reason+' '+JSON.stringify(detail??''))}
function blend(x){return x<=0?0:x>=1?1:x*x*(3-2*x)}
function trig(t,x){return t[0]*cos(x*rad)+t[1]*sin(x*rad)}
function level(t,x){return t[1]*cos(x*rad)-t[0]*sin(x*rad)}
function line(pair,x){
 let [a,b]=pair,l=0,r=a.length-1
 while(r-l>1){let i=(l+r)>>1;if(a[i]<x)l=i;else r=i}
 return b[l]+(b[r]-b[l])*(x-a[l])/(a[r]-a[l])
}
// Cubic interpolation only on uniformly sampled pin/finger boundaries.
// Independent CAD-space checks compare the input traces to the contours.
function cubic(y,s){
 const i=floor(s),q=s-i
 if(i<1)return y[0]
 if(i+2>=y.length)return y[y.length-1]
 const a=y[i-1],b=y[i],c=y[i+1],d=y[i+2]
 return b+.5*q*((c-a)+q*(2*a-5*b+4*c-d+q*(3*(b-c)+d-a)))
}
export function geometry(d){
 // The scaled metric (b * sqrt(I_b/I_h), h) distributes each impact
 // between the two bodies. The BVH only discards provably farther pieces.
 const k=d.ratio,r=1/(k*k)
 const seg=[]
 function add(pair,swap){
  const u=pair[swap?1:0],v=pair[swap?0:1]
  for(let i=1;i<u.length;i++){
   let x=u[i-1]*k,y=v[i-1],dx=u[i]*k-x,dy=v[i]-y
   if(dx*dx+dy*dy>1e-23)seg.push({x,y,dx,dy,m:dx*dx+dy*dy})
  }
 }
 add(d.tray,false);add(d.head,true);add(d.outer,false)
 function node(l,u){
  const p={l,u,x0:1e9,y0:1e9,x1:-1e9,y1:-1e9,a:null,b:null}
  for(let j=l;j<u;j++){const {x,y,dx,dy}=seg[j];p.x0=min(p.x0,x,x+dx);p.y0=min(p.y0,y,y+dy);p.x1=max(p.x1,x,x+dx);p.y1=max(p.y1,y,y+dy)}
  if(u-l>6){const m=(l+u)>>1;p.a=node(l,m);p.b=node(m,u)}
  return p
 }
 const root=node(0,seg.length)
 let X,Y,R,L,best,px,py,edge
 function limit(p){
  let x=max(0,p.x0-X,X-p.x1),y=max(0,p.y0-Y,Y-p.y1)
  return y*y+x*x
 }
 function visit(p){
  if(p.y1<L-1e-11||p.x0>R+1e-11||limit(p)>best+1e-20)return
  if(p.a){if(limit(p.a)<limit(p.b)){visit(p.a);visit(p.b)}else{visit(p.b);visit(p.a)}return}
  for(let j=p.l;j<p.u;j++){
   const e=seg[j],{x,y,dx,dy}=e
   let lo=0,hi=1
   if(dy>0)lo=max(lo,(L-y)/dy);else if(dy<0)hi=min(hi,(L-y)/dy);else if(y<L)continue
   if(dx>0)hi=min(hi,(R-x)/dx);else if(dx<0)lo=max(lo,(R-x)/dx);else if(x>R)continue
   if(lo>hi+1e-11)continue
   const f=max(lo,min(hi,((X-x)*dx+(Y-y)*dy)/e.m)),s=x+f*dx,t=y+f*dy
   const dist=(s-X)*(s-X)+(t-Y)*(t-Y)
   if(dist<best){best=dist;edge=e;px=s;py=t}
  }
 }
 function project(B,H,cap,low,inside){
  const b=min(B,cap),h=max(H,low)
  must(b>=d.back-1e-9,'A1 housing',[b,h])
  if(h>=d.crest||(b>=d.edge?!inside&&h>=line(d.outer,b):h>=d.H?b<=line(d.head,h):b<=d.B&&h>=line(d.tray,b)))return [b,h,null]
  X=B*k;Y=H;R=k*(inside?min(cap,d.edge):cap);L=low;best=Infinity;edge=null
  visit(root)
  must(edge!==null&&px<=R+1e-9&&py>=L-1e-9,'contact projection',[B,H,cap,low])
  return [px/k,py,edge]
 }
 function pin(w,i){
  const c=d.grid[i],u=(w-c.start)/c.step
  return u<0||u>c.samples.length-1?-.85:cubic(c.samples,u)
 }
 function finger(theta){
  const x=d.peak-theta+360*floor((theta-d.peak+180)/360)
  return abs(x)>6.25?d.rail+1:cubic(d.face[1],(x-d.face[0][0])*10)
 }
 const accel=(b)=>trig(d.beta,b),hook=(h)=>trig(d.alpha,h)
 const lever=(b)=>trig(d.lever,b),y=(b)=>level(d.lever,b)
 const mass=d.mass/d.inertia/rad
 function potential(b,h){
  return (level(d.beta,b)-d.beta[1]+r*(level(d.alpha,h)-d.alpha[1]))/rad
 }
 return {project,pin,finger,accel,hook,lever,y,mass,k,r,potential}
}
export const reference=Object.freeze({
 dt:.04,speed:.50,accel:.006,wait:200,load:.40,wind:.75,gear:26,wire:22,
 // A proposed *extra* vertical force on the measured end of the crank.
 // The same switch law acts every 180° regardless of capture or failure.
 assist:1,begin:121.5,end:130.6,ramp:.45,bias:-.16,spring:.004,drag:.03,loss:.04,
 // Front wheel left free during the hourly run, backed at the final stud.
 arrest:true,brakeRelease:true,groups:24,firstHour:12
})
export function compute(d,changes={},onframe=null,monitor=null){
 const c=Object.assign({},reference,changes),g=geometry(d)
 must(c.dt>0&&c.dt<=.2&&c.speed>0&&c.accel>0&&c.wind>0&&c.gear>0,'parameters')
 // The existing K27 set is a reference inertia. Add the separate
 // cylindrical drum, keep the full drawn cable mass for a high estimate.
 const J=d.arm+(c.wind**2)*((d.drumJ||0)+c.load*d.mass*d.rope.arm**2/d.inertia)
 const drive=g.mass*c.load*c.wind*d.rope.arm
 const eq=g.accel(c.bias)/(g.lever(c.bias)*g.mass)
 const pull=(w,b,v)=>{
  if(c.assist===0)return 0
  let a=w%180,s=blend((a-c.begin)/c.ramp)*blend((c.end-a)/c.ramp)
  return c.assist*s*max(0,eq+c.spring*(g.y(c.bias)-g.y(b))+c.drag*v*g.lever(b)*rad)
 }
 // The alternate start is chosen BEFORE any motion. With firstHour=8
 // winding is full after the previous group of seven. Moving from the
 // photographed count to that start is 40 steps or 5 whole drum turns.
 must(c.firstHour===12||c.firstHour===8,'unverified phase')
 const offset=c.firstHour===8?40*60/c.gear:0
 const dial=f=>f/c.gear+offset
 let residual=0,t=0,b=d.B,h=d.H,u=0,v=0,q=0,f=0,low=-.85,cap=d.rail,m=0,atRest=false,step=0,group=0
 let engaged=true,rail=false,high=false,down=false,returned=false,past=false
 const events=[],runs=[],series=[],log={c,J,drive,eq,runs,events,series}
 const stat={maxPull:0,maxLift:0,minBalance:Infinity,worstReaction:0,minB:b,maxB:b,maxH:h,minH:h,minHouse:b-d.back,
   totalArmWork:0,pinWork:0,fingerWork:0,loss:0,impactLoss:0,numDiss:0,initialEnergy:g.potential(b,h),startAngle:0,peakDemand:0,minCombined:Infinity,holdWork:0,contactDebt:0,positiveHand:0,peakPullW:0,
   worstJump:0,worstConstraint:0,pinForce:0,railForce:0,contact:0,free:0,iterations:0,crankTravel:0,
   weightWork:0,arrestLoss:0,backing:0,terminalSpeed:0,control:'kinematic input'}
 log.test=stat
 const snap=()=>[t,f,dial(f),c.wind*f,b,h,u,v,q,m,c.wire-f*c.wind/360,step,group]
 function note(tag){
  let a=snap()
  events.push({tag,a})
  if(run)run.events.push(events.length-1)
 }
 let run=null,pinIndex=0,entered=false
 function sample(){
  if(onframe)onframe(t,f,dial(f),c.wind*f,b,h,u,v,q,m,c.wire-f*c.wind/360,step,group,atRest)
 }
 function advance(to,vel,dt,accel,hold){
  const w=dial(to),delta=to-f,phi=c.wind*to
  must(delta>=-1.e-10&&dt>0&&dt<=c.dt*1.00001,'time',[dt,to,f])
  if(phi>c.wire*360+1.e-9)throw Error('rope '+JSON.stringify([group,f,c.wire*360/c.wind,to]))
  const repeat=floor(w/360),phase=w-360*repeat,i=phase<=210?0:1
  const p=g.pin(phase,i),limit=min(d.rail,g.finger(phi))
  if(h<d.crest-1e-10&&p>d.crest+1e-10&&b<d.edge&&delta>0&&dt>1.e-6){
   let l=0,r=dt
   for(let j=0;j<44;j++){
    const s=(l+r)/2,pt=f+q*s+accel*s*s/2
    if(g.pin(dial(pt)-360*repeat,i)<d.crest)l=s;else r=s
   }
   if(l>1.e-6&&dt-l>1.e-6){
    advance(f+q*l+accel*l*l/2,q+accel*l,l,accel,hold)
    advance(to,vel,dt-l,accel,hold)
    return
   }
  }
  const F=pull(dial((f+to)*.5),b,u)
  const torque=F*g.mass*g.lever(b)
  const U=(u+dt*(g.accel(b)-torque))/(1+dt*c.loss),V=(v+dt*g.hook(h))/(1+dt*c.loss)
  let B=b+dt*U,H=h+dt*V
  const [x,y,e]=g.project(B,H,limit,p,b<d.edge-1.e-10&&h<d.crest-1.e-10)
  const du=(x-b)/dt,dv=(y-h)/dt
  must(x>=d.back-1e-9&&x<=limit+1e-9&&y>=p-1e-9,'invalid seat',[w,x,y,p,limit])
  // A convex shortcut past the sharp tip is illegal, even within a step.
  if((x-d.edge)*(b-d.edge)<0){
   const z=(d.edge-b)/(x-b),hh=h+z*(y-h)
   must(hh>=d.crest-3.e-6,'through nose',[b,h,x,y,hh,w])
  }
  let rb=(du-U)/dt,rh=g.r*(dv-V)/dt
  const atPin=abs(y-p)<1.e-10,atCap=abs(x-limit)<1.e-10
  let pin=atPin?rh:0,beam=atCap?-rb:0
  if(e&&atPin&&abs(e.dy)>1e-15)pin=rh+rb*e.dx/(g.k*e.dy)
  if(e&&atCap&&abs(e.dx)>1e-15)beam=-rb-rh*g.k*e.dy/e.dx
  // Neither pin nor drum may pull. Account also for the reaction of
  // S5 on A2 when the outer flank is loaded against the cross beam.
  const dp=pin*(p-low),dd=-beam*(limit-cap),wc=-torque*(x-b)
  const wd=c.loss*(du*du+g.r*dv*dv)*dt
  const wi=-(rb*(x-b)+rh*(y-h)-dp-dd)
  const wn=((du-u)**2+g.r*(dv-v)**2)*.5
  const bal=delta>1e-13?drive-J*accel-(dp+dd)/delta:drive
  if(delta>1e-13){
   stat.peakDemand=max(stat.peakDemand,(dp+dd)/delta+J*accel)
   stat.minCombined=min(stat.minCombined,bal-max(0,wc)/delta)
  }else stat.holdWork+=max(0,wc)
  stat.positiveHand+=max(0,wc);stat.contactDebt+=max(0,-wi)
  if(F>stat.maxPull)stat.peakPullW=w
  stat.minBalance=min(stat.minBalance,bal)
  stat.minB=min(stat.minB,x);stat.maxB=max(stat.maxB,x);stat.maxH=max(stat.maxH,y);stat.minH=min(stat.minH,y)
  stat.minHouse=min(stat.minHouse,x-d.back)
  stat.pinForce=max(stat.pinForce,pin)
  stat.railForce=max(stat.railForce,beam)
  stat.maxPull=max(stat.maxPull,F);stat.crankTravel=max(stat.crankTravel,g.y(x)-g.y(d.rail))
  stat.maxLift=max(stat.maxLift,torque);stat.totalArmWork+=wc;stat.pinWork+=dp;stat.fingerWork+=dd
  stat.loss+=wd;stat.numDiss+=wn;stat.impactLoss+=wi
  stat.weightWork+=drive*delta
  stat.worstReaction=min(stat.worstReaction,beam,pin)
  stat.worstJump=max(stat.worstJump,abs(x-b),abs(y-h))
  stat.worstConstraint=max(stat.worstConstraint,x-limit,p-y)
  stat.iterations++
  if(e||atCap||atPin)stat.contact++;else stat.free++
  let lastB=b,lastH=h,lastF=m,prev=f,prevCap=cap
  // Compensated summation keeps even a million increments on one clock.
  const inc=dt-residual,clock=t+inc
  residual=clock-t-inc;t=clock
  b=x;h=y;u=du;v=dv;q=vel;m=F;f=to;cap=limit;low=p
  if(!entered&&runs.length===i+2*repeat&&phase>d.tip[i][0]-.12){
   run={id:i+1,events:[],start:snap(),pin:d.tip[i].map((p,t)=>t<4?p+360*repeat:p),wasSeated:engaged,release:false,touch:false,caught:false,
    closest:d.rail,power:0,work:0,minimum:Infinity,moving:false}
   runs.push(run);pinIndex=i;entered=true;rail=false;high=false;returned=false;past=false;down=false
  }
  if(run){
   let a=run.pin
   if(dial(prev)<a[0]&&w>=a[0])note('approach')
   if(lastH<d.crest&&h>=d.crest&&w<a[2]){
    note(engaged?'opens':'passes')
    run.release=engaged;engaged=false
   }
   if(!rail&&run.release&&!engaged&&atCap&&cap===d.rail){rail=true;run.touch=true;note('beam')}
   if(m>0&&lastF===0)note('power')
   if(lastF>0&&m===0&&w%180>c.end-.05)note('off')
   if(!down&&run.release&&!engaged&&u<-.00001&&lastB>d.rail-.005){down=true;note('lift')}
   if(!high&&lastB>=d.edge&&b<d.edge){high=true;note('over')}
   if(lastH>=d.crest&&h<d.crest&&!past){past=true;note('closes')}
   if(!engaged&&b<d.edge&&h<d.crest&&past&&!returned){
    returned=true;note('inside')
   }
   if(!engaged&&returned&&abs(b-d.B)<1e-7&&abs(h-d.H)<1e-7&&abs(u)+abs(v)<1e-6){
    engaged=true;run.caught=true;note('caught')
   }
   if(atCap&&limit<d.rail&&prevCap===d.rail)note('finger')
   run.closest=min(run.closest,b);run.power=max(run.power,F);run.work+=wc;run.minimum=min(run.minimum,limit-x)
   if(w>a[1]&&w<a[2])run.moving=true
   if(w>=a[1]+18){run.end=snap();entered=false;run=null}
  }
  if(monitor)monitor(t,f,b,h,u,v,m,dt,atPin,atCap,!!e,delta,pin,beam,cap,low,bal)
  sample()
 }
 
 sample()
 const hours=Array.from({length:c.groups},(_,j)=>(j+c.firstHour)%12||12)
 for(let j=0;j<hours.length;j++){
  const n=hours[j];group=j+1;atRest=false
  if(j&&!c.brakeRelease){log.blocked=true;break}
  const rec={group,n,before:snap(),start:step}
  step+=n
  const target=60*(step-1)+d.stop
  const begin=f,travel=target-begin
  must(travel>0&&q===0,'initial drive',[f,target,q])
  const ramp=c.speed/c.accel,arc=c.speed*ramp/2
  must(arc<travel,'ramp too long')
  // Resolve the approach to the stop exactly, never round the front angle
  // to a multiple of 60. The *state* of A2/S5 continues over the break.
  const duration=(travel-arc)/c.speed+ramp
  for(const [a,z]of [[0,ramp],[ramp,duration]]){
   const slices=ceil((z-a)/c.dt),dt=(z-a)/slices
   for(let l=1;l<=slices;l++){
    const s=a+l*dt,acc=a===0?c.accel:0
    const to=begin+(a===0?.5*c.accel*s*s:arc+c.speed*(s-ramp))
    advance(to,a===0?c.accel*s:c.speed,dt,acc,false)
   }
  }
  must(abs(f-target)<1.e-8,'missed contact',[f,target])
  rec.hit=snap()
  if(!c.arrest){log.failedStop=true;break}
  stat.arrestLoss+=J*q*q/2
  stat.backing=max(stat.backing,J*q)
  const steps=ceil(c.wait/c.dt)
  q=0;atRest=true
  rec.lock=snap()
  sample()
  for(let l=0;l<steps;l++)advance(f,0,c.wait/steps,0,true)
  rec.after=snap();rec.atSeat=engaged
  series.push(rec)
 }
 stat.end=snap()
 stat.terminalSpeed=q
 stat.finalEnergy=g.potential(b,h)+.5*(u*u+g.r*v*v)
 stat.error=stat.finalEnergy-stat.initialEnergy-stat.totalArmWork-stat.pinWork-stat.fingerWork+stat.loss+stat.impactLoss+stat.numDiss
 stat.unassigned=stat.weightWork-stat.pinWork-stat.fingerWork-stat.arrestLoss
 stat.closed=runs.length>=2&&runs.every(z=>z.wasSeated&&z.release&&z.touch&&z.caught)&&series.length===c.groups&&stat.end[10]>0&&q===0&&stat.minBalance>0&&stat.worstReaction>-1e-5
 return log
}
