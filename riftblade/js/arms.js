'use strict';
// VELLUM & IRON: heraldry, weapons and the eight ways of fighting, written as key poses (same notation as styles.js) plus:
//   W  where the weapon points      N  where the shield faces, or where the second blade points
//   g  1 = both hands on the shaft  (all seen like the hands: z towards the rival whatever the torso does)
// Strikes can land with 20 the weapon, 21 the shield or second blade, or any joint of the skeleton.
const TIP = 20, OFF = 21, FOOT = 15;
const PIG = { ink: 0x17171c, cream: 0xf0e6cc, red: 0xc8281a, blue: 0x24489c, gold: 0xd9a11e, green: 0x2c7a4a, steel: 0xc6c8cc, iron: 0x8f9198, wood: 0x6a5138, ash: 0xb09468, leather: 0x4e3a2a };

/* ---------- heraldry: one function per charge, painted on the shields and on the cards ---------- */
// u -1..1 across, v -1 (bottom) .. 1 (top), both in shield widths of the design square.
const inBox = (u, v, x, y, a, b) => Math.abs(u - x) < a && Math.abs(v - y) < b;
const ARMS = {
  // Bayeux tapestry: a wavy cross with four roundels.
  norman(u, v) { const y = v - .3, w = .1 + .05 * Math.sin((Math.abs(u) + Math.abs(y)) * 9); if (Math.abs(u) > .8 || v > .9) return PIG.blue; if (Math.abs(u + Math.sin(y * 5) * .09) < w || Math.abs(y + Math.sin(u * 6) * .09) < w) return PIG.red; for (const [a, b] of [[-.42, .4], [.42, .4], [-.4, -.42], [.4, -.42]]) { const d = Math.hypot(u - a, y - b); if (d < .13) return d < .06 ? PIG.cream : PIG.blue; } return PIG.cream; },
  // Spiral of blue and gold around the boss.
  varangian(u, v) { const r = Math.hypot(u, v), a = Math.atan2(v, u); if (r > .87) return PIG.gold; if (r < .3) return PIG.gold; const q = ((a / 6.2832 * 6 + r * 1.3) % 1 + 1) % 1; return q < .5 ? PIG.blue : q < .57 ? PIG.ink : q < .93 ? PIG.cream : PIG.ink; },
  saxon(u, v) { const r = Math.hypot(u, v), a = Math.atan2(v, u); if (r > .88) return PIG.ink; const q = ((a / 6.2832 * 4 - r * .7) % 1 + 1) % 1; if (r < .34) return PIG.ink; return q < .46 ? PIG.red : q < .52 ? PIG.ink : PIG.cream; },
  // The castle that Alfonso VIII put on his seal in the 1170s.
  castilian(u, v) { const y = v - .22; if (Math.abs(u) > .88 || v > .9) return PIG.gold; if (inBox(u, y, 0, -.24, .1, .16) || Math.hypot(u, y + .08) < .1) return PIG.blue; if (inBox(u, y, 0, .27, .045, .07) || inBox(u, y, .36, .1, .04, .06) || inBox(u, y, -.36, .1, .04, .06)) return PIG.blue; const c = Math.abs(((u * 9.1) % 1 + 1) % 1 - .5) > .24; if (inBox(u, y, 0, -.2, .5, .2) || inBox(u, y, 0, .2, .16, .26) || inBox(u, y, .36, .08, .13, .18) || inBox(u, y, -.36, .08, .13, .18)) return PIG.gold; if (c && (inBox(u, y, 0, .5, .2, .06) || inBox(u, y, .36, .3, .16, .05) || inBox(u, y, -.36, .3, .16, .05) || inBox(u, y, 0, .02, .5, .05))) return PIG.gold; return PIG.red; },
  // Baucent: black over white, with the red cross.
  templar(u, v) { const y = v - .12, f = k => .1 + Math.pow(Math.abs(k), 3) * .35; if (v > .52) return PIG.ink; if (Math.abs(u) < f(y / .55) && Math.abs(y + .1) < .46 || Math.abs(y + .1) < f(u / .62) && Math.abs(u) < .5) return PIG.red; return PIG.cream; },
  lombard(u, v) { return Math.abs(u) < .17 || Math.abs(v - .16) < .17 ? PIG.red : PIG.cream; },
  saracen(u, v) { const r = Math.hypot(u, v), a = Math.atan2(v, u); if (r > .9) return PIG.gold; if (r > .8) return PIG.green; if (r > .74) return PIG.gold; const p = .5 + .17 * Math.cos(a * 8); if (r < .2) return PIG.gold; if (r < p && r > p - .06) return PIG.ink; return r < p ? PIG.cream : PIG.green; },
  // The eagle of the Empire, black on gold.
  empire(u, v) { const y = v - .15, x = Math.abs(u); if (x > .88 || v > .92) return PIG.ink; if (Math.hypot(u, y) < .2 + .1 * Math.max(0, -y) || inBox(u, y, 0, .28, .07, .16) || Math.hypot(u - .05, y - .46) < .1 || (y < -.2 && y > -.62 && x < .06 + (-.2 - y) * .55 && Math.sin(u * 26) > -.6)) return PIG.ink; if (x > .14 && x < .7 && y < .5 - (x - .45) * (x - .45) * 2 && y > .28 - x * .25 - (Math.sin(x * 26) > 0 ? .34 : .16)) return PIG.ink; return PIG.gold; },
  royal(u, v) { for (const y of [.52, .08, -.36]) { const a = u + .02, b = v - y; if (Math.abs(b) < .075 + .03 * Math.sin(a * 14) && Math.abs(a) < .5 * (y < 0 ? .75 : 1) || Math.hypot(a + .42 * (y < 0 ? .75 : 1), b - .07) < .1 || inBox(a, b, -.2, -.12, .03, .08) || inBox(a, b, .2, -.12, .03, .08) || inBox(a, b, .45 * (y < 0 ? .75 : 1), .12, .035, .12)) return PIG.gold; } return PIG.blue; },
  almogavar(u) { return ((u * 4.5 + .5) % 2 + 2) % 2 < 1 ? PIG.gold : PIG.red; }
};
// Half width at height v: long kite, flat-topped kite, round.
const SHAPE = {
  kite: v => v > .35 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - .35) / .65, 2))) : Math.pow(Math.max(0, (v + 1) / 1.35), .72),
  flat: v => v > .25 ? 1 - .1 * Math.pow((v - .25) / .75, 2) : Math.pow(Math.max(0, (v + 1) / 1.25), .62),
  round: v => Math.sqrt(Math.max(0, 1 - v * v))
};
function shieldGeo(id, shape, w, h, boss, NU = 58) {
  const B = new Batch(), NV = Math.round(58 * h / w), hw = SHAPE[shape], P = [], Q = [], I = [], bend = shape === 'round' ? .16 : .55;
  const face = (s, off) => { const g = new THREE.BufferGeometry(); P.length = Q.length = I.length = 0; for (let j = 0; j <= NV; j++) { const v = Math.sin((j / NV - .5) * Math.PI), r = Math.max(.004, hw(v)) * w; for (let i = 0; i <= NU; i++) { const x = (i / NU * 2 - 1) * r; P.push(x, v * h, off - bend * x * x / w * .9 - (shape === 'round' ? bend * v * v * h : 0)); const n = V3(2 * bend * x / w * .9, shape === 'round' ? 2 * bend * v : 0, 1).normalize().multiplyScalar(s); Q.push(n.x, n.y, n.z); if (i < NU && j < NV) { const a = j * (NU + 1) + i, b = a + NU + 1; s > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Q), 3)); g.setIndex(I.slice()); return g; };
  B.add(face(1, .012), { mt: 31, arms: [id, w, h], c: (x, y) => hex(ARMS[id](x / w, y / h)), id: .31 }); B.add(face(-1, -.012), { mt: 7, c: (x, y) => Math.abs(x) < .02 || Math.abs(y - .05) < .025 ? hex(PIG.leather) : window.FIELD ? lerp3(hex(0xc09864), hex(0x94693c), clamp(.35 + .5 * Math.sin(Math.floor(x * 17) * 2.4) + .22 * Math.sin(y * 31 + x * 190), 0, 1)).map(v => Math.abs((x * 17 % 1 + 1) % 1 - .5) > .455 ? v * .45 : v) : lerp3(hex(PIG.wood), hex(0x4c3826), .5 + .5 * Math.sign(Math.sin(x * 60))), id: .5 });
  const rim = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 2, v = Math.cos(a), x = Math.sign(Math.sin(a)) * Math.max(.004, hw(v)) * w * (i % 44 && i !== 22 ? 1 : hw(v)); rim.push([x, v * h, -bend * x * x / w * .9 - (shape === 'round' ? bend * v * v * h : 0)]); }
  for (let i = 0; i < 44; i++) B.tube([rim[i], rim[i + 1]], .013, .013, PIG.leather, { seg: 1, n: 6, id: .4 });
  if (boss) { B.add(new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, 1.5708), { p: [0, shape === 'round' ? 0 : .12, .012], r: [1.5708, 0, 0], s: [boss, boss * .8, boss], c: PIG.steel, kind: 1, id: .7 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; B.sph(Math.cos(a) * boss * 1.25, (shape === 'round' ? 0 : .12) + Math.sin(a) * boss * 1.25, .012, .009, PIG.gold, { lo: 1, kind: 1 }); } }
  if (window.FIELD) for (const [x, y, r, d] of [[-.13, .056, .052, .15], [.03, -.005, .062, .185]]) { // the straps on the arm, seen from behind all day long
    const y0 = y + (shape === 'round' ? 0 : .13), z0 = -bend * x * x / w * .9 - .012, tx = .33 * r, t = [[x - tx, y0 - r, z0], [x - tx, y0 - r, -d * .72], [x - tx * .5, y0 - r * .5, -d], [x + tx * .5, y0 + r * .5, -d], [x + tx, y0 + r, -d * .72], [x + tx, y0 + r, z0]]; for (const s of [-.012, 0, .012]) B.tube(t.map(([a, b, c]) => [a + s, b - s * .4, c]), .0085, .0085, PIG.leather, { seg: 14, n: 5, mt: 7, id: .4 });
  }
  const g = B.geo(); if (window.FIELD) g.translate(0, 0, .05); return g; // clear of the fist
}
// The same arms as a picture for cards and bars.
function crest(id, px = 132) {
  const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), im = x.createImageData(px, px), shape = WARRIORS[id].shape, hw = SHAPE[shape], round = shape === 'round', A = round ? .94 : .78, wob = (a, b) => Math.sin(a * 7.1 + b * 3.3) * .012 + Math.sin(b * 17 - a * 5) * .008;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) { const X = (i / px * 2 - 1) / A, v = -(j / px * 2 - 1) / .95 + wob(i / px * 6, j / px * 6), k = (j * px + i) * 4; if (Math.abs(v) > 1) continue; const e = Math.min(hw(v) - Math.abs(X + wob(j / px * 6, i / px * 6)), round ? 1 - Math.hypot(X, v) : (1 - v) * 1.4); if (e < 0) continue; const h = e < .07 ? PIG.ink : ARMS[id](X, v), d = 1 + (Math.random() - .5) * .1 - .12 * Math.max(0, X + v * -.5); im.data[k] = Math.min(255, (h >> 16 & 255) * d); im.data[k + 1] = Math.min(255, (h >> 8 & 255) * d); im.data[k + 2] = Math.min(255, (h & 255) * d); im.data[k + 3] = Math.min(255, e / .02 * 255); }
  x.putImageData(im, 0, 0); return c.toDataURL();
}

/* ---------- weapons: along +y from the grip, cutting edge on +x ---------- */
function weaponGeo(k) {
  const B = new Batch(), P = PIG, sh = p => { const s = new THREE.Shape(); p.forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); return s; }, ext = (s, d, b) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; }, wrap = (y0, h, c1, c2, r = .018) => B.cyl(0, y0, 0, r, r, h, (x, y) => hex(Math.sin(y * 190) > 0 ? c1 : c2), { mt: 2, n: 8, hs: 14 });
  if (k === 'sword') {
    const L = .84; B.add(ext(sh([[-.029, .07], [.029, .07], [.02, L * .82], [0, L], [-.02, L * .82]]), .003, .004), { c: 0xe6e7e8, kind: 1 }); B.box(0, .07 + L * .32, 0, .011, L * .6, .013, 0x6d6f76, { kind: 1 });
    B.add(ext(sh([[-.125, .055], [-.11, .036], [.11, .036], [.125, .055], [.12, .068], [-.12, .068]]), .02, .004), { c: P.gold, kind: 1 }); wrap(-.075, .115, P.red, P.ink); B.sph(0, -.1, 0, 1, P.gold, { s: [.043, .03, .02], kind: 1 });
  } else if (k === 'daneaxe') {
    B.cyl(0, -.42, 0, .018, .017, 1.42, P.ash, { n: 9, hs: 6 }); const s = new THREE.Shape(); s.moveTo(-.02, .84); s.lineTo(.045, .86); s.quadraticCurveTo(.12, .87, .19, 1.05); s.quadraticCurveTo(.285, .87, .235, .66); s.quadraticCurveTo(.13, .8, .045, .79); s.lineTo(-.02, .8); B.add(ext(s, .008, .006), { c: 0xdfe0e2, kind: 1 }); B.cyl(0, .79, 0, .03, .03, .085, P.iron, { n: 10, kind: 1 }); B.cyl(0, .72, 0, .021, .021, .035, P.gold, { n: 9 }); wrap(-.4, .12, P.blue, P.gold, .02); B.cyl(0, .98, 0, .018, .006, .05, P.iron, { n: 8 });
  } else if (k === 'spear') {
    B.cyl(0, -.88, 0, .016, .015, 2.0, P.ash, { n: 9, hs: 6 }); B.add(ext(sh([[-.012, 1.13], [.012, 1.13], [.04, 1.22], [.022, 1.36], [0, 1.5], [-.022, 1.36], [-.04, 1.22]]), .004, .006), { c: 0xe2e3e5, kind: 1 }); B.cyl(0, 1.02, 0, .021, .014, .14, P.iron, { n: 9, kind: 1 }); B.box(0, 1.06, 0, .13, .018, .018, P.iron, { kind: 1 }); wrap(-.12, .24, P.leather, P.red, .019);
  } else if (k === 'mace') {
    B.cyl(0, -.16, 0, .017, .018, .72, P.wood, { n: 9 }); wrap(-.14, .22, P.leather, P.ink, .021); B.cyl(0, .5, 0, .034, .034, .16, P.iron, { n: 10, kind: 1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = new THREE.Matrix4().makeRotationY(a); B.add(ext(sh([[.02, .49], [.062, .52], [.088, .58], [.062, .64], [.02, .67]]), .008, .004), { c: P.steel, kind: 1, m }); } B.sph(0, .68, 0, .024, P.gold, { kind: 1 }); B.sph(0, -.17, 0, .026, P.gold, { kind: 1 });
  } else if (k === 'bill') {
    B.cyl(0, -.62, 0, .018, .017, 1.72, P.ash, { n: 9, hs: 6 }); const s = new THREE.Shape(); s.moveTo(-.024, .98); s.lineTo(.026, .98); s.lineTo(.05, 1.12); s.quadraticCurveTo(.07, 1.3, .2, 1.32); s.quadraticCurveTo(.13, 1.39, .035, 1.36); s.lineTo(.012, 1.62); s.lineTo(-.012, 1.36); s.lineTo(-.13, 1.26); s.lineTo(-.03, 1.23); B.add(ext(s, .006, .005), { c: 0xdfe0e2, kind: 1 }); B.cyl(0, .9, 0, .024, .02, .12, P.iron, { n: 9, kind: 1 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; B.cyl(Math.cos(a) * .022, .76, Math.sin(a) * .022, .012, .008, .13, i % 2 ? P.red : P.cream, { n: 5 }); } wrap(-.1, .2, P.red, P.cream, .02);
  } else if (k === 'sabre') {
    const n = 14, L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, c = -.15 * t * t; L.push([c - .017 * (1 - t * .5), .06 + t * .84]); R.push([c + .019 * (1 - Math.pow(t, 5)), .06 + t * .82]); } B.add(ext(sh([...L, ...R.reverse()]), .003, .004), { c: 0xe6e7e8, kind: 1 }); B.box(0, .05, 0, .17, .02, .03, P.gold, { kind: 1 }); B.sph(.085, .05, 0, .016, P.gold, { lo: 1 }); B.sph(-.085, .05, 0, .016, P.gold, { lo: 1 }); wrap(-.08, .12, P.green, P.ink); B.sph(.012, -.095, 0, .024, P.gold, { kind: 1 });
  } else if (k === 'fork') {
    B.cyl(0, -.7, 0, .017, .016, 1.75, P.wood, { n: 7, hs: 4 }); for (const s of [-1, 0, 1]) B.tube([[0, 1.03, 0], [s * .085, 1.08, 0], [s * .1, 1.2, 0], [s * .075, 1.42, .03]], .013, .005, P.iron, { n: 5, seg: 7, kind: 1 }); B.cyl(0, .98, 0, .022, .02, .09, P.iron, { n: 7 });
  } else if (k === 'club') {
    B.cyl(0, -.14, 0, .02, .036, .7, P.wood, { n: 8, hs: 4 }); B.sph(0, .57, 0, .046, 0x5a4530, { lo: 1 }); for (let i = 0; i < 7; i++) { const q = i * 2.4; B.add(new THREE.ConeGeometry(.012, .05, 5), { p: [Math.cos(q) * .05, .4 + i * .03, Math.sin(q) * .05], r: [0, -q, -1.57], c: P.iron, kind: 1 }); } wrap(-.12, .16, P.leather, P.ink, .023);
  } else if (k === 'bow') { // held at the middle, belly forward
    B.tube([[0, -.72, -.17], [0, -.62, -.1], [0, -.35, .035], [0, 0, .06], [0, .35, .035], [0, .62, -.1], [0, .72, -.17]], .016, .016, 0x8a5a30, { n: 6, seg: 20 }); B.tube([[0, -.71, -.165], [0, 0, -.165], [0, .71, -.165]], .005, .005, P.cream, { n: 4, seg: 2 }); B.cyl(0, -.07, .06, .022, .022, .14, P.red, { n: 7 });
  } else if (k === 'arrow') {
    B.cyl(0, -.12, 0, .009, .009, .8, P.ash, { n: 5 }); B.add(new THREE.ConeGeometry(.02, .08, 6), { p: [0, .72, 0], c: P.iron, kind: 1 }); for (let i = 0; i < 3; i++) { const q = i * 2.094; B.box(Math.cos(q) * .025, -.05, Math.sin(q) * .025, .05, .14, .006, P.cream, { r: [0, -q, 0] }); }
  } else if (k === 'coltell') {
    B.add(ext(sh([[-.018, .05], [.026, .05], [.05, .4], [.036, .5], [-.03, .62], [-.022, .3]]), .004, .005), { c: 0xd8dadd, kind: 1 }); B.box(0, .04, 0, .09, .018, .03, P.iron, { kind: 1 }); wrap(-.08, .12, P.leather, P.ink, .019);
  } else { // azcona, the short javelin
    B.cyl(0, -.5, 0, .013, .012, 1.12, P.ash, { n: 8, hs: 4 }); B.add(ext(sh([[-.01, .62], [.01, .62], [.03, .7], [0, .9], [-.03, .7]]), .003, .005), { c: 0xe2e3e5, kind: 1 }); for (let i = 0; i < 3; i++) B.cyl(0, .5 + i * .035, 0, .017, .017, .02, i % 2 ? P.gold : P.red, { n: 8 });
  }
  return B.geo();
}
// Length from the grip to the point that must touch the rival.
const REACH = { sword: .72, daneaxe: .9, spear: 1.32, mace: .58, bill: 1.3, sabre: .72, coltell: .5, azcona: .74, fork: 1.2, club: .5, bow: .1, arrow: .5 };

/* ---------- strokes ---------- */
// Each path: wound up, touching, carried through.
const LUN = { p: [0, -.24, .28], lf: [.08, 0, .74], rf: [-.12, .07, -.5, .5] }, TUCK = { L: [.4, -.32, .32], N: [-.45, 0, .9] };
const HAND = {
  down: [{ p: [0, -.1, -.06], r: [-.08, -.85, 0], c: [-.06, -.25, 0], R: [-.5, .62, -.12], W: [-.2, .6, -.75] }, { ...LUN, r: [.14, .3, 0], c: [.06, .28, 0], R: [-.08, .08, 1.12], W: [.08, .12, 1], ...TUCK }, { ...LUN, r: [.24, .5, 0], c: [.12, .4, 0], R: [.24, -.55, .82], W: [.45, -.6, .65], ...TUCK }],
  side: [{ p: [0, -.16, -.04], r: [0, -.95, 0], c: [0, -.3, 0], R: [-.95, .12, .05], W: [-.75, .35, -.55] }, { ...LUN, r: [.1, .3, 0], c: [.04, .3, 0], R: [-.16, .02, 1.1], W: [-.05, .05, 1], ...TUCK }, { ...LUN, r: [.1, .65, 0], c: [.04, .5, 0], R: [.42, -.05, .72], W: [.95, 0, .35], ...TUCK }],
  back: [{ p: [0, -.18, 0], r: [.06, .45, 0], c: [.05, .35, 0], R: [.42, .18, .42], W: [.6, .45, -.55], L: [.35, -.45, .3], N: [-.2, 0, 1] }, { ...LUN, r: [.08, -.1, 0], c: [.02, -.05, 0], R: [-.02, .08, 1.14], W: [.08, .08, 1], ...TUCK }, { ...LUN, r: [.02, -.65, 0], c: [-.04, -.35, 0], R: [-.78, .18, .62], W: [-.9, .25, .35], ...TUCK }],
  up: [{ p: [0, -.3, -.02], r: [.12, -.7, 0], c: [.05, -.2, 0], R: [-.55, -.85, .05], W: [-.3, -.55, -.6] }, { ...LUN, r: [.02, .15, 0], c: [-.04, .2, 0], R: [-.1, -.05, 1.1], W: [.02, .2, 1], ...TUCK }, { ...LUN, p: [0, -.12, .26], r: [-.12, .35, 0], c: [-.12, .3, 0], R: [.1, .75, .6], W: [.15, .95, .15], ...TUCK }],
  thrust: [{ p: [0, -.24, -.1], r: [.02, -.85, 0], c: [0, -.2, 0], R: [-.5, -.18, -.22], W: [.14, .04, 1] }, { ...LUN, p: [0, -.28, .36], lf: [.08, 0, .86], r: [.16, .45, 0], c: [.06, .35, 0], R: [-.04, .02, 1.36], W: [.03, .02, 1], ...TUCK }, { ...LUN, p: [0, -.28, .36], lf: [.08, 0, .86], r: [.16, .45, 0], c: [.06, .35, 0], R: [-.04, 0, 1.36], W: [.03, 0, 1], ...TUCK }],
  low: [{ p: [0, -.3, -.02], r: [.08, -.8, 0], c: [.1, -.2, 0], R: [-.85, -.25, .05], W: [-.65, .2, -.65] }, { ...LUN, p: [0, -.42, .26], r: [.32, .3, 0], c: [.16, .25, 0], R: [-.12, -.55, 1], W: [-.02, -.38, .92], ...TUCK }, { ...LUN, p: [0, -.42, .26], r: [.32, .55, 0], c: [.16, .4, 0], R: [.4, -.6, .7], W: [.85, -.3, .4], ...TUCK }],
  bash: [{ p: [0, -.24, -.1], r: [.04, .2, 0], c: [.05, .1, 0], L: [.2, -.15, .25], N: [-.3, .05, 1], R: [-.6, .15, .1], W: [-.2, .8, .2] }, { ...LUN, p: [0, -.24, .36], r: [.2, -.8, 0], c: [.05, -.15, 0], L: [.0, .02, 1.12], N: [-.12, .1, 1], R: [-.62, .1, -.05], W: [-.35, .75, -.2] }, { ...LUN, p: [0, -.24, .36], r: [.2, -.8, 0], c: [.05, -.15, 0], L: [.0, .02, 1.12], N: [-.12, .1, 1], R: [-.62, .1, -.05], W: [-.35, .75, -.2] }],
  kick: [{ p: [0, -.08, .05], r: [-.05, .1, 0], rf: [.02, .75, .35, -.1], lf: [.05, 0, .1], L: [.2, .0, .5] }, { p: [0, -.08, .2], r: [-.35, .4, 0], c: [.15, 0, 0], rf: [.08, .92, 1.3, -.4], lf: [.05, 0, 0], L: [.35, .0, .45] }, { p: [0, -.08, .2], r: [-.35, .4, 0], c: [.15, 0, 0], rf: [.08, .92, 1.3, -.4], lf: [.05, 0, 0], L: [.35, .0, .45] }]
};
const POLE = {
  down: [{ p: [0, -.08, -.04], r: [-.1, -.6, 0], c: [-.1, -.2, 0], R: [-.3, .42, .12], W: [-.12, .72, -.68] }, { ...LUN, r: [.2, .15, 0], c: [.12, .15, 0], R: [-.2, -.22, .52], W: [.08, .12, 1] }, { ...LUN, p: [0, -.34, .3], r: [.36, .2, 0], c: [.2, .2, 0], R: [-.1, -.6, .5], W: [.12, -.42, .9] }],
  side: [{ p: [0, -.16, -.04], r: [0, -1, 0], c: [0, -.3, 0], R: [-.62, -.1, .05], W: [-.8, .3, -.5] }, { ...LUN, r: [.12, .25, 0], c: [.05, .25, 0], R: [-.28, -.16, .5], W: [-.03, .05, 1] }, { ...LUN, r: [.12, .7, 0], c: [.05, .5, 0], R: [.08, -.2, .55], W: [.92, -.05, .4] }],
  back: [{ p: [0, -.16, 0], r: [.05, .55, 0], c: [.03, .4, 0], R: [.2, -.12, .4], W: [.8, .4, -.35] }, { ...LUN, r: [.1, -.1, 0], c: [.05, -.05, 0], R: [-.12, -.16, .52], W: [.05, .06, 1] }, { ...LUN, r: [.06, -.75, 0], c: [0, -.4, 0], R: [-.35, -.15, .42], W: [-.92, .1, .4] }],
  thrust: [{ p: [0, -.24, -.12], r: [.02, -.8, 0], c: [0, -.2, 0], R: [-.55, -.3, -.25], W: [.22, .1, 1] }, { ...LUN, p: [0, -.28, .36], lf: [.08, 0, .86], r: [.16, .15, 0], c: [.08, .2, 0], R: [-.2, -.14, .72], W: [.05, .04, 1] }, { ...LUN, p: [0, -.28, .36], lf: [.08, 0, .86], r: [.16, .15, 0], c: [.08, .2, 0], R: [-.2, -.14, .72], W: [.05, .02, 1] }],
  low: [{ p: [0, -.28, -.02], r: [.12, -.95, 0], c: [.1, -.25, 0], R: [-.65, -.35, .05], W: [-.85, -.05, -.4] }, { ...LUN, p: [0, -.42, .24], r: [.34, .2, 0], c: [.2, .2, 0], R: [-.28, -.55, .45], W: [-.03, -.3, .95] }, { ...LUN, p: [0, -.42, .24], r: [.34, .6, 0], c: [.2, .4, 0], R: [.05, -.55, .5], W: [.92, -.2, .4] }],
  butt: [{ p: [0, -.16, -.05], r: [.05, -.5, 0], R: [-.4, -.35, .1], W: [.1, .5, .85] }, { ...LUN, r: [.12, .5, 0], c: [.05, .3, 0], R: [-.02, -.1, 1], W: [.15, .85, -.55] }, { ...LUN, r: [.12, .5, 0], c: [.05, .3, 0], R: [-.02, -.05, 1], W: [.15, .85, -.55] }],
  kick: HAND.kick
};
// Both hands armed: the left blade strikes too.
const PAIR = { ...HAND, left: [{ p: [0, -.2, -.06], r: [.02, .3, 0], c: [0, .2, 0], L: [.35, -.2, .1], N: [.05, .1, 1], R: [-.5, .1, .35] }, { ...LUN, r: [.12, -.85, 0], c: [.05, -.2, 0], L: [.02, .06, 1.34], N: [0, .05, 1], R: [-.55, .15, .1], W: [-.2, .8, .3] }, { ...LUN, r: [.12, -.85, 0], c: [.05, -.2, 0], L: [.02, .06, 1.34], N: [0, .03, 1], R: [-.55, .15, .1], W: [-.2, .8, .3] }] };
const stroke = (set, path, tw, tc, te, x = {}) => { const [a, b, c] = set[path]; return [[tw, a], [tc, { ...b, ...x }], [te, { ...c, ...x }]]; };
// One blow: name, path, seconds until it lands, total, damage.
const blow = (n, set, path, tc, d, m, o = {}) => ({ n, d, m, pa: path, l: path === 'bash' || path === 'left' ? OFF : path === 'kick' ? FOOT : path === 'butt' ? 9 : TIP, t: [tc - .012, tc + .07], k: [[0, {}], ...stroke(set, path, tc * .55, tc, tc + (d - tc) * .3), [d, {}]], ...o });
// A string of blows; the last one ends it. parts: [path, moment, damage, extra pose]
const string = (n, set, parts, d, o = {}) => { const k = [[0, {}]]; parts.forEach(([p, tc, , x], i) => { const prev = i ? parts[i - 1][1] : 0, next = i < parts.length - 1 ? parts[i + 1][1] : d, g = tc - prev; k.push(...stroke(set, p, i ? prev + g * .55 : tc * .6, tc, Math.min(tc + .14, tc + (next - tc) * .35), x)); }); k.push([d, {}]); const multi = parts.map(([p, tc, m]) => [tc - .012, p === 'bash' || p === 'left' ? OFF : p === 'kick' ? FOOT : TIP, m, p]); return { n, d, k, multi, l: multi[0][1], m: multi[0][2], t: [multi[0][0], multi[0][0] + .09], ...o }; };

/* ---------- the eight ---------- */
const HOP = (d, back = {}) => ({ d, k: [[0, {}], [d * .32, { p: [0, -.22, -.18], r: [-.16, -.6, 0], lf: [.08, .07, .16, .1], rf: [-.14, .03, -.58, .3], ...back }], [d, {}]] });
const SHIELD = { p: [0, -.13, 0], r: [.04, -.42, 0], c: [.03, 0, 0], L: [.14, -.2, .62], N: [-.72, .06, .7], rf: [-.13, 0, -.34], lf: [.08, 0, .34] };
const SHUT = { p: [0, -.24, -.04], r: [.08, -.35, 0], L: [.02, -.02, .72], N: [-.3, .06, .95], R: [-.55, .2, .05], W: [-.05, .85, .25] };
const VOWS = { p: [0, -.02, 0], r: [.06, -.1, 0], R: [-.12, -.1, .5], W: [0, 1, 0], L: [.34, -.55, .35], N: [-.5, 0, .85], rf: [-.05, 0, -.02], lf: [.05, 0, .02], h: [.12, 0, 0] };
const HAIL = { p: [0, -.02, 0], r: [-.05, -.35, 0], c: [-.08, 0, 0], h: [-.15, 0, 0], R: [-.38, .92, .16], W: [-.12, 1, .1], L: [.36, -.45, .35], N: [-.6, 0, .8], rf: [-.17, 0, -.1], lf: [.15, 0, .12] };
const WARRIORS = {
  norman: {
    name: 'Norman knight', word: 'NORMANNUS', cry: 'DEX AIE', from: 'Sicily and Normandy, 1130', tag: 'Kite shield and arming sword', acc: PIG.red, shape: 'kite', weapon: 'sword', shield: ['kite', .27, .52, .062],
    trait: 'The long shield holds: guarding costs a third less.', sp: 2.3, dmg: 1.19, hp: 100, ev: .3, steady: .66, b: { ...SHIELD, R: [-.5, .18, .18], W: [-.02, .85, .4] }, sway: .9, guard: SHUT, intro: VOWS, win: HAIL, evade: HOP(.4),
    P: [blow('Taillant', HAND, 'down', .17, .46, 7), blow('Revers', HAND, 'back', .17, .46, 8), blow('Estoc', HAND, 'thrust', .25, .66, 13, { big: 1 })],
    K: [blow('Shield boss', HAND, 'bash', .2, .56, 9), blow('Helm splitter', HAND, 'down', .34, .82, 15, { big: 1 })],
    S: string('Through the walls of Babylon', HAND, [['bash', .5, 6], ['side', .76, 6], ['back', .98, 6], ['down', 1.34, 15]], 1.8, { step: 3.4 })
  },
  varangian: {
    name: 'Varangian guard', word: 'VARANGUS', cry: 'FRAM FRAM', from: 'Constantinople, 1122', tag: 'Two-handed Danish axe', acc: PIG.blue, shape: 'round', weapon: 'daneaxe', two: .44, back: ['round', .33, .33, .075],
    trait: 'Lamellar and mail take 8% less, and the axe bites through a guard.', sp: 1.95, dmg: .74, hp: 100, ev: .28, armor: .92, chip: .42, b: { p: [0, -.12, 0], r: [.06, -.5, 0], c: [.05, 0, 0], R: [-.5, -.5, .12], W: [.14, .62, .76], g: 1, rf: [-.16, 0, -.36], lf: [.12, 0, .34] }, sway: 1.1, guard: { p: [0, -.2, -.08], r: [.0, -.4, 0], R: [-.55, .05, .5], W: [.8, .55, .12], g: 1 },
    intro: { p: [0, -.02, 0], r: [0, -.1, 0], R: [-.02, -.2, .48], W: [0, 1, .02], g: 1, rf: [-.12, 0, 0], lf: [.12, 0, 0] }, win: { p: [0, -.03, 0], r: [-.08, -.3, 0], c: [-.1, 0, 0], h: [-.2, 0, 0], R: [-.2, .8, .2], W: [.25, .95, .1], g: 1, rf: [-.2, 0, -.1], lf: [.18, 0, .12] }, evade: HOP(.44),
    P: [blow('Shaft and shoulder', POLE, 'butt', .17, .46, 6), blow('Reaping cut', POLE, 'side', .23, .58, 9), blow('Backswing', POLE, 'back', .3, .74, 14, { big: 1 })],
    K: [blow('Shin hewer', POLE, 'low', .27, .68, 11, { slow: 1.6 }), blow('Shield breaker', POLE, 'down', .4, .95, 18, { big: 1 })],
    S: string('The wall at Beroia', POLE, [['side', .55, 9], ['down', 1.12, 25]], 1.7, { step: 3.6, rt: [[0, 0, 0, 0, 0], [.72, 0, 0, 0, 0], [.92, 0, 0, 0, .55], [1.1, 0, 0, 0, .06], [1.2, 0, 0, 0, 0]] })
  },
  saxon: {
    name: 'Saxon spearman', word: 'SAXO', cry: 'UT UT UT', from: 'Yorkshire levy, 1138', tag: 'Long spear, round shield', acc: PIG.red, shape: 'round', weapon: 'spear', shield: ['round', .3, .3, .08],
    trait: 'Longest reach. Meeting an attack with the point deals 30% more.', sp: 2.35, dmg: 1.33, hp: 100, ev: .32, stop: 1.3, b: { ...SHIELD, L: [.16, -.25, .55], R: [-.42, .02, .02], W: [.1, .1, 1] }, sway: .8, guard: { ...SHUT, R: [-.45, .12, .0], W: [.08, .25, 1] }, intro: { ...VOWS, R: [-.42, -.2, .3], W: [0, 1, .03] }, win: HAIL, evade: HOP(.38),
    P: [blow('High thrust', HAND, 'thrust', .16, .44, 6), blow('Second thrust', HAND, 'thrust', .15, .44, 7), blow('Long thrust', HAND, 'thrust', .26, .68, 13, { big: 1 })],
    K: [blow('Low thrust', HAND, 'thrust', .22, .58, 9, { slow: 1.4 }), blow('Rim and shove', HAND, 'bash', .25, .7, 13, { big: 1 })],
    S: string('The hedge of the Standard', HAND, [['thrust', .5, 5], ['thrust', .7, 5], ['thrust', .9, 5], ['thrust', 1.36, 17]], 1.8, { step: 3 })
  },
  castilian: {
    name: 'Castilian knight', word: 'CASTELLANUS', cry: 'SANTIAGO', from: 'Toledo, 1177', tag: 'Sword and heraldic shield', acc: PIG.gold, shape: 'flat', weapon: 'sword', shield: ['flat', .25, .43, 0],
    trait: 'Wide parry window, and the answer to a parry deals 40% more.', sp: 2.35, dmg: .91, hp: 100, ev: .34, parry: .21, riposte: 1.4, b: { ...SHIELD, L: [.16, -.3, .55], R: [-.4, -.35, .32], W: [.1, .42, .9] }, sway: 1, guard: { ...SHUT, R: [-.5, -.2, .2], W: [.1, .4, .9] }, intro: VOWS, win: { ...HAIL, L: [.5, .3, .4] }, evade: HOP(.38),
    P: [blow('Tajo', HAND, 'side', .16, .44, 7), blow('Mandoble', HAND, 'up', .17, .46, 8), blow('Estocada', HAND, 'thrust', .24, .64, 13, { big: 1 })],
    K: [blow('Low cut', HAND, 'low', .22, .58, 9, { slow: 1.4 }), blow('Turning cut', HAND, 'side', .42, .92, 15, { big: 1, rt: [[0, 0, 0, 0, 0], [.1, 0, 0, 0, 0], [.4, 0, 0, -6.283, 0]] })],
    S: string('The road to Cuenca', HAND, [['side', .5, 6], ['back', .72, 6], ['up', .94, 6], ['thrust', 1.3, 15]], 1.75, { step: 3.6 })
  },
  templar: {
    name: 'Knight Templar', word: 'TEMPLARIUS', cry: 'BAUCENT', from: 'Jerusalem, 1187', tag: 'Turkish mace and great helm', acc: PIG.red, shape: 'kite', weapon: 'mace', shield: ['kite', .26, .46, 0],
    trait: 'The vow: below a third of life, takes 30% less damage.', sp: 2.1, dmg: 1.1, hp: 100, ev: .3, vow: .7, b: { ...SHIELD, R: [-.6, .25, .12], W: [-.15, .85, .1] }, sway: 1.1, guard: SHUT, intro: VOWS, win: { p: [0, -.5, .02], r: [.12, -.2, 0], h: [.3, 0, 0], R: [-.05, -.15, .55], W: [0, 1, 0], L: [.3, -.4, .4], N: [-.5, 0, .8], rf: [-.14, .02, -.55, 1.1], lf: [.12, 0, .3] }, evade: HOP(.42),
    P: [blow('Hammer blow', HAND, 'down', .18, .48, 8), blow('Return blow', HAND, 'back', .18, .48, 8), blow('Helm bell', HAND, 'side', .27, .68, 14, { big: 1 })],
    K: [blow('Boot', HAND, 'kick', .22, .56, 9), blow('Shield wall', HAND, 'bash', .27, .72, 14, { big: 1 })],
    S: string('The last hour of Hattin', HAND, [['bash', .55, 8], ['down', 1.15, 26]], 1.75, { step: 3.4, rt: [[0, 0, 0, 0, 0], [.75, 0, 0, 0, 0], [.95, 0, 0, 0, .4], [1.13, 0, 0, 0, .05], [1.22, 0, 0, 0, 0]] })
  },
  lombard: {
    name: 'Lombard militiaman', word: 'LANGOBARDUS', cry: 'CARROCCIO', from: 'Legnano, 1176', tag: 'Bill hook of the communes', acc: PIG.red, shape: 'flat', weapon: 'bill', two: .5,
    trait: 'Hooks drag the rival back into reach; the sweep takes the legs.', sp: 2.25, dmg: 1.45, hp: 100, ev: .34, b: { p: [0, -.14, 0], r: [.04, -.5, 0], c: [.04, 0, 0], R: [-.5, -.42, .08], W: [.16, .3, .95], g: 1, rf: [-.15, 0, -.38], lf: [.1, 0, .36] }, sway: .9, guard: { p: [0, -.22, -.08], r: [.0, -.4, 0], R: [-.5, -.1, .5], W: [.62, .78, .12], g: 1 },
    intro: { p: [0, -.02, 0], r: [0, -.1, 0], R: [-.3, -.35, .4], W: [0, 1, .02], g: 1, rf: [-.08, 0, 0], lf: [.08, 0, 0] }, win: { p: [0, -.02, 0], r: [-.06, -.3, 0], c: [-.08, 0, 0], h: [-.2, 0, 0], R: [-.3, .45, .3], W: [-.05, 1, .1], g: 1, rf: [-.16, 0, -.08], lf: [.14, 0, .1] }, evade: HOP(.4),
    P: [blow('Point', POLE, 'thrust', .18, .48, 6), blow('Hook and haul', POLE, 'side', .23, .56, 7, { pull: 1 }), blow('Falling bill', POLE, 'down', .3, .76, 14, { big: 1 })],
    K: [blow('Butt spike', POLE, 'butt', .18, .5, 8), blow('Leg reaper', POLE, 'low', .34, .84, 13, { big: 1, trip: 1 })],
    S: string('Company of Death', POLE, [['side', .6, 7], ['low', .92, 7], ['back', 1.24, 7], ['down', 1.62, 13]], 2.1, { step: 3.2, rt: [[0, 0, 0, 0, 0], [.62, 0, 0, 0, 0], [.9, 0, 0, -6.283, 0], [1.24, 0, 0, -12.566, 0]] })
  },
  saracen: {
    name: 'Ayyubid horseman', word: 'SARACENUS', cry: 'NASR', from: 'Damascus, 1187', tag: 'Sabre and small round shield', acc: PIG.green, shape: 'round', weapon: 'sabre', shield: ['round', .215, .215, .06],
    trait: 'Long evade; each evaded blow fills the signature twice as fast.', sp: 2.65, dmg: .99, hp: 100, ev: .46, swift: 2, b: { p: [0, -.12, 0], r: [.03, -.5, 0], c: [.03, 0, 0], L: [.12, -.1, .72], N: [-.66, .05, .75], R: [-.45, .5, .02], W: [.25, .5, .8], rf: [-.12, 0, -.36, .1], lf: [.06, 0, .32] }, sway: .7, guard: { ...SHUT, L: [.0, .08, .78], R: [-.5, .4, .05], W: [.3, .5, .8] }, intro: { ...VOWS, R: [-.2, -.2, .4], W: [.7, .7, 0] }, win: HAIL,
    evade: { d: .5, rt: [[0, 0, 0, 0, 0], [.4, 0, 0, -6.283, 0]], k: [[0, {}], [.2, { p: [0, -.24, 0], r: [.05, -.1, 0], R: [-.9, -.1, .2], W: [-.9, .1, .2], L: [.8, -.1, .2], rf: [-.12, .04, .08], lf: [.12, 0, -.08] }], [.5, {}]] },
    P: [blow('Crescent', HAND, 'side', .13, .38, 6), blow('Returning moon', HAND, 'back', .14, .38, 7), blow('Rising cut', HAND, 'up', .21, .58, 12, { big: 1 })],
    K: [blow('Low crescent', HAND, 'low', .19, .52, 8, { slow: 1.4 }), blow('Whirling cut', HAND, 'side', .36, .8, 14, { big: 1, rt: [[0, 0, 0, 0, 0], [.06, 0, 0, 0, 0], [.34, 0, 0, -6.283, 0]] })],
    S: string('Horns of Hattin', HAND, [['side', .46, 5], ['back', .64, 5], ['side', .82, 5], ['back', 1, 5], ['down', 1.34, 13]], 1.75, { step: 3.8 })
  },
  almogavar: {
    name: 'Almogavar', word: 'ALMOGAVER', cry: 'DESPERTA\nFERRO', from: 'Aragon and the frontier, 1190', tag: 'Broad knife and short javelin', acc: PIG.gold, shape: 'flat', weapon: 'coltell', off: 'azcona',
    trait: 'No armour, no weight: fastest on foot, and combos fade less.', sp: 2.85, dmg: .83, hp: 100, ev: .42, fade: .94, b: { p: [0, -.24, 0], r: [.16, -.35, 0], c: [.1, 0, 0], L: [.18, -.2, .62], N: [-.02, .12, 1], R: [-.45, -.15, .3], W: [.0, .5, .85], rf: [-.18, .02, -.42, .2], lf: [.12, 0, .36] }, sway: .55, guard: { p: [0, -.32, -.1], r: [.12, -.4, 0], R: [-.12, .02, .55], W: [.55, .8, .1], L: [.14, -.02, .55], N: [-.6, .8, .1] },
    intro: { p: [0, -.34, .02], r: [.45, -.2, 0], c: [.25, 0, 0], h: [-.2, 0, 0], R: [-.22, -.85, .5], W: [.1, -.55, .8], L: [.22, -.8, .5], N: [-.1, -.55, .8], rf: [-.16, 0, -.25], lf: [.14, 0, .3] }, win: { p: [0, -.06, 0], r: [-.1, -.3, 0], c: [-.15, 0, 0], h: [-.25, 0, 0], R: [-.55, .75, .2], W: [-.3, 1, .1], L: [.55, .75, .25], N: [.3, 1, .1], rf: [-.2, 0, -.1], lf: [.2, 0, .12] }, evade: { d: .5, rt: [[0, 0, 0, 0, 0], [.08, 0, 0, 0, 0], [.42, 6.283, 0, 0, 0]], k: [[0, {}], [.14, { p: [0, -.45, .05], r: [.7, 0, 0], c: [.5, 0, 0], h: [.6, 0, 0], R: [-.3, -.5, .5], L: [.3, -.5, .5], rf: [-.1, .4, .2, .4], lf: [.1, .4, .25, .3] }], [.32, { p: [0, -.45, .05], r: [.7, 0, 0], c: [.5, 0, 0], h: [.6, 0, 0], R: [-.3, -.5, .5], L: [.3, -.5, .5], rf: [-.1, .4, .2, .4], lf: [.1, .4, .25, .3] }], [.5, {}]] },
    P: [blow('Knife', PAIR, 'side', .12, .34, 5), blow('Azcona', PAIR, 'left', .13, .36, 7), blow('Butcher cut', PAIR, 'down', .22, .56, 13, { big: 1 })],
    K: [blow('Hamstring', PAIR, 'low', .18, .48, 8, { slow: 2 }), blow('Mountain kick', PAIR, 'kick', .24, .62, 13, { big: 1 })],
    S: string('Awake, iron!', PAIR, [['side', .62, 5], ['left', .78, 5], ['back', .94, 5], ['left', 1.1, 5], ['down', 1.44, 14]], 1.85, { step: 4, sparks: .3 })
  }
};
WARRIORS.saxon.K[0].k.forEach(([, o], i) => { if (i && o.R && i > 1) { o.R = [-.1, -.45, 1.25]; o.W = [.02, -.28, .96]; } });
// The string of the Almogavars opens by striking iron on the stones until it sparks.
WARRIORS.almogavar.S.k.splice(1, 0, [.14, WARRIORS.almogavar.intro], [.3, { ...WARRIORS.almogavar.intro, R: [-.1, -1, .5], L: [.12, -1, .5] }]);
WARRIORS.almogavar.S.k = WARRIORS.almogavar.S.k.map(q => q[0] > .36 && q[0] < .4 ? [.46, q[1]] : q);
// Loose ends, as in the dojo: [bone, offset, links, link length, width, colour, taper]; `cape` is a wide folded cloth.
const LOOSE = {
  norman: [[2, [.06, .16, -.15], 8, .07, .03, 'red', .6]], varangian: [[3, [0, .3, -.03], 6, .06, .02, 'red', .5]],
  saxon: [[2, [0, .2, -.16], 8, .1, .2, 'ink', 1.35, 1]], castilian: [[3, [0, .22, -.11], 8, .06, .03, 'gold', .6], [3, [.02, .22, -.11], 7, .065, .028, 'red', .6]],
  templar: [[2, [0, .2, -.17], 9, .125, .23, 'cream', 1.4, 1]], lombard: [[0, [-.1, .06, .1], 7, .07, .024, 'red', 1]],
  saracen: [[2, [0, .19, -.16], 8, .105, .17, 'green', 1.4, 1], [3, [0, .1, -.13], 6, .06, .04, 'cream', .7]], almogavar: [[0, [-.09, .06, .12], 8, .065, .035, 'gold', .9], [0, [-.12, .06, .08], 7, .065, .03, 'red', .9]]
};
const REL = 8, RKN = 14, HEAD = 3;
// Reactions shared by everybody, as in styles.js; arms hang wide so no blade crosses its owner.
const REACT = {
  head: [[0, { p: [0, -.12, -.1], r: [-.3, .1, 0], c: [-.4, .25, .1], h: [-.6, .5, .1], R: [-.75, -.1, .2], L: [.75, .1, .35], rf: [-.16, 0, -.45], lf: [.14, .04, .3, -.2] }], [.14, { p: [0, -.16, -.12], r: [-.2, .1, 0], c: [-.3, .2, .1], h: [-.4, .4, .1], R: [-.6, -.3, .3], L: [.65, -.1, .4], rf: [-.16, 0, -.5], lf: [.14, 0, .28] }], [.4, {}]],
  body: [[0, { p: [0, -.16, -.2], r: [.5, -.1, 0], c: [.45, 0, 0], h: [.45, 0, 0], R: [-.2, -.6, .4], L: [.2, -.65, .45], rf: [-.16, .02, -.5, .3], lf: [.14, 0, .2] }], [.16, { p: [0, -.22, -.18], r: [.45, -.1, 0], c: [.4, 0, 0], h: [.3, 0, 0], R: [-.15, -.65, .35], L: [.15, -.7, .4], rf: [-.16, .02, -.5, .3], lf: [.14, 0, .2] }], [.42, {}]],
  leg: [[0, { p: [.04, -.3, -.02], r: [.3, -.3, -.2], c: [.1, 0, -.15], R: [-.6, -.1, .35], L: [.5, -.6, .4], lf: [-.2, .02, .1, .4], rf: [-.16, 0, -.4] }], [.18, { p: [.03, -.26, 0], r: [.25, -.3, -.15], lf: [-.05, .02, .2, .3], rf: [-.16, 0, -.4] }], [.42, {}]],
  stun: [[0, { p: [0, -.12, -.16], r: [-.25, 0, .15], c: [-.2, 0, .1], h: [.2, .3, .3], R: [-.8, -.2, .1], L: [.8, 0, .2], rf: [-.2, 0, -.35], lf: [.2, 0, .2] }], [.35, { p: [.04, -.2, -.05], r: [.2, 0, -.15], c: [.2, 0, -.1], h: [.3, -.3, -.3], R: [-.55, -.6, .3], L: [.6, -.55, .3], rf: [-.24, 0, -.2], lf: [.2, 0, .3] }], [.75, { p: [0, -.14, -.05], r: [-.05, 0, .1], h: [.1, .1, .1], R: [-.5, -.5, .3], L: [.5, -.4, .4] }], [1, {}]],
  fly: [[0, { p: [0, 0, 0], r: [.35, 0, 0], c: [.4, 0, 0], h: [.4, 0, 0], R: [-.5, .1, .8], L: [.5, .2, .8], rf: [-.12, .35, .6, .2], lf: [.12, .5, .65, .1] }], [.35, { p: [0, 0, 0], r: [-.1, 0, 0], c: [-.25, 0, 0], h: [-.2, 0, 0], R: [-.85, .4, .2], L: [.85, .4, .2], rf: [-.16, .15, .3, .5], lf: [.16, .3, .4, .4] }]],
  trip: [[0, { p: [0, 0, 0], r: [-.1, 0, .2], c: [-.2, 0, .1], R: [-.8, .5, .3], L: [.8, .5, .3], rf: [-.1, .3, .6, 0], lf: [.1, .45, .7, 0] }], [.3, { p: [0, 0, 0], r: [0, 0, 0], c: [-.1, 0, 0], R: [-.9, .1, .1], L: [.9, .1, .1], rf: [-.16, .2, .3, .4], lf: [.16, .15, .3, .4] }]],
  lie: [[0, { p: [0, 0, 0], r: [0, 0, 0], c: [-.08, 0, 0], h: [.1, .4, 0], R: [-.95, -.15, -.12], L: [.9, .3, -.12], rf: [-.18, .02, .02, .5], lf: [.14, .3, .36, .3] }]],
  rise: [[0, { p: [0, -.2, 0], r: [.6, 0, 0], c: [.4, 0, 0], h: [0, 0, 0], R: [-.5, -.6, .1], L: [.5, -.6, .2], rf: [-.16, .5, .45, 0], lf: [.14, .45, .5, 0] }], [.28, { p: [0, -.5, 0], r: [.6, 0, 0], c: [.3, 0, 0], R: [-.4, -.75, .4], L: [.4, -.7, .5], rf: [-.18, .04, -.3, .4], lf: [.14, 0, .3] }], [.55, {}]],
  push: [[0, { p: [0, -.24, -.14], r: [.02, -.5, 0], R: [-.2, .05, .4], L: [.2, .1, .45], lf: [.12, .04, .3, -.1] }], [.24, {}]]
};
// Breathing in guard, derived from each stance: [period, sway, how much the arms move].
for (const [id, d, s, a] of [['norman', 1.5, .02, .04], ['varangian', 1.9, .035, .05], ['saxon', 1.6, .03, .05], ['castilian', 1.2, .035, .06], ['templar', 2.1, .012, .025], ['lombard', 1.4, .03, .05], ['saracen', 1, .045, .08], ['almogavar', .8, .05, .09]]) {
  const S = WARRIORS[id], b = S.b, up = (v, x, y, z) => v && [v[0] + x, v[1] + y, v[2] + z, ...v.slice(3)];
  S.idle = [[0, {}], [d * .5, { p: up(b.p, s * .4, -s, s), R: up(b.R, 0, -a * .6, a * .5), ...(b.L ? { L: up(b.L, 0, -a * .3, a * .3) } : {}) }], [d, {}]]; S.S.cry = S.cry; S.S.big = 1;
}
