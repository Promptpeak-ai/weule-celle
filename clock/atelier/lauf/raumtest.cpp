// Narrow-phase countercheck on the triangles of the exported glTF.
// Count strict transverse intersections, ignoring coplanar seams. A
// negative result is a discrete screen, not proof of continuous clearance.
#include <cstdint>
#include <vector>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cassert>
#include <algorithm>
#include <array>
#include <string>
#include <iostream>
using std::vector;
using std::min;
using std::max;
struct Point{
 double x,y,z;
 double at(int k)const{return k==0?x:k==1?y:z;}
 Point operator+(Point b)const{return{x+b.x,y+b.y,z+b.z};}
 Point operator-(Point b)const{return{x-b.x,y-b.y,z-b.z};}
 Point operator*(double k)const{return{x*k,y*k,z*k};}
 double dot(Point b) const{return x*b.x+y*b.y+z*b.z;}
 Point cross(Point b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 double mag2()const{return dot(*this);}
};
struct Bounds{
 Point lo{1e10,1e10,1e10},hi{-1e10,-1e10,-1e10};
 void add(Point p){
  lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
  hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
 }
 void add(const Bounds &b){add(b.lo);add(b.hi);}
 bool hit(const Bounds &b)const{
  return hi.x>=b.lo.x&&lo.x<=b.hi.x&&hi.y>=b.lo.y&&lo.y<=b.hi.y&&hi.z>=b.lo.z&&lo.z<=b.hi.z;
 }
 int split() const{
  Point v=hi-lo;
  return v.y>v.x?(v.z>v.y?2:1):(v.z>v.x?2:0);
 }
};
struct Tri {int a,b,c;};
vector<Point> orig,points;
vector<Tri> tris;
vector<int> order;
struct Node {
 Bounds box;
 int l=-1,r=-1,i,j;
};
vector<Node> tree;
Point centre(const Tri &a){return points[a.a]+points[a.b]+points[a.c];}
Bounds tiny(const Tri &t){
 Bounds bb;
 bb.add(points[t.a]);bb.add(points[t.b]);bb.add(points[t.c]);return bb;
}
Bounds fit(int a,int b){
 Bounds bb;
 for(int k=a;k<b;++k)bb.add(tiny(tris[order[k]]));
 return bb;
}
int init(int i,int j){
 int k=(int)tree.size();
 Node n; n.i=i;n.j=j;n.box=fit(i,j);
 tree.push_back(n);
 if(j-i>5){
  int axis=n.box.split(),mid=(i+j)/2;
  std::nth_element(order.begin()+i,order.begin()+mid,order.begin()+j,[axis](int a,int b){
   return centre(tris[a]).at(axis)<centre(tris[b]).at(axis);});
  int l=init(i,mid),r=init(mid,j);tree[k].l=l;tree[k].r=r;
 }
 return k;
}
void update(int k){
 Node &n=tree[k];
 if(n.l<0){n.box=fit(n.i,n.j);return;}
 update(n.l);update(n.r);
 n.box=tree[n.l].box;n.box.add(tree[n.r].box);
}
struct Mat {
 Point x,y,z,t;
 Point operator*(Point p)const{return t+x*p.x+y*p.y+z*p.z;}
};
struct Part {
 int start,end,i,j,group,root;
};
double eps=0.00006;
struct Contact{
 int n=0,id0=0,id1=0;
 Point pos{0,0,0};double worst=0.,margin=0.;
 bool done(){return n>120;}
 void edge(Point p,Point q,Point a,Point b,Point c,Point N,int i,int j){
  double d0=(p-a).dot(N),d1=(q-a).dot(N);
  if(d0*d1>=0.)return;
  double h=min(std::abs(d0),std::abs(d1));
  if(h*h<=eps*eps*N.mag2())return;
  Point m=p+(q-p)*(d0/(d0-d1));
  double x=(b-a).cross(m-a).dot(N),y=(c-b).cross(m-b).dot(N),z=(a-c).cross(m-c).dot(N);
  if(min(x,min(y,z))<=1e-14*N.mag2())return;
  double t=h/std::sqrt(N.mag2());
  double dm=min(x/sqrt((b-a).mag2()),min(y/sqrt((c-b).mag2()),z/sqrt((a-c).mag2())))/sqrt(N.mag2());
  margin=max(margin,min(dm,t));
  if(t>worst){pos=m;worst=t;id0=i;id1=j;}
  ++n;
 }
 void tri(int i,int j){
  const auto &s=tris[i],&t=tris[j];
  if(!tiny(s).hit(tiny(t)))return;
  Point a=points[s.a],b=points[s.b],c=points[s.c],p=points[t.a],q=points[t.b],r=points[t.c];
  Point N=(b-a).cross(c-a),M=(q-p).cross(r-p);
  edge(p,q,a,b,c,N,i,j);edge(q,r,a,b,c,N,i,j);edge(r,p,a,b,c,N,i,j);
  edge(a,b,p,q,r,M,i,j);edge(b,c,p,q,r,M,i,j);edge(c,a,p,q,r,M,i,j);
 }
 void pair(int x,int y){
  const Node &u=tree[x],&v=tree[y];
  if(!u.box.hit(v.box)||done())return;
  if(u.l<0&&v.l<0){
   for(int i=u.i;i<u.j;i++)for(int j=v.i;j<v.j;j++)tri(order[i],order[j]);
  }else if(v.l<0||(u.l>=0&&u.j-u.i>=v.j-v.i)){
   pair(u.l,y);pair(u.r,y);
  }else{pair(x,v.l);pair(x,v.r);}
 }
};
Point readp(){Point p;std::cin>>p.x>>p.y>>p.z;return p;}
int main(int argc,char **argv){
 assert(argc==2);FILE *f=fopen(argv[1],"rb");assert(f);
 uint32_t G[5];assert(fread(G,4,5,f)==5);assert(G[0]==0x46546c67);
 fseek(f,G[3]+8,SEEK_CUR);
 int nv,nf,np,ng,ns,cord;
 std::cin>>nv>>nf>>np>>ng>>ns>>cord;
 assert(nv<3500000&&nf<5000000&&np<10000&&ng<150&&ns<=12000);
 vector<float> xyz(nv*3);
 assert(fread(xyz.data(),12,nv,f)==(unsigned)nv);
 for(int i=0;i<nv*3;i+=3)orig.push_back({xyz[i],xyz[i+1],xyz[i+2]});
 points=orig;xyz.clear();xyz.shrink_to_fit();
 tris.resize(nf);assert(fread(tris.data(),12,nf,f)==(unsigned)nf);fclose(f);
 order.reserve(nf);for(int i=0;i<nf;i++)order.push_back(i);
 vector<Part> body(np);tree.reserve(nf*3/4);
 for(auto &b:body){
  std::cin>>b.start>>b.end>>b.i>>b.j>>b.group;
  assert(b.start<b.end&&b.i<b.j&&b.end<=nv&&b.j<=nf&&b.group<ng);
  b.root=init(b.i,b.j);
 }
 vector<Mat>a(ng);Point C=readp(),X=readp(),Y=readp(),Z=readp();
 double pitch,R,launch,shoe;
 std::cin>>pitch>>R>>launch>>shoe;
 const double circ=6.2831853071795864769*R;
 const double phase=1.+std::fmod(1.+(shoe-launch)/360.,1.);
 assert(pitch>0&&R>0&&phase>1.&&phase<2.);
 int nc=0;
 for(int it=0;it<ns;it++){
  double n;std::cin>>n;
  Point bend=readp();
  assert(bend.mag2()<1.);
  const double centre=circ*std::max(0.,n-phase),end=circ*(22.+n);
  for(auto &m:a){
   m.x=readp();m.y=readp();m.z=readp();m.t=readp();
  }
  assert(std::cin.good());
  for(const Part &b:body){
   if(b.group==0)continue;
   if(b.group!=cord){
    const Mat &m=a[b.group];for(int i=b.start;i<b.end;i++)points[i]=m*orig[i];
   }else{
    assert(b.end-b.start==2201*12);
    for(int k=0;k<=2200;k++){
     double u=k/2200.,phi=-2*3.14159265358979323846*n*u,c=cos(phi),s=sin(phi);
     double q=std::clamp((std::abs(centre-u*end)-9.25)/9.,0.,1.);
     Point deflection=bend*(1.-q*q*(3.-2.*q));
     for(int j=0;j<12;j++){
      int i=b.start+12*k+j;
      Point v=orig[i]-C;double x=X.dot(v),y=Y.dot(v),z=Z.dot(v);
      points[i]=C+X*(c*x-s*y)+Y*(c*y+s*x)+Z*(z+pitch*n*(u-1))+deflection;
     }
    }
   }
   update(b.root);
  }
  for(int i=0;i<np;i++){
   auto &b=body[i];if(!b.group)continue;
   for(int j=0;j<np;j++){
    auto &c=body[j];if((c.group&&i>j)||b.group==c.group||!tree[b.root].box.hit(tree[c.root].box))continue;
    Contact hit;hit.pair(b.root,c.root);
    if(hit.n>0){
     auto p=hit.pos;
     printf("%d %d %d %d %.7f %.5f %.5f %.5f %d %d %.10f\n",it,i,j,hit.n,hit.worst,p.x,p.y,p.z,hit.id0,hit.id1,hit.margin);
     nc++;
    }
   }
  }
  fflush(stdout);
 }
 fprintf(stderr,"samples %d, pairs %d\n",ns,nc);
}
