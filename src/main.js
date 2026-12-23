import * as THREE from 'three';
import { Sky } from './world/sky.js';
import { Ocean } from './world/ocean.js';
import { Post } from './gfx/post.js';
import { packArrays, loadModel, model } from './world/assets.js';
import { Terrain, Grass, rocks, stacks } from './world/terrain.js';
import { setupInteriors, build } from './world/structures.js';
import { FX } from './world/fx.js';
import { SIZE } from './world/layout.js';
import { Phys } from './game/phys.js';
import { Input } from './game/input.js';
import { Player } from './game/player.js';
import { UI } from './game/ui.js';
import { Game } from './game/game.js';
import { Route } from './game/route.js';
import { Foes } from './game/foes.js';
import { Dread } from './game/dread.js';
import { Story } from './game/story.js';
import { L, NOTES } from './game/lines.js';
import { Sound } from './audio/audio.js';
const P = new URLSearchParams(location.search), $ = s => document.querySelector(s);
const nextFrame = f => { if (!/[?&]qa/.test(location.search)) return requestAnimationFrame(f); let d = 0; const go = () => { if (d) return; d = 1; f(performance.now()); }; requestAnimationFrame(go); setTimeout(go, 90); };
const snd = new Sound(), ui = new UI(snd); const Q = { low: { dome: [2048, 512], tex: 1024, grass: .35, shadow: 2048, dpr: .8 }, med: { dome: [2048, 768], tex: 1024, grass: .65, shadow: 4096, dpr: 1 }, high: { dome: [4096, 1024], tex: 2048, grass: 1, shadow: 8192, dpr: 1.5 } }[ui.cfg.q] || {};
addEventListener('error', e => ui.err(e.message + '\n' + e.error?.stack)); addEventListener('unhandledrejection', e => { if (typeof e.reason !== 'symbol') ui.err(String(e.reason?.stack || e.reason)); });
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.prepend(r.domElement);
const cam = new THREE.PerspectiveCamera(62, 1, .06, 12000), scene = new THREE.Scene(), fxS = new THREE.Scene(); let scale = 1, post;
function size() { const s = Math.min(devicePixelRatio, Q.dpr); r.setPixelRatio(s); r.setSize(innerWidth, innerHeight); const v = r.getDrawingBufferSize(new THREE.Vector2()); post.size(Math.max(2, v.x * scale | 0), Math.max(2, v.y * scale | 0)); cam.aspect = v.x / v.y; }
async function boot() {
  ui.load(.05, 'Gökyüzü'); await new Promise(q => { requestAnimationFrame(q); setTimeout(q, 60); }); const sky = new Sky(r, Q); post = new Post(r, sky, Q); const ocean = new Ocean(r, { tDome: { value: sky.dome.texture } }); size(); addEventListener('resize', size);
  await Promise.all(['600 40px Spectral', '400 40px Spectral', '600 40px Caveat', '500 40px Caveat'].map(f => document.fonts.load(f, 'Şğİ'))).catch(() => { }); ui.load(.15, 'Dokular'); const mods = ['rock_moss_set_02', 'shrub_03', 'Lantern_01', 'vintage_radio_transceiver', 'barrel_stove', 'vintage_day_bed', 'wooden_table_02', 'painted_wooden_chair_01', 'binder_notebook', 'portable_generator', 'metal_jerrycan', 'lifebuoy', 'wooden_crate_01', 'painted_wooden_cabinet', 'industrial_wall_lamp', 'ocean_buoy']; const [arr] = await Promise.all([packArrays(r, ['dark_rock', 'lichen_rock', 'coast_sand_rocks_02', 'low_tide_rocks', 'river_small_rocks', 'grass_ground', 'sparse_grass', 'rock_path'], Q.tex), ...mods.map(loadModel), snd.load(Object.keys(L), import.meta.env.BASE_URL + 'voice/')]);
  ui.load(.55, 'Ada'); await new Promise(q => { requestAnimationFrame(q); setTimeout(q, 60); }); const ter = new Terrain(arr); setupInteriors(); scene.add(ter.group); ocean.u.tHgt.value = ter.htex; ocean.u.uSize.value = SIZE; const grass = new Grass(ter, Q.grass); scene.add(grass.group); const rk = rocks(ter, model('rock_moss_set_02')); scene.add(rk.group, stacks(ter.mat));
  ui.load(.7, 'Fener'); await new Promise(q => { requestAnimationFrame(q); setTimeout(q, 60); }); const st = build(ter); scene.add(st.group); fxS.add(st.fx); st.dyn.glassU.tDome.value = sky.dome.texture; const fx = new FX(fxS); fx.gulls(scene);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 110, bottom: -110, near: 10, far: 700 }); sun.shadow.bias = -.0002; sun.shadow.normalBias = .06; sun.shadow.radius = 1.5; sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
  const input = ui.input = new Input(r.domElement), phys = new Phys(ter, rk.cols); scene.updateMatrixWorld(true); const d = st.dyn; for (const o of [d.table, d.bed, d.stove, d.cab, d.crate, d.gen]) phys.solid(o); const player = new Player(phys, input, ui.cfg); player.onStep = (s, v) => snd.foot(s, v * (phys.inTower(player.p.x, player.p.z) ? 1.2 : 1));
  const g = new Game({ r, scene, fxScene: fxS, cam, sky, ocean, post, ter, st, fx, phys, input, player, ui, snd, sun, grass }), story = new Story(g); window.K = { g, story, r, THREE, ter, post, sky, ocean, cam, scene, ui, snd, phys, fx, sun };
  g.dread = new Dread(g, story); g.foes = new Foes(g); g.route = new Route(g); g.foes.items();
  if (P.has('bot')) { K.bot = (await import('./game/bot.js')).bot(g, story); K.fast = +P.get('fast') || 1; g.foes.god = true; }
  // ---- menu
  const save = Story.load(); $('#bCont').disabled = !save; g.setWx('clear'); g.setHour(17.78); g.hourV = .0042; g.evMax = 16; g.lampLit = g.genOn = true; g.lampOn = 1; ui.menu(true); const lock = () => { const el = r.domElement, plain = () => el.requestPointerLock?.()?.catch?.(() => { ui.input.free = true; }); const q = el.requestPointerLock?.({ unadjustedMovement: true }); q?.catch?.(e => { if (e.name === 'NotSupportedError') plain(); else ui.input.free = true; }); };
  const start = async (i, f) => { snd.init(); ui.apply(); lock(); await ui.fade(1, .9); ui.menu(false); story.fresh = true; story.run(i, f); }; $('#bNew').onclick = () => { if (save && !$('#bNew').dataset.ok) { $('#bNew').dataset.ok = 1; $('#bNew').textContent = 'Kayıt silinecek. Emin misin?'; return; } start(0, {}); }; $('#bCont').onclick = () => start(save.phase, save.flags); $('#bSet').onclick = () => { ui.menu(false); ui.pauseMenu(true, 'Ayarlar', false); };
  let paused = false; const pause = p => { if (g.state === 'menu') return; paused = p; ui.pauseMenu(p); snd.pause(p); input.clr(); if (p) document.exitPointerLock?.(); else lock(); }; $('#bRes').onclick = () => { if (g.state === 'menu') { ui.pauseMenu(false); ui.menu(true); } else pause(false); }; $('#bMenu').onclick = () => location.reload(); $('#bRetry').onclick = () => { pause(false); ui.fade(1, .4).then(() => story.retry()); }; $('#bFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); const book = () => { const l = [...(story.phase >= 3 ? ['log1'] : []), ...g.pages, ...(story.flags.last || story.phase > 7 ? ['last'] : [])]; if (!l.length) { ui.toast('Defter henüz boş.'); return; } g.bk = ((g.bk ?? -1) + 1) % l.length; ui.note(l[g.bk]); ui.toast(`${g.bk + 1}/${l.length}`); }; $('#bNote').onclick = () => { pause(false); book(); };
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && g.state === 'play' && !paused && !P.has('qa') && had) pause(true); if (document.pointerLockElement) had = true; }); let had = false; r.domElement.addEventListener('click', () => { if (g.state !== 'menu' && !document.pointerLockElement) lock(); }); addEventListener('blur', () => { if (g.state === 'play' && !paused && !P.has('qa')) pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && g.state === 'play' && !P.has('qa')) pause(true); });
  // ---- loop
  let last = performance.now(), acc = 0, avg = 12, cool = 3; const H = 1 / 60;
  const frame = () => { nextFrame(frame); const n = performance.now(); let dt = Math.min(.1, (n - last) / 1000); last = n; avg += (dt * 1000 - avg) * .04; r.info.reset(); input.pad();
    if (input.hit('pause')) { if (g.state !== 'menu') pause(!paused); } if (paused) { input.end(); return; } if (input.hit('notes') && g.state === 'play' && !ui.noteOn && !g.ctrl) { book(); input.pressed.delete('notes'); }
    if (K.slow) dt *= K.slow; for (let k = 0; k < (K.fast || 1); k++) { acc += dt; let c = 0; while (acc >= H && c++ < 6) { if (g.state === 'play') g.fixed(H); acc -= H; } if (c >= 6) acc = 0; if (g.state === 'play') { K.bot?.(dt); story.tick(dt); } if (k < (K.fast || 1) - 1) { g.time += dt; g.horn -= dt; } } g.update(dt, acc / H); post.render({ scene, fx: fxS, late: fx.late, ocean, cam, dt, time: g.time, sunShadow: sun.shadow }); input.end();
    if (!K.noScale && !(P.has('qa') && dt > .06) && (cool -= dt) < 0) { if (avg > 21 && scale > .55) { scale = Math.max(.5, scale - .125); cool = 3; size(); } else if (avg < 10 && scale < 1) { scale = Math.min(1, scale + .125); cool = 6; size(); } } };
  ui.load(.9, 'Işıklar'); await new Promise(q => { requestAnimationFrame(q); setTimeout(q, 60); }); g.update(.016, 0); post.render({ scene, fx: fxS, ocean, cam, dt: .016, time: 0, sunShadow: sun.shadow }); last = performance.now(); frame(); ui.load(1); ui.fade(0, 1.8); if (P.has('phase')) { story.fresh = true; ui.menu(false); $('#bCont').disabled = false; story.run(+P.get('phase'), JSON.parse(P.get('flags') || '{}')); } K.ready = true;
}
boot().catch(e => { console.error(e); ui.err(String(e?.stack || e)); });
