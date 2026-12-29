// An impact-driven bank of damped bell modes. A different, close and
// short noise is used for the pallet and the take-up of the pull wire.
// All sources are synthesised here. No music, recordings or network.
type Mode=[number,number,number]

const modes:Mode[]=[
 [171.63,.028,5.75],[343.8,.047,4.35],[344.61,.011,4.08],
 [412.1,.024,3.8],[511.94,.0088,1.98],[696.1,.033,2.77],
 [700.93,.009,1.75],[924.1,.011,1.43],[1132.43,.013,1.1],
 [1488,.011,.64],[1852,.0057,.34],[2246.4,.004,.26],[2980.3,.005,.156]
]

type Event29={at:number,tick?:{left:boolean,speed:number,sec:number},bell?:number}
type Ctx=AudioContext|OfflineAudioContext
export class Klang {
 private ctx?:Ctx
 private bus?:GainNode
 private master?:GainNode
 private near?:StereoPannerNode
 private far?:StereoPannerNode
 private noise?:AudioBuffer
 running=false
 private setup(c:Ctx){
  this.ctx=c
  const gain=this.master=c.createGain();gain.gain.value=.0001
  const filter=c.createBiquadFilter();filter.type='highpass';filter.frequency.value=69
  const limit=c.createDynamicsCompressor()
  limit.threshold.value=-16;limit.ratio.value=5;limit.attack.value=.004;limit.release.value=.28
  gain.connect(filter).connect(limit).connect(c.destination)
  let r=0x5d452ad1
  const random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/0x80000000-1}
  const w=this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.07),c.sampleRate)
  const f=w.getChannelData(0)
  for(let j=0;j<f.length;j++)f[j]=random()*Math.exp(-j*.00022)
 }
 async enable(){
  if(!this.ctx)this.setup(new AudioContext())
  const c=this.ctx! as AudioContext
  await c.resume()
  if(c.state!=='running')throw Error('audio')
  this.running=true
  this.start()
 }
 start(){
  if(!this.ctx||!this.running)return
  const c=this.ctx
  this.silence()
  const bus=this.bus=c.createGain()
  const near=this.near=c.createStereoPanner()
  const far=this.far=c.createStereoPanner()
  near.pan.value=.19
  far.pan.value=-.21
  near.connect(bus)
  far.connect(bus)
  // Short, asymmetric reflections. The hook is close to the listener.
  // The strike comes from higher up in the tower.
  for(const [d,a,pan,hz] of [[.013,.32,-.53,4850],[.021,.17,.4,4880],[.039,.176,.28,3920],[.068,.127,-.36,2770],[.133,.089,.42,2240],[.177,.081,-.57,2050],[.285,.044,.23,1600]]){
   const delay=c.createDelay(.4),gain=c.createGain(),p=c.createStereoPanner(),low=c.createBiquadFilter()
   delay.delayTime.value=d;gain.gain.value=a;p.pan.value=pan
   low.type='lowpass';low.frequency.value=hz
   ;(d<.034?near:far).connect(delay).connect(low).connect(gain).connect(p).connect(bus)
  }
  bus.connect(this.master!)
  this.master!.gain.setTargetAtTime(2.64,c.currentTime,.018)
 }
 silence(){
  const c=this.ctx,b=this.bus
  if(!c||!b)return
  b.gain.setTargetAtTime(.00001,c.currentTime,.012)
  setTimeout(()=>b.disconnect(),160)
  this.bus=undefined;this.near=undefined;this.far=undefined
 }
 disable(){this.silence();this.running=false}
 private ping(hz:number,a:number,d:number,t:number,rise=.0045,bell=false){
  const c=this.ctx!,o=c.createOscillator(),v=c.createGain()
  o.type='sine'
  o.frequency.setValueAtTime(hz,t)
  o.connect(v).connect(bell?this.far!:this.near!)
  v.gain.setValueAtTime(.000001,t)
  v.gain.linearRampToValueAtTime(a,t+rise)
  v.gain.exponentialRampToValueAtTime(.000002,t+rise+d)
  o.start(t);o.stop(t+rise+d+.03)
  o.onended=()=>{o.disconnect();v.disconnect()}
 }
 private contact(amp:number,pitch:number,t:number){
  const c=this.ctx!,src=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter()
  src.buffer=this.noise!
  f.type='bandpass';f.frequency.value=pitch;f.Q.value=1.75
  src.connect(f).connect(g).connect(this.near!)
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(amp,t+.0009)
  g.gain.exponentialRampToValueAtTime(.00001,t+.034)
  src.start(t);src.stop(t+.07)
  src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()}
 }
 private strike(n:number,t:number){
  const amp=.942+Math.sin(1.71*n)*.05
  this.contact(.29,2079,t)
  this.ping(1376.,.048,.035,t,.001)
  this.ping(103.,.026,.155,t)
  for(const [f,a,d] of modes){
    this.ping(f,a*amp,d,t+.006,.0045,true)
    if(d>2)this.ping(f+1.6,a*.18,d*.94,t+.119,.017,true)
  }
 }
 private tick(left:boolean,speed:number,sec:number,t:number){
  const a=1/Math.pow(speed,.38)
  const pitch=left?3220:2428
  const v=(.93+.07*Math.sin(sec*4.371))*a
  this.contact(.145*v,pitch*(1+.1*Math.sin(sec*1.12)),t)
  if(speed>25)return
  this.ping(left?656:512,.023*v,.092,t,.0009)
  this.ping(left?2058:1873,.011*v,.044,t+.002,.0008)
  this.ping(172.5,.015*v,.075,t+.006,.0016)
 }
 private event(e:Event29,t:number){
  if(e.tick)this.tick(e.tick.left,e.tick.speed,e.tick.sec,t)
  if(e.bell)this.strike(e.bell,t)
 }
 advance(events:Event29[],previous:number,current:number,rate:number){
  if(!this.running||!this.bus||!this.ctx||previous>=current)return
  const t=this.ctx.currentTime+.002
  // Use only contacts within this frame. On the accelerated approach
  // group them in temporal order in a short window within the next frame.
  const span=Math.min(.019,(current-previous)/rate)
  for(const e of events){
   if(e.at>current)break
   if(e.at<=previous)continue
   const dt=e.tick&&e.tick.speed>1?span*(e.at-previous)/(current-previous):0
   this.event(e,t+dt)
  }
 }
 async film(events:Event29[],duration:number){
  const c=new OfflineAudioContext(2,Math.round(duration*48000),48000)
  this.setup(c)
  this.running=true
  this.start()
  for(const e of events)this.event(e,e.at)
  const a=await c.startRendering()
  const channels=[a.getChannelData(0),a.getChannelData(1)]
  const pcm=new Float32Array(2*a.length)
  for(let i=0;i<a.length;i++){
   const x=i/a.sampleRate
   const env=Math.min(1,x/.09,Math.max(0,(duration-x)/.58))
   const g=.5-.5*Math.cos(Math.PI*env)
   for(let j=0;j<2;j++)pcm[2*i+j]=channels[j][i]*g
  }
  return pcm
 }
}
