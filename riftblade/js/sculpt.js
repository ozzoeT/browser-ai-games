'use strict';
// This whole library is one function, so the same source also runs inside Web Workers.
function SCULPT_LIB() {
// Sculptor: models are lists of signed-distance primitives. The same sculpture can be
// turned into a smooth skinned mesh (surface nets) or into real voxels.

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

// alts: same shapes with other palettes, returned as extra colour arrays.
// Groups may ask for a finer grid; S.ink stores creases as negative glow (drawn as pen lines).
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

// Cubes from a map of cells: only visible faces, with corner occlusion.
const VF = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => {
  const a = n.findIndex(v => v), u = (a + 1) % 3, v = (a + 2) % 3, cs = [];
  for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const c = [0, 0, 0]; c[a] = n[a] > 0 ? 1 : 0; c[u] = s; c[v] = t; cs.push(c); }
  return { n, a, u, v, cs, flip: n[a] < 0 };
});
function meshCells(cells, dim, o, h, skinned) {
  const P = [], N = [], C = [], F = [], I = [], BI = [], BW = [], [X, Y, Z] = dim;
  const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? undefined : cells[x + X * (y + Y * z)];
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
    const c = at(x, y, z); if (!c) continue;
    const j = .93 + .14 * ((Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1 + 1) % 1;
    for (const f of VF) {
      const q = at(x + f.n[0], y + f.n[1], z + f.n[2]); if (q && (!skinned || q.b === c.b)) continue;
      const b = P.length / 3;
      for (const k of f.cs) {
        P.push(o[0] + (x + k[0]) * h, o[1] + (y + k[1]) * h, o[2] + (z + k[2]) * h); N.push(...f.n);
        const s = [x + f.n[0], y + f.n[1], z + f.n[2]], du = k[f.u] ? 1 : -1, dv = k[f.v] ? 1 : -1;
        const s1 = s.slice(), s2 = s.slice(), s3 = s.slice(); s1[f.u] += du; s2[f.v] += dv; s3[f.u] += du; s3[f.v] += dv;
        const occ = (at(...s1) ? 1 : 0) + (at(...s2) ? 1 : 0) + (at(...s3) ? 1 : 0);
        C.push(c.c[0] * j, c.c[1] * j, c.c[2] * j); F.push(c.em || 0, c.kind || 0, 1 - occ * .2, .3);
        if (skinned) { BI.push(c.b, 0, 0, 0); BW.push(1, 0, 0, 0); }
      }
      if (f.flip) I.push(b, b + 2, b + 1, b, b + 3, b + 2); else I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  return finishGeo(P, N, C, F, I, skinned ? BI : null, BW);
}
function meshVoxel(S, h) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const G of S.groups) for (const p of G) if (!p.sub && !p.paint) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.lo[i]); hi[i] = Math.max(hi[i], p.hi[i]); }
  const o = lo.map(v => Math.floor(v / h) * h), dim = [0, 1, 2].map(i => Math.ceil((hi[i] - o[i]) / h) + 1);
  const cells = new Array(dim[0] * dim[1] * dim[2]), info = { c: null, p: null, bi: [0, 0, 0, 0], bw: [0, 0, 0, 0] };
  for (let z = 0; z < dim[2]; z++) for (let y = 0; y < dim[1]; y++) for (let x = 0; x < dim[0]; x++) {
    const px = o[0] + (x + .5) * h, py = o[1] + (y + .5) * h, pz = o[2] + (z + .5) * h; let bd = h * .12, bl = null;
    for (const G of S.groups) {
      const L = G.filter(p => boxDist(p, px, py, pz) < h + p.k); if (!L.some(p => !p.sub && !p.paint)) continue;
      const d = sdList(L, px, py, pz); if (d < h * .12 && (bl === null || d <= bd || G === S.groups[S.groups.length - 1])) { bd = d; bl = L; }
    }
    if (!bl) continue;
    surfaceInfo(bl, px, py, pz, info);
    cells[x + dim[0] * (y + dim[1] * z)] = { c: info.c.slice(), b: info.bi[0], em: info.p.em, kind: 0 };
  }
  return meshCells(cells, dim, o, h, true);
}

const INK = 0, NEON = 1, COMIC = 2, VOX = 3, OIL = 4;
const VS = .058;

// Rest joints. The character faces +z, its left is +x.
function joints(p) {
  const a = [.62, -.78, 0], J = [], at = (q, d, l) => [q[0] + d[0] * l, q[1] + d[1] * l, q[2] + d[2] * l];
  J[0] = [0, p.hip, 0]; J[1] = [0, p.hip + p.belly, 0]; J[2] = [0, p.hip + p.chest, 0]; J[3] = [0, p.hip + p.neck, p.headZ || 0];
  J[4] = [p.shW, p.hip + p.sh, 0]; J[5] = at(J[4], a, p.up); J[6] = at(J[5], a, p.fo);
  J[10] = [p.hipW, p.hip - .04 * p.s, 0]; J[11] = [p.hipW, J[10][1] - p.th, 0]; J[12] = [p.hipW, J[11][1] - p.sn, 0];
  for (const [l, r] of [[4, 7], [5, 8], [6, 9], [10, 13], [11, 14], [12, 15]]) J[r] = [-J[l][0], J[l][1], J[l][2]];
  return J;
}
const PROP = {
  hero: { s: 1, hip: .96, belly: .1, chest: .26, sh: .5, neck: .6, shW: .19, hipW: .1, up: .29, fo: .27, th: .43, sn: .42 },
  grunt: { s: .95, hip: .74, belly: .1, chest: .26, sh: .5, neck: .58, shW: .27, hipW: .15, up: .3, fo: .3, th: .33, sn: .3, headZ: .08 },
  stalker: { s: 1, hip: 1.06, belly: .1, chest: .3, sh: .52, neck: .62, shW: .19, hipW: .1, up: .42, fo: .45, th: .48, sn: .47, headZ: .12 },
  // Ink Dojo fighters
  karate: { s: 1, hip: .96, belly: .1, chest: .26, sh: .5, neck: .6, shW: .195, hipW: .1, up: .29, fo: .27, th: .43, sn: .42 },
  tiger: { s: 1, hip: .93, belly: .1, chest: .27, sh: .51, neck: .6, shW: .225, hipW: .11, up: .29, fo: .28, th: .415, sn: .405 },
  drunk: { s: 1, hip: .95, belly: .1, chest: .25, sh: .48, neck: .58, shW: .18, hipW: .095, up: .3, fo: .28, th: .425, sn: .415 },
  taichi: { s: 1, hip: .97, belly: .1, chest: .26, sh: .49, neck: .6, shW: .18, hipW: .095, up: .3, fo: .28, th: .435, sn: .425 },
  muay: { s: 1, hip: .97, belly: .1, chest: .27, sh: .51, neck: .61, shW: .21, hipW: .1, up: .29, fo: .27, th: .435, sn: .425 },
  capo: { s: 1, hip: 1, belly: .1, chest: .25, sh: .49, neck: .59, shW: .2, hipW: .1, up: .3, fo: .28, th: .45, sn: .44 },
  // Vellum & Iron soldiers
  norman: { s: 1, hip: .96, belly: .1, chest: .26, sh: .5, neck: .6, shW: .205, hipW: .1, up: .29, fo: .27, th: .43, sn: .42 },
  varangian: { s: 1, hip: 1, belly: .1, chest: .27, sh: .53, neck: .63, shW: .23, hipW: .11, up: .31, fo: .29, th: .45, sn: .435 },
  saxon: { s: 1, hip: .95, belly: .1, chest: .26, sh: .5, neck: .6, shW: .2, hipW: .1, up: .29, fo: .28, th: .425, sn: .415 },
  castilian: { s: 1, hip: .97, belly: .1, chest: .26, sh: .5, neck: .6, shW: .2, hipW: .1, up: .29, fo: .27, th: .435, sn: .425 },
  templar: { s: 1, hip: .99, belly: .1, chest: .27, sh: .52, neck: .62, shW: .215, hipW: .105, up: .3, fo: .28, th: .445, sn: .43 },
  lombard: { s: 1, hip: .96, belly: .1, chest: .26, sh: .5, neck: .6, shW: .2, hipW: .1, up: .29, fo: .28, th: .43, sn: .42 },
  saracen: { s: 1, hip: .97, belly: .1, chest: .26, sh: .49, neck: .59, shW: .19, hipW: .095, up: .295, fo: .28, th: .435, sn: .425 },
  almogavar: { s: 1, hip: .94, belly: .1, chest: .26, sh: .49, neck: .585, shW: .205, hipW: .1, up: .29, fo: .28, th: .42, sn: .41 },
  man: { s: 1, hip: .95, belly: .1, chest: .26, sh: .5, neck: .595, shW: .2, hipW: .1, up: .29, fo: .275, th: .425, sn: .415 },
  brute: { s: 1.5, hip: 1.05, belly: .16, chest: .45, sh: .98, neck: 1.02, shW: .58, hipW: .28, up: .56, fo: .58, th: .46, sn: .42, headZ: .25 }
};
for (const k in PROP) PROP[k].J = joints(PROP[k]);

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
// Head: skull, jaw, cheekbones, nose, lips, ears, sockets.
// The cinematic look carves a closer likeness; eyes, brows and the line of the mouth are painted by its shader.
function visage(S, [x, y, z], r, col, o) {
  const E = (a, b, q) => S.ell([a[0] * r, y + a[1] * r, z + a[2] * r], b.map(v => v * r), q), C = (a, b, r0, r1, q) => S.caps([a[0] * r, y + a[1] * r, z + a[2] * r], [b[0] * r, y + b[1] * r, z + b[2] * r], r0 * r, r1 * r, q), M = (k, e) => ({ mir: 1, k: r * k, ...e }); void x;
  S.set({ bone: 3, k: r * .2, col });
  E([0, .16, -.08], [.79, .92, .95]); E([0, -.34, .16], [.55, .56, .62]); C([.43, -.50, .20], [.17, -.80, .56], .185, .14, M(.15)); E([0, -.80, .58], [.19, .14, .17], { k: r * .12 });
  E([.45, -.17, .52], [.20, .13, .22], M(.18)); E([.34, .05, .90], [.21, .135, .15], M(.14, { sub: 1 })); E([.335, .035, .655], [.185, .125, .155], M(.05));
  C([.13, .215, .845], [.52, .235, .66], .075, .06, M(.10)); C([0, .16, .845], [0, -.15, 1.0], .058, .085, { k: r * .09 }); E([0, -.205, 1.0], [.098, .082, .098], { k: r * .06 }); E([.092, -.232, .90], [.062, .058, .092], M(.045)); E([.052, -.292, .955], [.030, .024, .046], M(.03, { sub: 1 }));
  C([.02, -.425, .862], [.17, -.462, .765], .042, .020, M(.045)); C([0, -.525, .845], [.14, -.500, .775], .050, .022, M(.045)); E([.33, -.42, .62], [.16, .20, .18], M(.16));
  E([.81, .0, -.06], [.075, .20, .135], M(.05)); E([.90, .02, -.02], [.045, .12, .075], M(.04, { sub: 1 })); E([.80, -.17, .0], [.05, .06, .06], M(.05));
}
function head(S, c, r, col, o = {}) {
  if (S.hi) return visage(S, c, r, col, o);
  const [x, y, z] = c, e = o.eye === undefined ? 0xffffff : o.eye;
  S.set({ bone: 3, k: r * .22, col });
  S.ell([x, y + r * .15, z - r * .08], [r * .8, r * .92, r * .95]);
  S.ell([x, y - r * .35, z + r * .2], [r * .56, r * .55, r * .62]);
  S.ell([x, y - r * .78, z + r * .5], [r * .22, r * .16, r * .2]);
  S.ell([r * .47, y - r * .16, z + r * .5], [r * .2, r * .15, r * .24], { mir: 1 });
  S.ell([r * .33, y + r * .03, z + r * .84], [r * .19, r * .13, r * .16], { mir: 1, sub: 1, k: r * .12 });
  S.caps([r * .12, y + r * .2, z + r * .82], [r * .5, y + r * .24, z + r * .66], r * .08, r * .07, { mir: 1, k: r * .1 });
  S.caps([0, y + r * .1, z + r * .84], [0, y - r * .2, z + r * 1.02], r * .07, r * .11, { k: r * .12 });
  S.ell([0, y - r * .44, z + r * .79], [r * .2, r * .055, r * .1], { k: r * .05, col: o.lip || col });
  S.ell([0, y - r * .53, z + r * .77], [r * .17, r * .06, r * .1], { k: r * .05, col: o.lip || col });
  S.ell([r * .8, y - r * .02, z - r * .05], [r * .1, r * .2, r * .14], { mir: 1, k: r * .06 });
  if (e !== null) {
    S.group({ bone: 3, k: .001 });
    S.ell([r * .33, y + r * .03, z + r * .7], [r * .15, r * .11, r * .12], { mir: 1, col: e, em: o.eyeEm || 0 });
    if (o.iris) S.ell([r * .33, y + r * .03, z + r * .8], [r * .055, r * .07, r * .04], { mir: 1, col: o.iris });
  }
}

function buildHero(w) {
  const S = new Sculpt(), J = PROP.hero.J, H = [0, J[3][1] + .13, .015], r = .105;
  if (w === INK) {
    const K = 0x16161b, G = 0x3a3a42, W = 0xe9e2d2, R = 0xd22a1a, skin = 0xd8c4a4;
    body(S, J, { c: K, skin, top: K, arm: K, fore: skin, leg: K, shin: W, m: .95 });
    head(S, H, r, skin, { eye: 0x111114, lip: 0x9a6a58 });
    // open kimono with wide sleeves, crossed collar
    S.group({ k: .03, col: K });
    S.cone([0, J[2][1] + .08, 0], .2, .125, .2, .02, { bone: 2 });
    S.cone([0, J[0][1] - .03, 0], .12, .2, .125, .012, { bone: 0 });
    const a = J[4], b = J[5], m = J[6];
    S.cone(lerp3(a, b, .55), .16, .125, .075, .012, { mir: 1, bone: 4, rot: [0, 0, .67] });
    S.cone(lerp3(b, m, .12).map((v, i) => i === 2 ? v - .03 : v), .1, .15, .09, .01, { mir: 1, bone: 5, rot: [.15, 0, .67] });
    S.group({ k: .008, col: W });
    S.curve([[.1, J[4][1] + .07, .02], [.07, J[4][1] - .02, .165], [-.07, J[2][1] - .02, .168]], .02, .018, { bone: 2 }); S.curve([[-.1, J[4][1] + .07, .02], [-.07, J[4][1] - .02, .172], [.07, J[2][1] - .02, .176]], .02, .018, { bone: 2 });
    S.group({ k: .004, bone: 2, col: R }); S.tor([0, J[4][1] - .06, -.17], .06, .01, { rot: [1.57, 0, 0] });
    // hakama: wide pleated trousers
    const pl = (x, y, z) => Math.sin(Math.atan2(z, x - Math.sign(x) * .1) * 11) * .008;
    S.group({ k: .05, col: G });
    S.cone([.105, J[10][1] - .2, 0], .22, .15, .1, .012, { mir: 1, bone: 10, ripple: pl });
    S.cone([.115, J[11][1] - .14, -.01], .15, .19, .135, .012, { mir: 1, bone: 11, ripple: pl });
    S.group({ k: .02, col: R, bone: 0 });
    S.tor([0, J[0][1] + .075, 0], .125, .035); S.box([.05, J[0][1] + .07, .15], [.06, .035, .03], .02, { rot: [0, .2, .2] });
    S.box([.09, J[0][1] - .1, .165], [.028, .15, .01], .008, { rot: [-.1, .3, .1] }); S.box([.03, J[0][1] - .07, .17], [.026, .12, .01], .008, { rot: [-.1, .1, -.1] });
    // straw hat with woven rings
    S.group({ k: .01, bone: 3, col: 0xc8b284 });
    S.cone([0, H[1] + .115, -.01], .075, .33, .02, .008, { rot: [.1, 0, 0], ripple: (x, y, z) => Math.sin(Math.hypot(x, z) * 190) * .0022 + Math.sin(Math.atan2(z, x) * 28) * .0016 });
    S.tor([0, H[1] + .045, 0], .322, .012, { rot: [.1, 0, 0], col: K }); S.tor([0, H[1] + .085, .0], .105, .014, { col: R, rot: [.1, 0, 0] });
    S.caps([.09, H[1] + .03, .02], [.035, H[1] - .11, .05], .005, .005, { mir: 1, col: R });
    S.group({ k: .03, bone: 3, col: 0x101014 });
    S.ell([0, H[1] + .03, -.045], [.098, .1, .09]); S.curve([[0, H[1] - .02, -.12], [.01, H[1] - .13, -.17], [0, H[1] - .3, -.15]], .035, .01);
    fists(S.group(), J, skin); feet(S, J, W); S.group({ k: .01 });
    S.box([J[12][0], .012, .045], [.06, .014, .15], .01, { mir: 1, bone: 12, col: 0xb08d55 });
    // scabbard
    S.group({ k: .01, bone: 0 }); S.curve([[.14, J[0][1] + .1, .16], [.2, J[0][1] - .02, -.2], [.25, J[0][1] - .1, -.6]], .024, .02, { col: 0x0d0d10 }); S.tor([.14, J[0][1] + .1, .16], .02, .012, { rot: [1.3, 0, 0], col: R });
    return meshSmooth(S, .0145);
  }
  if (w === NEON) {
    const D = 0x10131f, P = 0x2c3550, L = 0x7d8cb5, C = 0x18e6ff, M = 0xff2a9a;
    body(S, J, { c: D, skin: D, m: .98 });
    const E = o => Object.assign({ em: 2.2, kind: 0 }, o);
    S.group({ k: .012, kind: 1, col: P });
    // chest plates, abs, back pack
    S.box([.085, J[4][1] - .08, .085], [.085, .085, .035], .025, { mir: 1, bone: 2, rot: [-.2, .35, .12] });
    S.box([0, J[4][1] - .03, -.115], [.12, .13, .04], .03, { bone: 2, col: L }); S.caps([.07, J[4][1] + .08, -.15], [.07, J[4][1] - .16, -.15], .03, .022, { mir: 1, bone: 2 });
    for (let i = 0; i < 3; i++) S.box([.04, J[2][1] - .0 - i * .055, .115 - i * .006], [.035, .022, .014], .008, { mir: 1, bone: i ? 1 : 2, col: L });
    // waist: overlapping lames, side pistons, belt
    S.group({ k: .004, kind: 1, bone: 1 }); { const y0 = J[0][1] + .085, y1 = J[2][1] + .015; for (let i = 0; i < 4; i++) { const t = i / 3, r = .104 + .012 * Math.abs(t - .35) * 2; S.box([0, y0 + (y1 - y0) * t, .004], [r, .021, r * .86], .02, { rot: [.10, 0, 0], col: i % 2 ? P : L, bone: t > .8 ? 2 : 1 }); } S.caps([.112, y0, -.02], [.128, y1 + .03, -.02], .015, .019, { mir: 1, col: L }); }
    S.group({ k: .006, kind: 1, bone: 0, col: L }); S.box([0, J[0][1] + .055, .004], [.128, .024, .108], .022); S.box([0, J[0][1] + .055, .112], [.04, .034, .014], .01, { col: P });
    for (let i = 0; i < 2; i++) S.box([.07 + i * .055, J[0][1] - .055 - i * .012, .088 - i * .035], [.034, .075, .013], .01, { mir: 1, rot: [-.18, .35 + i * .5, .06], col: i ? P : L });
    // pauldrons in layers
    S.group({ k: .004, kind: 1, bone: 4 });
    for (let i = 0; i < 3; i++) S.box([J[4][0] + .035 + i * .028, J[4][1] + .055 - i * .05, 0], [.075 - i * .006, .02, .095 - i * .01], .014, { mir: 1, rot: [0, 0, -.35 - i * .3], col: i % 2 ? L : P });
    // forearm, thigh, shin armour
    S.group({ k: .01, kind: 1, col: P });
    S.box(lerp3(J[5], J[6], .5), [.055, .11, .056], .025, { mir: 1, bone: 5, rot: [0, 0, .67] }); S.box([J[5][0] + .03, J[5][1] + .01, -.02], [.035, .045, .045], .02, { mir: 1, bone: 5, col: L, rot: [0, 0, .67] });
    S.box([.125, J[10][1] - .19, .035], [.07, .14, .062], .03, { mir: 1, bone: 10 });
    S.box([.1, J[11][1] - .19, .03], [.06, .16, .058], .03, { mir: 1, bone: 11 }); S.box([.1, J[11][1] + .01, .055], [.046, .05, .032], .02, { mir: 1, bone: 11, col: L, rot: [-.15, 0, 0] });
    S.box([0, J[0][1] - .01, .1], [.05, .06, .025], .015, { bone: 0 }); S.box([.14, J[0][1] - .04, 0], [.035, .08, .07], .02, { mir: 1, bone: 0, rot: [0, 0, .2] });
    S.group({ k: .03, bone: 3, kind: 1, col: P });
    S.ell([0, H[1] + .025, -.005], [.108, .125, .13]); S.box([0, H[1] - .075, .06], [.062, .045, .062], .025, { col: L, k: .02 });
    S.group({ k: .004, bone: 3, kind: 1 });
    S.box([0, H[1] + .15, -.03], [.012, .045, .12], .008, { col: L, rot: [.12, 0, 0] });
    S.curve([[.1, H[1] + .05, -.01], [.17, H[1] + .14, -.05], [.18, H[1] + .27, -.12]], .018, .004, { mir: 1, col: L }); S.tor([.108, H[1] + .01, -.01], .03, .012, { mir: 1, rot: [0, 0, 1.57], col: L });
    // lights
    S.group(E({ k: .002, bone: 3, col: C })); S.box([0, H[1] + .015, .108], [.083, .018, .03], .012);
    S.set({ col: M }); S.box([0, J[4][1] - .085, .125], [.012, .06, .012], .005, { bone: 2 }); S.tor([0, J[4][1] - .03, -.156], .045, .008, { bone: 2, rot: [1.57, 0, 0], col: C });
    S.box([0, J[0][1] + .055, .127], [.022, .007, .004], .003, { bone: 0, col: C }); S.box([0, J[0][1] + .085, .004], [.116, .005, .1], .005, { bone: 1, col: C }); S.box([.07, J[0][1] - .115, .108], [.026, .005, .005], .003, { mir: 1, bone: 0, col: M, rot: [-.18, .35, .06] });
    S.box([.103, J[11][1] - .19, .09], [.007, .12, .006], .004, { mir: 1, bone: 11, col: C }); S.box([.155, J[10][1] - .19, .085], [.007, .1, .012], .004, { mir: 1, bone: 10 });
    S.caps([J[4][0] + .045, J[4][1] + .08, -.07], [J[4][0] + .045, J[4][1] + .08, .07], .007, .007, { mir: 1, bone: 4 });
    S.caps(lerp3(J[5], J[6], .2).map((v, i) => i === 2 ? .058 : v), lerp3(J[5], J[6], .85).map((v, i) => i === 2 ? .054 : v), .007, .007, { mir: 1, bone: 5, col: C });
    S.box([.1, .015, .04], [.056, .006, .14], .004, { mir: 1, bone: 12, col: C });
    S.set({ em: 0, kind: 1 }); fists(S.group({ kind: 1 }), J, L); feet(S, J, P, 1.1);
    return meshSmooth(S, .0135);
  }
  if (w === COMIC) {
    const B = 0x1c62f0, R = 0xf02a28, Y = 0xffcf14, K = 0x0c1030, skin = 0xf6b98a, q = .134, hy = J[3][1] + .165, hz = .02, P = (x, y, z) => [x * q, hy + y * q, hz + z * q], E = (x, y, z) => [x * q, y * q, z * q];
    S.ink = .017;
    body(S, J, { c: B, skin, m: 1.22, waist: .8, fore: R, shin: R, kk: .5 });
    S.set({ k: .02 }); S.ell([J[4][0] * .74, J[2][1] + .1, -.03], [.075, .15, .085], { mir: 1, bone: 2, col: B, rot: [0, 0, -.22] });
    S.ell([J[4][0] * .47, J[4][1] - .075, .088], [.088, .07, .05], { mir: 1, bone: 2, col: B, rot: [-.1, .25, -.1] });
    S.set({ k: .01 }); for (let i = 0; i < 3; i++) S.ell([.036, J[2][1] + .035 - i * .056, .1 - i * .004], [.036, .028, .03], { mir: 1, bone: i ? 1 : 2, col: B });
    // emblem
    const ey = J[4][1] - .085, em = { bone: 2, k: .001, fine: .009, clean: 1 };
    S.group({ ...em, col: 0x14142a }); S.ell([0, ey, .134], [.115, .098, .026], { rot: [-.1, 0, 0] });
    S.group({ ...em, col: Y }); S.ell([0, ey, .143], [.098, .082, .026], { rot: [-.1, 0, 0] });
    S.group({ ...em, col: R }); S.box([-.012, ey + .034, .165], [.02, .046, .014], .003, { rot: [-.1, 0, -.42] }); S.box([0, ey, .169], [.044, .014, .014], .003, { rot: [-.1, 0, .2] }); S.box([.014, ey - .036, .166], [.015, .046, .014], .003, { rot: [-.1, 0, -.42] });
    // face: heroic jaw, broken nose bridge, wide grin
    S.group({ k: q * .16, bone: 3, col: skin, fine: .0072, clean: 1 });
    S.ell(P(0, .2, -.08), E(.8, .92, .93)); S.box(P(0, -.44, .26), E(.52, .4, .5), q * .24); S.ell(P(.12, -.84, .66), E(.16, .15, .17), { mir: 1, k: q * .06 });
    S.ell(P(.5, -.14, .5), E(.2, .15, .24), { mir: 1 }); S.caps(P(0, .1, .86), P(0, -.17, 1.08), q * .07, q * .115, { k: q * .08 }); S.ell(P(.1, -.2, .94), E(.08, .065, .08), { mir: 1, k: q * .04 });
    S.ell(P(.82, .02, -.05), E(.1, .22, .15), { mir: 1, k: q * .04 }); S.caps([0, J[4][1] + .02, -.01], P(0, -.4, -.1), .07, .066); S.caps(P(-.2, -.66, .8), P(.2, -.66, .8), q * .05, q * .05, { k: q * .05 });
    S.group({ k: .001, bone: 3, col: 0x3a0d18, fine: .0072 }); S.curve([P(-.36, -.4, .68), P(0, -.5, .81), P(.4, -.34, .66)], q * .115, q * .1);
    S.group({ k: .001, bone: 3, col: 0xffffff, em: .5 }); S.curve([P(-.3, -.385, .79), P(0, -.48, .925), P(.34, -.325, .77)], q * .085, q * .07); S.set({ em: 0 });
    // mask with swept points, white eyes, brows
    S.group({ k: q * .16, bone: 3, col: R, fine: .0072 }); S.ell(P(.37, .13, .55), E(.46, .29, .38), { mir: 1, rot: [0, .3, .22] }); S.caps(P(-.2, .14, .82), P(.2, .14, .82), q * .15, q * .15); S.curve([P(.62, .24, .55), P(.86, .36, .2), P(.98, .52, -.16)], q * .17, q * .02, { mir: 1 });
    S.group({ k: .001, bone: 3, col: 0xffffff, em: .8 }); S.ell(P(.37, .13, .9), E(.3, .175, .11), { mir: 1, rot: [0, .34, .32] }); S.set({ em: 0 });
    S.group({ k: q * .05, bone: 3, col: K }); S.curve([P(.1, .22, 1.0), P(.4, .42, .9), P(.72, .5, .6)], q * .085, q * .035, { mir: 1 });
    // hair: swept cap, sideburns, big quiff with a loose curl
    S.group({ k: q * .1, bone: 3, col: K, kind: 1, fine: .0085 }); S.ell(P(0, .46, -.2), E(.87, .74, .88)); S.ell(P(0, .05, -.38), E(.78, .68, .66)); S.caps(P(.8, .3, .06), P(.79, -.12, .12), q * .12, q * .05, { mir: 1 });
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, l = 1 - Math.abs(u) * .3; S.curve([P(u * .56, .82, .5), P(u * .68 + .1, 1.12 + .22 * l, .86 * l + .1), P(u * .74 + .2, 1.5 * l + .1, .5), P(u * .7 + .26, 1.42 * l, -.1), P(u * .6 + .16, 1.05, -.62)], q * .24, q * .07); }
    for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; S.curve([P(u * .5, .2, -.95), P(u * .62, -.3, -1.02), P(u * .7, -.62, -1.02)], q * .2, q * .02); }
    S.group({ k: q * .05, bone: 3, col: K, kind: 1, fine: .007 }); S.curve([P(-.2, .95, .72), P(-.34, .76, .98), P(-.2, .56, .97), P(-.08, .62, .99)], q * .085, q * .02); S.set({ kind: 0 });
    // belt with pouches, trunks, flared cuffs, cape clasps
    const by = J[0][1] + .07; S.group({ k: .008, bone: 0, col: Y, fine: .0105 }); S.tor([0, by, 0], .108, .024); for (const x of [.075, .115]) S.box([x, by - .006, x < .1 ? .098 : .05], [.019, .028, .02], .007, { mir: 1, rot: [0, x < .1 ? .55 : 1.1, 0] });
    S.group({ k: .001, bone: 0, col: 0x14142a }); S.box([0, by, .125], [.046, .037, .018], .012); S.group({ k: .001, bone: 0, col: 0xfff2b0 }); S.box([0, by, .133], [.032, .024, .018], .008);
    S.group({ k: .03, col: R }); S.ell([0, J[0][1] - .015, 0], [.174, .098, .13], { bone: 0 }); S.caps([.06, J[0][1] - .05, 0], [.12, J[0][1] - .09, 0], .088, .094, { mir: 1, bone: 0 });
    S.group({ k: .006, col: Y }); S.cone(lerp3(J[5], J[6], .16), .045, .068, .1, .01, { mir: 1, bone: 5, rot: [0, 0, Math.PI + .67] }); S.cone([J[11][0] + .002, J[11][1] - .035, 0], .045, .07, .094, .01, { mir: 1, bone: 11 });
    S.group({ k: .001, col: Y, bone: 2, fine: .01 }); S.ell([.115, J[4][1] + .055, .072], [.036, .036, .022], { mir: 1, rot: [-.5, 0, 0] });
    S.group({ k: .008, fine: .0085, clean: 1 }); fists(S, J, R, 1.42); feet(S.group({ fine: .012 }), J, R, 1.28);
    S.group({ k: .004, bone: 12, col: 0x14142a, fine: .012 }); S.box([J[12][0], J[12][1] - .086, .05], [.07, .014, .17], .012, { mir: 1 });
    return meshSmooth(S, .0132);
  }
  if (w === VOX) {
    const A = 0x5fb8e8, D = 0x2f6fb0, G = 0xffc93a, skin = 0xf0b98c, H2 = [0, J[3][1] + .16, .01];
    S.set({ k: .001 });
    S.box([0, J[2][1] + .1, 0], [.2, .2, .13], .01, { bone: 2, col: (x, y, z) => Math.abs(x) < .06 && z > .05 ? hex(G) : hex(A) }); S.box([0, J[0][1] + .02, 0], [.2, .12, .13], .01, { bone: 0, col: 0x6b4226 });
    S.box([0, J[0][1] + .06, .06], [.06, .05, .09], .001, { bone: 0, col: G });
    S.caps(J[4], J[5], .095, .085, { mir: 1, bone: 4, col: A }); S.caps(J[5], J[6], .085, .08, { mir: 1, bone: 5, col: D }); S.box([J[4][0] + .06, J[4][1] + .05, 0], [.1, .06, .12], .001, { mir: 1, bone: 4, col: G });
    S.box(lerp3(J[5], J[6], 1.25), [.08, .08, .08], .01, { mir: 1, bone: 6, col: skin });
    S.box([.115, J[10][1] - .2, 0], [.09, .22, .1], .001, { mir: 1, bone: 10, col: 0x39435e }); S.box([.115, J[11][1] - .15, 0], [.09, .2, .1], .001, { mir: 1, bone: 11, col: D }); S.box([.115, .06, .04], [.1, .07, .16], .001, { mir: 1, bone: 12, col: A });
    S.box(H2, [.2, .2, .2], .001, { bone: 3, col: skin });
    S.group({ k: .001, bone: 3 });
    S.box([0, H2[1] + .15, -.01], [.232, .11, .23], .001, { col: A }); S.box([0, H2[1], -.13], [.232, .2, .11], .001, { col: A }); S.box([0, H2[1] + .29, -.02], [.03, .06, .22], .001, { col: 0xe0402f }); S.box([0, H2[1] + .1, .21], [.232, .03, .04], .001, { col: G });
    S.group({ k: .001, bone: 3 }); S.box([.09, H2[1] - .03, .2], [.032, .055, .03], .001, { mir: 1, col: 0x20305c });
    return meshVoxel(S, VS);
  }
  const C = 0x2850a0, Y = 0xe9b52c, O = 0xd86a1c, skin = 0xeec08a, P = 0x6a4a2c, V = 0x3f7a58;
  const swirl = (a, b) => (x, y, z) => { const t = Math.sin(x * 34 + Math.sin(y * 21 + z * 9) * 2.2) * .5 + .5; return lerp3(hex(a), hex(b), t * t); };
  body(S, J, { c: V, skin, top: V, arm: C, leg: P, m: 1 });
  head(S, H, r, skin, { eye: 0xf4efd8, iris: 0x2e7a5a, lip: 0xc4623c });
  S.group({ k: .035, bone: 3, col: swirl(O, 0xf2a03a) });
  for (let i = -4; i <= 4; i++) S.curve([[i * .02, H[1] - .062 - Math.abs(i) * -.009, .085 - Math.abs(i) * .012], [i * .021, H[1] - .13 + Math.abs(i) * .008, .095 - Math.abs(i) * .012], [i * .014, H[1] - .185 + Math.abs(i) * .014, .07]], .02, .006);
  S.caps([.012, H[1] - .035, .118], [.055, H[1] - .052, .09], .012, .006, { mir: 1, k: .006 }); S.ell([0, H[1] + .02, -.05], [.1, .09, .08]);
  // straw hat
  S.group({ k: .03, bone: 3, col: swirl(Y, 0xf6dc6a) });
  const st = (x, y, z) => Math.sin(Math.hypot(x, z) * 150) * .003;
  S.cone([0, H[1] + .072, -.008], .008, .215, .2, .007, { rot: [-.1, 0, 0], ripple: st }); S.ell([0, H[1] + .105, -.012], [.112, .082, .12], { ripple: st });
  S.group({ k: .01, bone: 3, col: C }); S.tor([0, H[1] + .095, -.01], .108, .016, { rot: [-.1, 0, 0] });
  // long coat
  S.group({ k: .04, col: swirl(C, 0x4f86d8) });
  S.cone([0, J[2][1] + .08, -.012], .2, .14, .185, .02, { bone: 2 }); S.cone([0, J[0][1] - .02, -.01], .16, .215, .135, .014, { bone: 0 });
  S.cone([.1, J[10][1] - .2, -.03], .16, .14, .11, .01, { mir: 1, bone: 10 });
  S.group({ k: .03, col: P }); S.cone([.115, J[11][1] - .1, 0], .3, .086, .09, .01, { mir: 1, bone: 11 }); S.set({ col: swirl(C, 0x4f86d8) });
  S.caps(J[4], J[5], .078, .068, { mir: 1, bone: 4 }); S.cone(lerp3(J[5], J[6], .42), .13, .075, .062, .01, { mir: 1, bone: 5, rot: [0, 0, .67] });
  S.box([0, J[2][1] + .02, .17], [.035, .3, .09], .02, { bone: 2, sub: 1, k: .01 });
  S.group({ k: .02, col: C }); S.tor([0, J[4][1] + .055, 0], .088, .035, { bone: 2, rot: [.25, 0, 0] });
  S.group({ k: .01, col: Y }); for (let i = 0; i < 4; i++) S.ell([.075, J[4][1] - .07 - i * .08, .148 - i * .006], [.013, .013, .009], { bone: i > 1 ? 1 : 2 });
  // palette on the hip
  S.group({ k: .008, bone: 0, col: 0xa87440 }); S.ell([.225, J[0][1] - .02, .02], [.012, .13, .1]);
  S.group({ k: .001, bone: 0 }); [0xe8382c, 0xf3d02c, 0x2f8f52, 0xf4f1e4, 0x2a55c8].forEach((c, i) => S.ell([.24, J[0][1] + .05 * Math.sin(i * 1.25) - .01, .02 + .055 * Math.cos(i * 1.25)], [.014, .022, .022], { col: c }));
  fists(S.group(), J, skin); feet(S, J, 0x4a2e1c, 1.1);
  return meshSmooth(S, .0145);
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

const EPAL = [
  { a: 0x24242b, b: 0x0e0e12, c: 0xd3301e, s: 0xcfc6b2, e: 0xd3301e, em: 0 },
  { a: 0x2a3148, b: 0x0c0f1a, c: 0xff2a9a, s: 0x76839f, e: 0xff2a9a, em: 2.4 },
  { a: 0x8a3ff0, b: 0x3c1c94, c: 0xff7a1a, s: 0x8fe046, e: 0xffffff, em: .2 },
  { a: 0x4f9a4a, b: 0x31506b, c: 0xd9503a, s: 0x86c864, e: 0xff3b2c, em: 1.4 },
  { a: 0x2c4f9c, b: 0x1c2f63, c: 0xe7a41f, s: 0xb8c98a, e: 0xf6e27a, em: .5 }
];
// In the comic every villain has its own costume colours.
const CPAL = {
  grunt: { s: 0x7fe03a, a: 0x8a35f5, b: 0x35188a, c: 0xff7a1a },
  stalker: { s: 0x2fd6d0, a: 0xff3a92, b: 0x2c2a86, c: 0xffdc3a },
  brute: { s: 0xff7a34, a: 0x2a6cf0, b: 0x1f2060, c: 0xffd21a },
  wisp: { s: 0xff77bb, a: 0xb636e0, b: 0x4a1680, c: 0x4ce8ff }
};
function enemyHead(S, w, H, r, p) {
  S.set({ kind: w === NEON ? 1 : 0 });
  if (w === OIL) {
    // sunflower head
    S.set({ k: r * .1, bone: 3 });
    S.ell(H, [r * .85, r * .85, r * .4], { col: (x, y) => lerp3(hex(0x3a2210), hex(0x7a4a18), Math.sin(x * 90) * Math.sin(y * 90) * .5 + .5) });
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 13; i++) {
      const a = (i + ring * .5) / 13 * 6.283, R = r * (1.35 - ring * .12), zz = H[2] - r * (.1 + ring * .15);
      S.ell([Math.cos(a) * R, H[1] + Math.sin(a) * R, zz], [r * .62, r * .2, r * .07], { k: r * .04, rot: [0, 0, a], col: ring ? 0xd97f14 : p.c });
    }
    S.group({ bone: 3, k: .001 }); S.ell([r * .34, H[1] + r * .16, H[2] + r * .38], [r * .2, r * .12, r * .1], { mir: 1, col: p.e, em: p.em, rot: [0, 0, -.35] });
    S.caps([-r * .4, H[1] - r * .3, H[2] + r * .36], [r * .4, H[1] - r * .3, H[2] + r * .36], r * .06, r * .06, { col: p.e, em: p.em }); return;
  }
  if (w === NEON) {
    S.set({ k: .012, bone: 3 });
    S.box(H, [r * .85, r * .9, r * .95], r * .28, { col: p.a }); S.box([0, H[1] - r * .7, H[2] + r * .45], [r * .5, r * .3, r * .6], r * .12, { col: p.s });
    S.caps([r * .9, H[1] + r * .3, H[2]], [r * 1.1, H[1] + r * 1.7, H[2] - r * .6], r * .1, r * .03, { mir: 1, col: p.s });
    S.group({ bone: 3, k: .001, kind: 0 }); S.box([0, H[1] + r * .08, H[2] + r * .92], [r * .62, r * .1, r * .1], r * .06, { col: p.e, em: p.em }); S.ell([0, H[1] + r * .5, H[2] + r * .86], [r * .1, r * .1, r * .08], { col: p.e, em: p.em }); return;
  }
  if (w === VOX) {
    S.set({ k: .001, bone: 3 }); S.box(H, [r * 1.1, r * 1.1, r * 1.05], .001, { col: p.s });
    S.group({ bone: 3, k: .001 }); S.box([r * .52, H[1] + r * .22, H[2] + r], [r * .26, r * .26, r * .22], .001, { mir: 1, col: p.e, em: p.em }); S.box([0, H[1] - r * .5, H[2] + r], [r * .5, r * .26, r * .2], .001, { col: 0x17241a });
    S.caps([r * .9, H[1] + r, H[2]], [r * 1.2, H[1] + r * 1.7, H[2]], r * .24, r * .2, { mir: 1, col: 0xe8dcc0 }); return;
  }
  if (w === COMIC) {
    const P = (x, y, z) => [H[0] + x * r, H[1] + y * r, H[2] + z * r], E = (x, y, z) => [x * r, y * r, z * r], f = r * .075, y = p.type;
    S.group({ k: r * .16, bone: 3, col: p.s, fine: f }); S.ell(P(0, .22, 0), E(1, 1, .98)); S.ell(P(0, -.45, .24), E(y === 'stalker' ? .62 : 1.02, .58, .84));
    S.caps(P(.12, .5, .98), P(.8, .82, .6), r * .16, r * .12, { mir: 1, k: r * .08 }); S.ell(P(0, .06, 1.06), E(.15, .13, .16), { k: r * .06 });
    if (y === 'grunt' || y === 'brute') S.curve([P(.9, .25, 0), P(1.35, .42, -.1), P(1.75, .66, -.3)], r * .24, r * .03, { mir: 1 });
    // open mouth, tongue, teeth
    const mw = y === 'stalker' ? .46 : .7; S.group({ k: .001, bone: 3, col: 0x2a0a22, fine: f }); S.curve([P(-mw, -.26, .8), P(0, -.5, 1.02), P(mw, -.26, .8)], r * .22, r * .22);
    S.group({ k: .001, bone: 3, col: 0xff4a6a, fine: f }); S.ell(P(0, -.62, 1.06), E(mw * .45, .1, .16));
    S.group({ k: .001, bone: 3, col: 0xffffff, em: .5, fine: f }); S.curve([P(-mw * .86, -.2, .93), P(0, -.4, 1.17), P(mw * .86, -.2, .93)], r * .125, r * .125); S.caps(P(mw * .62, -.62, 1.02), P(mw * .7, -.3, 1.2), r * .13, r * .03, { mir: 1 });
    if (y !== 'wisp') S.cone(P(mw * .62, -.5, 1.1), r * .15, r * .1, r * .004, r * .012, { mir: 1 });
    S.group({ k: .001, bone: 3, col: 0xfff6c8, em: .8, fine: f }); S.ell(P(.42, .26, .8), E(.36, y === 'wisp' ? .4 : .3, .24), { mir: 1, rot: [0, .3, .2] });
    S.group({ k: .001, bone: 3, col: 0x140a20, fine: f }); S.ell(P(.36, .24, 1.03), E(.1, .15, .06), { mir: 1 });
    S.group({ k: r * .08, bone: 3, col: p.b, fine: f }); S.curve([P(.06, .34, 1.12), P(.42, .58, 1.04), P(.84, .82, .66)], r * .13, r * .05, { mir: 1 });
    S.group({ k: r * .1, bone: 3, col: p.c, fine: f * 1.2 });
    if (y === 'grunt') for (let i = 0; i < 6; i++) S.curve([P(0, 1.08 - i * .16, .5 - i * .34), P(0, 1.95 - i * .22, .3 - i * .42)], r * .26, r * .02);
    else if (y === 'stalker') for (let i = -2; i <= 2; i++) S.curve([P(i * .26, 1, .1), P(i * .5, 1.6, -.5), P(i * .72, 1.7, -1.4)], r * .2, r * .02);
    else if (y === 'brute') S.curve([P(.62, .95, .1), P(1.2, 1.35, .15), P(1.25, 1.95, .4)], r * .3, r * .03, { mir: 1 });
    else for (let i = 0; i < 3; i++) S.curve([P((i - 1) * .3, 1.05, .1), P((i - 1) * .5, 1.6, -.1), P((i - 1) * .4 + .3, 2, -.4)], r * .22, r * .02);
    S.set({ em: 0 }); return;
  }
  // oni mask
  head(S, H, r, p.c, { eye: 0xf3ead2, iris: 0x0a0a0c, lip: 0x0e0e12 });
  S.set({ k: r * .06 }); S.caps([r * .1, H[1] + r * .28, H[2] + r * .9], [r * .72, H[1] + r * .62, H[2] + r * .62], r * .12, r * .06, { mir: 1, col: p.b });
  S.group({ bone: 3, k: .003, col: 0xe9e0c8 });
  S.curve([[r * .42, H[1] + r * .8, H[2] + r * .45], [r * .72, H[1] + r * 1.35, H[2] + r * .6], [r * .6, H[1] + r * 1.95, H[2] + r * .8]], r * .19, r * .02, { mir: 1 });
  S.cone([r * .24, H[1] - r * .3, H[2] + r * .92], r * .18, r * .075, .001, .002, { mir: 1 }); S.cone([r * .15, H[1] - r * .62, H[2] + r * .86], r * .12, .001, r * .05, .002, { mir: 1 });
  S.group({ bone: 3, k: r * .2, col: 0x0f0f13 }); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 3.6; S.curve([[Math.sin(a) * r * .55, H[1] + r * .55, H[2] - Math.cos(a) * r * .55], [Math.sin(a) * r * 1.25, H[1] + r * .5, H[2] - Math.cos(a) * r * 1.2], [Math.sin(a) * r * 1.5, H[1] - r * .5, H[2] - Math.cos(a) * r * 1.35]], r * .34, r * .03); }
}
function buildEnemy(type, w) {
  const S = new Sculpt(), p = w === COMIC ? { ...EPAL[w], ...CPAL[type], type } : EPAL[w], K = w === NEON ? 1 : 0; if (w === COMIC) S.ink = type === 'brute' ? .028 : .017;
  if (type === 'wisp') {
    enemyHead(S, w, [0, 0, .05], .3, p);
    S.group({ k: .05, bone: 0, kind: 0, col: p.a });
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; S.curve([[Math.cos(a) * .16, -.18, Math.sin(a) * .14 - .06], [Math.cos(a) * .24, -.5, Math.sin(a) * .2 - .12], [Math.cos(a + .5) * .13, -.95, Math.sin(a + .5) * .12 - .25]], .075, .008); }
    return w === VOX ? meshVoxel(S, VS * 1.1) : meshSmooth(S, .024);
  }
  const P = PROP[type], J = P.J; S.set({ kind: K });
  if (type === 'grunt') {
    body(S, J, { c: p.a, skin: p.s, arm: p.s, m: 1.35, waist: 1.25, shin: p.b });
    enemyHead(S, w, [0, J[3][1] + .13, J[3][2] + .02], .165, p);
    S.group({ k: .02, kind: K, col: p.b }); S.tor([0, J[0][1] + .08, 0], .17, .035, { bone: 0 }); S.cone([0, J[0][1] - .06, 0], .11, .25, .17, .012, { bone: 0, col: p.c });
    S.group({ k: .02, kind: K }); S.ell([J[4][0] + .04, J[4][1] + .04, 0], [.13, .1, .13], { mir: 1, bone: 4, col: p.b }); S.cone([J[4][0] + .09, J[4][1] + .16, 0], .08, .04, .002, .003, { mir: 1, bone: 4, rot: [0, 0, -.5], col: p.s });
    S.tor(lerp3(J[5], J[6], .7), .055, .018, { mir: 1, bone: 5, rot: [0, 0, .67], col: p.c });
    fists(S.group({ kind: K }), J, p.s, 1.5); feet(S, J, p.b, 1.4);
    return w === VOX ? meshVoxel(S, VS) : meshSmooth(S, .021);
  }
  if (type === 'stalker') {
    body(S, J, { c: p.b, skin: p.s, m: .82, waist: .75, fore: p.a, arm: p.b });
    enemyHead(S, w, [0, J[3][1] + .11, J[3][2] + .02], .125, p);
    S.group({ k: .02, kind: K, col: p.a }); S.set({ bone: 2 });
    for (let i = 0; i < 5; i++) S.curve([[0, J[4][1] + .04 - i * .1, -.08], [0, J[4][1] + .1 - i * .1, -.26 + i * .025]], .035, .003, { bone: i > 3 ? 1 : 2, col: p.c });
    for (let i = 0; i < 4; i++) S.caps([.02, J[4][1] - .04 - i * .06, .1], [.14 - i * .012, J[4][1] - .01 - i * .06, .02], .014, .011, { mir: 1, col: p.s });
    S.group({ k: .008, kind: K }); // scythe arms
    const d = [.62, -.78, 0], q = J[6]; S.curve([[q[0], q[1], 0], [q[0] + d[0] * .18, q[1] + d[1] * .18, .07], [q[0] + d[0] * .42, q[1] + d[1] * .42, .1], [q[0] + d[0] * .7, q[1] + d[1] * .7, .02]], .045, .005, { mir: 1, bone: 6, col: p.c, em: w === NEON ? 1.6 : 0 });
    S.group({ k: .03, kind: K, bone: 0, col: p.a }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; S.curve([[Math.cos(a) * .1, J[0][1] + .03, Math.sin(a) * .09], [Math.cos(a) * .17, J[0][1] - .18, Math.sin(a) * .15], [Math.cos(a) * .18, J[0][1] - .4, Math.sin(a) * .17]], .055, .008); }
    feet(S.group({ kind: K }), J, p.a, 1.05, p.c);
    return w === VOX ? meshVoxel(S, VS) : meshSmooth(S, .019);
  }
  body(S, J, { c: p.a, skin: p.s, m: 2.45, waist: 1.25, arm: p.s, fore: p.s, shin: p.b, kk: 2 });
  S.set({ k: .06 }); S.ell([0, J[1][1] + .1, .12], [.36, .34, .3], { bone: 1, col: p.s }); S.caps([-.4, J[4][1] + .06, -.12], [.4, J[4][1] + .06, -.12], .26, .26, { bone: 2, col: p.a });
  enemyHead(S, w, [0, J[3][1] + .15, J[3][2] + .12], .24, p);
  S.group({ k: .02, kind: K });
  for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.3; S.cone([Math.sin(a) * .5, J[4][1] + .3 - Math.abs(a) * .1, -.24], .2, .085, .002, .006, { bone: 2, rot: [-.7, 0, -a * .8], col: p.c, em: w === NEON ? .8 : 0 }); }
  S.group({ k: .03, kind: K, col: p.b }); S.tor([0, J[0][1] + .1, .02], .33, .07, { bone: 0 }); S.ell([0, J[0][1] + .1, .37], [.12, .12, .05], { bone: 0, col: p.c }); S.cone([0, J[0][1] - .12, 0], .2, .42, .33, .02, { bone: 0, col: p.b });
  S.group({ k: .02, kind: K, bone: 5 }); for (let i = 0; i < 3; i++) S.tor(lerp3(J[5], J[6], .35 + i * .25), .12, .04, { mir: 1, rot: [0, 0, .67], col: i % 2 ? p.c : p.b });
  fists(S.group({ kind: K }), J, p.s, 3); feet(S, J, p.b, 2.5, p.s);
  return w === VOX ? meshVoxel(S, VS * 1.35) : meshSmooth(S, .034);
}

const DPAL = [
  { a: 0x1a1a20, b: 0xd6cdb8, c: 0xcf2c1b, h: 0xe6dcc4, e: 0xe03a20, em: .4 },
  { a: 0x141c38, b: 0x1cc8e8, c: 0xff2a9a, h: 0x9fb4e8, e: 0xfff04a, em: 3 },
  { a: 0x1fae5a, b: 0xffd838, c: 0xf0322c, h: 0xfff3d8, e: 0xffffff, em: .3 },
  { a: 0xc8402e, b: 0xf6b13c, c: 0xffe066, h: 0xf4ead2, e: 0x7dfcff, em: 2 },
  { a: 0x1f6a78, b: 0xeab52e, c: 0xe06a1c, h: 0xf0e2b0, e: 0xfff2a0, em: .8 }
];
const DN = 30, DSP = .92, JAW = 40;
const dragonR = i => i < 3 ? .5 + i * .12 : (.86 - .72 * Math.pow(Math.max(0, i - 9) / (DN - 9), 1.15));
function dragonSculpts(w) {
  const p = DPAL[w], B = new Sculpt(), H = new Sculpt(), K = w === NEON ? 1 : 0, eb = w === NEON ? 1.3 : 0;
  const scale = (x, y, z) => { const a = Math.atan2(y, x) * 2.55, u = z * 3.4, f = Math.floor(u), q = (u - f), v = a + (f & 1) * .5, g = v - Math.floor(v) - .5; return -(1 - q) * .05 * (1 - 3 * g * g) * (y < -.25 ? .3 : 1); };
  B.set({ k: .1, kind: K, col: (x, y, z) => { const r = Math.hypot(x, y); if (y / r < -.62) return Math.sin(z * 16) > -.6 ? hex(p.b) : hex(p.a).map(v => v * .5); const n = Math.sin(z * 2.1 + x * 3) * .5 + .5; return lerp3(hex(p.a), hex(p.b), n * n * .16 + (y / r > .8 ? .12 : 0)); }, ripple: scale });
  for (let i = 0; i < DN - 1; i++) { const z = -i * DSP; B.caps([0, 0, z], [0, 0, z - DSP], dragonR(i), dragonR(i + 1), { bone: i }); }
  B.group({ k: .05, kind: K, ripple: null, em: eb, col: p.c });
  for (let i = 1; i < (DN - 2) * 2; i++) { const q = i / 2, r = dragonR(q | 0), z = -q * DSP; B.ell([0, r + r * .28, z - .12], [.045 + r * .03, r * .52 + .03, .32], { bone: q | 0, rot: [-.75, 0, 0] }); }
  for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.4; B.ell([0, Math.sin(a) * .5, -(DN - 1) * DSP - .3 - Math.cos(a) * .45], [.04, .1, .55], { bone: DN - 1, rot: [a, 0, 0] }); }
  for (const li of [6, 15]) { // legs with claws
    const z = -li * DSP, r = dragonR(li);
    B.group({ k: .12, kind: K, em: 0, bone: li, col: p.a });
    B.curve([[r * .6, -r * .3, z], [r + .5, -r - .15, z - .35], [r + .45, -r - .8, z + .2]], .34, .16, { mir: 1, mirBone: li }); B.ell([r + .45, -r - .9, z + .32], [.2, .13, .26], { mir: 1, mirBone: li });
    B.group({ k: .03, bone: li, col: p.h }); for (let j = -1; j < 3; j++) B.curve([[r + .45 + j * .12 - .05, -r - .92, z + .5], [r + .45 + j * .17 - .05, -r - .92, z + .78], [r + .45 + j * .18 - .05, -r - 1.1, z + .92]], .075, .01, { mir: 1, mirBone: li });
  }
  const A = (x, y, z) => Math.sin(x * 30) * Math.sin(y * 27) * Math.sin(z * 29) * .012;
  H.set({ k: .16, bone: 0, kind: K, col: p.a, ripple: A });
  H.ell([0, .12, .1], [.55, .48, .68]); H.ell([0, .12, .95], [.36, .24, .78]); H.ell([0, .2, 1.52], [.32, .2, .26]);
  H.ell([.4, -.02, .25], [.24, .28, .4], { mir: 1 }); H.caps([.16, .42, .95], [.46, .5, .2], .1, .17, { mir: 1, k: .08 }); H.curve([[0, .36, .5], [0, .34, 1], [0, .36, 1.45]], .1, .07, { k: .06 });
  H.ell([.17, .33, 1.62], [.1, .08, .12], { mir: 1, k: .05 }); H.ell([.18, .34, 1.73], [.05, .045, .08], { mir: 1, sub: 1, k: .02 });
  H.ell([.42, .27, .62], [.17, .13, .2], { mir: 1, sub: 1, k: .06 });
  H.group({ k: .12, bone: JAW, col: p.a, ripple: A }); H.caps([0, -.3, .1], [0, -.24, 1.45], .27, .17); H.ell([0, -.2, 1.45], [.27, .11, .24]); H.ell([.36, -.18, .2], [.14, .22, .3], { mir: 1 });
  H.ell([0, -.42, .7], [.2, .14, .7], { col: p.b });
  H.group({ k: .02, bone: JAW, ripple: null, col: 0xb0242a, kind: 0 }); H.curve([[0, -.16, .3], [0, -.08, 1], [0, -.12, 1.5]], .13, .06);
  H.group({ k: .006, col: p.h, kind: 0 });
  for (let i = 0; i < 7; i++) { const z = 1.6 - i * .17, x = .27 - (i ? 0 : .08), l = i === 1 ? .15 : .075; H.cone([x, .02 - l * .6, z], l, .001, .05, .004, { mir: 1, bone: 0 }); H.cone([x - .04, -.1 + l * .5, z - .07], l * .85, .045, .001, .004, { mir: 1, mirBone: JAW, bone: JAW }); }
  H.set({ k: .02, bone: 0 }); // branched horns
  H.curve([[.28, .5, .05], [.42, .85, -.35], [.62, 1.05, -.9], [.6, 1.4, -1.35]], .12, .02, { mir: 1 }); H.curve([[.46, .93, -.5], [.78, 1.2, -.55], [.86, 1.5, -.7]], .07, .012, { mir: 1 }); H.curve([[.6, 1.04, -.85], [.9, 1.06, -1.2]], .055, .012, { mir: 1 });
  H.group({ k: .001, kind: 0 }); H.ell([.39, .27, .62], [.12, .1, .13], { mir: 1, col: p.e, em: Math.max(.8, p.em) }); H.ell([.485, .28, .67], [.03, .08, .045], { mir: 1, col: 0x080808 });
  H.group({ k: .09, kind: K, col: p.c, em: eb * .7 }); // mane and beard
  for (let i = 0; i < 15; i++) { const a = -.7 + i / 14 * 4.55, x = Math.cos(a), y = Math.sin(a), l = 1 + (i % 3) * .28; H.curve([[x * .46, .08 + y * .42, -.1], [x * .8, .08 + y * .72, -.55], [x * (.95 + .1 * l), .1 + y * .85, -.75 - .55 * l]], .16, .012); }
  for (let i = -1; i < 2; i++) H.curve([[i * .1, -.4, 1.25], [i * .16, -.72, 1.15], [i * .13, -1.05 - (i ? 0 : .2), .85]], .075, .008, { bone: JAW });
  H.group({ k: .01, kind: 0, em: eb, col: p.c }); H.curve([[.24, .2, 1.68], [.62, .4, 1.95], [1.05, .25, 1.75], [1.3, .5, 1.2], [1.65, .4, .8]], .05, .012, { mir: 1 });
  return [B, H];
}

// ---- Ink Dojo: six martial artists, told apart by value and silhouette because the ink world drops every hue but red.
// Open hands are bent back at the wrist: rest +z becomes "up" once the arm is stretched out.
function openHand(S, J, c, kind, m = 1) {
  const w = J[6], P = (a, b, z) => [w[0] + (.62 * a + .78 * b) * m, w[1] + (-.78 * a + .62 * b) * m, w[2] + z * m];
  S.set({ k: .012, bone: 6, mir: 1, col: c }); S.ell(P(.03, 0, .005), [.036 * m, .045 * m, .04 * m], { rot: [0, 0, .67] });
  if (kind === 'cup') {
    for (let i = 0; i < 3; i++) { const z = (i - 2.2) * .021; S.caps(P(.07, .025, z), P(.085, -.012, z), .0145, .014); S.caps(P(.085, -.012, z), P(.05, -.034, z), .014, .013); }
    S.curve([P(.06, 0, .03), P(.115, .01, .05), P(.145, 0, .02)], .0145, .011); S.curve([P(.045, -.03, .02), P(.1, -.035, .03), P(.135, -.02, .012)], .015, .012);
  } else {
    S.box(P(.045, 0, .045), [.043 * m, .017 * m, .048 * m], .015 * m, { rot: [0, 0, .67] });
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .022, l = .17 - Math.abs(i - 1.4) * .012; if (kind === 'claw') S.curve([P(.05, x, .085), P(.075, x * 1.45, .13), P(.12, x * 1.6, .135), P(.145, x * 1.5, .1)], .0145, .009); else S.curve([P(.048, x, .085), P(.05, x * 1.05, .13), P(.058, x * 1.05, l)], .0135, .01); }
    if (kind === 'claw') S.curve([P(.045, .04, .02), P(.085, .07, .04), P(.13, .062, .04)], .016, .01); else S.curve([P(.045, .035, .02), P(.055, .062, .06), P(.06, .062, .1)], .015, .011);
  }
  S.set({ mir: 0 });
}
// Ink lines painted on bare skin.
function muscles(S, J, m, c) {
  const u = J[4][0], hy = J[0][1], cy = J[2][1], sy = J[4][1], o = { paint: 1, col: c, k: .001 };
  S.box([0, (hy + sy) / 2, 0], [.0075, (sy - hy) * .45, .2], .001, { ...o, bone: 1 });
  S.curve([[.01, sy - .15 * m, .12 * m], [u * .5, sy - .165 * m, .125 * m], [u * .95, sy - .1 * m, .08 * m]], .011, .009, { ...o, mir: 1, bone: 2 });
  for (let i = 0; i < 3; i++) S.box([.035, cy + .035 - i * .062, .1 * m], [.04, .006, .05], .001, { ...o, mir: 1, bone: 1 });
  S.curve([[.085 * m, cy + .06, .09 * m], [.09 * m, cy - .06, .085 * m], [.06 * m, hy + .03, .1 * m]], .009, .008, { ...o, mir: 1, bone: 1 });
  S.curve([[.06, sy - .02, -.1 * m], [.12, sy - .11, -.1 * m], [.05, sy - .2, -.1 * m]], .009, .008, { ...o, mir: 1, bone: 2 });
}
function buildFighter(t) {
  const S = new Sculpt(), J = PROP[t].J, H = [0, J[3][1] + .13, .015], r = .105, K = 0x15151a, W = 0xefe8d8, R = 0xd22a1a, a = J[4], b = J[5], w = J[6], hy = J[0][1], cy = J[2][1], sy = J[4][1], arm = [0, 0, .67], M = { mir: 1 };
  const sleeve = (c, r0, r1, l, fr = .55) => S.cone(lerp3(a, b, fr), l, r1, r0, .012, { ...M, bone: 4, rot: arm, col: c }), cuff = (c, r0, r1, l, at) => S.cone(lerp3(b, w, at).map((v, i) => i === 2 ? v - .012 : v), l, r1, r0, .01, { ...M, bone: 5, rot: arm, col: c });
  // Each trouser leg keeps clear of the other, or the cloth would weld into a skirt.
  const legs = (c, t0, t1, s0, s1, l = .17) => { const x = Math.max(J[10][0] + .004, Math.max(t1, s0, s1) + .017), pl = (X, y, z) => Math.sin(Math.atan2(z, X - Math.sign(X) * x) * 7) * .005, o = { ...M, col: c, k: .012 }; S.cone([x, J[10][1] - .215, 0], .215, t1, t0, .012, { ...o, bone: 10, ripple: pl }); S.ell([x, J[11][1], 0], [t1 * .97, .1, t1 * .97], { ...o, bone: 11 }); S.cone([x, J[11][1] + .01 - l, -.005], l, s1, s0, .012, { ...o, bone: 11, ripple: pl }); };
  const brow = (c, th = .012, dy = 0) => { S.group({ bone: 3, k: .01, col: c }); S.curve([[r * .1, H[1] + r * .22 + dy, H[2] + r * .92], [r * .4, H[1] + r * .32 + dy, H[2] + r * .84], [r * .68, H[1] + r * .2 + dy, H[2] + r * .62]], th, th * .6, M); };
  const belt = (c, th = .024, rad = .122) => { S.group({ k: .012, bone: 0, col: c }); S.tor([0, hy + .075, 0], rad, th); S.box([0, hy + .072, rad + .018], [.032, .024, .022], .014); };

  if (t === 'karate') {
    const skin = 0xd8c2a0; body(S, J, { c: W, skin, top: W, arm: W, fore: skin, leg: W, shin: W, m: .98 }); head(S, H, r, skin, { eye: 0x111114, lip: 0x9a6a58 });
    S.group({ k: .03, col: W }); S.cone([0, cy + .09, 0], .2, .13, .195, .02, { bone: 2 }); S.cone([0, hy - .035, 0], .12, .185, .13, .01, { bone: 0 });
    sleeve(W, .082, .098, .165); cuff(W, .085, .1, .075, .22); legs(W, .1, .11, .105, .1, .165);
    S.group({ k: .006, col: 0x3a3a40 }); S.curve([[.09, sy + .07, .02], [.07, sy - .02, .165], [-.045, cy - .04, .16]], .013, .012, { bone: 2 }); S.curve([[-.09, sy + .07, .02], [-.07, sy - .02, .172], [.05, cy - .04, .17]], .013, .012, { bone: 2 });
    belt(K); S.group({ k: .02, bone: 3, col: K }); S.ell([0, H[1] + r * .42, H[2] - r * .22], [r * .9, r * .78, r * .96]); S.ell([0, H[1] - r * .05, H[2] - r * .55], [r * .74, r * .7, r * .55]);
    for (let i = 0; i < 11; i++) { const q = (i / 10 - .5) * 3.4; S.curve([[Math.sin(q) * r * .5, H[1] + r * 1.05, H[2] - r * .1 + Math.cos(q) * r * .3], [Math.sin(q) * r * .85, H[1] + r * 1.12, H[2] + Math.cos(q) * r * .8], [Math.sin(q) * r * .95, H[1] + r * .72, H[2] + Math.cos(q) * r * 1.02]], r * .2, r * .03); }
    S.group({ k: .006, bone: 3, col: R }); S.tor([0, H[1] + r * .42, H[2] - r * .06], r * .93, .012, { rot: [.08, 0, 0] }); S.box([0, H[1] + r * .4, H[2] - r * 1.02], [.022, .016, .016], .01);
    brow(K); fists(S.group(), J, skin); feet(S, J, skin);
  } else if (t === 'tiger') {
    const skin = 0xdcc6a6; body(S, J, { c: skin, skin, top: skin, arm: skin, fore: skin, leg: 0xbdb39c, shin: W, m: 1.13 }); muscles(S, J, 1.13, 0x4a3a30);
    S.set({ paint: 1, k: .001, col: 0x24201d }); for (let i = 0; i < 4; i++) { S.tor(lerp3(b, w, .12 + i * .2), .055, .0105, { ...M, bone: 5, rot: [.25 * (i % 2 ? 1 : -1), 0, .67 + (i % 2 ? .3 : -.2)] }); S.tor(lerp3(a, b, .25 + i * .18), .066, .0105, { ...M, bone: 4, rot: [.25 * (i % 2 ? 1 : -1), 0, .67 + (i % 2 ? .3 : -.2)] }); } S.set({ paint: 0 });
    head(S, H, r * 1.02, skin, { eye: 0x111114, lip: 0x9a6a58 }); S.group({ k: .001, bone: 3, col: K }); for (let i = 0; i < 6; i++) S.ell([(i % 2 ? .026 : -.026), H[1] + r * 1.02 - (i >> 1) * .003, H[2] - .03 + (i >> 1) * .034 - .01], [.008, .007, .008]);
    S.group({ k: .03, bone: 2, col: R }); S.curve([[a[0] * .9, sy + .06, 0], [a[0] * .35, sy - .08, .145], [-.09, cy - .04, .15], [-.15, cy - .1, .02]], .045, .05); S.curve([[a[0] * .9, sy + .06, -.01], [a[0] * .3, sy - .08, -.15], [-.1, cy - .04, -.14], [-.15, cy - .1, .02]], .045, .05); S.ell([a[0] + .01, sy + .015, 0], [.1, .085, .105]);
    S.group({ k: .03, bone: 0, col: R }); S.cone([0, hy - .08, 0], .17, .215, .135, .012, { ripple: (x, y, z) => Math.sin(Math.atan2(z, x) * 9) * .007 }); belt(K, .034, .135);
    S.group({ k: .03 }); legs(0xbdb39c, .115, .135, .12, .075, .11); S.group({ k: .008, col: 0x3a3630 }); for (let i = 0; i < 4; i++) S.tor([J[10][0], J[11][1] - .2 - i * .045, -.003], .056 - i * .003, .007, { ...M, bone: 11, rot: [.2 * (i % 2 ? 1 : -1), 0, 0] });
    S.group({ k: .004, bone: 2, col: 0x5b2a1e }); for (let i = 0; i < 19; i++) { const q = i / 19 * 6.283, d = Math.cos(q); S.ell([Math.sin(q) * .115, sy + .055 - (d > 0 ? d * .15 : -d * -.03), d * .125 + .03], [.021, .021, .021]); }
    brow(K, .017); openHand(S.group(), J, skin, 'claw', 1.12); feet(S, J, K, 1.05);
  } else if (t === 'drunk') {
    const G = 0x7f7a70, skin = 0xd2b896, D = 0x45423d; body(S, J, { c: skin, skin, top: skin, arm: G, fore: skin, leg: D, shin: D, m: .92 }); muscles(S, J, .92, 0x5b4636); head(S, H, r, skin, { eye: 0x111114, lip: 0x8a4a3c });
    S.group({ k: .03, col: G }); S.cone([.0, cy + .09, -.025], .2, .135, .185, .015, { bone: 2 }); S.cone([0, hy - .06, -.01], .16, .23, .135, .01, { bone: 0, ripple: (x, y, z) => Math.sin(Math.atan2(z, x) * 7) * .009 });
    S.ell([0, cy + .1, .16], [.062, .19, .075], { sub: 1, k: .03, bone: 2 }); sleeve(G, .08, .11, .17); cuff(G, .1, .15, .11, .25); legs(D, .095, .12, .115, .1, .15);
    S.group({ k: .008, col: 0x2a2826 }); S.curve([[.075, sy + .07, 0], [.085, sy - .03, .13], [.06, cy - .06, .15]], .014, .013, { ...M, bone: 2 }); S.group({ k: .01, col: 0xa9a294 }); S.box([.12, hy - .14, .17], [.045, .05, .012], .006, { bone: 0, rot: [-.15, .5, .2] }); S.box([J[11][0], J[11][1] + .02, .1], [.045, .05, .014], .006, { bone: 13, rot: [0, 0, .15] });
    belt(R, .03, .13); S.group({ k: .02, bone: 3, col: K }); S.ell([0, H[1] + r * .4, H[2] - r * .25], [r * .9, r * .74, r * .92]); S.ell([0, H[1] - r * .1, H[2] - r * .6], [r * .74, r * .74, r * .5]); S.ell([.01, H[1] + r * 1.32, H[2] - r * .35], [r * .36, r * .32, r * .36], { k: .012 });
    for (const [x, z, l] of [[.6, .7, 1.3], [-.75, .5, 1.6], [.9, 0, 1.5], [-.9, -.1, 1.2], [.2, -1, 1.6], [-.35, -.95, 1.9]]) S.curve([[x * r * .7, H[1] + r * .8, H[2] + z * r * .7], [x * r * 1.05, H[1] + r * .3, H[2] + z * r * 1.05], [x * r * 1.12, H[1] + r * (.9 - l), H[2] + z * r * 1.15]], r * .1, r * .025);
    for (let i = 0; i < 7; i++) { const q = (i / 6 - .5) * 1.9; S.curve([[Math.sin(q) * r * .5, H[1] - r * .75, H[2] + r * (.2 + .45 * Math.cos(q))], [Math.sin(q) * r * .55, H[1] - r * 1.15, H[2] + r * (.25 + .5 * Math.cos(q))]], r * .13, r * .03); }
    S.group({ k: .006, bone: 3, col: R }); S.tor([.01, H[1] + r * 1.08, H[2] - r * .32], r * .27, .009); brow(K, .011, -.004);
    S.group({ k: .03, bone: 0, col: 0xc79a62 }); S.ell([.2, hy - .09, .05], [.072, .075, .072]); S.ell([.2, hy + .015, .05], [.045, .045, .045]); S.caps([.2, hy + .05, .05], [.2, hy + .085, .05], .014, .012); S.group({ k: .004, bone: 0, col: R }); S.tor([.2, hy - .03, .05], .04, .01); S.caps([.2, hy - .02, .05], [.13, hy + .08, .05], .008, .008);
    openHand(S.group(), J, skin, 'cup'); feet(S, J, D); S.group({ k: .01 }); S.box([J[12][0], .012, .045], [.058, .014, .148], .01, { ...M, bone: 12, col: 0xb08d55 });
  } else if (t === 'taichi') {
    const G = 0x212229, skin = 0xdcc8aa, V = 0xf3eee2; body(S, J, { c: G, skin, top: G, arm: G, fore: G, leg: G, shin: 0x2c2c33, m: .9 }); head(S, H, r, skin, { eye: 0x111114, lip: 0x9a6a58 });
    const pl = (x, y, z) => Math.sin(Math.atan2(z, x) * 10) * .006; S.group({ k: .035, col: G }); S.cone([0, cy + .09, 0], .2, .125, .185, .02, { bone: 2 }); S.cone([0, hy - .1, 0], .2, .235, .125, .012, { bone: 0, ripple: pl });
    S.cone([J[10][0] + .01, J[10][1] - .3, 0], .22, .165, .13, .012, { ...M, bone: 10 }); sleeve(G, .078, .105, .17); cuff(G, .095, .14, .125, .35); S.group({ k: .01, col: V }); cuff(V, .128, .142, .018, .76);
    S.group({ k: .008, col: V, bone: 2 }); S.tor([0, sy + .085, 0], .062, .016); for (let i = 0; i < 4; i++) { S.caps([-.03, sy - .02 - i * .085, .155 - i * .006], [.03, sy - .02 - i * .085, .155 - i * .006], .008, .008); S.ell([0, sy - .02 - i * .085, .162 - i * .006], [.013, .011, .011]); } S.box([0, hy - .09, .185], [.01, .2, .012], .006, { bone: 0, rot: [-.22, 0, 0] });
    S.group({ k: .001, bone: 2, col: V }); S.ell([0, sy - .13, -.15], [.075, .075, .02]); S.set({ paint: 1, col: K }); S.ell([-.04, sy - .13, -.16], [.04, .09, .06]); S.ell([0, sy - .095, -.16], [.038, .038, .06]); S.set({ col: V }); S.ell([0, sy - .167, -.16], [.037, .037, .06]); S.set({ paint: 0 });
    belt(V, .02, .128); S.group({ k: .025, bone: 3, col: V }); S.ell([0, H[1] + r * .4, H[2] - r * .3], [r * .88, r * .72, r * .86]); S.ell([0, H[1] - r * .1, H[2] - r * .6], [r * .76, r * .8, r * .5]); S.ell([0, H[1] + r * 1.25, H[2] - r * .4], [r * .3, r * .3, r * .3], { k: .012 }); S.curve([[0, H[1] - r * .3, H[2] - r * .95], [0, H[1] - r * 1.3, H[2] - r * 1.35], [0, H[1] - r * 2.5, H[2] - r * 1.3]], r * .42, r * .06);
    S.group({ k: .018, bone: 3, col: V }); S.curve([[0, H[1] - r * .7, H[2] + r * .6], [0, H[1] - r * 1.5, H[2] + r * .95], [0, H[1] - r * 2.9, H[2] + r * .85]], r * .36, r * .03); S.curve([[r * .3, H[1] - r * .6, H[2] + r * .55], [r * .3, H[1] - r * 1.3, H[2] + r * .8], [r * .12, H[1] - r * 2.2, H[2] + r * .85]], r * .2, r * .03, M); S.curve([[r * .06, H[1] - r * .36, H[2] + r * .95], [r * .4, H[1] - r * .5, H[2] + r * .88], [r * .62, H[1] - r * 1.15, H[2] + r * .75]], r * .085, r * .02, M);
    S.caps([-.12, H[1] + r * 1.25, H[2] - r * .4], [.12, H[1] + r * 1.25, H[2] - r * .4], .007, .005, { col: R }); S.group({ bone: 3, k: .01, col: V }); S.curve([[r * .12, H[1] + r * .24, H[2] + r * .92], [r * .45, H[1] + r * .34, H[2] + r * .84], [r * .85, H[1] + r * .02, H[2] + r * .66]], .013, .006, M);
    openHand(S.group(), J, skin, 'palm'); feet(S, J, K); S.group({ k: .008 }); S.box([J[12][0], .012, .043], [.055, .012, .142], .01, { ...M, bone: 12, col: V });
  } else if (t === 'muay') {
    const skin = 0xcbae8a, D = 0x4e3a2c; body(S, J, { c: skin, skin, top: skin, arm: skin, fore: W, leg: skin, shin: skin, m: 1.04, waist: .95 }); muscles(S, J, 1.04, D); head(S, H, r, skin, { eye: 0x111114, lip: 0x8a5a48 });
    S.set({ k: .02 }); S.group({ k: .03, col: K }); S.cone([0, hy - .02, 0], .085, .165, .125, .012, { bone: 0 }); S.cone([J[10][0] + .016, J[10][1] - .12, 0], .13, .152, .105, .01, { ...M, bone: 10, ripple: (x, y, z) => Math.sin(Math.atan2(z, x - Math.sign(x) * .1) * 6) * .007 });
    S.group({ k: .006, col: R }); S.tor([J[10][0] + .016, J[10][1] - .25, 0], .152, .012, { ...M, bone: 10 }); S.box([J[10][0] + .13, J[10][1] - .12, 0], [.012, .13, .03], .008, { ...M, bone: 10, rot: [0, 0, .18] }); S.group({ k: .01, bone: 0, col: W }); S.tor([0, hy + .07, 0], .121, .026); S.group({ k: .001, bone: 0, col: R }); S.box([0, hy + .07, .14], [.05, .016, .012], .004);
    S.group({ k: .006, col: 0xa89c86 }); for (let i = 0; i < 6; i++) S.tor(lerp3(b, w, .38 + i * .115), .051 - i * .0035, .009, { ...M, bone: 5, rot: [.12 * (i % 2 ? 1 : -1), 0, .67] });
    S.group({ k: .008, col: R }); S.tor(lerp3(a, b, .42), .066, .012, { ...M, bone: 4, rot: arm }); S.curve([lerp3(a, b, .42).map((v, i) => i === 0 ? v + .06 : v), [b[0] + .02, b[1] + .05, .0], [b[0] + .045, b[1] - .02, -.02]], .011, .005, { ...M, bone: 4 });
    S.group({ k: .015, bone: 3, col: K }); S.ell([0, H[1] + r * .42, H[2] - r * .2], [r * .86, r * .74, r * .93]); S.group({ k: .006, bone: 3, col: R }); S.tor([0, H[1] + r * .52, H[2] - r * .08], r * .9, .018, { rot: [.18, 0, 0] }); S.group({ k: .001, bone: 3, col: W }); for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283; S.ell([Math.sin(q) * r * .96, H[1] + r * .52 - Math.cos(q) * .02, H[2] - r * .08 + Math.cos(q) * r * .96], [.011, .021, .011]); } S.group({ k: .01, bone: 3, col: R }); S.curve([[0, H[1] + r * .66, H[2] - r * .98], [0, H[1] + r * .95, H[2] - r * 1.5], [0, H[1] + r * .5, H[2] - r * 1.95]], .014, .009);
    brow(K); fists(S.group(), J, W, 1.12); feet(S, J, skin); S.group({ k: .01, col: W }); S.cone([J[12][0], J[12][1] + .045, -.006], .045, .044, .042, .006, { ...M, bone: 11 });
  } else {
    const skin = 0x4d443c, D = 0x1d1916; body(S, J, { c: skin, skin, top: skin, arm: skin, fore: skin, leg: W, shin: W, m: 1, waist: .92 }); muscles(S, J, 1, D); head(S, H, r, skin, { eye: 0xefe8d8, iris: K, lip: 0x3a2a24 });
    S.group({ k: .03, col: W }); S.cone([0, hy - .02, 0], .09, .15, .118, .012, { bone: 0 }); legs(W, .1, .125, .12, .15, .185); S.group({ k: .008, col: 0x2a2a30 }); S.box([J[10][0] + .118, J[10][1] - .2, 0], [.008, .2, .014], .005, { ...M, bone: 10, rot: [0, 0, .06] }); S.box([J[10][0] + .137, J[11][1] - .19, -.005], [.008, .17, .014], .005, { ...M, bone: 11, rot: [0, 0, .08] });
    belt(R, .018, .118); S.group({ k: .006, bone: 5, col: R }); S.tor(lerp3(b, w, .88), .038, .011, { ...M, rot: arm }); S.group({ k: .006, bone: 2, col: W }); for (let i = 0; i < 13; i++) { const q = (i / 12 - .5) * 3.3; S.ell([Math.sin(q) * .085, sy + .05 - Math.max(0, Math.cos(q)) * .1, Math.cos(q) * .095 + .025], [.009, .009, .009]); }
    S.group({ k: .02, bone: 3, col: K }); S.ell([0, H[1] + r * .45, H[2] - r * .25], [r * .9, r * .74, r * .92]);
    for (let i = 0; i < 17; i++) { const q = (i / 16 - .5) * 4.5, s = Math.sin(q), c = -Math.cos(q), l = 1.7 + (i * 7 % 5) * .16; S.curve([[s * r * .5, H[1] + r * 1.05, H[2] + c * r * .45], [s * r * 1.12, H[1] + r * .8, H[2] + c * r * 1.05], [s * r * 1.35, H[1] - r * .3, H[2] + c * r * 1.3], [s * r * 1.25, H[1] + r * .7 - r * l, H[2] + c * r * 1.35]], r * .17, r * .1); }
    brow(K, .01); openHand(S.group(), J, skin, 'palm'); feet(S, J, skin);
  }
  return meshSmooth(S, .0145);
}

// ---- Vellum & Iron: eight soldiers of the twelfth century. kind 1.8 is drawn as mail, 2.3 as laced plates.
// `o`: cloth, trim, legs, skin, hat and coat of a common soldier (t = 'man').
function buildWarrior(t, o = {}, h0 = .0145, hi = 0) {
  const S = new Sculpt(); S.hi = hi; const J = PROP[t].J, r = .105, H = [0, J[3][1] + .13, .015], a = J[4], b = J[5], w = J[6], hy = J[0][1], cy = J[2][1], sy = J[4][1], hx = J[10][0], arm = [0, 0, .67], M = { mir: 1 };
  const K = 0x17171c, W = 0xf0e9d8, R = 0xc8281a, B = 0x24489c, G = 0xd9a11e, V = 0x2c7a4a, STEEL = 0xb9bbc0, IRON = 0x9b9da4, LEA = 0x5a4634, MAIL = 1.8, LAM = 2.3, skin = o.s ? o.s : t === 'saracen' ? 0xc09a72 : t === 'almogavar' ? 0xc8a27c : 0xdac3a2;
  const g = o => S.group(Object.assign({ kind: 0, em: 0, mir: 0, paint: 0, sub: 0, k: .012 }, o)), pl = (n, d) => (x, y, z) => Math.sin(Math.atan2(z, x) * n) * d;
  const gather = !hi ? undefined : (x, y, z) => { const s = (Math.abs(x) - a[0]) * .62 - (y - a[1]) * .78, q = Math.atan2(z, (Math.abs(x) - a[0]) * .78 + (y - a[1]) * .62); return (Math.sin(s * 74 + Math.sin(q * 2 + s * 9) * 1.5) * .0038 + Math.sin(s * 41 - q * 1.6 + 1) * .0042); };
  const sleeve = (c, r0, r1, l, fr = .5) => S.cone(lerp3(a, b, fr), l, r1, r0, .012, { ...M, bone: 4, rot: arm, col: c, ...(gather && c !== IRON ? { ripple: gather } : {}) }), cuff = (c, r0, r1, l, at) => S.cone(lerp3(b, w, at), l, r1, r0, .01, { ...M, bone: 5, rot: arm, col: c, ...(gather && c !== IRON ? { ripple: gather } : {}) });
  // A skirt split for riding: hips plus one panel per thigh, so a long stride opens it instead of tearing it.
  const skirt = (c, len, r0, r1, n = 8, d = .006) => { S.cone([0, hy - .05, 0], .13, r0 + .03, r0 - .02, .012, { bone: 0, col: c, k: .05, ripple: pl(n, d) }); S.cone([hx + .012, J[10][1] - len / 2, 0], len / 2, r1, r0 * .72, .012, { ...M, bone: 10, col: c, k: .05, ripple: (x, y, z) => Math.sin(Math.atan2(z, x - Math.sign(x) * hx) * n) * d }); };
  const hem = (c, y, rad, th = .012) => {
    if (!hi) return S.tor([hx + .012, J[10][1] - y, 0], rad, th, { ...M, bone: 10, col: c });
    const G = S.groups[S.groups.length - 1], n = G.length; S.box([hx + .012, J[10][1] - y, 0], [.34, Math.max(.0085, th * 1.05), .34], .001, { ...M, paint: 1, bone: 10, col: c }); const band = G.splice(n); // woven into the skirt itself, so that folds cannot hide it
    [...S.groups].reverse().find(q => q.some(p => p.bone === 10 && !p.paint)).push(...band);
  };
  const belt = (c, th = .02, rad = .132) => { S.tor([0, hy + .075, 0], rad, th, { bone: 0, col: c }); S.box([0, hy + .072, rad + .016], [.026, .022, .016], .01, { bone: 0, col: G }); };
  const coif = (k = 1) => { g({ bone: 3, k: .03, col: IRON, kind: MAIL }); S.ell([0, H[1] + r * .2, H[2] - r * .34], [r * 1.02 * k, r * 1.12, r * .96]); S.ell([0, H[1] - r * .6, H[2] - r * .1], [r * .92 * k, r * .5, r * .86]); S.cone([0, sy + .06, -.004], .05, .125, .085, .012, { bone: 2, k: .04 }); };
  const boots = (c, m = 1) => { g({ k: .02 }); feet(S, J, c, m); }, wraps = (c, x = .055) => { g({ k: .006, col: c }); for (let i = 0; i < 8; i++) S.tor([hx, J[11][1] - .08 - i * .038, -.006], x + .007 - i * .0028, .0085, { ...M, bone: 11, rot: [.22, 0, .1] }); };
  const brow = (c, th = .012) => { S.hair = c; if (hi) return; g({ bone: 3, k: .01, col: c }); S.curve([[r * .1, H[1] + r * .2, H[2] + r * .92], [r * .4, H[1] + r * .3, H[2] + r * .84], [r * .68, H[1] + r * .18, H[2] + r * .62]], th, th * .6, M); };
  const beard = (c, l, n = 7, wd = .55) => { g({ bone: 3, k: .02, col: c }); S.ell([0, H[1] - r * .72, H[2] + r * .42], [r * .56, r * .36, r * .42]); for (let i = 0; i < n; i++) { const q = (i / (n - 1) - .5) * 2, y = H[1] - r * .7, L = l * (1 - Math.abs(q) * .45); S.curve([[q * r * wd, y, H[2] + r * (.75 - Math.abs(q) * .35)], [q * r * wd * .9, y - r * L * .55, H[2] + r * (.95 - Math.abs(q) * .3)], [q * r * wd * .5, y - r * L, H[2] + r * .85]], r * .15, r * .03); } S.curve([[r * .05, H[1] - r * .35, H[2] + r * .97], [r * .34, H[1] - r * .42, H[2] + r * .9], [r * .56, H[1] - r * .8, H[2] + r * .72]], r * .1, r * .03, M); };
  const conical = (c, hgt, nasal) => { g({ bone: 3, k: .014, col: c, kind: 1 }); const y = H[1] + r * .42; S.cone([0, y + hgt / 2 * r, H[2] - r * .1], hgt / 2 * r, r * 1.04, r * .16, .014); S.ell([0, y + r * .28, H[2] - r * .1], [r * 1.07, r * .62, r * 1.07]); S.group({ k: .006, col: G }); S.tor([0, y, H[2] - r * .1], r * 1.09, .012); S.box([0, y + r * .4, H[2] + r * .88], [.011, r * .5, .01], .005, { rot: [-.42, 0, 0] }); if (nasal) { S.group({ k: .008, col: c }); S.box([0, H[1] + r * .08, H[2] + r * 1.13], [.0135, r * .42, .008], .006, { rot: [-.05, 0, 0] }); } };
  const cross = (c, x, y, z, s, th, bone, dz = .12) => { S.tight = 1; for (const [ex, ey] of [[th, s * 1.25], [s, th]]) S.box([x, y, z], [ex, ey, dz], .001, { paint: 1, col: c, bone }); };
  const hood = { eye: 0x111114, lip: 0x9a6a58 };
  const scabbard = c => { g({ k: .008, bone: 0 }); S.box([hx + .1, hy - .14, -.12], [.014, .36, .028], .01, { col: c, rot: [.55, 0, .12] }); S.box([hx + .155, hy + .09 - .56, -.315], [.018, .03, .03], .01, { col: G, rot: [.55, 0, .12] }); };

  if (t === 'norman') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: 0x6e6a66, shin: IRON, m: 1.04 }); S.set({ kind: 0 }); g({ k: .02 }); head(S, H, r, skin, hood); brow(0x6b4a2a); coif();
    g({ k: .03, col: IRON, kind: MAIL }); S.cone([0, cy + .1, 0], .19, .15, .2, .015, { bone: 2 }); sleeve(IRON, .082, .1, .17); skirt(IRON, .4, .19, .19, 7, .004);
    g({ k: .01 }); S.cone([hx + .012, J[10][1] - .43, 0], .035, .197, .19, .008, { ...M, bone: 10, col: R, ripple: pl(9, .006) }); hem(G, .4, .2, .009); belt(LEA); g({ k: .01, col: R, bone: 2 }); S.curve([[a[0] * .9, sy + .06, 0], [a[0] * .35, sy - .12, .265], [-.17, cy - .16, .07]], .016, .016); S.curve([[a[0] * .9, sy + .06, -.02], [a[0] * .35, sy - .12, -.20], [-.17, cy - .16, -.07]], .016, .016); scabbard(R);
    conical(STEEL, 1.35, 1); g({ k: .012 }); fists(S, J, LEA, 1.05); boots(LEA);
  } else if (t === 'varangian') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: B, leg: 0x55524e, shin: 0x55524e, m: 1.12 }); S.set({ kind: 0 }); g({ k: .02 }); head(S, H, r * 1.02, skin, hood); brow(0xb98a4a, .015); coif(1.04);
    g({ k: .02, col: G, kind: LAM }); S.cone([0, cy + .07, 0], .19, .165, .205, .016, { bone: 2, ripple: (x, y) => Math.sin(y * 107) * .003 }); S.cone([a[0] + .035, sy - .02, 0], .07, .115, .07, .012, { ...M, bone: 4, rot: arm }); g({ k: .008, col: R, bone: 2 }); S.tor([0, cy + .04, .002], .186, .014);
    g({ k: .03, col: B }); skirt(B, .42, .2, .21, 8, .008); cuff(B, .062, .058, .1, .4); g({ k: .008 }); hem(G, .4, .216, .014); hem(G, .33, .205, .006); belt(LEA, .026, .15); S.tor(lerp3(b, w, .8), .046, .012, { ...M, bone: 5, rot: arm, col: G });
    beard(0xc9a86a, 2.1, 9, .7); g({ k: .006, bone: 3, col: R }); S.tor([0, H[1] - r * 2.1, H[2] + r * .88], .03, .009); conical(IRON, 1.15, 0); g({ k: .008, bone: 3, col: IRON, kind: 1 }); S.tor([r * .36, H[1] + r * .06, H[2] + r * .92], r * .25, .008, { mir: 1, rot: [1.4, 0, 0] }); S.box([0, H[1] - r * .02, H[2] + r * 1.12], [.012, r * .34, .008], .006);
    g({ k: .012 }); fists(S, J, skin, 1.12); boots(LEA, 1.08); wraps(0x8d8472, .058);
  } else if (t === 'saxon') {
    const C = 0xcfc3a6, T = 0x6f6758, HR = 0xb9853a; body(S, J, { c: C, skin, top: C, arm: C, fore: C, leg: T, shin: T, m: 1 }); head(S, H, r, skin, hood); brow(HR, .013);
    g({ k: .03, col: C }); const q = pl(22, .0045); S.cone([0, cy + .09, 0], .2, .15, .195, .015, { bone: 2, ripple: q }); sleeve(C, .08, .09, .17); cuff(C, .072, .062, .12, .42); S.cone([0, hy - .06, 0], .14, .2, .145, .012, { bone: 0, ripple: q }); S.cone([hx + .01, J[10][1] - .14, 0], .13, .165, .14, .012, { ...M, bone: 10, k: .05, ripple: pl(12, .005) });
    g({ k: .008 }); hem(R, .27, .172, .013); belt(LEA, .022, .15); S.box([-.1, hy + .02, .13], [.11, .022, .016], .01, { bone: 0, col: LEA, rot: [0, -.35, .12] }); S.box([-.2, hy + .046, .085], [.03, .017, .016], .01, { bone: 0, col: G, rot: [0, -.35, .12] });
    g({ k: .03, bone: 3, col: HR }); S.ell([0, H[1] + r * .1, H[2] - r * .45], [r * .92, r * 1.02, r * .7]); for (let i = 0; i < 9; i++) { const u = (i / 8 - .5) * 3.6, s = Math.sin(u), c = -Math.cos(u); S.curve([[s * r * .85, H[1] + r * .3, H[2] + c * r * .8], [s * r * 1.05, H[1] - r * .5, H[2] + c * r * 1], [s * r * .95, H[1] - r * 1.35, H[2] + c * r * 1.05]], r * .19, r * .05); }
    g({ bone: 3, k: .01, col: HR }); S.curve([[r * .04, H[1] - r * .32, H[2] + r * 1.02], [r * .4, H[1] - r * .42, H[2] + r * .92], [r * .66, H[1] - r * 1.15, H[2] + r * .78]], r * .13, r * .03, M);
    conical(0x8f9096, .95, 1); g({ k: .012 }); fists(S, J, skin); boots(LEA); wraps(0xb8ac90);
  } else if (t === 'castilian') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: IRON, shin: IRON, m: 1.03 }); S.set({ kind: 0 }); coif(1.02);
    g({ k: .03, col: R }); S.cone([0, cy + .08, 0], .22, .148, .185, .016, { bone: 2 }); skirt(R, .5, .19, .21, 9, .009); // golden castle on the breast
    S.group({ k: .012, col: G, bone: 2 }); const ky = cy + .08; for (const [x, y, ex, ey] of [[0, -.035, .062, .042], [0, .04, .021, .04], [-.045, .022, .015, .03], [.045, .022, .015, .03], [0, .088, .027, .009], [-.045, .058, .02, .007], [.045, .058, .02, .007]]) S.box([x, ky + y, .185 - Math.abs(x) * .3], [ex, ey, .013], .004); S.set({ col: K }); S.box([0, ky - .048, .197], [.014, .026, .008], .004);
    g({ k: .008 }); hem(G, .47, .216, .012); belt(LEA, .02, .15); scabbard(K);
    g({ bone: 3, k: .01, col: STEEL, kind: 1 }); S.cone([0, H[1] + r * .85, H[2] - r * .08], r * .42, r * 1.1, r * .98, .012); S.cone([0, H[1] + r * .02, H[2] + r * .12], r * .72, r * .82, r * 1.0, .012); S.set({ kind: 0, col: K }); S.box([r * .42, H[1] + r * .26, H[2] + r * 1.0], [r * .33, r * .055, r * .2], .004, { ...M, rot: [0, .42, 0] }); S.set({ col: G, kind: 1 }); S.tor([0, H[1] + r * 1.27, H[2] - r * .08], r * 1.0, .012); S.box([0, H[1] + r * .1, H[2] + r * 1.12], [.01, r * .72, .012], .006); S.box([0, H[1] + r * .42, H[2] + r * .99], [r * .62, .009, .025], .006); S.set({ kind: 0, col: K }); for (let i = 0; i < 6; i++) S.ell([r * (.25 + (i % 3) * .2), H[1] - r * (.18 + (i / 3 | 0) * .22), H[2] + r * (1.0 - (i % 3) * .09)], [.0075, .0075, .02], M);
    g({ k: .012 }); fists(S, J, IRON, 1.06); boots(IRON);
  } else if (t === 'templar') {
    S.set({ kind: MAIL }); body(S, J, { c: IRON, skin: IRON, top: IRON, arm: IRON, fore: IRON, leg: IRON, shin: IRON, m: 1.08 }); S.set({ kind: 0 }); coif(1.02);
    g({ k: .03, col: W }); S.cone([0, cy + .08, 0], .22, .155, .195, .016, { bone: 2 }); skirt(W, .56, .2, .23, 7, .01); cross(R, 0, cy + .1, .2, .078, .021, 2); g({ k: .01 }); belt(K, .016, .158); scabbard(K);
    g({ bone: 3, k: .01, col: STEEL, kind: 1 }); S.cone([0, H[1] + r * .2, H[2] + r * .0], r * 1.0, r * 1.02, r * 1.12, .014); S.cone([0, H[1] + r * 1.3, H[2]], r * .1, r * 1.1, r * .86, .012); S.set({ kind: 0, col: K }); S.box([r * .44, H[1] + r * .3, H[2] + r * .96], [r * .36, r * .06, r * .22], .004, { ...M, rot: [0, .42, 0] }); for (let i = 0; i < 9; i++) S.ell([r * (.24 + (i % 3) * .2), H[1] - r * (.12 + (i / 3 | 0) * .22), H[2] + r * (1.03 - (i % 3) * .1)], [.0075, .0075, .02], M);
    S.set({ kind: 1, col: G }); S.box([0, H[1] + r * .2, H[2] + r * 1.1], [.011, r * 1.02, .012], .006); S.box([0, H[1] + r * .3, H[2] + r * 1.0], [r * .75, .009, .02], .006, { sub: 0 }); S.set({ kind: 0, col: K }); S.box([r * .44, H[1] + r * .2, H[2] + r * 1.02], [r * .34, r * .045, r * .16], .004, { ...M, rot: [0, .42, 0] });
    g({ k: .012 }); fists(S, J, IRON, 1.08); boots(IRON, 1.03);
  } else if (t === 'lombard') {
    const half = (x, y) => hex(x > 0 ? R : W), other = x => hex(x > 0 ? W : R); body(S, J, { c: W, skin, top: half, arm: half, fore: half, leg: other, shin: other, m: 1.02 }); g({ k: .02 }); head(S, H, r, skin, hood); brow(K); g({ k: .02 });
    g({ k: .03, col: half }); S.cone([0, cy + .09, 0], .2, .145, .192, .016, { bone: 2, ripple: pl(18, .004) }); sleeve(half, .078, .088, .165); skirt(half, .27, .18, .185, 8, .008); g({ k: .008 }); hem(K, .25, .19, .009); belt(LEA, .022, .145);
    g({ k: .03, col: IRON, kind: MAIL }); S.cone([0, sy + .03, 0], .075, .19, .09, .012, { bone: 2 }); S.ell([0, H[1] - r * .1, H[2] - r * .4], [r * .98, r * 1.05, r * .82], { bone: 3 }); S.ell([0, H[1] - r * .85, H[2] + r * .02], [r * .84, r * .36, r * .78], { bone: 3 });
    g({ bone: 3, k: .02, col: STEEL, kind: 1 }); S.ell([0, H[1] + r * .72, H[2] - r * .06], [r * 1.02, r * .72, r * 1.05]); S.cone([0, H[1] + r * .56, H[2] - r * .04], .012, r * 1.72, r * 1.05, .008); S.box([0, H[1] + r * 1.36, H[2] - r * .06], [.008, .02, r * .8], .008); g({ bone: 3, k: .006, col: K }); S.tor([0, H[1] + r * .74, H[2] - r * .06], r * 1.06, .009);
    g({ k: .006, bone: 2, col: G }); S.tor([.07, cy + .1, .168], .026, .007, { rot: [1.57, 0, 0] }); g({ k: .012 }); fists(S, J, LEA, 1.05); boots(K);
  } else if (t === 'saracen') {
    body(S, J, { c: V, skin, top: V, arm: V, fore: V, leg: W, shin: W, m: .97 }); head(S, H, r, skin, { eye: 0x111114, lip: 0x8a5a48 }); brow(K, .014); beard(K, .95, 7, .5);
    g({ k: .02, col: G, kind: LAM }); S.cone([0, cy + .06, 0], .2, .145, .185, .016, { bone: 2, ripple: (x, y) => Math.sin(y * 107) * .003 }); S.cone([0, hy - .06, 0], .1, .195, .15, .012, { bone: 0 }); g({ k: .03, col: V }); skirt(V, .54, .19, .235, 9, .011); sleeve(V, .078, .1, .165); cuff(V, .08, .098, .1, .3);
    g({ k: .008 }); hem(G, .51, .24, .013); S.tor(lerp3(b, w, .62), .098, .009, { ...M, bone: 5, rot: arm, col: G }); S.tor(lerp3(a, b, .45), .094, .013, { ...M, bone: 4, rot: arm, col: G }); g({ k: .02, bone: 0, col: R }); S.tor([0, hy + .07, 0], .145, .03); S.caps([.08, hy + .03, .15], [.1, hy - .22, .2], .026, .034);
    g({ bone: 3, k: .02, col: W }); for (let i = 0; i < 3; i++) S.tor([0, H[1] + r * (.46 + i * .2), H[2] - r * .1], r * (.98 - i * .08), .027, { rot: [i % 2 ? .16 : -.14, 0, i % 2 ? .12 : -.12] }); S.ell([0, H[1] + r * .2, H[2] - r * .42], [r * .9, r * .8, r * .66]); S.curve([[r * .6, H[1] + r * .1, H[2] - r * .85], [r * .75, H[1] - r * .9, H[2] - r * .95], [r * .5, H[1] - r * 1.9, H[2] - r * 1.1]], r * .26, r * .18);
    g({ bone: 3, k: .012, col: STEEL, kind: 1 }); S.ell([0, H[1] + r * .9, H[2] - r * .1], [r * .8, r * .62, r * .8]); S.cone([0, H[1] + r * 1.62, H[2] - r * .1], r * .32, r * .34, r * .03, .006); S.caps([0, H[1] + r * 1.9, H[2] - r * .1], [0, H[1] + r * 2.35, H[2] - r * .1], .008, .004, { col: G });
    g({ k: .012 }); fists(S, J, skin); boots(R); g({ k: .02, col: R }); S.cone([hx, J[11][1] - .22, -.004], .12, .052, .066, .01, { ...M, bone: 11 });
  } else if (t === 'man') {
    const C = o.c, T = o.t, L = o.l || 0x6f6758, X = o.m === 1 ? IRON : C, HR = o.b || 0x5a4028, HL = o.hl || STEEL; if (o.m === 1) S.set({ kind: MAIL }); body(S, J, { c: X, skin, top: X, arm: X, fore: X, leg: L, shin: L, m: o.m ? 1.05 : hi ? .94 : .99 }); S.set({ kind: 0 }); g({ k: .02 }); head(S, H, r, skin, hood); brow(HR);
    if (o.m === 1) { g({ k: .03, col: IRON, kind: MAIL }); S.cone([0, cy + .1, 0], .19, .15, .2, .015, { bone: 2 }); sleeve(IRON, .082, .1, .17); skirt(IRON, .3, .19, .19, 7, .004); g({ k: .03, col: C }); S.cone([hx + .012, J[10][1] - .36, 0], .06, .2, .185, .01, { ...M, bone: 10, ripple: pl(9, .008) }); g({ k: .02, col: C, bone: 2 }); S.cone([0, cy + .06, 0], .15, .172, .212, .012); g({ k: .008, bone: 2, col: T }); S.tor([0, cy + .2, 0], .2, .012); }
    else if (o.m === 2) { const q = (x, y, z) => Math.abs(Math.sin(Math.atan2(z, x) * 11)) * .007; g({ k: .03, col: C }); S.cone([0, cy + .08, 0], .21, .162, .21, .02, { bone: 2, ripple: q }); sleeve(C, .092, .1, .19); cuff(C, .086, .074, .13, .45); S.cone([0, hy - .06, 0], .15, .215, .16, .015, { bone: 0, ripple: q }); S.cone([hx + .01, J[10][1] - .17, 0], .16, .185, .155, .014, { ...M, bone: 10, k: .05, ripple: q }); g({ k: .008 }); hem(T, .32, .19, .012); }
    else { g({ k: .03, col: C }); S.cone([0, cy + .09, 0], .2, .148, .193, .015, { bone: 2, ripple: pl(20, .0045) }); sleeve(C, .078, .088, .17); cuff(C, .07, .06, .12, .42); S.cone([0, hy - .06, 0], .14, .195, .145, .012, { bone: 0 }); S.cone([hx + .01, J[10][1] - .13, 0], .13, .17, .14, .012, { ...M, bone: 10, k: .05, ripple: pl(12, .006) }); g({ k: .008 }); hem(T, .25, .176, .012); }
    g({ k: .008 }); belt(LEA, .02, o.m ? .165 : .15); if (o.sash) { g({ k: .012, bone: 2, col: T }); S.curve([[a[0] * .8, sy + .05, 0], [a[0] * .25, sy - .11, .29], [-.17, cy - .14, .09]], .026, .026); S.curve([[a[0] * .8, sy + .05, -.02], [a[0] * .25, sy - .11, -.26], [-.17, cy - .14, -.08]], .026, .026); }
    if (o.h === 'hood') { g({ k: .03, bone: 3, col: T }); S.ell([0, H[1] + r * .24, H[2] - r * .3], [r * 1.08, r * 1.12, r * .98]); S.caps([0, H[1] + r * .7, H[2] - r * .8], [0, H[1] + r * .2, H[2] - r * 1.9], r * .5, r * .12); S.cone([0, sy + .05, -.004], .075, .2, .1, .014, { bone: 2, ripple: pl(9, .008) }); }
    else if (o.h === 'cap') { g({ k: .03, bone: 3, col: HR }); S.ell([0, H[1] + r * .05, H[2] - r * .4], [r * .95, r * .95, r * .75]); g({ k: .02, bone: 3, col: T }); S.ell([0, H[1] + r * .72, H[2] - r * .1], [r * 1.0, r * .55, r * 1.0]); S.tor([0, H[1] + r * .52, H[2] - r * .1], r * 1.0, .016); S.ell([r * .3, H[1] + r * 1.15, H[2] - r * .3], [r * .4, r * .25, r * .4]); }
    else if (o.h === 'turban') { g({ bone: 3, k: .02, col: T }); for (let i = 0; i < 3; i++) S.tor([0, H[1] + r * (.46 + i * .2), H[2] - r * .1], r * (.98 - i * .1), .03, { rot: [i % 2 ? .16 : -.14, 0, i % 2 ? .12 : -.12] }); S.ell([0, H[1] + r * .8, H[2] - r * .1], [r * .8, r * .55, r * .8]); S.ell([0, H[1] + r * .1, H[2] - r * .42], [r * .9, r * .9, r * .66]); }
    else { if (o.m === 1) coif(); else { g({ k: .03, bone: 3, col: C }); S.ell([0, H[1] + r * .1, H[2] - r * .34], [r * 1.02, r * 1.05, r * .92]); } if (o.h === 'kettle') { g({ bone: 3, k: .02, col: HL, kind: 1 }); S.ell([0, H[1] + r * .72, H[2] - r * .06], [r * 1.02, r * .72, r * 1.05]); S.cone([0, H[1] + r * .56, H[2] - r * .04], .012, r * 1.72, r * 1.05, .008); } else conical(HL, o.h === 'point' ? 1.7 : 1.1, o.h !== 'point'); }
    if (o.beard) beard(HR, o.beard, 7, .55); g({ k: .012 }); fists(S, J, skin); boots(LEA); if (o.wr) wraps(o.wr);
  } else {
    const F = 0x4b3c2e, C = 0x8c7a5e, HR = 0x1e1a18; body(S, J, { c: C, skin, top: C, arm: skin, fore: skin, leg: skin, shin: LEA, m: .98, waist: .92 }); head(S, H, r, skin, hood); brow(HR, .015); beard(HR, 1.35, 8, .62);
    g({ k: .02, bone: 3, col: HR }); S.ell([0, H[1] + r * .3, H[2] - r * .35], [r * .95, r * .95, r * .85]); for (let i = 0; i < 13; i++) { const u = (i / 12 - .5) * 4.3, s = Math.sin(u), c = -Math.cos(u), l = 1.5 + (i * 7 % 5) * .17; S.curve([[s * r * .8, H[1] + r * .5, H[2] + c * r * .8], [s * r * 1.18, H[1] - r * .2, H[2] + c * r * 1.1], [s * r * 1.15, H[1] + r * .4 - r * l, H[2] + c * r * 1.2]], r * .2, r * .05); }
    g({ bone: 3, k: .008, col: IRON, kind: MAIL }); S.ell([0, H[1] + r * .72, H[2] - r * .1], [r * .99, r * .52, r * 1.0]); g({ bone: 3, k: .008, col: G, kind: 1 }); S.tor([0, H[1] + r * .55, H[2] - r * .1], r * 1.0, .012, { rot: [.1, 0, 0] });
    g({ k: .03, col: C }); S.cone([0, cy + .08, 0], .2, .138, .185, .014, { bone: 2 }); skirt(C, .2, .17, .175, 7, .008); g({ k: .03, col: F }); const fur = (x, y, z) => Math.sin(x * 90 + y * 40) * Math.sin(z * 80 - y * 70) * .008; S.ell([0, sy + .02, -.02], [a[0] + .07, .1, .15], { bone: 2, ripple: fur }); S.ell([0, cy + .1, -.12], [.18, .24, .075], { bone: 2, ripple: fur }); S.ell([a[0] + .02, sy - .01, 0], [.1, .095, .105], { ...M, bone: 4, ripple: fur });
    g({ k: .01 }); for (let i = 0; i < 5; i++) S.tor([0, hy + .025 + i * .022, 0], .137, .0125, { bone: 0, col: i % 2 ? R : G }); S.curve([[.115, hy + .06, .09], [.15, hy - .06, .15], [.16, hy - .155, .145]], .024, .028, { bone: 0, col: (x, y) => hex(Math.sin(y * 150) > 0 ? R : G) }); S.box([-.15, hy - .03, .08], [.05, .06, .03], .015, { bone: 0, col: LEA, rot: [0, -.5, 0] });
    g({ k: .01, col: LEA }); S.cone(lerp3(b, w, .55), .085, .05, .062, .008, { ...M, bone: 5, rot: arm }); S.cone([hx, J[11][1] - .2, -.006], .16, .052, .072, .008, { ...M, bone: 11 }); for (let i = 0; i < 4; i++) S.tor([hx, J[11][1] - .08 - i * .075, -.006], .07 - i * .004, .007, { ...M, bone: 11, col: 0xb8a47c, rot: [i % 2 ? .3 : -.3, 0, 0] });
    g({ k: .012 }); fists(S, J, skin); feet(S, J, LEA);
  }
  const out = meshSmooth(S, h0), q = hex(S.hair || 0x17171c); out.face = [H[1], q[0] * .3 + q[1] * .6 + q[2] * .1, ...hex(skin)]; return out;
}

// Jobs, runnable on any thread.
function runJob(j) {
  if (j.k === 'dojo') return buildFighter(j.t);
  if (j.k === 'war') { const r = buildWarrior(j.t, j.o, j.h, j.hi); if (!j.lods) return r; const l = j.lods.map(c => Object.assign(thin(r, c), { face: r.face })); if (j.keep) { r.lods = l; return r; } l[0].lods = l.slice(1); return l[0]; }
  if (j.k === 'hero') return buildHero(j.w);
  if (j.k === 'dragon') {
    const h = j.part ? .044 : .088;
    if (j.w === VOX) return meshVoxel(dragonSculpts(VOX)[j.part], j.part ? .13 : .21);
    return meshSmooth(dragonSculpts(INK)[j.part], h, [NEON, COMIC, OIL].map(w => dragonSculpts(w)[j.part]));
  }
  return buildEnemy(j.k, j.w);
}
return { hex, Sculpt, meshSmooth, meshCells, lerp3, PROP, EPAL, DPAL, DN, DSP, JAW, dragonR, runJob };
}
const { hex, Sculpt, meshSmooth, meshCells, lerp3, PROP, EPAL, DPAL, DN, DSP, JAW, dragonR, runJob } = SCULPT_LIB();

function toGeo(r, alt) {
  const g = new THREE.BufferGeometry(), A = (n, a, k) => a && g.setAttribute(n, new THREE.BufferAttribute(a, k)), c = alt || r;
  A('position', r.P, 3); A('normal', r.N, 3); A('aCol', c.C, 3); A('aFx', c.F, 4); A('skinIndex', r.BI, 4); A('skinWeight', r.BW, 4);
  g.setIndex(new THREE.BufferAttribute(r.I, 1)); return g;
}
// Runs jobs on a pool of workers; falls back to this thread, one job per frame.
function sculptAll(jobs, onDone) {
  return new Promise(res => {
    let next = 0, left = jobs.length; const ws = [];
    const done = (i, r) => { onDone(jobs[i], r, 1 - --left / jobs.length); if (!left) { ws.forEach(w => w.terminate()); res(); } };
    const local = () => { if (next >= jobs.length) return; const i = next++; done(i, runJob(jobs[i])); setTimeout(local, 0); };
    try {
      const url = URL.createObjectURL(new Blob(['const L=(' + SCULPT_LIB + ')();onmessage=e=>{const r=L.runJob(e.data.j),t=[r.P,r.N,r.C,r.F,r.I];if(r.BI)t.push(r.BI,r.BW);for(const a of r.alts||[])t.push(a.C,a.F);postMessage({i:e.data.i,r},t.map(a=>a.buffer))}'], { type: 'text/javascript' }));
      const n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1, jobs.length));
      for (let k = 0; k < n; k++) {
        const w = new Worker(url), go = () => { if (next < jobs.length) { w.i = next++; w.postMessage({ i: w.i, j: jobs[w.i] }); } else w.i = -1; };
        w.onmessage = e => { done(e.data.i, e.data.r); go(); };
        w.onerror = () => { const i = w.i; w.i = -1; w.terminate(); if (i >= 0) done(i, runJob(jobs[i])); setTimeout(local, 0); };
        ws.push(w); go();
      }
    } catch (e) { local(); }
  });
}
