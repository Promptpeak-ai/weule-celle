import {clamp} from './bewegung.mjs'
import {displayed as sequence} from './auflage29.mjs'
import type {Site} from './fotoglas.ts'
import {Werk,type Delivery} from './werk29.ts'
import {Klang} from './klang29.ts'
import {CountRing} from './fuehren.ts'
import {eventRow} from './kontakte.mjs'
import {identify,captionKey} from './bauteil29.ts'

const body=document.body,doc=document.documentElement
const de=doc.lang==='de',lang=de?'de':'en',t=(a:string,b:string)=>de?a:b
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.getElementById(s) as T
const all=<T extends HTMLElement=HTMLElement>(s:string)=>Array.from(document.querySelectorAll<T>(s))
const button=(s:string)=>$<HTMLButtonElement>(s),sel=(s:string)=>$<HTMLSelectElement>(s)
const link=(v:string,hash='',params='')=>v+'.html?lang='+lang+params+(hash?'#'+hash:'')
const setlink=(id:string,v:string)=>{$<HTMLAnchorElement>(id).href=v}
const text=(id:string,v:string)=>{if($(id).textContent!==v)$(id).textContent=v}
const title=(id:string,v:string)=>{if($(id).title!==v){$(id).setAttribute('aria-label',v);$(id).title=v}}
const two=(n:number)=>String(n).padStart(2,'0')
const time=(s:number)=>Math.floor(s/60)+':'+two(Math.floor(s%60))
const url=new URL(location.href),args=url.searchParams
const stage=$('stage'),surface=$('surface'),canvas=$<HTMLCanvasElement>('canvas')
const film=$<HTMLVideoElement>('fallback'),range=$<HTMLInputElement>('seek'),sound=new Klang()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const base=new URL('./buehne/',location.href)
const path='wellen/kraftweg'
const targets:Record<string,string>={home:(de?'./?lang=de':'en.html?lang=en')+'#rundgang',
 tour:(de?'./?lang=de':'en.html?lang=en')+'#rundgang',
 test:link(de?'takt':'takt-en','zahlen'),path:link(path,'mechanik'),old:link('ansicht'),assembly:link('aufbau'),
 compare:link('kammer','vergleich'),original:link('kammer','rechts')}
for(const a of all<HTMLAnchorElement>('[data-link]'))a.href=targets[a.dataset.link!]
$(lang).setAttribute('aria-current','page')
for(const a of all('[data-en]')){
 if(!de)a.setAttribute('aria-label',a.dataset.en!)
 if(a.tagName==='BUTTON'||a.tagName==='SELECT')a.title=a.getAttribute('aria-label')!
}
if(!de){
 $<HTMLImageElement>('still').alt='The blue movement beside the open tower window, looking out over the roofs of Celle.'
 all<HTMLImageElement>('.compare img')[0].alt='Original photograph'
}
const active=all<HTMLButtonElement>('[data-go]')
const focal=all<HTMLButtonElement>('[data-view]')
const intro:Record<string,string>={
 kammer:t('Beobachte das kleine Zifferblatt über dem blauen Gestell.','Watch the small dial above the blue frame.'),
 raeder:t('Achte auf die Skala des mittleren Rads. Von der Fünf zur Sechs ist der Abstand kleiner als von der Elf zur Zwölf.','Look at the scale on the middle wheel. Five and six are closer together than eleven and twelve.'),
 stift:t('Mittags hebt ein Stift den kurzen Arm. Das rechte Rad löst dreimal am Tag das Betglockenwerk aus.','At noon a pin lifts the short arm. The right wheel triggers the prayer bell mechanism three times a day.'),
 zug:t('Die Öse folgt dem Hebel. Bei jedem Schlag fällt der Draht zurück.','The loop follows the lever. With each strike the wire drops back.'),
 haken:t('Um neun kippt die Querstange. Achte auf den Haken knapp über dem unteren Träger.','At nine the crossbar tips. Watch the hook just above the lower beam.'),
 innen:t('In unserer Rekonstruktion von Trommel III rollt ein Planetenrad zwischen Hohlrad und Sonnenrad.','Inside drum III we propose a planet gear rolling between the ring gear and the sun gear.'),
 seil:t('Hinten an der Trommel drückt das Seil im Modell auf den Taster. Der Finger legt über die Wippe den halben Weg zurück.','At the back of the drum, the cable presses on the feeler. In our model a rocker moves the finger half as far.')
}
let sounds:ReturnType<typeof eventRow>=[]
let scene:Werk|undefined,u:any,plan:Delivery
let run:ReturnType<typeof sequence>,p:any,hour=12,s=0,rate=1,playing=false,updating=false,ready=false,failed=false
let view='kammer',epoch=0,raf=0,baseTime=0,position=0
let yaw=0,tilt=0,zoom=1,panX=0,panY=0,lastWidth=0,lastHeight=0
let marks:HTMLElement[]=[],activePin=-1
let debug=0,until=Infinity
const info=(i:number)=>{
 if(!plan?.items[i]||!scene)return
 const [,,key,k]=plan.items[i],entry=identify(i,key,k)
 const dest=entry[4]
 const by:Record<string,string>={drive:targets.test,original:targets.original,links:link('kammer','links'),vergleich:targets.compare,
  crank:link('wellen/kurbel/index','fotos'),five:link(de?'takt':'takt-en','gravur'),
  prayer:(de?'./?lang=de':'en.html?lang=en')+'#betglocke',pinClip:link('aufbau','saal','&s=60'),anchorClip:link('aufbau','saal','&s=29'),
  a2:link('wellen/film','stoss'),return:link(de?'takt':'takt-en','aufzug'),pin:link(de?'takt':'takt-en','zahlen'),
  count:targets.test,mechanism:targets.path,bolzenkreis:link('wellen/hub','bolzen'),waage:link('wellen/hub','waage'),
  hub:link('wellen/hub','hub'),linksI:link('wellen/hub','hub','&trommel=I'),teilkreis:link(path,'teilkreis')}
 const href=by[dest]??(/^\d+$/.test(dest)?link(path,'mechanik','&schritt='+dest):dest?link(path,'photos','&bild='+encodeURIComponent(dest)):targets.path)
 setlink('source',href)
 text('location',t('Teil ','Part ')+String(i+1).padStart(4,'0')+' / '+plan.parts+(key?t('  ·  bewegt','  ·  moving part'):''))
 text('what',entry[de?0:1]);text('description',entry[de?2:3])
 $('readout').hidden=false
 if(!body.classList.contains('expanded')&&$('readout').getBoundingClientRect().bottom>innerHeight)$('readout').scrollIntoView({block:'nearest',behavior:reduced.matches?'auto':'smooth'})
}
let ring:CountRing|undefined
const regularHint=t('Zieh am Bild, um den Blickwinkel zu ändern. Tippe auf ein Teil, um mehr darüber zu erfahren.','Drag to change the view. Tap a part to find out what it does.')
function leaveRing(){
 if(!ring)return
 ring.remove()
 ring=undefined
 body.classList.remove('byhand')
 text('hint',regularHint)
 scene?.trackRing(false)
 if(ready&&!failed){
  paintViews();setTime(s);redraw();status()
 }
}
function enterRing(t0=run.lead){
 if(!scene||updating||!ready||failed||view!=='raeder'||hour!==12||ring)return
 pause();deselect();expand(false)
 until=Infinity
 setTime(clamp(t0,run.lead,run.lead+run.stroke))
 body.classList.add('byhand')
 $('hint').textContent=t('Zieh den goldenen Punkt im Uhrzeigersinn oder spring mit den Pfeiltasten von Schlag zu Schlag.','Drag the gold marker clockwise or use the arrow keys to step between strikes.')
 ring=new CountRing(u,run,scene.eye,at=>{
  const before=s
  setTime(at)
  if(sound.running&&at>before&&at-before<.34)sound.advance(sounds,before,s,1)
  redraw();status()
 })
 scene.trackRing(true)
 setTime(s);status()
 if(sound.running)sound.start()
 draw()
 $('hand').focus({preventScroll:true})
}
let photoSite:Site|undefined
const slide=$<HTMLInputElement>('divide'),photo=$<HTMLImageElement>('photo29')
const help=t('Zieh die Linie über das Uhrwerk. Foto und Modell zeigen denselben Blickwinkel.','Drag the divider across the clock. The photo and the model share the same viewpoint.')
function reveal(){
 const x=Number(slide.value)
 $('glass').style.setProperty('--pct',x+'%')
 slide.setAttribute('aria-valuetext',t(x+' Prozent Foto, '+(100-x)+' Prozent Modell',x+' percent photo, '+(100-x)+' percent model'))
 const span=surface.clientWidth
 $('photoName').hidden=x*span<12800
 $('modelName').hidden=(100-x)*span<12800
}
function hideComparison(){
 if(!photoSite)return
 photoSite=undefined
 scene?.releaseLens()
 $('glass').hidden=$('survey').hidden=true
 body.classList.remove('comparing')
 surface.tabIndex=0
 surface.setAttribute('aria-label',t('Drehbare Ansicht des Uhrwerks','Rotatable view of the clock'))
 surface.setAttribute('aria-describedby','hint')
 if(ready&&!failed){langLinks();redraw()}
}
function landmarks(b:boolean){
 $('reading').hidden=$('measure').hidden=!b
 button('pins').setAttribute('aria-pressed',String(b))
 button('pins').setAttribute('aria-expanded',String(b))
}
function compare(site:Site){
 if(!ready||failed||!scene||updating||!plan.survey[site])return
 const opening=!photoSite
 if(opening){
  pause();leaveRing();deselect();expand(false)
  body.classList.add('comparing')
  surface.removeAttribute('tabindex')
  surface.removeAttribute('aria-describedby')
  surface.setAttribute('aria-label',t('Foto und Modell im Vergleich','Compare the photograph and the model'))
  $('glass').hidden=$('survey').hidden=false
  landmarks(false)
  slide.value='50'
 }
 photoSite=site
 for(const el of all('[data-site]'))el.setAttribute('aria-pressed',String(el.dataset.site===site))
 const c=plan.survey[site],name=t('Foto ','Photo ')+c.number
 text('photoName',name)
 photo.alt=t('Weule-Uhrwerk auf Aufnahme ','Weule movement in photo ')+c.number
 photo.hidden=true
 text('photoHelp',help)
 photo.onload=()=>{
  if(photoSite===site&&photo.naturalWidth===c.width&&photo.naturalHeight===c.height)photo.hidden=false
  else if(photoSite===site)text('photoHelp',t('Das Foto konnte nicht geladen werden.','The photo could not be loaded.'))
 }
 photo.onerror=()=>text('photoHelp',t('Das Foto konnte nicht geladen werden.','The photo could not be loaded.'))
 photo.src=new URL(c.source,location.href).href
 const dots:HTMLElement[]=[]
 for(const m of c.marks){
  for(const [tag,[x,y]]of [['i',m.onPhoto],['b',m.model]] as const){
   const el=document.createElement(tag)
   el.style.left=x/c.width*100+'%'
   el.style.top=y/c.height*100+'%'
   dots.push(el)
  }
 }
 $('measure').replaceChildren(...dots)
 const sorted=c.marks.map(m=>m.error).sort((a,b)=>a-b)
 const num=(v:number)=>v.toFixed(1).replace('.',de?',':'.')
 const mid=num((sorted[7]+sorted[8])/2),worst=num(sorted[15])
 text('errors',t('Bei 1.440 Pixeln Breite beträgt der Abstand im Median '+mid+' Pixel, im größten Fall '+worst+'.','At 1,440 pixels wide, the median gap is '+mid+' pixels. The largest is '+worst+'.'))
 scene.photograph(site).then(ok=>{if(ok&&photoSite===site)redraw()}).catch(()=>{ /* local shader remains available */ })
 reveal();langLinks();draw()
 if(opening&&!failed)slide.focus({preventScroll:true})
}
function langLinks(){
 for(const lng of ['de','en']){
  const out=new URL(location.href)
  out.searchParams.set('lang',lng)
  if(photoSite)out.searchParams.set('foto',photoSite)
  else if(ready)out.searchParams.delete('foto')
  if(ring)out.searchParams.set('rad','1')
  else if(ready)out.searchParams.delete('rad')
  if(ready){out.searchParams.set('blick',view);out.searchParams.set('uhr',String(hour));out.searchParams.set('s',s.toFixed(3));out.searchParams.set('tempo',String(rate))}
  setlink(lng,out.href)
 }
}
function status(){
 const end=!!run&&s>=run.total-.0005
 body.classList.toggle('playing',playing)
 body.classList.toggle('ended',end&&!playing)
 title('play',playing?t('Anhalten','Pause'):end?t('Noch einmal','Replay'):t('Abspielen','Play'))
 if(!playing)langLinks()
}
function pause(quiet=true){
 if(raf)cancelAnimationFrame(raf)
 raf=0;playing=false
 if(quiet)sound.silence()
 status()
}
function setTime(v:number){
 s=clamp(v,0,run.total)
 p=run.frame(s)
 range.value=String(s)
 const progress=s/run.total
 $('bar').style.transform='scaleX('+progress+')'
 $('bar').style.setProperty('--progress',String(progress))
 text('timer',time(s));text('count',two(p.steps))
 for(let i=0;i<marks.length;i++)marks[i].classList.toggle('past',p.steps>i)
 const exp=[t('Zeitraffer','Time-lapse'),t('Stundenschlag','Hour strike'),t('Aufzug','Winding'),t('Halt','At rest')][p.phase]
 text('phase',exp)
 range.setAttribute('aria-valuetext',time(s)+' · '+exp+' · '+p.steps+' / '+run.hits.length)
 const short=p.phase===0?t('Zeitraffer bis zur vollen Stunde','Time lapse before the hour'):p.phase===2?t('Aufzug im Zeitraffer','Winding in time lapse'):p.phase===3?t('Schlagwerk ruht','Striking train at rest'):t('Schlagfolge','Striking sequence')
 text('assumption',t('Modellversuch · ','Model test · ')+short)
 if(view==='kammer')text('guide',p.phase!==0?'':intro.kammer)
 if(view==='stift'&&hour===12)text('guide',p.phase===0?intro.stift:t('Hub des Hebels am Mittagsstift','Lift at the noon pin')+'  '+Math.abs(p.angles.S6).toFixed(2).replace('.',de?',':'.')+'°')
 if(view==='haken'&&(hour===21||hour===9))text('guide',t('Querstange A2','Crossbar A2')+'  '+p.angles.A2.toFixed(2).replace('.',de?',':'.')+'°   ·   '+t('Haken S5','Hook S5')+'  '+p.angles.S5.toFixed(2).replace('.',de?',':'.')+'°')
 if(view==='seil')text('guide',p.input>.0001?t('Wippe','Rocker')+'  '+p.rock.toFixed(2).replace('.',de?',':'.')+'°   ·   '+t('Querstange A2','Crossbar A2')+'  '+p.angles.A2.toFixed(2).replace('.',de?',':'.')+'°':intro.seil)
 if(ring){
  ring.announce(p.steps)
  const n=Math.abs(p.angles.scale+run.a[3]/13)
  text('assumption',t('Zählrad mit 156 Zähnen','Count wheel with 156 teeth'))
  text('guide',t('Das Zählrad dreht sich um ','The count wheel turns through ')+n.toFixed(2).replace('.',de?',':'.')+'°'+(p.steps===12?t(' · 12. Schlag',' · 12th strike'):''))
 }
 body.dataset.strikes=String(p.steps)
}
function setHour(h:number,v=0){
 hour=h;until=Infinity
 run=sequence(u,(h+12)%24)
 sounds=eventRow(u,run)
 range.max=String(run.total)
 sel('hour').value=String(h)
 marks=run.hits.map((a:number)=>{
  const mark=document.createElement('i');mark.style.left=100*a/run.total+'%'
  return mark
 })
 $('cuts').replaceChildren(...marks)
 text('total',' / '+two(run.hits.length))
 setTime(v);status()
}

function unavailable(reason?:unknown){
 if(failed)return
 failed=true;ready=false
 hideComparison()
 leaveRing()
 pause();expand(false)
 body.dataset.state='film'
 $('msg').hidden=true
 $('readout').hidden=true
 $('pin').hidden=true
 $('no3d').hidden=false
 text('no3d',t('Hier siehst du die zwölf Mittagsschläge als Film. Für die interaktive Ansicht braucht dein Browser WebGL 2.','You can watch the clock strike noon on film. The interactive view requires a browser with WebGL 2.'))
 surface.removeAttribute('tabindex')
 surface.removeAttribute('aria-describedby')
 surface.setAttribute('aria-label',t('Der Mittagsschlag im Film','Noon on film'))
 if(reason)console.warn('Uhr / 3D',reason)
 try{scene?.dispose()}catch{}
 scene=undefined
 const file='Mittag'+(innerWidth<900?'-mobil':'')+'.mp4'
 film.hidden=false
 film.controls=true
 film.src=new URL(file,base).href
 film.preload='metadata'
 film.addEventListener('error',()=>{
  const a=document.createElement('a')
  a.href=new URL('Mittag.mp4',base).href
  a.textContent=t('Film öffnen','Open film')
  $('no3d').append(' ',a)
 },{once:true})
}
const isSmall=()=>matchMedia('(pointer:coarse)').matches||innerWidth<800
let quality=1,drawRequest=0
function fit(){
 if(!scene||failed)return
 const b=canvas.getBoundingClientRect()
 if(b.width<1||b.height<1)return
 const ratio=isSmall()?devicePixelRatio||1:Math.max(devicePixelRatio||1,1.58)
 const factor=quality*Math.min(ratio,(isSmall()?1560:2200)/Math.max(b.width,b.height),Math.sqrt(2764800/(b.width*b.height)))
 const w=Math.round(b.width*factor),h=Math.round(b.height*factor)
 if(lastWidth!==w||lastHeight!==h){
  lastWidth=w;lastHeight=h;scene.resize(w,h)
 }
 if(photoSite)return
 if(ring)scene.view(0,0,2.05,-.094,1.22)
 else scene.view(yaw,tilt,zoom,panX,panY)
}
function draw(){
 if(!ready||!scene||failed||updating)return
 try{
  fit()
  if(photoSite){reveal();scene.survey(photoSite);return}
  scene.render(p)
  ring?.render(p)
 }catch(e){unavailable(e)}
}
function redraw(){
 if(drawRequest)return
 drawRequest=requestAnimationFrame(()=>{drawRequest=0;draw()})
}
function deselect(){
 if(activePin!==-1){
  activePin=-1;scene?.select()
  $('pin').hidden=true;$('readout').hidden=true
  redraw()
 }
}
function expand(value:boolean){
 body.classList.toggle('expanded',value)
 button('full').setAttribute('aria-pressed',String(value))
 title('full',value?t('Großansicht schließen','Close expanded view'):t('Großansicht','Expand'))
 if(value)deselect()
 redraw()
}
function adjust(next=zoom,x=0,y=0){
 const k=clamp(next,1,4.6)
 panX=clamp((panX+x)*(k/zoom)-x,1-k,k-1)
 panY=clamp((panY+y)*(k/zoom)-y,1-k,k-1)
 zoom=k
 surface.classList.toggle('magnified',k>1)
 button('zoomin').disabled=k>=4.6
 button('zoomout').disabled=k<=1
 $('pin').hidden=true
 redraw()
}
function reset(){
 yaw=tilt=panX=panY=0
 deselect()
 adjust(1)
}
function pick(x:number,y:number){
 if(!scene||!ready||updating||failed)return
 pause()
 try{
  const i=scene.pick(x,y)
  deselect()
  if(i<0||!plan.items[i])return
  const wasBig=body.classList.contains('expanded')
  if(wasBig)expand(false)
  const pin=$('pin')
  pin.hidden=wasBig
  pin.style.left=x*100+'%';pin.style.top=y*100+'%'
  scene.select(i);activePin=i
  info(i);redraw()
 }catch(e){unavailable(e)}
}
function seek(v:number){
 if(!ready)return
 leaveRing()
 pause();until=Infinity
 deselect()
 setTime(v)
 status()
 redraw()
}
let spent=0,fpsFrom=0
function frame(now:number){
 raf=0
 if(!playing||!ready||!scene||updating)return
 if(!baseTime){baseTime=fpsFrom=now;spent=0}
 const v=position+(now-baseTime)*.001*rate
 const prev=p
 setTime(Math.min(v,until))
 draw()
 if(!playing||failed)return
 if(sound.running){
  sound.advance(sounds,prev.second,s,rate)
 }
 if(s>=until||s>=run.total){until=Infinity;pause(false);return}
 // Recover responsiveness during sustained playback on slower GPUs.
 if(++spent>5&&now-fpsFrom>1800){
  if(1000*spent/(now-fpsFrom)<18&&quality>.7){quality*=.83}
  spent=0;fpsFrom=now
 }
 raf=requestAnimationFrame(frame)
}
function play(){
 if(!ready||updating||failed||playing)return
 leaveRing()
 deselect()
 if(s>=run.total-.0005)setTime(0)
 position=s;baseTime=0
 playing=true
 status()
 sound.start()
 raf=requestAnimationFrame(frame)
}
const toggle=()=>playing?pause():play()
function paintViews(){
 for(const b of active)b.setAttribute('aria-pressed',String(b.dataset.go===(view==='seil'?'innen':view)))
 button('reverse').hidden=view!=='innen'&&view!=='seil'
 text('reverse',view==='innen'?t('Seil um 9 Uhr','Cable at 9 am'):t('Zum Getriebe','Back to gears'))
 text('guide',view==='kammer'&&p.phase?'':intro[view])
}
let resume=false
async function switchTo(key:string,action?:[number,number,number,number],manual=false){
 if(!ready||!scene||!Object.hasOwn(plan.plates,key))return
 hideComparison()
 leaveRing()
 const id=++epoch
 resume=!action&&(playing||updating&&resume)
 pause();deselect()
 updating=true
 $('msg').hidden=false;text('percent','')
 sel('hour').disabled=true
 stage.setAttribute('aria-busy','true')
 try{
  const ok=await scene.camera(key)
  if(id!==epoch||failed||!ok)return
  view=key
  if(action){
   const [chosen,v,to,slow]=action
   setHour(chosen,v)
   if(slow&&to>v){
    until=to;rate=slow;sel('speed').value=String(rate)
    resume=true
   }
  }
  sel('hour').disabled=false
  reset();paintViews();setTime(s)
  updating=false
  $('msg').hidden=true
  stage.removeAttribute('aria-busy')
  draw()
  status()
  if(manual)enterRing()
  else if(resume&&!document.hidden)play()
 }catch(e){if(id===epoch)unavailable(e)}
}
function controls(){
 button('inspect').onclick=()=>{
  compare('rechts')
  if(photoSite)stage.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})
 }
 button('backMotion').onclick=()=>{
  hideComparison();draw();button('inspect').focus({preventScroll:true})
  stage.scrollIntoView({block:'nearest',behavior:'auto'})
 }
 button('pins').onclick=()=>landmarks($('measure').hidden)
 slide.oninput=reveal
 $('numbers').onclick=()=>{$<HTMLDetailsElement>('bildfolge').open=true}
 for(const el of all('[data-site]'))el.onclick=()=>compare(el.dataset.site as Site)
 button('takeWheel').onclick=()=>{
  stage.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})
  switchTo('raeder',[12,run.lead,0,0],true)
 }
 button('returnToRoom').onclick=()=>{
  surface.focus({preventScroll:true})
  switchTo('kammer')
 }
 button('reverse').onclick=()=>{
  if(updating||failed||photoSite)return
  if(view==='seil')switchTo('innen')
  else if(view==='innen')switchTo('seil',[9,21.73,22.94,.1])
 }
 for(const b of active)b.onclick=()=>switchTo(b.dataset.go!)
 for(const b of focal)b.onclick=()=>{
  const k=b.dataset.view!,h=Number(b.dataset.hour),v=Number(b.dataset.at)
  stage.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})
  surface.focus({preventScroll:true})
  switchTo(k,[h,v,Number(b.dataset.stop),Number(b.dataset.rate)])
 }
 const choose=sel('hour')
 choose.onchange=()=>{
  if(updating)return
  leaveRing()
  const go=playing
  pause();deselect();setHour(Number(choose.value));paintViews();setTime(s);redraw()
  if(go)play()
 }
 sel('speed').onchange=()=>{
  position=s;baseTime=0
  rate=Number(sel('speed').value);until=Infinity
  langLinks()
 }
 $<HTMLButtonElement>('sound').onclick=async()=>{
  if(sound.running)sound.disable()
  else try{await sound.enable()}catch{
   title('sound',t('Ton ist nicht verfügbar','Audio is unavailable'))
   button('sound').disabled=true;return
  }
  $('sound').setAttribute('aria-pressed',String(sound.running))
  title('sound',sound.running?t('Ton ausschalten','Mute'):t('Ton einschalten','Unmute'))
 }
 button('play').onclick=toggle
 button('rewind').onclick=()=>seek(0)
 button('prev').onclick=()=>seek(s-1/30)
 button('next').onclick=()=>seek(s+1/30)
 button('zoomin').onclick=()=>adjust(zoom*1.35)
 button('zoomout').onclick=()=>adjust(zoom/1.35)
 button('reset').onclick=reset
 button('full').onclick=()=>expand(!body.classList.contains('expanded'))
 button('close').onclick=()=>{deselect();surface.focus({preventScroll:true})}
 range.addEventListener('pointerdown',()=>pause())
 range.oninput=()=>seek(Number(range.value))
 for(const a of all('.langs a')){
  a.addEventListener('click',langLinks)
  a.addEventListener('pointerdown',langLinks)
  a.addEventListener('focus',langLinks)
 }
 window.addEventListener('keydown',e=>{
  if(failed||!ready||updating||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
  const el=e.target as HTMLElement
  if(e.key==='Escape'){
   if(photoSite){button('backMotion').click();return}
   if(ring){button('returnToRoom').click();return}
   if(body.classList.contains('expanded'))expand(false)
   else deselect()
   return
  }
  if(photoSite)return
  if(el.closest('button,select,a,summary,video,textarea,[contenteditable=true]'))return
  if(ring&&el.id!=='seek'&&e.key!==' '&&e.key!=='k')return
  if(!stage.contains(el)&&stage.getBoundingClientRect().bottom<0)return
  const k=e.key
  if(k===' '||k==='k')toggle()
  else if(k==='ArrowLeft'||k==='ArrowRight')seek(s+(k==='ArrowRight'?1:-1)*(e.shiftKey?1:1/30))
  else if(k==='Home'&&stage.contains(el))seek(0)
  else if(k==='End'&&stage.contains(el))seek(run.total)
  else if(k==='+'||k==='=')adjust(zoom*1.22)
  else if(k==='-')adjust(zoom/1.22)
  else if(k==='0')reset()
  else if(k==='f')expand(!body.classList.contains('expanded'))
  else return
  e.preventDefault()
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden){resume=false;pause()}})
 window.addEventListener('pagehide',()=>{resume=false;pause()})
 reduced.addEventListener('change',()=>{if(reduced.matches)pause()})
 document.querySelectorAll<HTMLButtonElement|HTMLInputElement|HTMLSelectElement>('button[disabled],input[disabled],select[disabled]').forEach(x=>x.disabled=false)
 gestures()
 new ResizeObserver(redraw).observe(surface)
}

function gestures(){
 type Point={x:number,y:number}
 const dot=(e:PointerEvent):Point=>({x:e.clientX,y:e.clientY})
 const pts=new Map<number,Point>()
 let tap:Point={x:0,y:0},moved=false,travel=0
 const distance=()=>{
  const [a,b]=Array.from(pts.values())
  return Math.hypot(a.x-b.x,a.y-b.y)
 }
 const local=(x:number,y:number)=>{
  const box=canvas.getBoundingClientRect()
  return [(x-box.left)/box.width,(y-box.top)/box.height]
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0||updating||photoSite||pts.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  pts.set(e.pointerId,dot(e))
  if(pts.size===1){tap=dot(e);moved=false}
  else {moved=true;travel=distance()}
  surface.classList.add('drag')
 }
 canvas.onpointermove=e=>{
  const prev=pts.get(e.pointerId)
  if(!prev||updating)return
  if(!moved&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<5)return
  moved=true
  pts.set(e.pointerId,dot(e))
  if(pts.size===2){
   const [a,b]=Array.from(pts.values()),d=distance(),[cx,cy]=local((a.x+b.x)/2,(a.y+b.y)/2)
   if(d>2&&travel>2)adjust(zoom*d/travel,2*cx-1,1-2*cy)
   travel=d
   return
  }
  const dx=(e.clientX-prev.x)/canvas.clientWidth,dy=(e.clientY-prev.y)/canvas.clientHeight
  $('pin').hidden=true
  if(zoom>1&&!e.shiftKey){
   panX=clamp(panX-dx*2,1-zoom,zoom-1)
   panY=clamp(panY+dy*2,1-zoom,zoom-1)
  }else{
   const radius=view==='kammer'?.09:(view==='innen'||view==='seil')?.218:.126
   yaw=clamp(yaw-(view==='kammer'?.39:.49)*dx,-radius,radius)
   tilt=clamp(tilt-.32*dy,-.074,.074)
  }
  redraw()
 }
 const up=(e:PointerEvent)=>{
  if(!pts.delete(e.pointerId))return
  if(pts.size===0)surface.classList.remove('drag')
  if(!moved&&e.type==='pointerup'){
   const [x,y]=local(e.clientX,e.clientY)
   pick(x,y)
  }
 }
 canvas.onpointerup=up;canvas.onpointercancel=up;canvas.onlostpointercapture=up
 canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||!body.classList.contains('expanded')&&zoom===1&&!e.shiftKey)return
  const [x,y]=local(e.clientX,e.clientY)
  e.preventDefault()
  adjust(zoom*Math.exp(-clamp(e.deltaY,-150,150)*.002),2*x-1,1-2*y)
 },{passive:false})
}
function openNotes(){
 const id=location.hash.slice(1)
 if(['rechnung','hilfe','bildfolge','pruefpunkte'].includes(id)){
  const note=$<HTMLDetailsElement>(id)
  note.open=true
  requestAnimationFrame(()=>note.scrollIntoView({block:'start'}))
 }
}
addEventListener('hashchange',openNotes)
async function start(){
 openNotes()
 langLinks()
 if(!window.WebGL2RenderingContext||args.has('film')){unavailable();return}
 const data=async(n:string)=>{
  const r=await fetch(new URL(n,base))
  if(!r.ok)throw Error(n)
  return r.json()
 }
 try{
  [plan,u]=await Promise.all([data('Ansichten.json'),data('Uhr29.json')])
  if(plan.items.length!==2624)throw Error('Wrong object index')
  plan.items.forEach((v,i)=>identify(i,v[2],v[3]))
  scene=new Werk(canvas,plan,u,base)
  canvas.addEventListener('webglcontextlost',()=>unavailable('context lost'))
  await scene.build(v=>text('percent',Math.floor(87*v)+' %'))
  const survey=args.get('foto')
  const photoView=survey==='links'||survey==='rechts'
  const manual=!photoView&&args.get('rad')==='1'
  const opt=manual?'raeder':args.get('blick')||'kammer'
  view=Object.hasOwn(plan.plates,opt)?opt:'kammer'
  const h=manual?12:Number(args.get('uhr')??'12')
  const s0=Number(args.get('s')??'0')
  const selectedRate=Number(args.get('tempo'))
  rate=[.1,.25,.5,1,2].includes(selectedRate)?selectedRate:1
  sel('speed').value=String(rate)
  sel('hour').replaceChildren(...Array.from({length:24},(_,i)=>new Option(two(i)+':00',String(i))))
  setHour(Number.isInteger(h)&&h>=0&&h<24?h:12,Number.isFinite(s0)?s0:0)
  paintViews();setTime(s)
  text('percent','90 %')
  fit()
  await scene.camera(view)
  if(failed)return
  debug=Number(args.get('diagnose'))
  if([1,2,3].includes(debug))scene.setMode(debug)
  ready=true
  draw()
  if(failed)return
  controls()
  reset()
  $('msg').hidden=true
  body.dataset.state='3d'
  if(!photoView&&!manual)openNotes()
  if(args.has('pruefen')){
   // Use exactly the live mapping. The inspection output contains no mutable scene state.
   const labels=Object.freeze(plan.items.map((row,i)=>captionKey(i,row[2],row[3])))
   const names=Object.freeze(plan.items.map((row,i)=>identify(i,row[2],row[3])[de?0:1]))
   Object.defineProperty(window,'__beschriftung',{value:Object.freeze({labels,names})})
   Object.defineProperty(window,'__werk',{get:()=>({
    ...(scene?.stats??{}),s,playing,rate,view,hour,zoom,yaw,tilt,panX,panY,
    photo:photoSite,ring:!!ring,duration:run.total,marks:run.hits,selected:activePin,steps:p.steps,phase:p.phase,
    angles:p.angles,offsets:p.offsets,audio:sound.running,rock:p.rock,input:p.input,actual:p.actual,bend:p.bend?.v??null
   })})
  }
  status()
  if(photoView)compare(survey)
  else if(manual)enterRing(Number.isFinite(s0)&&args.has('s')?s0:run.lead)
  else if(!args.has('s')&&!args.has('halt')&&!reduced.matches&&!document.hidden&&!location.hash&&!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)play()
 }catch(e){unavailable(e)}
}
start()
