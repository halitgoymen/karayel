// Shared GLSL chunks.
export const HASH = /* glsl */`
#define PI 3.14159265359
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.3; a*=.5; } return s; }
`;
// Sky dome map: azimuth in u, sqrt(elevation) in v, so the horizon gets most of the texels.
export const DOME = /* glsl */`
vec2 domeUV(vec3 d){ float el=asin(clamp(d.y,0.,1.)); return vec2(atan(d.x,d.z)/6.28318530718+.5, sqrt(el/1.57079632679)); }
vec3 domeDir(vec2 uv){ float el=uv.y*uv.y*1.57079632679, az=(uv.x-.5)*6.28318530718; float c=cos(el); return vec3(sin(az)*c,sin(el),cos(az)*c); }
`;
export const ATMOS = /* glsl */`
const float RG=6360e3, RT_=6420e3;
const vec3 BR=vec3(5.802e-6,13.558e-6,33.1e-6); const vec3 BO=vec3(.650e-6,1.881e-6,.085e-6);
uniform float uMie;
vec2 sph(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 ext(vec3 od){ return exp(-(BR*od.x + 4.44e-6*uMie*od.y + BO*od.z)); }
vec3 sunOD(vec3 p,vec3 l){ float t=sph(p,l,RT_).y/8.; vec3 s=vec3(0.); for(int i=0;i<8;i++){ vec3 q=p+l*t*(float(i)+.5); s+=dens(length(q)-RG)*t; } return s; }
vec3 atmos(vec3 d,vec3 l,vec3 E,out vec3 trans){
  vec3 o=vec3(0.,RG+30.,0.); float tM=sph(o,d,RT_).y; vec2 g=sph(o,d,RG); if(g.x>0.&&g.x<1e8) tM=min(tM,g.x);
  float mu=dot(d,l), pr=3./(16.*PI)*(1.+mu*mu), gg=.78, pm=3./(8.*PI)*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
  vec3 sum=vec3(0.),od=vec3(0.); float prev=0.;
  for(int i=0;i<28;i++){ float x=(float(i)+1.)/28.; float t=tM*x*x; float dt=t-prev; vec3 p=o+d*(prev+dt*.5); prev=t;
    float h=length(p)-RG; vec3 dn=dens(h)*dt; vec3 od2=od+dn*.5; od+=dn;
    vec2 gs=sph(p,l,RG); float vis=(gs.x>0.&&gs.x<1e8)?0.:1.;
    vec3 T=ext(od2);
    vec3 Ts=ext(od2+sunOD(p,l))*vis;
    float ms=smoothstep(-.18,.35,l.y);
    sum+=dn.x*BR*(Ts*pr+T*ms*vec3(.022,.024,.028)) + dn.y*3.996e-6*uMie*(Ts*pm+T*ms*.02); }
  trans=ext(od); return sum*E; }
`;
