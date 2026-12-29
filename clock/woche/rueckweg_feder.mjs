/* Can the same purely passive spring reset the clock? No time or disc
   signal to the spring. All forces act on the photo-fitted crank end.
   A2 and S5 use the public contact solver. Angular units degrees and
   inertia for A2 = 1. Controls keep the original driving ramp & stops. */
import * as fs from 'node:fs'
import {createHash} from 'node:crypto'
import {geometry,reference} from './doppelschlag.mjs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
export const dir=''
export const Z=dir
export const d=JSON.parse(fs.readFileSync(dir+'Werkgrenzen.json'))
export const g=geometry(d)
export const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const {abs,min,max,ceil,PI,sqrt}=Math
export const rad=PI/180
const dy=g.y(d.B)-g.y(d.rail)
const limitAt=b=>g.accel(b)/(g.mass*g.lever(b))
export function pins(w){
 let t=w%360,i=t>=210?1:0
 return g.pin(t,i)
}
export function netEnergy(b,h,v,u,k,base){
 let y=g.y(d.B)-g.y(b),x=max(0,base+k*y)
 let spring=k===0?base*y:(x*x-base*base)/(2*k)
 return g.potential(b,h)+.5*(v*v+g.r*u*u)+g.mass/rad*spring
}
export function budget(){
 // Exact Jensen / Cauchy-Schwarz bound from crossing to crossing
 // of beta = edge while the pin holds the hook clear. If the motion
 // touches the beam, it travelled at least 2*(rail-edge). Gravity and
 // any conservative one-coordinate force return to their initial energy.
 // At pin 1 the bare finger does not touch the allowed interval.
 const lo=d.tip.map(z=>z[1]),hi=d.tip.map(z=>z[2])
 const rows=[]
 for(let i=0;i<2;i++){
  const t=(hi[i]-lo[i])*26/reference.speed
  const phi=[lo[i],hi[i]].map(w=>w*26*reference.wind)
  const dist=2*(d.rail-d.edge)
  const k=reference.loss*dist**2/t
  rows.push({pin:i+1,open:t,phi,span:dist,loss:k,minimumOpeningSpeed:sqrt(2*k),drumStart:phi[0]%360,drumEnd:phi[1]%360,firstMax:d.peak+360*ceil((phi[0]-d.peak)/360)})
 }
 assert.ok(rows[0].drumStart>d.peak+6.25&&rows[0].phi[1]<rows[0].firstMax-6.25)
 return {rows,travel:dy,balance:[limitAt(d.B),limitAt(d.edge),limitAt(d.rail)],normalized:true}
}
export function attempt(i,base,plus,loss=.04,dt=.08,last=9,noFinger=false,log=false){
 // 40 beats is the rest after seven in the working count.
 const offset=i*78, k=plus/dy, v=reference.speed, a=reference.accel
 let b=d.B,h=d.H,u=0,p=0,f=(40+offset-1)*60+d.stop,t=0
 let seat=true,inside=true,hit=false,cross=false,reentered=false
 let op=d.tip[i],maxB=b,minB=b,after=10,returnTime=-1,rest=false,hitTime=-1,forcePeak=0
 let openingV=null,lossA=0,workFinger=0,workPin=0,impact=0,num=0,bad=0,contacts=0,turns=0
 let prior=pins(f/26),cap=d.rail
 let e0=netEnergy(b,h,u,p,k,base)
 let events=[]
 function note(tag){
  if(log)events.push([tag,t,f/26,.75*f,b,h,u,p])
 }
 function step(z,dt){
  let w=z/26,low=pins(w),roof=noFinger?d.rail:min(d.rail,g.finger(.75*z))
  const load=max(0,base+k*(g.y(d.B)-g.y(b)))
  forcePeak=max(forcePeak,load)
  const U=(u+dt*(g.accel(b)-g.mass*g.lever(b)*load))/(1+loss*dt)
  const P=(p+dt*g.hook(h))/(1+loss*dt)
  if(b+U*dt<d.back-1e-10)return false
  let [B,H,e]=g.project(b+U*dt,h+P*dt,roof,low,b<d.edge-1e-10&&h<d.crest-1e-10)
  if((B-d.edge)*(b-d.edge)<0){
   const h0=h+(H-h)*(d.edge-b)/(B-b)
   if(h0<d.crest-3e-6&&dt>1.e-6)return step((f+z)*.5,dt*.5)&&step(z,dt*.5)
   assert.ok(h0>=d.crest-3.e-6)
  }
  const du=(B-b)/dt,dh=(H-h)/dt,x=(du-U)/dt,y=g.r*(dh-P)/dt
  const contactP=abs(H-low)<1e-10,contactF=abs(B-roof)<1e-10
  let pb=contactP?y:0,ff=contactF?-x:0
  if(e&&contactP&&abs(e.dy)>1e-15)pb=y+x*e.dx/(g.k*e.dy)
  if(e&&contactF&&abs(e.dx)>1e-15)ff=-x-y*g.k*e.dy/e.dx
  bad=min(bad,pb,ff)
  let mp=pb*(low-prior),mf=-ff*(roof-cap)
  workFinger+=mf;workPin+=mp
  lossA+=loss*(du*du+g.r*dh*dh)*dt
  impact+=-(x*(B-b)+y*(H-h)-mp-mf)
  num+=.5*((u-du)**2+g.r*(p-dh)**2)
  const prevB=b,prevH=h,prevU=u,prevCap=cap
  u=du;p=dh;f=z;b=B;h=H;t+=dt;prior=low;cap=roof
  minB=min(minB,b);maxB=max(maxB,b)
  if(contactF&&cap<d.rail){if(prevCap===d.rail)note("finger");contacts++}
  if(!cross&&b>=d.edge&&prevB<d.edge){cross=true;openingV=du;note('over')}
  if(!hit&&b>=d.rail-1.e-9){hit=true;hitTime=t;note('beam')}
  if(cross&&u<0&&prevU>=0&&b>d.edge+.001){turns++;if(turns<=3)note('lift')}
  if(cross&&prevB>=d.edge&&b<d.edge){reentered=true;note('return')}
  if(hit)after=min(after,b)
  if(cross&&seat&&h>=d.crest-1.e-8){seat=false}
  if(reentered&&!seat&&h<d.crest&&abs(b-d.B)<1e-6&&abs(h-d.H)<1e-6&&abs(u)+abs(p)<1.e-6){
   note('caught');seat=true;returnTime=t;rest=true
  }
  return true
 }
 let kBeat=40+offset,ok=true
 outer:for(let n=8;n<=last;n++){
  let start=f
  kBeat+=n
  const ramp=v/a,x=v*ramp/2,travel=60*(kBeat-1)+d.stop-start,T=ramp+(travel-x)/v
  for(let [L,R] of [[0,ramp],[ramp,T],[T,T+reference.wait]]){
   const count=ceil((R-L)/dt),dt1=(R-L)/count
   for(let j=1;j<=count;j++){
    const s=L+j*dt1,r=start+(s<=ramp?.5*a*s*s:s<=T?x+v*(s-ramp):travel)
    if(!step(r,dt1)){ok=false;break outer}
   }
  }
  note('stop')
 }
 const residual=netEnergy(b,h,u,p,k,base)-e0-workPin-workFinger+lossA+impact+num
 return {i,dt,base,plus,loss,ok,cross,hit,seat,reentered,rest,hitTime,returnTime,openingV,maxB,minB,after:hit?after:null,forcePeak,
   t,w:f/26,b,h,lossA,workFinger,workPin,impact,num,residual,bad,contacts,turns,events}
}
function main(){
 let summary=budget()
 const no=attempt(0,0,0,.04,.02,10,false,true)
 assert.ok(no.hit&&!no.rest&&no.cross)
 console.log('baseline',no.events.slice(0,6),no.residual)
 const tests=[],selected=[]
 for(let loss of [.04,.01,.08])for(let i of [0,1]){
  const n={loss,i,total:0,valid:0,cross:0,beam:0,close:0,returns:0,switchAndReset:0,fastest:0,minAfter:5,err:0,worst:0,housing:0,limited:0}
  const bins=[0,.0001,.00025,.0005,.001,.002,.003,.004,.005,.006,.007,.008,.01,.012,.014,.016,.018,.02,.025,.03,.04]
  let best=null,fast=null
  for(let m of [...Array.from({length:19},(_,j)=>j*.001),.0181,.0182,.0183,.01835,.01836,.01837,.0184,.0185,.019,.02])for(let k of bins){
   const q=attempt(i,m,k,loss,.1,9)
   n.total++
   if(!q.ok){n.housing++;continue}
   n.valid++
   if(q.bad<-.00001){n.limited++;continue}
   n.err=max(n.err,abs(q.residual));n.worst=min(n.worst,q.bad)
   if(q.cross)n.cross++
   if(q.rest)n.returns++
   if(q.hit){
    n.beam++
    if(q.after<n.minAfter){n.minAfter=q.after;best=[m,k]}
    if(q.openingV>n.fastest){n.fastest=q.openingV;fast=[m,k]}
    if(q.rest)n.switchAndReset++
   }
   if(q.maxB>=3.74236&&q.rest)n.close++
  }
  tests.push(n);console.log('grid',n)
  for(let row of [best,fast,[0,0],[.018,0],[.012,.01]])if(row)for(let dt of [.04,.02,.01])selected.push(attempt(i,...row,loss,dt,10,false,dt===.02))
 }
 assert.ok(tests.every(q=>q.beam>0&&q.valid>0))
 const result={summary,tests,selected,files:Object.fromEntries([dir+'Werkgrenzen.json','doppelschlag.mjs','rueckweg_feder.mjs'].map(k=>[k,hash(k)]))}
 fs.writeFileSync(Z+'Federprobe.json',JSON.stringify(result),{flag:'wx'})
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main()
