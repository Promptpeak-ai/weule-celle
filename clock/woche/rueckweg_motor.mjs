/* Neuenhäusen • does the descending shaft itself switch the winding?
   β,α in degrees. n is signed and never reset. The only A2 drivers are
   gravity, the hook and non-adhesive contact with the moving drum.
   f is speed-controlled during each strike train, q is the contribution
   of the winding motor to the drum angle. S = -4q, C = .75 f - q.
   Mechanical stops, a speed regulator and non-backdrivability are
   hypotheses. Neither trigger is a function of display time.
*/
import * as fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {d,g,pins,rad,hash,Z,dir} from './rueckweg_feder.mjs'
import {reference} from './doppelschlag.mjs'
const {abs,min,max,sqrt,round,floor,ceil}=Math
export const src=JSON.parse(fs.readFileSync(Z+'Hubgesetz.json'))
export const hypothesis=Object.freeze({
 dt:.05,groups:24,cam:0,speed:.40,accel:.003,driveMass:500,drag:.02,
 closeAt:2.,cutAt:0.,loss:.04,load:.4,enable:true,start:12,offset:0.,
 flex:0,ratio:.5,arm:40.35,wireRadius:d.sensed,
 fSpeed:reference.speed,fAccel:reference.accel,dwell:200,hold:true
})
const entry=src.data.n,trace=src.data.displacement,inc=entry[1]-entry[0]
export function stroke(n,id=0){
 const y=src.curves[id].extra
 if(n<=entry[0])return 0
 if(n>=entry.at(-1))return y
 const v=(n-entry[0])/inc,k=min(trace.length-2,max(0,floor(v)))
 const u=trace[k]+(v-k)*(trace[k+1]-trace[k])
 return min(y,max(0,y*u/src.travel))
}
export function reach(n,id=0){
 const x=(n-src.finger-round(n-src.finger))*360
 if(abs(x)>=23.9)return d.rail
 // The cable first approaches the tab when the drum is well clear
 // of the A2 plate. Outside contact, only the upper bound matters.
 if(n<src.begin)return min(d.rail,g.finger(-360*n))
 if(n<src.end)throw Error('angle')
 const q=src.curves[id],y=q.b,s=(x-q.first)/q.step
 const i=floor(s),t=s-i
 const a=y[i-1],b=y[i],c=y[i+1],e=y[i+2]
 return min(d.rail,b+.5*t*((c-a)+t*(2*a-5*b+4*c-e+t*(3*(b-c)+e-a))))
}
function power(b,h,u,v){return g.potential(b,h)+.5*(u*u+g.r*v*v)}
export function simulate(options={},sink=null,plan=null){
 const c=Object.assign({},hypothesis,options)
 const k=reference.wind,F=g.mass*c.load*d.rope.arm
 const Jd=d.drumJ+c.load*d.mass*d.rope.arm**2/d.inertia,Jf=d.arm,Jm=c.driveMass,Je=Jm+Jd
 if(c.start!==12&&c.start!==8)throw Error('start')
 const first=c.start===8?40:0
 let j=0,beats=first,time=0,tiny=0
 let f=first?60*(first-1)+d.stop:0,fspeed=0,q=c.offset,speed=0,mode=0
 let n=(q-k*f)/360,b=d.B,h=d.H,u=0,v=0,low=pins(f/26),top=reach(n,c.cam)
 let wasLatched=true,cycle=null,lastEvent=0
 const events=[],runs=[],series=[]
 const v0=power(b,h,u,v)
 const s={steps:0,bmin:b,bmax:b,hmin:h,hmax:h,minN:n,maxN:n,
   hand:0,finger:0,press:0,loss:0,impact:0,numeric:0,adverse:0,
   balance:1e9,maxMotor:0,minMotor:1e9,motor:0,shaftLoss:0,gravity:0,train:0,arrest:0,freeError:0,
   negative:0,maxStep:0,on:0,off:0,releases:0,returns:0,catches:0,rests:0,bumps:0,back:0,repeats:0,
   hinge:0,impulse:0,maxDrive:0,maxFeed:0,cord:0,z:0,elasticPeak:0,push:0,impactAngle:0,crest:1e9}
 function snap(){return [time,f,f/26,n,b,h,u,v,speed,mode,q,top,low,stroke(n,c.cam),j,beats]}
 function note(key){
  events.push({key,r:runs.length,a:snap()});lastEvent=time
  if(sink)sink(key,...snap())
 }
 function fail(x){let e=new Error(x);e.code=x;throw e}
 // Elective compliant return. Taut uniform line over a point support on
 // an otherwise round drum. Deflecting its centre by z changes the
 // length of the two tangent segments and removes the underlying arc.
 // The holding force below is the analytic energy derivative. It
 // approaches zero as the cable becomes flush. No tensile adhesion.
 const dZ=c.arm*rad/c.ratio,stiff=c.flex*g.mass*c.load*2*c.arm/c.ratio,R=c.wireRadius
 let elastic=0
 function pressure(a){
  const z=max(a,0)*dZ;return stiff*sqrt(z*(2*R+z))/(R+z)
 }
 function stored(a){
  const z=max(a,0)*dZ,l=sqrt(z*(2*R+z))
  return stiff/dZ*(l-R*Math.atan2(l,R))
 }
 function contact(dt,nextP,cap,n2){
  const U=(u+dt*g.accel(b))/(1+dt*c.loss),V=(v+dt*g.hook(h))/(1+dt*c.loss)
  const biased=c.flex>0&&n2>=src.end&&src.curves[c.cam].extra>0
  const roof=biased?d.rail:cap,inside=b<d.edge-1.e-10&&h<d.crest-1.e-10
  if(min(b+U*dt,roof)<d.back-1.e-9)fail('housing')
  let [B,H,e]=g.project(b+U*dt,h+V*dt,roof,nextP,inside)
  let load=0,energy=0,gap=0,delta=0
  if(biased&&B>cap){
   // Implicit contact at the next state. Check both the elastic force
   // and the independent geometric stops at that same state.
   let l=0,r=pressure(B-cap),err=0
   for(let j=0;j<35;j++){
    load=(l+r)/2
    ;[B,H,e]=g.project(b+(U-load*dt)*dt,h+V*dt,roof,nextP,inside)
    err=pressure(B-cap)-load
    if(abs(err)<1.e-11)break
    if(err>0)l=load;else r=load
   }
   gap=B-cap
   if(abs(err)>1.e-7||gap<0)delta=1
   if(B>g.finger(-360*n2)+1.e-7)fail('plunger-end')
   energy=stored(gap)
  }
  const du=(B-b)/dt,dv=(H-h)/dt,x=(du-U)/dt,y=g.r*(dv-V)/dt
  const support=abs(B-roof)<1.e-10,pin=abs(H-nextP)<1.e-10
  const touch=biased?load>0:support
  let rb=support?-x-load:0,rh=pin?y:0
  if(e&&support&&abs(e.dx)>1.e-15)rb=-x-load-y*g.k*e.dy/e.dx
  if(e&&pin&&abs(e.dy)>1.e-15)rh=y+(x+load)*e.dx/(g.k*e.dy)
  const wp=rh*(nextP-low),wr=-(biased?load:rb)*(cap-top)
  return {B,H,du,dv,rb,rh,x,y,wp,wr,touch,roof,load,energy,gap,delta}
 }
 function step(dt,ff,dx,frame=true,level=0){
  if(!(dt>0&&dt<=c.dt*1.00001))throw Error('dt')
  const df=ff-f,af=(dx-fspeed)/dt,nextP=pins(ff/26)
  // The actual cut is a state event. In coast there is no applied
  // motor torque. The cable load, dry loss, and contact work of
  // the plate decelerate the reduced inertia. Solve for dq with
  // the same work used for the reaction of the drum.
  let dq=0,w=0,acc=0,ca=0,tt,cap,n2,out
  if(mode===1){
   tt=min(dt,(c.speed-speed)/c.accel)
   w=min(c.speed,speed+c.accel*tt)
   dq=.5*(speed+w)*tt+w*(dt-tt)
  }
  let iter=0
  for(;iter<12;iter++){
   if(mode===2){
    if(abs(df)>1e-10)fail('cut-before-dwell')
    acc=(ca-F-c.drag)/Je
    tt=acc<0?min(-speed/acc,dt):dt
    w=max(0,speed+acc*tt)
    if(tt<dt)w=0
    dq=(speed+w)*tt*.5
   }
   n2=(q+dq-k*ff)/360
   // Stop at the next unmeasured cord opportunity, not at an intended
   // angle. No conjecture about the SECOND advance over the same tab.
   if(n2>2.66)fail('next-wrap')
   if(n2+reference.wire<0)fail('empty')
   cap=reach(n2,c.cam)
   out=contact(dt,nextP,cap,n2)
   if(mode!==2)break
   const correct=dq>1e-14?-out.wr/dq:0
   if(abs(correct-ca)<1.e-8){ca=correct;break}
   ca=correct
  }
  const {B,H,du,dv,rb,rh,x,y,wp,wr,touch,roof,load,energy,gap,delta}=out
  const through=(B-d.edge)*(b-d.edge)<0
  const height=through?h+(H-h)*(d.edge-b)/(B-b)-d.crest:1e9
  let divide=delta||iter===12||height< -2.e-6||rb<-1.e-6||rh<-1.e-6
  if((mode===0&&b<c.closeAt&&B>=c.closeAt||mode===1&&b>c.cutAt&&B<=c.cutAt)&&dt>.0005)divide=true
  if(divide&&dt>.00009){
   const z=.5*dt
   step(z,f+fspeed*z+.5*af*z*z,fspeed+af*z,false,level+1)
   step(z,ff,dx,frame,level+1);return
  }
  if(iter===12)fail('coast')
  if(height< -3.e-6)fail('through-hook')
  if(B>roof+1e-8||H<nextP-1e-8||delta)fail('contact')
  const oldb=b,oldt=top,op=mode,oldn=n
  const work=-(x*(B-b)+y*(H-h)-wp-wr)
  const vf=k*dx-w,deltaPhi=df*k-dq
  const aforce=abs(deltaPhi)>1e-12?wr/deltaPhi:0
  const ds=(w-speed)/dt
  const dm=Jm*ds+(F-Jd*(k*af-ds)-aforce)+c.drag
  const em=.5*Jm*(w-speed)*(w+speed)
  const ed=.5*Jd*(vf-(k*fspeed-speed))*(vf+(k*fspeed-speed))
  const wt=F*deltaPhi,dfall=Jf*af
  const train=k*(F-Jd*(k*af-ds)-aforce)-dfall
  if(df>1.e-12)s.balance=min(s.balance,train-wp/df)
  s.hinge=max(s.hinge,rb)
  s.cord=max(s.cord,load);s.z=max(s.z,gap*dZ)
  s.elasticPeak=max(s.elasticPeak,energy);s.push=max(s.push,load/(g.mass*c.arm))
  s.impactAngle=max(s.impactAngle,Math.acos(R/(R+max(gap,0)*dZ))/rad)
  s.maxFeed=max(s.maxFeed,abs(aforce))
  s.impulse=max(s.impulse,rb*dt)
  if(mode===1){
   s.maxMotor=max(s.maxMotor,dm);s.minMotor=min(s.minMotor,dm)
   s.motor+=dm*dq
  }else if(mode===2){
   s.freeError+=em+ed+wr+(F+c.drag)*dq
  }
  s.maxDrive=max(s.maxDrive,train)
  s.train+=train*df-wp
  s.shaftLoss+=c.drag*dq;s.gravity+=wt
  s.hand+=wp;s.finger+=wr;s.press+=max(wr,0)
  s.loss+=c.loss*(du*du+g.r*dv*dv)*dt
  s.impact+=work-(energy-elastic);s.adverse+=max(0,energy-elastic-work)
  elastic=energy
  s.numeric+=.5*((u-du)**2+g.r*(v-dv)**2)
  s.negative=min(s.negative,rh,rb)
  s.crest=min(s.crest,height)
  s.maxStep=max(s.maxStep,abs(B-b),abs(H-h))
  s.bmin=min(s.bmin,B);s.bmax=max(s.bmax,B)
  s.hmin=min(s.hmin,H);s.hmax=max(s.hmax,H)
  s.minN=min(s.minN,n2);s.maxN=max(s.maxN,n2)
  const add=dt-tiny,clock=time+add
  tiny=clock-time-add;time=clock
  f=ff;fspeed=dx;q+=dq;speed=w;n=n2;top=cap;low=nextP;b=B;h=H;u=du;v=dv
  s.steps++
  if(c.committed)c.committed(j,df,op,dt,level)
  if(wasLatched&&oldb<d.edge&&b>=d.edge){
   cycle={start:snap(),floor:false,reentered:false,caught:false,on:null,off:null,brake:null}
   runs.push(cycle);wasLatched=false;s.releases++;note('release')
  }
  if(touch&&top>=d.rail-1.e-10&&oldb<d.rail-1.e-10&&cycle&&!cycle.floor){
   cycle.floor=true;note('rail')
  }
  if(mode===0&&oldb<c.closeAt&&b>=c.closeAt&&c.enable){
   mode=1;s.on++
   if(cycle)cycle.on=snap()
   note('on')
  }
  if(mode===1&&oldb>c.cutAt&&b<=c.cutAt){
   mode=2;s.off++
   if(cycle)cycle.off=snap()
   note('cut')
  }
  if(op===2&&speed<=1e-14){
   mode=0;s.rests++
   if(cycle)cycle.brake=snap()
   note('rest')
  }
  if(n>=src.begin&&oldn<src.begin)note('signal')
  if(n>=src.end&&oldn<src.end)note('full')
  if(n<src.end&&oldn>=src.end)note('unroll')
  if(n<src.begin&&oldn>=src.begin)note('clear')
  if(touch&&top<d.rail&&oldt===d.rail)note('low-finger')
  if(top<d.B&&oldt>=d.B&&op===0){note('reverse-touch');s.bumps++}
  if(oldb>=d.edge&&b<d.edge){
   s.returns++
   if(cycle){cycle.reentered=true;cycle.over=snap()}
   note('return')
  }
  if(!wasLatched&&cycle&&cycle.reentered&&b<d.edge&&abs(b-d.B)<1e-6&&abs(h-d.H)<1e-6&&abs(u)+abs(v)<1e-6){
   cycle.caught=true;cycle.end=snap();wasLatched=true;s.catches++;note('caught')
  }
  if(sink&&frame)sink(null,...snap())
 }

 let failure=null
 note('start')
 try{
 for(j=1;j<=c.groups;j++){
  const num=(c.start+j-1)%12||12
  const rec={group:j,n:num,start:snap()}
  series.push(rec)
  const length=plan?plan({num,j,beats,f}):num
  if(!length)fail('block')
  beats+=length
  const begin=f,travel=60*(beats-1)+d.stop-begin,ramp=c.fSpeed/c.fAccel
  const arc=c.fSpeed*ramp/2,travelTime=(travel-arc)/c.fSpeed+ramp
  if(!(time>=0&&travel>arc&&speed===0&&fspeed===0))fail('timing')
  for(const [a,t]of [[0,ramp],[ramp,travelTime]]){
   const count=ceil((t-a)/c.dt),dt=(t-a)/count
   for(let i=1;i<=count;i++){
    const tau=a+dt*i
    step(dt,begin+(a===0?.5*c.fAccel*tau*tau:arc+c.fSpeed*(tau-ramp)),a===0?c.fAccel*tau:c.fSpeed)
   }
  }
  rec.hit=snap()
  if(!c.hold)fail('upper-free')
  s.arrest+=.5*(Jf+Jd*k*k)*fspeed*fspeed-Jd*k*fspeed*speed
  fspeed=0
  note('stop')
  const hit=time
  while(mode!==0||time-hit<c.dwell||time-lastEvent<c.dwell){
   if(time-hit>360*13/c.speed+c.dwell+2*c.speed/c.accel+400)fail('time-limit')
   step(c.dt,f,0.)
  }
  rec.end=snap()
  if(num===11){s.repeats++;note('eleven')}
 }
 }catch(e){if(!e.code)throw e;failure=e.code;note('failure')}
 s.end=snap();s.elastic=elastic
 s.workError=power(b,h,u,v)+elastic-v0-s.hand-s.finger+s.loss+s.impact+s.numeric
 s.flowError=s.gravity+s.motor-s.shaftLoss-s.train-s.hand-s.finger-s.arrest-.5*(Jf*fspeed**2+Jm*speed**2+Jd*(k*fspeed-speed)**2)
 const passes=!failure&&runs.length===ceil(c.groups/12)&&s.releases===s.catches&&s.on===s.catches&&s.rests===s.on&&s.returns===s.releases&&runs.every(a=>a.floor&&a.reentered&&a.caught&&a.brake&&a.off&&a.on)&&s.negative>-1.e-5&&s.balance>0&&s.minMotor>0&&wasLatched&&mode===0&&s.bmin>d.back&&s.minN>-22
 return {c,passes,events,runs,series,s,fail:failure}
}
export const files=()=>Object.fromEntries([dir+'Werkgrenzen.json',Z+'Hubgesetz.json','doppelschlag.mjs','rueckweg_feder.mjs','rueckweg_motor.mjs'].map(k=>[k,hash(k)]))
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let c=JSON.parse(process.argv[2]||'{}')
 const r=simulate(c)
 const {s}=r
 console.log('status',r.passes,r.fail,s.steps)
 for(let row of r.events)if(!['stop','low-finger'].includes(row.key))console.log(row.key,row.a.slice(0,10).map(a=>a.toFixed(5)).join(' '))
 console.log('stats',JSON.stringify(s))
 fs.writeFileSync(Z+'Motorprobe.json',JSON.stringify({...r,files:files()}),{flag:'wx'})
}
