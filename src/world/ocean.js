import { JETTY as J } from './layout.js';
import * as THREE from 'three';
import { Pass, RT } from '../gfx/pass.js';
import { HASH, DOME } from '../gfx/glsl.js';
const N = 256, L = [512, 97, 19], F = 6;
const H = `precision highp float; in vec2 vUv; const float PI=3.14159265359, G=9.81; const float N=${N}.;\n`;
const INIT = H + /* glsl */`out vec4 o; uniform sampler2D tG; uniform float uL,uLo,uHi,uWind,uDir,uSwell,uAmp;
float jon(float w,float U,float fetch,float gm){ float a=.076*pow(U*U/(fetch*G),.22), wp=22.*pow(G*G/(U*fetch),1./3.); float s=w<=wp?.07:.09; float r=exp(-(w-wp)*(w-wp)/(2.*s*s*wp*wp)); return a*G*G/pow(w,5.)*exp(-1.25*pow(wp/w,4.))*pow(gm,r); }
float dirS(float th,float s){ float n=s<5.?-.000564*s*s*s*s+.00776*s*s*s-.044*s*s+.192*s+.163:-4.8e-8*s*s*s*s+1.07e-5*s*s*s-9.53e-4*s*s+5.9e-2*s+.393; return n*pow(abs(cos(th*.5)),2.*s); }
vec2 h0(vec2 idx,vec4 g){ vec2 n=mix(idx,idx-N,step(N*.5,idx)); vec2 k=2.*PI/uL*n; float kl=length(k); if(kl<uLo||kl>=uHi||kl<1e-5) return vec2(0.);
 float w=sqrt(G*kl), dw=.5*G/w, th=atan(k.y,k.x), dk=2.*PI/uL;
 float U=uWind, S=jon(w,U,180000.,3.3), wp=22.*pow(G*G/(U*180000.),1./3.); float sp=w>wp?9.77*pow(w/wp,-2.5):6.97*pow(w/wp,5.);
 float D=mix(2./PI*pow(max(0.,cos(th-uDir)),2.)*.5+.02,dirS(th-uDir,clamp(sp,.1,40.)),.7);
 float sw=.45*uSwell*uSwell*exp(-pow((w-.62)/.07,2.))*dirS(th-uDir-.7,20.);
 float s=(S*D+sw)*exp(-kl*kl*.0004); return g.xy/sqrt(2.)*sqrt(2.*s*dw/kl*dk*dk)*uAmp; }
void main(){ vec2 i=floor(gl_FragCoord.xy); vec2 m=mod(N-i,N); o=vec4(h0(i,texelFetch(tG,ivec2(i),0)),h0(m,texelFetch(tG,ivec2(m),0))*vec2(1.,-1.)); }`;
const SPEC = H + /* glsl */`layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D tH; uniform float uL,uT; vec2 cm(vec2 x,vec2 y){return vec2(x.x*y.x-x.y*y.y,x.x*y.y+x.y*y.x);} vec2 add(vec2 p,vec2 q){ return vec2(p.x-q.y,p.y+q.x);} 
void main(){ vec2 i=floor(gl_FragCoord.xy); vec2 n=mix(i,i-N,step(N*.5,i)); vec2 k=2.*PI/uL*n; float kl=max(length(k),1e-5); float w=sqrt(G*kl); vec4 h=texelFetch(tH,ivec2(i),0); vec2 e=vec2(cos(w*uT),sin(w*uT));
 vec2 H=cm(h.xy,e)+cm(h.zw,vec2(e.x,-e.y)); vec2 iH=vec2(-H.y,H.x);
 vec2 Dx=iH*k.x/kl,Dz=iH*k.y/kl,Dxz=-H*k.x*k.y/kl,Dyx=iH*k.x,Dyz=iH*k.y,Dxx=-H*k.x*k.x/kl,Dzz=-H*k.y*k.y/kl; a=vec4(add(Dx,Dz),add(H,Dxz)); b=vec4(add(Dyx,Dyz),add(Dxx,Dzz)); }`;
const FFT = H + /* glsl */`layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D tA,tB; uniform float uS; uniform int uV; vec4 cm(vec2 w,vec4 y){return vec4(w.x*y.xz-w.y*y.yw,w.x*y.yw+w.y*y.xz).xzyw;}
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float i=float(uV==0?c.x:c.y); float e=floor(i/uS)*(uS*.5)+mod(i,uS*.5); int ei=int(e+.5),oi=ei+${N / 2}; ivec2 p0=uV==0?ivec2(ei,c.y):ivec2(c.x,ei),p1=uV==0?ivec2(oi,c.y):ivec2(c.x,oi);
 float t=2.*PI*i/uS; vec2 w=vec2(cos(t),sin(t)); a=texelFetch(tA,p0,0)+cm(w,texelFetch(tA,p1,0)); b=texelFetch(tB,p0,0)+cm(w,texelFetch(tB,p1,0)); }`;
const FIN = H + /* glsl */`layout(location=0) out vec4 d; layout(location=1) out vec4 s; uniform sampler2D tA,tB,tOld; uniform float uLam,uDt,uFoam; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(tA,c,0),b=texelFetch(tB,c,0);
 float jx=1.+uLam*b.z,jz=1.+uLam*b.w,jxz=uLam*a.w; float J=jx*jz-jxz*jxz; float old=texelFetch(tOld,c,0).a; float f=max(old-uDt*.32*max(old,.35),clamp((uFoam-J)*1.6,0.,1.6)); d=vec4(uLam*a.x,a.z,uLam*a.y,f); s=vec4(b.x,b.y,uLam*b.z,uLam*b.w); }`;

export const OCEAN_VS = /* glsl */`
precision highp float; in float lvl; uniform sampler2D tD0,tD1,tD2,tHgt; uniform vec3 uCam; uniform float uCell,uHalf,uSize; out vec3 vW; out vec2 vP; out float vAtt;
float hgt(vec2 p){ vec2 u=p/uSize+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return -30.; return textureLod(tHgt,u,0.).r; }
void main(){ float c=uCell*exp2(lvl); vec2 org=floor(uCam.xz/(2.*c)+.5)*2.*c; vec2 g=position.xz; 
 vec2 rel=abs(org+g*c-uCam.xz)/(uHalf*c); float al=clamp((max(rel.x,rel.y)-.72)/.2,0.,1.); g-=(fract(g*.5)*2.)*al; vec2 p=org+g*c;
 float dist=length(p-uCam.xz); float l=lvl+al; vec3 D=vec3(0.);
 D+=textureLod(tD0,p/${L[0]}.,max(0.,l-3.)).xyz*(1.-smoothstep(4000.,9000.,dist));
 D+=textureLod(tD1,p/${L[1]}.,max(0.,l-.6)).xyz*(1.-smoothstep(300.,900.,dist));
 D+=textureLod(tD2,p/${L[2]}.,l+1.7).xyz*(1.-smoothstep(30.,90.,dist));
 float h=hgt(p); float att=smoothstep(.6,-13.,h); att=mix(.10,1.,att); { vec2 ja=vec2(${J.x.toFixed(1)},${J.z.toFixed(1)}),jd=vec2(${J.dx.toFixed(2)},${J.dz.toFixed(2)}); float sd=length(p-ja-jd*clamp(dot(p-ja,jd),0.,${J.len.toFixed(1)})); att*=mix(.24,1.,smoothstep(5.,50.,sd)); } vAtt=att; D*=vec3(att); vW=vec3(p.x+D.x,D.y,p.y+D.z); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const OCEAN_FS = HASH + DOME + /* glsl */`
precision highp float; in vec3 vW; in vec2 vP; in float vAtt; out vec4 o; uniform sampler2D tS0,tS1,tS2,tD0,tD1,tD2,tHgt,tDome,tCol,tDep; uniform vec3 uCam,uL,uLc,uAmb,uDeep; uniform vec2 uRes; uniform float uTime,uSize,uNear,uFar,uFoamA,uRain; uniform vec4 uB0,uB1; uniform vec3 uBc; uniform vec4 uPl0; uniform vec3 uPlc; uniform vec4 uYk;
float lin(float z){ return uNear*uFar/(uFar-z*(uFar-uNear)); }
float hgt(vec2 p){ vec2 u=p/uSize+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return -30.; return texture(tHgt,u).r; }
float ggx(float nh,float r){ float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
// uB0: beam origin + range, uB1: direction + cos(half angle)
float beam(vec3 p,out vec3 l){ vec3 v=p-uB0.xyz; float d=length(v); l=-v/d; float c=dot(v/d,uB1.xyz); float s=smoothstep(uB1.w,mix(uB1.w,1.,.6),c); return s*exp(-d/uB0.w)*3500./(d*d*.02+900.); }
void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; 
 vec4 s0=texture(tS0,vP/${L[0]}.),s1=texture(tS1,vP/${L[1]}.),s2=texture(tS2,vP/${L[2]}.); float f1=1.-smoothstep(500.,2500.,dist),f2=1.-smoothstep(60.,260.,dist);
 vec4 s=(s0+s1*f1+s2*f2); s*=mix(.35,1.,vAtt); vec2 sl=s.xy/(1.+s.zw*step(.5,vAtt)); 
 // rain ripples
 if(uRain>0.&&dist<45.){ for(int k=0;k<2;k++){ vec2 q=vP*(3.2+float(k)*1.7)+float(k)*9.3,i=floor(q),f=fract(q)-.5; vec2 h=hash22(i+floor(uTime*1.4+hash12(i)*7.)*13.7); float ph=fract(uTime*1.4+hash12(i)*7.); vec2 r=f-(h-.5)*.5; float d=length(r); float w=sin((d-ph*.42)*70.)*exp(-pow((d-ph*.42)*22.,2.))*(1.-ph); sl+=r/max(d,.01)*w*.55*uRain*(1.-smoothstep(15.,45.,dist)); } }
 vec3 n=normalize(vec3(-sl.x,1.,-sl.y)); if(dot(n,V)<0.) n=normalize(n+V*(.02-dot(n,V)));
 float rough=mix(.045,.24,smoothstep(20.,2500.,dist))+uRain*.05; 
 float nv=max(dot(n,V),.0); float Fr=.02+.98*pow(1.-nv,5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
 vec3 R=reflect(-V,n); R.y=abs(R.y)*.96+.04*smoothstep(0.,1.,rough*4.); R=normalize(R); vec3 refl=textureLod(tDome,domeUV(R),1.+rough*14.).rgb;
 vec3 nf=normalize(mix(n,vec3(0,1,0),.0));
 vec3 Hh=normalize(uL+V); float spec=ggx(max(dot(nf,Hh),0.),rough+.03)*(.02+.98*pow(1.-max(dot(V,Hh),0.),5.))/(4.*max(.12,max(dot(n,V),dot(n,uL)))); spec*=smoothstep(-.02,.06,uL.y); vec3 sp=uLc*min(spec,60.)*max(dot(n,uL),.05);
 // refraction and depth
 vec2 uv=gl_FragCoord.xy/uRes; float z0=lin(texture(tDep,uv).r),zw=lin(gl_FragCoord.z); vec2 off=n.xz*vec2(.06,.06)*clamp((z0-zw)*.4,0.,1.)/(1.+dist*.08); float z1=lin(texture(tDep,uv+off).r); if(z1<zw){ off=vec2(0.); z1=z0; }
 float th=max(z1-zw,0.)*(dist/zw); float hS=hgt(vP); float vd=max(vW.y-hS,0.); 
 vec3 bg=textureLod(tCol,uv+off,0.).rgb; vec3 sigma=vec3(.46,.15,.13)*1.5; vec3 T=exp(-sigma*min(th,60.)*1.15); if(texture(tDep,uv+off).r>.99999) T=vec3(0.);
 // body scattering
 float cr=clamp(vW.y*.22+.25,0.,1.6); float ph=pow(max(0.,dot(-V,normalize(uL+n*.35))),4.); vec3 body=uDeep*(uAmb*1.1+uLc*.05*max(uL.y,.0)) + vec3(.018,.068,.058)*uLc*(ph*cr*.45+max(0.,dot(n,uL))*.018)*vAtt;
 vec3 bl; float bm=beam(vW,bl); vec3 BL=uBc*bm; vec3 Hb=normalize(bl+V); body+=vec3(.060,.070,.052)*BL*.35; sp+=BL*ggx(max(dot(n,Hb),0.),.16)*.03;
 vec3 pv=uPl0.xyz-vW; float pd=length(pv); vec3 PL=uPlc*uPl0.w/(pd*pd+.3); sp+=PL*ggx(max(dot(n,normalize(pv/pd+V)),0.),.12)*.03; body+=vec3(.02,.06,.05)*PL*.3;
 vec3 water=mix(body,bg,T);
 // foam
 vec2 fw=vP; float fA=texture(tD0,vP/${L[0]}.).a+texture(tD1,vP/${L[1]}.).a*f1*.8+texture(tD2,vP/${L[2]}.).a*f2*.25; fA*=uFoamA*smoothstep(.15,.6,vAtt);
 float n1=fbm(fw*.9+uTime*.02),n2=fbm(fw*4.3-uTime*.05),n3=vnoise(fw*19.); float tex=n1*.5+n2*.38+n3*.12; 
 float shore=smoothstep(2.6,.05,vd)*step(-20.,hS); float run=.5+.5*sin(vd*3.4+uTime*1.15+n1*7.); shore*=mix(.25,.82,run); float surf=smoothstep(9.,2.,vd)*smoothstep(.15,.9,vW.y+n1*.7)*.7*step(-20.,hS);
 float tf=smoothstep(.45,.02,th)*.8; float cv=clamp(fA*.75+shore*.95+surf+tf,0.,1.4); float foam=smoothstep(1.-cv,1.18-cv*.72,tex+.06)*clamp(cv*1.6,0.,1.); foam=max(foam,cv*.16*smoothstep(.2,.7,n1));
 vec3 fl=uAmb*.95+uLc*(max(dot(n,uL),0.)*.75+.12)/PI*1.1+BL*.30+PL*.3; vec3 fc=vec3(.86,.9,.92)*fl*(.72+.28*n3);
 vec3 c=mix(water,refl,Fr*(1.-foam*.85))+sp*(1.-foam); c=mix(c,fc,foam*.92);
 // yakamoz: plankton lights up where the ghost boat stirs the water
 if(uYk.w>.003){ vec2 q=vW.xz-uYk.xy; vec2 dr=vec2(cos(uYk.z),sin(uYk.z)); float al=-dot(q,dr),la=abs(dot(q,vec2(-dr.y,dr.x))); float w=2.6+max(al,0.)*.17; float hull=exp(-pow(max(abs(al)-5.,0.)*.6,2.)-pow(la*.42,2.)); float arm=exp(-pow((la-w)*.55,2.))*step(-5.,al)*exp(-max(al,0.)/42.); float mid=exp(-pow(la/(2.+max(al,0.)*.05),2.))*step(0.,al)*exp(-al/85.); float m=hull*1.1+arm*.8+mid*.9; float far=exp(-dot(q,q)/2600.)*.05*smoothstep(.45,.75,n1); float n5=fbm(fw*1.9+n.xz*2.); float sw=smoothstep(.38,.85,n5)*smoothstep(.3,.75,n2)*1.1+pow(vnoise(fw*27.),9.)*9.*(1.-smoothstep(20.,120.,dist))+smoothstep(.1,.5,length(sl))*.12; c+=vec3(.004,.062,.085)*uYk.w*(m+far)*sw; }
 o=vec4(c,1.); }`;

export class Ocean {
  constructor(r, shared) {
    this.r = r; const U = v => ({ value: v }), R = THREE.RepeatWrapping; let sd = 77; const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const f = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.init = new Pass(INIT, { tG: U(null), uL: U(1), uLo: U(0), uHi: U(0), uWind: U(8), uDir: U(0), uSwell: U(.5), uAmp: U(1) });
    this.spec = new Pass(SPEC, { tH: U(null), uL: U(1), uT: U(0) }); this.fft = new Pass(FFT, { tA: U(null), tB: U(null), uS: U(2), uV: U(0) });
    this.fin = new Pass(FIN, { tA: U(null), tB: U(null), tOld: U(null), uLam: U(1), uDt: U(0), uFoam: U(.6) });
    this.pp = [0, 1].map(() => RT(N, N, { ...f, count: 2 }));
    const k1 = 2 * Math.PI / L[1] * F, k2 = 2 * Math.PI / L[2] * F, cut = [[1e-4, k1], [k1, k2], [k2, 9999]];
    this.c = L.map((l, i) => { const g = new Float32Array(N * N * 4); for (let j = 0; j < g.length; j += 2) { const a = Math.sqrt(-2 * Math.log(1 - rnd())), b = 2 * Math.PI * rnd(); g[j] = a * Math.cos(b); g[j + 1] = a * Math.sin(b); }
      const t = new THREE.DataTexture(g, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
      const out = [0, 1].map(() => { const x = RT(N, N, { count: 2, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, wrapS: R, wrapT: R, anisotropy: 8 }); return x; });
      return { l, cut: cut[i], g: t, h: RT(N, N, f), out, cur: 0 }; });
    this.wind = 8; this.dir = .6; this.swell = .6; this.foam = .62; this.key = '';
    // clipmap
    const M = 160, half = M / 2, lv = 10, pos = [], la = [], idx = []; for (let k = 0; k < lv; k++) { const b = pos.length / 3; for (let y = 0; y <= M; y++) for (let x = 0; x <= M; x++) { pos.push(x - half, 0, y - half); la.push(k); }
      const q = half / 2 - 3; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const X = x - half, Y = y - half; if (k && X >= -q && X < q && Y >= -q && Y < q) continue; const a = b + y * (M + 1) + x; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('lvl', new THREE.Float32BufferAttribute(la, 1)); geo.setIndex(idx);
    const none = new THREE.DataTexture(new Float32Array([-30]), 1, 1, THREE.RedFormat, THREE.FloatType); none.needsUpdate = true;
    const V3 = () => U(new THREE.Vector3()), V4 = () => U(new THREE.Vector4(0, 0, 0, 1));
    this.u = { tD0: U(null), tD1: U(null), tD2: U(null), tS0: U(null), tS1: U(null), tS2: U(null), tHgt: U(none), tDome: U(null), tCol: U(null), tDep: U(null), uCam: V3(), uL: V3(), uLc: V3(), uAmb: V3(), uDeep: U(new THREE.Vector3(.012, .05, .058)), uRes: U(new THREE.Vector2()), uTime: U(0),
      uSize: U(1), uNear: U(.05), uFar: U(1e4), uCell: U(.22), uHalf: U(half), uFoamA: U(1), uRain: U(0), uB0: V4(), uB1: V4(), uBc: V3(), uPl0: V4(), uPlc: V3(), uYk: U(new THREE.Vector4(0, 0, 0, 0)), ...shared };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: OCEAN_VS, fragmentShader: OCEAN_FS, uniforms: this.u, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    // height probes with async readback
    this.probe = new Pass(H + `out vec4 o; uniform sampler2D tD0,tD1; uniform vec4 uP[8]; void main(){ vec2 p=uP[int(gl_FragCoord.x)].xy,q=p; vec3 d; for(int i=0;i<3;i++){ d=textureLod(tD0,q/${L[0]}.,0.).xyz+textureLod(tD1,q/${L[1]}.,1.).xyz; q=p-d.xz; } o=vec4(d,1.); }`, { tD0: this.u.tD0, tD1: this.u.tD1, uP: U(Array.from({ length: 8 }, () => new THREE.Vector4())) });
    this.pRT = RT(8, 1, f); this.pBuf = new Float32Array(32); this.heights = new Float32Array(8); this.busy = false;
  }
  update(dt, t) {
    const r = this.r, key = [this.wind.toFixed(1), this.dir.toFixed(2), this.swell.toFixed(2)].join();
    if (key !== this.key) { this.key = key; const u = this.init.u; u.uWind.value = this.wind; u.uDir.value = this.dir; u.uSwell.value = this.swell; for (const c of this.c) { u.tG.value = c.g; u.uL.value = c.l; u.uLo.value = c.cut[0]; u.uHi.value = c.cut[1]; this.init.render(r, c.h); } }
    this.c.forEach((c, i) => { let [a, b] = this.pp; this.spec.u.tH.value = c.h.texture; this.spec.u.uL.value = c.l; this.spec.u.uT.value = t; this.spec.render(r, a);
      for (let v = 0; v < 2; v++) for (let s = 2; s <= N; s *= 2) { const u = this.fft.u; u.uV.value = v; u.uS.value = s; u.tA.value = a.textures[0]; u.tB.value = a.textures[1]; this.fft.render(r, b);[a, b] = [b, a]; }
      const u = this.fin.u, old = c.out[c.cur], nx = c.out[c.cur ^= 1]; u.tA.value = a.textures[0]; u.tB.value = a.textures[1]; u.tOld.value = old.textures[0]; u.uDt.value = dt; u.uFoam.value = this.foam; u.uLam.value = 1.05; this.fin.render(r, nx);
      this.u['tD' + i].value = nx.textures[0]; this.u['tS' + i].value = nx.textures[1]; });
    this.u.uTime.value = t;
    if (!this.busy) { this.busy = true; this.probe.render(r, this.pRT); r.readRenderTargetPixelsAsync(this.pRT, 0, 0, 8, 1, this.pBuf).then(() => { for (let i = 0; i < 8; i++) this.heights[i] = this.pBuf[i * 4 + 1]; this.busy = false; }).catch(() => { this.busy = false; }); }
  }
  setProbe(i, x, z) { this.probe.u.uP.value[i].set(x, z, 0, 0); }
}
