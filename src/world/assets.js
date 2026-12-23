import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Pass } from '../gfx/pass.js';
export const mgr = new THREE.LoadingManager(); const TL = new THREE.TextureLoader(mgr), GL = new GLTFLoader(mgr); const B = (import.meta.env?.BASE_URL ?? './') + 'assets/';
const cache = new Map();
export function tex(name, srgb = false) { const k = name + srgb; if (cache.has(k)) return cache.get(k); const t = TL.load(B + 'tex/' + name + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t; }
// Standard PBR set. UVs are in metres; `m` = size of one tile in metres.
export function pbr(name, m = 2, o = {}) { const rep = t => { t = t.clone(); t.repeat.set(1 / m, 1 / m); return t; };
  const key = name + m, c = cache.get('S' + key) || (() => { const s = { map: rep(tex(name + '_diff', true)), normalMap: rep(tex(name + '_nor_', false)), arm: rep(tex(name + '_arm')) }; cache.set('S' + key, s); return s; })();
  return new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, roughnessMap: c.arm, metalnessMap: c.arm, metalness: 1, roughness: 1, aoMap: c.arm, ...o }); }
const models = {}; export const loadModel = n => new Promise((ok, no) => GL.load(B + `mod/${n}/${n}.gltf`, g => { models[n] = g.scene; ok(g.scene); }, undefined, no));
export const model = n => models[n].clone(true);
// Pack N texture sets into arrays on the GPU: A = albedo(sqrt) + height, N = normal.xy + rough + ao
export async function packArrays(r, names, size) {
  const load = u => new Promise((ok, no) => TL.load(B + 'tex/' + u + '.jpg', ok, undefined, no)); const mk = () => { const t = new THREE.WebGLArrayRenderTarget(size, size, names.length, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8; return t; };
  const A = mk(), N = mk(), H = 'precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D a,b,c; ';
  const pa = new Pass(H + 'void main(){ vec3 s=texture(a,vUv).rgb; s=mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)); o=vec4(sqrt(s),texture(b,vUv).r); }', { a: { value: null }, b: { value: null } }), pn = new Pass(H + 'void main(){ vec3 m=texture(b,vUv).rgb; o=vec4(texture(a,vUv).rg,m.g,m.r); }', { a: { value: null }, b: { value: null } });
  const sets = await Promise.all(names.map(n => Promise.all(['diff', 'disp', 'nor_', 'arm'].map(s => load(n + '_' + s)))));
  sets.forEach(([d, h, n, m], i) => { pa.u.a.value = d; pa.u.b.value = h; pa.render(r, A, i); pn.u.a.value = n; pn.u.b.value = m; pn.render(r, N, i);[d, h, n, m].forEach(t => t.dispose()); });
  return { A: A.texture, N: N.texture };
}
