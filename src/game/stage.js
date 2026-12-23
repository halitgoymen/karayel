// QA only: sets up one dread moment. import('/src/game/stage.js').then(m => m.stage(K, 3, 'Eve dön ve uyu', { wx: 'fog', h: 22, ev: 9 }))
export function stage(K, ph, ob, o) { const g = K.g, s = K.story; s.w = []; s.talking = false; g.reset(); s.phase = ph; s.setup({ gen: 1, lamp: 1, ...o }); g.ui.fade(0, 0); g.state = 'play'; g.ui.obj(ob); g.dread.key = ''; }
export function look(K, x, z, tx, tz, y, pitch = 0) { K.g.player.put(x, z, Math.atan2(-(tx - x), -(tz - z)), y, pitch); }
