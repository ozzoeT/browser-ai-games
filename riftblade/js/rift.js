'use strict';
// What keeps a run of Riftblade fresh: air combos, rift arts, clashes, finishers, style, boons and a wave director.
const AIRL = { rf: [-.12, .42, -.35, .9], lf: [.14, .3, .22, .5] };
{ // new moves, built on the poses of the old ones
  const tuck = (c, o) => Object.assign({}, c, o, { keys: c.keys.map(([t, p]) => { const q = Float32Array.from(p); for (const k in AIRL) { const [i, n] = POSE_KEYS[k]; for (let j = 0; j < n; j++) q[i + j] = AIRL[k][j]; } return [t * .86, q]; }) });
  HERO.air1 = tuck(HERO.slash1, { dur: .3, hit: [.07, .18], step: .3, reach: 2.7, arc: 2.2, air: 1 }); HERO.air2 = tuck(HERO.slash2, { dur: .3, hit: [.06, .18], step: .3, reach: 2.7, arc: 2.2, air: 1 });
  HERO.riser = { dur: .46, hit: [.08, .24], step: .9, dmg: 16, reach: 2.8, arc: 1.7, up: 1, keys: [
    [0, pose({ hp: [0, -.36, 0], hr: [.35, -.4, 0], cr: [.35, -.5, 0], rh: [-.5, -.75, .1], bd: [-.35, -.6, -.6], th: .6, lh: [.1, -.7, .3], rf: [-.15, 0, -.4, .4], lf: [.15, 0, .4] })],
    [.1, pose({ hp: [0, -.2, .1], hr: [.1, 0, 0], cr: [.1, 0, 0], rh: [-.12, -.25, .92], bd: [-.05, -.1, 1], th: .8, rf: [-.12, 0, -.35, .5], lf: [.12, 0, .4] })],
    [.2, pose({ hp: [0, .12, .05], hr: [-.25, .3, 0], cr: [-.35, .35, 0], nr: [-.3, 0, 0], rh: [.1, .85, .4], bd: [.15, 1, .1], th: .6, lh: [.4, -.2, .1], rf: [-.1, .1, -.45, 1], lf: [.12, .45, .2, .3] })],
    [.46, pose({ hp: [0, .08, 0], hr: [-.2, .3, 0], cr: [-.3, .35, 0], nr: [-.3, 0, 0], rh: [.12, .82, .1], bd: [.2, .9, -.4], th: 0, lh: [.55, -.2, .1], ...AIRL })]] };
  HERO.meteor = { dur: 1.4, hit: [9, 9], dmg: 24, reach: 3, arc: 4, keys: [
    [0, pose({ hp: [0, .1, 0], hr: [-.3, 0, 0], cr: [-.4, 0, 0], rh: [0, .85, -.1], bd: [0, .4, -1], th: 1, ...AIRL })], [.12, pose({ hp: [0, .05, .1], hr: [.5, 0, 0], cr: [.4, 0, 0], nr: [-.4, 0, 0], rh: [0, -.1, .75], bd: [0, -.8, .7], th: 1, ...AIRL })], [1.4, pose({ hp: [0, .05, .1], hr: [.5, 0, 0], cr: [.4, 0, 0], nr: [-.4, 0, 0], rh: [0, -.1, .75], bd: [0, -.8, .7], th: 1, ...AIRL })]] };
}
// Your own shadow, armed like you.
SPEC.echo = { hp: 560, sp: 5.4, r: .5, h: 1.15, range: 3.4, dmg: 13, pts: 2500, n: 1, gap: 1.4 }; PROP.echo = PROP.hero; FOE.echo = { base: GUARD, dur: .7, hit: .4, keys: [[0, GUARD]] };

/* ---------- boons ---------- */
const BOONS = [ // id, name, what it does at each level, world colour, icon path on a 24 grid, levels
  ['burn', 'Burning edge', 'Resonant hits set enemies on fire', 0, 'M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-9z', 3], ['shade', 'Second shadow', 'Your shadow repeats every finishing blow', 0, 'M8 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3 21c0-6 2-10 5-10s5 4 5 10zM16 5a3 3 0 1 1 0 6zM15 13c4 0 6 3 6 8h-6z', 3],
  ['vamp', 'Rift thirst', 'Every kill heals you', 0, 'M12 21C5 15 2 11 2 7.500 2 4 7 2 12 7c5-5 10-3 10 .5C22 11 19 15 12 21z', 3], ['haste', 'Quick worlds', 'Shift again much sooner', 1, 'M4 4l9 8-9 8zM12 4l9 8-9 8z', 2],
  ['storm', 'Static charge', 'Every few hits, lightning falls', 1, 'M13 2L4 14h6l-1 8 10-13h-7z', 3], ['crit', 'Lucky stroke', 'Some hits strike twice as hard', 2, 'M12 1l3 8 8 1-6 5 2 8-7-5-7 5 2-8-6-5 8-1z', 3],
  ['off', 'Stubborn steel', 'Out of phase enemies feel it too', 2, 'M20 2l2 2-11 13 1 2-2 2-3-3-3 3-2-2 3-3-3-3 2-2 2 1z', 2], ['dash', 'Blazing trail', 'Your dash leaves fire behind', 4, 'M2 7h12v2H2zM5 12h12v2H5zM2 17h12v2H2zM18 5l5 7-5 7z', 3],
  ['charm', 'Paper charm', 'Shrugs off one blow every wave', 0, 'M5 2h14v20l-3-2-4 2-4-2-3 2zM8 7h8v2H8zM8 11h8v2H8z', 2], ['lens', 'Bright lens', 'Kaleidoscope charges faster', 1, 'M12 4c6 0 10 8 10 8s-4 8-10 8S2 12 2 12s4-8 10-8zm0 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 2],
  ['arts', 'Master strokes', 'Rift arts hit much harder', 4, 'M3 21c0-4 2-6 5-6l2 2c0 3-3 5-7 4zM10 14L20 3l2 2-10 11z', 3], ['air', 'Feather step', 'Air combos hit harder and last longer', 3, 'M4 20C4 9 12 3 21 3c0 9-6 15-14 14l-2 4zM8 15l8-8', 2],
  ['heart', 'Big heart', 'More health, and a full heal now', 3, 'M12 21C5 15 2 11 2 7.500 2 4 7 2 12 7c5-5 10-3 10 .5C22 11 19 15 12 21zM11 9v3H8v2h3v3h2v-3h3v-2h-3V9z', 3], ['orbit', 'Orbiting shards', 'Splinters of the rift circle you', 3, 'M12 9l3 3-3 3-3-3zM12 1l2 3-2 3-2-3zM21 15l1 3-3 1-1-3zM3 15l3 1-1 3-3-1z', 3],
  ['nova', 'Loud arrival', 'Shifting worlds strikes everyone near', 2, 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4 5l1-1 3 3-1 1zM16 17l1-1 3 3-1 1z', 3], ['reck', 'Reckless ink', 'Hit much harder, but take more damage', 0, 'M12 2l10 18H2zM11 8h2v6h-2zM11 16h2v2h-2z', 2],
  ['reso', 'Perfect pitch', 'Resonance is stronger', 1, 'M9 3h12v3H12v11a4 4 0 1 1-3-4zM18 6h3v9a3 3 0 1 1-3-3z', 3]
];
const bo = id => (GAME.bo && GAME.bo[id]) || 0, icon = b => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${b[4]}"/></svg>`;
function offerBoons() {
  const L = BOONS.filter(b => bo(b[0]) < b[5]), pick = []; while (pick.length < 3 && L.length) pick.push(L.splice(GAME.R() * L.length | 0, 1)[0]); if (!pick.length) return false;
  GAME.state = 'boon'; IN.k = {}; GAME.offer = pick; $('cards').innerHTML = pick.map((b, i) => { const l = bo(b[0]); return `<button class="card" data-i="${i}" style="--a:${ACC[b[3]]}"><em>${i + 1}</em>${icon(b)}<b>${b[1]}</b><span>${b[2]}</span><i>${[...Array(b[5])].map((_, k) => `<u class="${k < l ? 'on' : k === l ? 'new' : ''}"></u>`).join('')}</i></button>`; }).join('');
  $('cards').querySelectorAll('button').forEach(e => e.onclick = () => takeBoon(+e.dataset.i)); screen('boon'); hint(''); GAME.boonT = performance.now(); AUDIO.s('ready'); return true;
}
function takeBoon(i) {
  if (GAME.state !== 'boon' || !GAME.offer[i] || performance.now() - GAME.boonT < 350) return; const b = GAME.offer[i]; GAME.bo[b[0]] = bo(b[0]) + 1; if (b[0] === 'heart') { hero.max += 25; hero.hp = hero.max; } GAME.state = 'play'; screen(''); AUDIO.s('pick'); GAME.waveT = 1; boonRow();
  const p = hpos(); FX.ring(p, 3.5, FX.acc(b[3]), { w: .16 }); BLAZE.shock(p, .7); FX.text(b[1], p.setY(2.3), { z: 30, c: ACC[b[3]], life: 1.2 }); if (Object.keys(GAME.bo).length >= 7) medal('boons');
}
const boonRow = () => { $('bos').innerHTML = BOONS.filter(b => bo(b[0])).map(b => `<span style="--a:${ACC[b[3]]}" title="${b[1]}">${icon(b)}${bo(b[0]) > 1 ? `<i>${bo(b[0])}</i>` : ''}</span>`).join(''); };

/* ---------- style ---------- */
const RANKS = ['', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'], styleRank = () => Math.min(7, GAME.style / 100 | 0);
// Variety pays: the same trick over and over is worth less each time.
function styleUp(kind, v) { const L = GAME.tricks, same = L.filter(k => k === kind).length; L.push(kind); if (L.length > 6) L.shift(); const o = styleRank(); GAME.style = Math.min(799, GAME.style + v * [1, .8, .5, .3, .2, .1, .05][same] * 1.7); const r = styleRank(); if (r > o) { GAME.topStyle = Math.max(GAME.topStyle || 0, r); const e = $('style'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); if (r === 7) medal('sss'); } }

/* ---------- afterimages ---------- */
const GHOSTS = {
  L: [], i: 0,
  init() { for (let i = 0; i < 4; i++) { const bones = hero.rig.bones.map(() => ({ matrixWorld: new THREE.Matrix4() })), sk = new THREE.Skeleton(bones, hero.rig.sk.boneInverses), st = { id: .9, world: -1, ghost: 1, tint: V3(), rim: 0 }; this.L.push({ bones, st, t: 9, m: 1, meshes: [0, 1, 2, 3, 4].map(w => { const m = GFX.mesh(w, GEOS['hero' + w], st, { skin: sk, cast: false }); m.visible = false; return m; }) }); } },
  add(life = .4, c) { const g = this.L[this.i = (this.i + 1) % this.L.length]; g.bones.forEach((b, i) => b.matrixWorld.copy(hero.rig.bones[i].matrixWorld)); g.t = 0; g.m = life; g.st.tint.copy(GFX.worlds[c === undefined ? GAME.w : c].acc); g.meshes.forEach(m => m.visible = true); },
  step(dt) { for (const g of this.L) if (g.t < g.m) { g.t += dt; g.st.ghost = .55 + 1.7 * Math.pow(g.t / g.m, 1.5); if (g.t >= g.m) g.meshes.forEach(m => m.visible = false); } }
};

/* ---------- rift arts: heavy right after a shift ---------- */
const ARTS = ['Crescent', 'Overload', 'Knockout', 'Block party', 'Starry vortex'];
function art(w) {
  const h = hero, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), k = 1 + .5 * bo('arts'), p = hpos(), T = target(9); if (T) h.yaw = Math.atan2(T.p.x - h.x, T.p.z - h.z); const dx = Math.sin(h.yaw), dz = Math.cos(h.yaw), dir = V3(dx, 0, dz);
  h.art = 0; GAME.arts++; styleUp('art' + w, 26); if (GAME.artSet.add(w).size === 5) medal('arts'); $('banner').innerHTML = `<b>${ARTS[w]}</b><i>Rift art</i>`; replay($('banner')); AUDIO.s('crack'); charge(4); h.inv = Math.max(h.inv, .35); GHOSTS.add(.5);
  if (w === INK) { const a = act('heavy'); a.go = 0; for (let i = 0; i < 1 + bo('arts'); i++) { const an = h.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .42; GAME.later.push([.28, () => { const d = V3(Math.sin(an), 0, Math.cos(an)); GAME.arcs.push({ p: V3(h.x, 1.15, h.z), d, sp: 21, t: 0, m: .75, hit: new Set(), dmg: 15 * k, fx: FX.spawn(9, V3(h.x, 1.15, h.z), { s: 1.9, life: .75, rot: an, c: [.76, .045, .02] }) }); BLAZE.shock(V3(h.x, 1.1, h.z), .7); AUDIO.s('swing', 1.8); }]); } }
  else if (w === NEON) { act('slash2'); const L = alive().filter(f => Math.hypot(f.p.x - h.x, f.p.z - h.z) < 11).sort((a, b) => Math.hypot(a.p.x - h.x, a.p.z - h.z) - Math.hypot(b.p.x - h.x, b.p.z - h.z)).slice(0, 5); if (dragon.on && dragon.open) L.push(dragon); if (!L.length) { h.x += dx * 5; h.z += dz * 5; } h.inv = .35 + L.length * .1; L.forEach((f, i) => GAME.later.push([.06 + i * .1, () => { if (!f.on || h.dead) return; GHOSTS.add(.45); const o = hpos(), a = Math.atan2(f.p.x - h.x, f.p.z - h.z), g = f.S.r + .9; h.x = f.p.x + Math.sin(a) * g * (f.boss ? -1 : 1); h.z = f.p.z + Math.cos(a) * g * (f.boss ? -1 : 1); h.yaw = f.boss ? a : a + Math.PI; const q = hpos(); FX.bolt(o, q, i % 2 ? [.6, .1, .42] : [.05, .4, .55]); act(i % 2 ? 'slash1' : 'slash2').go = 0; hurtFoe(f, 14 * k, V3(Math.sin(a), 0, Math.cos(a)), { all: 1, big: 1 }); AUDIO.s('dash'); }])); }
  else if (w === COMIC) { act('slash3').go = 1.2; GAME.later.push([.26, () => { const q = V3(h.x + dx * 1.6, .1, h.z + dz * 1.6); FX.slam(q, 5, COMIC); FX.spawn(2, V3(q.x, .8, q.z), { c: FX.acc(COMIC), s: 1.6, s1: 3.4, life: .34 }); FX.text('KA-BOOM!', V3(q.x, 1.8, q.z), { z: 92, big: 1, life: .95 }); BLAZE.shock(q, 1.4); AUDIO.s('boom'); shake(.8); for (const f of near(q, 4.2)) hurtFoe(f, 17 * k, V3(f.p.x - q.x, 0, f.p.z - q.z).normalize(), { all: 1, big: 1.4, launch: 1 }); if (dragon.on && dragon.open) hurtFoe(dragon, 17 * k, dir, { all: 1, big: 2 }); }]); }
  else if (w === VOX) { act('slash3').go = 0; for (let i = 0; i < 6; i++) GAME.later.push([.2 + i * .09, () => { const q = V3(h.x + dx * (1.6 + i * 1.7), 0, h.z + dz * (1.6 + i * 1.7)); for (let j = 0; j < 12; j++) FX.spawn(0, V3(q.x + (Math.random() - .5) * 1.4, .2, q.z + (Math.random() - .5) * 1.4), { v: V3((Math.random() - .5) * 2, 6 + Math.random() * 6 + i * .6, (Math.random() - .5) * 2), c: [[.42, .89, .37], [.45, .3, .16], [.33, .88, .85], [.6, .6, .62]][j & 3], s: .3 + Math.random() * .34, s1: .28, g: 19, life: 1.1, vr: 4, floor: 1 }); FX.ring(q, 1.7, FX.acc(VOX), { w: .2, life: .35 }); shake(.22); AUDIO.s('slam', .5); for (const f of near(q, 1.5)) hurtFoe(f, 13 * k, V3(0, 0, 0).copy(dir), { all: 1, up: 1, launch: 1, big: 1.4 }); if (dragon.on && dragon.open && Math.hypot(dragon.p.x - q.x, dragon.p.z - q.z) < 2) hurtFoe(dragon, 13 * k, dir, { all: 1, big: 1.4 }); }]); }
  else { act('heavy').go = 0; const q = onFloor(V3(h.x + dx * 4, 0, h.z + dz * 4)); GAME.vort.push({ p: q, t: 0, m: 1.7, k: 0, dmg: 4 * k }); }
}
function artStep(dt) {
  for (const a of GAME.arcs) { a.t += dt; a.p.addScaledVector(a.d, a.sp * dt); a.fx.p.copy(a.p); if (Math.random() < dt * 60) FX.spawn(0, V3(a.p.x, .1, a.p.z), { v: V3((Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4), c: [.03, .03, .035], s: .13, s1: 0, g: 10, life: .5, floor: 1 }); for (const f of [...alive(), ...(dragon.on && dragon.open ? [dragon] : [])]) if (!a.hit.has(f) && Math.hypot(f.p.x - a.p.x, f.p.z - a.p.z) < 1.7 + f.S.r) { a.hit.add(f); hurtFoe(f, a.dmg, a.d, { all: 1, big: 1.5, launch: 1 }); } for (const o of GAME.orbs) if (!o.mine && o.p.distanceTo(a.p) < 2) o.dead = 1; } GAME.arcs = GAME.arcs.filter(a => a.t < a.m);
  for (const v of GAME.vort) { v.t += dt; const e = Math.min(1, v.t * 4) * Math.min(1, (v.m - v.t) * 4); for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, r = 1 + Math.random() * 3.4, h = Math.random() * 2.2; FX.spawn(0, V3(v.p.x + Math.cos(a) * r, h, v.p.z + Math.sin(a) * r), { v: V3(-Math.sin(a) * 9 - Math.cos(a) * 3, .8, Math.cos(a) * 9 - Math.sin(a) * 3), c: [[.12, .3, .85], [.98, .75, .15], [.95, .4, .08], [.9, .92, .8]][i + (Math.random() * 2 | 0)], s: .2 * e, s1: .05, life: .42, drag: .5 }); } if (Math.random() < dt * 9) FX.ring(v.p, 3.6 * e, [.98, .75, .15], { life: .5, w: .2 });
    for (const f of near(v.p, 6)) if (f.ty !== 'brute') { const x = v.p.x - f.p.x, z = v.p.z - f.p.z, d = Math.hypot(x, z) || 1; f.v.x += (x / d * 26 - z / d * 9) * dt * 2.2; f.v.z += (z / d * 26 + x / d * 9) * dt * 2.2; } v.k -= dt; if (v.k <= 0) { v.k = .2; for (const f of near(v.p, 2.6)) hurtFoe(f, v.dmg, V3(), { all: 1, quiet: 1 }); if (dragon.on && dragon.open && Math.hypot(dragon.p.x - v.p.x, dragon.p.z - v.p.z) < 4) hurtFoe(dragon, v.dmg, V3(), { all: 1, quiet: 1 }); }
    if (v.t >= v.m) { FX.slam(v.p, 4, OIL); BLAZE.shock(V3(v.p.x, 1, v.p.z), 1.1); AUDIO.s('boom'); shake(.5); for (const f of near(v.p, 3.4)) hurtFoe(f, v.dmg * 2.4, V3(f.p.x - v.p.x, 0, f.p.z - v.p.z).normalize(), { all: 1, launch: 1, big: 1.6 }); } } GAME.vort = GAME.vort.filter(v => v.t < v.m);
}

/* ---------- finishers ---------- */
function breakFoe(f) { f.brk = 3.4; stagger(f, 3.4); f.v.set(0, 0, 0); const p = V3(f.p.x, f.S.h * 2, f.p.z); FX.text('BREAK!', p, { z: 58, c: ACC[f.home], life: 1.3 }); hint(touch ? 'It is broken. Get close and tap <b>HEAVY</b>.' : 'It is broken. Get close and use <b>HEAVY</b>.', 3); FX.spawn(7, p, { c: FX.acc(f.home), s: .4, s1: 2.6, life: .5, w: .14 }); AUDIO.s('deflect'); GAME.slow = Math.max(GAME.slow, .4); }
function finisher(f) {
  const h = hero; FX.texts = []; GAME.fin = { f, t: 0, n: 0, s: Math.random() < .5 ? -1 : 1 }; h.y = h.vy = 0; h.inv = 2.2; h.buf = null; f.stag = 9; f.t = 0; const a = Math.atan2(f.p.x - h.x, f.p.z - h.z); h.yaw = a; h.x = f.p.x - Math.sin(a) * (f.S.gap + .1); h.z = f.p.z - Math.cos(a) * (f.S.gap + .1); for (const q of alive()) if (q !== f) stagger(q, 1.5); GAME.orbs.forEach(o => o.dead = 1); document.body.classList.add('fin'); AUDIO.s('ult'); styleUp('finish', 45);
}
function finStep(dt) {
  const F = GAME.fin, f = F.f, h = hero, B = [.1, .38, .72]; F.t += dt; if (F.n < 3 && F.t >= B[F.n]) { const n = F.n++, a = h.yaw; act(['slash1', 'slash2', 'slash3'][n]).go = 0; h.act.fin = 1; const d = n === 2 ? .24 : .1; GAME.later.push([d, () => { const p = V3(f.p.x, f.S.h * 1.1, f.p.z), q = V3(Math.sin(a), 0, Math.cos(a)); GHOSTS.add(.35); FX.hit(p, q, f.home, n === 2 ? 2.4 : 1.2, GAME.w); f.st.flash = .8; AUDIO.s('hit', 2); shake(.35); GAME.stop = .07; if (n === 2) { BLAZE.impact(p, .09); BLAZE.shock(p, 1.6); BLAZE.burst(p, 1.6); AUDIO.s('crack'); FX.text(WORDS[GAME.w][0], p.clone().setY(p.y + .8), { z: 90, big: 1, c: ACC[GAME.w], life: 1 }); f.brk = 0; f.hp = Math.min(f.hp, 1); hurtFoe(f, 99, q, { all: 1, big: 2, launch: 1, quiet: 1 }); charge(22); heal(14); GAME.slow = .7; GAME.fins++; medal('finish'); } }]); }
  if (F.t > 1.35) { GAME.fin = null; document.body.classList.remove('fin'); h.inv = Math.max(h.inv, .5); }
}
const heal = v => { const h = hero, d = Math.min(h.max - h.hp, v); if (d <= 0 || h.dead) return; h.hp += d; FX.text('+' + Math.round(d), hpos().setY(2.2), { z: 28, c: '#7dffa0' }); };

/* ---------- things that act by themselves ---------- */
function riftStep(dt) {
  const h = hero; GHOSTS.step(dt); artStep(dt); if (h.art > 0) h.art -= dt; if (h.edge > 0) h.edge -= dt;
  GAME.style = Math.max(0, GAME.style - dt * (GAME.live ? 9 + styleRank() * 7 : 4));
  if (h.edge > 0 || h.art > 0 || GAME.ult >= 100) { const L = WLEN[GAME.w], a = V3(0, L * .25, 0).applyMatrix4(h.rig.wm), b = V3(0, L, 0).applyMatrix4(h.rig.wm); BLAZE.lick(a, b, dt, { n: h.edge > 0 || h.art > 0 ? 70 : 22, s: h.edge > 0 ? .3 : .2, cold: h.edge > 0 && GAME.w !== INK }); }
  if (h.act && h.act.n === 'dash') { const a = h.act; a.g = a.g || 0; if (a.t > .02 + a.g * .07 && a.g < 3) { a.g++; GHOSTS.add(.3); if (bo('dash')) BLAZE.zone(h.x, h.z, .75 + bo('dash') * .12, 1.3 + bo('dash') * .5, { mine: 3 * bo('dash') }); } }
  for (const f of GAME.foes) if (f.on && f.state !== 'die') {
    if (f.brk > 0) { f.brk -= dt; if (Math.random() < dt * 22) FX.spawn(0, V3(f.p.x + (Math.random() - .5), f.S.h * 2 + .2, f.p.z + (Math.random() - .5)), { v: V3((Math.random() - .5) * 2, 1, (Math.random() - .5) * 2), c: [1, .85, .2], s: .09, s1: 0, life: .5 }); }
    if (f.burn > 0) { f.burn -= dt; f.bt = (f.bt || 0) - dt; const r = f.S.r * .8; if (Math.random() < dt * 26) BLAZE.add(V3(f.p.x + (Math.random() - .5) * r * 2, f.p.y + Math.random() * f.S.h, f.p.z + (Math.random() - .5) * r * 2), { k: 1, s: .32, life: .4, v: V3(0, .8, 0) }); if (f.bt <= 0) { f.bt = .5; hurtFoe(f, 1.4 * bo('burn'), V3(), { all: 1, quiet: 1 }); } }
    if (f.el === 'burning') { if (Math.random() < dt * 24) BLAZE.add(V3(f.p.x + (Math.random() - .5) * .6, f.p.y + .5 + Math.random() * f.S.h, f.p.z + (Math.random() - .5) * .6), { k: 1, s: .36, life: .4, v: V3(0, 1, 0) }); f.ft = (f.ft || 0) - dt; if (f.ft <= 0 && f.state === 'move') { f.ft = .8; BLAZE.zone(f.p.x, f.p.z, .7, 1.8, { dmg: 5, home: f.home }); } }
    else if (f.el === 'swift' && Math.random() < dt * 30) FX.spawn(0, V3(f.p.x, f.p.y + Math.random() * f.S.h * 1.6, f.p.z), { c: FX.acc(f.home), s: .1, s1: 0, life: .35 });
    else if (f.ward && Math.random() < dt * 5) FX.spawn(7, V3(f.p.x, f.p.y + f.S.h * .8, f.p.z), { c: FX.acc(f.home), s: f.S.r + .55, s1: f.S.r + .75, life: .4, w: .09 });
  }
  const n = bo('orbit'); if (n && !h.dead) { GAME.shards = GAME.shards || []; while (GAME.shards.length < n + 1) GAME.shards.push({}); GAME.shards.forEach((s, i) => { const a = GAME.time * 3.1 + i / GAME.shards.length * TAU, p = V3(h.x + Math.cos(a) * 1.9, 1 + h.y + Math.sin(a * 2) * .15, h.z + Math.sin(a) * 1.9); if (!s.fx || !s.fx.on || s.fx.own !== s) { s.fx = FX.spawn(6, p, { s: .24, life: 9, c: FX.acc(GAME.w) }); s.fx.own = s; } s.fx.p.copy(p); s.fx.c = FX.acc(GAME.w); s.fx.life = 9; s.fx.max = 9.01; for (const f of near(p, .35)) if (GAME.time - (f.sh || -9) > .55) { f.sh = GAME.time; hurtFoe(f, 3.5, V3(Math.cos(a), 0, Math.sin(a)), { all: 1, quiet: 1 }); } }); }
  if (GAME.live && GAME.mod) { const m = GAME.mod.id; GAME.mt = (GAME.mt || 0) - dt; if (m === 'rain' && GAME.mt <= 0) { GAME.mt = 1.5; const a = Math.random() * TAU, r = Math.random() * 6; meteor(GAME.rain.length % 2 ? hero.x + hero.vx * .6 : hero.x + Math.cos(a) * r, GAME.rain.length % 2 ? hero.z + hero.vz * .6 : hero.z + Math.sin(a) * r, null, 1.5); } else if (m === 'unstable' && GAME.mt <= 0) { GAME.mt = 6.5; if (GAME.t0 - (GAME.ms || -9) > 2) { GAME.cd = 0; const L = alive().map(f => f.home).filter(w => w !== GAME.w); shift(L.length ? L[Math.random() * L.length | 0] : (GAME.w + 1) % 5); } } }
}
// Hit bookkeeping for boons and style. Returns the final damage.
function tune(f, d, res, o) {
  if (GAME.mod && GAME.mod.id === 'glass') d *= 1.8; d *= 1 + .35 * bo('reck'); if (hero.y > .3) d *= 1 + .4 * bo('air'); if (o.quiet) return d;
  if (hero.edge > 0) { hero.edge = 0; d *= 2; o.big = Math.max(o.big || 1, 1.9); const p = V3(f.p.x, f.p.y + f.S.h, f.p.z); BLAZE.impact(p); BLAZE.shock(p, 1.2); BLAZE.burst(p, .5, GAME.w !== INK); AUDIO.s('crack'); styleUp('edge', 24); }
  if (Math.random() < .12 * bo('crit')) { d *= 2; o.crit = 1; BLAZE.shock(V3(f.p.x, f.p.y + f.S.h, f.p.z), .5); }
  if (res && bo('burn') && !f.boss) f.burn = 2.6; if (res && bo('burn') && f.boss) d *= 1 + .08 * bo('burn');
  if (bo('storm') && (GAME.sth = (GAME.sth || 0) + 1) >= 9 - bo('storm') * 2) { GAME.sth = 0; const q = V3(f.p.x, .2, f.p.z), s = V3(f.p.x + (Math.random() - .5) * 3, 12, f.p.z - 2); FX.bolt(s, q, FX.acc(NEON)); FX.bolt(s, q, [1, 1, .8]); FX.flash(q, [.6, .9, 1], 8); FX.ring(q, 2.4, FX.acc(NEON), { w: .14, life: .35 }); AUDIO.s('crack'); GAME.later.push([.03, () => near(q, 1.9).forEach(e => hurtFoe(e, 5 + 2 * bo('storm'), V3(), { all: 1, quiet: 1 }))]); }
  return d;
}

/* ---------- waves ---------- */
const MODS = [{ id: 'rain', n: 'Fire from above', p: 1.3 }, { id: 'frenzy', n: 'Frenzy', p: 1.4 }, { id: 'giants', n: 'Giants', p: 1.3 }, { id: 'glass', n: 'Glass: everyone hits harder', p: 1.4 }, { id: 'unstable', n: 'Unstable rift: worlds change by themselves', p: 1.5 }];
const ELITE = { burning: 'Burning', swift: 'Swift', warded: 'Warded', splitting: 'Splitting' }, NAMES = ['Restless strokes', 'Crossed realities', 'Colours at war', 'A crowded page', 'Noise between worlds', 'Teeth of the rift', 'No blank space', 'Overprint', 'Wild margins', 'Too many brushes'];
function waveAt(n) {
  const L = GAME.loop, R = GAME.R; if (!L && n < 3 && !GAME.daily) return WAVES[n]; if (n >= 7) return WAVES[WAVES.length - 1]; if (n === 4) return { t: 'Your own shadow', f: [['echo', R() * 5 | 0], ...(L ? [['grunt', R() * 5 | 0], ['wisp', R() * 5 | 0], ['stalker', R() * 5 | 0]].slice(0, L) : [])], solo: 1 };
  let b = 4.6 + n * 1.75 + L * 3.6; const W = [R() * 5 | 0]; while (W.length < Math.min(4, 2 + (n > 2) + (L > 0))) { const w = R() * 5 | 0; if (!W.includes(w)) W.push(w); } const f = [], C = { grunt: 1, stalker: 1.6, wisp: 1.4, brute: 3.6 }, T = n < 2 ? ['grunt', 'grunt', 'stalker'] : n < 3 ? ['grunt', 'stalker', 'wisp', 'grunt'] : ['grunt', 'grunt', 'stalker', 'wisp', 'wisp', 'stalker', 'brute']; if (n === 3 || n === 6) { f.push(['brute', W[0]]); b -= 3.2; }
  while (b > .8) { const t = T[R() * T.length | 0]; if (C[t] > b + .6 || (t === 'brute' && f.filter(e => e[0] === t).length > 1)) { b -= .2; continue; } f.push([t, W[R() * W.length | 0]]); b -= C[t]; }
  const v = { t: NAMES[(n + (R() * NAMES.length | 0)) % NAMES.length], f }; if (n > 2 && R() < .62) v.mod = MODS[R() * MODS.length | 0]; if (n > 1 || L) { const k = 1 + (n > 4) + Math.min(2, L), ks = Object.keys(ELITE); for (let i = 0; i < k; i++) { const e = f[R() * f.length | 0]; if (e && e[0] !== 'brute') e[2] = ks[R() * 4 | 0]; } } return v;
}
// Elite traits and wave modifiers are put on when an enemy walks in.
function dressFoe(f, el) {
  const m = GAME.mod && GAME.mod.id; f.el = el || null; f.brk = 0; f.done = 0; f.burn = 0; f.jug = 0; f.ward = el === 'warded' ? 1 : 0; f.fast = (el === 'swift' ? 1.45 : 1) * (m === 'frenzy' ? 1.3 : 1); f.rig.sc = (el ? 1.18 : 1) * (m === 'giants' && f.ty !== 'echo' ? 1.28 : 1); f.max = f.hp = f.hp * (1 + GAME.wv * .06) * (el ? 1.7 : 1) * (m === 'giants' ? 1.45 : 1); f.st.dark = f.ty === 'echo' ? 1 : 0;
}
// The shadow: your moves, your speed, one world at a time.
function echoStep(f, dt, d, dx, dz) {
  const r = f.rig, p = f.p, S = f.S, low = f.hp / f.max; f.cool -= dt; let vx = 0, vz = 0;
  if (f.state === 'move') {
    r.yaw += angd(r.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 11)); const want = f.cool > 0 ? 3.4 : 1.9, e = d - want, s = Math.sin(GAME.time * 1.1 + f.wob) * f.side; vx = (dx * clamp(e, -1, 1) - dz * s * .7) / d * S.sp * f.fast; vz = (dz * clamp(e, -1, 1) + dx * s * .7) / d * S.sp * f.fast;
    if (f.cool <= 0 && !hero.dead) { if (d > 5 && Math.random() < dt * 4) { f.dsh = .2; f.cool = .15; AUDIO.s('dash'); FX.dust(p, 5); } else if (d < 3.2) { f.state = 'atk'; f.t = 0; f.seq = low < .5 ? ['slash1', 'slash2', 'heavy'] : Math.random() < .5 ? ['slash1', 'slash2'] : ['slash3']; f.sn = -1; f.hitT = .38; f.hitDone = 0; AUDIO.s('warn'); } }
    if (f.dsh > 0) { f.dsh -= dt; vx = dx / d * 19; vz = dz / d * 19; }
  } else { // wind up in full view, then strike like the hero
    const W = .4; if (f.sn < 0) { f.hitT = W; sampleClip(f.tgt, HERO[f.seq[0]], 0); r.drive(f.tgt, dt, 16); r.yaw += angd(r.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 14)); f.st.ang = clamp(f.t / W, 0, 1) * (.6 + .4 * Math.sin(f.t * 30)); if (f.t > W) { f.sn = 0; f.t = 0; f.ax = dx / d; f.az = dz / d; f.hitDone = 0; f.st.ang = 0; f.gap = clamp(d - 1.5, 0, 2.6); AUDIO.s('swing', 1.2); } }
    else { const c = HERO[f.seq[f.sn]], sp = c.hit[1] / 1, k = f.t < sp ? f.gap / sp : 0; vx = f.ax * k; vz = f.az * k; f.hitT = c.hit[0]; const e = c.spin ? clamp((f.t - c.hit[0]) / (c.hit[1] - c.hit[0]), 0, 1) : 0, y = r.yaw; r.yaw = Math.atan2(f.ax, f.az) + TAU * e * e * (3 - 2 * e); for (let i = 1; i < 4; i++) { sampleClip(f.tgt, c, f.t - dt + dt * i / 3); r.pos.copy(p); r.drive(f.tgt, dt / 3, 46); if (f.t > c.hit[0] - .05 && f.t < c.hit[1] + .05) { const L = WLEN[GAME.w]; FX.rib[1].c.copy(GFX.worlds[f.home].acc); FX.trail(1, V3(0, L * .28, 0).applyMatrix4(r.wm), V3(0, L * 1.06, 0).applyMatrix4(r.wm)); } } if (f.t > c.dur) r.yaw = Math.atan2(f.ax, f.az); void y;
      if (!f.hitDone && f.t >= c.hit[0]) { f.hitDone = 1; if (d < c.reach && (c.arc > 3 || (dx * f.ax + dz * f.az) / d > .3)) hurtHero(S.dmg * (c.heavy || c.slam ? 1.5 : 1), f, V3(f.ax, 0, f.az)); }
      if (f.t > c.dur + .02 && f.state === 'atk') { if (++f.sn < f.seq.length) { f.t = 0; f.hitDone = 0; f.ax = dx / d; f.az = dz / d; f.gap = clamp(d - 1.5, 0, 2.2); AUDIO.s('swing'); } else { f.state = 'move'; f.cool = 1 + Math.random() * .8 - (low < .5 ? .5 : 0); f.side *= -1; } } }
    p.x += vx * dt; p.z += vz * dt; return true;
  }
  p.x += vx * dt; p.z += vz * dt; const s = Math.sin(r.yaw), c = Math.cos(r.yaw); r.loco(f.tgt, GUARD, vx * c - vz * s, vx * s + vz * c, dt); r.drive(f.tgt, dt, 17, GAME.w === COMIC); return true;
}
const RMEDALS = [['wave3', 'Warming up', 'Clear three waves'], ['shadow', 'Out-shadowed', 'Beat your own shadow'], ['dragon', 'Dragon tamer', 'Beat the dragon'], ['loop2', 'Around again', 'Beat the dragon twice in one run'], ['nohit', 'Untouched', 'Clear a wave from the fourth on without a scratch'], ['cut', 'Fire cutter', 'Part the dragon fire with a heavy spin'], ['flash', 'Flash step', 'Dash at the very last moment'], ['clash', 'Steel on steel', 'Meet an attack with a slash'], ['air', 'Birds of ink', 'Land six hits in one air combo'], ['arts', 'Five masters', 'Use all five rift arts in one run'], ['finish', 'Last page', 'Finish a broken enemy'], ['sss', 'Triple S', 'Reach style rank SSS'], ['combo', 'Hundred strokes', 'Reach a combo of 100'], ['boons', 'Collector', 'Hold seven different boons'], ['daily', 'Regular', 'Finish a daily rift']];
