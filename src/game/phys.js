import * as THREE from 'three';
import { TOWER as T, HOUSE as H, SHED as S, OLD as O, JETTY as J, DEPOT as D } from '../world/layout.js';
import { TW, HS } from '../world/structures.js';
const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
export class Phys {
  constructor(ter, rocks) {
    this.ter = ter; this.rocks = rocks; this.boxes = []; this.doors = {}; const wall = (x0, z0, x1, z1, y0, y1) => this.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y0, y1]);
    { const y = H.y - 1, y1 = H.y + HS.fl + HS.h, x0 = H.x - H.w / 2, X = H.x + H.w / 2, z0 = H.z - H.d / 2, Z = H.z + H.d / 2, t = HS.th; wall(x0, z0, X, z0 + t, y, y1); wall(x0, z0, x0 + t, Z, y, y1); wall(X - t, z0, X, Z, y, y1); wall(x0, Z - t, H.x - .5, Z, y, y1); wall(H.x + .5, Z - t, X, Z, y, y1); this.doors.house = [H.x - .5, Z - .25, H.x + .5, Z - .1, y, y1]; }
    { const y = S.y - 1, y1 = S.y + 2.6, x0 = S.x - S.w / 2, X = S.x + S.w / 2, z0 = S.z - S.d / 2, Z = S.z + S.d / 2, t = .35; wall(x0, z0, X, z0 + t, y, y1); wall(x0, z0, x0 + t, Z, y, y1); wall(X - t, z0, X, Z, y, y1); wall(x0, Z - t, S.x - .7, Z, y, y1); wall(S.x + .7, Z - t, X, Z, y, y1); }
    { const y = D.y - 1, y1 = D.y + 2.6, x0 = D.x - D.w / 2, X = D.x + D.w / 2, z0 = D.z - D.d / 2, Z = D.z + D.d / 2, t = .08; wall(x0, Z - t, X, Z, y, y1); wall(x0, z0, x0 + t, Z, y, y1); wall(X - t, z0, X, Z, y, y1); wall(x0, z0, D.x - .28, z0 + t, y, y1); wall(D.x + 1.08, z0, X, z0 + t, y, y1); }
  }
  solid(obj, pad = -.04) { const b = new THREE.Box3().setFromObject(obj); this.boxes.push([b.min.x - pad, b.min.z - pad, b.max.x + pad, b.max.z + pad, b.min.y, b.max.y]); }
  jet(x, z) { const s = (x - J.x) * J.dx + (z - J.z) * J.dz, o = (x - J.x) * J.dz - (z - J.z) * J.dx; return [s, o]; }
  inTower(x, z) { return Math.hypot(x - T.x, z - T.z) < TW.ri + .1; }
  ground(x, z, y) { // highest surface not above y + step
    const lim = y + .46; let best = this.ter.at(x, z), surf = 'terr'; const c = (h, s) => { if (h <= lim && h > best) { best = h; surf = s; } };
    const [s, o] = this.jet(x, z); if (s > -1 && s < J.len && Math.abs(o) < J.w / 2) c(J.y, 'wood');
    if (Math.abs(x - H.x) < H.w / 2 && Math.abs(z - H.z) < H.d / 2) c(H.y + HS.fl, 'wood'); if (Math.abs(x - H.x) < .85 && z > H.z + H.d / 2 && z < H.z + H.d / 2 + .93) c(H.y + .16, 'stone'); if (Math.abs(x - S.x) < S.w / 2 && Math.abs(z - S.z) < S.d / 2) c(S.y + .05, 'stone'); if (Math.abs(x - D.x) < D.w / 2 && Math.abs(z - D.z) < D.d / 2) c(D.y + .1, 'wood');
    { const dx = x - O.x, dz = z - O.z, r = Math.hypot(dx, dz), t = Math.atan2(dz, dx); if (r < 2.75) c(O.y + 2.6, 'stone'); else if (r < 3.72) { const k = (t + .35) / 2.5; if (k >= 0 && k <= 1.03) c(O.y + 2.6 * Math.min(1, (Math.floor(k * 14) + 1) / 14), 'stone'); } }
    { const dx = x - T.x, dz = z - T.z, r = Math.hypot(dx, dz); if (r < TW.galR) { const t = Math.atan2(dz, dx); if (r < 3.6) c(T.y + .02, 'stone'); c(T.y + TW.F2, 'metal'); if (r < TW.ri + .05) { const h0 = TW.end - TW.hole; if (r < TW.sIn || mod(t - h0, TAU) > TW.hole) c(T.y + TW.F1, 'wood'); if (r > TW.sIn - .05) for (let k = 0; k < 6; k++) { const a = mod(t - TW.start, TAU) + k * TAU; if (a <= TW.end - TW.start) c(T.y + a / (TW.end - TW.start) * TW.F1 + .05, 'metal'); } } } }
    return [best, surf];
  }
  resolve(p, R = .28) { // p.y is feet. Pushes the player out of walls.
    const y = p.y; for (let it = 0; it < 2; it++) { const all = [...this.boxes]; if (!this.houseOpen) all.push(this.doors.house); for (const [x0, z0, x1, z1, y0, y1] of all) { if (y > y1 - .3 || y + 1.7 < y0) continue; const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= R) continue; if (d < 1e-5) { const a = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = a.indexOf(Math.min(...a)); if (i === 0) p.x = x0 - R; else if (i === 1) p.x = x1 + R; else if (i === 2) p.z = z0 - R; else p.z = z1 + R; } else { p.x = cx + dx / d * R; p.z = cz + dz / d * R; } } }
    for (const [x, z, r, top] of this.rocks) { if (y > top - .35) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r + R; if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }
    { const dx = p.x - T.x, dz = p.z - T.z; let r = Math.hypot(dx, dz) || 1e-4, t = Math.atan2(dz, dx); const ly = y - T.y, dt = Math.atan2(Math.sin(t - TW.door), Math.cos(t - TW.door)); const set = q => { p.x = T.x + Math.cos(t) * q; p.z = T.z + Math.sin(t) * q; r = q; };
      if (ly > TW.F2 - .6) { const q = r, gd = TW.end + Math.PI, g = Math.atan2(Math.sin(t - gd), Math.cos(t - gd)), lat = Math.sin(g) * r, open = Math.cos(g) > 0 && Math.abs(lat) < .34; if (r > TW.galR - .42) set(TW.galR - .42); if (!open || !this.galOpen) { if (q <= TW.lampR && q > TW.lampR - .3) set(TW.lampR - .3); else if (q > TW.lampR && q < TW.lampR + .3) set(TW.lampR + .3); } if (r < .82) set(.82); }
      else if (r < TW.ri + 1.4 && ly > -1.5) { const lat = Math.sin(dt) * r, inDoor = Math.cos(dt) > 0 && Math.abs(lat) < .5 && ly < 1.2; if (inDoor) { if (r > TW.ri - R && this.towerOpen) { const ax = Math.cos(TW.door), az = Math.sin(TW.door), along = r * Math.cos(dt), w = .22 + Math.max(0, along - 3.35) * .7 + Math.max(0, 2.35 - along) * .7, l = Math.max(-w, Math.min(w, lat)); p.x = T.x + ax * along - az * l; p.z = T.z + az * along + ax * l; } else if (!this.towerOpen && r > TW.ri - R && r < 3.7) set(r < 2.9 ? TW.ri - R : 3.7); } else if (r < TW.ri + .35) { if (r > TW.ri - R) set(TW.ri - R); const up = ly > .55; if (up && ly < TW.F1 - .25 && r < TW.sIn + .2) set(TW.sIn + .2); if (ly >= TW.F1 - .25 && r < .62) set(.62); } else if (r < 3.72 + .1 && ly < .6) set(3.82); else if (r < 3.45 + R) set(3.45 + R); }
      else if (r < 3.45 + R && ly > -2) set(3.45 + R); }
    { const dx = p.x - O.x, dz = p.z - O.z, r = Math.hypot(dx, dz), t = Math.atan2(dz, dx), ly = y - O.y; const set = q => { p.x = O.x + dx / r * q; p.z = O.z + dz / r * q; }; if (ly > 2.1) { const k = (t + .35) / 2.5; const open = k > .72 && k < 1.02; if (r < .65) set(.65); if (!open && r > 2.05 && r < 2.9) set(2.05); } else if (r < 2.75 + R && ly < 2.1) { set(2.75 + R); } }
    const [s, o] = this.jet(p.x, p.z); if (s > 1.2 && s < J.len + 1 && Math.abs(y - J.y) < .6) { const m = J.w / 2 - .22; const c = Math.max(-m, Math.min(m, o)), q = Math.min(s, J.len - .3); p.x = J.x + J.dx * q + J.dz * c; p.z = J.z + J.dz * q - J.dx * c; }
  }
}
