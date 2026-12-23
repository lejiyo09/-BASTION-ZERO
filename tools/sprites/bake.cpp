// 스프라이트 굽기: 위에서 내려다본 조형 → RGBA. 입력(표준입력)은 art.py 가 만든 장면 목록.
// g++ -O3 -ffast-math -fopenmp -o bake bake.cpp
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <algorithm>
using namespace std;
struct V { float x, y, z; };
static inline V v(float x, float y, float z) { return {x, y, z}; }
static inline V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; }
static inline V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; }
static inline V operator*(V a, float s) { return {a.x*s, a.y*s, a.z*s}; }
static inline V mul(V a, V b) { return {a.x*b.x, a.y*b.y, a.z*b.z}; }
static inline float dot(V a, V b) { return a.x*b.x+a.y*b.y+a.z*b.z; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { float l = len(a); return l > 1e-9f ? a*(1/l) : v(0,0,1); }
static inline V cross(V a, V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float mix(float a, float b, float t) { return a+(b-a)*t; }
static inline V mixv(V a, V b, float t) { return a+(b-a)*t; }
static inline float ss(float a, float b, float x) { float t = cl((x-a)/(b-a), 0, 1); return t*t*(3-2*t); }
static float h3(int x, int y, int z) { unsigned h = x*374761393u + y*668265263u + z*2147483647u; h = (h^(h>>13))*1274126177u; h ^= h>>16; return (h&0xffffff)/16777215.f; }
static float vn(V p) { int x = floorf(p.x), y = floorf(p.y), z = floorf(p.z); float fx=p.x-x, fy=p.y-y, fz=p.z-z; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); fz=fz*fz*(3-2*fz);
  auto L=[&](int k){ return mix(mix(h3(x,y,k),h3(x+1,y,k),fx), mix(h3(x,y+1,k),h3(x+1,y+1,k),fx), fy); }; return mix(L(z), L(z+1), fz); }
static float fbm(V p, int o=4) { float s=0,a=.5; for (int i=0;i<o;i++){ s+=a*vn(p); p=p*2.03f; p.x+=17.1f; p.y+=9.2f; a*=.5f; } return s; }
static float voro(V p, float&edge) { int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z); float d1=9,d2=9,id=0; for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){ int a=x+i,b=y+j,c=z+k; V q=v(a+h3(a,b,c),b+h3(a+71,b,c),c+h3(a,b+53,c)); float d=len(q-p); if(d<d1){d2=d1;d1=d;id=h3(a+5,b+7,c+11);} else if(d<d2)d2=d; } edge=d2-d1; return id; }
// 재질: 색 2개 · 거칠기 · 금속성 · 발광 · 요철 세기 · 무늬 크기 · 무늬 종류
struct M { V a, b; float rough, metal, emis, bump, scale; int pat; };
struct P { int t, op, m; float k; V c; float R[9]; V r; V b; float r1, r2; int nc; float cp[2][4]; V bc; float br; };
static float prim(const P&p, V q) {
  float d;
  if (p.t == 1) { // 굵기가 변하는 마디
    V ba = p.b-p.c; float l2=dot(ba,ba), rr=p.r1-p.r2, a2=l2-rr*rr, il=1/max(l2,1e-6f); V pa=q-p.c; float y=dot(pa,ba), z=y-l2; V t=pa*l2-ba*y; float x2=dot(t,t), y2=y*y*l2, z2=z*z*l2;
    float k=(rr>0?1:rr<0?-1:0)*rr*rr*x2; if((z>0?1:z<0?-1:0)*a2*z2>k) d=sqrtf(x2+z2)*il-p.r2; else if((y>0?1:y<0?-1:0)*a2*y2<k) d=sqrtf(x2+y2)*il-p.r1; else d=(sqrtf(max(0.f,x2*a2*il))+y*rr)*il-p.r1;
  } else if (p.t == 5) { // 얇은 막(삼각)
    V a=p.c,b=p.b,c=p.r, ba=b-a,cb=c-b,ac=a-c,pa=q-a,pb=q-b,pc=q-c,n=cross(ba,ac); auto sg=[](float x){return x>0?1.f:-1.f;}; auto e2=[](V e,V w){ V g=e*cl(dot(e,w)/max(dot(e,e),1e-6f),0,1)-w; return dot(g,g); };
    d = sg(dot(cross(ba,n),pa))+sg(dot(cross(cb,n),pb))+sg(dot(cross(ac,n),pc))<2 ? sqrtf(min(min(e2(ba,pa),e2(cb,pb)),e2(ac,pc))) : sqrtf(dot(n,pa)*dot(n,pa)/max(dot(n,n),1e-6f)); d -= p.r1;
  } else {
    V w=q-p.c; V l=v(p.R[0]*w.x+p.R[1]*w.y+p.R[2]*w.z, p.R[3]*w.x+p.R[4]*w.y+p.R[5]*w.z, p.R[6]*w.x+p.R[7]*w.y+p.R[8]*w.z);
    if (p.t == 0) { V a=v(l.x/p.r.x,l.y/p.r.y,l.z/p.r.z), b=v(a.x/p.r.x,a.y/p.r.y,a.z/p.r.z); float k0=len(a),k1=len(b); d = k1<1e-6f ? -min(p.r.x,min(p.r.y,p.r.z)) : k0*(k0-1)/k1; }
    else if (p.t == 2) { V a=v(fabsf(l.x)-p.r.x+p.r1,fabsf(l.y)-p.r.y+p.r1,fabsf(l.z)-p.r.z+p.r1); d=len(v(max(a.x,0.f),max(a.y,0.f),max(a.z,0.f)))+min(max(a.x,max(a.y,a.z)),0.f)-p.r1; }
    else if (p.t == 3) { float u=sqrtf(l.x*l.x+l.y*l.y)-p.r.x; d=sqrtf(u*u+l.z*l.z)-p.r.y; }
    else { float u=sqrtf(l.x*l.x+l.y*l.y)-p.r.x+p.r1, w2=fabsf(l.z)-p.r.y+p.r1; d=min(max(u,w2),0.f)+sqrtf(max(u,0.f)*max(u,0.f)+max(w2,0.f)*max(w2,0.f))-p.r1; }
  }
  for (int i=0;i<p.nc;i++) d=max(d, p.cp[i][0]*q.x+p.cp[i][1]*q.y+p.cp[i][2]*q.z-p.cp[i][3]);
  return d;
}
struct H { float d; int m; };
static H scene(const vector<const P*>&L, V q) { H h={1e3f,0}; for (auto p:L) { float d;
    if (p->op==0) { float bd=len(q-p->bc)-p->br; if (bd>h.d+p->k+1 ) continue; d=prim(*p,q); float k=p->k; if (k>0) { float e=max(k-fabsf(h.d-d),0.f)/k; if (d<h.d) h.m=p->m; h.d=min(h.d,d)-e*e*k*.25f; } else if (d<h.d) { h.d=d; h.m=p->m; } }
    else { d=-prim(*p,q); float k=p->k; if (d>h.d) h.m=p->m; if (k>0) { float e=max(k-fabsf(h.d-d),0.f)/k; h.d=max(h.d,d)+e*e*k*.25f; } else h.d=max(h.d,d); } } return h; }
static float bump(const M&m, V p) { if (m.bump==0) return 0; V q=p*m.scale; float e; switch(m.pat) {
    case 2: return m.bump*(.5f*sinf(p.x*m.scale*6.28f+fbm(q*.6f)*3)+fbm(q*2)); // 성장선
    case 3: { voro(q,e); return -m.bump*ss(.0f,.22f,e)+m.bump*.3f*fbm(q*3); } // 비늘
    case 4: return m.bump*(fbm(q*.8f)*.6f+vn(v(p.x*m.scale*.5f,p.y*m.scale*6,p.z*m.scale*6))*.35f); // 금속
    case 5: { voro(q,e); return m.bump*(ss(.10f,.0f,e)+fbm(q*2)*.6f); } // 균열
    case 6: return m.bump*(sinf(p.x*m.scale*9)*sinf(p.y*m.scale*9)*.07f+fbm(q)*1.2f); // 천
    default: return m.bump*fbm(q,5); } }
static void tex(const M&m, V p, V n, V&col, float&em, float&rough, float&metal) { V q=p*m.scale; float e, f=fbm(q,5); col=mixv(m.b,m.a,ss(.25f,.7f,f)); em=m.emis; rough=m.rough; metal=m.metal;
  if (m.pat==2) { float s=sinf(p.x*m.scale*6.28f+fbm(q*.6f)*3); col=mixv(col,m.b,ss(.3f,1,s)*.55f); }
  if (m.pat==3) { float id=voro(q,e); col=mixv(m.b,mixv(m.a,m.b,id*.6f),ss(.02f,.25f,e)); }
  if (m.pat==4) { float s=vn(v(p.x*m.scale*.5f,p.y*m.scale*7,p.z*m.scale*7)); col=mixv(m.a,m.a*.72f,s); float r=ss(.52f,.68f,fbm(q*.7f+v(40,3,8),5)); col=mixv(col,m.b,r); rough=mix(rough,.85f,r); metal*=1-r*.8f; }
  if (m.pat==5) { voro(q,e); float c=ss(.10f,.015f,e)*ss(.35f,.6f,fbm(q*.45f+v(9,1,4))); col=mixv(mixv(v(m.b.x*.12f,m.b.y*.08f,m.b.z*.08f)+v(.03f,.025f,.025f),v(.10f,.075f,.07f),f),m.a,c); em=m.emis*c; }
  if (m.pat==7) { float s=fmodf(fabsf(p.x+p.y)*m.scale+100,2.f); col=s<1?m.a:m.b; }
  if (m.pat==8) { float id=voro(q,e); (void)id; int x; (void)x; float s=ss(.32f,.5f,e); col=mixv(m.b,m.a,s*.9f); }
}
static float ao(const vector<const P*>&L, V p, V n) { float o=0,s=1; for (int i=1;i<=5;i++) { float h=.35f*i*i*.55f+.3f; float d=scene(L,p+n*h).d; o+=max(0.f,h-d)*s/h; s*=.72f; } return cl(1-o*.42f,0,1); }
static float shad(const vector<const P*>&L, V p, V l, float mx) { float r=1,t=.5f; for (int i=0;i<22&&t<mx;i++) { float d=scene(L,p+l*t).d; r=min(r,.5f+.5f*d/(t*.32f)); if (r<0) return 0; t+=cl(d,.35f,5.f); } r=cl(r,0,1); return r*r*(3-2*r); }
int main() { char tag[32]; int SS=3;
  while (scanf("%31s", tag)==1) { if (!strcmp(tag,"END")) break; // SCENE w h scale nm np
    float w,h,sc; int nm,np; if (scanf("%f %f %f %d %d",&w,&h,&sc,&nm,&np)!=5) return 1; vector<M> ms(nm); vector<P> ps(np);
    for (auto&m:ms) scanf("%f %f %f %f %f %f %f %f %f %f %f %d",&m.a.x,&m.a.y,&m.a.z,&m.b.x,&m.b.y,&m.b.z,&m.rough,&m.metal,&m.emis,&m.bump,&m.scale,&m.pat);
    for (auto&p:ps) { scanf("%d %d %d %f %f %f %f",&p.t,&p.op,&p.m,&p.k,&p.c.x,&p.c.y,&p.c.z); for (int i=0;i<9;i++) scanf("%f",&p.R[i]); scanf("%f %f %f %f %f %f %f %f %d",&p.r.x,&p.r.y,&p.r.z,&p.b.x,&p.b.y,&p.b.z,&p.r1,&p.r2,&p.nc); for (int i=0;i<p.nc;i++) scanf("%f %f %f %f",&p.cp[i][0],&p.cp[i][1],&p.cp[i][2],&p.cp[i][3]);
      if (p.t==1) { p.bc=(p.c+p.b)*.5f; p.br=len(p.b-p.c)*.5f+max(p.r1,p.r2); } else if (p.t==5) { p.bc=(p.c+p.b+p.r)*(1/3.f); p.br=max(len(p.c-p.bc),max(len(p.b-p.bc),len(p.r-p.bc)))+p.r1; } else { p.bc=p.c; p.br= p.t==0?max(p.r.x,max(p.r.y,p.r.z)):p.t==3?p.r.x+p.r.y:p.t==4?hypotf(p.r.x,p.r.y):len(p.r); } }
    float zt=0; for (auto&p:ps) if (!p.op) zt=max(zt,p.bc.z+p.br);
    int W=ceilf(w*sc),Hh=ceilf(h*sc); vector<float> out(W*Hh*7,0.f);
    #pragma omp parallel for schedule(dynamic,2)
    for (int y=0;y<Hh;y++) { vector<const P*> L,LA; for (int x=0;x<W;x++) { float cx=(x+.5f)/sc-w/2, cy=(y+.5f)/sc-h/2; L.clear(); LA.clear(); bool any=false;
        for (auto&p:ps) { float d=hypotf(p.bc.x-cx,p.bc.y-cy)-p.br; if (d<1.2f+p.k) { L.push_back(&p); if(!p.op) any=true; } if (d<11) LA.push_back(&p); } if (!any) continue;
        float R=0,G=0,B=0,A=0; V E=v(0,0,0); for (int s=0;s<SS*SS;s++) { V o=v((x+(s%SS+.5f)/SS)/sc-w/2,(y+(s/SS+.5f)/SS)/sc-h/2,0); float z=zt+1; int hit=0; H q; for (int i=0;i<90&&z>-3;i++) { q=scene(L,v(o.x,o.y,z)); if (q.d<.02f) { hit=1; break; } z-=max(q.d*.85f,.02f); } if (!hit) continue;
          V p=v(o.x,o.y,z); const M&m=ms[q.m]; float e=.09f; auto f=[&](V t){ return scene(L,t).d+bump(m,t); }; float d0=f(p); (void)d0; V n=norm(v(f(p+v(e,0,0))-f(p-v(e,0,0)), f(p+v(0,e,0))-f(p-v(0,e,0)), f(p+v(0,0,e))-f(p-v(0,0,e))));
          V col; float em,ro,me; tex(m,p,n,col,em,ro,me); float a=ao(LA,p,n); V ng=n; float sh=0; for (int i=0;i<5;i++) { float an=i*1.2566f+.4f; V l=norm(v(cosf(an)*.75f,sinf(an)*.75f,1)); sh+=shad(LA,p+ng*.25f,l,16)*max(0.f,dot(n,l)); } sh/=5*.8f;
          V key=norm(v(.42f,0,1)); float dk=max(0.f,dot(n,key)); V hv=norm(key+v(0,0,1)); float sp=powf(max(0.f,dot(n,hv)),mix(110,7,ro))*mix(1.5f,.18f,ro); V h2=norm(v(-.55f,0,1)+v(0,0,1)); sp+=.35f*powf(max(0.f,dot(n,h2)),mix(90,8,ro))*mix(1.1f,.12f,ro);
          float amb=.13f+.30f*(n.z*.5f+.5f), rim=powf(1-cl(n.z,0,1),2.5f)*.30f*a;
          V dif=col*((amb*a+.42f*sh*a+.52f*dk*mix(.45f,1,sh)*a)*(1-.45f*me)); V rf=mixv(v(1,.96f,.88f),col*1.6f,me); float env=me*(.22f+.55f*powf(fbm(v(n.x*2.2f+3,n.y*2.2f+1,n.z*2),3),1.5f)*2)*a; V c=dif+rf*(sp*a*.42f*mix(.4f,1.2f,sh))+col*env+v(.55f,.68f,.85f)*rim*.55f; if (em>0) { float nz=cl(n.z,0,1); V g=mixv(m.a*.55f,m.a*1.15f+v(.32f,.32f,.32f),nz*nz*nz)*mix(.7f,1,cl(em*.5f,0,1)); c=mixv(c,g,cl(em,0,1)); if (em>1) E=E+m.a*(em*.5f); }
          R+=c.x;G+=c.y;B+=c.z;A+=1; }
        if (A>0) { float*u=&out[(y*W+x)*7]; u[4]=E.x/(SS*SS);u[5]=E.y/(SS*SS);u[6]=E.z/(SS*SS); auto tm=[](float c){ c*=1.0f; c=c*(2.51f*c+.03f)/(c*(2.43f*c+.59f)+.14f); return powf(cl(c,0,1),1/2.2f); }; u[0]=tm(R/A);u[1]=tm(G/A);u[2]=tm(B/A);u[3]=A/(SS*SS); } } }
    int hd[2]={W,Hh}; fwrite(hd,4,2,stdout); fwrite(out.data(),4,out.size(),stdout); fflush(stdout); } }
