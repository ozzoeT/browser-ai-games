'use strict';
// SHIELD BROTHERS, cinematic look, part one: the men.
// Sixteen kinds of soldier carved from signed-distance shapes (the sculptor comes from Riftblade), on a skeleton of 16 bones.
// CARVE_LIB is self-contained: the same source also runs inside the Web Workers.
window.SBC = window.SBC || {};
function CARVE_LIB() {
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map(c => Math.pow(c, 2.2));
class Sculpt {
  constructor() { this.groups = [[]]; this.st = { k: .03, bone: 0, col: [1, 1, 1], em: 0, kind: 0 }; }
  // Each group is meshed on its own, so its outline stays crisp against the others.
  group(o) { const g = []; g.fine = o && o.fine; g.clean = o && o.clean; this.groups.push(g); return this.set(o); }
  set(o) { Object.assign(this.st, o); return this; }
  _push(p, o) {
    const s = Object.assign({}, this.st, o);
    p.k = s.k; p.bone = s.bone; p.em = s.em; p.kind = s.kind; p.sub = !!s.sub; p.paint = !!s.paint;
    p.col = typeof s.col === 'number' ? hex(s.col) : s.col;
    p.fcol = typeof p.col === 'function' ? p.col : null;
    p.ripple = s.ripple || null;
    this.groups[this.groups.length - 1].push(p);
    if (s.mir) {
      const q = Object.assign({}, p, { cx: -p.cx, bx: -p.bx });
      const m = p.m; q.m = [m[0], -m[1], -m[2], -m[3], m[4], m[5], -m[6], m[7], m[8]];
      q.lo = [-p.hi[0], p.lo[1], p.lo[2]]; q.hi = [-p.lo[0], p.hi[1], p.hi[2]];
      q.bone = s.mirBone !== undefined ? s.mirBone : MIR[p.bone] !== undefined ? MIR[p.bone] : p.bone;
      this.groups[this.groups.length - 1].push(q);
    }
    return this;
  }
  _xf(c, rot) {
    let m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (rot) {
      const a = Math.cos(rot[0]), b = Math.sin(rot[0]), c1 = Math.cos(rot[1]), d = Math.sin(rot[1]), e = Math.cos(rot[2]), f = Math.sin(rot[2]);
      m = [c1 * e, a * f + b * e * d, b * f - a * e * d, -c1 * f, a * e - b * f * d, b * e + a * f * d, d, -b * c1, a * c1];
    }
    return { cx: c[0], cy: c[1], cz: c[2], m, bx: 0, by: 0, bz: 0, ra: 0, rb: 0, r: 0, h: 0 };
  }
  _box(p, ex, ey, ez) {
    const m = p.m, X = Math.abs(m[0]) * ex + Math.abs(m[3]) * ey + Math.abs(m[6]) * ez,
      Y = Math.abs(m[1]) * ex + Math.abs(m[4]) * ey + Math.abs(m[7]) * ez,
      Z = Math.abs(m[2]) * ex + Math.abs(m[5]) * ey + Math.abs(m[8]) * ez;
    p.lo = [p.cx - X, p.cy - Y, p.cz - Z]; p.hi = [p.cx + X, p.cy + Y, p.cz + Z];
  }
  caps(a, b, ra, rb, o) {
    if (rb === undefined) rb = ra;
    const p = this._xf(a); p.t = 0; p.bx = b[0]; p.by = b[1]; p.bz = b[2]; p.ra = ra; p.rb = rb;
    const r = Math.max(ra, rb);
    p.lo = [0, 1, 2].map(i => Math.min(a[i], b[i]) - r); p.hi = [0, 1, 2].map(i => Math.max(a[i], b[i]) + r);
    return this._push(p, o);
  }
  curve(q, r0, r1, o) {
    let pts = q;
    if (q.length > 2) { // Catmull-Rom subdivision
      pts = []; const at = i => q[Math.max(0, Math.min(q.length - 1, i))];
      for (let i = 0; i < q.length - 1; i++) for (let k = 0; k < 3; k++) {
        const t = k / 3, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
        pts.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
      }
      pts.push(q[q.length - 1]);
    }
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) this.caps(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, o);
    return this;
  }
  ell(c, r, o = {}) { const p = this._xf(c, o.rot); p.t = 1; p.ra = r[0]; p.rb = r[1]; p.r = r[2]; this._box(p, ...r); return this._push(p, o); }
  box(c, h, rd, o = {}) { const p = this._xf(c, o.rot); p.t = 2; p.ra = h[0] - rd; p.rb = h[1] - rd; p.h = h[2] - rd; p.r = rd; this._box(p, ...h); return this._push(p, o); }
  // Torus around the local y axis.
  tor(c, R, r, o = {}) { const p = this._xf(c, o.rot); p.t = 3; p.ra = R; p.r = r; this._box(p, R + r, r, R + r); return this._push(p, o); }
  // Capped cone along local y: radius ra at -h, rb at +h.
  cone(c, h, ra, rb, rd, o = {}) { const p = this._xf(c, o.rot); p.t = 4; p.h = h; p.ra = ra; p.rb = rb; p.r = rd; const m = Math.max(ra, rb) + rd; this._box(p, m, h + rd, m); return this._push(p, o); }
}
// Bones: 0 hips 1 belly 2 chest 3 head 4 armL 5 foreL 6 handL 7 armR 8 foreR 9 handR 10 thighL 11 shinL 12 footL 13 thighR 14 shinR 15 footR
const MIR = { 4: 7, 5: 8, 6: 9, 7: 4, 8: 5, 9: 6, 10: 13, 11: 14, 12: 15, 13: 10, 14: 11, 15: 12 };
function sdPrim(p, x, y, z) {
  let d;
  if (p.t === 0) {
    const bx = p.bx - p.cx, by = p.by - p.cy, bz = p.bz - p.cz, ax = x - p.cx, ay = y - p.cy, az = z - p.cz;
    let h = (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz + 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = ax - bx * h, dy = ay - by * h, dz = az - bz * h;
    d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.ra + (p.rb - p.ra) * h);
  } else {
    const m = p.m, X = x - p.cx, Y = y - p.cy, Z = z - p.cz;
    const lx = X * m[0] + Y * m[1] + Z * m[2], ly = X * m[3] + Y * m[4] + Z * m[5], lz = X * m[6] + Y * m[7] + Z * m[8];
    if (p.t === 1) {
      const a = lx / p.ra, b = ly / p.rb, c = lz / p.r, k0 = Math.sqrt(a * a + b * b + c * c);
      const e = a / p.ra, f = b / p.rb, g = c / p.r, k1 = Math.sqrt(e * e + f * f + g * g);
      d = k1 < 1e-6 ? -Math.min(p.ra, p.rb, p.r) : k0 * (k0 - 1) / k1;
    } else if (p.t === 2) {
      const a = Math.abs(lx) - p.ra, b = Math.abs(ly) - p.rb, c = Math.abs(lz) - p.h;
      const A = a > 0 ? a : 0, B = b > 0 ? b : 0, C = c > 0 ? c : 0;
      d = Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - p.r;
    } else if (p.t === 3) {
      const q = Math.sqrt(lx * lx + lz * lz) - p.ra; d = Math.sqrt(q * q + ly * ly) - p.r;
    } else {
      const q = Math.sqrt(lx * lx + lz * lz), h = p.h, r1 = p.ra, r2 = p.rb;
      const k2x = r2 - r1, k2y = 2 * h, cax = q - Math.min(q, ly < 0 ? r1 : r2), cay = Math.abs(ly) - h;
      let t = ((r2 - q) * k2x + (h - ly) * k2y) / (k2x * k2x + k2y * k2y); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cbx = q - r2 + k2x * t, cby = ly - h + k2y * t, s = cbx < 0 && cay < 0 ? -1 : 1;
      d = s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - p.r;
    }
  }
  return p.ripple ? d + p.ripple(x, y, z) : d;
}
function sdList(L, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < L.length; i++) {
    const p = L[i]; if (p.paint) continue;
    const e = sdPrim(p, x, y, z), k = p.k;
    if (p.sub) { const h = Math.max(k - Math.abs(-e - d), 0) / (k + 1e-6); d = Math.max(d, -e) + h * h * k * .25; }
    else if (d > 900) d = e;
    else { const h = Math.max(k - Math.abs(e - d), 0) / (k + 1e-6); d = Math.min(d, e) - h * h * k * .25; }
  }
  return d;
}
const boxDist = (p, x, y, z) => {
  const a = Math.max(p.lo[0] - x, 0, x - p.hi[0]), b = Math.max(p.lo[1] - y, 0, y - p.hi[1]), c = Math.max(p.lo[2] - z, 0, z - p.hi[2]);
  return Math.sqrt(a * a + b * b + c * c);
};
const SK = new Float64Array(64);
function surfaceInfo(L, x, y, z, out) {
  let best = 1e9, bp = L[0]; SK.fill(0);
  let dm = 1e9; const ds = surfaceInfo.ds;
  for (let i = 0; i < L.length; i++) {
    const p = L[i]; if (p.sub) { ds[i] = 1e3; continue; }
    const e = sdPrim(p, x, y, z); ds[i] = e;
    if (p.paint) continue;
    if (e < dm) dm = e; if (e < best) { best = e; bp = p; }
  }
  for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.sub || p.paint) continue; SK[p.bone] += Math.exp(-(ds[i] - dm) / .028); }
  for (let i = 0; i < L.length; i++) if (L[i].paint && ds[i] < 0) bp = L[i];
  out.p = bp; const c = bp.fcol ? bp.fcol(x, y, z) : bp.col; out.c = c;
  let tot = 0;
  for (let n = 0; n < 4; n++) {
    let bi = 0, bw = 0; for (let b = 0; b < 64; b++) if (SK[b] > bw) { bw = SK[b]; bi = b; }
    out.bi[n] = bi; out.bw[n] = bw; tot += bw; SK[bi] = 0;
  }
  for (let n = 0; n < 4; n++) out.bw[n] /= tot;
}
surfaceInfo.ds = new Float64Array(400);
function finishGeo(P, N, C, F, I, BI, BW) {
  const g = { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), F: new Float32Array(F), I: new Uint32Array(I) };
  if (BI) { g.BI = new Uint8Array(BI); g.BW = new Float32Array(BW); }
  return g;
}
// Every group is meshed on its own by surface nets, so its outline stays crisp against the others.
function meshSmooth(S, h0, alts = []) {
  const P = [], N = [], C = [], F = [], I = [], BI = [], BW = [];
  const all = [].concat(...S.groups), info = { c: null, p: null, bi: [0, 0, 0, 0], bw: [0, 0, 0, 0] };
  all.forEach((p, i) => { p.ix = i; });
  const AL = alts.map(a => ({ L: [].concat(...a.groups), C: [], F: [] }));
  S.groups.forEach((G, gi) => {
    if (!G.length) return; const of = (a, b) => S.hi && G.every(p => p.bone === a || p.bone === b), h = G.fine || (of(3, 3) ? .0064 : of(6, 9) ? .0066 : S.tight && of(2, 2) ? .0078 : h0);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let km = 0;
    for (const p of G) { km = Math.max(km, p.k); if (p.sub || p.paint) continue; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.lo[i]); hi[i] = Math.max(hi[i], p.hi[i]); } }
    const B = 6, pad = h * 2.5 + km * .3;
    const nb = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i] + 2 * pad) / h / B)), n = nb.map(v => v * B + 1);
    const o = lo.map(v => v - pad), nx = n[0], nxy = n[0] * n[1];
    const D = new Float32Array(nxy * n[2]).fill(1e3), act = new Array(nb[0] * nb[1] * nb[2]), near = [];
    const rad = B * h * .87;
    for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const cx = o[0] + (bx + .5) * B * h, cy = o[1] + (by + .5) * B * h, cz = o[2] + (bz + .5) * B * h;
      const L = []; let solid = false;
      for (const p of G) if (boxDist(p, cx, cy, cz) < rad + p.k + h) { L.push(p); if (!p.sub && !p.paint) solid = true; }
      if (!solid) continue;
      act[bx + nb[0] * (by + nb[1] * bz)] = L;
      const dc = sdList(L, cx, cy, cz), far = dc < -rad * 1.6 - km;
      if (dc > rad * 1.5 + km) continue;
      for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) {
        let q = bx * B + nx * (by * B + j) + nxy * (bz * B + k);
        for (let i = 0; i <= B; i++, q++) D[q] = far ? -1 : sdList(L, o[0] + (bx * B + i) * h, o[1] + (by * B + j) * h, o[2] + (bz * B + k) * h);
      }
    }
    const vid = new Int32Array(D.length).fill(-1);
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + nx * j + nxy * k; let m = 0;
      for (let c = 0; c < 8; c++) if (D[q + (c & 1) + nx * (c >> 1 & 1) + nxy * (c >> 2)] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) {
        if (c >> a & 1) continue; const e = c | 1 << a;
        if ((m >> c & 1) === (m >> e & 1)) continue;
        const d0 = D[q + (c & 1) + nx * (c >> 1 & 1) + nxy * (c >> 2)], d1 = D[q + (e & 1) + nx * (e >> 1 & 1) + nxy * (e >> 2)], t = d0 / (d0 - d1);
        sx += (c & 1) + (a === 0 ? t : 0); sy += (c >> 1 & 1) + (a === 1 ? t : 0); sz += (c >> 2) + (a === 2 ? t : 0); cnt++;
      }
      let x = o[0] + (i + sx / cnt) * h, y = o[1] + (j + sy / cnt) * h, z = o[2] + (k + sz / cnt) * h;
      const bk = Math.floor(i / B) + nb[0] * (Math.floor(j / B) + nb[1] * Math.floor(k / B)), L = act[bk]; if (!L) continue;
      const ar = h * 5;
      if (!near[bk]) { const cx = o[0] + (Math.floor(i / B) + .5) * B * h, cy = o[1] + (Math.floor(j / B) + .5) * B * h, cz = o[2] + (Math.floor(k / B) + .5) * B * h; near[bk] = all.filter(p => !p.sub && !p.paint && boxDist(p, cx, cy, cz) < rad + ar * 2); }
      let gx = 0, gy = 1, gz = 0;
      for (let it = 0; it < 2; it++) {
        const e = h * .35, a = sdList(L, x + e, y - e, z - e), b = sdList(L, x - e, y - e, z + e), c = sdList(L, x - e, y + e, z - e), f = sdList(L, x + e, y + e, z + e), d = (a + b + c + f) / 4;
        gx = a - b - c + f; gy = -a - b + c + f; gz = -a + b - c + f;
        const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
        if (it === 0) { const s = Math.max(-h * .6, Math.min(h * .6, d)); x -= gx * s; y -= gy * s; z -= gz * s; }
      }
      vid[q] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz);
      surfaceInfo(L, x, y, z, info);
      let ad = 1e3; const nr = near[bk], qx = x + gx * ar, qy = y + gy * ar, qz = z + gz * ar;
      for (let a = 0; a < nr.length; a++) { const e = sdPrim(nr[a], qx, qy, qz); if (e < ad) ad = e; }
      const ao = Math.max(.25, Math.min(1, ad / ar * .75 + .3));
      C.push(info.c[0], info.c[1], info.c[2]); let em = info.p.em; if (S.ink && !em && !G.clean) { const e = S.ink; em = -Math.max(0, Math.min(1, (sdList(L, x, y, z) - (sdList(L, x + e, y - e, z - e) + sdList(L, x - e, y - e, z + e) + sdList(L, x - e, y + e, z - e) + sdList(L, x + e, y + e, z + e)) / 4) / e * 2.5)); }
      F.push(em, info.p.kind, ao, (gi * .137 + .11) % 1);
      for (const a of AL) { const p = a.L[info.p.ix], c = p.fcol ? p.fcol(x, y, z) : p.col; a.C.push(c[0], c[1], c[2]); a.F.push(p.em, p.kind, ao, (gi * .137 + .11) % 1); }
      BI.push(...info.bi); BW.push(...info.bw);
    }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = i + nx * j + nxy * k, s = D[q] < 0;
      if (s !== (D[q + 1] < 0)) quad(vid[q - nx - nxy], vid[q - nxy], vid[q], vid[q - nx], s);
      if (s !== (D[q + nx] < 0)) quad(vid[q - 1 - nxy], vid[q - 1], vid[q], vid[q - nxy], s);
      if (s !== (D[q + nxy] < 0)) quad(vid[q - 1 - nx], vid[q - nx], vid[q], vid[q - 1], s);
    }
  });
  const g = finishGeo(P, N, C, F, I, BI, BW); g.alts = AL.map(a => ({ C: new Float32Array(a.C), F: new Float32Array(a.F) })); return g;
}
// Rest joints. The character faces +z, its left is +x.
function joints(p) {
  const a = [.62, -.78, 0], J = [], at = (q, d, l) => [q[0] + d[0] * l, q[1] + d[1] * l, q[2] + d[2] * l];
  J[0] = [0, p.hip, 0]; J[1] = [0, p.hip + p.belly, 0]; J[2] = [0, p.hip + p.chest, 0]; J[3] = [0, p.hip + p.neck, p.headZ || 0];
  J[4] = [p.shW, p.hip + p.sh, 0]; J[5] = at(J[4], a, p.up); J[6] = at(J[5], a, p.fo);
  J[10] = [p.hipW, p.hip - .04 * p.s, 0]; J[11] = [p.hipW, J[10][1] - p.th, 0]; J[12] = [p.hipW, J[11][1] - p.sn, 0];
  for (const [l, r] of [[4, 7], [5, 8], [6, 9], [10, 13], [11, 14], [12, 15]]) J[r] = [-J[l][0], J[l][1], J[l][2]];
  return J;
}
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Anatomical base: every muscle is its own primitive bound to its bone.
function body(S, J, o) {
  const m = o.m || 1, c = o.c, L = { mir: 1 };
  S.set({ k: .05 * (o.kk || 1) });
  const top = o.top || c, leg = o.leg || c, u = J[4][0], hy = J[0][1], cy = J[2][1], sy = J[4][1];
  S.ell([0, hy, 0], [J[10][0] + .038 * m, .1 * m, .092 * m], { bone: 0, col: leg });
  S.caps([0, hy + .03, 0], [0, cy, .005], .095 * m * (o.waist || 1), .115 * m * (o.waist || 1), { bone: 1, col: top });
  S.ell([0, (cy + sy) / 2 + .02, 0], [u * .86, (sy - cy) * .72, .115 * m], { bone: 2, col: top });
  S.box([u * .4, sy - .07 * m, .072 * m], [u * .4 + .012 * m, .062 * m, .036 * m], .032 * m, { ...L, bone: 2, col: top, k: .03 * m, rot: [-.12, .22, -.08] });
  S.caps([.03 * m, sy + .06 * m, -.02], [u * .9, sy + .01, -.01], .045 * m, .05 * m, { ...L, bone: 2, col: top });
  S.caps([0, sy, -.005], [J[3][0], J[3][1] + .03, J[3][2]], .055 * m, .05 * m, { bone: 3, col: o.skin });
  const a = J[4], b = J[5], w = J[6];
  S.ell([a[0] + .01, a[1], 0], [.075 * m, .078 * m, .075 * m], { ...L, bone: 4, col: o.arm || top });
  S.caps(a, b, .058 * m, .044 * m, { ...L, bone: 4, col: o.arm || top });
  S.ell(lerp3(a, b, .5).map((v, i) => v + (i === 2 ? .022 * m : 0)), [.05 * m, .085 * m, .045 * m], { ...L, bone: 4, col: o.arm || top, rot: [0, 0, .67] });
  S.caps(b, lerp3(b, w, .35), .046 * m, .05 * m, { ...L, bone: 5, col: o.fore || o.skin });
  S.caps(lerp3(b, w, .35), w, .05 * m, .033 * m, { ...L, bone: 5, col: o.fore || o.skin });
  const h = J[10], k = J[11], f = J[12];
  S.caps(h, k, .08 * m, .055 * m, { ...L, bone: 10, col: leg });
  S.ell([h[0] + .012, lerp3(h, k, .4)[1], .02], [.064 * m, .15 * m, .066 * m], { ...L, bone: 10, col: leg });
  S.caps(k, lerp3(k, f, .4), .055 * m, .056 * m, { ...L, bone: 11, col: o.shin || leg });
  S.ell([k[0], lerp3(k, f, .3)[1], -.026 * m], [.05 * m, .1 * m, .046 * m], { ...L, bone: 11, col: o.shin || leg });
  S.caps(lerp3(k, f, .4), f, .053 * m, .036 * m, { ...L, bone: 11, col: o.shin || leg });
}
function feet(S, J, c, m = 1, claw) {
  const f = J[12], fl = f[1] - .055 * m;
  S.set({ k: .02 });
  S.caps([f[0], f[1] - .015, -.025], [f[0], fl + .012, .1 * m], .05 * m, .042 * m, { mir: 1, bone: 12, col: c });
  S.box([f[0], fl - .015, .04 * m], [.052 * m, .02 * m, .13 * m], .018 * m, { mir: 1, bone: 12, col: c });
  if (claw) for (let i = -1; i < 2; i++) S.cone([f[0] + i * .034 * m, fl - .01, .19 * m], .05 * m, .02 * m, .001, .003, { mir: 1, bone: 12, col: claw, rot: [1.7, 0, 0] });
}
// Closed fist: palm, four fingers, thumb. dir = continuation of the forearm.
function fists(S, J, c, m = 1, claw) {
  const kf = S.hi ? .006 : .012, w = J[6], d = [.62, -.78, 0], P = (a, b, z) => [w[0] + d[0] * a + .78 * b, w[1] + d[1] * a + .62 * b, w[2] + z];
  S.set({ k: kf, bone: 6, mir: 1, col: c });
  S.ell(P(.04 * m, 0, 0), [.042 * m, .05 * m, .045 * m], { rot: [0, 0, .67] });
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * .023 * m;
    if (claw) S.curve([P(.07 * m, 0, z), P(.13 * m, .02 * m, z * 1.5), P(.2 * m, -.03 * m, z * 1.8)], .016 * m, .003, { col: i % 1 ? c : claw });
    else { S.caps(P(.07 * m, .028 * m, z), P(.085 * m, -.012 * m, z), .0145 * m, .014 * m); S.caps(P(.085 * m, -.012 * m, z), P(.05 * m, -.036 * m, z), .014 * m, .013 * m); }
  }
  S.caps(P(.03 * m, -.025 * m, .04 * m), P(.075 * m, -.032 * m, .03 * m), .016 * m, .014 * m);
  S.set({ mir: 0 });
}
// Skull, jaw, nose, lips, ears, sockets; eyes, brows and the line of the mouth are painted by the shader.
function visage(S, [x, y, z], r, col, o) {
  const E = (a, b, q) => S.ell([a[0] * r, y + a[1] * r, z + a[2] * r], b.map(v => v * r), q), C = (a, b, r0, r1, q) => S.caps([a[0] * r, y + a[1] * r, z + a[2] * r], [b[0] * r, y + b[1] * r, z + b[2] * r], r0 * r, r1 * r, q), M = (k, e) => ({ mir: 1, k: r * k, ...e }); void x;
  S.set({ bone: 3, k: r * .2, col });
  E([0, .16, -.08], [.79, .92, .95]); E([0, -.34, .16], [.55, .56, .62]); C([.43, -.50, .20], [.17, -.80, .56], .185, .14, M(.15)); E([0, -.80, .58], [.19, .14, .17], { k: r * .12 });
  E([.45, -.17, .52], [.20, .13, .22], M(.18)); E([.34, .05, .90], [.21, .135, .15], M(.14, { sub: 1 })); E([.335, .035, .655], [.185, .125, .155], M(.05));
  C([.13, .215, .845], [.52, .235, .66], .075, .06, M(.10)); C([0, .16, .845], [0, -.15, 1.0], .058, .085, { k: r * .09 }); E([0, -.205, 1.0], [.098, .082, .098], { k: r * .06 }); E([.092, -.232, .90], [.062, .058, .092], M(.045)); E([.052, -.292, .955], [.030, .024, .046], M(.03, { sub: 1 }));
  C([.02, -.425, .862], [.17, -.462, .765], .042, .020, M(.045)); C([0, -.525, .845], [.14, -.500, .775], .050, .022, M(.045)); E([.33, -.42, .62], [.16, .20, .18], M(.16));
  E([.81, .0, -.06], [.075, .20, .135], M(.05)); E([.90, .02, -.02], [.045, .12, .075], M(.04, { sub: 1 })); E([.80, -.17, .0], [.05, .06, .06], M(.05));
}
// A lighter copy of a sculpture: vertices that share a cell, a part and a side become one.
function thin(g, c, cf = c) { // cf: a finer cell for heads and hands
  if (Array.isArray(c)) [c, cf] = c;
  const M = new Map(), n = g.P.length / 3, to = new Int32Array(n), P = [], N = [], C = [], F = [], BI = [], BW = [], cn = [], I = [];
  for (let i = 0; i < n; i++) {
    const j = i * 3, q = i * 4, fi = cf < c && (g.BI[q] === 3 || g.BI[q] === 6 || g.BI[q] === 9), e0 = fi ? cf : c, nx = g.N[j], ny = g.N[j + 1], nz = g.N[j + 2], ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), sd = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
    const k = cf < c ? ((((Math.floor(g.P[j] / e0) + 256) * 512 + Math.floor(g.P[j + 1] / e0) + 16) * 512 + Math.floor(g.P[j + 2] / e0) + 256) * 6 + sd) * 2 + fi + Math.round(g.F[q + 3] * 1000) * 2e9 + Math.round((g.C[j] * 5 + g.C[j + 1] * 11 + g.C[j + 2] * 23) * 20 % 1 * 89) * 1e13 : (((Math.floor(g.P[j] / c) + 64) * 128 + Math.floor(g.P[j + 1] / c) + 8) * 128 + Math.floor(g.P[j + 2] / c) + 64) * 6 + sd + Math.round(g.F[q + 3] * 1000) * 2e7; let v = M.get(k);
    if (v === undefined) { v = cn.length; M.set(k, v); cn.push(0); P.push(0, 0, 0); N.push(0, 0, 0); C.push(0, 0, 0); F.push(g.F[q], g.F[q + 1], 0, g.F[q + 3]); for (let e = 0; e < 4; e++) { BI.push(g.BI[q + e]); BW.push(g.BW[q + e]); } }
    to[i] = v; cn[v]++; for (let e = 0; e < 3; e++) { P[v * 3 + e] += g.P[j + e]; N[v * 3 + e] += g.N[j + e]; C[v * 3 + e] += g.C[j + e]; } F[v * 4 + 2] += g.F[q + 2];
  }
  cn.forEach((m, v) => { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let e = 0; e < 3; e++) { P[v * 3 + e] /= m; C[v * 3 + e] /= m; N[v * 3 + e] /= l; } F[v * 4 + 2] /= m; });
  for (let i = 0; i < g.I.length; i += 3) { const a = to[g.I[i]], b = to[g.I[i + 1]], d = to[g.I[i + 2]]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  return finishGeo(P, N, C, F, I, BI, BW);
}

/* ---------- the four peoples ---------- */
const PROP = {
  norse: { s: 1, hip: .97, belly: .1, chest: .265, sh: .51, neck: .61, shW: .212, hipW: .105, up: .3, fo: .28, th: .435, sn: .425 },
  saxon: { s: 1, hip: .95, belly: .1, chest: .26, sh: .5, neck: .6, shW: .203, hipW: .1, up: .29, fo: .28, th: .425, sn: .415 },
  frank: { s: 1, hip: .96, belly: .1, chest: .26, sh: .5, neck: .6, shW: .205, hipW: .1, up: .29, fo: .275, th: .43, sn: .42 },
  roman: { s: 1, hip: .94, belly: .1, chest: .26, sh: .495, neck: .593, shW: .203, hipW: .1, up: .287, fo: .27, th: .42, sn: .41 }
};
for (const k in PROP) PROP[k].J = joints(PROP[k]);
// Dyes brighter than white stand for the colours of the army: main, dark, light. Each man takes his own on the field.
const T0 = [2, 0, 0], T1 = [0, 2, 0], T2 = [0, 0, 2];
const IRON = 0x9b9da4, STEEL = 0xb9bbc0, GOLD = 0xd9a11e, LEA = 0x5a4634, LEA2 = 0x4e3a2a, DARK = 0x17171c, MAIL = 1.8, LAM = 2.3, FUR = .3;
const SKIN = { norse: 0xdac3a2, saxon: 0xdac3a2, frank: 0xcfae88, roman: 0xc8a27c }, HAIR = { norse: 0xb98a4a, saxon: 0xb9853a, frank: 0x5a4028, roman: 0x1e1a18 };

function soldier(cult, role, h0 = .0125) {
  const S = new Sculpt(); S.hi = 1; const J = PROP[cult].J, r = .105, H = [0, J[3][1] + .13, .015], a = J[4], b = J[5], w = J[6], hy = J[0][1], cy = J[2][1], sy = J[4][1], hx = J[10][0], ty = J[10][1], arm = [0, 0, .67], M = { mir: 1 }, skin = SKIN[cult], hair = HAIR[cult];
  const g = o => S.group(Object.assign({ kind: 0, em: 0, mir: 0, paint: 0, sub: 0, k: .012 }, o)), pl = (n, d) => (x, y, z) => Math.sin(Math.atan2(z, x) * n) * d;
  const gather = (x, y, z) => { const s = (Math.abs(x) - a[0]) * .62 - (y - a[1]) * .78, q = Math.atan2(z, (Math.abs(x) - a[0]) * .78 + (y - a[1]) * .62); return Math.sin(s * 74 + Math.sin(q * 2 + s * 9) * 1.5) * .0038 + Math.sin(s * 41 - q * 1.6 + 1) * .0042; };
  const soft = c => c === IRON ? {} : { ripple: gather };
  const sleeve = (c, r0, r1, l, fr = .5) => S.cone(lerp3(a, b, fr), l, r1, r0, .012, { ...M, bone: 4, rot: arm, col: c, ...soft(c) }), cuff = (c, r0, r1, l, at) => S.cone(lerp3(b, w, at), l, r1, r0, .01, { ...M, bone: 5, rot: arm, col: c, ...soft(c) });
  const skirt = (c, len, r0, r1, n = 8, d = .006) => { S.cone([0, hy - .05, 0], .13, r0 + .03, r0 - .02, .012, { bone: 0, col: c, k: .05, ripple: pl(n, d) }); S.cone([hx + .012, ty - len / 2, 0], len / 2, r1, r0 * .72, .012, { ...M, bone: 10, col: c, k: .05, ripple: (x, y, z) => Math.sin(Math.atan2(z, x - Math.sign(x) * hx) * n) * d }); };
  const hem = (c, y, th = .012) => { const G = S.groups[S.groups.length - 1], n = G.length; S.box([hx + .012, ty - y, 0], [.34, Math.max(.0085, th * 1.05), .34], .001, { ...M, paint: 1, bone: 10, col: c }); const band = G.splice(n); [...S.groups].reverse().find(q => q.some(p => p.bone === 10 && !p.paint)).push(...band); };
  const belt = (c, th = .02, rad = .15, bk = GOLD) => { g({ k: .008 }); S.tor([0, hy + .075, 0], rad, th, { bone: 0, col: c }); S.box([0, hy + .072, rad + .016], [.026, .022, .016], .01, { bone: 0, col: bk, kind: 1 }); S.box([.085, hy - .02, rad - .002], [.014, .085, .008], .006, { bone: 0, col: c, rot: [.05, 0, .1] }); };
  const face = () => { g({ k: .02 }); visage(S, H, r, skin, {}); };
  const coif = (k = 1) => { g({ bone: 3, k: .03, col: IRON, kind: MAIL }); S.ell([0, H[1] + r * .2, H[2] - r * .34], [r * 1.02 * k, r * 1.12, r * .96]); S.ell([0, H[1] - r * .62, H[2] - r * .1], [r * .92 * k, r * .5, r * .86]); S.cone([0, sy + .06, -.004], .05, .135, .085, .012, { bone: 2, k: .04 }); };
  const curls = c => { g({ k: .03, bone: 3, col: c }); S.ell([0, H[1] + r * .1, H[2] - r * .42], [r * .93, r * 1.0, r * .72]); for (let i = 0; i < 9; i++) { const u = (i / 8 - .5) * 3.6, s = Math.sin(u), q = -Math.cos(u); S.curve([[s * r * .85, H[1] + r * .3, H[2] + q * r * .8], [s * r * 1.04, H[1] - r * .4, H[2] + q * r], [s * r * .93, H[1] - r * 1.05, H[2] + q * r * 1.02]], r * .19, r * .06); } };
  const beard = (c, l, n = 7, wd = .55) => { g({ bone: 3, k: .02, col: c }); S.ell([0, H[1] - r * .72, H[2] + r * .42], [r * .56, r * .36, r * .42]); for (let i = 0; i < n; i++) { const q = (i / (n - 1) - .5) * 2, y = H[1] - r * .7, L = l * (1 - Math.abs(q) * .45); S.curve([[q * r * wd, y, H[2] + r * (.75 - Math.abs(q) * .35)], [q * r * wd * .9, y - r * L * .55, H[2] + r * (.95 - Math.abs(q) * .3)], [q * r * wd * .5, y - r * L, H[2] + r * .85]], r * .15, r * .03); } tash(c); };
  const tash = c => S.curve([[r * .05, H[1] - r * .33, H[2] + r * .98], [r * .34, H[1] - r * .42, H[2] + r * .9], [r * .56, H[1] - r * .85, H[2] + r * .72]], r * .1, r * .03, { ...M, bone: 3, col: c });
  const boots = (c, m = 1) => { g({ k: .02 }); feet(S, J, c, m); }, wraps = (c, x = .055) => { g({ k: .006, col: c }); for (let i = 0; i < 8; i++) S.tor([hx, J[11][1] - .08 - i * .038, -.006], x + .007 - i * .0028, .0085, { ...M, bone: 11, rot: [.22, 0, .1] }); };
  // open boots of the legion: a sole, straps over a bare foot, straps up the ankle
  const caligae = () => { g({ k: .02 }); feet(S, J, skin, .96); g({ k: .006, col: LEA }); const f = J[12], fl = f[1] - .055; S.box([f[0], fl - .026, .04], [.055, .014, .137], .012, { ...M, bone: 12 }); for (let i = 0; i < 4; i++) S.tor([f[0], fl + .012 + i * .012, .115 - i * .045], .047, .0075, { ...M, bone: 12, rot: [1.15 - i * .22, 0, 0] }); for (let i = 0; i < 4; i++) S.tor([hx, f[1] + .02 + i * .034, -.004], .046 + i * .003, .0075, { ...M, bone: 11, rot: [i % 2 ? .25 : -.15, 0, 0] }); };
  const hands = (c, m = 1) => { g({ k: .012 }); fists(S, J, c, m); };
  const conical = (c, hgt, nasal, trim = GOLD) => { g({ bone: 3, k: .014, col: c, kind: 1 }); const y = H[1] + r * .42; S.cone([0, y + hgt / 2 * r, H[2] - r * .1], hgt / 2 * r, r * 1.04, r * .16, .014); S.ell([0, y + r * .28, H[2] - r * .1], [r * 1.07, r * .62, r * 1.07]); S.group({ k: .006, col: trim }); S.tor([0, y, H[2] - r * .1], r * 1.09, .012); for (const q of [0, 1.5708]) S.tor([0, y - r * .1, H[2] - r * .1], r * 1.02, .0085, { rot: [0, q, 1.5708] }); S.box([0, y - r * 1.05, H[2] - r * .1], [r * 2, r * 1.0, r * 2], .001, { sub: 1, k: .002 }); if (nasal) { S.group({ k: .008, col: c }); S.box([0, H[1] + r * .08, H[2] + r * 1.13], [.0135, r * .42, .008], .006, { rot: [-.05, 0, 0] }); } };
  const kettle = c => { g({ bone: 3, k: .02, col: c, kind: 1 }); S.ell([0, H[1] + r * .72, H[2] - r * .06], [r * 1.02, r * .72, r * 1.05]); S.cone([0, H[1] + r * .56, H[2] - r * .04], .012, r * 1.72, r * 1.05, .008); S.box([0, H[1] + r * 1.36, H[2] - r * .06], [.008, .02, r * .8], .008); g({ bone: 3, k: .006, col: LEA }); S.tor([0, H[1] + r * .72, H[2] - r * .06], r * 1.07, .009); };
  const hood = c => { g({ k: .03, bone: 3, col: c }); S.ell([0, H[1] + r * .24, H[2] - r * .3], [r * 1.10, r * 1.14, r * .98]); S.ell([0, H[1] - r * .86, H[2] + r * .02], [r * .86, r * .34, r * .80]); S.caps([0, H[1] + r * .7, H[2] - r * .8], [0, H[1] + r * .2, H[2] - r * 1.9], r * .5, r * .12); S.cone([0, sy + .04, -.004], .085, .225, .10, .014, { bone: 2, ripple: pl(9, .009) }); S.box([0, sy - .035, 0], [.4, .009, .4], .001, { paint: 1, bone: 2, col: T2 }); };
  const cap = (c, tr) => { curls(hair); g({ k: .02, bone: 3, col: c }); S.ell([0, H[1] + r * .72, H[2] - r * .1], [r * 1.0, r * .55, r * 1.0]); S.ell([r * .2, H[1] + r * 1.2, H[2] + r * .02], [r * .42, r * .27, r * .46]); g({ k: .01, bone: 3, col: tr }); S.tor([0, H[1] + r * .50, H[2] - r * .1], r * 1.0, .016, { ripple: pl(26, .002) }); };
  const quiver = () => { g({ k: .01, bone: 2, col: LEA }); S.cone([-.10, cy + .15, -.225], .24, .046, .056, .008, { rot: [.12, 0, -.34] }); S.set({ col: LEA2 }); S.tor([-.021, cy + .36, -.198], .056, .010, { rot: [.12, 0, -.34] }); S.tor([-.115, cy + .11, -.23], .052, .009, { rot: [.12, 0, -.34] }); for (let i = 0; i < 7; i++) { const u = i * 2.4, q = .012 + .009 * (i % 3), x = -.012 + Math.cos(u) * q, z = -.196 + Math.sin(u) * q; S.set({ col: 0xb09468, k: .002 }); S.caps([x, cy + .34, z], [x + .044, cy + .475 + (i % 3) * .012, z + .016], .0045, .0045); S.set({ col: i % 3 ? 0xe8e0cc : T0 }); S.box([x + .034, cy + .445 + (i % 3) * .012, z + .012], [.012, .030, .0035], .003, { rot: [.12, u, -.34] }); } g({ k: .012, bone: 2, col: LEA }); S.curve([[-a[0] * .55, sy + .07, .02], [-.02, sy - .10, .215], [.17, cy - .12, .09]], .017, .017); S.curve([[-a[0] * .55, sy + .07, -.03], [-.03, sy - .1, -.215], [.17, cy - .12, -.07]], .017, .017); };
  const bald = c => { g({ k: .01, col: c, bone: 2 }); S.curve([[-a[0] * .75, sy + .055, 0], [-a[0] * .25, sy - .11, .25], [.165, cy - .16, .08]], .015, .015); S.curve([[-a[0] * .75, sy + .055, -.02], [-a[0] * .25, sy - .11, -.21], [.165, cy - .16, -.07]], .015, .015); };
  const scab = c => { g({ k: .008, bone: 0 }); S.box([hx + .115, hy - .16, -.10], [.014, .36, .027], .01, { col: c, rot: [.5, 0, .10] }); S.box([hx + .150, hy - .46, -.27], [.017, .035, .031], .01, { col: GOLD, kind: 1, rot: [.5, 0, .10] }); S.box([hx + .088, hy + .15, .075], [.017, .02, .031], .01, { col: GOLD, kind: 1, rot: [.5, 0, .10] }); };
  const tunic = (c, trim, o = {}) => { g({ k: .03, col: c }); S.cone([0, cy + .09, 0], .2, .148, .193, .015, { bone: 2, ripple: pl(20, .0045) }); sleeve(c, .078, .088, .17); if (!o.short) cuff(c, .07, .06, .12, .42); skirt(c, o.len || .27, .176, o.r1 || .185, 9, .008); if (trim) hem(trim, (o.len || .27) - .035, .02); if (trim && !o.short) S.tor(lerp3(b, w, .74), .057, .009, { ...M, bone: 5, rot: arm, col: trim, k: .004 }); if (trim) { g({ k: .012, bone: 2, col: trim }); S.tor([0, sy + .055, .006], .098, .014, { rot: [.18, 0, 0] }); S.box([0, sy - .035, .182], [.016, .075, .012], .008, { rot: [-.12, 0, 0] }); } };
  const byrnie = (len, long, scale = 1) => { g({ k: .03, col: IRON, kind: MAIL }); S.cone([0, cy + .1, 0], .19, .15 * scale, .2, .015, { bone: 2 }); sleeve(IRON, .082, .1, .17); if (long) cuff(IRON, .068, .060, .12, .42); skirt(IRON, len, .188, .19, 7, .004); };
  const gambeson = (c, trim) => { const q = (x, y, z) => Math.abs(Math.sin(Math.atan2(z, x) * 11)) * .007, qs = (x, y, z) => { const u = Math.atan2(z, (Math.abs(x) - a[0]) * .78 + (y - a[1]) * .62); return Math.abs(Math.sin(u * 5)) * .005; }; g({ k: .03, col: c }); S.cone([0, cy + .08, 0], .21, .162, .21, .02, { bone: 2, ripple: q }); S.cone(lerp3(a, b, .5), .19, .1, .092, .012, { ...M, bone: 4, rot: arm, ripple: qs }); S.cone(lerp3(b, w, .45), .13, .074, .086, .01, { ...M, bone: 5, rot: arm, ripple: qs }); S.cone([0, hy - .06, 0], .15, .215, .16, .015, { bone: 0, ripple: q }); S.cone([hx + .01, ty - .17, 0], .16, .185, .155, .014, { ...M, bone: 10, k: .05, ripple: q }); hem(trim, .31, .02); g({ k: .012, bone: 2, col: trim }); S.tor([0, sy + .06, .006], .105, .018, { rot: [.18, 0, 0] }); };
  // hoops of steel that slide over one another, and shoulder plates
  const segments = c => { g({ k: .006, col: c, kind: 1, bone: 2 }); const st = (x, y) => { const q = ((y - cy) * 19 % 1 + 1) % 1; return q * .010 - .006; }; S.cone([0, cy + .055, 0], .165, .160, .206, .012, { ripple: st }); S.cone([0, cy - .13, 0], .045, .166, .160, .010, { bone: 1, ripple: st }); const sh = (x, y, z) => { const q = (Math.hypot(Math.abs(x) - a[0] * .35, y - sy + .10) * 21 % 1 + 1) % 1; return q * .011 - .006; }; g({ k: .006, col: c, kind: 1 }); S.ell([a[0] * .72, sy + .012, -.002], [.128, .082, .128], { ...M, bone: 2, ripple: sh }); g({ k: .006, col: c, kind: 1 }); S.ell([a[0] + .035, sy - .022, 0], [.105, .108, .118], { ...M, bone: 4, ripple: sh }); g({ k: .004, col: GOLD, kind: 1, bone: 2 }); for (let i = 0; i < 4; i++) S.box([.030, cy - .055 + i * .055, .176 + i * .0095], [.011, .009, .010], .005, M); for (const z of [-1, 1]) S.box([.125, sy - .045, z * .165], [.013, .020, .008], .005, M); };
  const galea = (c, crest) => {
    g({ bone: 3, k: .012, col: c, kind: 1 }); S.ell([0, H[1] + r * .60, H[2] - r * .06], [r * 1.10, r * .74, r * 1.14]); S.ell([0, H[1] + r * .06, H[2] - r * .52], [r * 1.00, r * .80, r * .70]); S.box([0, H[1] - r * .1, H[2] + r * .92], [r * .72, r * .48, r * .5], .004, { sub: 1, k: .004 });
    g({ bone: 3, k: .008, col: c, kind: 1 }); S.box([0, H[1] - r * .70, H[2] - r * 1.12], [r * 1.02, .0075, r * .50], .006, { rot: [-.30, 0, 0] }); S.box([r * .845, H[1] - r * .42, H[2] + r * .30], [.008, r * .52, r * .34], .007, { ...M, rot: [.12, -.30, -.10] });
    g({ bone: 3, k: .005, col: GOLD, kind: 1 }); S.box([0, H[1] + r * .44, H[2] + r * 1.12], [r * .80, .0085, r * .13], .006); S.tor([0, H[1] + r * .47, H[2] - r * .05], r * 1.10, .0085); S.tor([r * .94, H[1] - r * .02, H[2] - r * .06], r * .22, .0065, { ...M, rot: [0, 0, 1.5708] }); S.ell([r * .865, H[1] - r * .30, H[2] + r * .34], [.008, .013, .013], M); S.ell([r * .80, H[1] - r * .66, H[2] + r * .42], [.008, .013, .013], M); S.box([0, H[1] + r * .74, H[2] + r * 1.0], [r * .5, .006, .008], .004, { rot: [-.45, 0, 0] });
    if (crest) { g({ bone: 3, k: .006, col: T0 }); const br = (x, y, z) => Math.sin(Math.atan2(y - H[1] - r * .55, z - H[2]) * 46) * .0045; if (crest > 1) { S.tor([0, H[1] + r * .62, H[2] - r * .10], r * 1.30, .052, { rot: [1.5708, 0, 0], ripple: (x, y, z) => Math.sin(Math.atan2(y - H[1] - r * .62, x) * 46) * .0045 + Math.max(0, Math.abs(z - H[2] + r * .10) - .020) * .8 }); } else S.tor([0, H[1] + r * .62, H[2] - r * .10], r * 1.30, .052, { rot: [0, 0, 1.5708], ripple: (x, y, z) => br(x, y, z) + Math.max(0, Math.abs(x) - .020) * .8 }); S.box([0, H[1] - r * .55, H[2]], [r * 2.4, r * 1.25, r * 2.6], .002, { sub: 1, k: .002 }); g({ bone: 3, k: .004, col: GOLD, kind: 1 }); S.caps([0, H[1] + r * 1.30, H[2] - r * .08], [0, H[1] + r * 1.52, H[2] - r * .08], .012, .016); }
  };

  const shod = 0x5a4634;
  if (cult === 'norse' && role === 'levy') {
    body(S, J, { c: T0, skin, top: T0, arm: T0, fore: T0, leg: 0x55483a, shin: 0x55483a, m: .95 }); face(); tunic(T0, T2, { len: .30 }); belt(LEA); cap(T1, 0x8d8472); beard(hair, .85); hands(skin); boots(shod); wraps(0x8d8472);
  } else if (cult === 'norse' && role === 'warrior') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: T1, leg: 0x55483a, shin: 0x55483a, m: 1.06 }); S.set({ kind: 0 }); face(); g({ k: .03, col: T0 }); skirt(T0, .38, .182, .195, 9, .008); hem(T2, .35, .018); cuff(T1, .066, .060, .11, .42); byrnie(.25, 0, 1.04); belt(LEA, .022, .158); coif(1.03); beard(hair, 1.75, 9, .66);
    g({ bone: 3, k: .014, col: STEEL, kind: 1 }); S.ell([0, H[1] + r * .60, H[2] - r * .08], [r * 1.09, r * .80, r * 1.12]); S.box([0, H[1] - r * .55, H[2] + r * .4], [r * 1.4, r * .75, r * 1.2], .003, { sub: 1, k: .004 }); g({ bone: 3, k: .006, col: GOLD, kind: 1 }); S.tor([0, H[1] + r * .30, H[2] - r * .08], r * 1.12, .011); S.tor([0, H[1] + r * .30, H[2] - r * .08], r * 1.09, .012, { rot: [0, 0, 1.5708] }); S.box([0, H[1] - r * .75, H[2]], [r * 1.5, r * 1.02, r * 1.6], .001, { sub: 1, k: .001 });
    g({ k: .008, bone: 3, col: STEEL, kind: 1 }); S.tor([r * .37, H[1] + r * .04, H[2] + r * .95], r * .27, .0105, { ...M, rot: [1.42, -.22, 0] }); S.box([r * .36, H[1] + r * .27, H[2] + r * .99], [r * .34, .009, .010], .006, { ...M, rot: [0, .30, .06] }); S.box([0, H[1] - r * .04, H[2] + r * 1.13], [.0125, r * .36, .009], .006); hands(skin, 1.06); boots(shod, 1.05); wraps(0x8d8472, .058);
  } else if (cult === 'norse' && role === 'heavy') {
    const fur = (x, y, z) => Math.sin(x * 92 + y * 41) * Math.sin(z * 83 - y * 71) * .007, F = 0x4b3f36;
    body(S, J, { c: skin, skin, top: skin, arm: skin, fore: skin, leg: 0x55483a, shin: 0x4a3c30, m: 1.13 }); face(); g({ k: .03 }); skirt(T0, .24, .185, .19, 8, .008); hem(T1, .205, .02); belt(LEA2, .03, .152);
    g({ k: .03, bone: 2, col: F, kind: FUR }); S.ell([0, sy + .025, -.03], [a[0] + .085, .105, .165], { ripple: fur }); S.ell([0, cy + .10, -.125], [.205, .27, .085], { ripple: fur }); S.ell([a[0] + .025, sy - .012, -.01], [.112, .105, .118], { ...M, bone: 4, ripple: fur }); for (const e of [-1, 1]) S.curve([[e * .125, sy + .03, .10], [e * .105, sy - .13, .175], [e * .085, cy - .06, .165]], .046, .026, { ripple: fur });
    g({ k: .02, bone: 3, col: F, kind: FUR }); S.ell([0, H[1] + r * .34, H[2] - r * .34], [r * 1.18, r * 1.16, r * 1.06], { ripple: fur }); S.ell([0, H[1] + r * 1.05, H[2] + r * .20], [r * .80, r * .46, r * .80], { ripple: fur }); S.ell([0, H[1] + r * .98, H[2] + r * 1.05], [r * .36, r * .26, r * .62]); S.cone([r * .56, H[1] + r * 1.58, H[2] - r * .10], r * .30, r * .24, r * .03, .006, { ...M, rot: [-.2, 0, -.25] }); S.set({ col: DARK, kind: 0, k: .004 }); S.ell([0, H[1] + r * 1.05, H[2] + r * 1.63], [r * .16, r * .12, r * .10]); S.ell([r * .33, H[1] + r * 1.26, H[2] + r * .80], [r * .10, r * .06, r * .08], M); g({ bone: 3, k: .002, col: 0xe8e0cc }); for (const [x, z] of [[.24, 1.40], [.30, 1.12], [.33, .88]]) S.cone([r * x, H[1] + r * .72, H[2] + r * z], r * .11, r * .015, r * .055, .002, M);
    beard(hair, 1.9, 9, .7); g({ k: .012, col: LEA }); S.cone(lerp3(b, w, .58), .085, .052, .064, .008, { ...M, bone: 5, rot: arm }); for (let i = 0; i < 3; i++) S.tor(lerp3(b, w, .36 + i * .2), .064 - i * .005, .006, { ...M, bone: 5, rot: arm, col: 0xb8a47c }); S.tor(lerp3(a, b, .72), .062, .010, { ...M, bone: 4, rot: arm, col: GOLD, kind: 1 }); bald(T0); hands(skin, 1.12); boots(shod, 1.08); g({ k: .02, col: F, kind: FUR }); S.cone([hx, J[11][1] - .24, -.004], .13, .062, .078, .012, { ...M, bone: 11, ripple: fur });
  } else if (cult === 'norse') {
    const C = 0x7d6a4c; body(S, J, { c: C, skin, top: C, arm: C, fore: C, leg: 0x55483a, shin: 0x55483a, m: .94 }); face(); tunic(C, T0, { len: .26 }); belt(LEA); hood(T0); beard(hair, .6, 6, .5); quiver(); hands(skin); boots(shod); wraps(0x8d8472); g({ k: .01, col: LEA }); S.cone(lerp3(b, w, .6), .075, .050, .058, .008, { bone: 5, rot: arm });
  } else if (cult === 'saxon' && role === 'levy') {
    body(S, J, { c: T0, skin, top: T0, arm: T0, fore: T0, leg: 0x6f6758, shin: 0x6f6758, m: .95 }); face(); tunic(T0, 0xcbb98e, { len: .25 }); belt(LEA2); curls(hair); g({ k: .02, bone: 3, col: 0x9a8660 }); S.ell([0, H[1] + r * .72, H[2] - r * .1], [r * 1.0, r * .55, r * 1.0]); S.ell([0, H[1] + r * 1.22, H[2] + r * .22], [r * .40, r * .34, r * .42]); g({ k: .01, bone: 3, col: T1 }); S.tor([0, H[1] + r * .50, H[2] - r * .1], r * 1.0, .015); g({ bone: 3, k: .02 }); tash(hair); S.box([0, H[1] - r * .4, H[2] + r * .8], [.002, .002, .002], .001, { col: hair }); hands(skin); boots(shod); wraps(0xb8ac90);
  } else if (cult === 'saxon' && role === 'warrior') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: 0xb9a680, leg: 0x6f6758, shin: 0x6f6758, m: 1.03 }); S.set({ kind: 0 }); face(); g({ k: .03 }); skirt(T0, .36, .18, .192, 9, .008); hem(0xe0d4b4, .33, .018); cuff(0xb9a680, .067, .060, .12, .42); byrnie(.24, 0); belt(LEA, .022, .155); scab(LEA2); coif(); g({ bone: 3, k: .02 }); tash(hair); S.curve([[r * .5, H[1] - r * .7, H[2] + r * .76], [r * .55, H[1] - r * 1.0, H[2] + r * .74]], r * .05, r * .02, { ...M, col: hair }); conical(STEEL, 1.15, 1); hands(skin); boots(shod); wraps(0xb8ac90);
  } else if (cult === 'saxon' && role === 'heavy') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: 0x55524e, shin: 0x55524e, m: 1.10 }); S.set({ kind: 0 }); face(); g({ k: .03 }); skirt(T0, .47, .19, .205, 9, .008); hem(GOLD, .44, .018); byrnie(.36, 1, 1.05); belt(LEA, .026, .160); coif(1.04); beard(hair, 1.9, 9, .68); conical(0xc9b06a, 1.3, 1, STEEL);
    g({ k: .02, col: GOLD, kind: LAM }); S.cone([a[0] + .035, sy - .025, 0], .080, .120, .070, .012, { ...M, bone: 4, rot: arm }); S.cone([0, sy + .025, 0], .055, .205, .110, .012, { bone: 2 }); g({ k: .008, col: T0, bone: 4 }); S.tor([a[0] + .083, sy - .088, 0], .118, .010, { ...M, rot: arm }); g({ k: .01, col: LEA }); S.cone(lerp3(b, w, .56), .095, .054, .068, .008, { ...M, bone: 5, rot: arm }); hands(LEA, 1.10); boots(shod, 1.06); g({ k: .02, col: IRON, kind: 1 }); S.cone([hx, J[11][1] - .20, .006], .14, .052, .068, .008, { ...M, bone: 11 });
  } else if (cult === 'saxon') {
    const C = 0x6c7046; body(S, J, { c: C, skin, top: C, arm: C, fore: C, leg: 0x6f6758, shin: 0x6f6758, m: .94 }); face(); tunic(C, T0, { len: .25 }); belt(LEA); hood(T0); g({ bone: 3, k: .02 }); tash(hair); quiver(); hands(skin); boots(shod); wraps(0xb8ac90); g({ k: .01, col: LEA }); S.cone(lerp3(b, w, .6), .075, .050, .058, .008, { bone: 5, rot: arm });
  } else if (cult === 'frank' && role === 'levy') {
    body(S, J, { c: T0, skin, top: T0, arm: T0, fore: T0, leg: 0x6e6a66, shin: 0x6e6a66, m: 1.0 }); face(); gambeson(T0, T1); belt(LEA, .02, .172); g({ k: .03, bone: 3, col: 0xb9a680 }); S.ell([0, H[1] + r * .1, H[2] - r * .34], [r * 1.02, r * 1.05, r * .92]); S.ell([0, H[1] - r * .8, H[2] + r * .0], [r * .84, r * .36, r * .78]); conical(IRON, 1.05, 1, LEA2); hands(skin); boots(shod);
  } else if (cult === 'frank' && role === 'warrior') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: 0x6e6a66, shin: IRON, m: 1.04 }); S.set({ kind: 0 }); face(); g({ k: .03 }); skirt(T0, .47, .182, .20, 9, .007); hem(GOLD, .44, .016); byrnie(.38, 1); belt(LEA, .02, .155); bald(T0); scab(T1); coif(); conical(STEEL, 1.4, 1); hands(LEA, 1.05); boots(LEA2);
  } else if (cult === 'frank' && role === 'heavy') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: IRON, shin: IRON, m: 1.08 }); S.set({ kind: 0 }); coif(1.02); g({ k: .03, col: T0 }); S.cone([0, cy + .08, 0], .22, .155, .195, .016, { bone: 2, ripple: pl(11, .004) }); skirt(T0, .52, .2, .225, 7, .010); hem(T2, .485, .016); S.tight = 1; const Y = cy + .11; g({}); S.groups.pop(); { const G = S.groups.find(q => q.some(p => p.bone === 2 && !p.paint && p.t === 4 && p.col === T0)); S.groups.push(G); for (const [ex, ey] of [[.021, .098], [.078, .021]]) S.box([0, Y, .2], [ex, ey, .12], .001, { paint: 1, col: T2, bone: 2 }); S.groups.pop(); }
    belt(DARK, .018, .160); bald(LEA); g({ bone: 3, k: .01, col: STEEL, kind: 1 }); S.cone([0, H[1] + r * .2, H[2]], r, r * 1.02, r * 1.12, .014); S.cone([0, H[1] + r * 1.3, H[2]], r * .1, r * 1.1, r * .86, .012); S.set({ kind: 0, col: DARK }); for (let i = 0; i < 9; i++) S.ell([r * (.24 + (i % 3) * .2), H[1] - r * (.12 + (i / 3 | 0) * .22), H[2] + r * (1.03 - (i % 3) * .1)], [.0075, .0075, .02], M); S.set({ kind: 1, col: GOLD }); S.box([0, H[1] + r * .2, H[2] + r * 1.1], [.011, r * 1.02, .012], .006); S.box([0, H[1] + r * .3, H[2] + r], [r * .75, .009, .02], .006); S.set({ kind: 0, col: DARK }); S.box([r * .44, H[1] + r * .2, H[2] + r * 1.02], [r * .34, r * .045, r * .16], .004, { ...M, rot: [0, .42, 0] }); g({ bone: 3, k: .008, col: T0 }); S.tor([0, H[1] + r * 1.30, H[2]], r * 1.06, .017, { ripple: pl(13, .003) }); hands(IRON, 1.08); boots(IRON, 1.03);
  } else if (cult === 'frank') {
    const C = 0xb9a680; body(S, J, { c: C, skin, top: C, arm: C, fore: C, leg: 0x6e6a66, shin: 0x6e6a66, m: .98 }); face(); gambeson(C, T0); belt(LEA, .02, .172); g({ k: .03, bone: 3, col: T0 }); S.ell([0, H[1] + r * .1, H[2] - r * .34], [r * 1.02, r * 1.05, r * .92]); S.ell([0, H[1] - r * .8, H[2] + r * .0], [r * .84, r * .36, r * .78]); S.cone([0, sy + .045, -.004], .075, .215, .1, .014, { bone: 2, ripple: pl(9, .008) }); kettle(STEEL); quiver(); hands(skin); boots(shod);
  } else if (role === 'levy') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin, top: IRON, arm: IRON, fore: skin, leg: skin, shin: skin, m: 1.0 }); S.set({ kind: 0 }); face(); g({ k: .03 }); skirt(T0, .33, .182, .195, 10, .009); hem(T2, .30, .012); g({ k: .02, col: T0 }); sleeve(T0, .080, .092, .10, .72); g({ k: .03, col: IRON, kind: MAIL }); S.cone([0, cy + .1, 0], .19, .15, .2, .015, { bone: 2 }); sleeve(IRON, .084, .098, .10, .30); skirt(IRON, .16, .188, .188, 7, .004); belt(LEA2, .018, .156); bald(LEA); galea(IRON, 0); g({ k: .02, bone: 2, col: T0 }); S.tor([0, sy + .06, .01], .094, .030, { rot: [.15, 0, 0], ripple: pl(7, .004) }); hands(skin); caligae();
  } else if (role === 'archer') {
    body(S, J, { c: T0, skin, top: T0, arm: T0, fore: T0, leg: skin, shin: skin, m: .97 }); face(); g({ k: .03 }); skirt(T0, .40, .18, .205, 10, .009); hem(GOLD, .37, .016); cuff(T0, .070, .064, .12, .42); g({ k: .02, col: 0xb98f4a, kind: LAM }); S.cone([0, cy + .07, 0], .19, .158, .202, .016, { bone: 2 }); sleeve(IRON, .086, .1, .12, .36); S.cone([0, hy - .055, 0], .11, .205, .16, .012, { bone: 0 }); belt(LEA, .02, .165); conical(0xc9a860, 1.5, 0, GOLD); g({ bone: 3, k: .02, col: 0xb98f4a, kind: LAM }); S.ell([0, H[1] - r * .25, H[2] - r * .46], [r * 1.0, r * .95, r * .74]); beard(hair, .5, 6, .5); quiver(); hands(skin); caligae();
  } else {
    const V = role === 'heavy'; body(S, J, { c: T0, skin, top: T0, arm: T0, fore: skin, leg: skin, shin: skin, m: V ? 1.05 : 1.0 }); face(); g({ k: .03 }); skirt(T0, .34, .182, .20, 11, .010); hem(V ? GOLD : T2, .315, .012); g({ k: .02, col: T0 }); sleeve(T0, .084, .096, .13, .62); segments(V ? 0xc3b48c : STEEL); belt(LEA2, .020, .160);
    g({ k: .004, bone: 0, col: LEA }); for (let i = -1; i < 2; i++) { S.box([i * .036, hy - .075, .172], [.012, .125, .006], .004, { rot: [-.10, 0, i * .05] }); S.set({ col: GOLD, kind: 1 }); for (let q = 0; q < 4; q++) S.ell([i * .036, hy + .005 - q * .045, .181 + q * .0045], [.0075, .0075, .005]); S.set({ col: LEA, kind: 0 }); }
    g({ k: .008, bone: 0 }); S.box([-hx - .125, hy - .13, .0], [.012, .27, .034], .01, { col: LEA2, rot: [.05, 0, -.10] }); S.box([-hx - .147, hy - .38, .0], [.014, .03, .036], .008, { col: GOLD, kind: 1, rot: [.05, 0, -.10] }); galea(V ? 0xc9a860 : STEEL, V ? 2 : 1); g({ k: .02, bone: 2, col: T1 }); S.tor([0, sy + .065, .01], .094, .028, { rot: [.15, 0, 0], ripple: pl(7, .004) }); g({ k: .01, col: LEA }); S.cone(lerp3(b, w, .74), .050, .046, .052, .007, { ...M, bone: 5, rot: arm }); hands(skin, 1.03); caligae(); if (V) { g({ k: .012, col: 0xc9a860, kind: 1 }); S.cone([hx, J[11][1] - .175, .008], .165, .050, .066, .008, { ...M, bone: 11 }); S.ell([hx, J[11][1] + .01, .045], [.050, .055, .030], { ...M, bone: 11 }); }
  }
  const out = meshSmooth(S, h0), q = hex(hair); out.face = [H[1], q[0] * .3 + q[1] * .6 + q[2] * .1, ...hex(skin)]; return out;
}

// A forearm for the first person, closed round a grip that runs along +y. D: where the elbow lies; sd: 1 right hand, -1 left.
function forearm(o) {
  const S = new Sculpt(), D = o.D, sd = o.sd || 1, m = Math.hypot(D[0], D[2]) || 1, N = [-D[0] / m, 0, -D[2] / m], L = [-N[2] * sd, 0, N[0] * sd], P = (l, y, n) => [L[0] * l + N[0] * n, y, L[2] * l + N[2] * n], skin = SKIN[o.cult], c = o.glove || skin; const add = (p, k) => [p[0] + D[0] * k, p[1] + D[1] * k, p[2] + D[2] * k];
  S.set({ k: .012, bone: 6, col: c }); S.ell(P(.020, -.004, -.022), [.030, .046, .034], { rot: [0, Math.atan2(N[0], N[2]), 0] }); const W = add(P(.010, -.006, -.040), .025); S.caps(P(.018, 0, -.030), W, .032, .029, { k: .02 });
  for (let i = 0; i < 4; i++) { const y = (1.45 - i) * .0218, q = i === 3 ? .88 : i === 1 ? 1.04 : 1; S.set({ k: .006 }); S.caps(P(.030, y * .94, -.010), P(.026, y, .030 * q), .0132 * q, .0125 * q); S.caps(P(.026, y, .030 * q), P(-.014, y - .001, .037 * q), .0122 * q, .0110 * q); S.caps(P(-.014, y - .001, .037 * q), P(-.033, y - .002, .008), .0110 * q, .0102 * q); S.caps(P(-.033, y - .002, .008), P(-.017, y - .002, -.016), .0102 * q, .0092 * q); }
  S.set({ k: .008 }); S.caps(P(.012, .014, -.040), P(-.022, .042, -.022), .0165, .0140); S.caps(P(-.022, .042, -.022), P(-.036, .034, .010), .0135, .0112);
  const E = add(W, .34); S.set({ k: .02, bone: 5, col: o.sleeve || skin }); const F = o.sleeve ? S.group({ k: .015, col: o.sleeve, kind: o.kind || 0 }) : S; F.set({ bone: 5 });
  if (o.sleeve) { const A = add(W, .035), sp = o.kind ? 0 : 1; S.caps(A, add(W, .20), .039, .050, { ripple: sp ? (x, y, z) => { const t = (x - W[0]) * D[0] + (y - W[1]) * D[1] + (z - W[2]) * D[2]; return Math.sin(t * 88 + Math.sin(x * 60 + y * 40) * 1.4) * .0022 + Math.sin(t * 41 + x * 50) * .0028; } : null }); S.caps(add(W, .20), E, .050, .060, { ripple: sp ? (x, y, z) => Math.sin(((x - W[0]) * D[0] + (y - W[1]) * D[1] + (z - W[2]) * D[2]) * 63 + x * 40) * .0038 : null }); S.caps(E, add(W, .74), .060, .070); if (o.trim) { S.group({ k: .004, col: o.trim }); S.caps(add(W, .036), add(W, .054), .0425, .0435); } }
  else { S.caps(W, add(W, .12), .029, .040); S.caps(add(W, .12), E, .040, .047); S.caps(E, add(W, .74), .047, .060); if (o.brace) { S.group({ k: .006, col: o.brace }); S.caps(add(W, .045), add(W, .14), .038, .046); for (const t of [.05, .092, .134]) { const Q = add(W, t); S.caps(add(Q, -.004), add(Q, .004), .0405 + (t - .05) * .09, .0405 + (t - .05) * .09, { col: 0xb8a47c }); } } }
  const g = meshSmooth(S, .0062); g.face = [0, .1, ...hex(skin)]; return g;
}


// For men far away: one vertex per cell and side, whatever part it came from.
function crush(g, c) {
  const M = new Map(), n = g.P.length / 3, to = new Int32Array(n), P = [], N = [], C = [], F = [], BI = [], BW = [], cn = [], I = [];
  for (let i = 0; i < n; i++) {
    const j = i * 3, q = i * 4, x = g.P[j], y = g.P[j + 1], z = g.P[j + 2], hd = g.BI[q] === 3, e = hd ? c * .72 : c, k = ((Math.floor(x / e) + 64) * 256 + Math.floor(y / e)) * 256 + Math.floor(z / e) + 64 + (g.N[j] * (hd ? x : x - Math.sign(x) * .1 * (y < .9)) + g.N[j + 2] * z < -.02 ? 1e8 : 0) + (hd ? 1e9 : 0); let v = M.get(k);
    if (v === undefined) { v = cn.length; M.set(k, v); cn.push(0); P.push(0, 0, 0); N.push(0, 0, 0); C.push(0, 0, 0); F.push(g.F[q], g.F[q + 1], 0, g.F[q + 3]); for (let b = 0; b < 4; b++) { BI.push(g.BI[q + b]); BW.push(g.BW[q + b]); } }
    to[i] = v; cn[v]++; for (let b = 0; b < 3; b++) { P[v * 3 + b] += g.P[j + b]; N[v * 3 + b] += g.N[j + b]; C[v * 3 + b] += g.C[j + b]; } F[v * 4 + 2] += g.F[q + 2];
  }
  cn.forEach((m, v) => { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let b = 0; b < 3; b++) { P[v * 3 + b] /= m; C[v * 3 + b] /= m; N[v * 3 + b] /= l; } F[v * 4 + 2] /= m; });
  const seen = new Set(); for (let i = 0; i < g.I.length; i += 3) { const a = to[g.I[i]], b = to[g.I[i + 1]], d = to[g.I[i + 2]]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = lo * 4e9 + hi * 65536 + a + b + d - lo - hi; if (seen.has(k)) continue; seen.add(k); I.push(a, b, d); }
  return finishGeo(P, N, C, F, I, BI, BW);
}
function runJob(j) {
  if (j.k === 'arm') return forearm(j);
  const g = soldier(j.cult, j.role, j.h), L = j.lods ? j.lods.map(c => Object.assign(typeof c === 'number' ? crush(g, c) : thin(g, c), { face: g.face })) : []; if (j.keep) { g.lods = L; return g; } L[0].lods = L.slice(1); return L[0];
}
return { hex, runJob, PROP };
}
Object.assign(SBC, CARVE_LIB(), {
  // Runs the jobs on a pool of workers; falls back to this thread, one job at a time.
  carve(jobs, onDone) {
    return new Promise(res => {
      let next = 0, left = jobs.length; const ws = []; if (!left) return res();
      const done = (i, r) => { onDone(jobs[i], r); if (!--left) { ws.forEach(w => w.terminate()); res(); } }, local = () => { if (next >= jobs.length) return; const i = next++; done(i, SBC.runJob(jobs[i])); setTimeout(local, 30); };
      try {
        const url = URL.createObjectURL(new Blob(['const L=(' + CARVE_LIB + ')();onmessage=e=>{const r=L.runJob(e.data.j),t=[];for(const g of [r,...r.lods||[]])t.push(g.P,g.N,g.C,g.F,g.I,g.BI,g.BW);postMessage({i:e.data.i,r},t.map(a=>a.buffer))}'], { type: 'text/javascript' }));
        const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1, jobs.length));
        for (let k = 0; k < n; k++) {
          const w = new Worker(url), go = () => { if (next < jobs.length) { w.i = next++; w.postMessage({ i: w.i, j: jobs[w.i] }); } else w.i = -1; };
          w.onmessage = e => { done(e.data.i, e.data.r); go(); };
          w.onerror = () => { const i = w.i; w.i = -1; w.terminate(); if (i >= 0) done(i, SBC.runJob(jobs[i])); setTimeout(local, 0); };
          ws.push(w); go();
        }
      } catch (e) { local(); }
    });
  }
});
