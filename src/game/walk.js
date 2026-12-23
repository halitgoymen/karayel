// QA only: walks the real controller (keys, collisions, steps) between places. import('/src/game/walk.js').then(m => m.walkAll(K.g))
import { TOWER as T, HOUSE as H, OLD as O, JETTY as J, SHED as S, DEPOT as D, PATHS } from '../world/layout.js';
import { TW } from '../world/structures.js';
export function walk(g, pts, { run = false, max = 25, tol = .7 } = {}) {
  const p = g.player, I = p.in; let t = 0; p.lock = false; I.down.clear(); I.down.add('fwd'); if (run) I.down.add('run'); const h = 1 / 60;
  for (let i = 0; i < pts.length; i++) { const [x, z, r = tol] = pts[i]; let k = 0; while (Math.hypot(p.p.x - x, p.p.z - z) > r) { p.yaw = Math.atan2(-(x - p.p.x), -(z - p.p.z)); p.tick(h); t += h; k += h; if (k > max) { I.down.clear(); return { ok: false, at: i, want: [x, z], pos: p.p.toArray().map(v => +v.toFixed(2)), t: +t.toFixed(1) }; } } }
  I.down.clear(); return { ok: true, t: +t.toFixed(1), pos: p.p.toArray().map(v => +v.toFixed(2)) };
}
export function walkAll(g) {
  const out = {}, ph = g.phys, keep = [ph.houseOpen, ph.towerOpen, ph.galOpen]; ph.houseOpen = ph.towerOpen = true; const Z = H.z + H.d / 2, P = PATHS; const ring = (c, r, a0, a1, st = .25) => { const q = [], n = Math.ceil(Math.abs(a1 - a0) / st); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; q.push([c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, .3]); } return q; };
  g.player.put(16, 6.6, 0, 40); out.houseToJetty = walk(g, [[H.x, 7.6, .25], [H.x, Z + 1.6, .4], ...[...P[0]].reverse(), [J.x + J.dx * 20, J.z + J.dz * 20]]);
  out.jettyToHouse = walk(g, [[J.x, J.z], ...P[0], [H.x, Z + 1.6, .3], [H.x, 7.4, .3]]);
  const d = [Math.cos(TW.door), Math.sin(TW.door)], q = r => [T.x + d[0] * r, T.z + d[1] * r, .25];
  out.houseToTower = walk(g, [[H.x, Z + 1.6, .4], ...P[1], q(5), q(4), q(2.6), q(1.7)]);
  out.stairsUp = walk(g, ring(T, 1.85, TW.door, TW.end + .1), { max: 8 }); out.stairsY = [+(g.player.p.y - T.y).toFixed(2), TW.F1];
  out.watchRoom = walk(g, ring(T, .95, TW.end + .1, TW.ladder), { max: 5 });
  out.stairsDown = walk(g, ring(T, 1.85, TW.end + .05, TW.door), { max: 8 }); out.downY = +(g.player.p.y - T.y).toFixed(2);
  out.outOfTower = walk(g, [q(2.6), q(4.5), ...P[3].slice(0, -1)]); const K = k => -.35 + 2.5 * k;
  out.oldSteps = walk(g, [...ring(O, 4.6, Math.atan2(-44 - O.z, -75.5 - O.x), K(-.06), .3), ...ring(O, 3.25, K(-.04), K(.95), .15), [O.x + Math.cos(K(.92)) * 1.6, O.z + Math.sin(K(.92)) * 1.6, .3]], { max: 8 }); out.oldY = +(g.player.p.y - O.y).toFixed(2);
  out.offOld = walk(g, [...ring(O, 1.7, K(.9), K(.9)), ...ring(O, 3.25, K(.95), K(-.05), .15), ...P[3].slice(0, -1).reverse(), [4, 9], [14, 12.2]], { max: 20 });
  out.shed = walk(g, [...P[2], [S.x, S.z + 2.6, .3], [S.x, S.z + .6, .3]]); out.shedBack = walk(g, [[S.x, S.z + 3], [30, -4], [28, 5], [24, 12.5]]);
  out.depot = walk(g, [...[...P[0]].reverse().slice(2, 6), [D.x + .4, D.z - 3, .4], [D.x + .4, D.z, .4]]); out.beach = walk(g, [[D.x + .4, D.z - 3, .5], [50, 29], [44, 20], [34, 13], [24, 12.5], [14, 12.2], ...P[4]]);
  ph.houseOpen = false; g.player.put(H.x, H.z + 1, 0, 40); out.closedDoorHolds = !walk(g, [[H.x, Z + 2]], { max: 3 }).ok;
  [ph.houseOpen, ph.towerOpen, ph.galOpen] = keep; return out;
}
