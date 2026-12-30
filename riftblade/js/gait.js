'use strict';
// VELLUM & IRON, THE CAMPAIGN: how men walk, run and carry a shield when they are seen from every side.
// The duels are watched from the flank and keep their own legs and their own shields: nothing here touches them.

/* ---------- the stride ---------- */
// One leg, one turn of the cycle: the foot lands at 0, stays nailed to the ground for `D` of the turn, then swings forward.
// Metres of a man with legs of .85, measured from the hip along the way he goes. A foot is .13 from ankle to ball, .09 to heel, .07 high.
const FOOTING = { ball: .13, heel: .09, h: .07, up: a => a > 0 ? .13 * Math.sin(a) + .07 * Math.cos(a) : .07 * Math.cos(a) - .09 * Math.sin(a), on: a => a > 0 ? .13 * (1 - Math.cos(a)) + .07 * Math.sin(a) : -.09 * (1 - Math.cos(a)) + .07 * Math.sin(a) };
const soft = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, herm = (a, m, b, n, t) => { const u = t * t, w = u * t; return a * (2 * w - 3 * u + 1) + m * (w - 2 * u + t) + b * (3 * u - 2 * w) + n * (w - u); };
const _ft = { s: 0, y: 0, a: 0 };
function footfall(q, v, S, D, r, low) { // q the turn, v the speed, S the stride, r 0 walking .. 1 running
  const st = S * D, x0 = st * (.42 - .08 * r), a0 = .8 + .25 * r, a1 = -.3 + .24 * r, F = FOOTING, o = _ft;
  if (q < D) { const u = q / D, e = u < .16 ? a1 * (1 - u / .16) : u < .5 ? 0 : a0 * Math.pow((u - .5) / .5, 1.7); o.a = e; o.s = x0 - st * u + F.on(e); o.y = F.up(e); }
  else { const w = (q - D) / (1 - D), m = S * (1 - D), g = 1 - Math.pow(1 - w, 1.45 + .4 * r), H = (.045 + r * (.13 + .028 * Math.min(7, v))) * (1 - .35 * low); o.a = herm(a0, .3 + .7 * r, a1, -.15, w); o.s = herm(x0 - st + F.on(a0), -m * (.45 + .25 * r), x0 + F.on(a1), -m * (.45 + .25 * r), w); o.y = Math.max(F.up(o.a) + .012 * Math.sin(Math.PI * w), F.up(a0) + (F.up(a1) - F.up(a0)) * soft(w, 0, 1) + H * Math.sin(Math.PI * g)); }
  return o;
}
{
  let armed = null; const R = WRig.prototype, solve0 = R.solve, _o = new Float32Array(PN), _t = V3(), _n0 = V3(), _k = V3(), _eb = V3(), _hd = V3(), _sh = V3(), _cc = V3(), _im = new THREE.Matrix4(), _fe = new THREE.Euler(0, 0, 0, 'YXZ');
  // The pose under the stride: only breath. What the legs do is worked out in drive(), so that no smoothing drags the feet over the ground.
  R.loco = function (o, base, vx, vz, dt) {
    const b = Math.sin(this.t * 2.1), v = Math.hypot(vx, vz), g = this.g || (this.g = { w: 0, on: 0, q: 0, v: 0, a: 0, hy: 0, b: 0, x: 0, z: 0, S: 0, bk: 0, r: 0 }); this.t += dt; o.set(base); o[1] += b * .008; o[7] += b * .014; o[13] += b * .015; o[16] += b * .015;
    if (v > 8) { vx *= 8 / v; vz *= 8 / v; } g.on = v > (g.w > .05 ? .16 : .3) ? 1 : 0; if (g.w < .05) { if (g.on) { g.q = this.cur[28] >= this.cur[24] ? .04 : .54; g.x = vx; g.z = vz; g.bk = vz < 0 && Math.abs(vx) < -vz * 2 ? 1 : 0; g.fresh = 1; g.r = 0; } } const e = 1 - Math.exp(-dt * 15); g.x += (vx - g.x) * e; g.z += (vz - g.z) * e;
    const u = g.v = Math.hypot(g.x, g.z); if (u > .02) g.a = Math.atan2(g.x, g.z); g.S = (.55 + .5 * u) * Math.min(1, u / .5) * this.leg / .85 * (1 - .22 * Math.abs(Math.sin(g.a))) * (Math.cos(g.a) < 0 ? 1 + .2 * Math.cos(g.a) : 1); if (g.S > .01) g.q = (g.q + dt * u / g.S) % 1; return o;
  };
  R.stride = function (dt) {
    const g = this.g, p = this.cur, o = _o, w = g.w, v = g.v, r = g.r += (soft(v, 1.9, 3.1) - g.r) * (1 - Math.exp(-dt * 7)), D = .61 * (1 - r) + clamp(.4 - .0222 * v, .24, .4) * r, brace = g.b, low = clamp(-(p[1] + .04) * 5, 0, 1) * (1 - r * .6), leg = this.leg; o.set(p);
    // hips turn towards the way he goes, or straight away from it when he gives ground, so that the feet never cross
    let to = g.a, back = Math.cos(to) < (g.bk ? .15 : -.25) ? 1 : 0; g.bk = back; if (back) to = angd(Math.PI, to); to = clamp(to, -1.15, 1.15) * .8; if (g.fresh) { g.hy = to * .5; g.fresh = 0; } g.hy += (to - g.hy) * (1 - Math.exp(-dt * 7)); const hy = g.hy, f = Math.cos(g.a - hy), dx = Math.sin(g.a), dz = Math.cos(g.a), T = Math.PI * 2;
    const mix = (i, x, k = 1) => { o[i] += (x - o[i]) * w * k; }, cq = Math.cos(T * g.q), sw = Math.cos(T * (g.q - D / 2)), bob = Math.cos(2 * T * (g.q - D / 2));
    mix(0, .016 * sw * Math.cos(hy)); mix(2, .02 * r * f); mix(1, -.045 - .025 * r - .05 * low + bob * (.014 * (1 - r) - .03 * r));
    const tw = p[4] + p[7], B = tw * (1 - .55 * r * (1 - brace)), py = hy - .1 * cq * f, ty = B + (.09 + .05 * r) * cq * f * (1 - brace * .8), lean = (.045 + r * (.05 + .024 * v)) * (f > 0 ? f : f * .35) * (1 - .5 * brace);
    mix(4, py); mix(7, ty - o[4]); o[10] += (tw - (o[4] + o[7])) * w; mix(3, lean * .5 + p[3] * .4); mix(6, lean * .55 + p[6] * .5); mix(9, p[9] - lean * .85); mix(5, .035 * sw - .05 * r * dx); mix(8, -.045 * sw - .05 * r * dx);
    g.fy = [0, 0]; const J = this.J, wd = (.075 - .02 * r + .03 * low);
    for (const sd of [-1, 1]) {
      const i = sd > 0 ? 26 : 22, F = footfall(sd > 0 ? g.q : (g.q + .5) % 1, v, g.S * .85 / leg, D, r, low), k = leg / .85, a = F.a * (f > 0 ? .2 + .8 * f : -.35 * -f + .12), off = FOOTING.on(F.a), s = (F.s - off) * k, z = FOOTING.on(a), y = Math.max(FOOTING.up(a), F.y - (F.a > 0 ? (FOOTING.up(F.a) - FOOTING.up(a)) : 0)), fy = hy + sd * .1, c = Math.cos(hy), n = Math.sin(hy);
      mix(i, (sd * wd * c + s * dx + z * Math.sin(fy) - J[10][0] * sd) / leg); mix(i + 1, (y - .07) * k / leg); mix(i + 2, (-sd * wd * n + s * dz + z * Math.cos(fy)) / leg); mix(i + 3, a); g.fy[sd > 0 ? 1 : 0] = fy;
    }
    // arms go against the legs: the sword arm freely, the shield hardly
    const u = w * (1 - brace), sg = (.14 + .14 * r) * f * cq; if (!this.two || p[21] < .5) { o[14] += (sg + .05 * r) * u; o[13] += (sg * .35 + .14 * r) * u; o[12] -= .06 * r * u; if (this.len < .8) { o[18] -= .1 * r * u; o[19] += (.16 * cq + .22) * r * u; } } const lk = this.board ? .22 : 1, bd = this.board ? (1 - brace) * r : 0; if (bd) { mix(15, .46, bd); mix(16, -.45, bd); mix(17, .2, bd); mix(30, .93, bd); mix(31, .2, bd); mix(32, .32, bd); } o[17] -= sg * u * lk; if (!this.board && !this.off && !this.two) o[16] += .16 * r * u; else o[16] += bob * -.012 * u; return o;
  };
  R.drive = function (tgt, dt, rate) {
    const k = 1 - Math.exp(-dt * rate); for (let i = 0; i < PN; i++) this.cur[i] += (tgt[i] - this.cur[i]) * k; const g = this.g; this.dt = dt; if (!g) { this.solve(this.cur); return; }
    g.w += ((g.on ? 1 : 0) - g.w) * (1 - Math.exp(-dt * (g.on ? 11 : 15))); g.b += ((this.brace ? 1 : 0) - g.b) * (1 - Math.exp(-dt * 12)); g.on = 0; if (g.w < .01) { g.w = 0; this.solve(this.cur); } else this.solve(this.stride(dt));
  };

  /* ---------- the shield ---------- */
  // Points on the skin of the man (helmet, mail and skirts), one every few centimetres, that a board must never cut through.
  const HIDE = {}; const hide = key => {
    if (HIDE[key]) return HIDE[key]; const G = GEOS[key][Math.max(0, GEOS[key].length - 2)], P = G.attributes.position, I = G.attributes.skinIndex, W = G.attributes.skinWeight, seen = new Set(), out = []; if (!I) return HIDE[key] = [[], []];
    for (let i = 0; i < P.count; i++) { let b = 0, m = -1; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (w > m) { m = w; b = I.getComponent(i, j); } } if (b > 5 && b !== 10 && b !== 13 && b !== 11 && b !== 14) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), id = `${b},${Math.round(x / .055)},${Math.round(y / .075)},${Math.round(z / .055)}`; if (seen.has(id)) continue; seen.add(id); out.push([b, x, y, z]); }
    return HIDE[key] = [out.filter(q => q[0] < 4 || q[0] > 5), out.filter(q => q[0] === 4 || q[0] === 5)];
  };
  R.carry = function (key, shape, w, h) { this.board = { key, shape, w, h, hw: SHAPE[shape], bend: shape === 'round' ? .16 : .55, round: shape === 'round', cut: 0, off: 0 }; this.low = shape === 'round' ? 0 : .13; };
  R.solve = function (p = this.cur) {
    solve0.call(this, p); const g = this.g, L = this.L; if (!L || !this.m1) return;
    if (g && g.w > 0 && p === _o) for (const sd of [0, 1]) { const i = sd ? 12 : 15, o = sd ? 26 : 22; _fe.set(p[o + 3], g.fy[sd] * g.w + ((sd ? .15 : -.15) + p[4] * .4) * (1 - g.w), 0); _t.setFromMatrixPosition(L[i]); L[i].makeRotationFromEuler(_fe).setPosition(_t); this.bones[i].matrixWorld.multiplyMatrices(this.root, L[i]); }
    this.m3.makeRotationX(.1).setPosition(0, .03, -.232).multiply(_m1.makeRotationY(Math.PI)).premultiply(this.bones[2].matrixWorld); // the shield slung on the back clears the hips
    if (armed && !this.board) this.carry(null, ...armed); // while the blows are being measured
    if (this.board && !this.off && !this.mir) this.shield(p);
  };
  R.shield = function (p) {
    const B = this.board, L = this.L, J = this.J, P = this.P, N = _n0.set(p[30], p[31], p[32]).normalize().transformDirection(L[2]);
    const U = _y, T = _x; const frame = () => { U.set(0, 1, 0).addScaledVector(N, -N.y); if (U.lengthSq() < .04) U.set(0, 0, 1).addScaledVector(N, -N.z); U.normalize(); T.crossVectors(U, N); };
    frame(); // the forearm lies along the board: the hand towards its inner edge, the elbow behind the outer one
    _hd.set(p[15] * this.arm, this.sh.y + p[16] * this.arm, p[17] * this.arm).applyMatrix4(L[2]); _sh.set(J[4][0] - J[2][0], J[4][1] - J[2][1], 0).applyMatrix4(L[2]); const reach = P.up + P.fo - .012;
    const hold = () => { _k.subVectors(_hd, _sh); const l = _k.length(); if (l > reach) _hd.copy(_sh).addScaledVector(_k, reach / l); _eb.copy(_hd).addScaledVector(T, P.fo * .92).addScaledVector(U, -P.fo * .4).sub(_sh); this.limb(_sh, _hd, P.up, P.fo, _eb.normalize(), this.ia[0], 4); this.fist(_h, 6); };
    const place_ = () => { _k.copy(_f).addScaledVector(N, -_f.dot(N)); _cc.copy(_h).addScaledVector(_k, -.14).addScaledVector(N, .085).addScaledVector(U, -this.low); };
    hold(); const fd = _f.dot(N); if (fd < 0) { N.addScaledVector(_f, -fd).normalize(); frame(); } place_();
    // whatever still reaches through the board pushes it away, and the arm goes with it; a wide sleeve only pushes the board off the arm
    if (B.key && !this.far) {
      const H = hide(B.key), E = _im, cuts = pts => { let cut = 0, last = -1; for (const q of pts) { if (q[0] !== last) { last = q[0]; E.copy(L[last]).multiply(_m1.makeTranslation(-J[last][0], -J[last][1], -J[last][2])); } _t.set(q[1], q[2], q[3]).applyMatrix4(E).sub(_cc); const y = _t.dot(U), v = y / B.h; if (v < -1.05 || v > 1.05) continue; const x = _t.dot(T), e = B.hw(clamp(v, -1, 1)) * B.w + .03 - Math.abs(x); if (e < 0) continue; const z = _t.dot(N) - (.02 - B.bend * x * x / B.w * .9 - (B.round ? B.bend * v * v * B.h : 0)), c = z * Math.min(1, e / .03) * Math.min(1, (1.05 - Math.abs(v)) / .05); if (c > cut && z < .5) cut = c; } return cut; }, k = 1 - Math.exp(-(this.dt || .016) * 7);
      for (let n = 0; n < 2; n++) { let cut = cuts(H[0]); if (!n) cut = B.cut = Math.max(cut, B.cut + (cut - B.cut) * k); if (cut < .002) break; _hd.addScaledVector(N, cut); hold(); place_(); }
      const cut = Math.min(.09, cuts(H[1])); B.off = Math.max(cut, B.off + (cut - B.off) * k); _cc.addScaledVector(N, B.off);
    }
    for (let i = 4; i < 7; i++) this.bones[i].matrixWorld.multiplyMatrices(this.root, L[i]);
    this.m2.makeBasis(T, U, N).setPosition(_cc).premultiply(this.root);
  };

  /* ---------- poses ---------- */
  // The duels turn every shield to the flank from which they are watched. Here it covers the man: across his front when the arm is out, along his left side when it hangs.
  const comp0 = comp, compile0 = compile, field0 = fieldPoses;
  comp = function (o, b, mir) {
    if (!armed) return comp0(o, b, mir); const L = o.L || b.L || [.24, -.5, .3], N = o.N || b.N; if (!N || N[1] > .5) return comp0(o, b, mir); const s = N[0] > -.2 && L[2] > .5 ? 0 : soft(L[2], .72, .3), a = s || L[2] <= .5 ? .2 + s * .95 : 0;
    const q = soft((o.R || b.R)[0], .1, .42); // when the sword hand crosses over, the shield drops out of its way
    return comp0({ ...o, L: [L[0] + .14 * s + .04 * q, L[1] - .24 * q, L[2] - .1 * q], N: [a ? Math.sin(a) : N[0], N[1] + .16 * s, Math.cos(a)] }, b, mir);
  };
  compile = function (id, S = WARRIORS[id], body = id) { armed = S.shield; compile0(id, S, body); armed = null; };
  fieldPoses = function (id) { armed = STYLE[id].shield; field0(id); armed = null; };
}
