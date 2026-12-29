// The glass belongs to the synthetic camera. The two photographs are served as-is.
import {PerspectiveCamera,Vector3} from 'three'
export type Site='links'|'rechts'
export type CameraData={
 eye:number[],rot:number[][],width:number,height:number,k:number[],c:number[],f:number,source:string,number:string,studio:string,
 marks:{key:string,index:number,label:string,point:number[],onPhoto:number[],model:number[],error:number}[]
}
export function cameraAt(q:CameraData,centre:Vector3,radial:Vector3){
 const C=new PerspectiveCamera()
 const [x,y,z]=q.rot,[w,h]=[q.width,q.height],[cx,cy]=q.c,[a,b,c]=q.eye
 const f=q.f,n=1,m=2600
 // Image axes right, down, forward -> camera axes right, up, back.
 C.matrixAutoUpdate=false
 C.matrix.set(x[0],-y[0],-z[0],a, x[1],-y[1],-z[1],b, x[2],-y[2],-z[2],c, 0,0,0,1)
 C.matrix.decompose(C.position,C.quaternion,C.scale)
 C.projectionMatrix.set(2*f/w,0,1-2*cx/w,0, 0,2*f/h,2*cy/h-1,0, 0,0,-(m+n)/(m-n),-2*m*n/(m-n), 0,0,-1,0)
 C.projectionMatrixInverse.copy(C.projectionMatrix).invert()
 C.updateMatrixWorld(true)
 centre.set(cx,cy,f)
 radial.fromArray(q.k)
 // Reproject all sixteen GLB landmarks through the actual camera.
 if(w!==1440||h!==1080||q.marks.length!==16)throw Error('survey format')
 for(const {point,model} of q.marks){
  const pos=new Vector3().fromArray(point).project(C)
  const X=((1+pos.x)*w/2-cx)/f,Y=((1-pos.y)*h/2-cy)/f
  const rr=X*X+Y*Y,k=q.k,d=f*(1+rr*(k[0]+rr*(k[1]+rr*k[2])))
  if(!(Math.hypot(X*d+cx-model[0],Y*d+cy-model[1])<.001))throw Error('camera calibration')
 }
 return C
}
export const stillVertex=`
in vec2 _id;
out vec3 localPos;
out vec3 shade;
flat out float metalId;
void main(){
 shade=color.rgb;
 metalId=_id.y;
 vec4 v=modelViewMatrix*vec4(position,1.);
 localPos=v.xyz;
 gl_Position=projectionMatrix*v;
 // Studio and furniture are an interpretation. Show the machine alone.
 if((_id.x>=1020.&&_id.x<1178.)||(_id.x>=1218.&&_id.x<2495.)||_id.x==2577.)gl_Position=vec4(3.,3.,3.,1.);
}`
export const stillLight=`
in vec3 localPos;
in vec3 shade;
flat in float metalId;
uniform vec2 matter[40];
out vec4 result;
void main(){
 vec3 n=normalize(cross(dFdx(localPos),dFdy(localPos)));
 vec3 v=normalize(-localPos);
 vec3 r=reflect(-v,n);
 vec2 m=matter[int(metalId)];
 float light=max(0.,dot(n,normalize(vec3(-.69,.55,.88))));
 float up=clamp(.24+n.y,.0,1.);
 float rim=pow(clamp(1.-dot(n,v),0.,1.),4.);
 float key=dot(r,normalize(vec3(-.45,.58,.96)));
 float window=smoothstep(.84-.52*m.x,1.,key);
 float side=smoothstep(.81-m.x*.28,1.,dot(r,normalize(vec3(.82,.14,.56))));
 float edge=smoothstep(.03,.20,abs(r.y+.04));
 float sky=smoothstep(-.64,.8,r.y)*(.74+.26*edge);
 vec3 f=mix(vec3(.061),shade,.68*m.y);
 vec3 al=shade*(.31+.78*light+.28*up);
 al+=f*(.36*sky+.85*window+.26*side);
 al+=vec3(.75,.89,1.)*(.018*sky+.17*rim+.26*pow(window,5.)+.078*side);
 result=vec4(pow(al/(.91+al*.67),vec3(.455)),1.);
}`
export const optics=`
uniform sampler2D viewMap;
uniform sampler2D finishMap;
uniform bool useFinish;
uniform sampler2D zMap;
uniform vec3 lensCentre;
uniform vec3 lensRadial;
in vec2 uv0;
out vec4 result;
vec4 sampleSoft(vec2 uv,vec2 size){
 vec2 p=uv*size-.5;
 vec2 f=fract(p);
 vec2 o=(floor(p)+.5)/size;
 vec2 d=1./size;
 return mix(mix(texture(viewMap,o),texture(viewMap,o+vec2(d.x,0.)),f.x),
  mix(texture(viewMap,o+vec2(0.,d.y)),texture(viewMap,o+d),f.x),f.y);
}
void main(){
 vec2 pixels=vec2(1440.,1080.);
 vec2 r=(vec2(uv0.x,1.-uv0.y)*pixels-lensCentre.xy)/lensCentre.z;
 vec2 p=r;
 for(int i=0;i<6;i++){
  float s=dot(p,p);
  p=r/(1.+s*(lensRadial.x+s*(lensRadial.y+s*lensRadial.z)));
 }
 vec2 q=(p*lensCentre.z+lensCentre.xy)/pixels;
 vec2 uv=vec2(q.x,1.-q.y);
 vec2 size=vec2(textureSize(viewMap,0));
 vec4 base=sampleSoft(uv,size);
 vec3 grey=mix(vec3(.065,.092,.102),vec3(.184,.234,.25),1.-smoothstep(.0,.71,length((uv0-.54)*vec2(1.11,1.))));
 float shadow=0.;
 if(base.a>.0){
  float z=1./max(.0003846,1.-texture(zMap,uv).r*.9996154);
  for(int j=0;j<20;j++){
   float b=float(j)+.5;
   vec2 step0=vec2(cos(b*2.39996),sin(b*2.39996))*(1.9+b*b*.106)/pixels;
   float gap=z-1./max(.0003846,1.-texture(zMap,uv+step0).r*.9996154);
   shadow+=smoothstep(.25+z*length(step0)*.47,1.8+z*length(step0)*2.,gap)*(1.-.6*smoothstep(46.,184.,gap));
  }
 }
 vec3 light=base.rgb*(1.-shadow*.034);
 if(useFinish&&base.a>.0){
  // Radiance only. Alpha and occlusion always follow the triangles in the GLB.
  vec4 detail=texture(finishMap,uv);
  light=mix(light,detail.rgb,smoothstep(.04,.65,detail.a));
 }
 result=vec4(mix(grey,light,base.a),1.);
}`
