// Light transport is sampled in the tower itself. The projection buffer
// stores depth and a unique surface ID. A gear can never steal light
// from the background, the pinion behind it or its neighbouring lever.
export const vertex=`
in vec2 _id;
in float joint;
out vec3 where;
out vec3 centreP;
uniform vec4 axes[33];
uniform float record;
flat out float exposure;
uniform float sec;
uniform float dustFirst;
out vec3 rest;
out vec3 albedo;
flat out float vId;
flat out float matId;
flat out float activeBone;
uniform mat4 bones[33];
uniform float payout;
uniform float cableIndex;
uniform vec3 bend;
uniform vec2 span;
uniform float pitch;
uniform vec3 centre;
uniform mat3 local;
uniform bool posed;
void main(){
 vId=_id.x+1.;
 matId=_id.y;
 activeBone=joint>32.?cableIndex:joint;
 albedo=color.rgb;
 rest=position;
 vec4 ax=axes[int(activeBone)];
 centreP=position-ax.xyz;
 exposure=ax.w;
 if(record>.5&&abs(ax.w-record)>.25){gl_Position=vec4(3.,3.,3.,1.);return;}
 where=position;
 if(posed && activeBone>.5){
   // The cable deforms helically. Only the free end changes axial station.
   if(activeBone==cableIndex){
     float station=(joint-33.)/2200.;
     vec3 p=transpose(local)*(position-centre);
     // Work in quarter turns, then evaluate on [-pi/4, pi/4]. GPU
     // trigonometric intrinsics can move the cable beyond its tolerance.
     float q=-payout*station*4.;
     float k=floor(q+.5);
     float a=(q-k)*1.5707963267948966;
     float z=a*a;
     float sa=a*(1.+z*(-1./6.+z*(1./120.+z*(-1./5040.+z*(1./362880.-z/39916800.)))));
     float ca=1.+z*(-.5+z*(1./24.+z*(-1./720.+z*(1./40320.-z/3628800.))));
     int quadrant=int(k)&3;
     vec2 cs=(quadrant&1)!=0?vec2(-sa,ca):vec2(ca,sa);
     if(quadrant>=2)cs=-cs;
     float c=cs.x,s=cs.y;
     p.xy=mat2(c,s,-s,c)*p.xy;
     p.z+=pitch*payout*(station-1.);
     // Taut contact acts on one short arc. The free tail shares the
     // displacement at its junction, independently of reel speed.
     float loaded=1.-smoothstep(9.25,18.25,abs(span.x-station*span.y));
     where=centre+local*p+loaded*bend;
   }else where=(bones[int(activeBone)]*vec4(position,1.)).xyz;
 }
 if(posed&&matId>38.5){
   float j=floor((float(gl_VertexID)-dustFirst)/6.);
   float dx=sin(sec*.671+j)*.66-sin(j)*.66;
   float dy=cos(sec*.436-j*.374)*.57-cos(-j*.374)*.57;
   where+=vec3((sin(.12*j)+1.)*.326+.44,cos(.29*j)*.197-.176,sin(.37*j)*.37)*sec+vec3(dx,dy,dx*.32);
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(where,1.);
}`
export const idFrag=`
flat in float vId;
out vec4 surface;
vec2 encode(float t){float hi=floor(t/256.);return vec2(hi,t-hi*256.);}
void main(){
 float d=clamp(floor(32./gl_FragCoord.w+.5),0.,65535.);
 surface=vec4(encode(d),encode(vId))*(1./255.);
}`

// Directional occlusion of the moving wheels is evaluated on every
// animation frame, even when the static colour buffer can be reused.
export const shadow=`
uniform mat4 sunVP;
uniform sampler2D shade;
uniform float shadowOn;
float shadowAt(vec3 pos,float bias){
 if(shadowOn<.01)return 0.;
 vec4 xyz=sunVP*vec4(pos,1.);
 vec3 uvw=xyz.xyz/xyz.w*.5+.5;
 if(any(lessThan(uvw,vec3(.001)))||any(greaterThan(uvw,vec3(.999))))return 0.;
 float t=0.;
 vec2 f=1./vec2(textureSize(shade,0));
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float d=texture(shade,uvw.xy+vec2(float(i),float(j))*f).r;
  t+=smoothstep(bias,bias+.0023,uvw.z-d)*(1.-smoothstep(.15,.55,uvw.z-d));
 }
 return t/9.;
}
`
export const backVertex=`
out vec2 uv0;
void main(){
 uv0=position.xy*.5+.5;
 gl_Position=vec4(position.xy,0.,1.);
}`
export const backFrag=shadow+`
uniform sampler2D viewMap;
uniform sampler2D zMap;
uniform mat4 invView;
uniform bool inside;
uniform int debugMode;
in vec2 uv0;
out vec4 shown;
void main(){
 float z=texture(zMap,uv0).r;
 vec3 c=texture(viewMap,uv0).rgb;
 gl_FragDepth=z;
 if(inside&&z>.99999)c=mix(vec3(.033,.039,.043),vec3(.143,.167,.187),1.-smoothstep(.0,.68,length((uv0-.5)*vec2(1.38,1.))));
 if(z<.99999&&debugMode==0){
   vec4 pos=invView*vec4(uv0*2.-1.,z*2.-1.,1.);
   vec3 q=pos.xyz/pos.w;
   c*=1.-.31*shadowAt(q,.00055);

 }
 shown=vec4(c,1.);
}`
export const lightFrag=shadow+`
flat in float vId;
flat in float matId;
flat in float activeBone;
flat in float exposure;
in vec3 where;
in vec3 centreP;
uniform sampler2D seeds,roof,edgeMap,edgeImg,town;
uniform bool inside;
uniform vec2 matter[40];
uniform mat3 local;
uniform mat4 edgeVP;
#ifdef FIXED
uniform vec2 elevation;
uniform sampler2D topMap,topImg,floorMap,floorImg;
uniform mat4 topVP,floorVP;
#endif
in vec3 rest;
in vec3 albedo;
uniform mat4 lightVP,sideVP;
uniform sampler2D deep,cleanPlate,sideMap,sideImg;
uniform sampler2D warmOne,warmTwo,warmThree,readOne,readTwo,readThree;
uniform mat4 materialVP;
uniform vec2 physicalSize;
uniform vec2 size,sideSize;
uniform bool hasSide;
uniform float mark;
uniform vec4 traceWheels;
uniform int debugMode;
out vec4 shown;
float decode(vec2 xy){return dot(floor(xy*255.+.5),vec2(256.,1.));}
vec4 readRay(sampler2D map0,sampler2D t,ivec2 p,float depth,float tol){
 vec4 val=texelFetch(map0,p,0);
 if(abs(decode(val.ba)-vId)>.25)return vec4(0.);
 float delta=(decode(val.rg)-depth)/tol;
 float w=1./(1.+delta*delta*delta*delta);
 return vec4(texelFetch(t,p,0).rgb,1.)*w;
}
// Only interpolate rays seen on the same part in this exact projection.
vec4 sample3d(sampler2D map0,sampler2D t,mat4 camera,vec3 spot,vec2 res){
 vec4 inputRay=camera*vec4(spot,1.);
 vec2 p=(inputRay.xy/inputRay.w*.5+.5)*res-.5;
 float z=min(65535.,inputRay.w*32.);
 vec2 dx=dFdx(p),dy=dFdy(p);
 float ix=dFdx(z),iy=dFdy(z);
 float tol=clamp(2.+1.32*length(vec2(ix*dy.y-iy*dx.y,iy*dx.x-ix*dy.x))/max(.001,abs(dx.x*dy.y-dy.x*dx.y)),4.,70.);
 if(inputRay.w<=0.||p.x<0.||p.y<0.||p.x>=res.x-1.||p.y>=res.y-1.)return vec4(0.);
 ivec2 q=ivec2(floor(p));
 vec2 f=fract(p);
 vec4 a=mix(readRay(map0,t,q,z,tol),readRay(map0,t,q+ivec2(1,0),z,tol),f.x);
 vec4 b=mix(readRay(map0,t,q+ivec2(0,1),z,tol),readRay(map0,t,q+ivec2(1,1),z,tol),f.x);
 return mix(a,b,f.y);
}
// The metal is evaluated on the cutting radius of its own spindle.
// Colour, machining and pitting travel with the part. Light and shadow
// are evaluated at its present position, never on a prior silhouette.
float lobe(vec3 r,vec3 source,float width){
 vec3 d=r-normalize(source);
 float p=dot(d,d)/(width*width);
 return 1./((1.+p)*(1.+p));
}
float block(vec3 p){
 vec4 q=sunVP*vec4(p,1.);
 vec3 a=q.xyz*.5+.5;
 if(any(lessThan(a,vec3(.001)))||any(greaterThan(a,vec3(.999))))return 0.;
 vec2 f=1./vec2(textureSize(roof,0));
 float sum=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float z=texture(roof,a.xy+vec2(float(i),float(j))*f*1.35).r;
  sum+=smoothstep(.00046,.0021,a.z-z)*(1.-smoothstep(.25,.49,a.z-z));
 }
 return sum/9.;
}
vec3 metal(vec3 n,vec3 v,vec3 al){
 vec2 m=matter[int(matId)];
 float r0=length(centreP.xy);
 vec2 p=rest.xy+rest.z*vec2(.237,-.519);
 vec2 uv=vec2(r0*.024,(p.y-.43*p.x)*.00053);
 vec4 turned=texture(seeds,uv);
 vec4 pit=texture(seeds,p*.0145);
 vec4 grain=texture(seeds,p*.0035);
 vec4 age=texture(seeds,p*.00031);
 vec4 grime=texture(seeds,p*.000103);
 float lathe=dot(turned-.5,vec4(.138,.08,.056,.104))*smoothstep(.7,.99,abs(n.z));
 float dirt=smoothstep(.03,.31,.4-grain.y*.23-age.x*.34-grime.y*.27-pit.x*.16);
 float patina=lathe+dot(vec4(pit.g,grain.r,age.b,grime.g)-.5,vec4(.138,.143,.206,.075));
 float spec=clamp(m.x+.086*patina+.11*dirt,.18,.7);
 float brass=clamp(2.4*(al.r-al.b)+.46*(al.g-al.b),0.,1.);
 vec3 scratches=vec3(pit.rb-.5,0.)*.065+vec3(grain.ba-.5,0.)*.057+vec3(grime.bg-.5,0.)*.028;
 vec3 nr=normalize(n+scratches+vec3(normalize(centreP.xy+vec2(.0001))*.14*lathe,0.));
 vec3 r=reflect(-v,nr);
 float fres=pow(1.-clamp(dot(nr,v),0.,1.),4.);
 float sky=smoothstep(-.8,.7,r.y);
 float depth=inside?1.:smoothstep(-117.,28.,where.z);
 float lit=1.-.57*max(shadowAt(where,.00061),inside?0.:block(where));
 vec3 key=normalize(vec3(-.72,.38,.98));
 float c=max(0.,dot(nr,key));
 float up=max(0.,nr.y);
 // Warm opening, cool sky, return light from oak and the dark rafters.
 vec3 box=mix(vec3(.108,.077,.057),vec3(.49,.39,.29),sky);
 vec3 a=normalize(vec3(-312.,87.,177.)-where);
 vec3 b=normalize(vec3(167.,158.,238.)-where);
 vec3 s=normalize(vec3(-140.,93.,-96.)-where);
 float opening=lobe(r,a,.31+spec);
 float border=1./(1.+pow(abs(r.x-a.x)*9./(.31+spec),2.))*smoothstep(-.64,.18,r.y)*smoothstep(-.42,.51,r.z);
 float bright=lobe(r,b,.2+spec*.5);
 float rim=lobe(r,s,.12+spec*.53);
 float low=lobe(r,vec3(-.17,-.55,.91),.22+spec);
 float white=lobe(r,vec3(-.34,.05,.97),.17+spec);
 vec3 reflection=box+vec3(3.83,3.54,3.21)*opening*lit+vec3(2.23,1.66,1.12)*border*lit
   +vec3(1.7,2.1,2.66)*bright+vec3(.97,.703,.43)*low+vec3(1.9,1.45,.95)*rim+vec3(1.17,1.1,1.)*white;
 vec3 base=al*(.96+patina-.44*dirt);
 base=mix(base,vec3(.036,.054,.041),.34*dirt*brass);
 vec3 light=vec3(1.,.92,.8)*(.11+.66*c*lit+.17*up);
 vec3 ref=mix(base,vec3(1.,.915,.8),.025+.26*fres);
 vec3 value=(base*light+ref*reflection*(.95+.49*patina)*(1.09-.42*spec))*mix(.56,1.39,depth);
 value+=vec3(.43,.3,.2)*fres*(.22+.78*lit);
 if(matId==10.||matId==21.)value=base*vec3(.71,.63,.54)*(.77+.31*c+.3*opening);
 return pow(max(vec3(.0),value/(.84+.86*value)),vec3(.48));
}
// The casement and the reveals have depth. Trace the sightline up
// to this surface through the sheared volume lit by that aperture.
// Each span is measured in scene units. A beam stops on the gear in
// front of it and changes length during a camera move.
vec2 limits(vec3 begin,vec3 invRay,vec3 first,vec3 last){
 vec3 a=(first-begin)*invRay,b=(last-begin)*invRay;
 vec3 lo=min(a,b),hi=max(a,b);
 return vec2(max(0.,max(lo.x,max(lo.y,lo.z))),min(1.,min(hi.x,min(hi.y,hi.z))));
}
vec3 aperture(vec3 p){
 return vec3(p.x,p.y+.435*(p.x+641.),p.z-.184*(p.x+641.));
}
float scatter(vec3 eye,vec3 p){
 vec3 begin=aperture(eye);
 vec3 d=aperture(p)-begin;
 vec3 inv=1./(d+vec3(1.e-6));
 vec2 a=limits(begin,inv,vec3(-640.,-104.,-73.),vec3(-203.,288.,65.));
 float seg=max(0.,a.y-a.x);
 vec3 mid=mix(eye,p,(a.x+a.y)*.5);
 float fall=1.-smoothstep(-531.,-204.,mid.x);
 float height=.37+.63*smoothstep(-31.,248.,aperture(mid).y);
 float edge=smoothstep(-73.,-38.,aperture(mid).z);
 float f=.73+.27*edge;
 return min(.2,seg*length(p-eye)*.00115*height*fall*f);
}
void main(){
 vec3 n=normalize(cross(dFdx(where),dFdy(where)));
 vec3 v=normalize(cameraPosition-where);
 vec3 base=metal(n,v,albedo);
 vec3 light;
 float support=0.;
#ifdef FIXED
 if(matId==26.){
  // UV frame on the separate, distant town plane. Reserve extra width
  // for looking around the window jambs. Sky fades above the illustration.
  vec3 o=where-vec3(-3778.42505,-1428.79932,-582.60693);
  vec3 x=vec3(1644.04443,0.,-887.07825);
  vec3 y=vec3(-308.21777,3148.09790,-571.22730);
  vec2 uv=vec2(dot(o,x)/dot(x,x),dot(o,y)/dot(y,y));
  uv=vec2(-.48734176,-.26208177)+uv*vec2(1.99367082,2.01486983);
  uv=(uv-vec2(.48,.727))*.748+vec2(.5,.706);
  vec3 sky=mix(vec3(.842,.873,.896),vec3(.659,.752,.847),smoothstep(.88,1.43,uv.y));
  vec3 tiles=texture(town,clamp(uv,vec2(.003),vec2(.997))).rgb;
  vec3 air=vec3(.844,.845,.796);
  tiles=mix(tiles*vec3(1.103,1.085,1.10),air,.076);
  light=mix(tiles,sky,smoothstep(.957,1.036,uv.y));
  support=1.;
 }else{
  vec4 a=sample3d(deep,cleanPlate,lightVP,where,size);
  vec4 t=a;
  if(hasSide){
   vec4 m=sample3d(sideMap,sideImg,sideVP,where,sideSize);
   vec4 f=sample3d(edgeMap,edgeImg,edgeVP,where,sideSize);
   vec4 h=sample3d(topMap,topImg,topVP,where,elevation);
   vec4 l=sample3d(floorMap,floorImg,floorVP,where,elevation);
   t+=(m+f+h+l)*.43*(1.-smoothstep(.035,.21,a.a));
  }
  support=t.a;
  vec3 under=base*.39;
  if(matId>=22.&&matId<=25.){
   vec3 grain=texture(seeds,where.xy*vec2(.007,.00012)).rgb;
   under=vec3(.243,.147,.079)*(.59+dot(grain,vec3(.20,.39,.27)))*smoothstep(-295.,257.,where.y);
  }
  light=mix(under,t.rgb/max(1.e-7,t.a),smoothstep(.00002,.035,t.a));
 }
#else
 if(matId>38.5){
  light=vec3(1.,.846,.537);
  support=1.;
 }else if(activeBone>.5){
  vec4 a=vec4(0.);
  if(exposure==1.)a=sample3d(readOne,warmOne,materialVP,rest,physicalSize);
  if(exposure==2.)a=sample3d(readTwo,warmTwo,materialVP,rest,physicalSize);
  if(exposure==3.)a=sample3d(readThree,warmThree,materialVP,rest,physicalSize);
  if(inside&&exposure==3.&&matId==3.){
   // A narrow sector of the carrier sits under the projecting spindle.
   // Look on the same circular face, on the same radius and same part ID.
   vec3 p=transpose(local)*centreP;
   vec2 axis=-normalize((transpose(local)*(vec3(130.,-19.,141.)-rest+centreP)).xy);
   vec2 lateral=vec2(-axis.y,axis.x);
   float t=dot(axis,p.xy),s=dot(lateral,p.xy);
   // Feather across the missing arc, not across the silhouette. Use
   // nearby texels on both sides, in the inclined frame of drum III.
   float radius=length(p.xy);
   float width=clamp(7.5/max(1.,radius),.34,1.14);
   float wobble=clamp(s/max(radius,1.),-.36,.36)*.38;
   vec3 center=rest-centreP;
   vec3 left=center+local*vec3(radius*(axis*cos(width+wobble)+lateral*sin(width+wobble)),p.z);
   vec3 right=center+local*vec3(radius*(axis*cos(wobble-width)+lateral*sin(wobble-width)),p.z);
   vec4 l=sample3d(readThree,warmThree,materialVP,left,physicalSize);
   vec4 r=sample3d(readThree,warmThree,materialVP,right,physicalSize);
   vec4 b=mix(r,l,smoothstep(-9.,9.,s));
   float fade=(1.-smoothstep(4.,12.,abs(s)))*smoothstep(1.,8.,t)*(1.-smoothstep(29.,36.,t));
   a=mix(a,b,max(fade*smoothstep(.04,.40,b.a),1.-smoothstep(.02,.08,a.a)));
  }
  support=a.a;
  vec3 baked=a.rgb/max(1.e-7,a.a);
  float mask=smoothstep(.00002,.028,a.a);
  float bend=1.-abs(n.z);
  float occlusion=shadowAt(where,.00043);
  // A small angular correction brings the glossy edges towards the
  // window while the tool marks stay on their respective teeth.
  float sweep=smoothstep(.012,.66,bend);
  vec3 alt=base*mix(.66,1.,smoothstep(.09,.8,abs(n.z)));
  if(inside&&matId==3.)alt*=vec3(.39,.55,.72);
  light=mix(alt,mix(baked,base,.046+sweep*.122),mask);
  if(inside)light=light*1.13+vec3(.023,.021,.022);
  light*=1.-.39*occlusion;
 
 }else light=base;
#endif
 // Partial return of skylight from the wall and beams. Preserve
 // the blue in the cast iron and the dark grain around the screws.
 if(!inside){
  float air=scatter(cameraPosition,where);
  float lower=1.-smoothstep(-238.,214.,where.y);
  float grey=dot(light,vec3(.2126,.7152,.0722));
  float dark=1.-smoothstep(.085,.51,grey);
  light+=vec3(.047,.036,.03)*dark*(.5+.64*lower);
  float isGold=smoothstep(.10,.24,light.r-light.b);
  if(matId<22.)light+=vec3(.076,.073,.059)*isGold*smoothstep(.18,.48,grey)*(1.-smoothstep(.61,.97,grey));
  light+=vec3(.115,.118,.134)*(1.-isGold)*grey*(1.-grey);
  light=mix(light,vec3(1.,.823,.614),air);
 }
 if(traceWheels.x>.5){
  if(activeBone==traceWheels.x)light+=vec3(.18,.139,.081)*(1.-light);
  else if(activeBone==traceWheels.y)light+=vec3(.08,.062,.025)*(1.-light);
  else if(activeBone==traceWheels.z||activeBone==traceWheels.w)light=light*vec3(.95,.94,.91)+vec3(.035,.025,.009);
  else light=light*.76;
 }
 if(abs(mark-vId)<.25)light=mix(light,vec3(1.,.887,.568),.38);
 if(debugMode==1)light=vec3(step(.0001,support),clamp(support,0.,1.),clamp(support*100.,0.,1.));
 if(debugMode==2)light=vec3(floor(vId/256.),mod(vId,256.),255.)/255.;
 if(debugMode==3)light=vec3(.5)+n*.5;
 shown=vec4(light,1.);
}`
