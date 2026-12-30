// Celle · the prayer bell. The assignment of the wheel, one turn a day,
// three releases and nine strikes per release come from Bockenem.
// The pin positions and the S6 lever movement come from the reconstruction.
// The falling edge is ONE possible trigger. The real coupling is unseen.
// No assumption of continuous rotation, equal sectors or 3 groups of 3.
const names = {morgen:'Morgen', mittag:'Front', abend:'Abend'}
const day = new WeakMap()
export const pulses = start => Array.from({length:9}, (_,i) => start + i * 1.24)
const count = (hits,t) => hits.reduce((n,x) => n + (x <= t ? 1 : 0), 0)

// Invert the motion within each strike sequence. A pin that rests on the
// feeler during the pause between two hours must only release it once.
export function prayerDay(u, displayed) {
 if (day.has(u)) return day.get(u)
 const runs = u.calls.map((_,k) => displayed(u,k))
 const spans = runs.map(run => [run.frame(0).angles.clock, run.frame(run.total).angles.clock])
 if (runs.length !== 24) throw Error('Expected 24 hourly sequences')
 const result = {}
 for (const [key,name] of Object.entries(names)) {
  const pin = u.pins[name]
  const angle = n => (pin.turn[n] - pin.angle + 360) % 360
  const stop = angle(3)
  const indices = spans.flatMap(([a,b],k) => a < stop && b >= stop ? [k] : [])
  if (indices.length !== 1) throw Error('Ambiguous release ' + name)
  const index = indices[0], run = runs[index]
  function time(q) {
   let a=0, b=run.total
   if (q<spans[index][0] || q>spans[index][1]) throw Error('Outside sequence')
   for (let i=0;i<32;i++) {
    const t=(a+b)/2
    if (run.frame(t).angles.clock < q) a=t
    else b=t
   }
   return b
  }
  const peak=time(angle(2)), last=time(stop)
  if (run.frame(peak).pin !== name || run.frame(last).angles.S6 >= 0 ||
      run.frame(run.total).angles.S6 !== 0) throw Error('Check feeler ' + name)
  // Follow the existing model's entire return rather than guessing its length.
  let a=last, b=run.total
  for (let i=0;i<32;i++) {
   const t=(a+b)/2
   if (run.frame(t).angles.S6 < 0) a=t
   else b=t
  }
  result[key]={key,name,index,hour:run.h,run,peak,last,release:b,
   lift:-run.frame(peak).angles.S6,angle:stop}
 }
 day.set(u,result)
 return result
}

// Show the pin approaching, then slow the actual return and hold its final
// pose. The separate prayer train is heard, never animated as the hour train.
export function prayerClip(entry) {
 const {run,peak,last,release}=entry
 const start=Math.max(run.lead,peak-3.1)
 const dwell=last-start, restored=dwell+(release-last)*2.1
 const hits=pulses(restored+.32), total=hits[8]+2.7
 function frame(t) {
  t=Math.max(0,Math.min(t,total))
  const sample=t<=dwell?start+t:t<restored?last+(t-dwell)/2.1:release
  const pose=run.frame(sample)
  return {...pose,steps:count(hits,t),sample,held:t>=restored}
 }
 return {hits,total,frame,restored}
}

// A single illustrated bell. No recording or sample was available.
// Schedule attacks on the audio clock, independent of the 3D frame rate.
let context, buffer
export function bellSample(c) {
 const sr=c.sampleRate,n=Math.round(sr*3.1),b=c.createBuffer(1,n,sr)
 const y=b.getChannelData(0)
 // Damped, slightly split modes with a short, dry hammer transient.
 const modes=[[182,.108,1.02],[365.2,.176,.78],[366.15,.048,.8],
  [434,.093,.7],[543.4,.034,.43],[728.9,.15,.57],[732.18,.042,.38],
  [968.1,.053,.31],[1214.8,.066,.24],[1583,.042,.152],
  [1940,.042,.083],[2479,.036,.058],[3111,.031,.028],[4116,.018,.018]]
 for (const [f,a,decay] of modes) {
  const rate=2*Math.PI*f/sr,k=Math.exp(-1/(sr*decay))
  const end=Math.min(n,Math.ceil(decay*sr*10))
  let gain=a
  for(let i=0;i<end;i++,gain*=k)y[i]+=gain*Math.sin(rate*i)
 }
 let seed=341
 for(let i=0;i<n;i++){
  const t=i/sr
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  y[i]=(y[i]*Math.min(1,t/.004)+.12*(seed/2147483648-1)*Math.exp(-t*160)*Math.min(1,t/.0007))*Math.min(1,(n-i-1)/(.28*sr))
 }
 return b
}
export class PrayerSound {
 stop(){
  const c=context
  if(!this.bus)return
  const b=this.bus
  this.bus=null
  b.gain.setTargetAtTime(0,c.currentTime,.009)
  for(const [s,t] of this.sources)try{s.stop(c.currentTime+(t>c.currentTime?0:.06))}catch{}
  this.sources=[]
  setTimeout(()=>b.disconnect(),120)
 }
 start(hits,offset,failure){
  this.stop()
  try {
   const Audio=window.AudioContext||window.webkitAudioContext
   const c=context??(context=new Audio())
   const pending=c.resume()
   const b=this.bus=c.createGain()
   b.gain.value=.78
   b.connect(c.destination)
   this.sources=[]
   if(!buffer)buffer=bellSample(c)
   this.t0=c.currentTime+.035-offset
   for(const at of hits){
    if(at<=offset)continue
    const s=c.createBufferSource()
    s.buffer=buffer
    s.connect(b)
    s.start(this.t0+at)
    this.sources.push([s,this.t0+at])
   }
   pending?.catch(()=>{if(this.bus===b){this.stop();failure()}})
  }catch{this.stop();failure()}
 }
 clock(fallback){
  return this.bus&&context.state==='running'?context.currentTime-this.t0:fallback
 }
}

// The photograph is static. Buttons locate the three actual screw heads.
// Opening the 3D view requests the matching reconstruction, with sound off
// until the visitor starts playback.
function visit(section) {
 const de=document.documentElement.lang==='de', t=(a,b)=>de?a:b
 const byId=id=>document.getElementById('b-'+id)
 const pins=[...section.querySelectorAll('button[data-pin]')]
 const listen=byId('play'), dest=byId('model'), digits=byId('number')
 const marks=byId('marks'), msg=byId('status'), phrase=byId('phrase')
 const bell=new PrayerSound(), hits=pulses(.12)
 let active=false, frameId=0, value=0, start=0, key=''
 function draw(n){
  value=n
  digits.textContent=n+' / 9'
  for(let i=0;i<marks.children.length;i++)marks.children[i].classList.toggle('on',i<n)
 }
 function stop(done=false){
  active=false;cancelAnimationFrame(frameId);bell.stop()
  listen.setAttribute('aria-pressed','false')
  phrase.textContent=done?t('Noch einmal hören','Listen again'):t('Neun Schläge hören','Hear nine strikes')
  msg.className='sr'
  if(!done){draw(0);msg.textContent=''}
  else msg.textContent=t('Neun Schläge der Betglocke.','Nine strikes of the prayer bell.')
 }
 function choose(pin){
  if(pin!==key)stop()
  key=pin
  for(const button of pins)button.setAttribute('aria-pressed',String(button.dataset.pin===key))
  dest.dataset.call=key
  if(dest.hasAttribute('aria-haspopup'))dest.setAttribute('href','#modell-'+key)
  const label=pins.find(b=>b.dataset.pin===key&&b.classList.contains('b-name')).textContent
  dest.setAttribute('aria-label',dest.textContent.trim()+' · '+label)
  byId('match').textContent=label+t(' · Stift bei der ',' · Pin at ')+({morgen:7,mittag:12,abend:6})[key]
 }
 function step(now){
  if(!active)return
  const sec=bell.clock((now-start)/1000), n=count(hits,sec)
  if(n!==value)draw(n)
  if(sec>hits[8]+2.7){stop(true);return}
  frameId=requestAnimationFrame(step)
 }
 for(const button of pins)button.addEventListener('click',()=>choose(button.dataset.pin))
 listen.addEventListener('click',()=>{
  if(active){stop();return}
  document.querySelectorAll('video,audio').forEach(player=>player.pause())
  active=true
  draw(0);msg.textContent=''
  listen.setAttribute('aria-pressed','true')
  phrase.textContent=t('Anhalten','Stop')
  bell.start(hits,0,()=>{
   msg.className='b-warning';msg.textContent=t('Ton nicht verfügbar. Du kannst die Schläge mitzählen.','Audio unavailable. The lights mark each strike.')
  })
  start=performance.now()
  frameId=requestAnimationFrame(step)
 })
 const hush=()=>{if(active)stop()}
 document.addEventListener('play',hush,true)
 document.addEventListener('clockopen',hush)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hush()})
 window.addEventListener('pagehide',hush)
 choose('mittag')
 for (const ctrl of section.querySelectorAll('[data-enhance]'))ctrl.hidden=false
}
if(typeof document!=='undefined'){
 const section=document.getElementById('betglocke')
 if(section)visit(section)
}
