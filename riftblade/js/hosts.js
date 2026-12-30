'use strict';
// VELLUM & IRON, THE CAMPAIGN: armies, ranks, bodies on the field and the shapes men fight in.

const DUEL = { clip: () => blow('Bash', HAND, 'bash', .22, .6, 8, { big: 1 }) }; // the common shove, asked for by the compiler
/* ---------- ways of fighting of the common soldiers (same notation as arms.js) ---------- */
const spread = (o, x) => Object.assign({}, o, x);
const STYLE = Object.assign({}, WARRIORS);
STYLE.fork = spread(WARRIORS.lombard, { weapon: 'fork', two: .5, P: [blow('Jab', POLE, 'thrust', .2, .56, 6), blow('Shove', POLE, 'butt', .2, .56, 6)], K: [blow('Pitch', POLE, 'down', .36, .9, 10, { big: 1 })] });
STYLE.club = spread(WARRIORS.almogavar, { weapon: 'club', off: null, dmg: 1, b: spread(WARRIORS.almogavar.b, { p: [0, -.12, 0], L: [.3, -.35, .4] }), P: [blow('Club', HAND, 'down', .19, .5, 6), blow('Back', HAND, 'back', .19, .5, 6)], K: [blow('Two steps', HAND, 'side', .36, .86, 10, { big: 1 })] });
STYLE.spear = spread(WARRIORS.saxon, { P: [blow('Thrust', HAND, 'thrust', .2, .52, 8), blow('Thrust', HAND, 'thrust', .2, .52, 8)], K: [blow('Rim', HAND, 'bash', .25, .7, 9, { big: 1 })] });
STYLE.bow = spread(WARRIORS.saxon, {
  weapon: 'arrow', off: 'bow', shield: null, P: [blow('Kick', HAND, 'kick', .24, .62, 5)], K: [blow('Kick', HAND, 'kick', .24, .62, 5)],
  b: { p: [0, -.06, 0], r: [.02, -.5, 0], c: [0, 0, 0], L: [.28, -.45, .5], N: [.12, .95, .28], R: [-.3, -.45, .3], W: [.3, -.5, .8], rf: [-.12, 0, -.22], lf: [.09, 0, .2] }, idle: [[0, {}], [.9, { p: [.01, -.08, 0] }], [1.8, {}]],
  shoot: (() => { const S = { p: [0, -.06, -.02], r: [0, -1.2, 0], c: [0, -.1, 0], rf: [-.12, 0, -.34], lf: [.08, 0, .32] }; return [[0, {}], [.34, { ...S, L: [.2, .0, .8], N: [.05, 1, .1], R: [.05, -.05, .62], W: [.06, .04, 1] }], [.95, { ...S, L: [.16, .12, .98], N: [.05, .98, -.12], R: [-.16, .1, .1], W: [.16, .1, 1] }], [1.12, { ...S, L: [.16, .12, .98], N: [.05, .98, -.12], R: [-.18, .1, .08], W: [.16, .1, 1] }], [1.2, { ...S, L: [.16, .12, .98], N: [.05, .98, -.05], R: [-.5, .16, -.12], W: [.1, .1, 1] }], [1.6, {}]]; })()
});
// Extra poses of the field: carried weapon, shields locked, shields overhead, the common shove, the throw, the cheer.
const POLEARM = { fork: 1, daneaxe: 1, bill: 1, spear: 1 };
function fieldPoses(id) {
  const S = STYLE[id], C = CLIPS[id][0], P = o => comp(o, S.b, 0), pole = POLEARM[S.weapon], two = !!S.two, sh = !!S.shield, stand = { p: [0, -.03, 0], r: [.03, -.1, 0], c: [0, 0, 0], rf: [-.1, 0, -.1], lf: [.09, 0, .1] };
  C.carry = P({ ...stand, g: 0, R: pole ? [-.52, -.42, .27] : [-.34, -.7, .3], W: pole ? [.1, 1, .1] : [-.02, -.42, .9], ...(sh ? { L: [.24, -.5, .3], N: [-.75, .02, .66] } : S.off ? {} : { L: [.22, -.78, .12] }) });
  const low = { p: [0, -.19, .04], r: [.1, -.2, 0], c: [.05, 0, 0], rf: [-.14, 0, -.36], lf: [.09, 0, .34] };
  C.wall = P(sh ? { ...low, L: [.05, -.1, .62], N: [-.05, .04, 1], ...(S.weapon === 'spear' ? { R: [-.42, .34, .02], W: [.05, -.1, 1] } : { R: [-.5, .28, .06], W: [.05, .8, .5] }) } : two ? { ...low, g: 1 } : { ...low });
  C.roof = P(sh ? { ...low, p: [0, -.3, .02], h: [.2, 0, 0], L: [.12, .56, .46], N: [0, .86, .5], R: [-.4, -.3, .2], W: pole ? [0, .5, .9] : [0, .3, .9] } : { ...low, p: [0, -.42, .02], r: [.3, -.2, 0], h: [.35, 0, 0] });
  C.cheer = P(S.win); const seq = k => ({ keys: k.map(([t, o]) => [t, P(o)]), len: k[k.length - 1][0] });
  C.throw = seq([[0, {}], [.32, { p: [0, -.1, -.08], r: [-.05, -.95, 0], c: [-.05, -.2, 0], g: 0, R: [-.45, .5, -.5], W: [.1, .15, 1], L: [.3, .05, .7] }], [.46, { ...LUN, r: [.2, .4, 0], g: 0, R: [.1, .2, 1.05], W: [.05, -.2, 1] }], [.95, {}]]);
  C.heave = Object.assign(seq([[0, {}], ...stroke(HAND, 'bash', .22, .36, .5).map(([t, o]) => [t, two ? { ...o, g: 1, R: S.b.R, W: S.b.W, L: undefined, N: undefined } : o]), [.86, {}]]), { hits: [{ t: .36, end: .5, l: OFF, d: 9, at: 1.1, pa: 'bash' }], d: .86, n: 'Heave', big: 1 });
  C.cower = P({ p: [0, -.5, .05], r: [.5, 0, 0], c: [.4, 0, 0], h: [.4, .2, 0], g: 0, R: [-.15, .1, .4], L: [.15, .1, .4], W: [0, 1, 0], N: [0, 1, 0], rf: [-.14, .02, -.4, .8], lf: [.12, 0, .25] });
  if (S.shoot) C.shoot = seq(S.shoot);
}

/* ---------- the armies ---------- */
// men: looks of the common ranks; knight and champ: [body, way of fighting]. dye: recolours a sculpture.
const toGold = c => c[0] > c[1] * 3 && c[0] > .1 ? [.62, .33, .02] : c, toBlack = c => c[1] > c[0] * 1.6 && c[1] > c[2] * 1.3 ? [.022, .022, .03] : c;
const ARMIES = {
  norman: { name: 'the Normans', one: 'Norman', arms: 'norman', shape: 'kite', acc: PIG.red, cape: 0xa8221a, trim: PIG.gold, levy: { c: 0x8a6a48, t: 0xa8281c, h: 'cap' }, spear: { c: 0xb03a28, t: PIG.gold, m: 2, h: 'conical' }, bow: { c: 0x9a8a68, t: 0x8a2a1e, h: 'hood' }, knight: ['norman', 'norman'], champ: ['norman', 'varangian'], cap: 'The Constable', club: 'fork' },
  varangian: { name: 'the Emperor\'s guard', one: 'Guardsman', arms: 'varangian', shape: 'round', acc: PIG.blue, cape: 0x24489c, trim: PIG.gold, levy: { c: 0x7c86a0, t: 0x24489c, h: 'cap', s: 0xcaa884 }, spear: { c: 0x2c50a0, t: PIG.gold, m: 1, h: 'point', beard: 1 }, bow: { c: 0x9aa0b0, t: 0x2a4a90, h: 'turban', s: 0xcaa884, beard: .8 }, knight: ['varangian', 'norman'], champ: ['varangian', 'varangian'], cap: 'The Akolouthos', club: 'club' },
  saxon: { name: 'the Yorkshire levy', one: 'Yorkshireman', arms: 'saxon', shape: 'round', acc: PIG.red, cape: 0x3a3632, trim: PIG.red, levy: { c: 0xb8a888, t: 0x8a5a34, h: 'hood' }, spear: { c: 0xcfc3a6, t: PIG.red, m: 2, h: 'conical', beard: 1, b: 0xb9853a, wr: 0xb8ac90 }, bow: { c: 0xa89a78, t: 0x9a3a24, h: 'hood' }, knight: ['saxon', 'norman'], champ: ['saxon', 'varangian'], cap: 'The Sheriff', club: 'fork' },
  castilian: { name: 'the host of Castile', one: 'Castilian', arms: 'castilian', shape: 'flat', acc: PIG.gold, cape: 0xc8281a, trim: PIG.gold, levy: { c: 0xa8865c, t: 0xb03a20, h: 'cap', s: 0xcfae88 }, spear: { c: 0xc8281a, t: PIG.gold, m: 2, h: 'kettle', s: 0xcfae88 }, bow: { c: 0xb09a70, t: 0xb03a20, h: 'hood' }, knight: ['castilian', 'castilian'], champ: ['castilian', 'lombard'], cap: 'The Alferez', club: 'fork' },
  templar: { name: 'the Order of the Temple', one: 'Templar', arms: 'templar', shape: 'kite', acc: PIG.red, cape: 0xf0e6cc, trim: PIG.red, levy: { c: 0x5a5650, t: 0x2a2826, h: 'hood' }, spear: { c: 0x2e2c2c, t: PIG.red, m: 2, h: 'kettle', sash: 1 }, bow: { c: 0x6a6258, t: 0x2a2826, h: 'hood', beard: .9 }, knight: ['templar', 'norman'], champ: ['templar', 'templar'], cap: 'The Marshal', club: 'club' },
  lombard: { name: 'the Lombard communes', one: 'Townsman', arms: 'lombard', shape: 'flat', acc: PIG.red, cape: 0xc8281a, trim: PIG.cream, levy: { c: 0xc0b090, t: 0xa83024, h: 'cap' }, spear: { c: 0xe8dcc0, t: PIG.red, m: 2, h: 'kettle', sash: 1 }, bow: { c: 0xb04a34, t: 0xe0d4b8, h: 'hood' }, knight: ['lombard', 'castilian'], champ: ['lombard', 'lombard'], cap: 'The Captain of the People', club: 'fork' },
  saracen: { name: 'the host of Damascus', one: 'Ayyubid', arms: 'saracen', shape: 'round', acc: PIG.green, cape: 0x2c7a4a, trim: PIG.gold, levy: { c: 0xd8ccb0, t: 0x2c7a4a, h: 'turban', s: 0xb88e64, beard: .8, b: 0x1e1a18 }, spear: { c: 0x2c7a4a, t: PIG.gold, m: 2, h: 'point', s: 0xb88e64, b: 0x1e1a18, beard: .7 }, bow: { c: 0xc8b890, t: 0xe8dcc0, h: 'turban', s: 0xb88e64, b: 0x1e1a18 }, knight: ['saracen', 'saracen'], champ: ['saracen', 'templar'], cap: 'The Emir', club: 'club' },
  almogavar: { name: 'the men of the frontier', one: 'Almogavar', arms: 'almogavar', shape: 'round', acc: PIG.gold, cape: 0x4b3c2e, trim: PIG.gold, levy: { c: 0x8c7a5e, t: 0x4b3c2e, h: 'hood', s: 0xc8a27c, beard: 1, b: 0x1e1a18 }, spear: { c: 0x7a6040, t: PIG.gold, m: 2, h: 'conical', s: 0xc8a27c, beard: .9, b: 0x1e1a18 }, bow: { c: 0x8a7450, t: 0xa02a1c, h: 'cap', s: 0xc8a27c }, knight: ['almogavar', 'almogavar'], champ: ['almogavar', 'varangian'], cap: 'The Adalid', club: 'club' },
  // only met as enemies
  royal: { name: 'the King\'s household', one: 'Household', arms: 'royal', shape: 'kite', acc: PIG.blue, cape: 0x24489c, trim: PIG.gold, dye: swapDye, levy: { c: 0x74809a, t: 0x24489c, h: 'cap' }, spear: { c: 0x2c50a0, t: PIG.gold, m: 2, h: 'conical' }, bow: { c: 0x8a93a8, t: 0x24407c, h: 'hood' }, knight: ['norman', 'norman'], champ: ['norman', 'varangian'], cap: 'The King\'s Constable', club: 'fork' },
  almohad: { name: 'the Almohad host', one: 'Almohad', arms: 'saracen', shape: 'round', acc: 0x3a8a58, cape: 0x1a1a20, trim: PIG.gold, dye: toBlack, levy: { c: 0xd8ccb0, t: 0x2a2a30, h: 'turban', s: 0xa87e56, beard: .8, b: 0x1e1a18 }, spear: { c: 0x2c7a4a, t: PIG.gold, m: 2, h: 'point', s: 0xa87e56, b: 0x1e1a18, beard: .7 }, bow: { c: 0x3a3a40, t: 0xe8dcc0, h: 'turban', s: 0xa87e56, b: 0x1e1a18 }, knight: ['saracen', 'saracen'], champ: ['saracen', 'templar'], cap: 'The Qaid', club: 'club' },
  empire: { name: 'the Emperor\'s Germans', one: 'Imperial', arms: 'empire', shape: 'flat', acc: PIG.gold, cape: 0x1c1b1e, trim: PIG.gold, dye: toGold, levy: { c: 0x6a6258, t: 0x26242a, h: 'cap' }, spear: { c: 0x2a282c, t: PIG.gold, m: 2, h: 'kettle' }, bow: { c: 0x8a7a50, t: 0x26242a, h: 'hood' }, knight: ['norman', 'norman'], champ: ['norman', 'templar'], cap: 'The Margrave', club: 'fork' }
};
// Who meets whom, where, and under which sky the five days pass.
const WARS = {
  norman: { foe: 'varangian', t: 'The road to Thessalonica', y: '1185' }, varangian: { foe: 'norman', t: 'The defence of the Strymon', y: '1185' }, saxon: { foe: 'royal', t: 'The rising in the north', y: '1141' }, castilian: { foe: 'almohad', t: 'The road to Cuenca', y: '1177' },
  templar: { foe: 'saracen', t: 'The kingdom of Jerusalem', y: '1177' }, lombard: { foe: 'empire', t: 'The league against the Emperor', y: '1176' }, saracen: { foe: 'templar', t: 'The way to Hattin', y: '1187' }, almogavar: { foe: 'almohad', t: 'The southern march', y: '1190' }
};

/* ---------- ranks: what each man can take and do ---------- */
// poise: which blows stop him (0 any, 1 heavy ones). wind: how long he winds up, in clip time. grd: chance to raise his guard.
const RANK = {
  levy: { n: 'Levy', hp: 24, dmg: 7, sp: 3.1, wait: 1.7, wind: .3, poise: 0, grd: 0, nerve: .5, pts: 50 },
  spear: { n: 'Spearman', hp: 44, dmg: 9, sp: 2.9, wait: 1.5, wind: .34, poise: 0, grd: .75, nerve: .85, pts: 100 },
  bow: { n: 'Archer', hp: 24, dmg: 9, sp: 3.2, wait: 2.6, wind: .4, poise: 0, grd: 0, nerve: .4, pts: 80 },
  knight: { n: 'Knight', hp: 84, dmg: 12, sp: 3.1, wait: 1.1, wind: .4, poise: 0, grd: .55, nerve: 1, pts: 220, armor: .85, combo: 1 },
  champ: { n: 'Champion', hp: 135, dmg: 21, sp: 2.4, wait: 1.5, wind: .34, poise: 1, grd: 0, nerve: 1, pts: 350, armor: .8, heavy: 1, sc: 1.12 },
  captain: { n: 'Captain', hp: 420, dmg: 15, sp: 3.3, wait: .75, wind: .46, poise: 1, grd: .5, nerve: 1, pts: 2000, armor: .85, combo: 1, heavy: .3, sc: 1.07 },
  hero: { n: '', hp: 100, sp: 4.4, poise: 0, armor: 1 }
};
const styleOf = (A, role) => role === 'levy' ? A.club : role === 'spear' ? 'spear' : role === 'bow' ? 'bow' : role === 'champ' ? A.champ[1] : A.knight[1];
const lookOf = (aid, A, role) => role === 'levy' || role === 'spear' || role === 'bow' ? [aid + '.' + role, 'man'] : [(A.dye ? aid + ':' : '') + (role === 'champ' ? A.champ[0] : A.knight[0]), role === 'champ' ? A.champ[0] : A.knight[0]];

// Sculpts whatever an army needs and does not have yet. `hero`: also the full body of its best warrior.
function armyJobs(aid, roles, hero) {
  const A = ARMIES[aid], J = [], add = j => { if (!GEOS[j.key] && !J.some(q => q.key === j.key)) J.push(j); };
  if (hero) add({ k: 'war', t: aid, keep: 1, lods: [.03, .055], key: aid, full: 1 });
  for (const r of roles) { const [key, sk] = lookOf(aid, A, r); if (sk === 'man') add({ k: 'war', t: 'man', o: A[r], h: .016, lods: [.029, .052, .085], key }); else add({ k: 'war', t: sk, lods: [.029, .052, .085], key, dye: A.dye }); }
  return J;
}
async function muster(jobs, say) {
  if (!jobs.length) return; await sculptAll(jobs.map(j => { const { dye, ...q } = j; return q; }), (j, r, p) => {
    const L = j.full ? [r, ...r.lods, r.lods[1]] : [r, ...r.lods], dye = jobs.find(q => q.key === j.key).dye; if (dye) for (const q of L) for (let i = 0; i < q.C.length; i += 3) q.C.set(dye([q.C[i], q.C[i + 1], q.C[i + 2]]), i); GEOS[j.key] = L.map(q => toGeo(q)); if (say) say(p);
  });
}
const armyShield = (A, st, lod) => { const s = STYLE[st].shield; if (!s) return null; const rd = A.shape === 'round', w = rd ? .3 : A.shape === 'kite' ? .27 : .25, h = rd ? .3 : A.shape === 'kite' ? .5 : .43; return gear(`s-${A.arms}-${lod}`, () => shieldGeo(A.arms, A.shape, w, h, rd ? .075 : A.shape === 'kite' ? .06 : 0, [58, 34, 15][lod])); };

/* ---------- a body on the field: skeleton, three levels of detail, arms ---------- */
const CROWD = { free: {}, all: [], take(key, make) { const L = this.free[key] || (this.free[key] = []); let b = L.pop(); if (!b) { b = make(); b.key = key; this.all.push(b); } return b; }, give(b) { b.show(-1); this.free[b.key].push(b); }, wipe() { const W = GFX.worlds[INK].g; for (const b of this.all) { b.parts.forEach(m => W.remove(m)); b.rig.sk.dispose(); } this.all.length = 0; this.free = {}; } };
function makeBody(aid, role) {
  const A = ARMIES[aid], hero = role === 'hero', st = hero ? aid : styleOf(A, role), [gk, sk] = hero ? [aid, aid] : lookOf(aid, A, role), S = STYLE[st];
  return CROWD.take(`${gk}|${st}|${A.arms}|${hero ? 1 : 0}`, () => {
    const rig = new WRig(sk, 0, S), look = { rim: 0, id: Math.random(), flash: 0, dis: 0 }, W = { rim: 0, id: Math.random(), dis: 0 }, G = GEOS[gk], sk0 = G.map(g => GFX.mesh(INK, g, look, { skin: rig.sk })), wp = GFX.mesh(INK, gear('w-' + S.weapon, () => weaponGeo(S.weapon)), W), of = S.off ? GFX.mesh(INK, gear('w-' + S.off, () => weaponGeo(S.off)), W) : null;
    const own = hero && S.shield, sh = own ? [GFX.mesh(INK, gear('s-' + aid, () => shieldGeo(aid, ...S.shield)), W)] : S.shield ? [1, 2].map(l => GFX.mesh(INK, armyShield(A, st, l), W)) : [], bk = hero && S.back ? GFX.mesh(INK, gear('b-' + aid, () => shieldGeo(aid, ...S.back)), W) : null;
    if (S.shield) { const rd = A.shape === 'round'; rig.carry(gk, ...(own ? S.shield : [A.shape, rd ? .3 : A.shape === 'kite' ? .27 : .25, rd ? .3 : A.shape === 'kite' ? .5 : .43])); }
    return { gk, rig, st: look, wst: W, sk: sk0, wp, of, sh, bk, style: st, parts: [...sk0, wp, ...(of ? [of] : []), ...sh, ...(bk ? [bk] : [])], lod: -2, armed: 1, shield: 1, nock: 1,
      show(l) { // -1 hides
        const key = l * 16 + this.armed * 4 + this.shield * 2 + this.nock; if (key === this.vis) return; this.vis = key; this.lod = l; const n = this.sk.length; this.sk.forEach((m, i) => { m.visible = l >= 0 && i === Math.min(l, n - 1); m.layers[l < 2 ? 'enable' : 'disable'](1); }); this.wp.visible = l >= 0 && !!this.armed && (this.style !== 'bow' || !!this.nock); if (this.of) this.of.visible = l >= 0; this.sh.forEach((m, i) => { m.visible = l >= 0 && !!this.shield && (this.sh.length < 2 || i === (l > 1 ? 1 : 0)); }); if (this.bk) this.bk.visible = l >= 0; },
      arms() { const set = (o, m) => { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; }; if (this.wp.visible) set(this.wp, this.rig.m1); if (this.of) set(this.of, this.rig.m2); for (const m of this.sh) if (m.visible) set(m, this.rig.m2); if (this.bk) set(this.bk, this.rig.m3); } };
  });
}

/* ---------- formations ---------- */
// Places are written from the leader: x to his right, z behind him. Slot 0 is the leader when there is one.
const SHAPES = {
  wall(n) { const f = Math.min(n, n < 6 ? n : Math.ceil(n * .58)), P = []; for (let i = 0; i < f; i++) P.push([(i % 2 ? 1 : -1) * Math.ceil(i / 2) * .8, 0]); for (let i = f, k = 0; i < n; i++, k++) P.push([(k % 2 ? 1 : -1) * (1.2 + (k >> 1) * .8), 1.15]); return P; },
  wedge(n) { const P = [[0, 0]]; let r = 1; while (P.length < n) { for (const s of [-1, 1]) if (P.length < n) P.push([s * r * .78, r * .95]); if (r > 2) for (const s of [-1, 1]) if (P.length < n) P.push([s * (r - 1.6) * .78, r * .95 + .3]); r++; } return P; },
  // at will the men walk on both sides of whoever leads, never between him and the eye
  loose(n) { const P = [[0, 0]]; for (let i = 1; i < n; i++) { const k = (i - 1) >> 1; P.push([(i % 2 ? 1 : -1) * (2.1 + k * 1.15), [-.5, -1.7, .3, -1, 1][k % 5]]); } return P; },
  file(n) { const P = [[0, 0]]; for (let i = 1; i < n; i++) { const k = (i - 1) >> 1; P.push([(i % 2 ? 1 : -1) * 1.5, [-1.5, .2, -3, 5.4, 6.8][k % 5]]); } return P; },
  line(n) { return [...Array(n)].map((_, i) => [(i - (n - 1) / 2) * 1.7, (i % 2) * .9]); },
  ring(n) { return [...Array(n)].map((_, i) => { const a = i / n * TAU; return [Math.sin(a) * 6.6, Math.cos(a) * 6.6]; }); }
};
SHAPES.mob = n => [...Array(n)].map((_, i) => { const a = i * 2.4, r = 1 + Math.sqrt(i) * .9; return [Math.sin(a) * r, Math.cos(a) * r]; });
