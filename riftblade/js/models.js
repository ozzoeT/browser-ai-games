'use strict';
// Batch: many simple shapes merged in one mesh with colour, effects and wind attributes.
class Batch {
  constructor() { this.P = []; this.N = []; this.C = []; this.F = []; this.S = []; this.I = []; this.id = 0; }
  add(g, o) {
    const m = new THREE.Matrix4(), s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    const e = new THREE.Euler(...(o.r || [0, 0, 0]), o.ord || 'XYZ');
    m.compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(...s));
    if (o.m) m.premultiply(o.m);
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), n = new THREE.Vector3(), b = this.P.length / 3;
    const p = g.attributes.position, q = g.attributes.normal, col = typeof o.c === 'number' ? hex(o.c) : o.c, f = typeof col === 'function';
    this.id = (this.id + .381) % 1; const id = o.id === undefined ? this.id : o.id;
    const y0 = o.p ? o.p[1] : 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i);
      if (o.warp) o.warp(v, n);
      v.applyMatrix4(m); n.applyMatrix3(nm).normalize();
      const c = f ? col(v.x, v.y, v.z, n) : col;
      this.P.push(v.x, v.y, v.z); this.N.push(n.x, n.y, n.z); this.C.push(c[0], c[1], c[2]);
      this.F.push(o.em || 0, o.kind || 0, o.ao === undefined ? 1 : typeof o.ao === 'function' ? o.ao(v) : o.ao, id);
      this.S.push(o.sw ? typeof o.sw === 'function' ? o.sw(v) : o.sw * Math.max(0, v.y - y0) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.array[i]); else for (let i = 0; i < p.count; i++) this.I.push(b + i);
    return this;
  }
  box(x, y, z, w, h, d, c, o) { return this.add(Batch.g('b'), Object.assign({ p: [x, y, z], s: [w, h, d], c }, o)); }
  // Base at y, radius r0 below and r1 above.
  cyl(x, y, z, r0, r1, h, c, o = {}) {
    const n = o.n || 10, k = r0 > 1e-4 ? r1 / r0 : 1, g = new THREE.CylinderGeometry(k, 1, 1, n, o.hs || 1, !!o.open); g.translate(0, .5, 0);
    return this.add(g, Object.assign({ p: [x, y, z], s: [r0, h, r0], c }, o));
  }
  sph(x, y, z, r, c, o = {}) { return this.add(Batch.g(o.lo ? 's0' : 's1'), Object.assign({ p: [x, y, z], s: r, c }, o)); }
  tube(pts, r0, r1, c, o = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = o.seg || pts.length * 3, m = o.n || 7;
    const g = new THREE.TubeGeometry(cv, n, 1, m, false), a = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, q); const r = r0 + (r1 - r0) * i / n; for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(a, k).sub(q).multiplyScalar(r).add(q); a.setXYZ(k, v.x, v.y, v.z); } }
    return this.add(g, Object.assign({ c }, o));
  }
  geo() {
    const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
    A('position', this.P, 3); A('normal', this.N, 3); A('aCol', this.C, 3); A('aFx', this.F, 4); A('aSw', this.S, 1);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1)); return g;
  }
  static g(k) {
    const c = Batch.c || (Batch.c = {});
    return c[k] || (c[k] = k === 'b' ? new THREE.BoxGeometry(1, 1, 1) : k === 's0' ? new THREE.IcosahedronGeometry(1, 1) : new THREE.SphereGeometry(1, 16, 11));
  }
}
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const INK = 0, NEON = 1, COMIC = 2, VOX = 3, OIL = 4;
const VS = .058;

// Weapons: along +y, grip around the origin.
const WLEN = [1.12, 1.25, 1.2, 1.1, 1.3];
function buildWeapon(w) {
  const B = new Batch(), sh = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return s; };
  const ext = (s, d, b) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g; };
  if (w === INK) {
    const n = 12, L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, c = -.09 * t * t; L.push([c - .017, .12 + t * .98]); R.push([c + .015 - (t > .93 ? (t - .93) * .35 : 0), .12 + t * (t > .93 ? .97 : .98)]); }
    B.add(ext(sh([...L, ...R.reverse()]), .003, .004), { c: 0xf2f0ea, kind: 1 });
    B.cyl(0, -.2, 0, .019, .021, .31, x => Math.sin(x * 400) > 0 ? hex(0x18181c) : hex(0xc02818), { n: 8, hs: 10 }); B.cyl(0, .1, 0, .062, .062, .014, 0x1c1c20, { n: 14, kind: 1 });
  } else if (w === NEON) {
    B.cyl(0, -.22, 0, .024, .028, .32, 0x1a2036, { kind: 1, n: 8 }); B.box(0, .11, 0, .13, .03, .05, 0x8494bd, { kind: 1 }); B.box(-.022, .3, 0, .02, .4, .03, 0x2c3550, { kind: 1 });
    B.add(ext(sh([[-.012, .12], [.034, .12], [.034, 1.12], [-.012, 1.25]]), .004, .006), { c: 0x35eaff, em: 2.6 }); B.box(0, -.23, 0, .05, .02, .05, 0xff2a9a, { em: 2.5 });
  } else if (w === COMIC) {
    B.cyl(0, -.3, 0, .026, .026, 1.2, (x, y) => Math.sin(y * 60) > .5 ? hex(0xffd21a) : hex(0x3a2a5c), { n: 10, hs: 40 }); B.sph(0, -.32, 0, .05, 0xffd21a);
    const s = new Sculpt(); s.set({ k: .01, col: 0xc6cede }); s.box([0, .98, 0], [.27, .15, .15], .05); s.group({ col: 0xf0322c }); s.box([.24, .98, 0], [.06, .175, .175], .035, { mir: 1, mirBone: 0 }); s.group({ col: 0xffd21a }); s.tor([0, .98, 0], .165, .03, { rot: [0, 0, 1.57] });
    B.add(toGeo(meshSmooth(s, .02)), { c: null, own: 1 });
  } else if (w === VOX) {
    const u = VS, c = 0x54e0d8, d = 0x2aa8b8, l = 0xb8fff6; for (let i = 0; i < 15; i++) { for (let k = -1; k < 2; k++) if (i < 14 || k === 0) B.box(k * u, .2 + i * u, 0, u, u, u, k ? (k > 0 ? d : l) : c, { em: .25 }); }
    for (let k = -3; k < 4; k++) B.box(k * u, .15, 0, u, u, u * 1.2, Math.abs(k) === 3 ? 0xffc93a : 0x2f6fb0); for (let i = 0; i < 5; i++) B.box(0, .09 - i * u, 0, u, u, u, i % 2 ? 0x6b4226 : 0x8a5a34);
  } else {
    B.cyl(0, -.5, 0, .016, .036, 1.15, (x, y) => lerp3(hex(0x8a4a1c), hex(0xc8823a), Math.sin(y * 40) * .5 + .5), { n: 9, hs: 14 }); B.cyl(0, .65, 0, .04, .062, .2, 0xd9d2b8, { kind: 1, n: 12 });
    const s = new Sculpt(), P = [0x2a55c8, 0xf3c51c, 0xe8482c]; s.set({ k: .03 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .045 * Math.sqrt(i / 16); s.curve([[Math.cos(a) * r, .83, Math.sin(a) * r], [Math.cos(a) * r * 2.4, 1.03, Math.sin(a) * r * 2.4], [Math.cos(a) * r * .9, 1.32 - r, Math.sin(a) * r * .9]], .022, .009, { col: (x, y, z) => hex(P[y > 1.18 ? 1 : y > 1.02 ? 0 : 2]) }); }
    B.add(toGeo(meshSmooth(s, .013)), { c: null, own: 1 });
  }
  return B.geo();
}
{ // Batch: allow shapes that already carry their own colours.
  const add = Batch.prototype.add;
  Batch.prototype.add = function (g, o) {
    if (!o.own) return add.call(this, g, o);
    const a = g.attributes, c = a.aCol.array, f = a.aFx.array; let i = 0;
    const b = this.P.length / 3; add.call(this, g, Object.assign({}, o, { own: 0, c: () => { const k = i++ * 3; return [c[k], c[k + 1], c[k + 2]]; } }));
    this.F.splice(b * 4, f.length); for (let k = 0; k < f.length; k++) this.F.push(f[k]); return this;
  };
}
