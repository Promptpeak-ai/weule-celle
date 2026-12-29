// Inspect the existing trajectory with the count wheel, without applying a
// torque or reversing the striking train. An indicated angle selects the
// unique scene time between the first motion and arrest of drum III.
import {Vector3,PerspectiveCamera} from 'three'
import {sequence,clamp,timeAt,rad} from './bewegung.mjs'
type Run=ReturnType<typeof sequence>
const $=(id:string)=>document.getElementById(id)!
const initial=117.68
const arcRadius=46.15
const ns='http://www.w3.org/2000/svg'
const svg=(kind:string,props:Record<string,string>)=>{
 const e=document.createElementNS(ns,kind)
 for(const k in props)e.setAttribute(k,props[k])
 return e
}
export class CountRing{
 private face:Vector3
 private ax:Vector3
 private ay:Vector3
 private normal:Vector3
 private knob=$('gem')
 private root=$('trace')
 private area=$('hand')
 private dots:Element[]=[]
 private touch=-1
 private bias=0
 private stride=0
 private scale:number
 private total:number
 private clean=()=>{}
 private hour:string
 private bounds!:DOMRect
 private marks:number[]
 private view=''
 private lastAngle=initial
 constructor(readonly u:any,readonly run:Run,readonly camera:PerspectiveCamera,private jump:(at:number)=>void){
  const axis=u.axes.scale
  this.normal=new Vector3(...axis.z)
  // Measured front face of the 156-tooth scale, item 1000 in the GLB.
  this.face=new Vector3(...axis.o).addScaledVector(this.normal,145.220618)
  this.ax=new Vector3(...u.matrix[0])
  this.ay=new Vector3(...u.matrix[1])
  this.scale=run.frame(run.lead).angles.scale
  this.total=this.scale-run.frame(run.lead+run.stroke).angles.scale
  this.hour=document.documentElement.lang==='de'?'Schläge':'strikes'
  if(run.h!==12||this.total<55||this.total>56)throw Error('noon')
  this.marks=run.hits.map((v:number)=>initial+run.frame(v).angles.scale-this.scale)
  this.area.hidden=false
  this.area.setAttribute('aria-valuemax',String(run.hits.length))
  let origin=[0,0],drag=false
  const down=(e:PointerEvent)=>{
   if(this.touch>=0||e.button!==0||!this.bounds)return
   const alpha=this.finger(e)
   if(alpha==null||alpha>initial+18||alpha<initial-this.total-18)return
   origin=[e.clientX,e.clientY];drag=false
   this.touch=e.pointerId
   this.area.setPointerCapture(e.pointerId)
   this.area.focus({preventScroll:true})
   this.area.classList.add('pulled')
   // The centre of a fingertip may not quite coincide with the marker.
   const offset=alpha-this.lastAngle
   const close=e.composedPath().includes(this.knob)||Math.abs(offset)<2.1
   this.bias=close&&Math.abs(offset)<12?offset:0
   if(!close)this.walk(alpha)
   e.preventDefault()
  }
  const move=(e:PointerEvent)=>{
   if(this.touch!==e.pointerId)return
   if(Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>3)drag=true
   const a=this.finger(e)
   if(a!=null&&drag)this.walk(a-this.bias)
   e.preventDefault()
  }
  const up=(e:PointerEvent)=>{
   if(e.pointerId!==this.touch)return
   this.area.classList.remove('pulled')
   this.touch=-1
   const a=this.finger(e)
   if(a==null||e.type!=='pointerup')return
   const angle=drag?a-this.bias:a
   const nearest=this.marks.findIndex(x=>Math.abs(x-angle)<(drag?.48:2.26))
   // A tap on a graduation lands on the very same strike as ArrowRight.
   // Keep the stop at the physical end of travel when dragging past it.
   if(drag&&angle<=initial-this.total-.18)this.walk(angle)
   else if(nearest>=0)this.jump(this.run.hits[nearest]+.00001)
   else this.walk(angle)
  }
  const key=(e:KeyboardEvent)=>{
   const right=['ArrowRight','ArrowUp'].includes(e.key)
   const left=['ArrowLeft','ArrowDown'].includes(e.key)
   const {run}=this
   if(right||left){
    // Use the exact release times, plus ten microseconds to select
    // the closed side of each floating-point threshold.
    const dest=clamp(this.stride+(right?1:-1),0,run.hits.length)
    this.jump(dest?run.hits[dest-1]+.00001:run.lead)
   }
   else if(e.key==='Home')this.jump(run.lead)
   else if(e.key==='End')this.jump(run.lead+run.stroke)
   else return
   e.preventDefault()
   e.stopPropagation()
  }
  this.area.onkeydown=key
  this.area.onpointerdown=down;this.area.onpointermove=move
  this.area.onpointerup=up;this.area.onlostpointercapture=up;this.area.onpointercancel=up
  this.clean=()=>{
   if(this.touch!==-1&&this.area.hasPointerCapture(this.touch))this.area.releasePointerCapture(this.touch)
   this.area.onpointerdown=this.area.onpointermove=this.area.onpointerup=null
   this.area.onpointercancel=this.area.onlostpointercapture=this.area.onkeydown=null
   this.area.classList.remove('pulled')
   this.root.replaceChildren()
   this.area.hidden=true
  }
 }
 remove(){this.clean()}
 private walk(angle:number){
  const d=clamp(initial-angle,0,this.total),a=this.run.a
  const at=d<1e-6?this.run.lead:d>this.total-1e-6?this.run.lead+this.run.stroke:this.run.at(timeAt(this.u,a,a[3]+d*13))
  this.jump(at)
 }
 private finger(e:PointerEvent){
  const b=this.area.getBoundingClientRect()
  const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
  const eye=this.camera.position
  const ray=new Vector3(2*x-1,1-2*y,.5).unproject(this.camera).sub(eye)
  const k=this.face.clone().sub(eye).dot(this.normal)/ray.dot(this.normal)
  if(!Number.isFinite(k)||k<=0)return null
  const pt=ray.multiplyScalar(k).add(eye).sub(this.face)
  if(pt.lengthSq()<12**2)return null
  const degrees=Math.atan2(pt.dot(this.ay),pt.dot(this.ax))/rad
  return degrees< -90?degrees+360:degrees
 }
 private xy(a:number,r=arcRadius){
  const v=this.face.clone().addScaledVector(this.ax,r*Math.cos(a*rad)).addScaledVector(this.ay,r*Math.sin(a*rad)).project(this.camera)
  return [this.bounds.width*(v.x+1)/2,this.bounds.height*(1-v.y)/2]
 }
 announce(steps:number){
  this.stride=steps
  this.area.setAttribute('aria-valuenow',String(this.stride))
  this.area.setAttribute('aria-valuetext',this.stride+' / 12 '+this.hour)
 }
 render(p:{angles:Record<string,number>,steps:number}){
  const b=this.area.getBoundingClientRect()
  if(b.width<2||b.height<2)return
  const key=[b.width,b.height,this.camera.projectionMatrix.elements[0],this.camera.projectionMatrix.elements[8]].join('/')
  if(key!==this.view){
   this.view=key
   this.bounds=b
   this.root.setAttribute('viewBox','0 0 '+b.width+' '+b.height)
   this.root.replaceChildren()
   let d=''
   for(let j=0;j<=96;j++){
    const [x,y]=this.xy(initial-this.total*j/96)
    d+=(j?'L':'M')+x+' '+y
   }
   for(const kind of ['edge','line'])this.root.append(svg('path',{class:kind,d}))
   this.dots=this.marks.map((a,i)=>{
    const [x,y]=this.xy(a),[xx,yy]=this.xy(a,(i+1)%3?47.45:48.64)
    const p=svg('path',{d:'M'+x+' '+y+' L'+xx+' '+yy})
    this.root.append(p);return p
   })
  }
  const angle=this.lastAngle=initial+p.angles.scale-this.scale
  const [x,y]=this.xy(angle)
  this.knob.style.left=x+'px'
  this.knob.style.top=y+'px'
  this.stride=p.steps
  for(const [i,dot]of this.dots.entries())dot.classList.toggle('hit',i<this.stride)
 }
}
