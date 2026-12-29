'use strict';
// VELLUM & IRON, shared by the duels and the campaign: the armed skeleton, compiled moves, dyes, ink on the ground and lettering in the sky.
const $ = i => document.getElementById(i), clamp = (x, a, b) => x < a ? a : x > b ? b : x, TAU = Math.PI * 2, angd = (a, b) => { let d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const INKC = [.02, .02, .025], PIV = .95, FOV = Math.tan(25 * Math.PI / 180), GEOS = {};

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
  constructor(type, mir, w = WARRIORS[type]) { super(type); this.mir = mir; this.len = REACH[w.weapon]; this.two = w.two || 0; this.off = w.off ? REACH[w.off] : 0; this.q = new Float32Array(PN); this.m1 = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.m3 = new THREE.Matrix4(); this.e1 = V3(0, -.3, 1); this.d0 = V3(0, 1, 0); this.low = w.shield && w.shield[0] !== 'round' ? .13 : 0; }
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
// `S` the way of fighting, `body` the skeleton that performs it.
function compile(id, S = WARRIORS[id], body = id) {
  if (!FOE[body]) FOE[body] = { base: comp({}, S.b) }; const rig = new WRig(body, 0, S), out = [0, 1].map(mir => {
    const one = o => ({ keys: [[0, comp(o, S.b, mir)]] }), seq = k => ({ keys: k.map(([t, o]) => [t, comp(o, S.b, mir)]), len: k[k.length - 1][0] });
    const move = m => Object.assign({}, m, seq(m.k), { hits: (m.multi || [[m.t[0], m.l, m.m, m.pa]]).map(([t, l, d, pa]) => ({ t, pa, l: mir ? LMIR[l] : l, d, end: m.multi ? t + .09 : m.t[1] })) });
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

/* ---------- dyes and splashes ---------- */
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

/* ---------- ink on the floor, words in the sky ---------- */
const INKS = {
  N: 56, i: 0, init() {
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 2), 2); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = this.N;
    const m = new THREE.ShaderMaterial(Object.assign({ uniforms: U, defines: { WORLD: 0 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec4 iA; attribute vec2 iB; varying vec2 vQ; varying float vS, vG; uniform float uT; void main(){ vQ = position.xy; vS = iA.w; float t = uT - iB.x; vG = smoothstep(26., 18., t) * step(.001, iA.z); float s = iA.z * (.55 + .45 * smoothstep(0., .16, t)); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + position.x * s, .012 + iB.y, iA.y + position.y * s, 1.); }',
      fragmentShader: `${GL_COMMON}\nvarying vec2 vQ; varying float vS, vG; void main(){ float r = length(vQ), g = atan(vQ.y, vQ.x), n = n1(vec2(g * 3.2 + vS * 60., vS * 9.)), sp = pow(n1(vec2(g * 11. + vS * 40., 4.)), 3.); float m = smoothstep(.04, -.05, r - .22 - .32 * n - .42 * sp); vec2 q = vQ * 5. + vS * 30.; float dr = smoothstep(.72, .8, n1(q)) * smoothstep(.98, .5, r); m = max(m, dr); float a = m * vG * (.55 + .4 * n1(vQ * 4. + vS)); if (a < .02) discard; gl_FragColor = vec4(vec3(.03), a); }`
    }, FX_BLEND(INK))); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 2; GFX.worlds[INK].g.add(o);
  },
  add(x, z, s, y = 0) { const i = this.i = (this.i + 1) % this.N; this.a.setXYZW(i, x, z, s, Math.random()); this.b.setXY(i, U.uT.value, y); this.a.needsUpdate = this.b.needsUpdate = true; },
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
