// Shows where the ship has to go: a dashed line on the sea, a ring to hold the light on, and a warning on the rock ahead.
import * as THREE from 'three';
import { TEETH } from '../world/layout.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), LOOK = 58;
const at = (P, s) => { let i = 1; while (i < P.length - 1 && P[i][2] < s) i++; const a = P[i - 1], b = P[i], k = cl((s - a[2]) / (b[2] - a[2] || 1)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
// Point to light next. Progress along the charted line only ever grows, so passing a corner wide never sends the ship back.
export function aim(s) {
  if (!s.way) return null; if (!s.path) { let d = 0, l = [s.x, s.z]; s.path = [[s.x, s.z, 0], ...s.way.map(p => { d += Math.hypot(p[0] - l[0], p[1] - l[1]); l = p; return [p[0], p[1], d]; })]; s.prog = 0; }
  const P = s.path; let best = 1e9, bs = s.prog; for (let q = s.prog; q < s.prog + 45; q += 3) { const [x, z] = at(P, q), d = Math.hypot(x - s.x, z - s.z); if (d < best) { best = d; bs = q; } } s.prog = bs; const [x, z] = at(P, Math.min(P.at(-1)[2], bs + LOOK)); return { x, z };
}
export class Route {
  constructor(g) { this.g = g; const c = this.c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; document.querySelector('#hud').prepend(c); this.x = c.getContext('2d'); this.a = 0; this.ok = 0; this.t = 0; this.v = new THREE.Vector3(); }
  p(x, y, z) { const v = this.v.set(x, y, z).applyMatrix4(this.g.cam.matrixWorldInverse), f = v.z < -.5; const bx = v.x, by = v.y; v.applyMatrix4(this.g.cam.projectionMatrix); return { x: (v.x * .5 + .5) * this.w, y: (.5 - v.y * .5) * this.h, f, bx, by }; }
  text(t, x, y, col, size = 16) { const c = this.x; c.font = `600 ${size * (this.g.ui.cfg.sub || 1)}px Spectral, serif`; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#02070acc'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  update(dt) {
    const g = this.g, c = this.x; this.t += dt; const s = g.ships.find(s => s.state === 'go' && s.way && !s.ignore), gh = !s && /tut$/.test(document.querySelector('#obj b').textContent) && g.ships.find(s => s.ghost && !s.gone), on = g.state === 'play' && g.ctrl && g.camK > .9 && !g.ui.black && (s || gh); this.a += ((on ? 1 : 0) - this.a) * (1 - Math.exp(-6 * dt)); const T = s ? aim(s) : gh || null; this.target = T;
    if (this.a < .02 || !on) { this.on = null; if (!this.clean) { c.clearRect(0, 0, 1e5, 1e5); this.clean = 1; } return; } this.clean = 0;
    const W = this.w = this.c.clientWidth, H = this.h = this.c.clientHeight, D = Math.min(2, devicePixelRatio); if (this.c.width !== Math.round(W * D) || this.c.height !== Math.round(H * D)) { this.c.width = Math.round(W * D); this.c.height = Math.round(H * D); } c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = this.a;
    const spot = g.spotPos(); let good = 0; if (spot && s) { const a = Math.atan2(spot.z - s.z, spot.x - s.x), b = Math.atan2(T.z - s.z, T.x - s.x), d = Math.hypot(spot.x - s.x, spot.z - s.z); good = d > 14 && d < 300 && Math.abs(wrap(a - b)) < .3 ? 1 : 0; const p = this.p(spot.x, .5, spot.z), q = this.p(T.x, .5, T.z), z = g.zoom || 0; if (p.f && q.f && Math.hypot((p.x - q.x) / (40 + 40 * z), (p.y - q.y) / (26 + 26 * z)) < 1) good = 1; } else if (spot && gh) good = Math.hypot(spot.x - gh.x, spot.z - gh.z) < 70 ? 1 : 0; this.on = good && s ? s : null; this.ok += (good - this.ok) * (1 - Math.exp(-7 * dt)); const G = '#7dffb8', A = '#ffc46a';
    if (s) { // the line, flowing the way the ship should sail
      const P = s.path, E = P.at(-1)[2], pts = []; for (let q = s.prog; q <= E; q += 7) { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const m = at(P, cl(q + k * 7, s.prog, E)); x += m[0] / 5; z += m[1] / 5; } pts.push(this.p(x, .4, z)); }
      for (const [w, col, al] of [[7, '#02110b', .45], [3, G, .9]]) { c.beginPath(); let pen = 0; for (const q of pts) { if (!q.f) { pen = 0; continue; } pen ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); pen = 1; } c.setLineDash([13, 10]); c.lineDashOffset = -this.t * 22; c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.globalAlpha = this.a * al; c.stroke(); } c.setLineDash([]); c.globalAlpha = this.a;
      const e = this.p(P.at(-1)[0], 1, P.at(-1)[1]); if (e.f) this.text('Açık deniz', e.x, e.y - 12, G, 15);
      const n = this.p(s.x, s.m.l.mast.y + 3, s.z); if (n.f) this.text(s.name, n.x, n.y - 8, '#fff', 15);
      // rock the ship is about to run onto
      let bad = null, bd = 130; for (const [x, z, r] of TEETH) { const dx = x - s.x, dz = z - s.z, f = dx * Math.cos(s.h) + dz * Math.sin(s.h), l = Math.abs(-dx * Math.sin(s.h) + dz * Math.cos(s.h)); if (f > 0 && f < bd && l < r * 1.25 + s.r + 3) { bd = f; bad = [x, z, r]; } } this.bad = bad; if (bad) { const q = this.p(bad[0], 9, bad[1]); if (q.f) { const u = 13 + 2 * Math.sin(this.t * 9); c.beginPath(); c.moveTo(q.x, q.y - u * 1.5); c.lineTo(q.x + u, q.y + u * .4); c.lineTo(q.x - u, q.y + u * .4); c.closePath(); c.fillStyle = '#e5432d'; c.strokeStyle = '#1b0503'; c.lineWidth = 3; c.stroke(); c.fill(); c.fillStyle = '#fff'; c.font = '600 17px Spectral'; c.textAlign = 'center'; c.fillText('!', q.x, q.y + 1); this.text('Kaya', q.x, q.y - 26, '#ff8a72', 15); } }
    }
    const y = gh ? 3 : .5, m = this.p(T.x, y, T.z), pad = 70, inside = m.f && m.x > pad && m.x < W - pad && m.y > 60 && m.y < H - 60, col = this.ok > .5 ? G : A;
    if (inside) { const r1 = 21 + (1 - this.ok) * 5 * Math.sin(this.t * 6); c.lineWidth = 7; c.strokeStyle = '#02110b88'; c.beginPath(); c.ellipse(m.x, m.y, r1 * 1.5, r1 * .8, 0, 0, 7); c.stroke(); c.lineWidth = 3; c.strokeStyle = col; c.stroke(); this.text(this.ok > .5 ? '✓ Böyle tut' : 'Işığı buraya tut', m.x, m.y + r1 * .8 + 24, col, 17); }
    else { let dx = m.bx, dy = m.f ? -m.by : 0; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const k = Math.min((W / 2 - pad) / Math.abs(dx || 1e-6), (H / 2 - 110) / Math.abs(dy || 1e-6)), x = W / 2 + dx * k, yy = H / 2 + dy * k; c.save(); c.translate(x, yy); c.rotate(Math.atan2(dy, dx)); c.beginPath(); c.moveTo(22, 0); c.lineTo(-10, 15); c.lineTo(-3, 0); c.lineTo(-10, -15); c.closePath(); c.lineWidth = 5; c.strokeStyle = '#02110b'; c.stroke(); c.fillStyle = A; c.fill(); c.restore(); this.text('Işığı çevir', cl(x, 60, W - 60), yy + 36, A, 16); }
    c.globalAlpha = 1;
  }
}
