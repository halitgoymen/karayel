import * as THREE from 'three';
import { Pass, RT } from './pass.js';
import { HASH, DOME } from './glsl.js';
const U = v => ({ value: v }), HD = `precision highp float; in vec2 vUv; `;
const LIN = `uniform float uNear,uFar; float lin(float z){ return uNear*uFar/(uFar-z*(uFar-uNear)); }\n`;

const AO = HD + 'out vec4 o; uniform sampler2D tDep; uniform mat4 uPI,uP; uniform vec2 uRes; uniform float uFrame;' + LIN + /* glsl */`
vec3 vp(vec2 uv){ float d=textureLod(tDep,uv,0.).r; vec4 p=uPI*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,32.),vec2(.06711056,.00583715)))); }
void main(){ float d=textureLod(tDep,vUv,0.).r; if(d>.99999){ o=vec4(1.); return; } vec3 P=vp(vUv); vec2 e=1./uRes; 
 vec3 a=vp(vUv+vec2(e.x,0.))-P,b=P-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-P,f=P-vp(vUv-vec2(0.,e.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(f.z)?c:f; vec3 N=normalize(cross(dx,dy)); vec3 V=normalize(-P);
 float R=.9; float rs=clamp(R*uP[1][1]*.5/-P.z,4.*e.y,.22); float nz=ign(gl_FragCoord.xy); float n2=fract(nz*7.13+.37); float vis=0.; const int SL=3; const int ST=6;
 for(int s=0;s<SL;s++){ float ph=(float(s)+nz)*3.14159265/float(SL); vec2 om=vec2(cos(ph),sin(ph)); vec3 dv=vec3(om,0.); vec3 od=dv-dot(dv,V)*V; vec3 ax=cross(dv,V); vec3 pn=N-ax*dot(N,ax)/max(dot(ax,ax),1e-5); float pl=length(pn); float sg=sign(dot(od,pn)); float cn=clamp(dot(pn,V)/max(pl,1e-5),0.,1.); float n=sg*acos(cn);
  for(int k=0;k<2;k++){ float sd=float(k)*2.-1.; float hc=cos(n+sd*1.5707963); 
   for(int i=0;i<ST;i++){ float t=(float(i)+n2)/float(ST); t*=t; vec2 uv=vUv+om*sd*(t*rs+e.y*1.2)*vec2(uRes.y/uRes.x,1.); if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) break; vec3 q=vp(uv)-P; float l=length(q); float h=dot(q/max(l,1e-5),V); float w=clamp(1.-l*l/(R*R),0.,1.); hc=max(hc,mix(cos(n+sd*1.5707963),h,w)); }
   float h=n+clamp(sd*acos(clamp(hc,-1.,1.))-n,-1.5707963,1.5707963); vis+=pl*.25*(cn+2.*h*sin(n)-cos(2.*h-n)); } }
 o=vec4(clamp(vis/float(SL),0.,1.)); }`;
const AOB = HD + 'out vec4 o; uniform sampler2D tAO,tDep; uniform vec2 uDir;' + LIN + `void main(){ float z=lin(textureLod(tDep,vUv,0.).r),s=0.,w=0.; for(int i=-3;i<=3;i++){ vec2 u=vUv+uDir*float(i); float zz=lin(textureLod(tDep,u,0.).r); float k=exp(-float(i*i)*.16)*exp(-abs(zz-z)/(z*.02+.02)); s+=textureLod(tAO,u,0.).r*k; w+=k; } o=vec4(s/w); }`;
const RES = HD + `layout(location=0) out vec4 o; layout(location=1) out vec4 d; uniform sampler2D tC,tAO,tDep; void main(){ vec3 c=textureLod(tC,vUv,0.).rgb; float a=textureLod(tAO,vUv,0.).r; float l=dot(c,vec3(.33)); a=mix(a,1.,smoothstep(3.,14.,l)*.6); vec3 m=c/(max(max(c.r,c.g),c.b)+1e-5); vec3 aa=max(vec3(a),((a*2.0404*m-.3324*m)*a+(-4.7951*m*a+.6417*m)*a)*0.+a+(1.-a)*a*m*.35); float z=textureLod(tDep,vUv,0.).r; if(any(isnan(c))||any(isinf(c))) c=vec3(0.); o=vec4(z>.99999?c:c*min(aa,1.),1.); d=vec4(z); }`;
const COPY = HD + `out vec4 o; uniform sampler2D t; void main(){ o=textureLod(t,vUv,0.); }`;

const VOL = HASH + DOME + HD + 'layout(location=0) out vec4 o; uniform sampler2D tDep,tDome; uniform highp sampler2DShadow tSh; uniform mat4 uVPI,uSM; uniform vec3 uCam,uL,uLc,uAmb,uBc; uniform vec4 uB0,uB1,uF0,uF1; uniform vec3 uFc; uniform float uFrame,uTime,uFog,uFogH,uIn,uShOn,uRainA; uniform vec4 uPl[4]; uniform vec3 uPc[4]; uniform vec2 uWind;' + LIN + /* glsl */`
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))); }
float hgp(float m,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5)); }
float dn(vec3 p){ float n=vnoise3(p*vec3(.035,.06,.035)+vec3(uWind*uTime*.03,0.).xzy)*.65+vnoise3(p*.13+vec3(uWind*uTime*.1,0.).xzy)*.35; return uFog*(exp(-max(p.y,0.)/uFogH)*(.35+1.3*n)+.10); }
bool cone(vec3 o,vec3 d,vec3 a,float c,out vec2 t){ float dv=dot(d,a),ov=dot(o,a),c2=c*c; float A=dv*dv-c2,B=2.*(dv*ov-dot(d,o)*c2),C=ov*ov-dot(o,o)*c2; float D=B*B-4.*A*C; bool ins=ov>0.&&C>0.; if(D<0.) { t=vec2(0.,1e5); return ins; } D=sqrt(D); float t0=(-B-D)/(2.*A),t1=(-B+D)/(2.*A); if(t0>t1){ float x=t0;t0=t1;t1=x; } bool v0=ov+t0*dv>0.,v1=ov+t1*dv>0.;
 if(ins){ float e=1e5; if(t0>0.&&v0) e=t0; else if(t1>0.&&v1) e=t1; t=vec2(0.,e); return true; }
 if(v0&&v1){ if(t1<0.) return false; t=vec2(max(t0,0.),t1); return true; } if(v0){ if(t0<0.) return false; t=vec2(t0,1e5); return true; } if(v1){ if(t1<0.) return false; t=vec2(t1,1e5); return true; } return false; }
vec3 spot(vec3 d,float dist,vec4 s0,vec4 s1,vec3 col,float nz,float sz,float g,float decay){ vec2 t; if(!cone(uCam-s0.xyz,d,s1.xyz,s1.w,t)) return vec3(0.); t.y=min(min(t.y,dist),t.x+s0.w*2.2); if(t.y<=t.x) return vec3(0.); vec3 sum=vec3(0.); const int N=28; float len=t.y-t.x; 
 for(int i=0;i<N;i++){ float a=(float(i)+nz)/float(N); float k=mix(a,a*a,.6); float jac=mix(1.,2.*a,.6); vec3 p=uCam+d*(t.x+len*k); vec3 v=p-s0.xyz; float r=length(v)+1e-3; float c=dot(v/r,s1.xyz); float e=smoothstep(s1.w,mix(s1.w,1.,.7),c); sum+=e*dn(p)*exp(-r/s0.w)*sz/(r*r*decay+1.)*hgp(dot(d,v/r)*-1.,g)*jac; } return sum*len/float(N)*col; }
void main(){ float z=textureLod(tDep,vUv,0.).r; vec4 q=uVPI*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 P=q.xyz/q.w; vec3 d=P-uCam; float dist=length(d); d/=dist; if(z>.99999) dist=2e4; float nz=ign(gl_FragCoord.xy);
 // analytic height fog
 float b=1./uFogH; float dy=abs(d.y)<1e-4?1e-4:d.y; float D=min(max(dist-9.*uIn,dist*(1.-.93*uIn)*step(dist,9.)),2e4); float od=uFog*(exp(-max(uCam.y,0.)*b)*(1.-exp(clamp(-D*dy*b,-60.,40.)))/(dy*b)+.10*min(D,mix(9000.,2600.,step(.99999,z)))); od*=.9;
 float T=exp(-od); vec3 hd=normalize(vec3(d.x,max(d.y,.0)*.35+.035,d.z)); vec3 fc=textureLod(tDome,domeUV(hd),6.).rgb; fc=mix(fc,uAmb,.25); vec3 S=fc*(1.-T);
 // sun / moon shafts from the shadow map
 if(uShOn>.5){ float m=min(dist,110.); vec3 s=vec3(0.); const int N=20; float ph=hgp(dot(d,uL),.62); for(int i=0;i<N;i++){ float a=(float(i)+nz)/float(N); vec3 p=uCam+d*m*a*a; float inn=1.-uIn*.8*step(m*a*a,8.); vec4 sc=uSM*vec4(p,1.); sc.xyz/=sc.w; float l=(any(lessThan(sc.xy,vec2(0.)))||any(greaterThan(sc.xy,vec2(1.))))?1.:texture(tSh,vec3(sc.xy,sc.z-.0004)); s+=l*dn(p)*2.*a*inn; } S+=s*m/float(N)*uLc*ph*1.1; }
 S+=spot(d,dist,uB0,uB1,uBc,nz,3500.,.35,.02); if(uF0.w>0.) S+=spot(d,dist,uF0,uF1,uFc,nz,1.,.3,1.);
 for(int i=0;i<4;i++){ if(uPl[i].w<=0.) continue; vec3 L=uPl[i].xyz-uCam; float tb=dot(L,d),h=sqrt(max(dot(L,L)-tb*tb,1e-4)); float a0=atan(-tb/h),a1=atan((dist-tb)/h); S+=uPc[i]*uPl[i].w*(a1-a0)/h*dn(uPl[i].xyz)*.08; }
 o=vec4(S,T); if(any(isnan(o))) o=vec4(0.,0.,0.,1.); }`;
const COMP = HD + 'out vec4 o; uniform sampler2D tC,tV,tDep; uniform vec2 uVR;' + LIN + /* glsl */`void main(){ vec3 c=textureLod(tC,vUv,0.).rgb; float z=lin(textureLod(tDep,vUv,0.).r); vec2 p=vUv*uVR-.5; vec2 i=floor(p),f=p-i; vec4 s=vec4(0.); float w=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 u=(i+vec2(x,y)+.5)/uVR; float zz=lin(textureLod(tDep,u,0.).r); float k=((x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+.001)/(.01+abs(zz-z)/z); s+=textureLod(tV,u,0.)*k; w+=k; } s/=w; o=vec4(c*s.a+s.rgb,1.); }`;
const TAA = HD + /* glsl */`out vec4 o; uniform sampler2D tC,tH,tDep; uniform mat4 uVPI,uPrev; uniform vec2 uRes; uniform float uReset;
vec3 tm(vec3 c){ return c/(1.+max(max(c.r,c.g),c.b)*.6); } vec3 it(vec3 c){ return c/max(1e-4,1.-max(max(c.r,c.g),c.b)*.6); }
vec3 yc(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 cy(vec3 c){ float t=c.x-c.z; return vec3(t+c.y,c.x+c.z,t-c.y); }
vec3 cr(vec2 uv){ vec2 s=uRes,p=uv*s; vec2 c=floor(p-.5)+.5,f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f); vec2 w12=w1+w2,a=(c-1.)/s,b=(c+w2/w12)/s,d=(c+2.)/s; vec3 r=textureLod(tH,vec2(b.x,a.y),0.).rgb*w12.x*w0.y+textureLod(tH,vec2(a.x,b.y),0.).rgb*w0.x*w12.y+textureLod(tH,b,0.).rgb*w12.x*w12.y+textureLod(tH,vec2(d.x,b.y),0.).rgb*w3.x*w12.y+textureLod(tH,vec2(b.x,d.y),0.).rgb*w12.x*w3.y; return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),vec3(0.)); }
void main(){ vec2 e=1./uRes; vec3 m1=vec3(0.),m2=vec3(0.),cc=vec3(0.); float zm=1.; vec2 zo=vec2(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=vUv+vec2(x,y)*e; vec3 c=yc(tm(textureLod(tC,q,0.).rgb)); m1+=c; m2+=c*c; if(x==0&&y==0) cc=c; float z=textureLod(tDep,q,0.).r; if(z<zm){ zm=z; zo=vec2(x,y)*e; } }
 m1/=9.; vec3 sg=sqrt(max(m2/9.-m1*m1,vec3(0.))); vec4 p=uVPI*vec4((vUv+zo)*2.-1.,zm*2.-1.,1.); p/=p.w; vec4 h=uPrev*p; vec2 pv=h.xy/h.w*.5+.5-zo; float a=.07; if(uReset>.5||any(lessThan(pv,vec2(0.)))||any(greaterThan(pv,vec2(1.)))) a=1.; 
 vec3 hc=yc(tm(cr(pv))); vec3 lo=m1-1.25*sg,hi=m1+1.25*sg; vec3 ct=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4; vec3 dl=hc-ct; vec3 ad=abs(dl/ex); float mx=max(max(ad.x,ad.y),ad.z); if(mx>1.) hc=ct+dl/mx; float sp=length((pv-vUv)*uRes); a=max(a,min(sp*.004,.12)); 
 vec3 r=it(cy(mix(hc,cc,a))); if(any(isnan(r))||any(isinf(r))) r=vec3(0.); o=vec4(max(r,vec3(0.)),1.); }`;
const DOWN = HD + `out vec4 o; uniform sampler2D t; uniform vec2 e; uniform float uK; vec3 s(float x,float y){ return min(textureLod(t,vUv+vec2(x,y)*e,0.).rgb,vec3(300.)); } float kw(vec3 c){ return uK>.5?1./(1.+dot(c,vec3(.33))):1.; }
void main(){ vec3 a=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.25,b=(s(-2.,-2.)+s(0.,-2.)+s(-2.,0.)+s(0.,0.))*.25,c=(s(2.,-2.)+s(0.,-2.)+s(2.,0.)+s(0.,0.))*.25,d=(s(-2.,2.)+s(0.,2.)+s(-2.,0.)+s(0.,0.))*.25,f=(s(2.,2.)+s(0.,2.)+s(2.,0.)+s(0.,0.))*.25; float A=.5*kw(a),B=.125*kw(b),C=.125*kw(c),D=.125*kw(d),E=.125*kw(f); o=vec4((a*A+b*B+c*C+d*D+f*E)/(A+B+C+D+E),1.); }`;
const UP = HD + `out vec4 o; uniform sampler2D t,tB; uniform vec2 e; uniform float uW; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=textureLod(t,vUv+vec2(x,y)*e,0.).rgb*float((2-abs(x))*(2-abs(y)))/16.; o=vec4(mix(textureLod(tB,vUv,0.).rgb,c,uW),1.); }`;
const EXPO = HD + `out vec4 o; uniform sampler2D t,tP; uniform float uDt,uLo,uHi,uReset; void main(){ float s=0.,w=0.; for(int y=0;y<20;y++)for(int x=0;x<20;x++){ vec2 u=(vec2(x,y)+.5)/20.; float l=dot(textureLod(t,u,0.).rgb,vec3(.2126,.7152,.0722)); float k=exp(-dot(u-.5,u-.5)*3.5); s+=log2(clamp(l,1e-5,60.))*k; w+=k; } float g=exp2(s/w); float e=clamp(.23/pow(g,.86),uLo,uHi); float p=texelFetch(tP,ivec2(0),0).r; if(!(p>0.)||uReset>.5) p=e; float sp=e<p?2.6:1.1; o=vec4(exp2(mix(log2(p),log2(e),1.-exp(-uDt*sp)))); }`;
const FINAL = HASH + HD + /* glsl */`out vec4 o; uniform sampler2D tC,tB,tE; uniform vec2 uRes; uniform float uTime,uFade,uGrain,uVig,uSharp,uEV,uWarm,uDrops,uRed; uniform vec3 uTint;
vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.22)); v=l*0.+mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.24); const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return clamp(pow(max(i*v,0.),vec3(2.2)),0.,1.); }
vec3 sr(vec3 c){ return mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c)); }
void main(){ vec2 e=1./uRes,uv=vUv; vec2 cc=uv-.5; 
 if(uDrops>0.){ for(int k=0;k<2;k++){ float s=k==0?9.:17.; vec2 g=uv*vec2(uRes.x/uRes.y,1.)*s; g.y+=uTime*(.05+.03*float(k)); vec2 i=floor(g),f=fract(g)-.5; vec2 h=hash22(i+float(k)*31.); float life=fract(uTime*.12+h.x*9.); vec2 q=f-(h-.5)*.6; float r=length(q*vec2(1.,.8)); float R=.16*h.y*smoothstep(0.,.05,life)*smoothstep(1.,.4,life); if(r<R&&h.x>1.-uDrops*.5) uv-=q*(1.-r/R)*.16; } }
 float ca=dot(cc,cc)*.0022; vec3 c; c.r=textureLod(tC,uv+cc*ca,0.).r; c.g=textureLod(tC,uv,0.).g; c.b=textureLod(tC,uv-cc*ca,0.).b;
 vec3 n=(textureLod(tC,uv+vec2(e.x,0.),0.).rgb+textureLod(tC,uv-vec2(e.x,0.),0.).rgb+textureLod(tC,uv+vec2(0.,e.y),0.).rgb+textureLod(tC,uv-vec2(0.,e.y),0.).rgb)*.25; vec3 sh=c-n; c=max(c+clamp(sh*uSharp,-c*.35,c*.35),0.);
 c=mix(c,textureLod(tB,uv,0.).rgb,.055); float ex=texelFetch(tE,ivec2(0),0).r*exp2(uEV); c*=ex; float L=dot(c,vec3(.2126,.7152,.0722)); float ng=smoothstep(12.,120.,ex); c=mix(c,L*vec3(.78,.95,1.18),ng*.45*smoothstep(.35,.0,L)); c*=uTint; c*=1.-uVig*smoothstep(.15,.85,dot(cc,cc)*1.9);
 c=sr(agx(c*1.35)); float gl=dot(c,vec3(.33)); vec2 gp=gl_FragCoord.xy+fract(uTime*7.31)*vec2(311.,173.); float g=(hash12(gp)+hash12(gp+71.)-1.); c+=g*uGrain*(.35+.65*(1.-gl)); c=mix(vec3(dot(c,vec3(.33))),c,1.-uRed); o=vec4(c*uFade,1.); }`;

export class Post {
  constructor(r, sky, q) {
    this.r = r; this.q = q; this.sky = sky; const V3 = () => U(new THREE.Vector3()), M = () => U(new THREE.Matrix4()), V4 = () => U(new THREE.Vector4(0, 0, 0, 1));
    this.near = U(.05); this.far = U(1e4); const nf = { uNear: this.near, uFar: this.far };
    this.ao = new Pass(AO, { tDep: U(null), uPI: M(), uP: M(), uRes: U(new THREE.Vector2()), uFrame: U(0), ...nf }); this.aob = new Pass(AOB, { tAO: U(null), tDep: U(null), uDir: U(new THREE.Vector2()), ...nf });
    this.res = new Pass(RES, { tC: U(null), tAO: U(null), tDep: U(null) }); this.copy = new Pass(COPY, { t: U(null) });
    this.vol = new Pass(VOL, { tDep: U(null), tDome: U(sky.dome.texture), tSh: U(null), uVPI: M(), uSM: M(), uCam: V3(), uL: V3(), uLc: V3(), uAmb: V3(), uBc: V3(), uB0: V4(), uB1: V4(), uF0: V4(), uF1: V4(), uFc: V3(), uFrame: U(0), uTime: U(0), uFog: U(.0002), uFogH: U(120), uIn: U(0), uShOn: U(0), uRainA: U(0), uWind: U(new THREE.Vector2(1, 0)), uPl: U([0, 1, 2, 3].map(() => new THREE.Vector4())), uPc: U([0, 1, 2, 3].map(() => new THREE.Vector3())), ...nf });
    this.comp = new Pass(COMP, { tC: U(null), tV: U(null), tDep: U(null), uVR: U(new THREE.Vector2()), ...nf });
    this.taa = new Pass(TAA, { tC: U(null), tH: U(null), tDep: U(null), uVPI: M(), uPrev: M(), uRes: U(new THREE.Vector2()), uReset: U(1) });
    this.down = new Pass(DOWN, { t: U(null), e: U(new THREE.Vector2()), uK: U(0) }); this.up = new Pass(UP, { t: U(null), tB: U(null), e: U(new THREE.Vector2()), uW: U(.6) });
    this.exp = new Pass(EXPO, { t: U(null), tP: U(null), uDt: U(0), uLo: U(.05), uHi: U(60), uReset: U(1) }); this.eRT = [0, 1].map(() => RT(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.fin = new Pass(FINAL, { tC: U(null), tB: U(null), tE: U(null), uRes: U(new THREE.Vector2()), uTime: U(0), uFade: U(1), uGrain: U(.035), uVig: U(.42), uSharp: U(.55), uEV: U(0), uWarm: U(0), uDrops: U(0), uRed: U(0), uTint: U(new THREE.Vector3(1, 1, 1)) });
    this.frame = 0; this.reset = 2; this.prev = new THREE.Matrix4(); this.rts = [];
  }
  size(w, h) {
    this.rts.forEach(x => x.dispose()); const mk = (...a) => { const x = RT(...a); this.rts.push(x); return x; }; this.w = w; this.h = h; const hw = w >> 1, hh = h >> 1;
    const dt = new THREE.DepthTexture(w, h, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter; this.main = mk(w, h, { depthBuffer: true, depthTexture: dt }); this.rcol = mk(w, h, { count: 2 }); Object.assign(this.rcol.textures[1], { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.ao0 = mk(hw, hh, { type: THREE.UnsignedByteType }); this.ao1 = mk(hw, hh, { type: THREE.UnsignedByteType }); this.vrt = mk(hw, hh); this.crt = mk(w, h); this.hist = [mk(w, h), mk(w, h)]; this.bl = []; let bw = hw, bh = hh; for (let i = 0; i < 7 && bh > 4; i++) { this.bl.push([mk(bw, bh), mk(bw, bh)]); bw >>= 1; bh >>= 1; } this.reset = 2; this.cur = 0;
  }
  render(st) { // st: scene, water, fx, cam, lights...
    const r = this.r, cam = st.cam, m = this.main, dep = m.depthTexture, f = this.frame++; this.near.value = cam.near; this.far.value = cam.far;
    const hl = (i, b) => { let a = 0, x = 1 / b; while (i > 0) { a += (i % b) * x; i = Math.floor(i / b); x /= b; } return a; }; const j = f % 16 + 1;
    cam.updateProjectionMatrix(); const vpN = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const jx = (hl(j, 2) - .5) * 2 / this.w, jy = (hl(j, 3) - .5) * 2 / this.h; cam.projectionMatrix.elements[8] += jx; cam.projectionMatrix.elements[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const vpi = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    r.setRenderTarget(m); r.setClearColor(0, 1); r.clear(); r.autoClear = false; this.sky.drawScreen(cam, m); r.setRenderTarget(m); r.render(st.scene, cam);
    const a = this.ao.u; a.tDep.value = dep; a.uPI.value.copy(cam.projectionMatrixInverse); a.uP.value.copy(cam.projectionMatrix); a.uRes.value.set(this.ao0.width, this.ao0.height); a.uFrame.value = f; this.ao.render(r, this.ao0);
    const b = this.aob.u; b.tDep.value = dep; b.tAO.value = this.ao0.texture; b.uDir.value.set(1 / this.ao0.width, 0); this.aob.render(r, this.ao1); b.tAO.value = this.ao1.texture; b.uDir.value.set(0, 1 / this.ao0.height); this.aob.render(r, this.ao0);
    const s = this.res.u; s.tC.value = m.texture; s.tAO.value = this.ao0.texture; s.tDep.value = dep; this.res.render(r, this.rcol); this.copy.u.t.value = this.rcol.textures[0]; this.copy.render(r, m);
    const w = st.ocean.u; w.tCol.value = this.rcol.textures[0]; w.tDep.value = this.rcol.textures[1]; w.uRes.value.set(this.w, this.h); w.uNear.value = cam.near; w.uFar.value = cam.far; w.uCam.value.copy(cam.matrixWorld.elements.length ? new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld) : cam.position);
    r.setRenderTarget(m); if (st.ocean.mesh.visible) r.render(st.ocean.scene, cam);
    const v = this.vol.u; v.tDep.value = dep; v.uVPI.value.copy(vpi); v.uCam.value.setFromMatrixPosition(cam.matrixWorld); v.uFrame.value = f; const sh = st.sunShadow; if (sh?.map?.depthTexture) { v.tSh.value = sh.map.depthTexture; v.uSM.value.copy(sh.matrix); v.uShOn.value = 1; } else v.uShOn.value = 0; this.vol.render(r, this.vrt);
    const c = this.comp.u; c.tC.value = m.texture; c.tV.value = this.vrt.texture; c.tDep.value = dep; c.uVR.value.set(this.vrt.width, this.vrt.height); this.comp.render(r, this.crt); this.copy.u.t.value = this.crt.texture; this.copy.render(r, m); if (st.fx) { r.setRenderTarget(m); r.render(st.fx, cam); }
    const t = this.taa.u, nx = this.hist[this.cur ^ 1]; t.tC.value = m.texture; t.tH.value = this.hist[this.cur].texture; t.tDep.value = dep; t.uVPI.value.copy(vpi); t.uPrev.value.copy(this.prev); t.uRes.value.set(this.w, this.h); t.uReset.value = this.reset > 0 ? 1 : 0; this.taa.render(r, nx); this.cur ^= 1; this.prev.copy(vpN);
    let out = nx.texture; if (st.late?.visible) { this.copy.u.t.value = nx.texture; this.copy.render(r, m); r.setRenderTarget(m); r.render(st.late, cam); out = m.texture; } let src = out, sw = this.w, shh = this.h; this.bl.forEach(([d], i) => { this.down.u.t.value = src; this.down.u.e.value.set(1 / sw, 1 / shh); this.down.u.uK.value = i ? 0 : 1; this.down.render(r, d); src = d.texture; sw = d.width; shh = d.height; });
    let acc = this.bl.at(-1)[0]; for (let i = this.bl.length - 2; i >= 0; i--) { const [d, o] = this.bl[i]; this.up.u.t.value = acc.texture; this.up.u.tB.value = d.texture; this.up.u.e.value.set(1 / acc.width, 1 / acc.height); this.up.render(r, o); acc = o; }
    const e = this.exp.u; e.t.value = this.bl[3][0].texture; e.tP.value = this.eRT[f & 1].texture; e.uDt.value = st.dt; e.uReset.value = this.reset > 0 ? 1 : 0; this.exp.render(r, this.eRT[(f + 1) & 1]); this.reset--;
    const o = this.fin.u; o.tC.value = out; o.tB.value = acc.texture; o.tE.value = this.eRT[(f + 1) & 1].texture; o.uRes.value.set(this.w, this.h); o.uTime.value = st.time % 100; this.fin.render(r, null);
    cam.updateProjectionMatrix();
  }
}
