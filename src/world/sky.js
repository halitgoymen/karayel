import * as THREE from 'three';
import { Pass, RT } from '../gfx/pass.js';
import { HASH, DOME, ATMOS } from '../gfx/glsl.js';

const NOISE3 = HASH + /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform float uZ; uniform int uMode;
float h3(vec3 p,float r){ return hash13(mod(p,r)+1.7); }
float vn(vec3 p,float r){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h3(i,r),h3(i+vec3(1,0,0),r),f.x),mix(h3(i+vec3(0,1,0),r),h3(i+vec3(1,1,0),r),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1),r),h3(i+vec3(1,0,1),r),f.x),mix(h3(i+vec3(0,1,1),r),h3(i+vec3(1,1,1),r),f.x),f.y),f.z); }
float wo(vec3 p,float r){ vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
 vec3 g=vec3(x,y,z); vec3 q=g+hash33(mod(i+g,r)+3.1)-f; d=min(d,dot(q,q)); } return 1.-sqrt(d); }
float wf(vec3 p,float f){ return wo(p*f,f)*.625+wo(p*f*2.,f*2.)*.25+wo(p*f*4.,f*4.)*.125; }
void main(){ vec3 p=vec3(vUv,uZ);
 if(uMode==0){ float pf=0.,a=.5,f=4.; for(int i=0;i<5;i++){ pf+=a*vn(p*f,f); f*=2.; a*=.5; }
  pf=clamp(pf*1.05,0.,1.); float w=wf(p,4.); float pw=mix(1.,pf,.55); pw=clamp((pf-(1.-w)*.6)/(1.-(1.-w)*.6)*1.25,0.,1.);
  o=vec4(pw,wf(p,8.),wf(p,14.),wf(p,22.)); }
 else o=vec4(wf(p,3.),wf(p,6.),wf(p,9.),vn(p*8.,8.)); }`;

const WMAP = HASH + /* glsl */`precision highp float; in vec2 vUv; out vec4 o; float vt(vec2 p,float r){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash12(mod(i,r)),hash12(mod(i+vec2(1,0),r)),f.x),mix(hash12(mod(i+vec2(0,1),r)),hash12(mod(i+vec2(1,1),r)),f.x),f.y); }
void main(){ vec2 p=vUv*32.; float a=.5,s=0.,r=32.; for(int i=0;i<5;i++){ s+=a*vt(p+float(i)*13.,r); p*=2.; r*=2.; a*=.5; } o=vec4(s,vt(vUv*160.+9.,160.),0.,1.); }`;
const MERGE = `precision highp float; out vec4 o; uniform sampler2D t; uniform ivec2 uO; uniform float uFull; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); if(uFull<.5&&(p&3)!=uO) discard; o=uFull>.5?textureLod(t,gl_FragCoord.xy/vec2(textureSize(t,0)*4),0.):texelFetch(t,p>>2,0); }`;
const DOME_FS = HASH + DOME + ATMOS + /* glsl */`
precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o;
uniform sampler3D tN,tD; uniform sampler2D tW; uniform ivec2 uO; uniform vec3 uSun,uSunE,uSunC,uMoon,uMoonE,uAmbTop,uAmbBot; uniform vec2 uWind; uniform float uCover,uDens,uTime,uFull,uCirrus,uHaze; uniform int uFrame; uniform vec2 uRes; uniform vec3 uHazeCol;
const float R0=RG+650., R1=RG+3000.;
float remap(float v,float a,float b,float c,float d){ return c+(clamp(v,a,b)-a)*(d-c)/(b-a); }
float cov(vec2 p){ vec2 w=texture(tW,(p+uWind)*(.00011/32.)).rg; float a=w.x,b=w.y; return clamp(remap(a*.8+b*.25,.78-uCover*.72,1.02-uCover*.55,0.,1.),0.,1.); }
float dn(vec3 p,bool hi){ float h=(length(p)-R0)/(R1-R0); if(h<0.||h>1.) return 0.;
  float c=cov(p.xz); if(c<.01) return 0.;
  float top=mix(.35,1.,c); float prof=smoothstep(0.,.08,h)*smoothstep(top,top*.45,h);
  vec3 q=vec3(p.xz+uWind*1.25,p.y-RG).xzy*vec3(.00023,.00031,.00023); vec4 n=texture(tN,q);
  float base=remap(n.r,(n.g*.625+n.b*.25+n.a*.125)*.45-.02,1.,0.,1.);
  float d=clamp(remap(base*prof,1.-c*.93,1.,0.,1.),0.,1.);
  if(hi&&d>0.){ vec4 e=texture(tD,q*9.+vec3(uTime*.002)); float er=e.r*.6+e.g*.27+e.b*.13; er=mix(er,1.-er,clamp(h*6.,0.,1.)); d=clamp(remap(d,er*.32,1.,0.,1.),0.,1.); }
  return d*uDens*(.45+.75*h); }
float hg(float m,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5)); }
float od(vec3 p,vec3 l){ float s=0.,t=0.,dt=55.; for(int i=0;i<6;i++){ t+=dt; s+=dn(p+l*t,i<3)*dt; dt*=1.75; } return s; }
void main(){
  vec2 cuv=(floor(gl_FragCoord.xy)*4.+vec2(uO)+.5)/uRes;
  vec3 d=domeDir(cuv); d.y=max(d.y,.0005); d=normalize(d); vec3 tr,tr2;
  vec3 col=atmos(d,uSun,uSunE,tr); col+=atmos(d,uMoon,uMoonE,tr2);
  col+=vec3(.00016,.00022,.00036)*(1.+1.5*exp(-d.y*6.)); // airglow
  // cirrus
  float T=1.; vec3 ro=vec3(0.,RG+30.,0.);
  { float t=sph(ro,d,RG+8000.).y; vec2 p=(d*t).xz; vec2 q=(p+uWind*2.2)*.00003; float w=fbm(q*2.); float c=fbm(vec2(q.x*2.5+w*2.,q.y*9.+w*3.)); c=smoothstep(.5,.95,c)*uCirrus*smoothstep(0.02,.2,d.y);
    float mu=dot(d,uSun); vec3 L=uSunC; col=mix(col,(L*(hg(mu,.6)*.7+.035)+uAmbTop*.9),c*.55); T*=1.-c*.5; }
  float a=sph(ro,d,R0).y,z=min(sph(ro,d,R1).y,a+14000.);
  if(a<90000.){
    const int N=72; float dt=(z-a)/float(N); float t=a+dt*hash12(gl_FragCoord.xy+float(uFrame%64)*7.13);
    float mu=dot(d,uSun),mm=dot(d,uMoon); float ph=mix(hg(mu,-.18),hg(mu,.78),.62), ph2=mix(hg(mu,-.1),hg(mu,.4),.5); float pm=mix(hg(mm,-.18),hg(mm,.78),.6);
    vec3 sc=vec3(0.); float cT=1., wd=0., ws=0.;
    for(int i=0;i<N;i++){ vec3 p=ro+d*t; float e=dn(p,true); if(e>.0001){
       float h=(length(p)-R0)/(R1-R0); float s=od(p,uSun);
       float pow_=1.-exp(-s*.09-e*18.)*.75; 
       vec3 L=uSunC*(exp(-s*.055)*ph+.35*exp(-s*.017)*ph2+.10*exp(-s*.005)*.08)*pow_*1.7;
       if(uMoonE.g>.0){ float s2=od(p,uMoon); L+=uMoonE*(exp(-s2*.055)*pm+.3*exp(-s2*.015)*.09)*1.7; }
       L+=mix(uAmbBot,uAmbTop,h)*(.55+.45*h);
       float x=exp(-e*dt*.055); sc+=cT*(1.-x)*L; float w=cT*(1.-x); wd+=w*t; ws+=w; cT*=x; if(cT<.01){cT=0.;break;} }
      t+=dt; }
    if(ws>0.){ float dist=wd/ws; float f=exp(-pow(dist/38000.,1.25)); // aerial perspective
      vec3 c2=sc+col*cT; col=mix(col,c2,f); T*=mix(1.,cT,f); } }
  // low haze towards the horizon
  float hz=exp(-d.y*mix(26.,3.0,uHaze))*mix(.25,1.,uHaze); col=mix(col,uHazeCol,hz); T*=1.-hz;
  o=vec4(min(col,vec3(500.)),T); if(any(isnan(o))||any(isinf(o))) o=vec4(uHazeCol,1.); }`;

const SCREEN_FS = HASH + DOME + /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tDome; uniform mat4 uInv; uniform vec3 uSun,uMoon,uSunDisc,uMoonDisc,uFlashDir; uniform float uStars,uFlash,uTime,uRot;
vec4 bic(sampler2D t,vec2 uv){ vec2 s=vec2(textureSize(t,0)); uv=uv*s-.5; vec2 i=floor(uv),f=uv-i; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
 vec2 w12=w1+w2; vec2 a=(i-.5)/s,b=(i+.5+w2/w12)/s,c=(i+2.5)/s;
 vec4 r=textureLod(t,vec2(b.x,b.y),0.)*w12.x*w12.y+textureLod(t,vec2(a.x,b.y),0.)*w0.x*w12.y+textureLod(t,vec2(c.x,b.y),0.)*w3.x*w12.y+textureLod(t,vec2(b.x,a.y),0.)*w12.x*w0.y+textureLod(t,vec2(b.x,c.y),0.)*w12.x*w3.y;
 float ws=w12.x*w12.y+(w0.x+w3.x)*w12.y+w12.x*(w0.y+w3.y); return max(r/ws,vec4(0.)); }
float star(vec3 d,float s,float th){ vec3 p=d*s,i=floor(p); vec3 h=hash33(i); float m=step(th,hash13(i+7.7)); vec3 c=i+.2+.6*h; float r=length(p-c); return m*smoothstep(.16,.0,r)*pow(h.x,5.)*6.; }
void main(){ vec4 p=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(p.xyz/p.w); vec4 s=bic(tDome,domeUV(d)); vec3 c=s.rgb; 
 float up=smoothstep(-.002,.004,d.y);
 float cr=cos(uRot),sr=sin(uRot); vec3 q=vec3(d.x,d.y*cr-d.z*sr,d.y*sr+d.z*cr);
 if(uStars>0.){ float st=star(q,160.,.965)+star(q,290.,.975)*.55+star(q,90.,.985)*2.; st*=.75+.25*sin(uTime*5.+hash13(floor(q*160.))*60.);
  float band=exp(-pow(dot(q,normalize(vec3(.4,.25,.88)))*4.5,2.)); float mw=band*(fbm(q.xy*5.+q.z*4.)*.9+.1)*smoothstep(.2,.75,fbm(q.zy*9.+3.)+.12);
  c+=(vec3(.75,.85,1.)*st*.02+vec3(.55,.6,.8)*mw*.0016)*uStars*s.a*up*smoothstep(0.,.25,d.y); }
 float ms=acos(clamp(dot(d,uSun),-1.,1.)); float lim=.0062; float disc=smoothstep(lim,lim*.9,ms); float r=clamp(ms/lim,0.,1.); disc*=mix(1.,.45,r*r); c+=uSunDisc*disc*s.a*s.a*up;
 float mr=.0095; vec3 mx=normalize(cross(vec3(0,1,0),uMoon)),my=cross(uMoon,mx); vec2 mp=vec2(dot(d,mx),dot(d,my))/mr; float ml=dot(mp,mp);
 if(ml<1.&&dot(d,uMoon)>0.){ vec3 n=vec3(mp,sqrt(1.-ml)); float ph=clamp(dot(n,normalize(vec3(.75,.25,.62))),0.,1.); float mar=mix(.55,1.,smoothstep(.35,.62,fbm(mp*2.1+4.)))*mix(.85,1.1,fbm(mp*9.)); 
  c=mix(c,c*.3+uMoonDisc*(pow(ph,.6)*mar+.008),smoothstep(1.,.96,ml)*s.a*up); }
 c+=uFlash*vec3(.75,.8,1.)*(1.-s.a)*(.12+pow(max(0.,dot(d,uFlashDir)),14.)*1.6)*up;
 o=vec4(c,1.); }`;

const lerp = (a, b, t) => a + (b - a) * t, V = (x, y, z) => new THREE.Vector3(x, y, z);
// CPU copy of the transmittance integral, for the light colours.
export function sunTransmittance(dir, mie = 1, alt = 300) {
  const RG = 6360e3, RT_ = 6420e3; let py = RG + alt; const b = py * dir.y, c = py * py - RT_ * RT_;
  const t = -b + Math.sqrt(b * b - c); let r = 0, m = 0, oz = 0; const n = 48; let prev = 0;
  for (let i = 0; i < n; i++) { const x = (i + 1) / n, tt = t * x * x, dt = tt - prev, q = prev + dt / 2; prev = tt;
    const h = Math.max(0, Math.hypot(dir.x * q, py + dir.y * q, dir.z * q) - RG); r += Math.exp(-h / 8000) * dt; m += Math.exp(-h / 1200) * dt; oz += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * dt; }
  const e = (br, bo) => Math.exp(-(br * r + 4.44e-6 * mie * m + bo * oz)); return V(e(5.802e-6, .65e-6), e(13.558e-6, 1.881e-6), e(33.1e-6, .085e-6));
}

const ORD = [0, 10, 2, 8, 5, 15, 7, 13, 1, 11, 3, 9, 4, 14, 6, 12];
export class Sky {
  constructor(r, q) {
    this.r = r; this.frame = 0; this.full = 3;
    const vol = (n, mode) => { const rt = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false });
      Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const p = new Pass(NOISE3, { uZ: { value: 0 }, uMode: { value: mode } }); for (let i = 0; i < n; i++) { p.u.uZ.value = (i + .5) / n; p.render(r, rt, i); } p.mat.dispose(); return rt.texture; };
    this.noise = vol(128, 0); this.detail = vol(32, 1);
    const [w, h] = q.dome; this.dome = RT(w, h, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }); this.dome.texture.wrapS = THREE.RepeatWrapping;
    this.sun = V(0, 1, 0); this.moon = V(0, 1, 0); this.sunE = V(1, 1, 1);
    this.ambTop = V(0, 0, 0); this.ambBot = V(0, 0, 0); this.haze = V(0, 0, 0); this.wind = new THREE.Vector2();
    const U = v => ({ value: v });
    this.pass = new Pass(DOME_FS, { tN: U(this.noise), tD: U(this.detail), tW: U(null), uO: U(new THREE.Vector2()), uSun: U(this.sun), uSunE: U(this.sunE), uSunC: U(V(0, 0, 0)), uMoon: U(this.moon), uMoonE: U(V(0, 0, 0)), uAmbTop: U(this.ambTop), uAmbBot: U(this.ambBot),
      uWind: U(this.wind), uCover: U(.4), uDens: U(1), uTime: U(0), uFull: U(1), uCirrus: U(.5), uHaze: U(.2), uFrame: U(0), uRes: U(new THREE.Vector2(w, h)), uHazeCol: U(this.haze), uMie: U(1) });
    this.screen = new Pass(SCREEN_FS, { tDome: U(this.dome.texture), uInv: U(new THREE.Matrix4()), uSun: U(this.sun), uMoon: U(this.moon), uSunDisc: U(V(0, 0, 0)), uMoonDisc: U(V(0, 0, 0)), uFlashDir: U(V(0, .3, 1).normalize()), uStars: U(0), uFlash: U(0), uTime: U(0), uRot: U(0) });
    const wm = this.wmap = RT(1024, 1024, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); new Pass(WMAP).render(r, wm); this.pass.u.tW.value = wm.texture;
    this.low = RT(w >> 2, h >> 2); this.merge = new Pass(MERGE, { t: U(this.low.texture), uO: U(new THREE.Vector2()), uFull: U(0) });
    // cube scene for PMREM
    this.pm = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene();
    this.envMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { t: U(this.dome.texture), g: U(V(0, 0, 0)) },
      vertexShader: `out vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: DOME + `precision highp float; in vec3 d; out vec4 o; uniform sampler2D t; uniform vec3 g; void main(){ vec3 n=normalize(d); vec3 s=textureLod(t,domeUV(vec3(n.x,max(n.y,.0),n.z)),3.).rgb; o=vec4(min(mix(g,s,smoothstep(-.03,.03,n.y)),vec3(40.)),1.); }` });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), this.envMat)); this.envT = 0; this.env = null;
    this.lightDir = V(0, 1, 0); this.lightCol = V(0, 0, 0); this.lum = 1;
  }
  // hour 0..24, w = weather {cover,dens,cirrus,haze,mie}
  set(hour, w) {
    const a = (hour - 6) / 12 * Math.PI, dec = .32; // sun path, tilted towards south (+z)
    this.sun.set(Math.cos(a), Math.sin(a) * Math.cos(dec) , Math.sin(dec) * (.55 + .45 * Math.sin(a))).normalize();
    const m = (hour + 24 - 19.4) % 24 / 11.5 * Math.PI; this.moon.set(Math.cos(m) * .8, Math.max(-.4, Math.sin(m) * .75), .62).normalize();
    const u = this.pass.u, s = this.sun; const T = sunTransmittance(s.y > -.02 ? s : V(s.x, -.02, s.z).normalize(), w.mie);
    const vis = THREE.MathUtils.smoothstep(s.y, -.035, .03), E = 20; this.sunE.set(E, E, E); u.uMie.value = w.mie; u.uSunC.value.copy(sunTransmittance(s.y > -.025 ? s : V(s.x, -.025, s.z).normalize(), w.mie, 2600)).multiplyScalar(E * THREE.MathUtils.smoothstep(s.y, -.075, -.01));
    const day = THREE.MathUtils.smoothstep(s.y, -.16, .28), tw = THREE.MathUtils.smoothstep(s.y, -.22, .02), mv = THREE.MathUtils.smoothstep(this.moon.y, -.02, .12) * (1 - THREE.MathUtils.smoothstep(s.y, -.12, 0));
    u.uMoonE.value.set(.72, .85, 1).multiplyScalar(.075 * mv); this.night = 1 - tw; this.day = day;
    const oc = THREE.MathUtils.smoothstep(w.cover, .55, 1);
    const g = V(1.5, 1.62, 1.8).multiplyScalar(day), warm = V(.9 * T.x + .1, .55 * T.y + .1, .5 * T.z + .2).multiplyScalar(tw * (1 - day) * .55), nt = V(.0022, .003, .0046).multiplyScalar(1 + mv * 1.1);
    this.ambTop.copy(g).multiply(V(.62, .8, 1.12)).add(warm).add(nt); this.ambBot.copy(this.ambTop).multiplyScalar(lerp(.62, .34, oc));
    const sc = V(T.x, T.y, T.z).multiplyScalar(vis * E);
    this.haze.copy(g).multiplyScalar(lerp(.95, .5, oc)).add(warm.clone().multiplyScalar(lerp(1, .5, oc))).add(nt.clone().multiplyScalar(1.4)).add(sc.clone().multiplyScalar(.018 * (1 - oc)));
    u.uCover.value = w.cover; u.uDens.value = w.dens; u.uCirrus.value = w.cirrus; u.uHaze.value = w.haze;
    const block = lerp(1, .015, THREE.MathUtils.smoothstep(w.cover, .5, .95)) * (1 - w.haze * .85);
    if (vis > .001) { this.lightDir.copy(s); this.lightCol.copy(sc).multiplyScalar(block * .5); if (this.lightDir.y < .03) { this.lightDir.y = .03; this.lightDir.normalize(); } }
    else { this.lightDir.copy(this.moon); if (this.lightDir.y < .05) { this.lightDir.y = .05; this.lightDir.normalize(); } this.lightCol.set(.62, .78, 1).multiplyScalar(.055 * mv * block); }
    const S = this.screen.u; S.uSunDisc.value.copy(T).multiplyScalar(vis * 1600 * (1 - w.haze * .8)); S.uMoonDisc.value.set(1, .96, .88).multiplyScalar(.55 * mv * (1 - w.haze * .8)); S.uStars.value = 1 - THREE.MathUtils.smoothstep(s.y, -.24, -.08); S.uRot.value = hour * .26;
  }
  update(dt, time, windV) {
    const u = this.pass.u; this.wind.addScaledVector(windV, dt); u.uTime.value = time; this.screen.u.uTime.value = time;
    u.uFrame.value = this.frame++; const step = (full, k) => { const o = ORD[k & 15]; u.uO.value.set(o & 3, o >> 2); this.merge.u.uO.value.copy(u.uO.value); this.merge.u.uFull.value = full ? 1 : 0; this.pass.render(this.r, this.low); this.merge.render(this.r, this.dome); };
    if (this.full > 0) { this.full = 0; for (let k = 0; k < 16; k++) step(false, k); } else step(false, this.frame);
    this.envT -= dt; if (this.envT < 0 || !this.env) { this.envT = 1.5; this.envMat.uniforms.g.value.copy(this.ambBot).multiplyScalar(.28);
      const old = this.env; this.env = this.pm.fromScene(this.envScene, 0, .1, 50); old?.dispose(); return true; }
    return false;
  }
  refresh() { this.full = 2; this.envT = -1; }
  drawScreen(cam, rt) { const m = this.screen.u.uInv.value, v = cam.matrixWorld.clone().setPosition(0, 0, 0); m.multiplyMatrices(v, cam.projectionMatrixInverse); this.screen.render(this.r, rt); }
}
