/* A clock in Neuenhäusen. Numeric rotations, translations and winding at
 * the vertex, with an independent 3D visibility pass per lighting probe. */
import {
 BufferAttribute,BufferGeometry,DataTexture,DepthTexture,FramebufferTexture,DoubleSide,GLSL3,LinearMipmapLinearFilter,RepeatWrapping,
 LinearFilter,Matrix3,Matrix4,Mesh,NearestFilter,NoBlending,OrthographicCamera,PerspectiveCamera,
 PlaneGeometry,Scene,ShaderMaterial,Texture,TextureLoader,UnsignedIntType,
 Vector2,Vector3,Vector4,WebGLRenderer,WebGLRenderTarget
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {vertex,idFrag,lightFrag,backFrag,backVertex} from './licht29.ts'
import {cameraAt,CameraData,Site,stillVertex,stillLight,optics} from './fotoglas.ts'
import {rad,spin,clamp} from './bewegung.mjs'

type V3=[number,number,number]
type Axis={o:V3,z:V3}
export type Clock={axes:Record<string,Axis>,matrix:V3[],origin:V3,spool:{pitch:number}}
type Pose={angles:Record<string,number>,offsets:Record<string,V3>,n:number,second:number,bend?:{v:V3,centre:number,end:number}|null}
type Probe={w:number,h:number,matrix:number[][],proj:number[][],room:string}
type Plate=Probe&{focus:V3,sides:Probe[],metal:(Probe&{group:string[]})[]}
type Part=[number,number,string,string]  // vertex count, face count, group, detail key
export type Delivery={mesh:string,parts:number,n:number,faces:number,plates:Record<string,Plate>,items:Part[],cut:Record<string,number[]>,sha:string,metal:number[][],motes:number[],survey:Record<Site,CameraData>}
type Slice={fixed:BufferGeometry,animated:BufferGeometry,t:number}
const mat=(q:number[][])=>new Matrix4().fromArray(q.flat()).transpose()
const cal=(q:Probe)=>{
 const eye=new PerspectiveCamera()
 eye.matrixAutoUpdate=false;eye.matrix.copy(mat(q.matrix))
 eye.projectionMatrix.copy(mat(q.proj))
 eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
 eye.updateMatrixWorld(true)
 return eye
}
const makeTarget=(w:number,h:number,depth=false)=>{
 const o=new WebGLRenderTarget(w,h,{magFilter:NearestFilter,minFilter:NearestFilter,stencilBuffer:false,depthBuffer:true})
 if(depth)o.depthTexture=new DepthTexture(w,h,UnsignedIntType)
 return o
}
const decode=(src:string)=>new TextureLoader().loadAsync(src).then(t=>{
 t.generateMipmaps=false
 t.minFilter=t.magFilter=LinearFilter
 return t
})
const uni=(values:any)=>Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
const material=(v:string,f:string,uniforms:any,colors=true)=>new ShaderMaterial({
 glslVersion:GLSL3,side:DoubleSide,vertexShader:v,fragmentShader:f,vertexColors:colors,
 blending:NoBlending,uniforms
})
function aim(place:Axis,a:number,d:V3|undefined,matrix:Matrix4){
 const {o,z}=place
 const shift=spin(o,z,a)
 matrix.makeRotationAxis(new Vector3(...z),a*rad)
 for(let i=0;i<3;i++)matrix.elements[12+i]=o[i]+(d?.[i]??0)-shift[i]
}
function select(items:Part[],geom:BufferGeometry,show:number[]|null):Slice {
 const src=geom.getIndex()!.array
 const use=show?new Set(show):null,net=[0,0]
 for(let i=0;i<items.length;i++){
   const [,n,k,kind]=items[i]
   if(!use||use.has(i))net[k||kind==='32'?1:0]+=n*3
 }
 const prev=[0,0],idx=net.map(n=>new Uint32Array(n))
 let start=0
 for(let i=0;i<items.length;i++){
   const [,n,k,kind]=items[i],j=k||kind==='32'?1:0
   if(!use||use.has(i)){idx[j].set(src.subarray(start,start+n*3),prev[j]);prev[j]+=n*3}
   start+=n*3
 }
 if(src.length!==start||!net[1])throw Error('part table')
 function group(arr:Uint32Array){
   const g=new BufferGeometry()
   for(const name in geom.attributes)g.setAttribute(name,geom.getAttribute(name))
   g.setIndex(new BufferAttribute(arr,1))
   return g
 }
 // Picking draws the same two ranges into one pixel, using a single
 // depth buffer. Do not retain a second 38 MB copy of their indices.
 return {fixed:group(idx[0]),animated:group(idx[1]),t:(net[0]+net[1])/3}
}
const dark=0x110e0b
function surfaceNoise(){
 // Seamless tiling seeds. Mipped to keep the fine lathe marks stable.
 const n=512,a=new Uint8Array(4*n*n)
 let seed=127021
 for(let i=0;i<a.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)|0
  a[i]=seed>>>24
 }
 const t=new DataTexture(a,n,n)
 t.generateMipmaps=true;t.wrapS=t.wrapT=RepeatWrapping;t.minFilter=LinearMipmapLinearFilter
 t.magFilter=LinearFilter;t.needsUpdate=true
 return t
}
export class Werk {
 readonly renderer:WebGLRenderer
 readonly eye=new PerspectiveCamera()
 readonly spot=new OrthographicCamera(-212,212,212,-212,1.,1441.)
 readonly mesh=new Mesh()
 readonly draw=new Scene()
 readonly fill=new Scene()
 readonly screen=new OrthographicCamera(-1,1,1,-1,0,1)
 readonly us:any
 readonly color:ShaderMaterial
 readonly stationary:ShaderMaterial
 readonly depth:ShaderMaterial
 readonly back:ShaderMaterial
 readonly clean:ShaderMaterial
 readonly lens:ShaderMaterial
 private stamps:FramebufferTexture[]=[]
 readonly grain=surfaceNoise()
 private town?:Texture
 readonly skylight=makeTarget(1,1,true)

 readonly cached=makeTarget(1,1,true)
 readonly tap=makeTarget(1,1)
 readonly sunlight=makeTarget(1,1,true)
 private light?:Texture[]
 private whole!:Slice
 private slices:Record<string,Slice>={}
 private slice!:Slice
 private opt!:Plate
 private source=new PerspectiveCamera()
 private focus=new Vector3()
 private filter=0
 private bad=''
 private mark=-1
 private stamp=''
 private serial=0
 private count=0
 private uploads=0
 private limited=matchMedia('(pointer:coarse)').matches
 readonly keys:string[]
 private keysB:Matrix4[]
 private attached=''
 private diagnostic=0
 private fitted=false
 private lastPose?:Pose
 private sun=true
 constructor(readonly canvas:HTMLCanvasElement,readonly plan:Delivery,readonly clock:Clock,readonly root:URL){
  if(plan.items.length!==plan.parts||Object.keys(clock.axes).length!==32)throw Error('clock format')
  this.keys=Object.keys(clock.axes)
  this.keysB=Array.from({length:33},()=>new Matrix4())
  const r=this.renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',
    failIfMajorPerformanceCaveat:false,preserveDrawingBuffer:false})
  r.debug.onShaderError=(gl,p,vs,fs)=>{
   this.bad=[gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs),gl.getProgramInfoLog(p)].join(' ')
   console.error(this.bad)
  }
  r.autoClear=false;r.setClearColor(dark,0)
  const serial=this.keys.indexOf('cord')+1
  if(serial===0)throw Error('cable')
  this.us=uni({bones:this.keysB,cableIndex:serial,pitch:clock.spool.pitch,payout:0,bend:new Vector3(),span:new Vector2(),
   centre:new Vector3(...clock.origin),local:new Matrix3().fromArray(clock.matrix.flat()),posed:false,
   debugMode:0,mark:-1,traceWheels:new Vector4(-1,-1,-1,-1),lightVP:new Matrix4(),sideVP:new Matrix4(),
   cleanPlate:null,deep:null,record:0,
   readOne:null,readTwo:null,readThree:null,
   warmOne:null,warmTwo:null,warmThree:null,materialVP:new Matrix4(),physicalSize:new Vector2(),
   sideMap:null,sideImg:null,size:new Vector2(),sideSize:new Vector2(),hasSide:false,
   edgeMap:null,edgeImg:null,edgeVP:new Matrix4(),
   topMap:null,topImg:null,topVP:new Matrix4(),
   floorMap:null,floorImg:null,floorVP:new Matrix4(),elevation:new Vector2(),
   axes:[new Vector4(),...this.keys.map(k=>new Vector4(...clock.axes[k].o,0))],
   matter:plan.metal.map(m=>new Vector2(m[0],m[1])),dustFirst:plan.motes[0],sec:0,inside:false,
   seeds:this.grain,town:null,roof:this.skylight.depthTexture,
   finishMap:null,useFinish:false,lensCentre:new Vector3(),lensRadial:new Vector3(),
   zMap:this.cached.depthTexture,viewMap:this.cached.texture,invView:new Matrix4(),
   shade:this.sunlight.depthTexture,shadowOn:1,sunVP:new Matrix4()})
  this.color=material(vertex,lightFrag,this.us)
  this.stationary=material(vertex,'#define FIXED\n'+lightFrag,this.us)
  this.depth=material(vertex,idFrag,this.us)
  this.clean=material(stillVertex,stillLight,this.us)
  this.lens=material(backVertex,optics,this.us,false)
  this.back=material(backVertex,backFrag,this.us,false)
  const box=new Mesh(new PlaneGeometry(2,2),this.back);box.frustumCulled=false;this.fill.add(box)
  this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;this.draw.add(this.mesh)
  const target=new Vector3(-80,10,-16)
  this.spot.position.copy(target).add(new Vector3(-508,248,610))
  this.spot.lookAt(target);this.spot.updateMatrixWorld()
  this.us.sunVP.value.multiplyMatrices(this.spot.projectionMatrix,this.spot.matrixWorldInverse)
  const d=this.limited?1024:1792
  this.sunlight.setSize(d,d);this.skylight.setSize(d,d)
 }
 async build(progress?:(v:number)=>void){
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(new URL(this.plan.mesh,this.root).href,e=>progress?.(e.total?e.loaded/e.total:0))
  const m=gltf.scene.children[0]
  if(!(m instanceof Mesh)||gltf.scene.children.length!==1)throw Error('single mesh required')
  const g=m.geometry
  m.material.dispose()
  const n=this.plan.n
  if(g.index.count!==3*this.plan.faces||['position','_id','color'].some(key=>g.getAttribute(key).count!==n))throw Error('GLB / topology')
  // 0 is static, 1..32 are rigid axes, 33..2233 identify stations
  // on the cable. The angular payout is evaluated at full precision.
  const a=new Uint16Array(n),id=g.getAttribute('_id')
  let i=0,j=0
  for(const [count,,key]of this.plan.items){
   if(id.getX(i)!==j||id.getX(i+count-1)!==j)throw Error('GLB / indexing')
   const group=key?1+this.keys.indexOf(key):0
   if(key&&!group)throw Error('GLB / missing axis')
   if(key==='cord'&&count!==2201*12)throw Error('GLB / cable')
   if(group)for(let k=0;k<count;k++){
    a[i+k]=key==='cord'?33+Math.floor(k/12):group
   }
   i+=count;j++
  }
  if(i!==n)throw Error('GLB / vertices')
  g.setAttribute('joint',new BufferAttribute(a,1))
  this.whole=select(this.plan.items,g,null)
  for(const k in this.plan.cut)this.slices[k]=select(this.plan.items,g,this.plan.cut[k])
 }
 resize(w:number,h:number){
  this.renderer.setSize(w,h,false)
  this.cached.setSize(w,h)
  this.fitted=false
 }
 private pass(g:BufferGeometry,c:PerspectiveCamera|OrthographicCamera,material:ShaderMaterial,out:WebGLRenderTarget|null,clear=true){
  this.renderer.setRenderTarget(out)
  if(out&&clear)this.renderer.clear()
  if(g.index!.count>0){
   this.mesh.geometry=g;this.mesh.material=material;this.renderer.render(this.draw,c)
  }
 }
 async camera(name:string){
  const k=++this.serial,q=this.plan.plates[name]
  if(!q)throw Error('lens')
  if(name===this.attached)return true
  const get=(p:string)=>decode(new URL(p,this.root).href)
  if(name==='kammer'&&!this.town){
   const town=await new TextureLoader().loadAsync(new URL('Daecher.webp',this.root).href)
   if(k!==this.serial){town.dispose();return false}
   this.town=town;this.us.town.value=town
  }
  const photos=[...q.metal,q,...q.sides]
  if(q.metal.length!==3)throw Error('shaft map')
  const pack=await Promise.all(photos.map(a=>get(a.room)))
  if(k!==this.serial){pack.forEach(e=>e.dispose());return false}
  for(let i=0;i<photos.length;i++)if(pack[i].image.width!==photos[i].w||pack[i].image.height!==photos[i].h)throw Error('lens resolution')
  const [one,two,three,base,...edges]=pack
  const s=this.source=cal(q),u=this.us
  this.focus.set(...q.focus)
  this.opt=q
  this.slice=this.slices[name]??this.whole
  // Depth testing is needed only during the probe pass. Store its
  // packed ID + distance texture, never eight extra depth buffers.
  for(const stamp of this.stamps)stamp.dispose()
  this.stamps=[]
  const scratch=makeTarget(1,1)
  const record=(g:BufferGeometry,c:PerspectiveCamera,lens:Probe,key:string)=>{
   scratch.setSize(lens.w,lens.h)
   this.pass(g,c,this.depth,scratch)
   const stamp=new FramebufferTexture(lens.w,lens.h)
   stamp.minFilter=stamp.magFilter=NearestFilter
   stamp.generateMipmaps=false
   this.renderer.copyFramebufferToTexture(stamp)
   this.stamps.push(stamp)
   u[key].value=stamp
  }
  this.light?.forEach(t=>t.dispose())
  this.light=pack
  u.posed.value=false
  u.size.value.set(q.w,q.h)
  u.lightVP.value.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse)
  const cam=cal(q.metal[0])
  u.materialVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  u.warmOne.value=one;u.warmTwo.value=two;u.warmThree.value=three
  u.physicalSize.value.set(q.metal[0].w,q.metal[0].h)
  const axes:Vector4[]=u.axes.value
  axes.forEach(a=>a.w=0)
  for(let i=0;i<3;i++){
   for(const k of q.metal[i].group){
    const j=this.keys.indexOf(k)
    if(j<0||axes[j+1].w!==0)throw Error('light group')
    axes[j+1].w=i+1
   }
  }
  for(let i=0;i<3;i++){
   const ref=q.metal[i]
   u.record.value=i+1
   record(this.slice.animated,cam,ref,['readOne','readTwo','readThree'][i])
  }
  u.record.value=0
  record(this.slice.fixed,s,q,'deep')
  this.pass(this.slice.fixed,this.spot,this.depth,this.skylight)
  u.inside.value=name==='innen'||name==='seil'
  u.hasSide.value=edges.length===4
  for(let i=0;i<edges.length;i++){
   const q1=q.sides[i],cam=cal(q1)
   if(edges[i].image.width!==q1.w||edges[i].image.height!==q1.h)throw Error('cropped side')
   const id=['side','edge','top','floor'][i]
   u[id+'VP'].value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   const box=i<2?u.sideSize:u.elevation
   box.value.set(q1.w,q1.h)
   record(this.slice.fixed,cam,q1,id+'Map')
  }
  if(!edges.length)for(const id of ['side','edge','top','floor'])u[id+'Map'].value=null
  this.renderer.setRenderTarget(null)
  scratch.dispose()
  u.sideImg.value=edges[0]??null
  u.edgeImg.value=edges[1]??null
  u.topImg.value=edges[2]??null
  u.floorImg.value=edges[3]??null
  this.renderer.setRenderTarget(null)
  this.attached=name;this.uploads++
  u.cleanPlate.value=base
  this.fitted=false
  s.matrixWorld.decompose(s.position,s.quaternion,s.scale)
  this.view(0,0,1)
  this.check()
  return true
 }
 view(yaw:number,tilt:number,zoom:number,offX=0,offY=0){
  if(!this.attached)return
  const s=this.source,c=this.eye
  const sig=[this.attached,yaw,tilt,zoom,offX,offY,this.canvas.width,this.canvas.height].join('_')
  if(sig===this.stamp&&this.fitted)return
  this.stamp=sig;this.fitted=false
  const q=this.opt
  c.position.copy(s.position).sub(this.focus)
  c.quaternion.copy(s.quaternion)
  c.position.applyAxisAngle(new Vector3(0,1,0),yaw)
  c.rotateOnWorldAxis(new Vector3(0,1,0),yaw)
  const axis=new Vector3(1,0,0).applyQuaternion(c.quaternion)
  c.position.applyAxisAngle(axis,tilt).add(this.focus)
  c.rotateX(tilt)
  c.updateMatrixWorld(true)
  c.projectionMatrix.copy(s.projectionMatrix)
  const e=c.projectionMatrix.elements
  const aspect=(this.canvas.width/this.canvas.height)/(q.w/q.h)
  // Fit the photograph without distorting any projected circle.
  // Very narrow screens use the same scene with a modest side crop.
  const crop=Math.max(1.42,Math.min(2.18,.69/aspect))
  const scaleY=zoom*Math.min(1,aspect*crop)
  const scaleX=scaleY/aspect
  e[0]*=scaleX;e[5]*=scaleY;e[8]=e[8]*scaleX+offX;e[9]=e[9]*scaleY+offY
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  this.us.invView.value.multiplyMatrices(c.matrixWorld,c.projectionMatrixInverse)
 }
 pose(p:Pose){
  for(let i=0;i<this.keys.length;i++){
    const k=this.keys[i]
    aim(this.clock.axes[k],p.angles[k],p.offsets[k],this.keysB[i+1])
  }
  this.lastPose=p
  this.us.payout.value=p.n
  const flex=p.bend
  if(flex){
   this.us.bend.value.fromArray(flex.v)
   this.us.span.value.set(flex.centre,flex.end)
  }else{
   this.us.bend.value.set(0,0,0)
   this.us.span.value.set(0,0)
  }
  this.us.sec.value=p.second
  this.us.posed.value=true
 }
 setMode(value=0){
  if(value!==this.diagnostic)this.fitted=false
  this.us.debugMode.value=this.diagnostic=value
 }
 trackRing(on:boolean){
  const k=(name:string)=>on?this.keys.indexOf(name)+1:-1
  this.us.traceWheels.value.set(k('scale'),k('centre'),k('clock'),k('Rad'))
 }
 select(i=-1){
  if(this.mark===i)return
  if(i>=0&&!this.plan.items[i][2]||this.mark>=0&&!this.plan.items[this.mark][2])this.fitted=false
  this.us.mark.value=i+1
  this.mark=i
 }
 get key(){return this.attached}
 get stats(){
  const gl=this.renderer.getContext()
  return {key:this.attached,frames:this.count,cached:this.fitted,uploads:this.uploads,
   finish:this.us.useFinish.value,model:this.plan.faces,visible:this.slice.t,drawn:this.slice.animated.index!.count/3,
   vertices:this.plan.n,built:this.plan.parts,keys:this.keys.length,
   parts:this.plan.items.filter(x=>x[2]).length,n:this.lastPose?.n,
   width:this.canvas.width,height:this.canvas.height,samples:gl.getParameter(gl.SAMPLES),
   textures:this.renderer.info.memory.textures,shadows:this.sun}
 }
 check(){
  if(this.bad)throw Error(this.bad)
  if(this.renderer.getContext().isContextLost())throw Error('WebGL context')
 }
 releaseLens(){
  this.filter++
  this.us.useFinish.value=false
  this.us.finishMap.value?.dispose()
  this.us.finishMap.value=null
 }
 async photograph(site:Site){
  this.releaseLens()
  const n=this.filter
  const p=await decode(new URL(this.plan.survey[site].studio,this.root).href)
  if(this.filter!==n){p.dispose();return false}
  if(p.image.width!==2016||p.image.height!==1512){p.dispose();throw Error('survey resolution')}
  this.us.finishMap.value=p
  this.us.useFinish.value=true
  return true
 }
 survey(site:Site){
  const u=this.us
  const c=cameraAt(this.plan.survey[site],u.lensCentre.value,u.lensRadial.value)
  this.fitted=false
  this.pass(this.whole.fixed,c,this.clean,this.cached)
  this.pass(this.whole.animated,c,this.clean,this.cached,false)
  this.fill.overrideMaterial=this.lens
  try{
   this.renderer.setRenderTarget(null)
   this.renderer.clear()
   this.renderer.render(this.fill,this.screen)
   this.check()
  }finally{this.fill.overrideMaterial=null}
 }
 render(p:Pose){
  if(!this.attached)return
  this.pose(p)
  const u=this.us,r=this.renderer
  if(this.sun&&this.diagnostic===0)this.pass(this.slice.animated,this.spot,this.depth,this.sunlight)
  u.shadowOn.value=this.sun&&this.diagnostic===0?1:0
  if(!this.fitted){
    this.pass(this.slice.fixed,this.eye,this.stationary,this.cached)
    this.fitted=true
  }
  r.setRenderTarget(null)
  r.clear()
  r.render(this.fill,this.screen)
  this.pass(this.slice.animated,this.eye,this.color,null)
  this.count++
  this.check()
 }
 pick(x:number,y:number){
  if(!this.attached)return -1
  const c=this.eye.clone()
  const w=this.canvas.width,h=this.canvas.height
  const m=new Matrix4().makeScale(w,h,1)
  m.elements[12]=w-2*Math.floor(clamp(x)*w)-1
  m.elements[13]=2*Math.floor(clamp(y)*h)+1-h
  c.projectionMatrix.premultiply(m)
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  const data=new Uint8Array(4),r=this.renderer
  r.setClearColor(0,0)
  this.pass(this.slice.fixed,c,this.depth,this.tap)
  this.pass(this.slice.animated,c,this.depth,this.tap,false)
  r.readRenderTargetPixels(this.tap,0,0,1,1,data)
  r.setRenderTarget(null);r.setClearColor(dark,0)
  return data[2]*256+data[3]-1
 }
 dispose(){
  this.serial++
  this.releaseLens()
  for(const a of [this.cached,this.sunlight,...this.stamps,this.tap,this.color,this.stationary,this.depth,this.back,this.clean,this.lens,this.skylight,this.grain])a.dispose()
  this.light?.forEach(t=>t.dispose())
  for(const s of [this.whole,...Object.values(this.slices)])if(s){s.fixed.dispose();s.animated.dispose()}
  this.town?.dispose()
  this.renderer.dispose()
 }
}
