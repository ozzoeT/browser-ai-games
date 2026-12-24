'use strict';
// VELLUM & IRON: twelfth-century soldiers one against one. Same duel as dojo.js, fought with weapons on an illuminated page.
const $ = i => document.getElementById(i), clamp = (x, a, b) => x < a ? a : x > b ? b : x, TAU = Math.PI * 2, angd = (a, b) => { let d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const GAME = { state: 'load', w: 0, ultT: 0, lowfx: touch, time: 0, stop: 0, slow: 0, sl: 0, later: [], pick: ['norman', 'varangian'], ground: 0, tab: 0, level: 1, watch: false, wins: [0, 0], round: 1, clock: 60 };
const IDS = Object.keys(WARRIORS), INKC = [.02, .02, .025], PIV = .95, FOV = Math.tan(25 * Math.PI / 180);
const LEVEL = [
  { n: 'Calm', think: .62, guard: .16, evade: .05, parry: .02, chain: .35, idle: .5 },
  { n: 'Fierce', think: .36, guard: .34, evade: .12, parry: .1, chain: .7, idle: .22 },
  { n: 'Master', think: .2, guard: .42, evade: .18, parry: .24, chain: .95, idle: .06 }
];
// How the computer likes to fight: love of heavy blows, patience. Its distance comes from the reach of the weapon.
const TASTE = { norman: { k: .35, wait: .25 }, varangian: { k: .45, wait: .2 }, saxon: { k: .3, wait: .3 }, castilian: { k: .35, wait: .5 }, templar: { k: .4, wait: .1 }, lombard: { k: .4, wait: .3 }, saracen: { k: .4, wait: .15 }, almogavar: { k: .4, wait: .05 } };

/* ---------- clips ---------- */
const _e1 = new THREE.Euler(0, 0, 0, 'YXZ'), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _v1 = V3(), _v2 = V3(), _q1 = new THREE.Quaternion();
const rotM = (o, r, k = 1) => o.makeRotationFromEuler(_e1.set(r[0] * k, r[1] * k, r[2] * k));
// Styles write hands as seen from the shoulders; the skeleton wants them in the frame of the chest.
function comp(o, b, mir) {
  const g = k => o[k] || b[k] || [0, 0, 0, 0], flip = v => [v[0], -v[1], -v[2]], fx = v => [-v[0], ...v.slice(1)];
  let p = g('p'), r = g('r'), c = g('c'), h = g('h'), R = g('R'), L = g('L'), rf = g('rf'), lf = g('lf'), W = o.W || b.W, N = o.N || b.N || [-.6, .1, .8]; const grip = o.g === undefined ? b.g || 0 : o.g;
  if (mir) { p = fx(p); r = flip(r); c = flip(c); h = flip(h); [R, L] = [fx(L), fx(R)]; [rf, lf] = [fx(lf), fx(rf)]; W = fx(W); N = fx(N); }
  rotM(_m1, r); rotM(_m2, c, .5); _m1.multiply(_m2).multiply(_m2).transpose(); const arm = v => _v1.set(...v).applyMatrix4(_m1).toArray(), rh = arm(R), lh = arm(L), bd = arm(W), sn = arm(N);
  return pose({ hp: p, hr: r, cr: c, nr: [clamp(-(r[0] + c[0]) * .8, -.9, .9) + h[0], clamp(-(r[1] + c[1]), -1.2, 1.2) + h[1], -(r[2] + c[2]) * .7 + h[2]], rh, lh, bd, th: grip, rf, lf, sn });
}
const _x = V3(), _y = V3(), _z = V3(), _h = V3(), _f = V3(), UP = V3(0, 1, 0);
// The skeleton of Riftblade with something in both hands. `mir`: the fighter on the right leads with the other hand.
class WRig extends Rig {
  constructor(type, mir) { super(type); const w = WARRIORS[type]; this.mir = mir; this.len = REACH[w.weapon]; this.two = w.two || 0; this.off = w.off ? REACH[w.off] : 0; this.q = new Float32Array(PN); this.m1 = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.m3 = new THREE.Matrix4(); this.e1 = V3(0, -.3, 1); this.d0 = V3(0, 1, 0); this.low = w.shield && w.shield[0] !== 'round' ? .13 : 0; }
  fist(o, i) { _f.setFromMatrixPosition(this.L[i]).sub(o.setFromMatrixPosition(this.L[i - 1])).normalize(); return o.setFromMatrixPosition(this.L[i]).addScaledVector(_f, .055); }
  solve(p = this.cur) {
    const q = this.q, m = this.mir, o = m ? 15 : 12, f = m ? 12 : 15, g = p[21]; q.set(p); q[21] = 0;
    if (this.two && g > .01) { // the second hand slides along the shaft
      const sx = (m ? 1 : -1) * this.J[4][0] / this.arm, x = q[o] - sx, l = Math.hypot(x, q[o + 1], q[o + 2]), k = l > .97 ? .97 / l : 1, n = this.two / this.arm / (Math.hypot(p[18], p[19], p[20]) || 1), h = [sx + x * k, q[o + 1] * k, q[o + 2] * k]; for (let i = 0; i < 3; i++) { q[o + i] = h[i]; q[f + i] += (h[i] + p[18 + i] * n - q[f + i]) * g; }
    }
    super.solve(q); if (!this.m1) return; const L = this.L, d = this.bd;
    _x.subVectors(d, this.d0); this.d0.copy(d); if (_x.lengthSq() > 2e-4) this.e1.lerp(_x.normalize(), .5); else this.e1.lerp(_x.set(0, -.3, 1), .06); _x.copy(this.e1).addScaledVector(d, -this.e1.dot(d)); if (_x.lengthSq() < 1e-4) _x.set(1, .01, 0).addScaledVector(d, -d.x); _x.normalize();
    this.m1.makeBasis(_x, d, _z.crossVectors(_x, d)).setPosition(this.fist(_h, m ? 6 : 9)).premultiply(this.root);
    const i = m ? 9 : 6; _z.set(p[30], p[31], p[32]).normalize().transformDirection(L[2]); this.fist(_h, i);
    if (this.off) { _x.set(1, .02, 0).addScaledVector(_z, -_z.x).normalize(); this.m2.makeBasis(_x, _z, _y.crossVectors(_x, _z)).setPosition(_h).premultiply(this.root); }
    else { _h.addScaledVector(_f, -.1).addScaledVector(_z, .085); _y.copy(UP).addScaledVector(_z, -_z.y); if (_y.lengthSq() < .02) _y.set(0, 0, 1).addScaledVector(_z, -_z.z); _y.normalize(); _h.addScaledVector(_y, -this.low); this.m2.makeBasis(_x.crossVectors(_y, _z), _y, _z).setPosition(_h).premultiply(this.root); }
    this.m3.makeRotationY(Math.PI).setPosition(0, .02, -.215).premultiply(this.bones[2].matrixWorld);
  }
  at(i, o = V3()) { return i === TIP ? o.set(0, this.len, 0).applyMatrix4(this.m1) : i === OFF ? (this.off ? o.set(0, this.off, 0) : o.set(0, this.low, .04)).applyMatrix4(this.m2) : super.at(i, o); }
}
const LMIR = { 20: 20, 21: 21, 9: 6, 6: 9, 15: 12, 12: 15, 8: 5, 5: 8, 14: 11, 11: 14, 3: 3 }, CLIPS = {};
function compile(id) {
  const S = WARRIORS[id]; FOE[id] = { base: comp({}, S.b) }; const rig = new WRig(id, 0), out = [0, 1].map(mir => {
    const one = o => ({ keys: [[0, comp(o, S.b, mir)]] }), seq = k => ({ keys: k.map(([t, o]) => [t, comp(o, S.b, mir)]), len: k[k.length - 1][0] });
    const move = m => Object.assign({}, m, seq(m.k), { hits: (m.multi || [[m.t[0], m.l, m.m]]).map(([t, l, d]) => ({ t, l: mir ? LMIR[l] : l, d, end: m.multi ? t + .09 : m.t[1] })) });
    const c = { base: comp({}, S.b, mir), idle: seq(S.idle), guard: one(S.guard), intro: one(S.intro), win: one(S.win), evade: Object.assign(seq(S.evade.k), { d: S.evade.d, rt: S.evade.rt }), P: S.P.map(move), K: S.K.map(move), S: move(S.S), T: move(DUEL.clip()), re: {} };
    for (const k in REACT) c.re[k] = seq(REACT[k]); return c;
  });
  // Every strike is measured on the skeleton: how far it really lands is the distance it is thrown from.
  const tp = new Float32Array(PN), a = [...out[0].P, ...out[0].K, out[0].S, out[0].T], b = [...out[1].P, ...out[1].K, out[1].S, out[1].T];
  a.forEach((m, i) => { m.hits.forEach((h, j) => { const t = Math.min(h.end, h.t + (h.end - h.t) * .45); sampleClip(tp, m, t); place(rig, 0, 0, 0, track(m.rt, t)); rig.solve(tp); rig.at(h.l, _v1); const lim = h.l === TIP || (h.l === OFF && rig.off) ? -.03 : h.l === OFF ? .08 : h.l > 11 ? .16 : h.l === 14 || h.l === 11 ? .13 : h.l === 3 ? .16 : h.l === 5 || h.l === 8 ? .06 : .1; h.at = Math.max(.62, _v1.x + lim + .1); h.y = _v1.y; h.zone = _v1.y < .62 ? 'leg' : _v1.y < 1.24 ? 'body' : 'head'; Object.assign(b[i].hits[j], { at: h.at, y: h.y, zone: h.zone }); }); m.at = b[i].at = m.hits[0].at; });
  CLIPS[id] = out;
}
// Whole-body track: flip, roll, spin, height.
function track(rt, t) { if (!rt) return null; if (t <= rt[0][0]) return rt[0].slice(1); for (let i = 1; i < rt.length; i++) if (t < rt[i][0]) { const q = (t - rt[i - 1][0]) / (rt[i][0] - rt[i - 1][0]); return [1, 2, 3, 4].map(k => rt[i - 1][k] + (rt[i][k] - rt[i - 1][k]) * q); } return rt[rt.length - 1].slice(1); }
function place(rig, side, x, z, r) {
  const m = side ? -1 : 1, T = r || [0, 0, 0, 0]; rig.tilt = T[0]; rig.roll = T[1] * m; rig.yaw = m * (Math.PI / 2 + T[2]);
  _q1.setFromEuler(_e1.set(rig.tilt, rig.yaw, rig.roll)); _v2.set(0, PIV, 0).applyQuaternion(_q1); rig.pos.set(x - _v2.x, PIV + T[3] - _v2.y, z - _v2.z);
}

/* ---------- fighters ---------- */
const GEOS = {}, CAST = [{}, {}], F = [];
const RED = [.52, .022, .012], GLOW = [.3, .27, .24], PALE = [.82, .78, .68], DARK = [.016, .016, .02], GOLD = [.62, .33, .02], BLUE = [.03, .08, .36], GREEN = [.03, .2, .08], DYE = { red: RED, gold: GOLD, blue: BLUE, green: GREEN, cream: PALE, ink: [.06, .055, .05] };
// Same soldier on both sides: the rival wears the counter-changed colours, red for blue and black for white.
function swapDye(c) { const s = c.map(v => Math.pow(Math.max(v, 0), 1 / 2.2)), M = Math.max(...s), m = Math.min(...s); if (M > .2 && (M - m) / M > .55) return s[0] > s[1] * 1.6 ? [c[2] + .02, c[1] + .06, c[0] * .75] : s[2] > s[0] ? [c[2] * 1.7, .02, .012] : s[0] > s[2] ? GREEN : GOLD; return m > .78 ? DARK : c; }
function shadowGeo(k) {
  if (GEOS[k + '*']) return GEOS[k + '*']; const s = GEOS[k], g = new THREE.BufferGeometry(); g.setIndex(s.index); for (const n in s.attributes) g.setAttribute(n, s.attributes[n]);
  const a = s.attributes.aCol.array, n = new Float32Array(a.length); for (let i = 0; i < n.length; i += 3) n.set(swapDye([a[i], a[i + 1], a[i + 2]]), i); g.setAttribute('aCol', new THREE.BufferAttribute(n, 3)); return GEOS[k + '*'] = g;
}
const gear = (k, make) => GEOS[k] || (GEOS[k] = make());
// Splash of a blow. FX.hit would do, but its red light stains white cloth and its ring hides the fighters.
function burst(p, dir, big) {
  const n = (8 + 12 * big) * (GAME.lowfx ? .5 : 1) | 0;
  for (let i = 0; i < n; i++) { const v = V3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().addScaledVector(dir, 1 + Math.random() * 1.4).multiplyScalar((2.5 + Math.random() * 6) * (.6 + big * .35)); FX.spawn(0, p, { v, c: i % 3 ? INKC : i % 2 ? RED : GOLD, life: .3 + Math.random() * .4, s: .07 + Math.random() * .12, s1: 0, g: 12, drag: 2.2, vr: 6, floor: 1 }); }
  FX.spawn(2, p, { c: INKC, life: .11, s: .22 + big * .2, s1: .34 + big * .36, rot: Math.random() * 6 }); FX.flash(p, GLOW, 4 + big);
}
// Steel on steel or on a shield: gold sparks, no ink.
function sparks(p, d, n = 14) { for (let i = 0; i < n; i++) FX.spawn(0, p, { v: V3((Math.random() - .5) * 7 + d * 1.5, Math.random() * 5, (Math.random() - .5) * 6), c: i % 3 ? GOLD : RED, life: .22 + Math.random() * .3, s: .05 + Math.random() * .05, s1: 0, g: 13, drag: 1.5, floor: 1 }); FX.flash(p, GLOW, 4); }
class Fighter {
  constructor(side) { Object.assign(this, { side, x: side ? 2 : -2, z: 0, st: { rim: 0, id: side ? .57 : .02, flash: 0 }, tgt: new Float32Array(PN), rot: [0, 0, 0, 0], in: { x: 0, g: 0 }, stats: {} }); }
  wear(id) { // change style
    const swap = GAME.pick[0] === GAME.pick[1] && this.side, key = swap ? id + '*' : id, C = CAST[this.side]; if (this.body) this.body.on(false);
    if (!C[key]) {
      const w = WARRIORS[id], rig = new WRig(id, this.side), G = k => swap ? shadowGeo(k) : GEOS[k], mesh = GFX.mesh(INK, G(id), this.st, { skin: rig.sk }), arms = [], hold = (k, make, m, sid) => { gear(k, make); const o = GFX.mesh(INK, G(k), { rim: 0, id: sid }); arms.push([o, m]); };
      hold('w-' + w.weapon, () => weaponGeo(w.weapon), rig.m1, .37); if (w.off) hold('w-' + w.off, () => weaponGeo(w.off), rig.m2, .47); if (w.shield) hold('s-' + id, () => shieldGeo(id, ...w.shield), rig.m2, .77); if (w.back) hold('s-' + id, () => shieldGeo(id, ...w.back), rig.m3, .77);
      const str = LOOSE[id].map(([b, o, n, seg, wd, dye, tp, cape]) => { const c = new Cloth(n, seg, wd, cape ? 15 : 2); c.wf = t => 1 + (tp - 1) * t; if (cape) { c.fold = (t, u) => (Math.cos(u * 11) * .035 + Math.sin(u * 5 + t * 2) * .02) * (.25 + t) - u * u * .1 * (1 - t * .6); c.hem = u => Math.abs(Math.sin(u * 7)) * .03; } const cc = swap ? swapDye(DYE[dye]) : DYE[dye], ed = cape ? id === 'templar' ? cc : GOLD : cc; c.color(t => t > .93 ? ed : cc); if (id === 'templar' && !swap) c.color((t, u) => Math.abs(u - .5) < .07 && t > .2 && t < .62 || Math.abs(t - .37) < .07 && Math.abs(u - .5) < .27 ? RED : cc); c.mesh = GFX.mesh(INK, c.geo, { rim: 0, id: .61 }, { dbl: 1 }); c.bone = b; c.off = V3(...o); return c; });
      C[key] = { rig, mesh, str, arms, on(v) { mesh.visible = v; arms.forEach(a => a[0].visible = v); str.forEach(c => { c.mesh.visible = v; if (v) c.init = false; }); } };
    }
    this.acc = lin(WARRIORS[id].acc).toArray(); if (GAME.pick[0] === GAME.pick[1] && this.side) this.acc = swapDye(this.acc); this.id = id; this.S = WARRIORS[id]; this.C = CLIPS[id][this.side]; this.body = C[key]; this.rig = this.body.rig; this.body.on(true); this.rig.cur.set(this.C.base); this.go('idle'); this.t = this.side * .37;
  }
  reset(x) { Object.assign(this, { x, hp: this.max = DUEL.max(this), shown: this.max, bal: 100, kv: 0, slowT: 0, counter: 0, combo: 0, comboT: 0, buf: null, bufT: 0, gT: 9, mv: null, ko: 0, plan: [], think: .4, react: null, rot: [0, 0, 0, 0], step: 0 }); this.in.x = this.in.g = 0; this.body.str.forEach(c => c.init = false); this.go('idle'); }
  get foe() { return F[1 - this.side]; }
  get dir() { return this.side ? -1 : 1; }
  go(st, clip) { this.st0 = this.state; this.state = st; this.t = 0; this.clip = clip || null; }
  press(a) { if (this.state === 'bind') { DUEL.mash(this); return; } this.buf = a; this.bufT = .28; }
  free() { return this.state === 'idle' || this.state === 'guard'; }
  attack(k, i) {
    const m = k === 'S' ? this.C.S : this.C[k][i]; this.mv = m; this.kind = k; this.idx = i; this.done = 0; this.landed = 0; this.moved = 0; this.uid = (this.uid || 0) + 1; this.healed = 0; this.go('atk', m); if (k === 'S') { this.ki = 0; signature(this, m); } else if (m.big) AUDIO.s('dash', .7);
    say(this, m.n, k === 'S'); FX.rib[this.side].pts.length = 0; this.lastTip = null;
  }
  act() { // spend the buffered button
    const b = this.buf; if (!b) return; const atk = this.state === 'atk', m = this.mv, over = atk && this.done >= m.hits.length;
    if (this.free()) { this.buf = null; if (b === 'T' || (b === 'P' && this.state === 'guard')) DUEL.grab(this); else if (b === 'S') { if (this.ki >= 100) this.attack('S', 0); } else if (b === 'E') this.evade(); else this.attack(b, 0); return; }
    if (!over || this.kind === 'S') return; const late = this.t > m.d * .78;
    if (b === 'E') { if (this.landed || late) { this.buf = null; this.evade(); } return; }
    if (b === 'S') { if (this.ki >= 100 && this.landed) { this.buf = null; this.attack('S', 0); } return; }
    if (b === 'P' && this.kind === 'K' && this.landed && this.foe.state === 'fly' && !this.foe.trip && this.t > m.hits[m.hits.length - 1].end + .04) { this.buf = null; this.attack('P', 0); return; }
    const n = this.kind === 'P' ? (b === 'P' ? (this.idx < 2 ? ['P', this.idx + 1] : null) : this.idx < 2 ? ['K', this.idx] : null) : b === 'K' && this.idx === 0 ? ['K', 1] : null; if (n) { this.buf = null; this.attack(...n); }
  }
  evade() { this.go('evade', this.C.evade); this.evd = this.in.x * this.dir > .3 ? .7 : -1; AUDIO.s('dash'); FX.dust(V3(this.x, 0, 0), 4, .5, 1.6); }
  update(dt) {
    const C = this.C, o = this.foe, d = this.dir, fight = GAME.state === 'fight'; this.t += dt; this.bufT -= dt; if (this.bufT < 0) this.buf = null; this.counter -= dt; this.slowT -= dt; this.gT += dt; let sp = 0, rate = 13, hold = null;
    if (this.state !== 'guard') this.bal = Math.min(100, this.bal + dt * 16); this.comboT -= dt; if (this.comboT < 0 && this.combo) this.combo = 0;
    if (fight) { if (this.free()) { if (this.in.g && this.state === 'idle') { this.go('guard'); this.gT = 0; } else if (!this.in.g && this.state === 'guard') this.go('idle'); } this.act(); }
    const T = this.tgt, slow = this.slowT > 0 ? .55 : 1;
    if (this.state === 'idle' || this.state === 'guard') {
      if (this.state === 'guard') { T.set(C.guard.keys[0][1]); T[1] += Math.sin(this.t * 7) * .006; rate = 26; } else { this.beat = (this.beat || 0) + dt; sampleClip(T, C.idle, this.beat % C.idle.len); }
      sp = fight || GAME.walk ? this.in.x * this.S.sp * (1 + .13 * has(this, 'wind')) * slow * (this.state === 'guard' ? .45 : 1) * (this.in.x * d < 0 ? .82 : 1) : 0;
      this.vx = (this.vx || 0) + (sp - (this.vx || 0)) * (1 - Math.exp(-dt * 16)); this.feet(dt); this.x += this.vx * dt;
    } else {
      this.vx = 0; const m = this.clip;
      if (this.state === 'atk') { sampleClip(T, m, this.t); rate = 58; hold = track(m.rt, this.t); this.strike(dt, m); if (this.state === 'atk' && this.t > m.d) this.go('idle'); }
      else if (this.state === 'evade') { const u = this.t / m.d; sampleClip(T, m, this.t); rate = 40; hold = track(m.rt, this.t); if (u < .7) this.x += d * this.evd * dt * 1.05 / (m.d * .7) * (this.id === 'almogavar' ? 1.6 : 1); if (u > 1) this.go('idle'); }
      else if (this.state === 'hurt') { sampleClip(T, m, this.t * m.len / this.stun); rate = this.t < .06 ? 60 : 22; if (this.t > this.stun) this.go('idle'); }
      else if (this.state === 'stun') { sampleClip(T, m, Math.min(this.t, this.stun) / this.stun * m.len); rate = 14; if (this.t > this.stun) this.go('idle'); }
      else if (this.state === 'push') { sampleClip(T, m, this.t); rate = 30; if (this.t > m.len) { this.go(this.in.g ? 'guard' : 'idle'); } }
      else if (this.state === 'fly') {
        const L = this.flyT, u = Math.min(1, this.t / L), e = u * u * (3 - 2 * u); sampleClip(T, m, this.t * m.len / L); rate = 24; hold = [-1.5 * (this.trip ? Math.min(1, u * 1.6) : e), this.trip ? .15 * Math.sin(u * 3) : .25 * Math.sin(u * 3), 0, -.8 * u * u + 4 * this.flyH * u * (1 - u)]; this.x += this.kx * dt;
        if (u >= 1) { this.go('lie', C.re.lie); { const p = V3(this.x - d * .2, 0, 0); FX.ring(p, 1.25, INKC, { life: .4, w: .13 }); FX.dust(p, 14, .7, 4); } this.splat(4); AUDIO.s('slam', .8); FX.shake = Math.min(1, FX.shake + .35); this.kv = this.kx * .5; }
      } else if (this.state === 'lie') { T.set(m.keys[0][1]); rate = 20; const b = this.t < .22 ? Math.sin(this.t / .22 * Math.PI) * .13 : 0; hold = [-1.5, 0, 0, -.82 + b]; if (!this.ko && this.t > .55) this.go('rise', C.re.rise); }
      else if (this.state === 'rise') { sampleClip(T, m, this.t); rate = 20; const u = Math.min(1, this.t / .5), e = u * u * (3 - 2 * u); hold = [-1.5 * (1 - e), 0, 0, -.82 * (1 - e)]; if (this.t > m.len) this.go('idle'); }
      else if (this.state === 'bind') { DUEL.pose(this, T); rate = 34; }
      else if (this.state === 'pose') { T.set(m.keys[0][1]); T[1] += Math.sin(this.t * 2.2) * .006; T[7] += Math.sin(this.t * 2.2) * .012; rate = 7; }
    }
    this.kv *= Math.exp(-dt * 7); this.x += this.kv * dt;
    if (hold) this.rot = hold.slice(); else { const k = Math.exp(-dt * 16); this.rot[2] = angd(0, this.rot[2]); this.rot[0] = angd(0, this.rot[0]); this.rot[1] = angd(0, this.rot[1]); for (let i = 0; i < 4; i++) this.rot[i] *= k; }
    this.st.flash = Math.max(0, this.st.flash - dt * 7); this.show(dt, rate);
  }
  feet(dt) { // shuffle: the stance slides, one foot at a time
    const v = Math.abs(this.vx); if (v < .15) { this.ph = 0; return; } const T = this.tgt, k = Math.min(1, v / 1.6), s = Math.sign(this.vx * this.dir); this.ph = (this.ph || 0) + dt * v * Math.PI / .5; const a = this.ph;
    for (const [i, q] of [[22, a], [26, a + Math.PI]]) { const c = Math.cos(q), l = Math.max(0, -Math.sin(q)); T[i + 2] += c * .15 * k * s; T[i + 1] += l * .11 * k; T[i + 3] += l * .3 * k * s; } T[1] += (Math.abs(Math.cos(a)) - .5) * .025 * k; T[3] += .1 * k * s;
  }
  show(dt, rate) { place(this.rig, this.side, this.x, this.z, this.rot); this.rig.drive(this.tgt, dt, rate); }
  strike(dt, m) {
    const o = this.foe, H = m.hits, i = this.done, h = H[Math.min(i, H.length - 1)], D = Math.abs(o.x - this.x), from = m.multi ? (i ? H[i - 1].t : h.t - .22) : m.cry ? h.t - (m.rt ? .3 : .16) : 0, max = m.step || 1.05;
    if (i < H.length && this.t >= from && this.t < h.t) { const left = Math.max(dt, h.t - this.t), w = GAME.state === 'fight' ? clamp(D - h.at, -.8, Math.max(0, max - this.moved)) : 0, v = w * dt / left; this.x += v * this.dir; this.moved += Math.max(0, v); }
    if (i < H.length && this.t >= h.t) { if (GAME.state === 'fight' && D <= h.at + .24 && !this.miss(o, m, h)) { this.done++; this.connect(o, m, h); } else if (this.t > h.end) { this.done++; if (this.done === H.length && !this.landed) AUDIO.s('swing', .7); } }
    if (m.heal && !this.healed && this.t > .45) { this.healed = 1; this.hp = Math.min(this.max, this.hp + m.heal); AUDIO.s('heal'); }
    if (m.sparks && this.t > m.sparks && this.struck !== this.uid) { this.struck = this.uid; const p = V3(this.x + this.dir * .45, .08, .1); sparks(p, 0, 26); FX.ring(p, .9, INKC, { life: .3, w: .12 }); AUDIO.s('clang'); FX.shake = Math.min(1, FX.shake + .25); }
    // a brush stroke follows the striking edge
    const blade = h.l === TIP || (h.l === OFF && this.rig.off), a = this.t > h.t - .1 && this.t < h.end + (blade ? .1 : .07); if (!a) { if (this.lastTip) { this.lastTip = null; this.sweep = 0; } return; } if (GAME.stop > 0) return;
    this.rig.at(h.l, _v1); const p = this.lastTip, R0 = FX.rib[this.side];
    if (p && this.lastL === h.l) {
      const v = _v2.subVectors(_v1, p); if (v.lengthSq() < 1e-6) return; const M = h.l === OFF ? this.rig.m2 : this.rig.m1, along = blade ? Math.abs(v.x * M.elements[4] + v.y * M.elements[5] + v.z * M.elements[6]) / v.length() : 1; if (!this.sweep) this.sweep = along < .8 ? 1 : 2; R0.c.setRGB ? 0 : R0.c.set(...(m.big || m.cry ? this.acc : INKC));
      if (this.sweep === 1) { const n = h.l === OFF ? this.rig.off : this.rig.len; FX.trail(this.side, V3(0, n * .45, 0).applyMatrix4(M), V3(0, n * 1.16, 0).applyMatrix4(M)); }
      else { const n = V3(-v.y, v.x, 0).normalize().multiplyScalar((blade ? .05 : .1) * clamp((this.t - h.t + .1) / .11, .06, 1)); FX.trail(this.side, V3().copy(_v1).sub(n), V3().copy(_v1).add(n)); }
    } else { R0.pts.length = 0; this.sweep = 0; } this.lastTip = _v1.clone(); this.lastL = h.l;
  }
  miss(o, m, h) { // reasons a strike in range does not land
    if (o.state === 'fly' && !o.trip && !m.grab && (o.jug || 0) < 2 && this.combo && o.t > .1 && o.t < o.flyT * .92 && !SIGN(m)) return false; if (o.state === 'fly' || o.state === 'lie' || o.state === 'rise') return true;
    if (o.state === 'evade' && o.t < o.S.ev) { if (o.dodged !== this.uid) { o.dodged = this.uid; o.counter = 1.3; o.stats.evade++; o.gain(12 * (o.S.swift || 1)); GAME.slow = calm ? .1 : .28; label('Evaded', o); AUDIO.s('phase'); } return true; }
    return false;
  }
  gain(v) { v *= 1 + .4 * has(this, 'spring'); this.ki = Math.min(100, this.ki + v); if (this.ki >= 100 && !this.full) { this.full = 1; if (!this.cpu) AUDIO.s('ready'); } if (this.ki < 100) this.full = 0; }
  connect(o, m, h) {
    const d = this.dir, p = this.rig.at(h.l, V3()), sig = !!m.cry; p.x = o.x - d * clamp((o.x - p.x) * d - .06, -.05, .42); p.y += (h.y - p.y) * .7; const dv = V3(d, .15, 0), win = (o.S.parry || .16) + .05 * has(o, 'eye'); if (m.grab) return DUEL.grabbed(this, o, m, h, p); if (DUEL.meet(this, o, m, h, p)) return;
    if (o.state === 'guard' || (o.state === 'push' && o.in.g)) {
      if (o.state === 'guard' && o.gT <= win && !sig) return this.parried(o, m, p);
      const c = h.d * this.S.dmg * Math.max(sig ? .3 : .12, this.S.chip || 0) * (this.S.chip ? .7 : 1); o.hp = Math.max(1, o.hp - c); sparks(p, d, m.big ? 22 : 13); o.bal -= (1 - .33 * has(o, 'root')) * h.d * (sig ? 1.7 : 2.1) * (o.S.steady || 1) * (m.big ? 1.25 : 1); o.gain(h.d * .5); this.gain(h.d * .5); this.landed = 1; DUEL.guarded(this, o);
      FX.spawn(2, p, { c: [.35, .33, .3], life: .14, s: .4, s1: .7 }); FX.ring(V3(o.x, 0, 0), .8, INKC, { life: .26, w: .12 }); AUDIO.s(o.S.shield ? 'thunk' : 'clang'); GAME.stop = .035;
      if (o.bal <= 0) { o.bal = 60; o.stagger(1.25); label('Guard broken', o, 1); AUDIO.s('deflect'); GAME.stop = .12; } else { o.go('push', o.C.re.push); } o.shove(d * (sig ? 6 : m.big ? 3.6 : 2), this); return;
    }
    let v = h.d * this.S.dmg * Math.pow(this.S.fade || .88, this.combo) * (o.S.armor || 1); if (o.S.vow && o.hp < o.max / 3) v *= o.S.vow; if (this.S.stop && o.state === 'atk' && !o.landed && h.l === TIP) { v *= this.S.stop; label('Met by the point', this); } const cnt = this.counter > 0; if (cnt) { v *= this.S.riposte || 1.3; this.counter = 0; label('Counter', this); }
    if (cnt && has(this, 'wind')) v *= 1.15; v = DUEL.blow(this, o, m, h, v, p); if (o.state === 'stun') v *= 1.1; this.landed = 1; this.combo++; this.comboT = .95; this.stats.combo = Math.max(this.stats.combo, this.combo); this.stats.hits++; o.hp -= v; this.gain(sig ? 0 : h.d * 1.25); o.gain(h.d * .85);
    const big = sig || m.big ? 2 : 1, lastHit = this.done >= m.hits.length; if (big > 1 && lastHit) { burst(p, dv, sig ? 1.9 : 1.2); FX.spawn(7, p, { c: RED, life: sig ? .36 : .26, s: .25, s1: sig ? 1.9 : 1.05, w: .13 }); } else burst(p, dv, .7);
    o.splat(big > 1 ? 3 : 1); o.st.flash = .28; AUDIO.s('hit', big); if (o.side === 0 && !o.cpu) AUDIO.s('hurt', .6); FX.shake = Math.min(1, FX.shake + (sig ? .75 : big > 1 ? .4 : .14)); GAME.stop = calm ? .03 : sig ? .16 : big > 1 ? .1 : .045; if (m.slow) o.slowT = m.slow; hudCombo(this);
    if (o.hp <= 0 && !DUEL.save(o)) { o.hp = 0; if (GAME.state === 'fight') knockout(this, o); o.launch(d, sig ? 1.1 : .8, 5.2); return; }
    if (o.state === 'fly') { const j = (o.jug || 0) + 1; o.launch(d, .34, 2.6); o.jug = j; return; }
    if (sig && lastHit) { o.launch(d, m.far ? .75 : .95, m.far ? 7 : 5); GAME.slow = calm ? .1 : .4; } else if (m.trip) { o.launch(d, .12, 1.2, 1); } else if (m.big && this.kind === 'K') { o.launch(d, .62, 2.3); if (this.cpu && Math.random() < DUEL.lv(this).chain * .5) this.plan = ['P']; }
    else { const armored = o.state === 'atk' && o.mv.cry && o.t < o.mv.hits[0].t; if (armored) { o.shove(d * .8, this); return; } o.go('hurt', o.C.re[h.zone]); o.stun = m.big ? .58 : m.multi ? .42 : .4; if (m.pull && Math.abs(o.x - this.x) > 1.3) { o.shove(-d * 4.5, this); label('Hooked', this); } else o.shove(d * (m.big ? 6.5 : m.multi ? 1.2 : 1.9), this); }
  }
  parried(o, m, p) { const d = this.dir;
    o.stats.parry++; if (has(o, 'eye')) o.hp = Math.min(o.max, o.hp + 5 * has(o, 'eye')); o.gain(16); o.counter = 1.4; o.gT = 9; AUDIO.s('clang', 1.4); sparks(p, d, 26); FX.spawn(7, p, { c: RED, life: .3, s: .2, s1: .95, w: .12 }); FX.ring(V3(o.x, 0, 0), 1.1, INKC, { life: .35, w: .13 }); GAME.stop = .1; GAME.slow = calm ? .1 : .42; FX.shake = Math.min(1, FX.shake + .2); label('Parried', o, 1); this.combo = 0;
    this.stagger(.95);
  }
  stagger(t) { this.go('stun', this.C.re.stun); this.stun = t; this.buf = null; }
  shove(v, by) { const e = GAME.half || 7; if (Math.abs(this.x + v * .12) > e) by.kv = -v * .9; this.kv = v; }
  launch(d, h, sp, trip) { this.jug = 0; this.go('fly', trip ? this.C.re.trip : this.C.re.fly); this.trip = trip; this.flyH = h; this.flyT = trip ? .4 : .5 + h * .16; this.kx = d * sp; this.kv = 0; this.buf = null; }
  splat(n) { for (let i = 0; i < n; i++) INKS.add(this.x - this.dir * (Math.random() * 1.5 - .3), (Math.random() - .5) * 2.2, .16 + Math.random() * Math.random() * .7); }
  cloth(dt) { const t = U.uT.value, B = this.body, bk = V3(-this.dir, 0, 0), sd = V3(0, 0, 1); for (const c of B.str) { const a = V3().copy(c.off).applyMatrix4(this.rig.bones[c.bone].matrixWorld); c.step(dt, a, bk, sd, t + this.side); } for (const [o, m] of B.arms) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; } }
}

/* ---------- computer ---------- */
function think(f, dt) {
  const L = DUEL.lv(f), o = f.foe, T = TASTE[f.id], far = f.C.P[0].at + .35, D = Math.abs(o.x - f.x), d = f.dir, R = Math.random; f.in.g = f.gHold > 0 ? 1 : 0; f.gHold = (f.gHold || 0) - dt;
  if (f.state === 'bind') return; if (f.think < .05 && DUEL.think(f, o, D, L)) return;
  if (o.state === 'atk' && o.uid !== f.seen) { // one roll of the dice for every attack that comes
    f.seen = o.uid; f.react = null; const m = o.mv, h = m.hits[0], r = R(), near = D < h.at + (m.step || 1.05) + .3; if (near && f.free() && m.grab) { if (r < .5 + L.parry) f.react = [r < .3 ? 'E' : 'P', .02 + R() * .1]; } else if (near && f.free()) { const p = f.S.parry ? 1.2 : 1; if (r < L.parry * p) f.react = ['g', h.t - (f.S.parry || .16) * .6]; else if (r < L.parry * p + L.guard) f.react = ['g', .03 + R() * .08]; else if (r < L.parry * p + L.guard + L.evade * (f.S.ev > .4 ? 1.6 : 1)) f.react = ['E', Math.max(.02, h.t - .14)]; }
  }
  if (f.react && o.state === 'atk') { if (o.t >= f.react[1]) { if (f.react[0] !== 'g') { f.gHold = 0; f.in.g = 0; f.press(f.react[0]); } else { f.gHold = Math.max(.3, o.mv.hits[o.mv.hits.length - 1].end - o.t + .16); f.in.g = 1; f.in.x = 0; } f.react = null; f.plan = []; } return; }
  if (f.plan.length && (f.free() || (f.state === 'atk' && f.landed && f.done >= f.mv.hits.length))) { if (R() < (f.free() ? 1 : L.chain)) f.press(f.plan.shift()); else f.plan = []; }
  if (f.state === 'atk' && f.done && !f.landed) f.plan = [];
  if (f.gHold > 0) { f.in.x = 0; return; } f.think -= dt; if (f.think > 0) { if (D < 1.1) f.in.x = -d; return; } f.think = L.think * (.6 + R() * .8); if (!f.free()) return;
  const down = o.state === 'fly' || o.state === 'lie', dazed = o.state === 'stun' || f.counter > 0, reach = f.C.P[0].at + .85;
  if (f.ki >= 100 && !down && o.state !== 'rise' && D < f.C.S.at + (f.C.S.step || 1) - .3 && (dazed || R() < .3 + L.chain * .3)) { f.plan = ['S']; f.in.x = 0; return; }
  if (down) { f.in.x = D > far + .5 ? d : D < 1.4 ? -d : 0; return; }
  if (D < reach + .2 && (dazed || R() > L.idle + T.wait * .45)) { f.in.x = 0; if (D < f.C.T.at + .7 && R() < L.grab * (o.in.g ? 1 : .22)) { f.plan = ['T']; return; } const k = R() < T.k; f.plan = D > reach - .3 || k ? (R() < .55 ? ['K', 'K'] : ['K']) : [['P', 'P', 'P'], ['P', 'P', 'K'], ['P', 'K', 'K'], ['P', 'P']][R() * 4 | 0]; if (f.ki >= 100 && R() < .5) f.plan.push('S'); return; }
  const want = far + (R() - .5) * .8 + (o.ki >= 100 ? .5 : 0); f.in.x = D > want + .3 ? d : D < want - .5 ? -d * .8 : R() < .4 ? 0 : (R() < .6 ? d : -d) * .7; if (D > far + 1.4) f.in.x = d;
}

/* ---------- ink on the floor, words in the sky ---------- */
const INKS = {
  N: 56, i: 0, init() {
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 2), 2); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = this.N;
    const m = new THREE.ShaderMaterial(Object.assign({ uniforms: U, defines: { WORLD: 0 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec4 iA; attribute vec2 iB; varying vec2 vQ; varying float vS, vG; uniform float uT; void main(){ vQ = position.xy; vS = iA.w; float t = uT - iB.x; vG = smoothstep(26., 18., t) * step(.001, iA.z); float s = iA.z * (.55 + .45 * smoothstep(0., .16, t)); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + position.x * s, .012, iA.y + position.y * s, 1.); }',
      fragmentShader: `${GL_COMMON}\nvarying vec2 vQ; varying float vS, vG; void main(){ float r = length(vQ), g = atan(vQ.y, vQ.x), n = n1(vec2(g * 3.2 + vS * 60., vS * 9.)), sp = pow(n1(vec2(g * 11. + vS * 40., 4.)), 3.); float m = smoothstep(.04, -.05, r - .22 - .32 * n - .42 * sp); vec2 q = vQ * 5. + vS * 30.; float dr = smoothstep(.72, .8, n1(q)) * smoothstep(.98, .5, r); m = max(m, dr); float a = m * vG * (.55 + .4 * n1(vQ * 4. + vS)); if (a < .02) discard; gl_FragColor = vec4(vec3(.03), a); }`
    }, FX_BLEND(INK))); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 2; GFX.worlds[INK].g.add(o);
  },
  add(x, z, s) { const i = this.i = (this.i + 1) % this.N; this.a.setXYZW(i, x, z, s, Math.random()); this.b.setXY(i, U.uT.value, 0); this.a.needsUpdate = this.b.needsUpdate = true; },
  clear() { this.a.array.fill(0); this.a.needsUpdate = true; }
};
const WORD = {
  init() {
    this.cv = document.createElement('canvas'); this.cv.width = 1536; this.cv.height = 768; this.tx = new THREE.CanvasTexture(this.cv); this.u = Object.assign({ tW: { value: this.tx }, uR: { value: 0 }, uF: { value: 0 }, uRed: { value: 0 } }, U);
    const m = new THREE.ShaderMaterial({ uniforms: this.u, defines: { WORLD: 0 }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${GL_COMMON}\nuniform sampler2D tW; uniform float uR, uF, uRed; varying vec2 vQ; void main(){ float a = texture2D(tW, vQ).a, d = n1(vec2(vQ.x * 70., vQ.y * 9.)) * .6 + n1(vQ * vec2(190., 40.)) * .4, w = vQ.x * .62 + (1. - vQ.y) * .38; if (a < .35 + .45 * smoothstep(.55, .95, d) || w + d * .12 > uR * 1.2 || d < uF * 1.15) discard; gl_FragColor = vec4(mix(vec3(.13), vec3(.55, .02, .01), uRed), 0.); }` });
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), m); this.o.visible = false; this.o.frustumCulled = false; GFX.worlds[INK].g.add(this.o); this.t = 9;
  },
  show(s, life = 1.4, red = 0) { const c = this.cv.getContext('2d'), ln = s.split('\n'); c.clearRect(0, 0, 1536, 768); let z = ln.length > 1 ? 330 : 560; c.textAlign = 'center'; c.textBaseline = 'middle'; const f = () => c.font = `${z}px Uncial,Georgia,serif`; f(); const w = Math.max(...ln.map(q => c.measureText(q).width)); if (w > 1480) { z *= 1480 / w; f(); } c.lineWidth = z * .03; c.lineJoin = 'round'; ln.forEach((q, i) => { const y = 400 + (i - (ln.length - 1) / 2) * z * 1.02; c.strokeText(q, 768, y); c.fillText(q, 768, y); }); this.tx.needsUpdate = true; this.t = 0; this.life = life; this.u.uRed.value = red; this.o.visible = true; },
  step(dt) { if (!this.o.visible) return; this.t += dt; this.u.uR.value = calm ? 1 : Math.min(1, this.t / .32); this.u.uF.value = clamp((this.t - this.life) / .5, 0, 1); if (this.t > this.life + .5) this.o.visible = false; const c = GFX.cam, z = -6.5, h = 2 * (c.position.z - z) * FOV * .74, w = h * c.aspect; const s = Math.min(w * .5, h * .95); this.o.scale.set(s, s, 1); this.o.position.set(c.position.x * .8 + cl.x * .2, c.position.y + h * .16, z); this.o.updateMatrix(); this.o.updateMatrixWorld(); }
};
let SCENE = []; const bare = v => SCENE.forEach((g, i) => g.forEach(m => m.visible = !v && i === GAME.ground));

/* ---------- flow ---------- */
const after = (t, f) => GAME.later.push([t, f]);
function signature(f, m) { WORD.show(f.S.cry, m.hits[m.hits.length - 1].t + .35, 0); if (!calm) bare(1); GAME.sig = f; GAME.sigT = m.hits[m.hits.length - 1].t + .32; AUDIO.s('phase'); AUDIO.s('ready'); document.body.classList.add('sig'); }
function endSig() { GAME.sig = null; if (GAME.state !== 'ko') bare(0); document.body.classList.remove('sig'); }
function knockout(w, l) {
  if (GAME.sig) endSig(); GAME.state = 'ko'; l.ko = 1; GAME.slow = calm ? .4 : 1.15; GAME.stop = .2; DUEL.ko(w, l); bare(1); WORD.show('VICIT', 2.6, 1); AUDIO.s('boom'); banner(w.S.name, 'has won the round', 1.7); finish(w);
}
function finish(w) {
  if (w) GAME.wins[w.side]++; if (GAME.clock <= 0) DUEL.hold = 0; put('w', GAME.wins.join(), v => { [0, 1].forEach(s => { $('w' + s).innerHTML = [1, 2].map(i => `<i class="${GAME.wins[s] >= i ? 'on' : ''}"></i>`).join(''); }); });
  after(1.5, () => { if (w) { w.go('pose', w.C.win); w.buf = null; } }); after(w ? 3 + DUEL.hold : 2, () => { bare(0); const over = (GAME.ladder && w) || GAME.wins[0] >= 2 || GAME.wins[1] >= 2; if (over) endMatch(w); else { if (w) GAME.round++; startRound(); } });
}
function startRound() {
  FX.clear(); GAME.later = []; GAME.clock = 60; GAME.slow = GAME.stop = 0; const x = innerHeight > innerWidth ? 1.6 : 2.5; F[0].reset(-x); F[1].reset(x); F.forEach(f => { f.go('pose', f.C.intro); f.rig.cur.set(f.C.intro.keys[0][1]); f.cpu = f.side || GAME.watch; if (!f.side && GAME.ladder) { if (f.keep) f.hp = f.shown = Math.min(f.max, f.keep); f.ki = f.keepKi; } }); DUEL.round(); GAME.state = 'intro'; screen(''); camSnap = 1; bare(0);
  GAME.ladder ? banner('Fight ' + (GAME.ladder.n + 1), GAME.ladder.boss ? 'Your own shadow' : F[1].S.name, 1.6) : banner('Round ' + 'III'.slice(0, GAME.round), GAME.round > 1 && !GAME.watch ? DUEL.tip() : `HIC ${F[0].S.word} ET ${F[1].S.word} PUGNANT`, 1.5); after(1.35, () => { F.forEach(f => f.go('idle')); }); after(1.75, () => { banner('Fight', '', .8); AUDIO.s('slam', .7); GAME.state = 'fight'; });
}
function startMatch() { AUDIO.start(); AUDIO.s('ui'); GAME.wins = [0, 0]; GAME.round = 1; F.forEach(f => { f.wear(GAME.pick[f.side]); f.ki = 0; f.full = 0; f.stats = { combo: 0, parry: 0, evade: 0, hits: 0 }; $('n' + f.side).textContent = f.S.name; $('g' + f.side).style.backgroundImage = `url(${CREST[f.id]})`; }); put('w', '0,0!', () => { $('w0').innerHTML = $('w1').innerHTML = '<i></i><i></i>'; }); INKS.clear(); movesList(); startRound(); }
function endMatch(w) { $('again').textContent = 'Rematch';
  if (GAME.ladder) return DUEL.result(w); if (w === F[0]) DUEL.won();
  GAME.state = 'end'; const me = F[0], won = w === me; F.forEach(f => { if (f.state !== 'lie') f.go('pose', f === w ? f.C.win : f.C.intro); }); AUDIO.s(won || GAME.watch ? 'win' : 'die'); $('etitle').textContent = GAME.watch ? w.S.name + ' wins' : won ? 'Victory' : 'Defeat'; $('esub').textContent = `${w.S.name} ${GAME.wins[w.side]}–${GAME.wins[1 - w.side]} ${w.foe.S.name}. From ${w.S.from}.`;
  const r = (n, k) => `<tr><td>${me.stats[k]}</td><th>${n}</th><td>${F[1].stats[k]}</td></tr>`; $('stats').innerHTML = r('Hits landed', 'hits') + r('Longest combo', 'combo') + r('Parries', 'parry') + r('Evades', 'evade'); $('next').style.display = GAME.watch ? 'none' : ''; screen('end');
}
function toSelect() { DUEL.end(); if (AUDIO.c) AUDIO.c.resume(); GAME.state = 'select'; GAME.later = []; GAME.slow = GAME.stop = 0; endSig(); WORD.o.visible = false; $('banner').classList.remove('go'); FX.clear(); FX.quad.instanceCount = 0; INKS.clear(); bare(0); screen('select'); dress(); camSnap = 1; }
function dress() { F.forEach(f => { if (f.id !== GAME.pick[f.side] || (f.side && (GAME.pick[0] === GAME.pick[1]) !== !!f.neg)) { f.neg = f.side && GAME.pick[0] === GAME.pick[1]; f.wear(GAME.pick[f.side]); } const x = selX(); if (GAME.state === 'select') f.reset(f.side ? x : -x); }); GAME.demo = .5; GAME.demoWho = GAME.tab; cards(); }
const selX = () => innerHeight > innerWidth ? 1 : 1.3;
function pick(id) { AUDIO.start(); AUDIO.s('ui'); GAME.pick[GAME.tab] = id; dress(); GAME.demo = .12; GAME.demoWho = GAME.tab; save(); }
function selectStep(dt) { // the two chosen fighters take turns showing what they can do
  GAME.demo -= dt; const f = F[GAME.demoWho]; if (GAME.demo < 0 && f.state === 'idle') { const n = GAME.demoN = ((GAME.demoN || 0) + 1) % 5, a = [['P', 0], ['P', 1], ['P', 2], ['K', 0], ['K', 1]][n]; f.moved = 0; const m = f.C[a[0]][a[1]]; f.mv = m; f.kind = a[0]; f.done = 0; f.landed = 0; f.go('atk', m); say(f, m.n); AUDIO.s('swing', .6); GAME.demo = m.d + (n === 4 ? 1.5 : .12); if (n === 4) GAME.demoWho = 1 - GAME.demoWho; }
  const x = selX(); F.forEach(q => { q.x += ((q.side ? x : -x) - q.x) * Math.min(1, dt * 7); });
}
function save() { try { localStorage.setItem('vellumiron', JSON.stringify([GAME.pick, GAME.level, GAME.ground])); } catch (e) { } }

function step(dt) {
  GAME.time += dt; for (const l of GAME.later) l[0] -= dt; const due = GAME.later.filter(l => l[0] <= 0); if (due.length) { GAME.later = GAME.later.filter(l => l[0] > 0); due.forEach(l => l[1]()); }
  if (GAME.sig && (GAME.sigT -= dt) < 0) endSig(); if (GAME.sig && GAME.sig.state !== 'atk') endSig();
  if (GAME.state === 'select') selectStep(dt);
  if (GAME.state === 'fight') { const u = F[0]; if (!u.cpu) { u.in.x = IN.x; u.in.g = IN.g; } F.forEach(f => { if (f.cpu) think(f, dt); }); if (!GAME.sig) GAME.clock -= dt; if (GAME.clock <= 0) { GAME.clock = 0; GAME.state = 'ko'; F.forEach(f => { if (f.free() || f.state === 'atk') f.go('idle'); }); const a = F[0].hp / F[0].max, b = F[1].hp / F[1].max; banner('Time', Math.abs(a - b) < .005 ? 'Even: the round is fought again' : '', 1.5); finish(Math.abs(a - b) < .005 ? null : a > b ? F[0] : F[1]); } }
  if (GAME.half === undefined || GAME.por !== (innerHeight > innerWidth)) { GAME.por = innerHeight > innerWidth; GAME.half = GAME.por ? 4.2 : 6.6; }
  F.forEach(f => f.update(dt)); DUEL.step(dt); keepApart(); F.forEach(f => { place(f.rig, f.side, f.x, f.z, f.rot); f.rig.solve(); f.cloth(dt); }); for (const l of FX.lights) l.c = GLOW; FX.update(dt, dt);
}
function keepApart() { const [a, b] = F, H = GAME.half, min = .8, down = q => q.state === 'lie' || q.state === 'fly' || q.state === 'rise'; a.x = clamp(a.x, -H, H); b.x = clamp(b.x, -H, H); const g = b.x - a.x, m = down(a) || down(b) ? 1 : min; if (g < m) { const c = (m - g) / 2; a.x -= c; b.x += c; if (a.x < -H) { b.x += -H - a.x; a.x = -H; } if (b.x > H) { a.x -= b.x - H; b.x = H; } } }
function tick(rdt) {
  if (GAME.state === 'pause' || GAME.state === 'load') return 0; U.uT.value += rdt; AUDIO.mix += ((GAME.state === 'fight' ? 1 : 0) - AUDIO.mix) * Math.min(1, rdt * 2); WORD.step(rdt); DUEL.real(rdt);
  if (GAME.stop > 0) { GAME.stop -= rdt; FX.shake = Math.max(0, FX.shake - rdt); return 0; } let k = 1; if (GAME.slow > 0) { GAME.slow -= rdt; k = GAME.slow > .15 ? .26 : .6; } AUDIO.slow = GAME.slow; AUDIO.sync(rdt); GAME.sl += ((GAME.slow > 0 ? 1 : 0) - GAME.sl) * Math.min(1, rdt * 10); const dt = Math.min(rdt * k, .034); step(dt); return dt;
}

/* ---------- camera and frame ---------- */
let camSnap = 1, fr = 0; const cp = V3(0, 1.3, 7), cl = V3(0, 1, 0), offset = (c, x, y) => c.setViewOffset(innerWidth, innerHeight, -x * innerWidth, y * innerHeight, innerWidth, innerHeight);
function camera(dt) {
  const c = GFX.cam, por = innerHeight > innerWidth, asp = innerWidth / innerHeight, [a, b] = F, mid = (a.x + b.x) / 2, D = b.x - a.x, T = V3(), L = V3(), t = U.uT.value, S = GAME.state; let ox = 0, oy = 0, k = 5;
  const fit = hw => Math.max(4.2, hw / (FOV * asp)), sway = calm ? 0 : 1; if (S === 'select' || (S === 'pause' && GAME.was === 'select')) { const z = por ? fit(1.75) : fit(3.5); T.set(Math.sin(t * .23) * .5 * sway, 1.35, z); L.set(0, .92, 0); oy = por ? .06 : .13; }
  else if (S === 'end') { const w = GAME.wins[0] > GAME.wins[1] ? a : b, s = w.dir; T.set(w.x + s * .9, 1.25, por ? 4.6 : 3.7); L.set(w.x, 1.05, 0); if (por) oy = .2; else ox = .22; k = 3; }
  else if (GAME.sig && !calm) { const f = GAME.sig, m = f.mv, wind = f.t < m.hits[0].t - .12; if (wind) { T.set(f.x + f.dir * (por ? .9 : 1.9), .72, por ? fit(1.4) : 3.1); L.set(f.x + f.dir * .5, 1.02, 0); } else { T.set(mid, .85, fit(D / 2 + (por ? 1.2 : 1.7))); L.set(mid, 1.05, 0); } k = wind ? 9 : 14; }
  else if (S === 'ko') { T.set(mid + Math.sin(t * .5) * .8 * sway, .8, fit(D / 2 + (por ? .75 : 1.5))); L.set(mid, .95, 0); k = 6; }
  else { const q = Math.sin(t * .19) * .1 * sway, z = fit(D / 2 + (por ? .75 : 1.6)); T.set(mid + Math.sin(q) * z, 1.32, Math.cos(q) * z); L.set(mid, por ? 1 : 1.12, 0); if (S === 'intro' && !calm) { T.z -= .7; T.y = .75; } }
  const e = camSnap ? 1 : 1 - Math.exp(-dt * k); camSnap = 0; cp.lerp(T, e); cl.lerp(L, e); GAME.ox = (GAME.ox || 0) + (ox - (GAME.ox || 0)) * e; GAME.oy = (GAME.oy || 0) + (oy - (GAME.oy || 0)) * e; c.clearViewOffset(); c.position.copy(cp); const s = FX.shake * FX.shake * .3 * (calm ? .3 : 1); c.position.x += Math.sin(t * 71) * s; c.position.y += Math.sin(t * 83 + 1) * s; c.up.set(Math.sin(t * 61) * s * .12, 1, 0); c.lookAt(cl); if (Math.abs(GAME.ox) + Math.abs(GAME.oy) > .001) offset(c, GAME.ox, GAME.oy); c.updateMatrixWorld(); GFX.focus.set(mid, 0, 0);
}
function draw(dt) { const P = GFX.P; fr++; P.uHurt.value = 0; P.uSlow.value = calm ? 0 : GAME.sl * .8; P.uZoom.value = calm ? 0 : clamp(GAME.stop * 7, 0, 1) + GAME.sl * .4; camera(dt || .016); BLAZE.screen(dt || .016, GAME.state === 'select'); GFX.frame([{ w: INK }]); }
const OD = Math.min(devicePixelRatio || 1, 1.5), shown = {}, put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
function overlay(dt) { const o = FX.ov, c = FX.ctx, w = Math.round(innerWidth * OD), h = Math.round(innerHeight * OD); if (o.width !== w || o.height !== h) { o.width = w; o.height = h; } c.clearRect(0, 0, w, h); FX.draw(dt); }
const headOf = f => f.rig.at(3, V3()).add(V3(0, .38, 0)), label = (s, f, big) => FX.text(s, headOf(f), { z: big ? 40 : 30, c: big ? '#b8261a' : '#fff', life: 1, big: 1 });
function say(f, n, red) { const e = $('m' + f.side), q = $('d' + f.side); for (const x of [e, q]) { x.textContent = n; x.classList.remove('go'); void x.offsetWidth; x.classList.toggle('red', !!red); x.classList.add('go'); } }
function banner(a, b, t) { const e = $('banner'); e.innerHTML = `<b>${a}</b>${b ? `<i>${b}</i>` : ''}`; e.classList.remove('go'); void e.offsetWidth; e.style.animationDuration = t + 's'; e.classList.add('go'); }
function hudCombo(f) { const e = $('c' + f.side); if (f.combo > 1) { e.innerHTML = `<b>${f.combo}</b> hits`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); } }
function hud() {
  F.forEach((f, i) => { if (f.hp === undefined) return; f.shown += (f.hp - f.shown) * (f.state === 'hurt' || f.state === 'fly' ? 0 : .08); put('h' + i, Math.round(f.hp / f.max * 200) / 2, v => { $('h' + i).style.width = v + '%'; }); put('b' + i, Math.round(f.shown / f.max * 200) / 2, v => { $('b' + i).style.width = v + '%'; }); put('k' + i, Math.round(f.ki), v => { $('k' + i).style.width = v + '%'; $('k' + i).parentNode.classList.toggle('full', v >= 100); if (!i) $('tsig').classList.toggle('full', v >= 100); }); put('l' + i, Math.round(f.bal), v => { const e = $('l' + i).parentNode; $('l' + i).style.width = v + '%'; e.classList.toggle('show', v < 99); e.classList.toggle('low', v < 35); }); });
  put('clk', Math.ceil(GAME.clock), v => $('clock').textContent = v);
}
let last = 0, acc = 0, cnt = 0, hold = 2.5, ups = 0, base = 16.7; const beat = [];
function learn(t) { if (GAME.state !== 'load') { const d = beat.slice(1).map((v, i) => v - beat[i]).sort((a, b) => a - b); if (d.length > 20) base = clamp(d[d.length >> 2], 16.7, 34); return; } beat.push(t); requestAnimationFrame(learn); }
function adapt(ms) { const set = v => { GFX.scale = clamp(v, .5, 1); GFX.resize(); draw(0); }; GAME.ms = ms; hold = 1.2; if (ms > base * 1.29 && GFX.scale > .5) set(GFX.scale * (ms > base * 1.9 ? .8 : .9)); else if (ms < base * 1.036 && GFX.scale < 1 && ups < 3) { ups++; hold = 4; set(GFX.scale + .1); } }
function frame(t) {
  requestAnimationFrame(frame); if (GAME.manual || GAME.state === 'load') { last = t; return; } const raw = clamp((t - last) / 1000, 0, .25); last = t; if (document.hidden) return; IN.poll(); const dt = tick(Math.min(raw, .05)); if (GAME.state !== 'pause') { draw(Math.min(raw, .05)); overlay(Math.min(raw, .05)); hud(); acc += raw; cnt++; if ((hold -= raw) < 0 && cnt > 45) { const ms = acc / cnt * 1000; acc = cnt = 0; adapt(ms); } }
}

/* ---------- input ---------- */
const IN = {
  x: 0, g: 0, k: {}, tx: 0, tg: 0, pad: {},
  poll() {
    const k = this.k, g = (...a) => a.some(q => k[q]) ? 1 : 0; let x = g('KeyD', 'ArrowRight') - g('KeyA', 'ArrowLeft') + this.tx, gd = g('KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight') || this.tg; const p = navigator.getGamepads ? [...navigator.getGamepads()].find(q => q && q.connected) : null;
    if (p) { if (Math.abs(p.axes[0]) > .25) x += p.axes[0]; if (p.buttons[14] && p.buttons[14].pressed) x--; if (p.buttons[15] && p.buttons[15].pressed) x++; const b = (i, f) => { const v = p.buttons[i] && p.buttons[i].pressed; if (v && !this.pad[i]) f(); this.pad[i] = v; }; if ([4, 6].some(i => p.buttons[i] && p.buttons[i].pressed)) gd = 1; b(2, () => GAME.state === 'gift' ? DUEL.take(0) : this.do('P')); b(3, () => this.do('K')); b(0, () => GAME.state === 'gift' ? DUEL.take(1) : GAME.state === 'select' ? startMatch() : this.do('E')); b(1, () => GAME.state === 'gift' ? DUEL.take(2) : this.do('E')); b(5, () => this.do('S')); b(7, () => this.do('S')); b(9, () => pause(GAME.state !== 'pause')); }
    this.x = clamp(x, -1, 1); this.g = gd ? 1 : 0;
  },
  do(a) { if (GAME.state === 'fight' && !F[0].cpu) F[0].press(a); }
};
function screen(n) { for (const s of ['load', 'select', 'pause', 'end', 'gift']) $(s).classList.toggle('on', s === n); document.body.classList.toggle('play', !n || n === 'pause'); document.body.classList.toggle('watch', GAME.watch); }
function pause(v) { const S = GAME.state; if (v && (S === 'fight' || S === 'intro' || S === 'ko')) { GAME.was = S; GAME.state = 'pause'; screen('pause'); if (AUDIO.c) AUDIO.c.suspend(); $('resume').focus({ preventScroll: true }); } else if (!v && S === 'pause') { GAME.state = GAME.was; screen(''); if (AUDIO.c) AUDIO.c.resume(); } }
function mute() { const v = AUDIO.toggle(); $('mute').textContent = $('mute2').textContent = v ? 'Sound on' : 'Sound off'; }
function movesList() { const S = F[0].S, row = (k, m) => `<tr><th>${k}</th><td>${m.n}</td></tr>`, k = touch ? ['Light', 'Heavy', 'Cry'] : ['J', 'K', 'L']; $('moves').innerHTML = `<caption>${F[0].S.name}</caption>` + S.P.map((m, i) => row(Array(i + 1).fill(k[0]).join(' '), m)).join('') + S.K.map((m, i) => row(Array(i + 1).fill(k[1]).join(' '), m)).join('') + row(k[2], S.S) + `<tr><th>${touch ? 'Guard + ' + k[0] : 'S + J'}</th><td>${DUEL.clip().n}, beats a guard</td></tr>`; $('trait').textContent = S.trait; }
function cards() {
  $('cards').querySelectorAll('button').forEach(b => { const i = b.dataset.id; b.classList.toggle('me', GAME.pick[0] === i); b.classList.toggle('ri', GAME.pick[1] === i); b.setAttribute('aria-pressed', GAME.pick[GAME.tab] === i); }); [0, 1].forEach(s => { const S = WARRIORS[GAME.pick[s]]; $('p' + s).innerHTML = `<small>${s ? 'Rival' : 'You'}</small><b>${S.name}</b><em>${S.tag}</em><p>${S.trait}</p><i>${S.from}</i>`; $('p' + s).classList.toggle('on', GAME.tab === s); $('p' + s).setAttribute('aria-pressed', GAME.tab === s); }); $('lv').querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === GAME.level); b.setAttribute('aria-pressed', i === GAME.level); }); $('ground').textContent = GROUNDS[GAME.ground];
}
function bind() {
  addEventListener('keydown', e => {
    if (e.repeat) return; const c = e.code, S = GAME.state, on = document.activeElement; IN.k[c] = 1; if (S === 'select') { const i = IDS.indexOf(GAME.pick[GAME.tab]); if (c === 'ArrowRight' || c === 'KeyD') pick(IDS[(i + 1) % IDS.length]); else if (c === 'ArrowLeft' || c === 'KeyA') pick(IDS[(i + IDS.length - 1) % IDS.length]); else if (/^(ArrowUp|ArrowDown|KeyW|KeyS)$/.test(c)) { GAME.tab = 1 - GAME.tab; cards(); } else if (/^Digit[1-8]$/.test(c)) pick(IDS[+c[5] - 1]); else if (c === 'Enter' && (!on || on.tagName !== 'BUTTON' && on.tagName !== 'A')) startMatch(); else if (c === 'KeyM') mute(); if (/^Arrow/.test(c)) e.preventDefault(); return; }
    if (/^(Arrow|Space)/.test(c) && S !== 'end' && S !== 'pause') e.preventDefault(); if (c === 'KeyJ' || c === 'KeyZ') IN.do('P'); else if (c === 'KeyK' || c === 'KeyX') IN.do('K'); else if (c === 'KeyL' || c === 'KeyF' || c === 'KeyC') IN.do('S'); else if (c === 'KeyH') IN.do('T'); else if (c === 'Space') IN.do('E'); else if (c === 'Escape' || c === 'KeyP') pause(S !== 'pause'); else if (c === 'KeyM') mute();
  });
  addEventListener('keyup', e => { IN.k[e.code] = 0; }); addEventListener('blur', () => { IN.k = {}; if (!GAME.manual) pause(true); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', () => { GFX.resize(); camSnap = 1; if (GAME.state === 'pause') draw(0); });
  IDS.forEach((id, i) => { const S = WARRIORS[id], b = document.createElement('button'); b.dataset.id = id; b.innerHTML = `<b style="background-image:url(${CREST[id]})"></b><span>${S.name}</span>`; b.onclick = () => { pick(id); b.blur(); }; $('cards').append(b); });
  LEVEL.forEach((l, i) => { const b = document.createElement('button'); b.textContent = l.n; b.onclick = () => { GAME.level = i; save(); cards(); b.blur(); }; $('lv').append(b); }); [0, 1].forEach(s => { $('p' + s).onclick = () => { GAME.tab = s; cards(); $('p' + s).blur(); }; });
  const st = $('stick'), kn = $('knob'); let id = null, ox = 0; const mv = e => { const x = clamp((e.clientX - ox) / 42, -1, 1); IN.tx = Math.abs(x) < .22 ? 0 : Math.sign(x) * Math.min(1, Math.abs(x) * 1.25); kn.style.transform = `translateX(${x * 34}px)`; }, end = e => { if (e.pointerId === id) { id = null; IN.tx = 0; kn.style.transform = ''; st.style.left = st.style.top = ''; } };
  $('zone').addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; ox = e.clientX; st.style.left = ox - 60 + 'px'; st.style.top = e.clientY - 34 + 'px'; mv(e); }); addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  for (const [i, a] of [['tp', 'P'], ['tk', 'K'], ['te', 'E'], ['tsig', 'S']]) $(i).addEventListener('pointerdown', e => { e.preventDefault(); IN.do(a); }); const gd = $('tg'); gd.addEventListener('pointerdown', e => { e.preventDefault(); IN.tg = 1; gd.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) gd.addEventListener(n, () => { IN.tg = 0; });
  $('fight').onclick = () => { GAME.ladder = null; GAME.watch = false; startMatch(); }; $('ground').onclick = () => { GAME.ground = (GAME.ground + 1) % GROUNDS.length; AUDIO.start(); AUDIO.s('ui'); save(); cards(); bare(0); $('ground').blur(); }; $('watch').onclick = () => { GAME.ladder = null; GAME.watch = true; startMatch(); }; $('resume').onclick = () => pause(false); $('quit').onclick = $('change').onclick = toSelect; $('again').onclick = () => GAME.ladder ? DUEL.start() : startMatch(); $('next').onclick = () => { GAME.pick[1] = IDS[(IDS.indexOf(GAME.pick[1]) + 1) % IDS.length]; save(); startMatch(); }; $('pbtn').onclick = () => pause(true); $('mute').onclick = $('mute2').onclick = mute;
}

/* ---------- boot ---------- */
(async () => {
  const L = (s, v) => { $('lt').textContent = s; $('lb').style.width = v * 100 + '%'; }, rest = () => new Promise(r => setTimeout(r, 0));
  try {
    try { const s = JSON.parse(localStorage.getItem('vellumiron')); if (s && WARRIORS[s[0][0]] && WARRIORS[s[0][1]]) { GAME.pick = s[0]; GAME.level = clamp(s[1] | 0, 0, 2); GAME.ground = clamp(s[2] | 0, 0, GROUNDS.length - 1); } } catch (e) { }
    L('Scraping the vellum', .04); requestAnimationFrame(learn); await rest(); GFX.scale = touch ? .7 : .8; GFX.init($('c')); IDS.forEach(id => { CREST[id] = crest(id); }); bind(); SCENE = buildGrounds(); L('Forging the mail', .1);
    await sculptAll(IDS.map(t => ({ k: 'war', t })), (j, r, p) => { GEOS[j.t] = toGeo(r); L('Arming the ' + WARRIORS[j.t].name, .1 + p * .75); }); IDS.forEach(compile); FX.init($('ov')); FX.rib.forEach(r => r.life = .26); INKS.init(); WORD.init(); L('Laying the gold leaf', .9); await Promise.all([document.fonts.load('40px Uncial', 'V'), document.fonts.load('20px Almendra', 'a')]).catch(() => { });
    F.push(new Fighter(0), new Fighter(1)); F.forEach(f => { f.neg = f.side && GAME.pick[0] === GAME.pick[1]; f.ki = 0; f.stats = {}; f.wear(GAME.pick[f.side]); f.reset(f.side ? 1.75 : -1.75); }); FX.FONT[0] = 'Uncial,Georgia,serif'; friezes();
    FX.spawn(0, V3(0, 1, 0), { life: 9 }); FX.trail(0, V3(0, 1, 0), V3(0, 2, 0)); FX.trail(0, V3(1, 1, 0), V3(1, 2, 0)); WORD.show('HIC', 1); DUEL.init(); GAME.state = 'select'; step(.001); WORD.step(.4); draw(.016); GFX.R.getContext().finish(); toSelect(); last = performance.now(); requestAnimationFrame(frame);
  } catch (e) { console.error(e); L('This game needs WebGL 2 with hardware acceleration turned on.', 1); }
})();
window.__iron = { G: GAME, F, GFX, FX, IN, CLIPS, IDS, WORD, INKS, startMatch, toSelect, dress, pick, pause, sim(s, f) { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { if (f) f(); tick(1 / 60); } }, draw(snap) { if (snap) camSnap = 1; draw(.016); overlay(.016); hud(); } };
