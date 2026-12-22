'use strict';
// One skeleton per fighter, shared by its five bodies. Poses are 33 numbers, limbs are solved with two-bone IK.
const POSE_KEYS = { hp: [0, 3], hr: [3, 3], cr: [6, 3], nr: [9, 3], rh: [12, 3], lh: [15, 3], bd: [18, 3], th: [21, 1], rf: [22, 4], lf: [26, 4], sn: [30, 3] }; // sn: shield normal or second blade (Vellum & Iron)
const PN = 33;
function pose(o, base) {
  const a = base ? Float32Array.from(base) : new Float32Array(PN);
  for (const k in o) { const [i, n] = POSE_KEYS[k], v = o[k]; for (let j = 0; j < n; j++) a[i + j] = n === 1 ? v : v[j] || 0; } return a;
}
const mixPose = (o, a, b, t) => { for (let i = 0; i < PN; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };

// Hands: chest frame, origin between the shoulders, unit = arm length. The right side is -x, forward is +z.
const GUARD = pose({ hp: [0, -.07, 0], hr: [.05, -.35, 0], cr: [.08, .2, 0], nr: [-.05, .2, 0], rh: [-.12, -.42, .5], lh: [.3, -.5, .4], bd: [-.28, .72, .62], th: 1, rf: [-.12, 0, -.28, 0], lf: [.08, 0, .24, 0] });
const HERO = {
  slash1: { dur: .36, hit: [.09, .19], step: 1.1, dmg: 10, reach: 2.5, arc: 1.5, keys: [
    [0, pose({ hp: [0, -.08, -.05], hr: [.1, -.5, 0], cr: [.05, -.6, .05], rh: [-.72, .12, .12], bd: [-.6, .6, -.5], th: 0, lh: [.35, -.3, .5], rf: [-.1, 0, -.3], lf: [.1, 0, .2] })],
    [.1, pose({ hp: [0, -.12, .08], hr: [.12, -.1, 0], cr: [.15, 0, 0], rh: [-.3, -.05, .9], bd: [-.35, .05, 1], th: 0, lh: [.5, -.4, .1], rf: [-.1, 0, -.35], lf: [.1, 0, .45] })],
    [.18, pose({ hp: [0, -.12, .1], hr: [.12, .3, 0], cr: [.12, .55, 0], rh: [.3, -.22, .75], bd: [.95, -.15, .25], th: 0, lh: [.55, -.4, -.3], rf: [-.1, 0, -.45, .5], lf: [.1, 0, .5] })],
    [.36, pose({ hp: [0, -.1, .08], hr: [.1, .35, 0], cr: [.1, .6, 0], rh: [.42, -.35, .5], bd: [.8, -.35, -.4], th: 0, lh: [.55, -.45, -.2], rf: [-.1, 0, -.4, .4], lf: [.1, 0, .45] })]] },
  slash2: { dur: .36, hit: [.08, .19], step: 1.1, dmg: 12, reach: 2.5, arc: 1.5, keys: [
    [0, pose({ hp: [0, -.14, .05], hr: [.12, .45, 0], cr: [.1, .7, 0], rh: [.45, -.45, .45], bd: [.75, -.45, -.4], th: .3, lh: [.4, -.4, .2], rf: [-.1, 0, -.2], lf: [.12, 0, .4] })],
    [.1, pose({ hp: [0, -.1, .1], hr: [.1, 0, 0], cr: [.05, 0, 0], rh: [.05, .02, .92], bd: [.3, .1, 1], th: 0, lh: [.5, -.3, .2], rf: [-.12, 0, .2], lf: [.12, 0, .1] })],
    [.19, pose({ hp: [0, -.04, .1], hr: [.05, -.45, 0], cr: [-.08, -.55, 0], rh: [-.62, .32, .55], bd: [-.85, .45, .2], th: 0, lh: [.6, -.3, .3], rf: [-.12, 0, .5], lf: [.12, 0, -.35, .5] })],
    [.36, pose({ hp: [0, -.04, .08], hr: [.05, -.5, 0], cr: [-.08, -.6, 0], rh: [-.75, .35, .2], bd: [-.6, .7, -.4], th: 0, lh: [.55, -.35, .3], rf: [-.12, 0, .45], lf: [.12, 0, -.3, .4] })]] },
  slash3: { dur: .56, hit: [.2, .32], step: 1.7, dmg: 18, reach: 2.8, arc: 1.2, slam: 1, keys: [
    [0, pose({ hp: [0, -.2, 0], hr: [.1, -.2, 0], cr: [-.05, -.2, 0], rh: [-.15, .4, .3], bd: [-.2, .7, -.6], th: 1, rf: [-.1, 0, -.1], lf: [.1, 0, .1] })],
    [.15, pose({ hp: [0, .3, 0], hr: [-.15, 0, 0], cr: [-.35, 0, 0], nr: [.2, 0, 0], rh: [-.03, .8, -.05], bd: [0, .25, -1], th: 1, rf: [-.05, .45, -.4, .8], lf: [.1, .5, .15, .4] })],
    [.25, pose({ hp: [0, .05, .15], hr: [.3, 0, 0], cr: [.35, 0, 0], rh: [0, .2, .95], bd: [0, .5, 1], th: 1, rf: [-.12, .05, -.3, .4], lf: [.12, .05, .5, 0] })],
    [.31, pose({ hp: [0, -.32, .15], hr: [.4, 0, 0], cr: [.5, 0, 0], nr: [-.5, 0, 0], rh: [0, -.35, .8], bd: [0, -.18, 1], th: 1, rf: [-.12, 0, -.55, .8], lf: [.12, 0, .55, 0] })],
    [.56, pose({ hp: [0, -.28, .12], hr: [.35, 0, 0], cr: [.42, 0, 0], nr: [-.4, 0, 0], rh: [0, -.38, .75], bd: [0, -.1, 1], th: 1, rf: [-.12, 0, -.5, .7], lf: [.12, 0, .5, 0] })]] },
  heavy: { dur: .74, hit: [.26, .46], step: .7, dmg: 28, reach: 3.3, arc: 3.2, spin: 1, heavy: 1, keys: [
    [0, pose({ hp: [0, -.2, -.05], hr: [.15, -.5, 0], cr: [.15, -.7, 0], rh: [-.6, -.35, 0], bd: [-.7, -.1, -.7], th: .4, lh: [.2, -.3, .5], rf: [-.2, 0, -.3], lf: [.2, 0, .3] })],
    [.24, pose({ hp: [0, -.38, -.05], hr: [.25, -.6, 0], cr: [.2, -.9, 0], nr: [0, .9, 0], rh: [-.65, -.4, -.1], bd: [-.6, -.1, -.8], th: 0, lh: [.2, -.2, .6], rf: [-.25, 0, -.4], lf: [.25, 0, .4] })],
    [.3, pose({ hp: [0, -.2, .05], hr: [.15, 0, 0], cr: [.05, -.1, 0], rh: [-.55, -.05, .85], bd: [-.7, .02, .8], th: 0, lh: [.7, -.1, -.2], rf: [-.25, .1, -.2, .3], lf: [.25, 0, .3] })],
    [.46, pose({ hp: [0, -.1, .05], hr: [.1, .2, 0], cr: [0, .3, 0], rh: [-.2, 0, .98], bd: [-.2, .05, 1], th: 0, lh: [.8, -.05, -.4], rf: [-.2, 0, -.3, .3], lf: [.2, 0, .3] })],
    [.74, pose({ hp: [0, -.18, .05], hr: [.1, .35, 0], cr: [.1, .5, 0], rh: [.35, -.2, .7], bd: [.9, .05, .1], th: 0, lh: [.7, -.3, -.3], rf: [-.2, 0, -.4, .4], lf: [.2, 0, .4] })]] },
  dash: { dur: .24, keys: [
    [0, pose({ hp: [0, -.28, .1], hr: [.75, -.2, 0], cr: [.3, -.2, 0], nr: [-.8, .3, 0], rh: [-.5, -.5, -.5], bd: [-.35, .1, -1], th: 0, lh: [.5, -.4, -.6], rf: [-.1, .1, -.9, 1], lf: [.1, 0, .6, 0] })],
    [.24, pose({ hp: [0, -.22, .1], hr: [.5, -.2, 0], cr: [.25, -.2, 0], nr: [-.6, .3, 0], rh: [-.5, -.5, -.4], bd: [-.35, .1, -1], th: 0, lh: [.5, -.4, -.5], rf: [-.1, 0, -.7, .8], lf: [.1, 0, .5, 0] })]] },
  hurt: { dur: .34, keys: [[0, pose({ hp: [0, -.15, -.15], hr: [-.25, .2, 0], cr: [-.4, .3, .1], nr: [.4, 0, 0], rh: [-.75, -.2, .1], bd: [-.8, .2, -.3], th: 0, lh: [.8, .05, .3], rf: [-.15, 0, -.4], lf: [.15, .1, .3] })], [.34, GUARD]] },
  shift: { dur: .42, keys: [
    [0, pose({ hp: [0, -.12, 0], cr: [0, -.3, 0], rh: [-.5, .3, .4], bd: [-.2, 1, .1], th: 0, lh: [.5, .1, .6], rf: [-.18, 0, -.15], lf: [.18, 0, .1] }, GUARD)],
    [.12, pose({ hp: [0, .02, 0], cr: [-.2, -.2, 0], nr: [-.25, 0, 0], rh: [-.35, .92, .2], bd: [0, 1, .12], th: 0, lh: [.6, -.5, .1], rf: [-.18, 0, -.15], lf: [.18, 0, .1] }, GUARD)],
    [.42, pose({ cr: [-.12, -.2, 0], nr: [-.2, 0, 0], rh: [-.35, .85, .25], bd: [0, 1, .1], th: 0, lh: [.6, -.5, .1], rf: [-.18, 0, -.15], lf: [.18, 0, .1] }, GUARD)]] },
  // Title and win stance: blade raised to the sky.
  hero: { dur: 1, keys: [[0, pose({ hp: [0, -.05, 0], hr: [0, .35, 0], cr: [-.1, .1, 0], nr: [-.15, -.25, 0], rh: [-.42, .85, .15], bd: [-.12, 1, .1], th: 0, lh: [.42, -.62, .25], rf: [-.22, 0, -.12], lf: [.2, 0, .16] })]] },
  down: { dur: 1, keys: [[0, pose({ hp: [0, -.42, 0], hr: [.4, 0, 0], cr: [.4, 0, .1], nr: [.5, 0, 0], rh: [-.2, -.5, .6], bd: [0, -1, .15], th: 0, lh: [.35, -.8, .3], rf: [-.12, 0, -.75, 1.2], lf: [.15, 0, .35, 0] })]] }
};
const CLAWS = pose({ hp: [0, -.12, 0], hr: [.2, 0, 0], cr: [.2, 0, 0], nr: [-.3, 0, 0], rh: [-.55, -.45, .5], lh: [.55, -.45, .5], bd: [0, 1, 0], rf: [-.12, 0, -.15], lf: [.12, 0, .15] });
const wind = (o, b = CLAWS) => pose(o, b);
const FOE = {
  grunt: { base: CLAWS, dur: 1.05, hit: .62, keys: [
    [0, CLAWS], [.45, wind({ hp: [0, .02, -.1], hr: [-.2, 0, 0], cr: [-.4, 0, 0], nr: [.3, 0, 0], rh: [-.3, .9, .1], lh: [.3, .9, .1] })], [.58, wind({ hp: [0, .1, .05], cr: [-.2, 0, 0], rh: [-.2, .9, .3], lh: [.2, .9, .3], rf: [-.1, .2, -.3, .5], lf: [.1, .15, .2] })],
    [.66, wind({ hp: [0, -.34, .15], hr: [.45, 0, 0], cr: [.5, 0, 0], nr: [-.5, 0, 0], rh: [-.12, -.5, .8], lh: [.12, -.5, .8], rf: [-.15, 0, -.4, .6], lf: [.15, 0, .45] })], [.9, wind({ hp: [0, -.3, .12], hr: [.4, 0, 0], cr: [.45, 0, 0], nr: [-.5, 0, 0], rh: [-.15, -.55, .75], lh: [.15, -.55, .75], rf: [-.15, 0, -.4, .6], lf: [.15, 0, .4] })], [1.05, CLAWS]] },
  stalker: { base: pose({ hp: [0, -.28, 0], hr: [.4, 0, 0], cr: [.3, 0, 0], nr: [-.55, 0, 0], rh: [-.5, -.35, .6], lh: [.5, -.35, .6], rf: [-.12, 0, -.25, .3], lf: [.12, 0, .2] }, CLAWS), dur: .98, hit: .56, lunge: 1, keys: [
    [0, CLAWS], [.42, wind({ hp: [0, -.5, -.2], hr: [.5, 0, 0], cr: [.1, 0, 0], nr: [-.5, 0, 0], rh: [-.9, .25, -.1], lh: [.9, .25, -.1], rf: [-.15, 0, -.5, .5], lf: [.15, 0, .15] })], [.5, wind({ hp: [0, -.1, .2], hr: [.6, 0, 0], cr: [0, 0, 0], nr: [-.6, 0, 0], rh: [-.8, .3, .5], lh: [.8, .3, .5], rf: [-.1, .3, -.8, 1], lf: [.1, .2, -.4, .8] })],
    [.6, wind({ hp: [0, -.3, .25], hr: [.5, 0, 0], cr: [.35, 0, 0], nr: [-.5, 0, 0], rh: [.35, -.2, .8], lh: [-.35, -.2, .8], rf: [-.15, 0, -.5, .6], lf: [.15, 0, .5] })], [.82, wind({ hp: [0, -.32, .2], hr: [.5, 0, 0], cr: [.35, 0, 0], nr: [-.5, 0, 0], rh: [.4, -.3, .6], lh: [-.4, -.3, .6], rf: [-.15, 0, -.5, .6], lf: [.15, 0, .5] })], [.98, CLAWS]] },
  brute: { base: wind({ hp: [0, -.12, 0], hr: [.15, 0, 0], cr: [.12, 0, 0], nr: [-.15, 0, 0], rh: [-.75, -.5, .35], lh: [.75, -.5, .35], rf: [-.12, 0, -.1], lf: [.12, 0, .1] }), dur: 1.75, hit: 1.12, keys: [
    [0, CLAWS], [.6, wind({ hp: [0, .02, -.12], hr: [-.2, 0, 0], cr: [-.35, 0, 0], nr: [.3, 0, 0], rh: [-.45, .85, 0], lh: [.45, .85, 0], rf: [-.15, 0, -.1], lf: [.15, 0, .1] })], [1, wind({ hp: [0, .06, -.15], hr: [-.28, 0, 0], cr: [-.4, 0, 0], nr: [.35, 0, 0], rh: [-.35, .9, -.12], lh: [.35, .9, -.12], rf: [-.15, 0, -.1], lf: [.15, 0, .1] })],
    [1.13, wind({ hp: [0, -.42, .2], hr: [.5, 0, 0], cr: [.55, 0, 0], nr: [-.6, 0, 0], rh: [-.2, -.55, .8], lh: [.2, -.55, .8], rf: [-.15, 0, -.4, .5], lf: [.15, 0, .4] })], [1.5, wind({ hp: [0, -.4, .18], hr: [.48, 0, 0], cr: [.5, 0, 0], nr: [-.55, 0, 0], rh: [-.2, -.6, .75], lh: [.2, -.6, .75], rf: [-.15, 0, -.4, .5], lf: [.15, 0, .4] })], [1.75, CLAWS]] },
  hurt: { dur: .4, keys: [[0, wind({ hp: [0, -.1, -.2], hr: [-.35, .2, 0], cr: [-.5, .3, .15], nr: [.5, .2, 0], rh: [-.95, .1, .1], lh: [.8, .3, .3], rf: [-.15, .1, -.2], lf: [.2, .25, .4, -.4] })], [.4, wind({ hp: [0, -.15, -.1], hr: [-.1, .1, 0], cr: [-.15, .1, 0], rh: [-.7, -.3, .3], lh: [.7, -.2, .3] })]] },
  fly: { dur: 1, keys: [[0, wind({ hp: [0, .1, 0], hr: [-.5, 0, 0], cr: [-.3, 0, 0], nr: [-.3, 0, 0], rh: [-.8, .3, .5], lh: [.8, .35, .5], rf: [-.2, .4, .5, -.5], lf: [.2, .55, .6, -.5] })]] }
};

const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _e = V3(), _n = V3(), _u = V3(), _p = V3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const ONE = V3(1, 1, 1);
const basis = (o, d, n) => { _u.crossVectors(d, n); return o.makeBasis(d, n, _u); };

class Rig {
  constructor(type) {
    const P = this.P = PROP[type], J = this.J = P.J; this.type = type; this.bones = J.map(() => ({ matrixWorld: new THREE.Matrix4() }));
    this.sk = new THREE.Skeleton(this.bones, J.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])));
    this.L = J.map(() => new THREE.Matrix4()); this.pos = V3(); this.yaw = 0; this.tilt = 0; this.sc = 1; this.root = new THREE.Matrix4(); this.cur = Float32Array.from(type === 'hero' ? GUARD : FOE[type].base); this.tgt = new Float32Array(PN);
    this.hand = V3(); this.edge = V3(1, 0, 0); this.wm = new THREE.Matrix4(); this.pb = V3(0, 1, 0); this.phase = 0; this.t = Math.random() * 9;
    const inv = (d, p) => { const n = V3().crossVectors(d, p).normalize(); return basis(new THREE.Matrix4(), d, n).clone().transpose(); };
    this.ia = [1, -1].map(s => inv(V3(s * .62, -.78, 0).normalize(), V3(0, 0, -1))); this.il = inv(V3(0, -1, 0), V3(0, 0, 1));
    this.arm = P.up + P.fo; this.leg = P.th + P.sn; this.sh = V3(0, J[4][1] - J[2][1], 0);
  }
  limb(a, t, l1, l2, pole, inv, i) { // bones i, i+1 and the end i+2
    const d = _d.subVectors(t, a); let L = d.length(); const mx = l1 + l2 - .002; d.divideScalar(L || 1); L = Math.min(mx, Math.max(Math.abs(l1 - l2) + .03, L));
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = _n.crossVectors(d, pole).normalize(), up = _e.crossVectors(n, d);
    const mid = _b.copy(a).addScaledVector(d, x).addScaledVector(up, h), end = _c.copy(a).addScaledVector(d, L);
    _p.subVectors(mid, a).divideScalar(l1); this.L[i].multiplyMatrices(basis(_m, _p, n), inv).setPosition(a);
    _p.subVectors(end, mid).divideScalar(l2); this.L[i + 1].multiplyMatrices(basis(_m, _p, n), inv).setPosition(mid);
    this.L[i + 2].copy(this.L[i + 1]).setPosition(end); return end;
  }
  rot(p, i, k = 1) { _eu.set(p[i] * k, p[i + 1] * k, p[i + 2] * k); return _r.makeRotationFromEuler(_eu); }
  child(i, pi, p, k, f = 1) { const a = this.J[i], b = this.J[pi]; this.L[i].copy(this.L[pi]).multiply(_m.makeTranslation(a[0] - b[0], a[1] - b[1], a[2] - b[2])).multiply(this.rot(p, k, f)); }
  solve(p = this.cur) {
    const J = this.J, s = this.P.s, L = this.L;
    _eu.set(this.tilt, this.yaw, this.roll || 0); this.root.compose(this.pos, _qq.setFromEuler(_eu), _a.setScalar(this.sc));
    L[0].copy(this.rot(p, 3)).setPosition(J[0][0] + p[0] * s, J[0][1] + p[1] * s, J[0][2] + p[2] * s); this.child(1, 0, p, 6, .5); this.child(2, 1, p, 6, .5); this.child(3, 2, p, 9);
    // right arm first: it carries the blade
    const bd = _a.set(p[18], p[19], p[20]).normalize().transformDirection(L[2]); this.bd = (this.bd || V3()).copy(bd);
    for (const sd of [-1, 1]) {
      const i = sd > 0 ? 4 : 7, o = sd > 0 ? 15 : 12, sh = V3(J[i][0] - J[2][0], J[i][1] - J[2][1], 0).applyMatrix4(L[2]), t = V3(p[o] * this.arm, this.sh.y + p[o + 1] * this.arm, p[o + 2] * this.arm).applyMatrix4(L[2]);
      if (sd > 0 && p[21] > .01) t.lerp(_c.copy(this.hand).addScaledVector(this.bd, -.15 * s), p[21]);
      const pole = V3(sd * .55, -.75, -.5).transformDirection(L[2]); const e = this.limb(sh, t, this.P.up, this.P.fo, pole, this.ia[sd > 0 ? 0 : 1], i);
      if (sd < 0) this.hand.copy(e).addScaledVector(_p, .06 * s);
    }
    for (const sd of [-1, 1]) {
      const i = sd > 0 ? 10 : 13, o = sd > 0 ? 26 : 22, a = V3(J[i][0], J[i][1] - J[0][1], 0).applyMatrix4(L[0]), t = V3(J[i][0] + p[o] * this.leg, J[i + 2][1] + p[o + 1] * this.leg, p[o + 2] * this.leg);
      const e = this.limb(a, t, this.P.th, this.P.sn, V3(sd * .22, .1, 1).transformDirection(L[0]), this.il, i); _eu.set(p[o + 3], sd * .15 + p[4] * .4, 0); L[i + 2].makeRotationFromEuler(_eu).setPosition(e);
    }
    for (let i = 0; i < 16; i++) this.bones[i].matrixWorld.multiplyMatrices(this.root, L[i]);
    // weapon: y along the blade, x along the swing
    const v = _b.subVectors(this.bd, this.pb); this.pb.copy(this.bd); if (v.lengthSq() > 1e-4) this.edge.lerp(v.normalize(), .5); const x = _c.copy(this.edge).addScaledVector(this.bd, -this.edge.dot(this.bd)); if (x.lengthSq() < 1e-4) x.set(1, 0, 0).addScaledVector(this.bd, -this.bd.x); x.normalize();
    this.wm.makeBasis(x, this.bd, _d.crossVectors(x, this.bd)).setPosition(this.hand).premultiply(this.root);
  }
  at(i, o = V3()) { return o.setFromMatrixPosition(this.bones[i].matrixWorld); }
  // vx, vz: velocity in the fighter's own frame.
  loco(o, base, vx, vz, dt, run = 6.4) {
    const v = Math.hypot(vx, vz), k = Math.min(1, v / run * 1.15), b = Math.sin(this.t * 2.1), A = .28 + .3 * k; this.t += dt; o.set(base); o[1] += b * .012; o[7] += b * .02; o[13] += b * .015; o[16] += b * .015;
    if (v < .25) { this.phase *= .9; return o; }
    this.phase += dt * v * Math.PI / (2 * A * this.leg * this.sc); const dx = vx / v, dz = vz / v, f = Math.min(1, v / 1.5), mix = (i, x) => { o[i] += (x - o[i]) * f; };
    for (const sd of [-1, 1]) { const i = sd > 0 ? 26 : 22, q = this.phase + (sd > 0 ? 0 : Math.PI), c = Math.cos(q), h = Math.max(0, -Math.sin(q)); mix(i, sd * .02 + c * A * dx); mix(i + 1, h * (.12 + .32 * k)); mix(i + 2, c * A * dz - .08 * k); mix(i + 3, (h * 1.1 * k + (c < 0 ? -c * .5 : c * -.3)) * Math.max(0, dz)); }
    const q = Math.sin(this.phase); mix(1, -.08 - .05 * k + Math.abs(Math.cos(this.phase)) * .05 * k); mix(3, .1 + .28 * k * dz); mix(4, -q * 0 + Math.cos(this.phase) * .16 * dz); mix(5, -.16 * k * dx); mix(7, base[7] * .4 - Math.cos(this.phase) * .3 * dz); mix(9, -.25 * k * dz);
    if (this.type === 'hero' && k > .5) { const g = (k - .5) * 2; const m = (i, x) => { o[i] += (x - o[i]) * g; }; m(12, -.55); m(13, -.62); m(14, -.12 + Math.cos(this.phase) * .12); m(18, -.45); m(19, -.12); m(20, -.9); m(21, 0); m(15, .42); m(16, -.5); m(17, .2 + Math.cos(this.phase) * -.45); }
    else if (this.type !== 'hero') { const c = Math.cos(this.phase) * .25 * k; o[14] += c; o[17] -= c; }
    return o;
  }
  // Follow the target pose; `w` in COMIC holds each drawing for two or three frames, like hand-drawn animation.
  drive(tgt, dt, rate, hold) {
    const k = 1 - Math.exp(-dt * rate); for (let i = 0; i < PN; i++) this.cur[i] += (tgt[i] - this.cur[i]) * k;
    if (!hold) { this.solve(this.cur); return; }
    this.ht = (this.ht || 0) - dt; if (this.ht <= 0 || !this.held) { this.ht = 1 / 13; this.held = Float32Array.from(this.cur); } this.solve(this.held);
  }
}
function sampleClip(o, c, t) {
  const K = c.keys; if (t <= K[0][0] || K.length < 2) { o.set(K[0][1]); return o; }
  for (let i = 1; i < K.length; i++) if (t < K[i][0]) { let q = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); q = q * q * (3 - 2 * q); return mixPose(o, K[i - 1][1], K[i][1], q); }
  o.set(K[K.length - 1][1]); return o;
}

// A strip of cloth hanging from a moving point.
class Cloth {
  // m columns across the width; `fold(t, u)` pushes them out of the plane, `hem(u)` lengthens the last row.
  constructor(n, seg, w, m = 2) { this.m = m; this.n = n; this.seg = seg; this.w = w; this.p = []; for (let i = 0; i < n; i++) this.p.push(V3()); this.o = this.p.map(() => V3()); const g = this.geo = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * m * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.P = A('position', 3); this.N = A('normal', 3); this.C = A('aCol', 3); this.F = A('aFx', 4); A('aSw', 1); const I = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } g.setIndex(I); for (let i = 0; i < n * m; i++) { this.F.setXYZW(i, 0, 0, 1, .77); } this.init = false; }
  color(f) { for (let i = 0; i < this.n; i++) for (let k = 0; k < this.m; k++) { const c = f(i / (this.n - 1), k / (this.m - 1)); this.C.setXYZ(i * this.m + k, c[0], c[1], c[2]); } this.C.needsUpdate = true; }
  step(dt, a, back, side, t, floor = .06) {
    const p = this.p, o = this.o; if (!this.init || p[0].distanceTo(a) > 3) { p.forEach((q, i) => { q.copy(a).addScaledVector(back, i * this.seg); o[i].copy(q); }); this.init = true; }
    p[0].copy(a); const dd = Math.min(dt, .033); for (let i = 1; i < this.n; i++) { const q = p[i], v = _a.subVectors(q, o[i]).multiplyScalar(.94); o[i].copy(q); q.add(v); q.y -= 5.5 * dd * dd; q.addScaledVector(back, (1.6 + Math.sin(t * 5 + i * .7) * 1.4) * dd * dd * 3); q.addScaledVector(side, Math.sin(t * 6.3 - i * .8) * 7 * dd * dd); q.y += Math.sin(t * 7 - i * .9) * 4 * dd * dd; if (q.y < floor) q.y = floor; }
    for (let k = 0; k < 3; k++) for (let i = 1; i < this.n; i++) { const d = _a.subVectors(p[i], p[i - 1]), l = d.length() || 1e-4; p[i].addScaledVector(d, (this.seg - l) / l * (i === 1 ? 1 : .5)); if (i > 1) p[i - 1].addScaledVector(d, -(this.seg - l) / l * .5); }
    for (let i = 0; i < this.n; i++) { const d = _a.subVectors(p[Math.min(this.n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize(), s = _b.copy(side).addScaledVector(d, -side.dot(d)).normalize(), n = _c.crossVectors(d, s), w = this.w * (typeof this.wf === 'function' ? this.wf(i / (this.n - 1)) : 1); const T = i / (this.n - 1), M = this.m; for (let k = 0; k < M; k++) { const u = 1 - 2 * k / (M - 1), F = this.fold, z = F ? F(T, u) : 0, l = this.hem && i === this.n - 1 ? this.hem(u) : 0, g = F ? (F(T, u + .02) - F(T, u - .02)) / .04 / w : 0, j = i * M + k; this.P.setXYZ(j, p[i].x + s.x * w * u + n.x * z + d.x * l, p[i].y + s.y * w * u + n.y * z + d.y * l, p[i].z + s.z * w * u + n.z * z + d.z * l); this.N.setXYZ(j, n.x - s.x * g, n.y - s.y * g, n.z - s.z * g); } }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
}

// The dragon: every bone sits on the path its head has travelled.
class DragonRig {
  constructor() {
    this.bones = [...Array(41)].map(() => ({ matrixWorld: new THREE.Matrix4() })); this.sk = new THREE.Skeleton(this.bones, this.bones.map((b, i) => new THREE.Matrix4().makeTranslation(0, 0, i < DN ? i * DSP : 0)));
    this.head = V3(0, 6, -30); this.dir = V3(1, 0, 0); this.path = []; this.jaw = 0; this.t = 0; this.roll = 0; this.pts = [...Array(DN)].map(() => V3()); this.look = null; for (let i = 0; i < 90; i++) this.path.push(V3(-i * .5, 6, -30));
  }
  reset(p, d) { this.head.copy(p); this.dir.copy(d).normalize(); this.path = []; for (let i = 0; i < 90; i++) this.path.push(V3().copy(p).addScaledVector(this.dir, -i * .5)); }
  moveTo(p) { this.head.copy(p); const q = this.path; if (q[0].distanceTo(p) > .3) { q.unshift(p.clone()); if (q.length > 140) q.pop(); } }
  solve(dt) {
    this.t += dt; const P = this.path, pts = this.pts, rl = this.relax ? Math.min(.45, dt * 14) : 0; if (rl) for (let n = 0; n < 2; n++) for (let i = 1; i < P.length - 1; i++) P[i].lerp(_b.addVectors(P[i - 1], P[i + 1]).multiplyScalar(.5), rl); pts[0].copy(this.head); let k = 0, from = _a.copy(this.head), acc = 0;
    for (let i = 1; i < DN; i++) { let need = DSP; while (k < P.length) { const l = from.distanceTo(P[k]); if (l >= need) { from.lerp(P[k], need / l); need = 0; break; } need -= l; from.copy(P[k]); k++; } if (need > 0) { from.addScaledVector(_b.subVectors(P[P.length - 1], P[P.length - 2]).normalize(), need); } pts[i].copy(from); const a = Math.min(1, i / 8) * .32; pts[i].y += Math.sin(this.t * 3 - i * .55) * a; pts[i].y = Math.max(pts[i].y, dragonR(i) * .8); }
    for (let i = 0; i < DN; i++) { const d = V3().subVectors(pts[Math.max(0, i - 1)], pts[Math.min(DN - 1, i + 1)]).normalize(); if (i === 0) { d.subVectors(pts[0], pts[2]).normalize(); if (this.look) d.lerp(_b.subVectors(this.look, pts[0]).normalize(), .85).normalize(); }
      const x = _c.set(0, 1, 0).cross(d).normalize(), y = _d.crossVectors(d, x); this.bones[i].matrixWorld.makeBasis(x, y, d).setPosition(pts[i]); }
    this.bones[JAW].matrixWorld.copy(this.bones[0].matrixWorld).multiply(_m.makeRotationX(this.jaw * .62));
  }
}
