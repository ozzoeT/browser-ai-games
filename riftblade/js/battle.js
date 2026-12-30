'use strict';
// VELLUM & IRON, THE CAMPAIGN: men on a field. Movement, blows, shields, arrows and the shapes a company fights in.
const LV = [{ n: 'Calm', cap: 1, dmg: .55, wind: .24, hp: .8, cd: 1.5 }, { n: 'Fierce', cap: 2, dmg: 1, wind: .1, hp: 1, cd: 1 }, { n: 'Master', cap: 3, dmg: 1.35, wind: .02, hp: 1.12, cd: .75 }];
const MEN = [], ARR = [], VOL = [], BANDS = []; let hero = null, COMP = null, NUM = 0;
const fwd = (y, o = V3()) => o.set(Math.sin(y), 0, Math.cos(y)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const ahead = (m, p) => Math.cos(angd(m.yaw, yawTo(m, p))), up = m => m.hp > 0 && m.state !== 'gone', foes = m => MEN.filter(o => o.team !== m.team && up(o));
const down = m => m.state === 'fly' || m.state === 'lie' || m.state === 'rise' || m.state === 'sink';
const ARC = { side: 1.3, back: 1.3, low: 1.25, down: .6, up: .65, thrust: .42, bash: .8, kick: .45, butt: .5, left: .5 };
const _tp = new Float32Array(PN), _bz = V3(), _sd = V3();
const say = (s, m, o = {}) => FX.text(s, m.rig.at(3, V3()).add(V3(0, .42, 0)), Object.assign({ z: 30, life: 1, big: 1 }, o));
const near = (m, r = 26) => { const c = GFX.cam.position; return Math.hypot(m.x - c.x, m.z - c.z) < r; };
const snd = (m, k, a = 1) => { const d = dist(m, hero); if (d < 16) AUDIO.s(k, a * clamp(1.15 - d / 16, .12, 1)); };

class Man {
  constructor(team, aid, role, x, z, yaw = 0) {
    const A = ARMIES[aid], R = RANK[role], b = makeBody(aid, role), L = LV[GAME.level]; Object.assign(this, { n: NUM++, team, aid, role, A, R, b, rig: b.rig, S: STYLE[b.style], C: CLIPS[b.style][0], x, z, y: FL.H(x, z), yaw, face: yaw, vx: 0, vz: 0, wx: 0, wz: 0, kx: 0, kz: 0, state: 'idle', t: 0, clock: Math.random() * 9, tgt: new Float32Array(PN), rot: [0, 0, 0, 0], gd: 0, gT: 9, cd: .5 + Math.random() * R.wait, tok: 0, n_: 0, bal: 100, ki: 0, sink: 0, th: Math.random() * .4, side: Math.random() < .5 ? -1 : 1, ang: Math.random() * TAU, order: null });
    this.max = this.hp = role === 'hero' ? 100 : R.hp * (team ? L.hp : 1); b.armed = b.shield = b.nock = 1; b.vis = null; b.st.dis = b.wst.dis = 0; b.st.flash = 0; b.st.id = b.wst.id = Math.random(); this.rig.sc = R.sc || 1; this.rig.cur.set(this.C.carry); this.rig.phase = Math.random() * 6; this.shields = !!this.S.shield; MEN.push(this); this.seat(); this.rig.solve(); b.show(1); b.arms();
  }
  go(s, clip) { this.state = s; this.t = 0; this.clip = clip || null; }
  free() { return this.state === 'idle'; }
  get locked() { return this.band && this.band.shut && this.inn && this.state === 'idle'; }
  seat() { const T = this.rot, r = this.rig, P = PIV * r.sc; r.tilt = T[0]; r.roll = T[1]; r.yaw = this.yaw + T[2]; _q1.setFromEuler(_e1.set(r.tilt, r.yaw, r.roll)); _v2.set(0, P, 0).applyQuaternion(_q1); r.pos.set(this.x - _v2.x, this.y + P + T[3] - _v2.y, this.z - _v2.z); }
  turn(to, dt, v = 9) { const d = angd(this.yaw, to); this.yaw += clamp(d, -v * dt, v * dt) * (Math.abs(d) < .3 ? .6 : 1); }

  /* ---- one step ---- */
  update(dt) {
    const T = this.tgt, C = this.C, sc = this.rig.sc; this.t += dt; this.clock += dt; this.cd -= dt; this.gT += dt; this.b.st.flash = Math.max(0, this.b.st.flash - dt * 6); if (!this.gd) this.bal = Math.min(100, this.bal + dt * 18); if (this.cnt > 0) this.cnt -= dt; 
    let rate = 14, hold = null, m = this.clip;
    if (this.state === 'idle') {
      if (this.dg > 0) { this.dg -= dt; const c = .26, q = .966 * this.dgs, x = this.wx, z = this.wz; this.wx = x * c - z * q; this.wz = z * c + x * q; } const k = 1 - Math.exp(-dt * (this.role === 'hero' ? 12 : 8)); this.vx += (this.wx - this.vx) * k; this.vz += (this.wz - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.turn(this.face, dt, this.role === 'hero' ? 13 : 7);
      const v = Math.hypot(this.vx, this.vz), s = Math.sin(this.yaw), c = Math.cos(this.yaw), B = this.locked ? this.roof ? C.roof : C.wall : this.gd ? C.guard.keys[0][1] : this.cow ? C.cower : (this.car = v > (this.car ? 2.5 : 3.2)) || !this.hot ? C.carry : null; if (B) _tp.set(B); else sampleClip(_tp, C.idle, this.clock % C.idle.len);
      const X = this.rx === undefined ? this.vx : this.rx, Z = this.rz === undefined ? this.vz : this.rz; this.rig.loco(T, _tp, (X * c - Z * s) / sc, (X * s + Z * c) / sc, dt); this.rig.brace = this.gd || this.locked; if (this.rig.brace) rate = 24;
    } else {
      this.vx *= Math.exp(-dt * 10); this.vz *= Math.exp(-dt * 10);
      if (this.state === 'atk') { const h0 = m.hits[0]; this.at += dt * (this.at < h0.t ? this.wr : 1); if (this.mark && this.at < h0.t * .75) this.turn(yawTo(this, this.mark), dt, this.role === 'hero' ? 22 : 8); sampleClip(T, m, this.at); rate = this.wr < .9 && this.at < h0.t * .8 ? 26 : 58; hold = track(m.rt, this.at); this.strike(dt, m); if (this.state === 'atk' && this.at > m.d) { this.rest(); this.go('idle'); } }
      else if (this.state === 'shoot') { sampleClip(T, m, this.t); rate = 30; if (this.mark && this.t < 1) this.turn(yawTo(this, this.mark), dt, 6); this.b.nock = this.t < 1.18 || this.t > 1.5 ? 1 : 0; if (this.t >= 1.18 && !this.done) { this.done = 1; loose(this); } if (this.t > m.len) { this.b.nock = 1; this.rest(); this.go('idle'); } }
      else if (this.state === 'evade') { const u = this.t / m.d; sampleClip(T, m, this.t); rate = 40; hold = track(m.rt, this.t); if (u < .72) { this.x += this.ex * dt * 2.7 / (m.d * .72); this.z += this.ez * dt * 2.7 / (m.d * .72); } if (u > 1) this.go('idle'); }
      else if (this.state === 'hurt') { sampleClip(T, m, this.t * m.len / this.stun); rate = this.t < .06 ? 60 : 22; if (this.t > this.stun) this.go('idle'); }
      else if (this.state === 'stun') { sampleClip(T, m, Math.min(1, this.t / this.stun) * m.len); rate = 14; if (this.t > this.stun) this.go('idle'); }
      else if (this.state === 'push') { sampleClip(T, m, this.t); rate = 30; if (this.t > m.len) this.go('idle'); }
      else if (this.state === 'pose') { T.set(m.keys[0][1]); T[1] += Math.sin(this.clock * 2.2) * .006; rate = 7; if (this.t > (this.hold || 1)) this.go('idle'); }
      else if (this.state === 'fly') { const L = this.flyT, u = Math.min(1, this.t / L), e = u * u * (3 - 2 * u); sampleClip(T, m, this.t * m.len / L); rate = 24; hold = [-1.5 * e, .25 * Math.sin(u * 3), 0, (-.8 * u * u + 4 * this.flyH * u * (1 - u)) * sc]; this.x += this.fx * dt; this.z += this.fz * dt; if (this.over()) return this.plunge(); if (u >= 1) { this.go('lie', C.re.lie); const p = V3(this.x, 0, this.z); FX.dust(p, near(this) ? 8 : 2, .6, 3); this.splat(2); snd(this, 'slam', .45); this.kx = this.fx * .4; this.kz = this.fz * .4; if (this.role === 'champ' || this.role === 'captain' || this === hero) FX.shake = Math.min(1, FX.shake + .3); } }
      else if (this.state === 'lie') { T.set(m.keys[0][1]); rate = 20; const b = this.t < .22 ? Math.sin(this.t / .22 * Math.PI) * .12 : 0; hold = [-1.5, 0, 0, (-.82 + b) * sc]; if (this.hp > 0) { if (this.t > (this === hero ? .35 : .8)) this.go('rise', C.re.rise); } else if (this.t > (this === hero ? 99 : 3.2)) { this.sink += dt * .8; this.b.st.dis = this.b.wst.dis = Math.min(1.2, this.sink); if (this.sink > 1.15) return this.leave(); } }
      else if (this.state === 'rise') { sampleClip(T, m, this.t); rate = 20; const u = Math.min(1, this.t / .5), e = u * u * (3 - 2 * u); hold = [-1.5 * (1 - e), 0, 0, -.82 * sc * (1 - e)]; if (this.t > m.len) this.go('idle'); }
      else if (this.state === 'sink') { this.fall += 12 * dt; this.y -= this.fall * dt; this.x += this.fx * dt; hold = this.rot; hold[0] -= dt * 2; if (this.y < FL.level - .3 && !this.wet) { this.wet = 1; const p = V3(this.x, FL.level, this.z); for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, q = Math.random() * 2; FX.spawn(1, p, { v: V3(Math.cos(a) * q, 3 + Math.random() * 4, Math.sin(a) * q), c: i % 3 ? BLUE : PALE, life: .7, s: .1, s1: .3, g: 10 }); } FX.spawn(3, V3(p.x, p.y + .05, p.z), { c: PALE, life: .9, s: .3, s1: 2.6, w: .12 }); snd(this, 'whoof', 1); } if (this.y < FL.level - 2.4) return this.leave(); }
    }
    if (this.kx || this.kz) { const e = Math.exp(-dt * 7); this.x += this.kx * dt; this.z += this.kz * dt; this.kx *= e; this.kz *= e; if (Math.abs(this.kx) + Math.abs(this.kz) < .05) this.kx = this.kz = 0; if (this !== hero && this.over()) return this.plunge(); }
    if (this.state !== 'fly' && this.state !== 'sink') { if (FL.fix(this, .34) && this.state === 'idle') this.stuck = (this.stuck || 0) + dt; else this.stuck = Math.max(0, (this.stuck || 0) - dt * 2); if (this.stuck > .3 && this !== hero && !this.locked && !(this.dg > 0) && Math.hypot(this.wx, this.wz) > 1) { this.dgs = this.dgs ? -this.dgs : this.side; this.dg = .6 + Math.random() * .9; this.stuck = 0; } } if (this.state !== 'sink') this.y += (FL.H(this.x, this.z) - this.y) * Math.min(1, dt * 16);
    const jx = this.x - this.lx, jz = this.z - this.lz, far = !(Math.hypot(jx, jz) < 12 * dt) || dt <= 0; this.rx = far ? undefined : jx / dt; this.rz = far ? undefined : jz / dt; this.lx = this.x; this.lz = this.z; // feet walk the ground really covered: a man held up by a wall or a comrade does not run on the spot
    if (hold) this.rot = hold.slice(); else { const k = Math.exp(-dt * 16); for (let i = 0; i < 4; i++) { if (i < 3) this.rot[i] = angd(0, this.rot[i]); this.rot[i] *= k; } }
    // far men are drawn at half the rhythm
    const c = GFX.cam.position, D = Math.hypot(this.x - c.x, this.z - c.z); this.D = D; this.skip = (this.skip || 0) + dt; this.seat(); if (D > 24 && (GAME.fr + this.n) % 2 && this.state !== 'fly') return; this.rig.far = D > 14; this.rig.drive(T, this.skip, rate); this.skip = 0;
    this.b.show(this === hero ? 0 : GAME.lowfx ? D < 3.4 ? 0 : D < 10 ? 1 : 2 : D < 7 ? 0 : D < 17 ? 1 : 2); this.b.arms(); if (this.str) this.cloth(dt);
  }
  over() { const D = FL.deck; return D && Math.abs(this.z) < D.z - .3 && Math.abs(this.x) > D.x + .05 && Math.abs(this.x) < D.x + 3 && (this.state === 'fly' || FL.gap(this.z + Math.sign(this.x))); }
  plunge() { if (this === hero) { this.x = clamp(this.x, -2, 2); return; } this.go('sink'); this.fall = -1.5; this.fx = Math.sign(this.x) * 2; if (this.hp > 0) { this.hp = 0; EV.fell(this, this.by || hero, 'river'); } }
  leave() { this.state = 'gone'; if (this.std) this.std.visible = false; CROWD.give(this.b); const i = MEN.indexOf(this); if (i >= 0) MEN.splice(i, 1); if (this.str) this.str.forEach(c => c.mesh.visible = false); }
  rest() { this.tok = 0; this.cd = this.R.wait ? this.R.wait * (.7 + Math.random() * .7) * (this.team ? LV[GAME.level].cd : 1.25) : 0; }
  splat(n) { if (!near(this, 18)) return; for (let i = 0; i < n; i++) { const x = this.x + (Math.random() - .5) * 2, z = this.z + (Math.random() - .5) * 2; if (!FL.deck || Math.abs(z) > 10 || Math.abs(x) < FL.deck.x - .3) INKS.add(x, z, .16 + Math.random() * Math.random() * .6, FL.H(x, z)); } }

  /* ---- striking ---- */
  attack(m, o, x = {}) {
    if (!m) return; this.mv = m; this.at = 0; this.done = 0; this.landed = 0; this.moved = 0; this.mark = o || null; this.gd = 0; this.uid = (this.uid || 0) + 1; this.unb = !!x.unb; this.pow = x.pow || 1; this.hot = 3; const h = m.hits[0].t, ex = this.role === 'hero' || x.quick ? 0 : this.R.wind + LV[GAME.level].wind * (this.team ? 1 : 0); this.wr = h / (h + ex); this.go('atk', m); if (this.rb !== undefined) { FX.rib[this.rb].pts.length = 0; this.lastTip = null; }
    if (this.team && o === hero && near(this)) AUDIO.s('warn', this.unb ? 1 : .5);
  }
  strike(dt, m) {
    const H = m.hits, i = this.done, h = H[Math.min(i, H.length - 1)], o = this.mark, me = this === hero, sc = this.rig.sc, max = (m.step || 1) * (me ? 1.9 : 1.25), a = this.at;
    if (i < H.length && a < h.t && a >= (i ? H[i - 1].t : 0)) { // step in, so that the blow lands where it was measured
      const left = Math.max(dt, (h.t - a) / this.wr); let w = 0; if (o && up(o) && !down(o)) w = clamp(dist(this, o) - h.at * sc - .02, -.5, Math.max(0, max - this.moved)); else if (me) w = Math.max(0, .45 - this.moved); if (this.band && this.band.shut) w = Math.min(w, .25); const s = clamp(w * dt / left, -.12, .2); this.x += Math.sin(this.yaw) * s; this.z += Math.cos(this.yaw) * s; this.moved += Math.max(0, s);
    }
    if (i < H.length && a >= h.t) {
      const arc = m.cry && me ? 1.7 : ARC[h.pa] || .6, wide = arc > 1, R = h.at * sc + (wide ? .62 : .42), list = foes(this).filter(q => !(down(q) && !(q.state === 'fly' && me && q.t > .1 && q.t < .32)) && dist(this, q) < R && Math.abs(angd(this.yaw, yawTo(this, q))) < arc && Math.abs(q.y - this.y) < 1.2).sort((p, q) => (q === o) - (p === o) || dist(this, p) - dist(this, q)).slice(0, me ? wide ? 4 : m.big ? 2 : 1 : this.role === 'champ' && wide ? 2 : 1);
      if (list.length || a > h.end) { this.done++; if (list.length) list.forEach((q, j) => this.connect(q, m, h, j)); else if (this.done === H.length && !this.landed) snd(this, 'swing', .6); }
    }
    if (me && m.cry && !this.cried && a > .2) { this.cried = 1; EV.cry(); }
    if (this.rb === undefined || GAME.stop > 0) return; // the brush stroke of the blade, for the hero and whoever attacks him
    const blade = h.l === TIP || (h.l === OFF && this.rig.off), on = a > h.t - .1 && a < h.end + (blade ? .1 : .07); if (!on) { this.lastTip = null; this.sw = 0; return; } this.rig.at(h.l, _v1); const p = this.lastTip, R0 = FX.rib[this.rb];
    if (p) { const v = _v2.subVectors(_v1, p); if (v.lengthSq() < 1e-6) return; const M = h.l === OFF ? this.rig.m2 : this.rig.m1, al = blade ? Math.abs(v.x * M.elements[4] + v.y * M.elements[5] + v.z * M.elements[6]) / v.length() : 1; if (!this.sw) this.sw = al < .8 ? 1 : 2; R0.c.set(...(m.big || m.cry ? this.acc : INKC)); if (this.sw === 1) { const n = h.l === OFF ? this.rig.off : this.rig.len; FX.trail(this.rb, V3(0, n * .45, 0).applyMatrix4(M), V3(0, n * 1.16, 0).applyMatrix4(M)); } else { const n = V3(0, 1, 0).multiplyScalar((blade ? .05 : .1) * clamp((a - h.t + .1) / .11, .06, 1)); FX.trail(this.rb, V3().copy(_v1).sub(n), V3().copy(_v1).add(n)); } } this.lastTip = _v1.clone();
  }
  connect(o, m, h, j) {
    const me = this === hero, d = V3(o.x - this.x, 0, o.z - this.z).normalize(), p = V3(o.x - d.x * .3, o.y + clamp(h.y || 1.1, .6, 1.55) * o.rig.sc, o.z - d.z * .3); let v = me ? h.d * this.S.dmg * 1.5 * this.pow * GAME.boon('edge') : this.R.dmg * this.pow * (m.multi ? .6 : 1); if (this.team) v *= LV[GAME.level].dmg * (o === hero ? .8 : 1); else if (!me) v *= .42 * (COMP.fury > 0 ? 1.8 : 1); if (j) v *= .7;
    this.landed = 1; o.take(this, v, { p, d, big: m.big || !!m.cry, pa: h.pa, zone: h.zone, unb: this.unb || !!m.cry, last: this.done >= m.hits.length, heave: m.n === 'Heave', cry: !!m.cry });
  }
  // Someone's blow arrives. x: p where, d which way, big, pa path, unb cannot be blocked, arrow, charge.
  take(by, v, x) {
    const me = this === hero, bm = by === hero, front = ahead(this, by) > .25, D = x.d, st = this.state; this.hot = 4; this.by = by; if (st === 'gone' || this.hp <= 0) return 0;
    if (st === 'evade' && this.t < (this.S.ev || .3) + .06) { if (me && this.dodged !== by.uid + by.n * 1e4 && !x.arrow) { this.dodged = by.uid + by.n * 1e4; this.cnt = 1.5; EV.gain(14); GAME.slow = calm ? .08 : .3; say('Evaded', this); AUDIO.s('phase'); } return 0; }
    if (this.unaware && bm) { this.unaware = 0; v = 999; x.big = 1; EV.style('From the shadows', 2, this); }
    const lock = this.locked && front, shut = (this.gd && this.state === 'idle' || lock || (this.state === 'push' && this.gdw)) && front && !x.charge;
    if (shut) {
      const stop = !x.unb && !(x.heave && !lock) && !(bm && x.pa === 'bash' && !lock) && !(bm && x.big && !lock && this.team);
      if (me && this.gd && this.gT < (this.S.parry || .19) + .03 + (GAME.boon('eye') - 1) * .1 && !x.unb && !x.arrow) { this.parry(by, x); return 0; }
      if (stop) {
        sparks(x.p, 0, bm || me ? 13 : 4); snd(this, this.S.shield ? 'thunk' : 'clang', bm || me ? 1 : .5); if (bm) { GAME.stop = .03; GAME.shown = this; EV.gain(2); }
        if (lock) { this.band.hurt(x.big ? .05 : .025); if (this.band === COMP && me) EV.style('Held by the line', 0); } else { this.bal -= v * (x.big ? 2 : 1.6) * (me ? .9 * (this.S.steady || 1) : 1.6); if (this.bal <= 0) { this.bal = 60; this.stagger(me ? .9 : 1.3); say('Guard broken', this, { c: me ? '#b8261a' : '#fff' }); AUDIO.s('deflect'); return 0; } this.gdw = this.gd; this.go('push', this.C.re.push); } if (!lock) this.shove(D, x.big ? 3 : 1.6); return 0;
      }
      if (lock) { this.band.hurt(bm && x.pa === 'bash' ? .28 : x.unb ? .22 : .16); v *= .45; } else { this.gd = 0; this.gHold = 0; v *= x.unb ? .7 : .4; if (this.team) { this.stagger(1.15); this.shove(D, 3.4); this.hp -= v; burst(x.p, D, .7); snd(this, 'hit', 1); say('Guard opened', this); GAME.shown = this; if (this.hp <= 0) return this.fall(by, x); return 1; } }
    }
    v *= this.R.armor || 1; if (me) { v *= this.S.armor || 1; if (this.S.vow && this.hp < this.max / 3) v *= this.S.vow; if (COMP.go) v *= .5; if (GAME.god) v = 0; } if (this.state === 'stun') v *= bm ? 1.5 : 1.2; if (bm && hero.cnt > 0) { v *= hero.S.riposte || 1.4; hero.cnt = 0; EV.style('Counter', 1, this); } if (!front && !me && bm && !x.arrow) v *= 1.25; if (this.cow) v *= 2;
    this.hp -= v; this.b.st.flash = bm || me ? .3 : .15; const big = x.big ? 1 : 0; if (near(this, 20)) burst(x.p, V3(D.x, .15, D.z), (bm || me ? .7 : .3) + big * .4); if (bm) { FX.shake = Math.min(1, FX.shake + (big ? .35 : .12)); GAME.stop = calm ? .025 : big ? .085 : .042; EV.hit(this, v, x); } snd(this, 'hit', big + 1); if (me) { EV.wound(v, by, x); AUDIO.s('hurt', .7); FX.shake = Math.min(1, FX.shake + .25 + big * .2); GAME.stop = .04; }
    if (this.hp <= 0) return this.fall(by, x);
    if (x.arrow) { if (!this.R.poise && st === 'idle') { this.go('hurt', this.C.re.body); this.stun = .3; } return 1; } if (this.band && this.band !== COMP && !front) this.band.hurt(.12);
    const tough = this.R.poise && !x.heave && !x.charge && !(x.cry && x.last) && this.state !== 'stun' && !(big && this.state !== 'atk'); if (tough) { this.shove(D, .8); return 1; } if (me && COMP.go) return 1;
    if (x.charge || (x.cry && x.last) || (big && bm && x.last && !this.R.poise && x.pa !== 'bash' && x.pa !== 'kick' && Math.random() < .45)) { this.launch(D, .3 + (x.cry ? .4 : .1), x.charge ? 5.5 : 3.4); return 1; }
    this.tok = 0; this.go('hurt', this.C.re[x.zone] || this.C.re.body); this.stun = big ? .62 : .42; this.shove(D, big ? 4.6 : 1.7); if (bm && (x.pa === 'bash' || x.pa === 'kick')) this.stagger(1); return 1;
  }
  parry(by, x) { this.cnt = 1.6; this.gT = 9; EV.gain(18); EV.stat('parry'); AUDIO.s('clang', 1.4); sparks(x.p, 0, 26); FX.spawn(7, x.p, { c: RED, life: .3, s: .2, s1: .95, w: .12 }); FX.ring(V3(this.x, 0, this.z), 1.1, INKC, { life: .35, w: .13 }); GAME.stop = .09; GAME.slow = calm ? .08 : .4; EV.style('Parried', 1, this); by.stagger(by.R.poise ? 1.1 : 1.5); by.shove(x.d.clone().negate(), 2.4); if (by.role === 'captain' || by.role === 'champ') by.bal = 100; }
  fall(by, x) { this.hp = 0; this.tok = 0; const cry = this.role === 'levy' ? .6 : 1; if (this === hero) { this.launch(x.d, .25, 2.6); EV.down(); return 1; } this.launch(x.d, x.charge ? .55 : x.big ? .42 : .2, x.charge ? 6 : x.arrow ? 1.5 : (x.big ? 4.4 : 2.6) * cry); snd(this, 'die', .5); EV.fell(this, by, x); return 1; }
  launch(d, h, sp) { if (this.state === 'sink') return; this.yaw = Math.atan2(-d.x, -d.z); this.go('fly', this.C.re.fly); this.flyH = h; this.flyT = .44 + h * .4; this.fx = d.x * sp; this.fz = d.z * sp; this.kx = this.kz = 0; this.gd = 0; this.tok = 0; }
  stagger(t) { if (down(this)) return; this.go('stun', this.C.re.stun); this.stun = t; this.tok = 0; this.gd = 0; }
  shove(d, v) { this.kx = d.x * v; this.kz = d.z * v; }
  cloth(dt) { const t = U.uT.value; fwd(this.yaw, _bz).negate(); _sd.set(-_bz.z, 0, _bz.x); const w = V3(this.x - (this.px === undefined ? this.x : this.px), 0, this.z - (this.pz === undefined ? this.z : this.pz)); this.px = this.x; this.pz = this.z; if (w.length() > .5) w.set(0, 0, 0); for (const c of this.str) { if (c.init) for (let i = 1; i < c.n; i++) c.p[i].addScaledVector(w, .05); if (c.pin && c.init) { const q = .0034 * Math.min(1, w.length() / Math.max(dt, .001) / 5); for (let i = c.pin + 1; i < c.n; i++) c.p[i].addScaledVector(_bz, q * Math.min(1, dt * 60)); } // the air is carried along, or a run would hold the cloak out like a board
      const a = V3().copy(c.off).applyMatrix4(this.rig.bones[c.bone].matrixWorld); if (c.pin && c.init) for (let i = 1; i <= c.pin; i++) { c.p[i].set(c.off.x, c.off.y - i * c.seg, -.165 - .015 * i).applyMatrix4(this.rig.bones[c.bone].matrixWorld); c.o[i].copy(c.p[i]); } c.step(dt, a, _bz, _sd, t, this.y + .06); } }
}
// The loose cloth of the hero, cut as in the duels.
const MANTLE = { norman: 'blue', varangian: 'red', saxon: 'green', castilian: 'cream', templar: 'cream', lombard: 'red', saracen: 'green', almogavar: 'red' };
function dressHero(h) {
  const id = h.aid, fold = (t, u) => (Math.cos(u * 11) * .035 + Math.sin(u * 5 + t * 2) * .02) * (.25 + t) - u * u * .1 * (1 - t * .6);
  h.str = LOOSE[id].filter(l => !l[7]).concat([[2, [0, .2, -.17], 10, .108, .235, MANTLE[id], 1.5, 1]]).map(([b, o, n, seg, wd, dye, tp, cape]) => { // every hero wears a mantle: it is what you follow through the press
    const c = new Cloth(n, seg, wd, cape ? 21 : 2); c.wf = t => 1 + (tp - 1) * t; if (cape) { c.fold = fold; c.hem = u => Math.abs(Math.sin(u * 7)) * .03; } const cc = DYE[dye], ed = id === 'castilian' ? RED : GOLD;
    c.color(!cape ? t => t > .93 ? cc : cc : id === 'templar' ? (t, u) => Math.abs(u - .5) < .07 && t > .2 && t < .62 || Math.abs(t - .37) < .07 && Math.abs(u - .5) < .27 ? RED : cc : (t, u) => t > .86 || Math.abs(u - .5) > .44 ? ed : cc);
    c.mesh = GFX.mesh(INK, c.geo, { rim: 0, id: .61 }, { dbl: 1 }); c.bone = b; c.off = V3(...o); if (cape && h.S.back) { c.pin = 5; c.fold = (t, u) => fold(t, u) * soft(t, .42, .85); } return c; // a shield slung on the back holds the mantle under it
  }); h.acc = lin(WARRIORS[id].acc).toArray(); h.rb = 0;
}

/* ---------- arrows ---------- */
const FLIGHT = { N: 130, init() { this.im = new THREE.InstancedMesh(weaponGeo('arrow'), GFX.worlds[INK].dy, this.N); this.im.frustumCulled = false; this.im.matrixAutoUpdate = false; this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.onBeforeRender = (r, s, c, g, m) => { const u = m.uniforms; if (u.uFlash) { u.uFlash.value = u.uDis.value = u.uGhost.value = 0; u.uId.value = .13; m.uniformsNeedUpdate = true; } }; this.im.layers.enable(1); this.im.count = 0; GFX.worlds[INK].g.add(this.im); },
  add(a, b, T, o) { if (ARR.length >= this.N) { const i = ARR.findIndex(q => q.stuck); ARR.splice(i < 0 ? 0 : i, 1); } const v = V3().subVectors(b, a).divideScalar(T); v.y += 4.6 * T; ARR.push(Object.assign({ p: a.clone(), v, t: 0, T, b: b.clone(), m: new THREE.Matrix4() }, o)); },
  step(dt) {
    for (let i = ARR.length - 1; i >= 0; i--) { const q = ARR[i]; q.t += dt; if (q.stuck) { if (q.man ? q.man.state === 'gone' || q.t > 14 : q.t > 9) { ARR.splice(i, 1); continue; } if (q.man) q.m.multiplyMatrices(q.man.rig.m2, q.rel); continue; }
      q.v.y -= 9.2 * dt; q.p.addScaledVector(q.v, dt); _y.copy(q.v).normalize(); _x.set(1, .01, 0).addScaledVector(_y, -_y.x).normalize(); q.m.makeBasis(_x, _y, _z.crossVectors(_x, _y)).setPosition(q.p); if (q.t < q.T) continue;
      const T = q.team === undefined ? null : MEN.filter(m => m.team !== q.team && up(m) && !down(m) && Math.hypot(m.x - q.b.x, m.z - q.b.z) < .62)[0]; q.stuck = 1; q.t = 0;
      if (T) { const d = V3(q.v.x, 0, q.v.z).normalize(), sh = T.shields && (T.gd || T.locked) && Math.sin(T.yaw) * d.x + Math.cos(T.yaw) * d.z < -.2, by = q.by && up(q.by) ? q.by : { x: T.x - d.x * 9, z: T.z - d.z * 9, n: 0, uid: 0, stagger() { }, shove() { }, R: {} }; T.take(by, q.dmg, { p: V3(T.x - d.x * .3, T.y + 1.2, T.z - d.z * .3), d, arrow: 1, zone: 'body' }); if (sh) { q.man = T; q.m.elements[12] = T.rig.m2.elements[12] - d.x * .3 + (Math.random() - .5) * .22; q.m.elements[13] = T.rig.m2.elements[13] + (Math.random() - .5) * .45; q.m.elements[14] = T.rig.m2.elements[14] - d.z * .3 + (Math.random() - .5) * .22; q.rel = new THREE.Matrix4().copy(T.rig.m2).invert().multiply(q.m); } else ARR.splice(i, 1); }
      else { const y = FL.H(q.b.x, q.b.z); q.m.elements[13] = y - .25 + Math.random() * .1 + .1; if (Math.random() < .4 && near(q.b)) FX.dust(q.b, 1, .3, 1); } }
    const n = Math.min(this.N, ARR.length); for (let i = 0; i < n; i++) this.im.setMatrixAt(i, ARR[i].m); this.im.count = n; this.im.instanceMatrix.needsUpdate = true;
  } };
function loose(m) { const o = m.mark; if (!o || !up(o)) return; const a = m.rig.at(21, V3()), D = dist(m, o), T = Math.max(.28, D / 21), b = V3(o.x + o.vx * T * .55 + (Math.random() - .5) * D * .03, o.y + 1.15, o.z + o.vz * T * .55 + (Math.random() - .5) * D * .03); a.set(m.x + Math.sin(m.yaw) * .7, m.y + 1.45, m.z + Math.cos(m.yaw) * .7); FLIGHT.add(a, b, T, { by: m, team: m.team, dmg: m.R.dmg * (m.team ? LV[GAME.level].dmg * (o === hero ? 1 : .6) : 1.2) }); snd(m, 'swing', .4); }
// A rain of arrows on a circle of ground, seen coming.
function volley(x, z, r, wait = 1.9) { VOL.push({ x, z, r, t: 0, wait, from: Math.random() * .6 - .3 }); AUDIO.s('horn', .7); }
function volleys(dt) {
  for (let i = VOL.length - 1; i >= 0; i--) { const v = VOL[i]; v.t += dt; if (!v.shot && v.t > v.wait - 1.1) { v.shot = 1; const n = GAME.lowfx ? 18 : 30; for (let k = 0; k < n; k++) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * v.r, X = v.x + Math.cos(a) * q, Z = v.z + Math.sin(a) * q; FLIGHT.add(V3(X * .4 + v.from * 20, 13 + Math.random() * 3, Z - 24), V3(X, FL.H(X, Z), Z), 1.1 + Math.random() * .3, {}); } AUDIO.s('whoof', .7); }
    if (v.t > v.wait + .12 && !v.hit) { v.hit = 1; let safe = 0, n = 0; for (const m of MEN) { if (!up(m) || m.team || Math.hypot(m.x - v.x, m.z - v.z) > v.r + .3) continue; n++; if (m.locked && m.band.shut && m.shields) { safe++; m.band.hurt(m.roof ? .008 : .05); if (m.roof || Math.random() < .5) { sparks(V3(m.x, m.y + 1.7, m.z), 0, 3); continue; } } const g = m === hero && m.gd && m.shields; m.take({ x: m.x, z: m.z - 9, n: 0, uid: 0, stagger() { }, shove() { }, R: {} }, (m === hero ? g ? 4 : 17 : 27) * LV[GAME.level].dmg, { p: V3(m.x, m.y + 1.5, m.z), d: V3(0, 0, 1), arrow: 1, zone: 'body', unb: 1 }); } if (safe > 1) { AUDIO.s('thunk'); EV.volley(safe, n); } }
    if (v.t > v.wait + .7) VOL.splice(i, 1); }
}

/* ---------- companies ---------- */
class Band {
  constructor(team, men, order, x = 0, z = 0, yaw = 0) { Object.assign(this, { team, men: [], order: null, x, z, yaw, coh: 1, cd: 0, hv: 0, mom: 0, go: 0, fury: 0, n: -1 }); men.forEach(m => this.join(m)); this.set(order); BANDS.push(this); }
  join(m) { m.band = this; m.inn = 0; this.men.push(m); this.n = -1; }
  get shut() { return this.order === 'wall' && this.coh > 0; }
  set(o) { this.order = o; this.mom = this.go = 0; this.assign(); }
  assign() { const own = this === COMP, off = own ? 1 : 0; this.men = this.men.filter(up); this.n = this.men.length; this.P = (own && this.order === 'loose' && FL.deck ? SHAPES.file : SHAPES[this.order] || SHAPES.loose)(this.n + off); const L = this.men.slice(), front = this.P.map((p, i) => i).slice(off); this.men.forEach(m => m.slot = 0); for (const i of front) { if (!L.length) break; const [x, z] = this.spot(i); let b = 0, s = 1e9; L.forEach((m, k) => { const row = this.P[i][1] > .6, q = Math.hypot(m.x - x, m.z - z) + (m.shields ? row && this.order === 'wall' ? 2 : 0 : row ? 0 : 6) + (this.order === 'wedge' && m.role === 'bow' ? -this.P[i][1] : 0); if (q < s) { s = q; b = k; } }); L[b].slot = i; L.splice(b, 1); } }
  spot(i, o = [0, 0]) { const p = this.P[i] || [0, 0], s = Math.sin(this.yaw), c = Math.cos(this.yaw); o[0] = this.x - c * p[0] - s * p[1]; o[1] = this.z + s * p[0] - c * p[1]; return o; }
  hurt(v) { if (this.coh <= 0) return; this.coh -= v * (this === COMP ? .75 / GAME.boon('drill') : 1); if (this.coh <= 0) this.burstOpen(); }
  burstOpen() { this.coh = 0; if (this === COMP) { this.set('loose'); this.coh = .01; this.lockT = 4; EV.broken(); return; } this.men.forEach(m => { if (up(m)) { m.band = null; m.cd = .8 + Math.random(); if (!down(m) && m.hp > 0) m.stagger(.8 + Math.random() * .7); } }); const i = BANDS.indexOf(this); if (i >= 0) BANDS.splice(i, 1); EV.split(this); }
  step(dt) {
    if (this.men.some(m => !up(m)) || this.men.length !== this.n) this.assign(); this.cd -= dt; this.hv -= dt; this.fury -= dt; if (this.lockT > 0) this.lockT -= dt; let k = 0; const own = this === COMP;
    if (own) { const h = hero; this.x = h.x; this.z = h.z; const v = Math.hypot(h.vx, h.vz); if (this.order === 'wall') this.yaw += angd(this.yaw, CAM.yaw) * Math.min(1, dt * 3.2); else if (this.order === 'wedge') { if (v > .8) this.yaw += angd(this.yaw, Math.atan2(h.vx, h.vz)) * Math.min(1, dt * 5); } else this.yaw = CAM.yaw; this.charge(dt, v); }
    else if (this.men.length) this.advance(dt); for (const m of this.men) if (m.inn) k++; this.tight = this.men.length ? k / this.men.length : 0; if (this.order === 'wall') this.coh = Math.min(1, this.coh + dt * (own ? .09 : .02) * this.tight); else if (own && !(this.lockT > 0)) this.coh = Math.min(1, this.coh + dt * .14);
  }
  advance(dt) { // an enemy wall walks at the nearest opponent, all of it together
    const T = MEN.filter(m => m.team !== this.team && up(m)); if (!T.length) return; let o = T[0], d = 1e9; for (const m of T) { const q = Math.hypot(m.x - this.x, m.z - this.z) - (m === hero ? 1.5 : 0); if (q < d) { d = q; o = m; } } const y = Math.atan2(o.x - this.x, o.z - this.z); d = Math.hypot(o.x - this.x, o.z - this.z); this.yaw += clamp(angd(this.yaw, y), -.55 * dt, .55 * dt); this.awake = this.awake || d < (this.see || 16); if (!this.awake) return; const slow = this.men.some(m => !m.inn && !down(m)) ? .45 : 1, v = d > 1.75 ? 1.25 * slow : d < 1.2 ? -.5 : 0; this.x += Math.sin(this.yaw) * v * dt; this.z += Math.cos(this.yaw) * v * dt; if (FL.deck && Math.abs(this.z) < FL.deck.z) this.x *= 1 - dt * 2;
  }
  // The wedge gathers way, then goes through whatever stands there.
  charge(dt, v) {
    if (this.order !== 'wedge') return; const h = hero, fast = v > 4.4 && h.state === 'idle'; if (!this.go) { this.mom = clamp(this.mom + (fast ? dt / 1.15 : -dt * 1.6), 0, 1); if (this.mom >= 1 && this.n > 1) { this.go = 1; EV.charge(); } return; }
    this.mom -= dt * (fast ? .1 : 1.4); if (this.mom <= .05) { const r = this.rode; this.go = this.mom = this.rode = 0; if (r) { this.set('loose'); this.fury = Math.max(this.fury, 3.5); } return; } // once through, everybody picks his own man if (Math.random() < dt * 22) FX.dust(V3(h.x + (Math.random() - .5) * 3, h.y, h.z + (Math.random() - .5) * 3), 1, .6, 1.4);
    for (const m of [h, ...this.men]) if (up(m) && !down(m) && (m === h || m.inn)) for (const o of MEN) if (o.team && up(o) && !down(o) && dist(m, o) < 1.12 && Math.cos(angd(this.yaw, yawTo(m, o))) > -.1) { if (o.band && o.band.shut) { this.mom -= .12; o.band.burstOpen(); } const s = Math.sign(angd(this.yaw, yawTo(h, o)) || 1), d = fwd(this.yaw + s * (.35 + Math.random() * .5)); this.mom -= o.R.poise ? .5 : .085; this.rode = 1; EV.trample(o); o.take(m, 30, { p: V3(o.x, o.y + 1, o.z), d, big: 1, charge: 1, zone: 'body' }); FX.shake = Math.min(1, FX.shake + .16); }
  }
  // One word, one blow: everyone in the front rank strikes with the hero.
  together() { if (this.cd > 0 || !this.shut) return 0; let n = 0; for (const m of this.men) if (m.inn && m.free()) { const o = MEN.filter(q => q.team && up(q) && !down(q) && dist(m, q) < 2.5 && ahead(m, q) > .5).sort((a, b) => dist(m, a) - dist(m, b))[0]; if (o || this.P[m.slot][1] < .6) { if (m.role === 'bow') { if (o || hero.mark) { m.mark = o || hero.mark; m.done = 0; m.go('shoot', m.C.shoot); m.t = .5; } } else m.attack(m.C.P[0], o, { quick: 1, pow: 1.7 }); n++; } } this.cd = .8; return n; }
  heave() { if (this.hv > 0 || !this.shut) return 0; this.hv = 2.4; const R = [hero, ...this.men.filter(m => m.inn && up(m) && !down(m))]; this.men.forEach(m => { if (m.inn && m.free()) m.attack(m.C.heave, null, { quick: 1, pow: .4 }); }); hero.attack(hero.C.heave, null, { pow: .6 }); GAME.later.push([.3, () => { if (this !== COMP) return; let n = 0; const f = fwd(this.yaw); for (const o of MEN) if (o.team && up(o) && !down(o) && R.some(m => dist(m, o) < 2.35 && Math.cos(angd(this.yaw, yawTo(m, o))) > .2)) { n++; const d = fwd(this.yaw + (Math.random() - .5) * 1.1); if (o.band && o.band.shut) o.band.hurt(.42); o.gd = 0; o.shove(d, o.R.poise ? 4.5 : 9.5); if (o.state !== 'stun') o.stagger(o.R.poise ? .6 : 1.25); if (!(o.band && o.band.shut) && Math.random() < .35 && !o.R.poise) o.launch(d, .22, 5); } AUDIO.s('slam', .8); FX.shake = Math.min(1, FX.shake + .4); FX.dust(V3(hero.x + f.x, hero.y, hero.z + f.z), 12, .7, 4); if (n) EV.heaved(n); }]); return 1; }
}

/* ---------- what each man does when left to himself ---------- */
function pickMark(m) { let b = null, s = 1e9; for (const o of MEN) { if (o.team === m.team || !up(o) || o.state === 'sink') continue; if (m.team === 0 && o.unaware) continue; let d = dist(m, o) + (down(o) ? 3 : 0) + (o.cow ? 5 : 0); if (o === hero) d -= m.role === 'captain' ? 6 : COMP && COMP.n ? .3 : 1.4; if (o === m.mark) d -= 1.2; else if (o !== hero && o.n_ > 1) d += 2.4; if (d < s) { s = d; b = o; } } m.mark = b; m.mD = s; return b; }
const walk = (m, x, z, v) => { const l = Math.hypot(x, z) || 1, k = l < .3 ? l / .3 : 1; m.wx = x / l * v * k; m.wz = z / l * v * k; };
function guardFor(m, o, dt) { // raises the shield when a blow is on its way
  if (m.gHold > 0) { m.gHold -= dt; m.gd = 1; return true; } if (m.gd) m.gd = 0; if (!m.R.grd || !o || o.state !== 'atk' || o.mark !== m || m.seen === o.uid || dist(m, o) > 3.2) return false; m.seen = o.uid; if (Math.random() < m.R.grd * (o === hero ? .9 : .6)) { m.gHold = .55 + Math.random() * .3; m.gd = 1; m.gT = 0; return true; } return false;
}
function strikeAt(m, o) { const R = m.R; m.tok = 0; const hv = R.heavy && Math.random() < R.heavy, unb = (m.role === 'champ' || m.role === 'captain') && hv, K = m.C.K; if (m.role === 'captain' && m.rage && Math.random() < .3) { m.attack(m.C.S, o, { pow: .8 }); return; } m.string = R.combo && Math.random() < .6 ? (m.role === 'captain' ? 2 : 1) : 0; m.attack(hv ? K[K.length - 1] : m.C.P[(Math.random() * 2) | 0], o, { unb, pow: 1 }); }
function think(m, dt) {
  if (m.hot > 0) m.hot -= dt; if (m.unaware) return sentry(m, dt); const o0 = m.mark; m.th -= dt; if (!o0 || !up(o0) || m.th < 0) { m.th = .35 + Math.random() * .3; pickMark(m); } const o = m.mark, B = m.band, slot = B && B.order !== 'loose' && B.order !== 'mob';
  if (m.state === 'atk' && m.string > 0 && m.done >= m.mv.hits.length && m.at > m.mv.d * .6 && o && up(o) && dist(m, o) < 2.4) { m.string--; const P = m.C.P; m.attack(P[(P.indexOf(m.mv) + 1) % P.length] || P[0], o, {}); m.wr = Math.min(1, m.wr * 1.6); return; }
  if (!m.free()) { m.wx = m.wz = 0; return; } const D = o ? dist(m, o) : 99, dx = o ? (o.x - m.x) / (D || 1) : 0, dz = o ? (o.z - m.z) / (D || 1) : 1, sp = m.R.sp; if (D < 8) m.hot = 2; m.roof = 0;
  if (m.cow) { m.face = Math.atan2(-dx, -dz); walk(m, m.fleeX - m.x, m.fleeZ - m.z, 4.6); m.cowT -= dt; if (m.cowT < 0 || Math.hypot(m.fleeX - m.x, m.fleeZ - m.z) < 1.2) { m.sink = 1; m.hp = 0; m.leave(); } return; }
  if (slot) { // in the ranks: keep the place, strike what comes within reach
    const [x, z] = B.spot(m.slot), ex = x - m.x, ez = z - m.z, e = Math.hypot(ex, ez), L = B === COMP; m.inn = e < (m.inn ? 1 : .55) && !m.gone_; let vx = ex * 4.5 + (L ? hero.vx : 0), vz = ez * 4.5 + (L ? hero.vz : 0); const v = Math.hypot(vx, vz), mx = e > 1 ? Math.max(sp * 1.55, L && B.order === 'wedge' ? 8.4 : 0) : L ? 6.8 : 2; if (v > mx) { vx *= mx / v; vz *= mx / v; } m.wx = vx; m.wz = vz; m.face = e > 1.4 ? Math.atan2(vx, vz) : B.yaw; m.gd = 0; if (B.shut) m.roof = L && hero.gd ? (B.P[m.slot][1] > .6 || VOL.length ? 1 : 0) : 0;
    if (m.role === 'bow') { if (m.cd < 0 && o && D < 26 && D > 3 && !(L && hero.gd) && Math.hypot(m.vx, m.vz) < 1) { m.done = 0; m.go('shoot', m.C.shoot); } return; }
    if (o && m.inn && m.cd < 0 && D < m.C.P[0].at * m.rig.sc + .55 && Math.cos(angd(B.yaw, yawTo(m, o))) > .45 && !(L && hero.gd) && !(B.order === 'wedge' && B.mom > .3) && (o !== hero || (o.n_ || 0) < LV[GAME.level].cap)) { strikeAt(m, o); o.n_ = (o.n_ || 0) + 1; } else if (B.order === 'wedge' && L && B.mom < .3 && o && D < 3 && m.cd < 0) { walk(m, dx, dz, sp); m.face = yawTo(m, o); if (D < m.C.P[0].at + .5) strikeAt(m, o); }
    return;
  }
  m.inn = 0; const goal = m.goal, leash = m.team === 0 ? dist(m, hero) : 0; if (leash > 24 && m.D > 14 && !(o && D < 6)) { const f = fwd(CAM.yaw); m.x = hero.x - f.x * 9 + m.side; m.z = hero.z - f.z * 9; FL.fix(m); m.y = FL.H(m.x, m.z); }
  if (m.team === 0 && (leash > 10 || !o || D > 9)) { const [x, z] = B ? B.spot(m.slot) : [hero.x, hero.z], e = Math.hypot(x - m.x, z - m.z), hv = Math.hypot(hero.vx, hero.vz); m.gd = 0; if (hv > .6) { m.wx = hero.vx + (x - m.x) * 1.7; m.wz = hero.vz + (z - m.z) * 1.7; const v = Math.hypot(m.wx, m.wz), q = e > 1 ? 7.4 : hv * 1.15; if (v > q) { m.wx *= q / v; m.wz *= q / v; } } else walk(m, x - m.x, z - m.z, e > .8 ? Math.max(1.5, Math.min(5.4, e * 1.5)) : 0); if (hv <= .6 && e < .7) m.wx = m.wz = 0; m.face = hv > .6 && e < 3 ? Math.atan2(hero.vx, hero.vz) : e > 1 ? Math.atan2(x - m.x, z - m.z) : o && D < 25 ? yawTo(m, o) : CAM.yaw; if (m.role !== 'bow' || !o || D > 24 || m.cd > 0 || e > 3) return; m.done = 0; m.go('shoot', m.C.shoot); return; }
  if (!o) { m.wx = m.wz = 0; return; }
  if (goal && D > (goal.r || 4.5) && Math.hypot(goal.x - m.x, goal.z - m.z) > .8) { let gx = goal.x, gz = goal.z; if (goal.via) { const v = goal.via; if (m.z < v.z - .2 && gz > v.z) { gx = clamp(m.x, -v.x, v.x); gz = m.z < v.z - 1.5 ? v.z : v.z + 3; if (Math.abs(m.x) > v.x) gz = Math.min(gz, v.z - .8); } } walk(m, gx - m.x, gz - m.z, sp); m.face = Math.atan2(m.wx, m.wz); return; }
  m.face = yawTo(m, o);
  if (m.role === 'bow') { if (D < 4.6 && !m.post) { walk(m, -dx, -dz, sp * .9); if (D < 1.8 && m.cd < 0) { m.wx = m.wz = 0; m.attack(m.C.P[0], o); } } else if (D > (m.range || 19)) walk(m, dx, dz, m.post ? 0 : sp); else { m.wx = m.wz = 0; if (m.cd < 0) { m.done = 0; m.go('shoot', m.C.shoot); } } return; }
  if (guardFor(m, o, dt)) { m.wx = m.wz = 0; return; }
  const reach = m.C.P[0].at * m.rig.sc, cap = o === hero ? LV[GAME.level].cap + (GAME.mob || 0) : 2;
  if (!m.tok && m.cd < 0 && D < 5 && !down(o) && (o.n_ || 0) < cap) { m.tok = 1; o.n_ = (o.n_ || 0) + 1; }
  if (m.tok) { if (D < reach + .55) { m.wx = m.wz = 0; strikeAt(m, o); } else walk(m, dx, dz, sp * 1.12); return; }
  // the others circle, just out of reach
  const R = (o === hero ? 3.1 : 2.3) + (m.n % 3) * .45, s = m.side * (.55 + .25 * Math.sin(m.clock * .7 + m.n)); if (D > R + 2.2) walk(m, dx + dz * .15 * m.side, dz - dx * .15 * m.side, sp); else { const r = clamp((D - R) * 1.3, -1, 1); walk(m, dx * r + dz * s, dz * r - dx * s, sp * .42 * Math.min(1, Math.abs(r) + .75)); if (m.stuck > .3) { m.side *= -1; m.stuck = 0; } }
}
function sentry(m, dt) { // a man on watch, who has not seen anything yet
  const P = m.path; if (P) { const q = P[m.leg || 0], e = Math.hypot(q[0] - m.x, q[1] - m.z); if (e < .5) { m.pause = (m.pause === undefined ? 1.6 : m.pause) - dt; m.wx = m.wz = 0; if (m.pause < 0) { m.leg = ((m.leg || 0) + 1) % P.length; m.pause = 1.2 + Math.random() * 1.4; } } else { walk(m, q[0] - m.x, q[1] - m.z, 1.35); m.face = Math.atan2(q[0] - m.x, q[1] - m.z); } } else { m.wx = m.wz = 0; }
  const D = dist(m, hero), v = Math.hypot(hero.vx, hero.vz), c = ahead(m, hero), see = c > .42 ? 10.5 : v > 4.8 ? 4.4 : v > 2 ? 1.5 : .9; m.spy = clamp((m.spy || 0) + (D < see ? dt * (D < 5 ? 3 : 1.25) : -dt * .5), 0, 1); if (m.spy >= 1 && hero.hp > 0) alarm(m, 11);
}
function alarm(m, r) { for (const o of MEN) if (o.team && o.unaware && dist(o, m) < r) { o.unaware = 0; o.hot = 5; o.cd = .5 + Math.random(); } say('Alarm!', m, { c: '#b8261a' }); AUDIO.s('horn', .8); EV.alarm(m); }
function flee(m) { if (m.cow || m.role !== 'levy' && m.role !== 'bow' || down(m) || m.band && m.band.shut) return; m.cow = 1; m.cowT = 5; m.tok = 0; const d = V3(m.x - hero.x, 0, m.z - hero.z).normalize(); m.fleeX = clamp(m.x + d.x * 12, -FL.X, FL.X); m.fleeZ = FL.deck || FL.name === 'gate' || FL.name === 'field' ? FL.Z0 + 2 : clamp(m.z + d.z * 14, FL.Z0, FL.Z1); if (FL.deck) m.fleeX = clamp(m.x, -1.8, 1.8); EV.fled(m); }

// Nobody stands inside anybody else.
function apart(dt) {
  for (const m of MEN) m.n_ = 0; for (const m of MEN) if ((m.tok || m.state === 'atk') && m.mark && up(m)) m.mark.n_ = (m.mark.n_ || 0) + 1;
  for (let i = 0; i < MEN.length; i++) { const a = MEN[i]; if (!up(a) || down(a)) continue; for (let j = i + 1; j < MEN.length; j++) { const b = MEN[j]; if (!up(b) || down(b)) continue; const dx = b.x - a.x, dz = b.z - a.z, R = a.team === b.team ? a.band && a.band === b.band && a.band.order !== 'loose' ? .52 : a === hero || b === hero ? .66 : .86 : .74; if (dx > R || dx < -R || dz > R || dz < -R) continue; const l = Math.hypot(dx, dz) || .01; if (l >= R) continue; const w = (R - l) * Math.min(1, dt * 14), wa = a === hero ? b.team ? .3 : .0 : a.locked ? .3 : .5, wb = b === hero ? a.team ? .3 : 0 : b.locked ? .3 : .5, k = 1 / (wa + wb || 1); a.x -= dx / l * w * wa * k; a.z -= dz / l * w * wa * k; b.x += dx / l * w * wb * k; b.z += dz / l * w * wb * k; } }
}
function clearField() { for (const m of MEN.slice()) m.leave(); MEN.length = 0; ARR.length = VOL.length = BANDS.length = 0; hero = COMP = null; }
