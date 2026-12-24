'use strict';
// RIFTBLADE: one fight simulated once, seen through five realities.
const $ = i => document.getElementById(i), clamp = (x, a, b) => x < a ? a : x > b ? b : x, TAU = Math.PI * 2, angd = (a, b) => { let d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const GAME = { state: 'load', w: 0, lowfx: touch, time: 0, stop: 0, slow: 0, wave: null, foes: [], orbs: [], q: [], hits: 0, combo: 0, comboT: 0, score: 0, ult: 0, loop: 0, wv: 0, cd: 0, best: 0, later: [], rain: [], arcs: [], vort: [], bo: {}, style: 0, tricks: [], artSet: new Set(), R: Math.random, live: 0 };
try { GAME.best = +localStorage.getItem('riftblade-best') || 0; } catch (e) { }
const SPEC = {
  grunt: { hp: 80, sp: 3.6, r: .55, h: 1.1, range: 1.75, dmg: 12, pts: 100, n: 5, gap: 1.35 }, stalker: { hp: 100, sp: 4.8, r: .5, h: 1.3, range: 5.2, dmg: 14, pts: 150, n: 3, gap: 1.35 },
  wisp: { hp: 55, sp: 2.6, r: .55, h: 1.7, range: 10, dmg: 11, pts: 130, n: 4, gap: 1.35 }, brute: { hp: 420, sp: 1.9, r: 1, h: 1.6, range: 3, dmg: 25, pts: 500, n: 2, gap: 2 }
};
const WAVES = [
  { t: 'First strokes', f: [['grunt', 0], ['grunt', 0], ['grunt', 0]] }, { t: 'Another reality', f: [['grunt', 1], ['grunt', 1], ['grunt', 1], ['grunt', 0], ['grunt', 0]] },
  { t: 'Leaping panels', f: [['stalker', 2], ['grunt', 0], ['stalker', 2], ['grunt', 1], ['stalker', 2], ['grunt', 0], ['stalker', 1]] }, { t: 'Lights in the paint', f: [['wisp', 4], ['grunt', 3], ['wisp', 4], ['grunt', 3], ['wisp', 4], ['grunt', 3], ['wisp', 2], ['stalker', 0]] },
  { t: 'Something heavy', f: [['brute', 3], ['grunt', 1], ['wisp', 4], ['stalker', 0], ['grunt', 2], ['grunt', 2], ['stalker', 4]] }, { t: 'All worlds at once', f: [['stalker', 1], ['grunt', 2], ['wisp', 0], ['brute', 4], ['grunt', 3], ['stalker', 3], ['wisp', 1], ['grunt', 0], ['brute', 2]] }, { boss: 1, t: 'The dragon between worlds' }
];
const WORDS = [['斬', '一閃', '断'], ['ZAP', 'SURGE', 'VOLT'], ['POW!', 'WHAM!', 'KRAK!', 'BAM!'], ['CRIT', 'BREAK', 'SMASH'], ['Vlan !', 'Éclat !', 'Bravo !']];
const TAG = ['Ink cuts twice', 'Lightning leaps', 'Knockout punch', 'Blocks burst', 'Paint swirls in'];

/* ---------- actors ---------- */
const HM = [], GEOS = {}; let hero, dragon;
class WispRig {
  constructor() { this.bones = [...Array(16)].map(() => ({ matrixWorld: new THREE.Matrix4() })); this.sk = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())); this.pos = V3(); this.yaw = 0; this.tilt = 0; this.sc = 1; this.t = Math.random() * 9; this.sq = 0; }
  solve() { const s = this.sc, q = 1 + this.sq * .3 + Math.sin(this.t * 3) * .05; _eu.set(this.tilt, this.yaw, Math.sin(this.t * 1.7) * .14); _m.compose(this.pos, _qq.setFromEuler(_eu), _a.set(s / Math.sqrt(q), s * q, s / Math.sqrt(q))); for (const b of this.bones) b.matrixWorld.copy(_m); }
  at(i, o = V3()) { return o.copy(this.pos); }
}
function makeHero() {
  const st = { rim: .35, id: 0, flash: 0 }, rig = new Rig('hero'); hero = { rig, st, hp: 100, max: 100, x: 0, z: 0, y: 0, vy: 0, art: 0, edge: 0, yaw: Math.PI, vx: 0, vz: 0, act: null, inv: 0, dashCd: 0, tgt: new Float32Array(PN), buf: null, bufT: 0, chain: 0, chainT: 0, meshes: [], weap: [] };
  for (let w = 0; w < 5; w++) { hero.meshes.push(GFX.mesh(w, GEOS['hero' + w], st, { skin: rig.sk })); hero.weap.push(GFX.mesh(w, buildWeapon(w), { rim: 0, id: .37 })); }
  const scarf = new Cloth(11, .13, .085), cape = new Cloth(8, .15, .26); scarf.wf = t => 1 - t * .35; cape.wf = t => .55 + t * .75; const cc = new Cloth(9, .145, .3, 15); cc.wf = t => .62 + t * .62 + (t < .05 ? .06 : 0); cc.fold = (t, u) => (Math.cos(u * 11) * .045 + Math.sin(u * 5 + t * 2) * .02) * (.25 + t) - u * u * .1 * (1 - t * .6); cc.hem = u => Math.abs(Math.sin(u * 9.4)) * .075; hero.cloth = [scarf, cape, cc];
  const H = hex, C = [t => t > .9 ? H(0xf0e6cc) : H(0xc8240f), t => { const c = H(t > .85 ? 0xff2a9a : 0x19e3ff); return c.map(v => v * 1.4); }, (t, k) => H(0xf02a28), (t, k) => (Math.floor(t * 8) + k) % 2 ? H(0xe0402f) : H(0xc23024), t => Math.sin(t * 22) > 0 ? H(0xf0b428) : H(0xd8641c)];
  C.forEach((f, w) => { const s = w === COMIC ? cc : w === VOX ? cape : scarf; s.color(f); const g = new THREE.BufferGeometry(); g.setIndex(s.geo.index); for (const k in s.geo.attributes) g.setAttribute(k, k === 'aCol' ? s.geo.attributes[k].clone() : s.geo.attributes[k]); GFX.mesh(w, g, { rim: .2, id: .61 }, { dbl: 1 }); });
}
function makeFoes() {
  let id = 1; for (const ty in SPEC) for (let i = 0; i < SPEC[ty].n; i++) {
    const rig = ty === 'wisp' ? new WispRig() : new Rig(ty), st = { id: (id++ * .057) % 1, world: 0, tint: V3(), flash: 0, dis: 0, ang: 0 }, f = { ty, S: SPEC[ty], rig, st, on: 0, tgt: new Float32Array(PN), meshes: [], v: V3(), p: rig.pos };
    for (let w = 0; w < 5; w++) { const m = GFX.mesh(w, GEOS[ty + w], st, { skin: rig.sk }); m.visible = false; f.meshes.push(m); } if (ty === 'echo') { f.weap = [0, 1, 2, 3, 4].map(w => { const m = GFX.mesh(w, hero.weap[w].geometry, st); m.visible = false; f.meshes.push(m); return m; }); } GAME.foes.push(f);
  }
}
function makeDragon() {
  const rig = new DragonRig(), st = { id: .83, world: 0, tint: V3(), flash: 0, dis: 0, ang: 0, rim: .25 }, mk = (w, p) => { const r = GEOS['dragon' + (w === VOX ? 'v' : 's') + p], a = w === NEON ? 0 : w === COMIC ? 1 : w === OIL ? 2 : -1; const m = GFX.mesh(w, toGeo(r, a < 0 ? null : r.alts[a]), st, { skin: rig.sk }); m.visible = false; return m; };
  dragon = { ty: 'dragon', boss: 1, S: { r: 1.7, h: 1, pts: 5000, gap: 2.3 }, rig, st, on: 0, p: rig.head, v: V3(), meshes: [], state: 'off', t: 0, max: 1200, hp: 1200 }; for (let w = 0; w < 5; w++) dragon.meshes.push(mk(w, 0), mk(w, 1));
}
const show = (f, v) => { f.on = v ? 1 : 0; f.meshes.forEach(m => m.visible = !!v); };
const alive = () => GAME.foes.filter(f => f.on && f.state !== 'die'), hpos = (o = V3()) => o.set(hero.x, 1.1, hero.z);

function spawnFoe(ty, home, x, z, el) {
  const f = GAME.foes.find(q => q.ty === ty && !q.on); if (!f) return null; if (x === undefined) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.8; x = clamp(hero.x * .4 + Math.cos(a) * 9, -11, 11); z = clamp(hero.z * .4 + Math.sin(a) * 9, -11.5, 6); }
  show(f, 1); f.home = home; f.max = f.hp = f.S.hp * (1 + GAME.loop * .35); dressFoe(f, el); f.state = 'spawn'; f.t = 0; f.p.set(x, ty === 'wisp' ? f.S.h : 0, z); f.v.set(0, 0, 0); f.y = 0; f.vy = 0; f.st.world = home; f.st.tint.copy(GFX.worlds[home].acc); f.st.dis = 1; f.st.ang = 0; f.st.flash = 0; f.st.ghost = undefined; f.cool = .3 + Math.random() * .9; f.stag = 0; f.wob = Math.random() * 9; f.side = Math.random() < .5 ? -1 : 1; f.rig.tilt = 0; f.rig.yaw = Math.atan2(hero.x - x, hero.z - z);
  const c = FX.acc(home); FX.ring(f.p, 2.2, c); FX.spawn(7, V3(x, 1, z), { c, s: .2, s1: 1.7, life: .5 }); return f;
}

/* ---------- worlds ---------- */
function setWorld(w) { GAME.w = AUDIO.w = w; document.body.dataset.w = w; $('ink').textContent = WNAME[w]; hud(true); }
function shift(w) {
  if (w === GAME.w || GAME.cd > 0 || GAME.state !== 'play' || GAME.ultT || GAME.fin || GAME.wave || hero.dead) return false; const old = GAME.w, p = hpos(); GAME.cd = .75 * (1 - .3 * bo('haste')); hero.art = 1.3; GAME.ms = GAME.t0; styleUp('shift' + w, 5); GAME.wave = { R: .4, t: 0, from: old, p }; setWorld(w); AUDIO.s('shift');
  let ph = 0; for (const f of alive()) { const d = Math.hypot(f.p.x - hero.x, f.p.z - hero.z);
    if (f.state === 'atk' && f.home === old && !f.hitDone && f.hitT - f.t < .42 && d < 5) { f.hitDone = 1; ph++; stagger(f, .9); }
    else if (f.home === w && d < 6 && GAME.time - (f.lastSt || -9) > 4 && f.ty !== 'brute') { f.lastSt = GAME.time; stagger(f, .55); } }
  for (const o of GAME.orbs) if (o.home === old && !o.mine && Math.hypot(o.p.x - hero.x, o.p.z - hero.z) < 2.6) { o.dead = 1; ph++; }
  if (bo('nova')) GAME.later.push([.02, () => { FX.ring(p, 4.6, FX.acc(w), { w: .16, life: .45 }); BLAZE.shock(p, .8); for (const f of near(p, 4)) hurtFoe(f, 5 * bo('nova'), V3(f.p.x - p.x, 0, f.p.z - p.z).normalize(), { all: 1, quiet: 1 }); }]);
  if (ph) { styleUp('phase', 28); BLAZE.shock(p, 1); GAME.slow = .75; charge(18 * ph); AUDIO.s('phase'); hero.inv = Math.max(hero.inv, .5); FX.text('PHASED!', p.clone().setY(2.3), { z: 46, c: ACC[w], life: 1.1 }); GAME.phased = (GAME.phased || 0) + 1; }
  FX.ring(p, 6, FX.acc(w), { life: .6, w: .2 }); if (!hero.act) act('shift'); const b = $('banner'); b.innerHTML = `<b>${WNAME[w]}</b><i>${TAG[w]}</i>`; replay(b); GAME.shifts = (GAME.shifts || 0) + 1; return true;
}
const replay = e => { e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
const charge = v => { const o = GAME.ult; GAME.ult = Math.min(100, o + v * (1 + .35 * bo('lens'))); if (o < 100 && GAME.ult >= 100) { AUDIO.s('ready'); FX.text('KALEIDOSCOPE READY', hpos().setY(2.4), { z: 26, c: '#fff', life: 1.3 }); } };
const shake = v => { if (!calm) FX.shake = Math.min(1, FX.shake + v); };

/* ---------- hero ---------- */
function act(n) { const c = HERO[n]; hero.act = { n, c, t: 0, hit: new Set(), y0: hero.yaw }; return hero.act; }
function target(max) { let b = null, s = 1e9; const mx = IN.x, mz = IN.z, ml = Math.hypot(mx, mz); for (const f of [...alive(), ...(dragon.on && dragon.open ? [dragon] : [])]) { const dx = f.p.x - hero.x, dz = f.p.z - hero.z, d = Math.hypot(dx, dz) - f.S.r; if (d > max) continue; let q = d + (f.home === GAME.w ? -1.2 : 0); if (ml > .3) q -= (dx * mx + dz * mz) / (d + f.S.r + .1) / ml * 2.2; if (q < s) { s = q; b = f; } } return b; }
function swing(heavy) {
  const h = hero; if (heavy && !h.y) { const b = alive().filter(f => f.brk > 0 && f.state === 'hurt' && Math.hypot(f.p.x - h.x, f.p.z - h.z) < f.S.r + 3.4)[0]; if (b) return finisher(b); if (h.art > 0) return art(GAME.w); }
  if (h.y > .15) { const t = target(4), a = act(heavy ? 'meteor' : h.an ? 'air2' : 'air1'); h.an = !h.an; if (t) h.yaw = Math.atan2(t.p.x - h.x, t.p.z - h.z); a.y0 = h.yaw; a.go = t && !heavy ? clamp(Math.hypot(t.p.x - h.x, t.p.z - h.z) - t.S.gap * .8, -.2, 1.6) : 0; if (heavy) h.vy = 3.5; else h.vy = Math.max(h.vy, 1.2); AUDIO.s('swing', heavy ? 1.6 : 1); return; }
  if (heavy && h.chainT > 0 && h.chain % 3 === 2) { h.chain = 0; const a = act('riser'), t = target(5); if (t) { h.yaw = Math.atan2(t.p.x - h.x, t.p.z - h.z); a.go = clamp(Math.hypot(t.p.x - h.x, t.p.z - h.z) - t.S.gap, -.25, 3); } else a.go = .8; a.y0 = h.yaw; AUDIO.s('swing', 1.6); return; }
  const n = heavy ? 'heavy' : ['slash1', 'slash2', 'slash3'][hero.chainT > 0 ? hero.chain % 3 : 0]; if (!heavy) hero.chain = hero.chainT > 0 ? hero.chain + 1 : 1; hero.chainT = 1; const a = act(n), t = target(5.2); a.tg = t;
  if (t) { hero.yaw = Math.atan2(t.p.x - hero.x, t.p.z - hero.z); a.go = clamp(Math.hypot(t.p.x - hero.x, t.p.z - hero.z) - t.S.gap, -.25, 3.4); } else { if (Math.hypot(IN.x, IN.z) > .2) hero.yaw = Math.atan2(IN.x, IN.z); a.go = a.c.step; } a.y0 = hero.yaw; AUDIO.s('swing', heavy || n === 'slash3' ? 1.5 : 1);
}
function dash() { if (hero.dashCd > 0) return; if (Math.hypot(IN.x, IN.z) > .2) hero.yaw = Math.atan2(IN.x, IN.z); act('dash'); hero.dashCd = .5; hero.inv = Math.max(hero.inv, .3); AUDIO.s('dash'); FX.dust(V3(hero.x, 0, hero.z), 6); }
function press(k) { hero.buf = k; hero.bufT = .28; }
function heroStep(dt) {
  const h = hero, r = h.rig, w = GAME.w; h.inv -= dt; h.dashCd -= dt; h.bufT -= dt; if (!h.act || !h.act.c.hit) h.chainT -= dt * 2.2; h.st.flash = Math.max(0, h.st.flash - dt * 6);
  const a = h.act, free = !a || a.n === 'shift' || (a.c.hit && a.t > a.c.hit[1] + .02) || (a.n === 'hurt' && a.t > .22) || (a.n === 'dash' && a.t > .15);
  if (h.buf && h.bufT > 0 && !h.dead) { if (h.buf === 'dash' && (free || (a.c.hit && a.n !== 'heavy') || a.t < .1) && h.dashCd <= 0) { h.buf = null; dash(); } else if (free && h.buf !== 'dash') { const k = h.buf; h.buf = null; swing(k === 'heavy'); } }
  if (h.y > 0 || h.vy > 0) { const m = h.act && h.act.n === 'meteor'; h.vy -= (m ? (h.act.t > .1 ? 90 : 5) : h.act && h.act.c.air ? 7 : 19) * dt; h.y = Math.max(0, h.y + h.vy * dt); if (!h.y) { h.vy = 0; h.jug = 0; if (m) meteorLand(); else FX.dust(V3(h.x, 0, h.z), 5); } }
  const A = h.act, ml = Math.min(1, Math.hypot(IN.x, IN.z)), sp = 6.6; let tx = 0, tz = 0, extra = 0;
  if (h.dead) { h.y = Math.max(0, h.y - dt * 9); r.pos.set(h.x, h.y, h.z); r.drive(HERO.down.keys[0][1], dt, 7); }
  else if (A && A.n !== 'shift') {
    const c = A.c, o = A.t; A.t += dt;
    if (A.n === 'dash') { const v = 19 * (1 - A.t / c.dur * .45); h.x += Math.sin(h.yaw) * v * dt; h.z += Math.cos(h.yaw) * v * dt; for (const f of alive()) if (f.home === w && !A.hit.has(f) && Math.hypot(f.p.x - h.x, f.p.z - h.z) < f.S.r + .8) { A.hit.add(f); hurtFoe(f, 6, V3(Math.sin(h.yaw), 0, Math.cos(h.yaw)), { quiet: 1 }); } }
    else if (c.hit) { const q = t => { const x = clamp(t / c.hit[1], 0, 1); return x * x * (3 - 2 * x); }, d = (A.go || 0) * (q(A.t) - q(o)); h.x += Math.sin(A.y0) * d; h.z += Math.cos(A.y0) * d; if (c.spin) { const e = clamp((A.t - c.hit[0]) / (c.hit[1] - c.hit[0]), 0, 1); extra = TAU * e * e * (3 - 2 * e); } }
    const n = 3; for (let i = 1; i <= n; i++) { const t = o + dt * i / n; sampleClip(h.tgt, c, t); r.pos.set(h.x, h.y, h.z); r.yaw = A.y0 + extra; r.drive(h.tgt, dt / n, A.n === 'dash' ? 22 : 48); if (c.hit && t > c.hit[0] - .05 && t < c.hit[1] + .05) { const L = WLEN[w]; FX.trail(0, _a.set(0, L * .28, 0).applyMatrix4(r.wm), _b.set(0, L * 1.06, 0).applyMatrix4(r.wm)); } }
    if (c.up && o < c.hit[0] && A.t >= c.hit[0]) { h.vy = 8.4; h.y = Math.max(h.y, .02); FX.dust(V3(h.x, 0, h.z), 8); BLAZE.shock(hpos(), .5); } if (c.hit && !A.fin && A.t >= c.hit[0] && o <= c.hit[1]) strike(A);
    if (c.slam && o < c.hit[0] + .1 && A.t >= c.hit[0] + .1) { const q = V3(h.x + Math.sin(h.yaw) * 1.7, 0, h.z + Math.cos(h.yaw) * 1.7); FX.ring(q, 2.3, FX.acc(w)); FX.dust(q, 7, .5, 4); shake(.16); }
    h.yaw = A.y0; if (A.t >= c.dur) { if (extra) r.yaw = A.y0; h.act = null; } h.vx = h.vz = 0;
  } else {
    if (ml > .08) { tx = IN.x / Math.max(1, Math.hypot(IN.x, IN.z)) * sp; tz = IN.z / Math.max(1, Math.hypot(IN.x, IN.z)) * sp; }
    const k = 1 - Math.exp(-dt * 13); h.vx += (tx - h.vx) * k; h.vz += (tz - h.vz) * k; h.x += h.vx * dt; h.z += h.vz * dt; const v = Math.hypot(h.vx, h.vz), near = target(4.5);
    let ty = h.yaw; if (v > 3.2 || (v > .4 && !near)) ty = Math.atan2(h.vx, h.vz); else if (near) ty = Math.atan2(near.p.x - h.x, near.p.z - h.z); h.yaw += angd(h.yaw, ty) * (1 - Math.exp(-dt * 13)); r.yaw = h.yaw; r.pos.set(h.x, h.y, h.z);
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), ph = r.phase; r.loco(h.tgt, GUARD, h.vx * c - h.vz * s, h.vx * s + h.vz * c, dt); if (h.y > .1) for (let i = 22; i < 30; i++) h.tgt[i] = HERO.air1.keys[0][1][i]; else if (v > 4 && Math.floor(ph / Math.PI) !== Math.floor(r.phase / Math.PI)) FX.dust(r.pos, 2, .22, 1);
    if (A) { A.t += dt; if (v < 1.5) sampleClip(h.tgt, A.c, A.t); else { const g = sampleClip(new Float32Array(PN), A.c, A.t); for (let i = 6; i < 22; i++) h.tgt[i] = g[i]; } if (A.t > A.c.dur) h.act = null; }
    r.drive(h.tgt, dt, 17, w === COMIC);
  }
  const R = Math.hypot(h.x, h.z); if (R > 13) { h.x *= 13 / R; h.z *= 13 / R; } h.z = Math.min(h.z, 8.5); for (const f of alive()) { const dx = h.x - f.p.x, dz = h.z - f.p.z, d = Math.hypot(dx, dz) || 1, m = f.S.r + .32; if (d < m && h.y < 1 && f.state !== 'fly' && !(A && A.n === 'dash')) { h.x += dx / d * (m - d); h.z += dz / d * (m - d); } }
}
function meteorLand() {
  const h = hero, p = V3(h.x, 0, h.z), k = 1 + .4 * bo('air'); FX.slam(p, 4.2, GAME.w); BLAZE.burst(V3(p.x, .4, p.z), 1.5); BLAZE.shock(V3(p.x, .6, p.z), 1.2); BLAZE.scorch(p.x, p.z, 1.9, 5); AUDIO.s('slam'); AUDIO.s('whoof'); shake(.7); GAME.stop = .06; styleUp('meteor', 22); h.inv = Math.max(h.inv, .25);
  for (const f of near(p, 3.1)) hurtFoe(f, 20 * k, V3(f.p.x - p.x, 0, f.p.z - p.z).normalize(), { big: 1.8, launch: 1, all: f.state === 'fly' }); if (dragon.on && dragon.open && Math.hypot(dragon.p.x - p.x, dragon.p.z - p.z) < 4) hurtFoe(dragon, 20 * k, V3(0, 0, -1), { big: 2 }); if (h.act) { h.act.n = 'slash3'; h.act.c = HERO.slash3; h.act.t = .36; }
}
function clothStep(dt) {
  for (const f of GAME.foes) if (f.weap && f.on) f.weap.forEach(m => { m.matrix.copy(f.rig.wm); m.matrixWorldNeedsUpdate = true; });
  hero.weap.forEach(m => { m.matrix.copy(hero.rig.wm); m.matrixWorldNeedsUpdate = true; });
  const r = hero.rig, b = V3(-Math.sin(r.yaw), .1, -Math.cos(r.yaw)), s = V3(Math.cos(r.yaw), 0, -Math.sin(r.yaw)), a = V3(0, PROP.hero.J[4][1] + .05, -.125).applyMatrix4(_m.multiplyMatrices(r.bones[2].matrixWorld, r.sk.boneInverses[2])); const lo = V3(-Math.sin(r.yaw), 0, -Math.cos(r.yaw));
  for (const c of hero.cloth) { c.step(dt, a, b, s, U.uT.value); for (let i = 1; i < c.n; i++) { const p = c.p[i], q = (p.x - a.x) * lo.x + (p.z - a.z) * lo.z, m = .03 + Math.min(.1, i * .03); if (q < m) p.addScaledVector(lo, m - q); } }
}
function strike(A) {
  const h = hero, c = A.c, fx = Math.sin(A.y0), fz = Math.cos(A.y0); for (const f of [...alive(), ...(dragon.on && dragon.open ? [dragon] : [])]) { if (A.hit.has(f)) continue; const dx = f.p.x - h.x, dz = f.p.z - h.z, d = Math.hypot(dx, dz); if (d - f.S.r > c.reach - .3) continue; if (c.arc < 3 && d > f.S.r + .3 && Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)) > c.arc) continue; A.hit.add(f); { const q = V3(dx / (d || 1), 0, dz / (d || 1)); hurtFoe(f, c.dmg, q, { big: c.heavy ? 2 : c.slam || c.up ? 1.6 : 1, launch: c.heavy || c.slam || c.up, up: c.up, air: c.air }); if ((c.slam || c.up || c.heavy) && bo('shade')) GAME.later.push([.2, () => { GHOSTS.add(.5, f.home); hurtFoe(f, 5 * bo('shade'), q, { all: 1, big: 1.2 }); }]); } if (A.k !== A.n) { A.k = A.n; styleUp(A.n, c.heavy || c.slam || c.up ? 13 : 7); } }
  for (const o of GAME.orbs) if (!o.mine && !o.dead && Math.hypot(o.p.x - h.x, o.p.z - h.z) < 2.5) { o.mine = 1; o.t = 0; const t = o.src && o.src.on ? o.src.p : V3(h.x + fx * 20, 1.5, h.z + fz * 20); o.v.subVectors(t, o.p).normalize().multiplyScalar(21); o.c = FX.acc(GAME.w); AUDIO.s('deflect'); FX.spawn(2, o.p, { c: [1, 1, 1], s: .6, s1: 1.3, life: .2 }); FX.text('RETURN!', o.p, { z: 30, c: ACC[GAME.w] }); charge(5); GAME.stop = Math.max(GAME.stop, .04); }
}

/* ---------- damage ---------- */
function stagger(f, t) { if (f.boss) return; f.state = 'hurt'; f.t = 0; f.stag = t; f.st.ang = 0; if (f.tele) { f.tele.life = 0; f.tele.k = 3; f.tele = null; } }
function hurtFoe(f, dmg, dir, o = {}) {
  if (!f.on || f.state === 'die') return; const w = GAME.w, res = o.all || f.home === w, d = Math.max(1, Math.round(tune(f, dmg * (res ? 3 + .6 * bo('reso') : .5 * (1 + 1.2 * bo('off'))), res, o))), p = f.boss ? V3(f.p.x, 1.2, f.p.z).addScaledVector(dir, -1.2) : V3(f.p.x, f.p.y + f.S.h * .95, f.p.z).addScaledVector(dir, -f.S.r * .5);
  const big = o.big || 1; if (f.ward && !f.boss) { if (res && !o.quiet) { f.ward = 0; const q = V3(f.p.x, f.S.h, f.p.z); FX.spawn(7, q, { c: FX.acc(f.home), s: 1, s1: 3, life: .4, w: .12 }); FX.text('WARD BROKEN', q.setY(2.2), { z: 26, c: ACC[f.home] }); AUDIO.s('deflect'); } else return; }
  f.hp -= d; f.st.flash = res ? 1 : .25; GAME.combo++; GAME.comboT = 2.6; GAME.maxCombo = Math.max(GAME.maxCombo || 0, GAME.combo); GAME.score += Math.round(d * (1 + Math.min(4, GAME.combo / 12 | 0)) * (1 + .2 * styleRank()) * (GAME.mod ? GAME.mod.p : 1)); if (GAME.combo >= 100) medal('combo');
  if (o.quiet && !o.big) { for (let i = 0; i < 5; i++) FX.spawn(0, p, { v: V3((Math.random() - .5) * 7, Math.random() * 5, (Math.random() - .5) * 7), c: FX.acc(f.home), s: .1, s1: 0, life: .3, g: 10 }); } else FX.hit(p, dir, f.home, res ? big : .4, w); AUDIO.s('hit', big); if (res) { AUDIO.s('reso'); charge(o.quiet ? 1 : 2.6); GAME.reso = (GAME.reso || 0) + 1; }
  if (!o.quiet || o.big) FX.text(o.crit ? d + '!' : d, p, { z: (res ? 30 + big * 8 : 20) * (o.crit ? 1.35 : 1), c: res ? ACC[f.home] : '#b9bccb' }); if (res && !o.quiet && big > 1.2) FX.text(WORDS[w][Math.random() * WORDS[w].length | 0], p.clone().setY(p.y + .5), { z: 54 + big * 10, c: ACC[w], big: 1, life: .75 });
  else if (!res && Math.random() < .35) FX.text('OUT OF PHASE', p.clone().setY(p.y + .4), { z: 17, c: ACC[f.home], life: 1 });
  if (!o.quiet) { GAME.stop = Math.max(GAME.stop, res ? .035 + .03 * big : .015); shake(res ? .1 + .13 * big : .04); }
  if (f.boss) { bossHurt(f); return; } if (f.ty === 'echo') { const q = Math.floor(f.hp / f.max * 4); if (f.hp > 0 && q < (f.ph === undefined || f.hp + d >= f.max ? 3 : f.ph)) { let nw; do nw = Math.random() * 5 | 0; while (nw === f.home); f.home = nw; f.st.world = nw; f.st.tint.copy(GFX.worlds[nw].acc); FX.spawn(7, p, { c: FX.acc(nw), s: .3, s1: 3, life: .5, w: .14 }); FX.text(WNAME[nw] + '!', p.clone().setY(2.6), { z: 40, c: ACC[nw], life: 1 }); AUDIO.s('shift'); } f.ph = q; }
  const tough = f.ty === 'brute' || f.ty === 'echo' || f.el; if (tough && !f.done && !o.fin && f.hp <= f.max * .22) { f.done = 1; f.hp = Math.max(f.hp, 1); breakFoe(f); return; } if (f.brk > 0 && f.hp <= 0 && GAME.fin && GAME.fin.f === f && GAME.fin.n < 3) f.hp = 1;
  const dead = f.hp <= 0, heavy = f.ty === 'brute' || (f.ty === 'echo' && !o.up) || f.brk > 0;
  if (dead) { f.state = 'die'; f.t = 0; f.v.copy(dir).multiplyScalar(heavy ? 3 : w === COMIC ? 15 : 7); f.vy = heavy ? 2 : 5.5; f.st.ang = 0; if (f.tele) { f.tele.life = 0; f.tele.k = 3; f.tele = null; } GAME.score += f.S.pts * (1 + Math.min(4, GAME.combo / 12 | 0)); GAME.kills = (GAME.kills || 0) + 1; charge(5); if (bo('vamp')) heal(2 * bo('vamp')); if (f.ty === 'echo') medal('shadow'); if (f.el === 'splitting') GAME.later.push([.5, () => { for (const k of [-1, 1]) { const q = spawnFoe('grunt', f.home, f.p.x + k * .8, f.p.z); if (q) { q.rig.sc = .78; q.max = q.hp *= .5; } } }]); AUDIO.s('die'); FX.hit(p, V3(0, .6, 0), f.home, 2, w); if (!GAME.q.length && alive().length === 0 && !dragon.on) { GAME.slow = Math.max(GAME.slow, .6); } }
  else if (res && (!heavy || o.launch)) { if (o.launch && !heavy) { f.state = 'fly'; f.t = 0; if (o.up) { f.v.copy(dir).multiplyScalar(.9); f.vy = 9; f.jug = 0; } else if (f.y > .3 && !o.big) { f.v.copy(dir).multiplyScalar(.5); f.vy = 3; } else { f.v.copy(dir).multiplyScalar(w === COMIC ? 14 : 6.5); f.vy = 5; } if (f.tele) { f.tele.life = 0; f.tele.k = 3; f.tele = null; } f.st.ang = 0; } else if (f.state === 'fly' && o.air) { f.jug = (f.jug || 0) + 1; hero.jug = (hero.jug || 0) + 1; if (hero.jug >= 6) medal('air'); f.t = 0; f.vy = Math.max(1.4, 4.1 - f.jug * (.42 - .12 * bo('air'))); f.v.copy(dir).multiplyScalar(.7); hero.vy = Math.max(hero.vy, 2.5 - f.jug * .18); styleUp('air' + (f.jug & 1), 12); } else if (f.state === 'fly') { f.vy = Math.max(f.vy, 2); } else { stagger(f, .42); f.v.copy(dir).multiplyScalar(w === COMIC ? 8 : 3.4); } }
  else if (!heavy) f.v.addScaledVector(dir, 1);
  if (res && !o.quiet && !o.all) power(w, f, p, dir);
}
const near = (p, r, x) => alive().filter(f => f !== x && Math.hypot(f.p.x - p.x, f.p.z - p.z) < r + f.S.r);
function power(w, f, p, dir) { // what a resonant hit does in each reality
  if (w === INK) GAME.later.push([.17, () => { if (!f.on) return; const s = V3(-dir.z, .3, dir.x).multiplyScalar(1.5), q = V3(f.p.x, f.p.y + f.S.h, f.p.z); FX.spawn(8, q.clone().sub(s), { v: q.clone().add(s), c: [.75, .05, .02], life: .3, s: .5, s1: .1 }); hurtFoe(f, 3, dir, { quiet: 1 }); }]);
  else if (w === NEON) { let a = p; near(p, 5.5, f).slice(0, 3).forEach((q, i) => { const b = V3(q.p.x, q.p.y + q.S.h, q.p.z), s = a; a = b; GAME.later.push([.05 * (i + 1), () => { FX.bolt(s, b, FX.acc(NEON)); FX.bolt(s, b, [1, .2, .7]); hurtFoe(q, 5, V3(b.x - s.x, 0, b.z - s.z).normalize(), { quiet: 1, all: 1 }); }]); }); }
  else if (w === VOX) near(p, 2.6, f).forEach(q => hurtFoe(q, 5, V3(q.p.x - p.x, 0, q.p.z - p.z).normalize(), { quiet: 1, all: 1 })), [...Array(8)].forEach((_, i) => FX.spawn(0, p, { v: V3(Math.cos(i * .8) * 6, 4 + Math.random() * 3, Math.sin(i * .8) * 6), c: FX.acc(f.home), s: .15, s1: .05, g: 15, life: .7, vr: 6, floor: 1 }));
  else if (w === OIL) { near(p, 5.5, f).forEach(q => { if (q.ty !== 'brute') q.v.set(p.x - q.p.x, 0, p.z - q.p.z).multiplyScalar(3.2); }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; FX.spawn(0, V3(p.x + Math.cos(a) * 2.4, .8, p.z + Math.sin(a) * 2.4), { v: V3(-Math.cos(a) * 5 - Math.sin(a) * 5, .6, -Math.sin(a) * 5 + Math.cos(a) * 5), c: i % 2 ? [.95, .68, .1] : [.12, .3, .8], s: .16, s1: .04, life: .4 }); } }
}
function hurtHero(d, src, dir) {
  const h = hero; if (h.dead || GAME.ultT || GAME.fin) return false; if (h.y > 1.2 && src && src.S && !src.boss) return false;
  if (h.act && h.act.c.hit && src && src.S && !src.boss && src.ty !== 'brute' && h.inv <= .1 && h.act.t > h.act.c.hit[0] - .07 && h.act.t < h.act.c.hit[1] + .03 && dir && Math.sin(h.act.y0) * dir.x + Math.cos(h.act.y0) * dir.z < -.2) { const p = hpos().addScaledVector(dir, -.7); stagger(src, 1.1); src.v.copy(dir).multiplyScalar(-5); h.inv = .35; GAME.stop = .1; GAME.slow = Math.max(GAME.slow, .3); FX.spawn(2, p, { c: [1, 1, 1], s: .5, s1: 1.4, life: .16 }); for (let i = 0; i < 18; i++) FX.spawn(0, p, { v: V3((Math.random() - .5) * 9, Math.random() * 7, (Math.random() - .5) * 9), c: [1, .8, .3], s: .06, s1: 0, life: .45, g: 12, floor: 1 }); BLAZE.shock(p, .9); FX.text('CLASH!', p.setY(2.1), { z: 46, c: ACC[GAME.w], life: 1 }); AUDIO.s('deflect'); AUDIO.s('hit', 2); charge(10); styleUp('clash', 30); medal('clash'); return false; }
  if (h.inv > 0) { if (h.act && h.act.n === 'dash' && !h.act.dg && h.act.t < .15) { h.act.dg = 1; h.edge = 3; charge(12); GAME.slow = Math.max(GAME.slow, .8); GHOSTS.add(.9); BLAZE.shock(hpos(), .8); FX.text('FLASH STEP', hpos().setY(2.2), { z: 42, c: ACC[GAME.w], life: 1.1 }); AUDIO.s('phase'); styleUp('flash', 30); medal('flash'); return false; } if (h.act && h.act.n === 'dash' && !h.act.dg) { h.act.dg = 1; charge(6); FX.text('DODGE', hpos().setY(2.1), { z: 24, c: '#fff' }); GAME.slow = Math.max(GAME.slow, .25); } return false; }
  const gh = src && src.home !== GAME.w; d = Math.round(d * (gh ? .5 : 1) * (1 + GAME.loop * .15) * (1 + .15 * bo('reck')) * (GAME.mod && GAME.mod.id === 'glass' ? 1.5 : 1)); if (GAME.charm > 0) { GAME.charm--; h.inv = .9; FX.spawn(7, hpos(), { c: [1, 1, 1], s: .5, s1: 1.9, life: .4, w: .12 }); FX.text('CHARM', hpos().setY(2.2), { z: 34, c: '#fff', life: 1 }); AUDIO.s('deflect'); return false; } h.hp -= d; GAME.wvHit = 1; GAME.style = Math.max(0, GAME.style - 130); GAME.hitsBy = GAME.hitsBy || {}; { const k = src ? src.ty || (src.S ? 'boss' : src.src ? 'orb' : 'fire') : 'fire'; GAME.hitsBy[k] = (GAME.hitsBy[k] || 0) + 1; } h.inv = .8; h.st.flash = 1; GAME.hits++; GAME.combo = 0; GAME.P = 1; act('hurt'); if (dir) { h.x += dir.x * .5; h.z += dir.z * .5; h.yaw = Math.atan2(-dir.x, -dir.z); h.act.y0 = h.yaw; }
  FX.hit(hpos(), dir || V3(), GAME.w, .8, GAME.w); FX.text('-' + d, hpos().setY(2), { z: 34, c: '#ff5a4a' }); AUDIO.s('hurt'); shake(.4); GAME.stop = .07;
  if (h.hp <= 0 && h.lives > 1) { rebirth(); return true; } if (h.hp <= 0) { h.hp = h.lives = 0; h.dead = 1; h.act = null; GAME.slow = 1.6; GAME.endT = 2; } return true;
}

// Spends the extra life: back on your feet in the same spot, with everyone thrown off.
function rebirth() {
  const h = hero, p = hpos(); h.lives--; h.hp = h.max; h.y = h.vy = 0; h.inv = 3; h.act = null; h.buf = null; GAME.slow = 1.1; GAME.stop = .12; GAME.wave = { R: .4, t: 0, from: -1, p };
  $('banner').innerHTML = '<b>EXTRA LIFE</b><i>Last one. Make it count</i>'; replay($('banner')); AUDIO.s('ult'); AUDIO.s('heal'); shake(.7); for (let i = 0; i < 5; i++) FX.ring(p, 2.5 + i * 1.6, FX.acc(i), { life: .5 + i * .12 });
  GAME.later.push([.02, () => { GAME.orbs.forEach(o => { o.dead = 1; o.fx.on = 0; }); GAME.orbs.length = 0; for (const f of alive()) { const dx = f.p.x - h.x, dz = f.p.z - h.z, d = Math.hypot(dx, dz) || 1; stagger(f, 1.3); if (d < 6) { f.v.x += dx / d * 9; f.v.z += dz / d * 9; } } }]);
}

/* ---------- enemies ---------- */
const TOK = () => alive().filter(f => f.state === 'atk').length < (GAME.loop > 1 ? 5 : GAME.loop || GAME.wv > 4 ? 4 : GAME.wv < 1 ? 1 : GAME.wv < 3 ? 2 : 3);
function foeStep(f, dt) {
  const S = f.S, r = f.rig, p = f.p, w = GAME.w, dx = hero.x - p.x, dz = hero.z - p.z, d = Math.hypot(dx, dz) || 1, ty = f.ty, wisp = ty === 'wisp'; f.t += dt; f.st.flash = Math.max(0, f.st.flash - dt * 7); r.t += wisp ? dt : 0;
  const face = k => { r.yaw += angd(r.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * k)); }; let vx = 0, vz = 0, pose = null, rate = 14; if (f.fast > 1 && f.state === 'atk' && f.t < f.hitT * .6) f.t += dt * .25;
  if (f.ty === 'echo' && (f.state === 'move' || f.state === 'atk')) { echoStep(f, dt, d, dx, dz); const R = Math.hypot(p.x, p.z); if (R > 13) { p.x *= 13 / R; p.z *= 13 / R; } p.x += f.v.x * dt; p.z += f.v.z * dt; f.v.multiplyScalar(Math.exp(-dt * 6)); p.y = 0; return; }
  if (f.state === 'spawn') { f.st.dis = clamp(1 - f.t / .55, 0, 1); face(9); if (f.t > .6) { f.state = 'move'; f.st.dis = 0; } }
  else if (f.state === 'move') {
    face(7); f.cool -= dt; const want = wisp ? 7 : ty === 'stalker' ? 4.2 : f.cool > 0 ? 2.9 : S.range * .85, e = d - want, s = Math.sin(GAME.time * .7 + f.wob) * .6 * f.side; const fw = clamp(e, -1, 1) * (Math.abs(e) < .25 ? 0 : 1); vx = (dx * fw - dz * s) / d * S.sp * f.fast; vz = (dz * fw + dx * s) / d * S.sp * f.fast;
    if (f.cool <= 0 && d < S.range + .15 && !hero.dead && !GAME.ultT && TOK()) { f.state = 'atk'; f.t = 0; f.hitDone = 0; f.hitT = wisp ? .75 : FOE[ty].hit; f.dur = wisp ? 1.2 : FOE[ty].dur; AUDIO.s('warn'); f.ax = dx / d; f.az = dz / d; if (ty === 'brute') f.tele = FX.spawn(4, V3(p.x + f.ax * 1.7, .05, p.z + f.az * 1.7), { s: 2.7, life: 9, a: .85 }); else if (ty === 'stalker') f.tele = FX.spawn(5, V3(p.x + f.ax * 2.7, .05, p.z + f.az * 2.7), { s: 2.7, w: .22, rot: Math.atan2(f.ax, f.az), life: 9, a: .75 }); }
  } else if (f.state === 'atk') {
    const c = FOE[ty], k = clamp(f.t / f.hitT, 0, 1); f.st.ang = f.t < f.hitT ? k * (.55 + .45 * Math.sin(f.t * 26)) : 0; if (f.tele) { f.tele.prog = k; if (k >= 1) { f.tele.life = 0; f.tele.k = 3; f.tele = null; } }
    if (!wisp) { pose = sampleClip(f.tgt, c, f.t); rate = 26; if (f.t < f.hitT * .6 && !f.S.lock && ty === 'grunt') { face(8); f.ax = Math.sin(r.yaw); f.az = Math.cos(r.yaw); } if (ty === 'stalker' && f.t > .45 && f.t < .64) { p.x += f.ax * 27 * dt; p.z += f.az * 27 * dt; if (!f.hitDone && f.t > .47 && Math.hypot(hero.x - p.x, hero.z - p.z) < 1.15) { f.hitDone = 1; hurtHero(S.dmg, f, V3(f.ax, 0, f.az)); } } else if (ty === 'grunt' && f.t > .5 && f.t < .66) { p.x += f.ax * 5 * dt; p.z += f.az * 5 * dt; } } else { face(10); r.sq = k < 1 ? k : 0; }
    if (!f.hitDone && f.t >= f.hitT) { f.hitDone = 1;
      if (wisp) { const q = V3(p.x + f.ax * .6, p.y, p.z + f.az * .6); orb(q, V3(hero.x, 1, hero.z), 7.5 + GAME.loop, f); } else if (ty === 'brute') { const q = V3(p.x + f.ax * 1.7, 0, p.z + f.az * 1.7); FX.slam(q, 2.9, f.home); AUDIO.s('slam'); shake(.45); if (Math.hypot(hero.x - q.x, hero.z - q.z) < 2.75) hurtHero(S.dmg, f, V3(dx / d, 0, dz / d)); } else if (ty === 'grunt') { if (d < 1.9 && (dx * f.ax + dz * f.az) / d > .35) hurtHero(S.dmg, f, V3(f.ax, 0, f.az)); FX.dust(V3(p.x + f.ax, 0, p.z + f.az), 3); } }
    if (f.t > f.dur) { f.state = 'move'; f.cool = .75 + Math.random() * 1.2 - Math.min(.6, GAME.loop * .2); f.st.ang = 0; f.side *= -1; }
  } else if (f.state === 'hurt') { if (!wisp) { pose = sampleClip(f.tgt, FOE.hurt, f.t); rate = 30; } else r.sq = Math.sin(f.t * 30) * (1 - f.t / f.stag); if (f.t > f.stag) { f.state = 'move'; f.cool = Math.max(f.cool, .5); r.sq = 0; } }
  else if (f.state === 'fly' || f.state === 'die') {
    f.vy -= (f.jug && f.vy < 1 ? 11 : 17) * dt; f.y = Math.max(0, f.y + f.vy * dt); r.tilt = f.y > .02 || f.state === 'die' ? Math.max(-1.35, r.tilt - dt * 4) : r.tilt; if (!wisp) pose = sampleClip(f.tgt, FOE.fly, 0); if (w === COMIC) for (const q of near(p, .7, f)) if (q.state !== 'fly' && f.t < .5) { hurtFoe(q, 5, f.v.clone().normalize(), { quiet: 1, all: 1, launch: 1 }); }
    if (f.y <= 0 && f.vy < 0) { if (f.vy < -4) { FX.dust(p, 5); f.vy *= -.35; } else f.vy = 0; f.v.multiplyScalar(Math.exp(-dt * 7)); if (f.state === 'fly' && f.t > .75) { f.state = 'hurt'; f.t = 0; f.stag = .45; } }
    if (f.state === 'die') { f.st.dis = clamp((f.t - .25) / .5, 0, 1); if (f.t > .8) { show(f, 0); f.rig.sc = 1; return; } }
  }
  if (f.state !== 'fly' && f.state !== 'die') { r.tilt *= Math.exp(-dt * 9); f.y *= Math.exp(-dt * 10); }
  p.x += (vx + f.v.x) * dt; p.z += (vz + f.v.z) * dt; if (f.y <= .01) f.v.multiplyScalar(Math.exp(-dt * 6)); for (const q of GAME.foes) if (q !== f && q.on && q.state !== 'die') { const ex = p.x - q.p.x, ez = p.z - q.p.z, e = Math.hypot(ex, ez) || 1, m = S.r + q.S.r + .15; if (e < m) { p.x += ex / e * (m - e) * .3; p.z += ez / e * (m - e) * .3; } }
  const R = Math.hypot(p.x, p.z); if (R > 13.2) { p.x *= 13.2 / R; p.z *= 13.2 / R; } p.y = f.y + (wisp ? S.h + Math.sin(r.t * 2) * .16 : 0);
  if (wisp) { r.tilt = f.state === 'die' ? r.tilt : clamp(Math.hypot(vx, vz) * .04, 0, .3); r.solve(); return; }
  if (!pose) { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); pose = r.loco(f.tgt, FOE[ty].base, vx * c - vz * s, vx * s + vz * c, dt, S.sp * 1.3); } r.drive(pose, dt, rate, w === COMIC);
}
function orb(p, to, sp, src) { const o = { p: p.clone(), v: V3().subVectors(to, p).normalize().multiplyScalar(sp), t: 0, src, home: src.home, c: FX.acc(src.home), dmg: src.boss ? 12 : src.S.dmg }; o.fx = FX.spawn(6, o.p, { s: .42, life: 99, c: o.c, rot: 0, vr: 3 }); GAME.orbs.push(o); AUDIO.s('orb'); return o; }
function orbStep(dt) {
  for (const o of GAME.orbs) { o.t += dt; o.p.addScaledVector(o.v, dt); o.fx.p.copy(o.p); o.fx.c = o.c; o.fx.life = 9; o.fx.max = 9.01; if (o.src && o.src.boss && !o.mine) { o.fe = (o.fe || 0) + dt * 60; while (o.fe > 1) { o.fe--; BLAZE.add(V3((Math.random() - .5) * .2, (Math.random() - .5) * .2, 0).add(o.p), { v: V3().copy(o.v).multiplyScalar(-.12), s: .55, s1: .12, life: .3 }); } } else if (Math.random() < dt * 40) FX.spawn(0, o.p, { c: o.c, s: .1, s1: 0, life: .35, v: V3((Math.random() - .5) * 1.5, Math.random(), (Math.random() - .5) * 1.5) });
    if (!o.mine) { if (o.p.y > 1.1) o.p.y -= dt * 1.4; if (Math.hypot(o.p.x - hero.x, o.p.z - hero.z) < .62 && Math.abs(o.p.y - 1.1) < 1.3) { if (hurtHero(o.dmg, o, o.v.clone().setY(0).normalize())) o.dead = 1; else if (hero.inv <= 0) o.dead = 1; } }
    else { const T = [...alive(), ...(dragon.on ? [dragon] : [])]; for (const f of T) if (V3(f.p.x, f.boss ? f.p.y : f.p.y + f.S.h * (f.ty === 'wisp' ? 0 : 1), f.p.z).distanceTo(o.p) < f.S.r + .7) { o.dead = 1; hurtFoe(f, 14, o.v.clone().setY(0).normalize(), { all: 1, big: 1.6, launch: 1 }); break; } }
    if (o.t > 4 || o.p.y < .1) o.dead = 1; if (o.dead) { o.fx.life = 0; FX.spawn(2, o.p, { c: o.c, s: .4, s1: 1, life: .18 }); } }
  GAME.orbs = GAME.orbs.filter(o => !o.dead);
}

/* ---------- fire ---------- */
const mouth = (b, o) => o.set(0, -.12, 1.75).applyMatrix4(b.rig.bones[0].matrixWorld);
const HOT = [1, .4, .06], onFloor = q => { const R = Math.hypot(q.x, q.z); if (R > 12.6) { q.x *= 12.6 / R; q.z *= 12.6 / R; } return q; };
// The great breath: a long intake, then a sweep across the arena that leaves the floor burning.
function breathStep(b, dt, H, hover, sp) {
  const r = b.rig, p = b.p, IN_ = 1.25 / sp, D = 2.3 + b.phase * .12; if (!b.n) { b.n = 1; b.sd = Math.random() < .5 ? -1 : 1; b.two = b.phase > 2; AUDIO.s('inhale'); b.cz = clamp(hero.z, -5, 6); b.ax = hero.x + b.sd * 7; b.az = b.cz; }
  hover(V3(b.sd * -2.2, 3.5 + Math.sin(b.t * 5) * .1, Math.min(-7.2, b.cz - 7.5)), b.t < IN_ ? 4 : 1.4); const m = mouth(b, V3()), k = (b.t - IN_) / D;
  if (k < 0) { // embers are drawn in, the throat lights up
    r.look = V3(b.ax, .4, b.az); b.jaw = .35 + .3 * clamp(b.t / IN_, 0, 1); for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, q = V3(Math.cos(a), u, Math.sin(a) * .6 + .5).normalize().multiplyScalar(3.4).add(m); FX.spawn(0, q, { v: V3().subVectors(m, q).multiplyScalar(2.4), c: FIREC(), s: .05, s1: .02, life: .4 }); }
    BLAZE.add(m, { s: .1 + .35 * b.t / IN_, s1: .1, life: .16 }); BLAZE.light = { p: m, r: 5 + 6 * b.t, k: b.t }; if (!b.tele) { b.tele = FX.spawn(5, V3(hero.x, .06, b.cz), { s: 7, w: .16, rot: b.sd > 0 ? -Math.PI / 2 : Math.PI / 2, life: 99, a: .8 }); AUDIO.s('warn'); } b.tele.prog = clamp(b.t / IN_, 0, 1); return; }
  if (b.tele) { b.tele.life = 0; b.tele.k = 3; b.tele = null; } if (!b.f) { b.f = 1; AUDIO.s('fire', D); AUDIO.s('roar'); FX.shake = Math.min(1, FX.shake + .5); BLAZE.shock(m, .8); }
  if (k < 1) {
    const tx = b.ax - b.sd * 14 * k, tz = b.az + Math.sin(k * 5) * .8, q = V3(tx, .3, tz), d = V3().subVectors(q, m), L = d.length(); d.divideScalar(L); r.look = V3(tx, .3, tz); b.jaw = 1; BLAZE.jet(m, d, dt, L / .5, 1); shake(dt * .9); BLAZE.light = { p: V3(tx, 1.2, tz), r: 10, k: 1.8 }; BLAZE.heat = { p: q, r: .45, k: 1 };
    b.e -= dt; if (b.e <= 0 && Math.hypot(tx, tz) < 12.8) { b.e = .22; BLAZE.zone(tx, tz, 1.15, 2.6 + b.phase * .3, { dmg: 7, home: b.home }); }
    const hd = Math.abs(hero.x - tx), hz = Math.abs(hero.z - tz); if (hd < 1.15 && hz < 1.9 && hero.y < 1.2) burnHero(15, b, V3(-b.sd, 0, .3));
  } else { b.jaw = .4; if (b.two && k < 1.02) { b.two = 0; b.sd *= -1; b.t = IN_ * .55; b.f = 0; b.cz = clamp(hero.z, -5, 6); b.ax = hero.x + b.sd * 7; b.az = b.cz; AUDIO.s('inhale'); } else if (k > 1.25) bossGo('cruise'); }
}
// Fire from above, announced by a circle.
function meteor(x, z, src, r = 1.7) { const q = onFloor(V3(x, 0, z)); GAME.rain.push({ x: q.x, z: q.z, r, t: 0, m: 1.15, src, sx: q.x + (Math.random() - .5) * 8, tele: FX.spawn(4, V3(q.x, .05, q.z), { s: r, life: 9, a: .85 }) }); }
function fireStep(dt) {
  for (const o of GAME.rain) { o.t += dt; const k = o.t / o.m; o.tele.prog = clamp(k, 0, 1); if (k > .35) { const u = (k - .35) / .65, q = V3(o.sx + (o.x - o.sx) * u, 15 * (1 - u) + .3, o.z - 5 * (1 - u)); for (let i = 0; i < 3; i++) BLAZE.add(V3(q.x + (Math.random() - .5) * .3, q.y + Math.random() * .9, q.z - Math.random() * .3), { s: .75, s1: .25, life: .3, v: V3(0, 3, 0) }); BLAZE.light = { p: V3(o.x, 1, o.z), r: 5, k: u }; }
    if (k >= 1) { o.dead = 1; o.tele.life = 0; const q = V3(o.x, .5, o.z); BLAZE.burst(q, 1.5); BLAZE.shock(q, .5); BLAZE.zone(o.x, o.z, o.r * .7, 2.2, { dmg: 6, home: o.src ? o.src.home : GAME.w }); FX.ring(q, o.r * 1.5, FIREC(), { w: .16, life: .4 }); FX.flash(q, HOT, 8); AUDIO.s('whoof'); shake(.3); if (Math.hypot(hero.x - o.x, hero.z - o.z) < o.r + .25 && hero.y < 1.4) burnHero(16, o.src, V3(hero.x - o.x, 0, hero.z - o.z).normalize()); for (const f of alive()) if (Math.hypot(f.p.x - o.x, f.p.z - o.z) < o.r + f.S.r) hurtFoe(f, 9, V3(f.p.x - o.x, 0, f.p.z - o.z).normalize(), { all: 1, launch: 1, big: 1.4, quiet: 1 }); } }
  GAME.rain = GAME.rain.filter(o => !o.dead);
  for (const z of BLAZE.zones) { if (z.t < .25 || z.m - z.t < .4) continue; if (z.dmg && !hero.dead && hero.y < .5 && hero.inv <= 0 && Math.hypot(hero.x - z.x, hero.z - z.z) < z.r * .8) burnHero(z.dmg, z, null, 1); if (z.mine) { z.k = (z.k || 0) - dt; if (z.k <= 0) { z.k = .4; for (const f of near(z, z.r, null)) hurtFoe(f, z.mine, V3(), { quiet: 1, all: 1 }); } } }
}
// A full spin parts the flames. Everything else burns.
function burnHero(d, src, dir, soft) {
  const A = hero.act; if (A && A.n === 'heavy' && A.t > .1 && A.t < A.c.dur - .1) { if (!A.cut) { A.cut = 1; const p = hpos(); charge(14); GAME.slow = Math.max(GAME.slow, .35); BLAZE.shock(p, 1); BLAZE.burst(p, 1.2, 1); FX.ring(p, 3.4, FX.acc(GAME.w), { w: .16 }); FX.text('FIRE CUT!', p.setY(2.3), { z: 44, c: ACC[GAME.w], life: 1.1 }); AUDIO.s('deflect'); styleUp('cut', 14); medal('cut'); for (const z of BLAZE.zones) if (Math.hypot(z.x - hero.x, z.z - hero.z) < 3.2) z.t = Math.max(z.t, z.m - .3); } return; }
  if (hurtHero(d, soft ? null : src, dir)) { for (let i = 0; i < 10; i++) BLAZE.add(V3(hero.x + (Math.random() - .5) * .5, .4 + Math.random() * 1.2, hero.z + (Math.random() - .5) * .5), { k: 1, s: .4, life: .4 + Math.random() * .3 }); AUDIO.s('whoof', .6); }
}

/* ---------- the dragon ---------- */
function bossGo(s) { const b = dragon; b.state = s; b.t = 0; b.n = 0; b.f = 0; b.e = 0; b.open = s === 'rest'; if (b.tele) { b.tele.life = 0; b.tele.k = 3; b.tele = null; } }
function bossStart() { const b = dragon; b.max = b.hp = 2100 * (1 + GAME.loop * .35); b.home = GAME.w; b.phase = 0; b.st.dis = 0; b.st.tint.copy(GFX.worlds[b.home].acc); b.st.world = b.home; b.cyc = 0; b.last = b.last2 = ''; b.rig.relax = 1; b.rig.reset(V3(-34, 20, -40), V3(1, -.3, .4)); show(b, 1); bossGo('enter'); $('boss').classList.add('on'); AUDIO.s('roar'); bossWorld(b.home); }
function bossWorld(w) { const b = dragon; b.home = w; b.st.world = w; b.st.tint.copy(GFX.worlds[w].acc); $('bossw').textContent = WNAME[w]; $('boss').style.setProperty('--b', ACC[w]); }
function bossHurt(b) {
  const ph = Math.min(4, Math.floor((1 - b.hp / b.max) * 5)); if (b.hp <= 0) { bossGo('die'); b.open = 0; GAME.slow = 2; BLAZE.impact(V3(b.p.x, 1.4, b.p.z), .11); BLAZE.shock(b.p, 1.8); BLAZE.zones.length = 0; GAME.rain.forEach(o => { o.tele.life = 0; o.tele.k = 3; }); GAME.rain = []; GAME.score += 5000 * (1 + GAME.loop); AUDIO.s('roar'); GAME.orbs.forEach(o => o.dead = 1); GAME.endT = 4.2; GAME.won = 1; shake(1); return; }
  if (ph > b.phase) { b.phase = ph; let w; do w = Math.random() * 5 | 0; while (w === b.home); bossWorld(w); const c = FX.acc(w); FX.spawn(7, b.p.clone(), { c, s: .5, s1: 9, life: .8, w: .25 }); FX.flash(b.p, c, 14, .5); FX.text(WNAME[w] + '!', b.p.clone().setY(3), { z: 60, c: ACC[w], life: 1.2 }); AUDIO.s('roar'); b.rush = 1; }
}
function bossStep(dt) {
  const b = dragon, r = b.rig, p = b.p, H = hpos(); if (!b.on) return; b.t += dt; b.st.flash = Math.max(0, b.st.flash - dt * 7); r.jaw += ((b.jaw || 0) - r.jaw) * Math.min(1, dt * 9); b.jaw = 0; r.look = null;
  const steer = (t, sp, k) => { const d = V3().subVectors(t, p), l = d.length(); d.divideScalar(l || 1); r.dir.lerp(d, 1 - Math.exp(-dt * k)).normalize(); r.moveTo(p.clone().addScaledVector(r.dir, Math.min(sp * dt, l + .2))); return l; }, hover = (t, k) => { const q = p.clone().lerp(t, 1 - Math.exp(-dt * k)); r.moveTo(q); return q.distanceTo(t); }, T = GAME.time;
  const cruise = () => steer(V3(Math.sin(T * .75) * 15, 6 + Math.sin(T * 1.3) * 1.8, -15 + Math.sin(T * 1.5) * 5), 15, 2.6), sp = 1 + GAME.loop * .12 + b.phase * .05;
  if (b.state === 'enter') { cruise(); b.jaw = b.t > 1.4 && b.t < 2.6 ? 1 : 0; if (b.t > 3.4) bossGo('cruise'); }
  else if (b.state === 'cruise') { cruise(); r.look = b.t > .6 ? H : null; if (b.t > 1.5 / sp) { b.cyc++; if (b.cyc % 3 === 0) bossGo('rest'); else { const all = ['breath', 'aim', 'volley', ...(b.phase > 1 || GAME.loop ? ['meteor'] : [])].filter(q => q !== b.last && q !== b.last2); b.last2 = b.last; b.last = b.cyc === 1 && !GAME.loop ? 'breath' : all[Math.random() * all.length | 0]; bossGo(b.last); } } }
  else if (b.state === 'breath') breathStep(b, dt, H, hover, sp);
  else if (b.state === 'meteor') { hover(V3(Math.sin(T * .8) * 4, 7.2 + Math.sin(T * 2) * .4, -13), 3); r.look = V3(p.x, 40, p.z + 14); const m = mouth(b, _a); b.jaw = b.t > .5 && b.t < 2 ? 1 : .2; if (b.t > .6 && b.t < 2) { BLAZE.jet(m, V3(Math.sin(b.t * 9) * .12, 1, .15).normalize(), dt, 20, .8); BLAZE.light = { p: m, r: 14, k: 1.6 }; if (!b.f) { b.f = 1; AUDIO.s('fire', 1.4); AUDIO.s('roar'); } } const n = 7 + b.phase * 2; if (b.t > 1.5 + b.n * .3 / sp && b.n < n) { const i = b.n++, a = Math.random() * TAU, q = Math.random() * 6.5; meteor(i % 3 === 0 ? hero.x + hero.vx * .5 : hero.x * .4 + Math.cos(a) * q, i % 3 === 0 ? hero.z + hero.vz * .5 : hero.z * .4 + Math.sin(a) * q, b); } if (b.t > 2.7 + n * .3 / sp) bossGo('cruise'); }
  else if (b.state === 'volley') { hover(V3(clamp(hero.x * .5, -5, 5), 4.4 + Math.sin(T * 3) * .3, -10.5), 3); r.look = H; if (b.t > .7) b.jaw = 1; const n = 5 + b.phase; if (b.t > 1 + b.n * .34 / sp && b.n < n) { b.n++; const m = mouth(b, V3()), a = (b.n % 3 - 1) * 1.3; BLAZE.burst(m, .55); AUDIO.s('whoof', .7); orb(m, V3(hero.x + a, .9, hero.z), 10.5 * sp, b); } if (b.t > 1.9 + n * .34 / sp) bossGo('cruise'); }
  else if (b.state === 'aim') { if (!b.n) { b.n = 1; b.sd = hero.x > 0 ? -1 : 1; b.lz = clamp(hero.z, -8, 7); } const s = V3(b.sd * 24, 3.4, b.lz - 2); steer(s, 30, 5); if (b.t < .75) b.lz = clamp(b.lz + (hero.z - b.lz) * dt * 5, -8, 7); if (!b.tele) { b.tele = FX.spawn(5, V3(0, .06, b.lz), { s: 14, w: .13, rot: -b.sd * Math.PI / 2, life: 99, a: .8 }); AUDIO.s('warn'); } b.tele.p.z = b.lz; b.tele.prog = clamp(b.t / 1.35, 0, 1); if (b.t > 1.35 && (p.x * b.sd > 15 || b.t > 2.8)) { const z = b.lz, d = b.sd; bossGo('charge'); b.sd = d; b.lz = z; b.hit = 0; AUDIO.s('roar'); r.dir.set(-d, -.1, 0).normalize(); } }
  else if (b.state === 'charge') { b.jaw = .8; const t = V3(p.x - b.sd * 6, Math.abs(p.x) < 15 ? 1.15 : 3.6, b.lz); r.dir.lerp(V3().subVectors(t, p).normalize(), Math.min(1, dt * 14)).normalize(); r.moveTo(p.clone().addScaledVector(r.dir, 31 * sp * dt)); b.e -= dt; if (b.e <= 0 && Math.abs(p.x) < 12.5) { b.e = .075; BLAZE.zone(p.x, b.lz + (Math.random() - .5) * .5, 1, 1.9 + b.phase * .2, { dmg: 7, home: b.home }); BLAZE.burst(V3(p.x, .5, b.lz), .5); } { const m = mouth(b, V3()); for (let i = 0; i < 2; i++) BLAZE.add(m, { v: V3(b.sd * 9, 1, (Math.random() - .5) * 4), s: .4, s1: 1.2, life: .45 }); BLAZE.light = { p: m.setY(1.3), r: 10, k: 1.5 }; } shake(dt * 1.6); if (!b.hit) for (let i = 0; i < 24; i += 1) { const q = r.pts[i]; if (q.y < 2.6 && Math.hypot(q.x - hero.x, q.z - hero.z) < dragonR(i) + .4) { if (hero.inv <= 0) { b.hit = 1; hurtHero(24, b, V3(0, 0, hero.z >= b.lz ? 1 : -1)); } else hurtHero(24, b); break; } } if (p.x * -b.sd > 24) bossGo('cruise'); }
  else if (b.state === 'rest') { if (!b.n) { b.n = 1; b.rz = V3(clamp(hero.x * .5 + (hero.x > 0 ? -2.2 : 2.2), -4, 4), .75, clamp(hero.z - 4, -6, 1)); } const o = b.t - dt; if (b.t < .7) { hover(V3(b.rz.x, 6, b.rz.z - 5), 5); r.look = H; b.jaw = 1; b.open = 0; } else { b.open = b.t > .95; const q = b.rz.clone(); q.y += Math.sin(T * 2) * .05; hover(q, 11); r.look = V3(p.x + Math.sin(T) * .4, p.y - .05, p.z + 5); b.jaw = .12 + .08 * Math.sin(T * 5); if (o < .95 && b.t >= .95) { FX.slam(b.rz, 5, b.home); AUDIO.s('slam'); shake(.7); if (Math.hypot(hero.x - b.rz.x, hero.z - b.rz.z) < 2.6) hurtHero(14, b, V3(0, 0, 1)); hint(`Its head is down. Strike it in ${WNAME[b.home]}!`, 3); } } if (b.open) { const dx = hero.x - p.x, dz = hero.z - p.z - .4, d = Math.hypot(dx, dz) || 1; if (d < 1.5) { hero.x += dx / d * (1.5 - d); hero.z += dz / d * (1.5 - d); } } if (b.t > 6.4 || (b.rush && b.t > 1.6 && b.t < 6)) { if (b.rush) { b.rush = 0; b.t = Math.max(b.t, 5.6); } if (b.t > 6.4) { b.open = 0; bossGo('cruise'); } } }
  else if (b.state === 'die') { hover(V3(p.x, 1 + Math.min(5, b.t * 2), p.z), 1.5); b.jaw = 1; b.st.dis = clamp((b.t - 1) / 2.2, 0, 1); if (Math.random() < dt * 16) { const q = r.pts[Math.random() * DN | 0], w = Math.random() * 5 | 0; FX.hit(q.clone(), V3(0, .5, 0), w, 2, GAME.w); BLAZE.burst(q.clone(), 1.1); } if (b.t > 3.4) show(b, 0); }
  r.solve(dt);
}

/* ---------- ultimate: five worlds, five cameras, one flurry ---------- */
function ultimate() { if (GAME.ult < 100 || GAME.ultT || GAME.state !== 'play' || hero.dead || GAME.wave || GAME.fin) return; GAME.ult = 0; hero.y = hero.vy = 0; GAME.ultT = 2.7; GAME.un = 0; GAME.uk = 0; hero.act = null; AUDIO.s('ult'); FX.clear(); GAME.orbs.forEach(o => { o.dead = 1; o.fx.on = 0; }); GAME.orbs.length = 0; $('banner').innerHTML = '<b>KALEIDOSCOPE</b><i>Every world at once</i>'; replay($('banner')); GAME.foes.forEach(f => { if (f.on && f.state === 'atk') stagger(f, 1); }); document.body.classList.add('ult'); }
function ultStep(dt) {
  GAME.ultT -= dt; GAME.un -= dt; const T = [...alive(), ...(dragon.on && dragon.state !== 'die' ? [dragon] : [])];
  if (GAME.un <= 0 && GAME.ultT > .3) { GAME.un = .21; const f = T[GAME.uk++ % (T.length || 1)], a = GAME.uk * 2.4; if (f) { const q = f.boss ? V3(f.p.x, 0, f.p.z) : f.p, g = f.S.gap; hero.x = clamp(q.x + Math.cos(a) * g, -12, 12); hero.z = clamp(q.z + Math.sin(a) * g, -12, 8.5); hero.yaw = Math.atan2(q.x - hero.x, q.z - hero.z); FX.rib[0].pts.length = 0; act(['slash1', 'slash2', 'heavy'][GAME.uk % 3]); hero.act.t = hero.act.c.hit[0] - .07; hero.act.go = 0; hero.act.u = f; GAME.later.push([.07, () => hurtFoe(f, f.boss ? 9 : 7, V3(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), { all: 1, big: 1.3 })]); AUDIO.s('swing'); } else act('heavy'); }
  if (GAME.ultT <= 0) { GAME.ultT = 0; document.body.classList.remove('ult'); const p = hpos(); GAME.wave = { R: .4, t: 0, from: -1, p }; act('slash3'); for (let i = 0; i < 5; i++) FX.ring(p, 4 + i * 2.2, FX.acc(i), { life: .5 + i * .12 }); AUDIO.s('boom'); shake(.9); GAME.slow = .5; for (const f of T) hurtFoe(f, f.boss ? 45 : 30, V3(f.p.x - p.x, 0, f.p.z - p.z).normalize(), { all: 1, big: 2, launch: 1 }); hero.inv = 1; }
}

/* ---------- flow ---------- */
let hintT = 0; function hint(s, t = 5) { $('hint').innerHTML = s; $('hint').classList.toggle('on', !!s); hintT = t; }
const dayNo = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
function startGame(loop = 0) {
  AUDIO.start(); calmDown(); const fromTitle = GAME.state === 'title'; Object.assign(GAME, { state: 'play', loop, wv: -1, q: [], combo: 0, stop: 0, slow: 0, ultT: 0, cd: 0, won: 0, endT: 0, later: [], orbs: [], rain: [], arcs: [], vort: [], fin: null, mod: null, offer: null, live: 0, waveT: 1.1, spawnT: 0, wave: { R: .4, t: 0, from: -1, p: V3(0, 1, 0) } }); if (!loop) { GAME.R = GAME.daily ? rng(dayNo()) : Math.random; hero.max = 100; } document.body.classList.remove('fin'); if (!loop) Object.assign(GAME, { bo: {}, style: 0, topStyle: 0, tricks: [], artSet: new Set(), arts: 0, fins: 0, shards: null, dragons: 0, score: 0, ult: 0, hits: 0, kills: 0, reso: 0, phased: 0, shifts: 0, maxCombo: 0, t0: 0 });
  GAME.foes.forEach(f => show(f, 0)); show(dragon, 0); $('boss').classList.remove('on'); FX.clear(); boonRow(); Object.assign(hero, { hp: hero.max, lives: loop ? Math.max(1, hero.lives) : 2, y: 0, vy: 0, art: 0, edge: 0, x: 0, z: 0, yaw: fromTitle ? .35 : Math.PI, vx: 0, vz: 0, act: null, dead: 0, inv: 1, buf: null, chain: 0, chainT: 0 }); GFX.cam.clearViewOffset(); setWorld(0); screen(''); AUDIO.s('shift'); camSnap = 1; hint('');
}
function nextWave() {
  GAME.wv++; const v = waveAt(GAME.wv); GAME.q = v.f ? v.f.slice() : []; GAME.mod = v.mod || null; GAME.mt = 3; GAME.wvHit = 0; GAME.charm = bo('charm'); GAME.spawnT = .2; GAME.live = 1; const b = $('wv'); b.innerHTML = `<small>${v.boss ? 'FINAL WAVE' : 'WAVE ' + (GAME.wv + 1)}</small>${v.t}${v.mod ? `<small class="mod">${v.mod.n}</small>` : ''}`; replay(b); if (v.boss) bossStart();
  const T = touch, n = GAME.wv; if (GAME.loop) return;
  if (n === 0) hint(T ? 'Drag left to move. Tap <b>SLASH</b> to strike.' : '<b>WASD</b> move &nbsp; <b>Click / J</b> slash &nbsp; <b>Right click / K</b> heavy &nbsp; <b>Space</b> dash', 9);
  if (n === 1) hint(T ? 'Pale enemies live in another world. Tap the <b style="color:#19e3ff">NEON</b> tile to go there: triple damage.' : 'Pale enemies live in another world. Press <b style="color:#19e3ff">2</b> to go to NEON: triple damage. <b>Q / E</b> cycle.', 10);
  if (n === 2) hint(T ? 'Tap <b>HEAVY</b> right after a shift: every world has its own <b>rift art</b>.' : 'Press <b>K</b> right after a shift: every world has its own <b>rift art</b>.', 8); if (n === 3) hint(T ? '<b>SLASH, SLASH, HEAVY</b> launches. Keep slashing in the air, then drop with <b>HEAVY</b>.' : '<b>J J K</b> launches enemies. Keep slashing in the air, then drop with <b>K</b>.', 9); if (n === 4) hint('It knows all your moves. Slash into its blow to <b>CLASH</b>, or dash at the last moment.', 8); if (n === 5) hint('Shift out of an attacker\'s world just before it lands: <b>PHASED!</b> Slash orbs to send them back.', 8); if (n === 6) hint(T ? 'When the ring is full, tap <b>★</b>.' : 'When the ring is full, press <b>F</b>: Kaleidoscope.', 7);
}
function flow(dt) {
  if (hero.dead || GAME.won) { GAME.endT -= dt; if (GAME.endT <= 0 && GAME.state === 'play') finish(GAME.won); return; } GAME.t0 += dt;
  if (GAME.waveT > 0) { GAME.waveT -= dt; if (GAME.waveT <= 0) { if (GAME.want) { GAME.want = 0; if (offerBoons()) return; } nextWave(); } return; }
  if (GAME.q.length && (GAME.spawnT -= dt) <= 0 && alive().length < (GAME.wv > 3 || GAME.loop ? 8 : 6)) { const e = GAME.q[0]; if (spawnFoe(e[0], e[1], undefined, undefined, e[2])) GAME.q.shift(); GAME.spawnT = .55; }
  if (GAME.live && !GAME.q.length && !alive().length && !dragon.on) { GAME.live = 0; GAME.waveT = 1.6; GAME.want = 1; if (GAME.wv >= 2) medal('wave3'); if (GAME.wv > 2 && !GAME.wvHit) { medal('nohit'); FX.text('UNTOUCHED', hpos().setY(2.7), { z: 38, c: '#fff', life: 1.4 }); GAME.score += 1000; } if (hero.hp < hero.max) { heal(20); AUDIO.s('heal'); } }
}
function finish(win) {
  if (win) { GAME.dragons++; medal('dragon'); if (GAME.dragons > 1) medal('loop2'); } if (GAME.daily) { medal('daily'); try { const o = JSON.parse(localStorage.getItem('riftblade-daily') || '{}'); if (o.d !== dayNo() || o.s < GAME.score) localStorage.setItem('riftblade-daily', JSON.stringify({ d: dayNo(), s: GAME.score })); } catch (e) { } }
  GAME.state = win ? 'win' : 'over'; if (GAME.score > GAME.best) { GAME.best = GAME.score; try { localStorage.setItem('riftblade-best', GAME.best); } catch (e) { } } const s = GAME, pts = (s.hits < 3 ? 3 : s.hits < 7 ? 2 : s.hits < 12 ? 1 : 0) + (s.t0 < 300 ? 2 : s.t0 < 420 ? 1 : 0) + (s.phased > 3 ? 1 : 0) + (s.maxCombo > 45 ? 1 : 0), rk = ['C', 'B', 'B', 'A', 'A', 'S', 'S', 'S+'][pts], m = Math.floor(s.t0 / 60) + ':' + String(Math.floor(s.t0 % 60)).padStart(2, '0');
  $('etitle').textContent = win ? 'Worlds restored' : 'The rift closes'; $('rank').textContent = win ? rk : ''; $('stats').innerHTML = [['Score', s.score.toLocaleString('en')], ['Best', s.best.toLocaleString('en')], ['Best combo', s.maxCombo], ['Best style', RANKS[s.topStyle] || '-'], ['Wave', (s.loop * 8 + s.wv + 1)], ['Rift arts', s.arts], ['Finishers', s.fins], ['Phased', s.phased], ['Time', m]].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join(''); $('again').textContent = win ? 'Next loop, harder' : 'Try again'; if (win) { act('hero'); AUDIO.s('win'); } screen('end');
}
function screen(n) { for (const s of ['load', 'title', 'pause', 'end', 'boon']) $(s).classList.toggle('on', s === n); document.body.classList.toggle('play', !n || n === 'pause'); }
function pause(v) { if (v && GAME.state === 'play') { GAME.state = 'pause'; screen('pause'); if (AUDIO.c) AUDIO.c.suspend(); } else if (!v && GAME.state === 'pause') { GAME.state = 'play'; screen(''); if (AUDIO.c) AUDIO.c.resume(); } }
function calmDown() { GAME.ultT = 0; GAME.slow = GAME.stop = GAME.sl = 0; GAME.later = []; GAME.rain = []; GAME.orbs.length = 0; document.body.classList.remove('ult'); $('banner').classList.remove('go'); $('wv').classList.remove('go'); hint(''); }
function toTitle() { GAME.state = 'title'; GAME.wave = null; calmDown(); GAME.foes.forEach(f => show(f, 0)); FX.clear(); FX.quad.instanceCount = 0; $('boss').classList.remove('on'); screen('title'); $('tbest').textContent = GAME.best ? 'Best ' + GAME.best.toLocaleString('en') : ''; { let o = {}; try { o = JSON.parse(localStorage.getItem('riftblade-daily') || '{}'); } catch (e) { } $('daily').textContent = o.d === dayNo() ? 'Daily rift: ' + o.s.toLocaleString('en') : 'Daily rift'; } hero.x = hero.z = 0; hero.dead = 0; hero.act = null; show(dragon, 1); dragon.open = 0; dragon.st.world = undefined; dragon.st.dis = 0; dragon.st.ang = 0; dragon.st.flash = 0; dragon.rig.reset(V3(0, 5, -8), V3(0, 0, 1)); GAME.tv = 0; }

function step(dt) { // one tick of game time
  GAME.time += dt; GAME.cd -= dt; GAME.comboT -= dt; if (GAME.comboT < 0) GAME.combo = 0;
  for (const l of GAME.later) l[0] -= dt; const due = GAME.later.filter(l => l[0] <= 0); if (due.length) { GAME.later = GAME.later.filter(l => l[0] > 0); due.forEach(l => l[1]()); }
  riftStep(dt); if (GAME.fin) { finStep(dt); heroStep(dt); for (const f of GAME.foes) if (f.on) foeStep(f, dt); clothStep(dt); FX.update(dt, dt); return; }
  if (GAME.ultT > 0) { ultStep(dt); heroStep(dt); for (const f of GAME.foes) if (f.on && (f.state === 'die' || f.state === 'hurt')) foeStep(f, dt); } else { heroStep(dt); for (const f of GAME.foes) if (f.on) foeStep(f, dt); bossStep(dt); orbStep(dt); fireStep(dt); if (GAME.state === 'play') flow(dt); }
  clothStep(dt); FX.update(dt, dt);
}
function tick(rdt) { // real time in, slowed time out
  if (GAME.state === 'pause' || GAME.state === 'load') return 0; if (GAME.state === 'boon') { U.uT.value += rdt; FX.update(rdt, rdt); return 0; } U.uT.value += rdt; const b = AUDIO.c ? AUDIO.c.currentTime * 2 % 1 : U.uT.value * 2 % 1; U.uBeat.value = Math.exp(-b * 5); AUDIO.mix += ((GAME.state === 'play' && (alive().length || dragon.on) ? 1 : 0) - AUDIO.mix) * Math.min(1, rdt * 2);
  if (GAME.wave) { const v = GAME.wave; v.t += rdt; v.R = .4 + 7 * v.t + 130 * Math.pow(v.t, 2.3); if (v.R > 84) GAME.wave = null; } if (GAME.state === 'title') { titleStep(rdt); return rdt; }
  if (GAME.stop > 0) { GAME.stop -= rdt; FX.shake = Math.max(0, FX.shake - rdt); return 0; } let k = 1; if (GAME.slow > 0) { GAME.slow -= rdt; k = GAME.slow > .15 ? .28 : .6; } AUDIO.slow = GAME.slow; AUDIO.sync(rdt); GAME.sl = (GAME.sl || 0) + ((GAME.slow > 0 ? 1 : 0) - (GAME.sl || 0)) * Math.min(1, rdt * 10); GAME.P = Math.max(0, (GAME.P || 0) - rdt * 2); const dt = Math.min(rdt * k, .034); step(dt); return dt;
}
function titleStep(dt) { const r = hero.rig, T = U.uT.value; GAME.time += dt; hero.x = hero.z = 0; r.pos.set(0, 0, 0); r.yaw = .3; hero.tgt.set(HERO.hero.keys[0][1]); hero.tgt[1] += Math.sin(T * 1.8) * .012; hero.tgt[7] += Math.sin(T * 1.8) * .02; r.drive(hero.tgt, dt, 9); const d = dragon.rig; d.relax = 0; d.head.copy(V3(-.5 + Math.sin(T * .5) * .2, 3.35 + Math.sin(T * .9) * .12, -4)); d.look = V3(-.1, 1.5, 3); d.jaw += (.25 + .55 * Math.max(0, Math.sin(T * .6)) - d.jaw) * dt * 3; if (d.path.length < 100 || !d.posed) { d.posed = 1; d.path = []; for (let i = 0; i < 100; i++) { const s = i * .3; d.path.push(V3(-.5 + Math.sin(s * .5) * 2.4 * Math.min(1, s / 5), 3.35 + s * .05 + Math.sin(s * .36) * 1.5 * Math.min(1, s / 4), -4 - s * .72)); } } d.solve(dt); clothStep(dt); FX.update(dt, dt); }

/* ---------- camera and frame ---------- */
let camSnap = 1; const cp = V3(0, 2.7, 6.6), cl = V3(0, 1.3, -3);
function camera(dt) {
  const c = GFX.cam, por = innerHeight > innerWidth, boss = dragon.on && dragon.state !== 'die', bk = (por ? 3.2 : 0) + (boss ? 1.6 : 0) + Math.min(1.5, alive().length * .16); const tx = hero.x * .78, tz = Math.min(hero.z + 6.3 + bk, 14.2), ty = 2.65 + bk * .32; let lx = hero.x * .86, lz = hero.z - 3.2, ly = 1.25 + (boss ? .5 : 0); if (GAME.state === 'win') { lx = hero.x; ly = 1.4; lz = hero.z - 1; }
  if (GAME.fin) { const f = GAME.fin.f, a = hero.yaw + GAME.fin.s * (1.25 + GAME.fin.t * .35), r = (por ? 5.4 : 3.9) + f.S.r; let px = hero.x + Math.sin(a) * r, pz = hero.z + Math.cos(a) * r; const R = Math.hypot(px, pz); if (R > 14) { px *= 14 / R; pz *= 14 / R; } cp.lerp(_a.set(px, 1.15, pz), 1 - Math.exp(-dt * 11)); cl.lerp(_a.set((hero.x + f.p.x) / 2, 1.15, (hero.z + f.p.z) / 2), 1 - Math.exp(-dt * 11)); }
  const T = GAME.fin ? cp.clone() : GAME.state === 'win' ? V3(hero.x + 1.3, 1.5, hero.z + 3.6) : V3(tx, ty + hero.y * .35, tz); const k = camSnap ? 1 : 1 - Math.exp(-dt * 5); camSnap = 0; cp.lerp(T, k); if (!GAME.fin) cl.lerp(_a.set(lx, ly + hero.y * .55, lz), k); c.clearViewOffset(); c.position.copy(cp); const s = FX.shake * FX.shake * .35, t = U.uT.value; c.position.x += Math.sin(t * 71) * s; c.position.y += Math.sin(t * 83 + 1) * s; c.up.set(Math.sin(t * 61) * s * .12, 1, 0); c.lookAt(cl); c.updateMatrixWorld(); GFX.focus.set(hero.x * .8, 0, hero.z - 3.5);
}
// Puts the point the camera looks at in a given spot of the screen.
const offset = (c, x, y) => c.setViewOffset(innerWidth, innerHeight, -x * innerWidth, y * innerHeight, innerWidth, innerHeight);
let fr = 0;
// One camera angle per world for the ultimate, away from anything that would block the view of the hero.
function ultAngles() {
  const near = alive().map(f => [f.p.x, f.p.z, f.ty === 'brute' ? 1.2 : .7]); if (dragon.on) dragon.rig.pts.forEach((q, i) => { if (q.y < 4) near.push([q.x, q.z, dragonR(i)]); });
  return [0, 1, 2, 3, 4].map(i => { let best = -1e9, out = 0; for (let k = 0; k < 9; k++) { const o = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * .3, q = i * TAU / 5 + .6 + o; let c = 2.5; for (const s of [.6, .8, 1]) for (const n of near) c = Math.min(c, Math.hypot(hero.x + Math.sin(q + .15) * 4.6 * s - n[0], hero.z + Math.cos(q + .15) * 4.6 * s - n[1]) - n[2]); c -= Math.abs(o) * .3; if (c > best) { best = c; out = q; } } return out; });
}
function draw(dt) {
  BLAZE.screen(dt || .016, GAME.state === 'title' || GAME.ultT > 0);
  const P = GFX.P; fr++; P.uHurt.value = GAME.state === 'play' ? Math.max(GAME.P || 0, hero.hp < 30 ? .35 + .15 * Math.sin(U.uT.value * 5) : 0) * (calm ? .5 : 1) : 0; P.uSlow.value = calm ? 0 : GAME.sl || 0; P.uZoom.value = calm ? 0 : clamp(GAME.stop * 9, 0, 1) + (GAME.sl || 0) * .6;
  if (GAME.state === 'title') { P.uZoom.value = P.uSlow.value = 0; const por = innerHeight > innerWidth, n = GAME.tv < 5 ? 5 : GAME.fast ? 2 : 1, V = []; for (let k = 0; k < n; k++) { const i = GAME.tv++ % 5, x = (i + .5) / 5 - .5, W = GFX.W, H = GFX.H, tl = por ? .12 : .16, m = .2 * .5 + tl * .5 + .02, a = clamp(x + .5 - m, 0, 1), b = clamp(x + .5 + m, 0, 1);
      V.push({ w: i, mode: 2, m: [i, tl, .025, por ? 1 : 0], sc: por ? [0, Math.floor((1 - b) * H), W, Math.ceil((b - a) * H)] : [Math.floor(a * W), 0, Math.ceil((b - a) * W), H], cam: c => { c.up.set(0, 1, 0); if (por) { c.position.set(.1, 1.5, 3.9); c.lookAt(.1, 1.5, 0); offset(c, 0, -x); } else { c.position.set(.25, 1.15, 4.7); c.lookAt(.12, .98, 0); offset(c, x, 0); } c.updateMatrixWorld(); GFX.focus.set(0, 0, -2); } }); } GFX.frame(V); return; }
  camera(dt || .016);
  if (GAME.ultT > 0) { const V = [], n = fr === GAME.uf ? 5 : 2; GAME.tv = (GAME.tv || 0) % 5; if (n === 5 || !GAME.ua) GAME.ua = ultAngles(); for (let k = 0; k < n; k++) { const i = GAME.tv++ % 5, a = ((i + .5) / 5) * TAU - .9, asp = innerWidth / innerHeight, ra = .27; V.push({ w: i, mode: 3, m: [i, .9, .5, .5], cam: c => { const q = GAME.ua[i] + (2.7 - GAME.ultT) * .22; let px = hero.x + Math.sin(q) * 4.6, pz = hero.z + Math.cos(q) * 4.6; const R = Math.hypot(px, pz); if (R > 13.6) { px *= 13.6 / R; pz *= 13.6 / R; } c.up.set(0, 1, 0); c.position.set(px, 1.5 + i * .18, pz); c.lookAt(hero.x, 1.1, hero.z); offset(c, Math.cos(a) * ra * Math.min(1.35, asp) / asp * 1.15, Math.sin(a) * ra); c.updateMatrixWorld(); GFX.focus.set(hero.x, 0, hero.z); } }); } GFX.frame(V); return; }
  const v = GAME.wave; if (v) { const V = []; if (v.from >= 0 && (GAME.fast || fr & 1 || v.t < .05)) V.push({ w: v.from }); V.push({ w: GAME.w, mode: 1, m: [v.p.x, v.p.y, v.p.z, v.R] }); GFX.frame(V); } else GFX.frame([{ w: GAME.w }]);
}
function overlay(dt) {
  const o = FX.ov, c = FX.ctx; if (o.width !== Math.round(innerWidth * OD) || o.height !== Math.round(innerHeight * OD)) { o.width = Math.round(innerWidth * OD); o.height = Math.round(innerHeight * OD); } c.clearRect(0, 0, o.width, o.height); if (GAME.state !== 'play' || GAME.ultT > 0 || GAME.fin) { if (GAME.fin && !GAME.ultT) { FX.draw(dt); return; } if (GAME.ultT > 0) FX.texts.length = 0; return; } const k = OD, q = {};
  for (const f of alive()) { const v = V3(f.p.x, f.p.y + (f.ty === 'wisp' ? .6 : f.ty === 'brute' ? 2.75 : f.ty === 'stalker' ? 2.05 : 1.75), f.p.z); FX.proj(v, q); const m = 26 * k, off = !q.f || q.x < 0 || q.x > o.width || q.y > o.height; let x = clamp(q.x, m, o.width - m), y = clamp(q.y, 90 * k, o.height - 120 * k); if (!q.f) y = o.height - 120 * k; const sm = f.home !== GAME.w, a = ACC[f.home], s = (sm || off ? 11 : 6) * k;
    c.save(); c.translate(x, y); c.lineWidth = 3 * k; c.beginPath(); c.arc(0, 0, s + 4 * k, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(f.hp / f.max, 0, 1)); c.strokeStyle = 'rgba(10,8,20,.75)'; c.lineWidth = 6 * k; c.stroke(); c.strokeStyle = a; c.lineWidth = 3 * k; c.stroke(); if (sm || off) { c.rotate(Math.PI / 4); c.fillStyle = a; c.strokeStyle = '#0c0a16'; c.lineWidth = 2 * k; const b = s * .72; c.fillRect(-b, -b, b * 2, b * 2); c.strokeRect(-b, -b, b * 2, b * 2); c.rotate(-Math.PI / 4); c.fillStyle = '#0c0a16'; c.font = `900 ${13 * k}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.home + 1, 0, k); } if (f.el || f.ty === 'echo' || f.brk > 0) { c.font = `800 ${13 * k}px system-ui,sans-serif`; c.textAlign = 'center'; c.lineWidth = 4 * k; c.strokeStyle = '#0c0a16'; c.fillStyle = f.brk > 0 ? '#ffe14a' : a; const t = f.brk > 0 ? 'HEAVY!' : f.el ? ELITE[f.el] : 'Your shadow'; c.strokeText(t, 0, -21 * k); c.fillText(t, 0, -21 * k); } if (f.state === 'atk' && !f.hitDone) { c.fillStyle = '#ff3b30'; c.strokeStyle = '#fff'; c.lineWidth = 3 * k; c.font = `900 ${28 * k}px system-ui,sans-serif`; c.textAlign = 'center'; c.strokeText('!', 0, -26 * k); c.fillText('!', 0, -26 * k); } c.restore(); }
  FX.draw(dt);
}
const OD = Math.min(devicePixelRatio || 1, 1.5), shown = {}; const put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
function hud(force) {
  put('hp', Math.round(hero ? hero.hp / hero.max * 100 : 100), v => { $('hpb').style.width = v + '%'; $('hpb').className = v < 30 ? 'low' : ''; }); put('lv', hero ? hero.lives : 2, v => { $('lives').innerHTML = [1, 2].map(i => `<i class="${i <= v ? '' : 'off'}">♥</i>`).join(''); $('lives').setAttribute('aria-label', v + (v === 1 ? ' life' : ' lives')); }); put('ult', Math.floor(GAME.ult), v => { $('ultb').style.setProperty('--u', v); $('ultb').classList.toggle('full', v >= 100); $('tult').classList.toggle('full', v >= 100); }); put('sc', GAME.score, v => $('score').textContent = v.toLocaleString('en')); { const r = styleRank(); put('sr', r, v => { $('style').textContent = RANKS[v]; $('style').dataset.r = v; }); put('sf', Math.round(GAME.style % 100 / 4), v => $('style').style.setProperty('--f', r > 6 ? 100 : v * 4)); put('art', hero && hero.art > 0 && GAME.state === 'play' ? 1 : 0, v => document.body.classList.toggle('art', !!v)); } put('cb', GAME.combo > 2 ? GAME.combo : 0, v => { $('combo').innerHTML = v ? `<b>${v}</b> hits` : ''; });
  { const m = GFX.P.uMood.value, L = GAME.state === 'title' ? 0 : GAME.loop, k = .02; m.x += ((L % 3 === 1 ? 1 : 0) - m.x) * k; m.y += ((!L && GAME.wv > 6 ? 1 : 0) - m.y) * k; m.w += ((L && L % 3 === 2 ? 1 : 0) - m.w) * k; } const n = [0, 0, 0, 0, 0]; alive().forEach(f => n[f.home]++); if (dragon && dragon.on && dragon.state !== 'die' && GAME.state === 'play') n[dragon.home]++; for (let i = 0; i < 5; i++) put('t' + i, n[i] + (i === GAME.w ? 100 : 0) + (GAME.cd > 0 ? 1000 : 0), () => { const e = TILE[i]; e.classList.toggle('on', i === GAME.w); e.classList.toggle('foe', n[i] > 0); e.classList.toggle('cd', GAME.cd > 0); e.lastChild.textContent = n[i] || ''; });
  if (dragon && dragon.on) put('bs', Math.round(dragon.hp / dragon.max * 200), v => $('bossb').style.width = Math.max(0, v / 2) + '%');
}
let last = 0, acc = 0, cnt = 0, hold = 2.5, ups = 0, base = 16.7, capSeen = 0; const beat = [];
// Browsers cap the frame rate to save battery: learn the real rhythm while loading, or the scaler would lower the resolution for nothing.
function learn(t) { if (GAME.state !== 'load') { const d = beat.slice(1).map((v, i) => v - beat[i]).sort((a, b) => a - b); if (d.length > 20) base = clamp(d[d.length >> 2], 16.7, 34); GAME.base = base; return; } beat.push(t); requestAnimationFrame(learn); }
function adapt(ms) {
  const set = v => { GFX.scale = clamp(v, .5, 1); GFX.resize(); draw(0); }; GAME.ms = ms; hold = 1.2;
  if (ms > base * 1.29 && GFX.scale > .5) set(GFX.scale * (ms > base * 1.9 ? .8 : .9)); else if (GFX.scale <= .5 && base < 30 && Math.abs(ms - 33.3) < .4 && !capSeen) { capSeen = 1; base = 33.3; set(.8); } else if (ms < base * 1.036 && GFX.scale < 1 && ups < 3) { ups++; hold = 4; set(GFX.scale + .1); }
  GAME.fast = ms < base * 1.08;
}
function frame(t) {
  requestAnimationFrame(frame); if (GAME.manual || GAME.state === 'load') { last = t; return; } const raw = clamp((t - last) / 1000, 0, .25); last = t; if (document.hidden) return; IN.poll(); const dt = tick(Math.min(raw, .05)); if (GAME.state !== 'pause') { draw(dt); overlay(Math.min(raw, .05)); hud(); } if (hintT > 0 && (hintT -= raw) <= 0) hint('');
  if (GAME.state === 'play' && !GAME.wave && !(GAME.ultT > 0)) { acc += raw; cnt++; if ((hold -= raw) < 0 && cnt > 45) { const ms = acc / cnt * 1000; acc = cnt = 0; adapt(ms); } }
}

/* ---------- input ---------- */
const IN = {
  x: 0, z: 0, k: {}, tx: 0, tz: 0, pad: {},
  poll() { const k = this.k, g = (a, b) => (k[a] || k[b] ? 1 : 0); let x = g('KeyD', 'ArrowRight') - g('KeyA', 'ArrowLeft') + this.tx, z = g('KeyS', 'ArrowDown') - g('KeyW', 'ArrowUp') + this.tz; const p = navigator.getGamepads ? [...navigator.getGamepads()].find(q => q && q.connected) : null;
    if (p) { if (Math.abs(p.axes[0]) > .2) x += p.axes[0]; if (Math.abs(p.axes[1]) > .2) z += p.axes[1]; const b = (i, f) => { const v = p.buttons[i] && p.buttons[i].pressed; if (v && !this.pad[i]) f(); this.pad[i] = v; }; if (GAME.state === 'boon') { b(2, () => takeBoon(0)); b(0, () => takeBoon(1)); b(1, () => takeBoon(2)); return; } b(2, () => this.do('slash')); b(3, () => this.do('heavy')); b(0, () => GAME.state === 'title' ? (GAME.daily = false, startGame()) : this.do('dash')); b(1, () => this.do('dash')); b(4, () => cyc(-1)); b(5, () => cyc(1)); b(7, () => ultimate()); b(6, () => ultimate()); b(9, () => pause(GAME.state === 'play')); }
    if (k.hold && GAME.state === 'play' && !hero.buf) press('slash'); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } this.x = x; this.z = z; },
  do(a) { if (GAME.state === 'play' && !GAME.ultT) press(a); }
};
const cyc = d => shift((GAME.w + d + 5) % 5), TILE = [];
function bind() {
  addEventListener('keydown', e => { if (e.repeat) return; const c = e.code; if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault(); IN.k[c] = 1; if ((c === 'Enter' || c === 'Space') && GAME.state === 'title') { if (c === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') return; GAME.daily = false; startGame(); return; } if (c === 'KeyJ' || c === 'KeyZ') IN.do('slash'); else if (c === 'KeyK' || c === 'KeyX') IN.do('heavy'); else if (c === 'Space' || c === 'ShiftLeft') IN.do('dash'); else if (c === 'KeyE') cyc(1); else if (c === 'KeyQ') cyc(-1); else if (/^Digit[1-5]$/.test(c)) { if (GAME.state === 'boon') takeBoon(+c[5] - 1); else shift(+c[5] - 1); } else if (c === 'KeyF' || c === 'KeyR') ultimate(); else if (c === 'Escape' || c === 'KeyP') pause(GAME.state === 'play'); else if (c === 'KeyM') mute(); });
  addEventListener('keyup', e => { IN.k[e.code] = 0; }); addEventListener('blur', () => { IN.k = {}; if (!GAME.manual) pause(true); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', () => { GFX.resize(); GAME.tv = 0; if (GAME.state === 'pause' || GAME.state === 'title') draw(0); });
  $('c').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; if (e.button === 0) { IN.do('slash'); IN.k.hold = 1; } else if (e.button === 2) IN.do('heavy'); }); addEventListener('pointerup', () => { IN.k.hold = 0; });
  addEventListener('wheel', e => { if (GAME.state === 'play' && Math.abs(e.deltaY) > 20) cyc(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  WNAME.forEach((n, i) => { const b = document.createElement('button'); b.className = 'tile'; b.style.setProperty('--a', ACC[i]); b.innerHTML = `<i>${i + 1}</i><span>${n}</span><em></em>`; b.setAttribute('aria-label', 'Shift to ' + n); b.addEventListener('pointerdown', e => { e.preventDefault(); shift(i); }); $('tiles').append(b); TILE.push(b); });
  const st = $('stick'), kn = $('knob'); let id = null, ox = 0, oy = 0; const mv = e => { const x = e.clientX - ox, y = e.clientY - oy, l = Math.hypot(x, y), m = Math.min(1, l / 46), q = l ? m / l : 0; IN.tx = x * q; IN.tz = y * q; kn.style.transform = `translate(${x * q * 40}px,${y * q * 40}px)`; }; const end = e => { if (e.pointerId === id) { id = null; IN.tx = IN.tz = 0; kn.style.transform = ''; st.style.left = st.style.top = ''; } };
  $('zone').addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox - 60 + 'px'; st.style.top = oy - 60 + 'px'; mv(e); }); addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  for (const [i, f] of [['tslash', () => IN.do('slash')], ['theavy', () => IN.do('heavy')], ['tdash', () => IN.do('dash')], ['tult', ultimate], ['ultb', ultimate]]) $(i).addEventListener('pointerdown', e => { e.preventDefault(); f(); });
  $('play').onclick = () => { GAME.daily = false; startGame(); }; $('daily').onclick = () => { GAME.daily = true; startGame(); }; $('resume').onclick = () => pause(false); $('quit').onclick = () => { if (AUDIO.c) AUDIO.c.resume(); toTitle(); }; $('again').onclick = () => startGame(GAME.state === 'win' ? GAME.loop + 1 : 0); $('home').onclick = toTitle; $('pbtn').onclick = () => pause(GAME.state === 'play'); $('mute').onclick = mute; $('mute2').onclick = mute;
}
function mute() { const v = AUDIO.toggle(); $('mute').textContent = $('mute2').textContent = v ? 'Sound on' : 'Sound off'; }

/* ---------- boot ---------- */
(async () => {
  const L = (s, v) => { $('lt').textContent = s; $('lb').style.width = v * 100 + '%'; }, rest = () => new Promise(r => setTimeout(r, 0));
  try {
    L('Opening five rifts', .02); requestAnimationFrame(learn); await rest(); GFX.scale = touch ? .7 : .8; GFX.init($('c')); bind(); buildWorlds(); L('Sculpting', .08);
    const J = []; for (const k of [0, 1]) for (const v of [INK, VOX]) J.push({ k: 'dragon', w: v, part: 1 - k }); for (let w = 0; w < 5; w++) J.push({ k: 'hero', w }); for (const k of ['brute', 'grunt', 'stalker', 'wisp']) for (let w = 0; w < 5; w++) J.push({ k, w });
    const lab = { hero: 'the wanderer', dragon: 'the dragon', brute: 'a brute', grunt: 'a grunt', stalker: 'a stalker', wisp: 'a wisp' }; const t = performance.now();
    await sculptAll(J, (j, r, p) => { if (j.k === 'dragon') GEOS['dragon' + (j.w === VOX ? 'v' : 's') + j.part] = r; else GEOS[j.k + j.w] = toGeo(r); L('Sculpting ' + lab[j.k] + ', ' + WNAME[j.w], .08 + p * .72); }); GAME.sculptMs = performance.now() - t;
    for (let w = 0; w < 5; w++) GEOS['echo' + w] = GEOS['hero' + w]; makeHero(); makeFoes(); GHOSTS.init(); MEDALS.init('riftblade-medals', RMEDALS); makeDragon(); FX.init($('ov')); hero.rig.solve(); GAME.foes.forEach(f => f.rig.solve()); dragon.rig.solve(0);
    for (let w = 0; w < 5; w++) { L('Lighting ' + WNAME[w], .82 + w * .035); await rest(); GAME.foes.forEach(f => f.meshes[w].visible = f === GAME.foes[0]); FX.spawn(0, V3(0, 1, 0), { life: 9 }); FX.spawn(3, V3(0, .1, 0), { life: 9 }); FX.trail(0, V3(0, 1, 0), V3(0, 2, 0)); FX.trail(0, V3(1, 1, 0), V3(1, 2, 0)); FX.update(.001, .001); GFX.cam.position.set(0, 2.7, 6.6); GFX.cam.lookAt(0, 1.75, -3); GFX.cam.updateMatrixWorld(); GFX.frame([{ w }]); GFX.R.getContext().finish(); } GAME.foes.forEach(f => show(f, 0));
    setWorld(0); toTitle(); titleStep(.001); L('', 1); last = performance.now(); requestAnimationFrame(frame);
  } catch (e) { console.error(e); L('This game needs WebGL 2 with hardware acceleration turned on.', 1); }
})();
window.__rift = { G: GAME, GFX, FX, IN, get hero() { return hero; }, get dragon() { return dragon; }, shift, spawnFoe, startGame, bossStart, ultimate, press, bossGo, sim(s, f) { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { if (f) f(); tick(1 / 60); } }, draw() { camera(.3); draw(.016); overlay(.016); hud(); } };
