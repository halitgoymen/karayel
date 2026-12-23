// Patches every standard material: rain wetness, window-lit interiors, and the terrain/grass hooks.
import * as THREE from 'three';
export const G = { uWet: { value: 0 }, uTime: { value: 0 }, uWindV: { value: new THREE.Vector2(1, .4) }, uGust: { value: .5 } };
export const interiors = []; // {type:'box',c,h | type:'cyl', c, r, y0,y1, win:[{p,n,a}], base}
const f = x => { const s = (+x).toFixed(4); return s; }, v = a => `vec3(${a.map(f).join()})`;
export function interiorGLSL() {
  let s = 'float skyVis(vec3 p,vec3 n){ float k=1.;\n';
  for (const i of interiors) {
    const inside = i.type === 'box' ? `all(lessThan(abs(p-${v(i.c)}),${v(i.h)}))` : `(length(p.xz-vec2(${f(i.c[0])},${f(i.c[2])}))<${f(i.r)}&&p.y>${f(i.y0)}&&p.y<${f(i.y1)})`;
    s += `if(${inside}){ float a=${f(i.base ?? .012)}; vec3 d; float l2,c;\n`; for (const w of i.win) s += `d=${v(w.p)}-p; l2=dot(d,d)+.12; d/=sqrt(l2); c=max(dot(d,${v(w.n)}),0.); a+=${f(w.a)}*c*(.30+.70*max(dot(n,d),0.))/(3.1416*l2)*1.25;\n`; s += 'k=min(a,1.); }\n';
  } return s + 'return k; }\n';
}
export function wmat(m, o = {}) {
  if (m.userData.w) return m; m.userData.w = true; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, G);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;\n' + interiorGLSL())
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nvec3 wPos=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;')
      .replace('#include <lights_fragment_begin>', `vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz); float sv=skyVis(wPos+wN*.03,wN); float wet=uWet*${f(o.wet ?? 1)}*smoothstep(.5,1.,sv)*smoothstep(-.4,.5,wN.y); diffuseColor.rgb*=mix(1.,.56,wet); roughnessFactor=mix(roughnessFactor,roughnessFactor*.38+.03,wet);\n material.roughness=min(max(roughnessFactor,.045)+geometryRoughness,1.); material.diffuseColor*=mix(1.,.56,wet); material.diffuseContribution*=mix(1.,.56,wet);\n#include <lights_fragment_begin>`)
      .replace('#include <lights_fragment_end>', 'radiance*=sv; irradiance*=sv;\n#include <lights_fragment_end>');
    if (o.after) o.after(s);
  }; const pk = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => 'w' + (o.key || '') + (o.wet ?? 1) + interiors.length + (prev ? prev.toString().length : ''); return m;
}
export function patchTree(root, o) { root.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => wmat(m, o)); } }); return root; }
