import * as THREE from 'three';
// Fullscreen pass helper: one shared triangle, GLSL3 ShaderMaterials.
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.Camera();
const VS = `out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
export class Pass {
  constructor(fragmentShader, uniforms = {}, opts = {}) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...opts });
    this.mesh = new THREE.Mesh(tri, this.mat); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
    this.u = this.mat.uniforms;
  }
  render(r, target = null, layer) {
    r.setRenderTarget(target, layer); const a = r.autoClear; r.autoClear = false;
    r.render(this.scene, cam); r.autoClear = a;
  }
}
export const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o });
