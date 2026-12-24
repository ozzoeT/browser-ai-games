'use strict';
// Fire for every world: one pool of flames, drawn as brushed ink, plasma, comic panels, blocks or paint.
// Also: scorched ground, refracting shock waves, heat haze and impact frames (all in the final pass, see POST in gfx.js).
const BZVERT = `
${GL_COMMON}
attribute vec4 iA, iB, iC; varying vec2 vQ; varying float vT, vS, vKi, vAl, vH;
void main(){ // iA pos,size  iB velocity,age  iC seed,kind,alpha,rotation   kind: 0 puff, 1 tongue, 2 smoke, +4 cold
  vQ = position.xy; vT = iB.w; vS = iC.x; vH = step(3.5, iC.y); vKi = iC.y - 4. * vH; vAl = iC.z; if (iC.z < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float s = iA.w; vec4 v = viewMatrix * vec4(iA.xyz, 1.); vec2 q = vQ;
  if (vKi > .5 && vKi < 1.5) { vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; vec2 u = normalize(up.xy + 1e-4), r = vec2(u.y, -u.x); float h = q.y * .5 + .5; v.xy += r * (q.x * s * .62 + sin(uT * 7. + iC.x * 40. - h * 3.) * .16 * h * s) + u * (h * 1.9 - .22) * s; v.xy += (viewMatrix * vec4(iB.xyz, 0.)).xy * h * .12; }
  else { vec2 e = (viewMatrix * vec4(iB.xyz, 0.)).xy; float l = length(e);
#if WORLD == 3
    v.xy += q * s;
#else
    vec2 d = l > .3 ? e / l : vec2(cos(iC.w), sin(iC.w)); v.xy += d * q.y * s * (1. + min(l * .05, .7)) + vec2(-d.y, d.x) * q.x * s;
#endif
  }
  vAl *= smoothstep(s * .5 + .3, s * 1.2 + 1.2, -v.z); gl_Position = projectionMatrix * v;
}`;
const BZFRAG = `
${GL_COMMON}
varying vec2 vQ; varying float vT, vS, vKi, vAl, vH;
void main(){
  vec2 q = vQ; float t = vT;
#if WORLD == 3
  q = (floor(q * 5.) + .5) / 5.;
#endif
  float r = length(q), d, n; bool tg = vKi > .5 && vKi < 1.5;
  if (tg) { // a licking tongue: wide at the foot, torn at the tip
    float h = q.y * .5 + .5, sw = (n2(vec2(vS * 70., h * 1.3 - uT * 2.6)) - .5) * 1.5 * h, x = q.x - sw; n = n1(vec2(x * 3.4 + vS * 90., h * 3.2 - uT * 7. + vS * 50.)) * .65 + n2(vec2(x * 8. + vS * 30., h * 7. - uT * 14.)) * .35;
    float w = .74 * pow(max(0., 1. - h), .62) * smoothstep(-.06, .22, h); d = (w - abs(x)) * 1.15 + (n - .5) * (.35 + 1.1 * h) - h * .10 - smoothstep(.5, 1., t) * .75 - smoothstep(.14, .0, t) * .6;
  } else { vec2 c = q * (WORLD == 0 || WORLD == 2 ? 3.1 : 5.) + vS * 70.; vec2 wv = vec2(n1(c * .8 + uT * 2.), n2(c * .8 - uT * 2.)) - .5; n = fb(c + wv * 5. - vec2(0., t * 5.)); d = 1. - r * 1.12 + (n - .52) * 1.5 - t * t * .55; }
  float a = smoothstep(.02, .22, d), h = clamp(d * 1.25, 0., 1.) * (1. - t * .75); vec3 o = vec3(0.); float add = 0.;
  bool sm = vKi > 1.5; if (vAl < .02) discard; if (tg) h *= .82;
#if WORLD == 0
  float dry = n1(gl_FragCoord.xy * .35 + vS * 90.);
  if (sm) { a = smoothstep(.2, .7, d) * (1. - t); if (a < dry * .9 + .08) discard; o = vec3(.10) + .12 * n; }
  else { vec3 red = vec3(.76, .045, .02); if (vH > .5) red = vec3(.05); float k = h + (dry - .5) * .12; o = mix(red * .55, red, smoothstep(.2, .34, k)); o = mix(o, vec3(.03, .02, .025), smoothstep(.045, .02, abs(k - .33 - .06 * dry)) * step(.25, n)); o = mix(o, vec3(.95, .87, .72), smoothstep(.50, .58, k)); if (d < .07 || t + (dry - .5) * .5 > .93) discard; }
  gl_FragColor = vec4(o, .995); return;
#elif WORLD == 1
  if (sm) { a *= .10; o = vec3(.25, .08, .5); add = .8; }
  else { float fil = smoothstep(.10, .0, abs(n - .5)); vec3 c1 = vH > .5 ? vec3(.02, .5, 1.) : vec3(1., .05, .42), c2 = vH > .5 ? vec3(.3, 1., 1.) : vec3(1., .45, .08); o = mix(c1, c2, smoothstep(.35, .8, h)) * (.7 + h * 1.3) + vec3(.6, .9, 1.) * smoothstep(.75, 1., h) * .7 + c2 * fil * h * 1.2; a = smoothstep(.0, .6, d) * (1. - t) * (tg ? .5 : .15); add = .72; }
#elif WORLD == 2
  if (sm) { a = step(.18, d) * step(t, .8); o = d < .3 ? vec3(.02) : vec3(.36, .28, .48); if (a < .5 || t > .55 + .3 * n) discard; }
  else { float dt = length(fract(gl_FragCoord.xy / 6.) - .5); a = step(.05, d); vec3 k0 = vec3(.88, .05, .03), k1 = vec3(1., .40, .01), k2 = vec3(1., .80, .06), k3 = vec3(1., .98, .82); if (vH > .5) { k0 = vec3(.05, .12, .7); k1 = vec3(.05, .45, 1.); k2 = vec3(.3, .85, 1.); } o = h > .66 ? k3 : h > .44 ? k2 : h > .22 ? k1 : k0; if (h > .16 && h < .22 && dt < .34) o = k1; if (h > .38 && h < .44 && dt < .34) o = k2; if (a < .5) discard; }
  gl_FragColor = vec4(o, .995); return;
#elif WORLD == 3
  float st = floor(clamp(h * .8 + (h21(floor(vQ * 5.) + floor(vS * 77.)) - .4) * .42, 0., .99) * 6.) / 5.; a = step(.08, d) * step(h21(floor(vQ * 5.) + floor(vS * 99.)), 1.25 - t); if (a < .5) discard;
  if (sm) { o = vec3(.30, .29, .33) * (.8 + .4 * h21(floor(vQ * 5.))); a = .75; } else { o = st > .7 ? vec3(1.6, 1.5, .95) : st > .5 ? vec3(1.5, .95, .16) : st > .3 ? vec3(1.3, .45, .05) : vec3(.75, .12, .05); if (vH > .5) o = o.bgr; }
#else
  if (sm) { a = smoothstep(.1, .6, d) * .55; o = mix(vec3(.10, .10, .26), vec3(.32, .26, .40), n); }
  else { float sw = sin(r * 13. + atan(q.y, q.x) * 2. - uT * 9. + n * 7.) * .5 + .5; o = mix(vec3(.62, .06, .03), vec3(.98, .38, .03), smoothstep(.1, .35, h)); o = mix(o, vec3(1., .78, .14), smoothstep(.3, .6, h + sw * .16)); o = mix(o, vec3(1.15, 1.08, .72), smoothstep(.6, .85, h)); o = mix(o, vec3(.13, .16, .55), smoothstep(.17, .05, h) * .7); if (vH > .5) o = o.bgr; a = smoothstep(.04, .2, d) * smoothstep(1., .75, t); }
#endif
  a *= min(vAl, 1.); if (a < .012) discard; gl_FragColor = vec4(o * a, a * (1. - add));
}`;
// Burnt ground: soot that stays, cracks that glow and go out.
const SCFRAG = `
${GL_COMMON}
varying vec2 vQ; varying vec3 vI;
void main(){ float r = length(vQ), g = atan(vQ.y, vQ.x), sd = vI.x * 90., t = vI.y; vec2 q = vQ;
#if WORLD == 3
  q = (floor(q * 9.) + .5) / 9.; r = length(q);
#endif
  float e = r + (n1(vec2(g * 4. + sd, sd)) - .5) * .5 + (n2(q * 9. + sd) - .5) * .35, m = smoothstep(.95, .55, e) * smoothstep(1., .72, t); float cr = smoothstep(.07, .0, abs(fb(q * 4. + sd) - .47)) * smoothstep(.75, .3, r), hot = smoothstep(.62, .0, t);
  vec3 o = vec3(.02); float a = m * .8, add = 0.; vec3 fl = vec3(1., .32, .04);
#if WORLD == 0
  a = smoothstep(.25, .6, m + (n1(gl_FragCoord.xy * .4) - .5) * .5) * .8; o = mix(vec3(.035), vec3(.76, .045, .02), cr * hot);
#elif WORLD == 1
  o = vec3(1., .12, .5) * cr * hot * 3. + vec3(1., .3, .1) * hot * m * .3; a = m; add = .7;
#elif WORLD == 2
  a = step(.35, m); o = cr * hot > .3 ? vec3(1., .55, .05) : vec3(.10, .05, .16); if (m < .5 && a > .5) o = vec3(.02);
#elif WORLD == 3
  a = step(.4, m) * .85; o = mix(vec3(.10, .08, .07) * (.7 + .6 * h21(floor(vQ * 9.))), fl * 1.8, step(.75, h21(floor(vQ * 9.) + 7.)) * hot);
#else
  o = mix(vec3(.12, .06, .10), fl, cr * hot); a = m * .75;
#endif
  if (a < .02) discard; gl_FragColor = vec4(o * a, a * (1. - add)); }`;
const BLAZE = {
  N: 420, L: [], i: 0, zones: [], shk: [], imp: 0, impT: 0, heat: null, light: null,
  init() {
    if (GAME.lowfx) this.N = 240; const N = this.N, mk = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, pq = new THREE.PlaneGeometry(2, 2);
    const inst = at => { const g = new THREE.InstancedBufferGeometry(); g.index = pq.index; g.setAttribute('position', pq.attributes.position); for (const k in at) g.setAttribute(k, at[k]); g.instanceCount = 0; return g; };
    this.A = mk(N, 4); this.B = mk(N, 4); this.C = mk(N, 4); this.geo = inst({ iA: this.A, iB: this.B, iC: this.C }); for (let i = 0; i < N; i++) this.L.push({ on: 0, p: V3(), v: V3(), sd: Math.random() }); this.ord = this.L.slice();
    this.SN = 26; this.D = mk(this.SN, 4); this.E = mk(this.SN, 3); this.sg = inst({ iA: this.D, iB: this.E }); this.sg.instanceCount = this.SN; this.si = 0; this.S = [...Array(this.SN)].map(() => ({ t: 9, m: 1, x: 0, z: 0, r: 0, sd: Math.random() }));
    const bl = { transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    GFX.worlds.forEach((W, w) => {
      const add = (g, vs, fs, d, o, x) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, defines: Object.assign(VD(w), d) }, bl, x))); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = o; W.g.add(m); return m; };
      add(this.geo, BZVERT, BZFRAG, {}, 8, w === COMIC || w === INK ? { blending: THREE.NoBlending } : {}); // solid fire, with its own id: the pen outlines it
      add(this.sg, 'attribute vec4 iA; attribute vec3 iB; varying vec2 vQ; varying vec3 vI; void main(){ vQ = position.xy; vI = iB; float s = iA.z * step(iB.y, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + position.x * s, .025 + iA.w, iA.y + position.y * s, 1.); }', SCFRAG, {}, 2, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    });
  },
  // o: v velocity, s size, s1 end size, life, k kind, drag, g lift, cold, a alpha
  add(p, o = {}) { let q; for (let j = 0; j < 6; j++) { q = this.L[this.i = (this.i + 1) % this.N]; if (!q.on) break; } q.on = 1; q.p.copy(p); if (o.v) q.v.copy(o.v); else q.v.set(0, 0, 0); q.k = (o.k || 0) + (o.cold ? 4 : 0); q.t = 0; q.m = o.life || .5; q.s = o.s || .3; q.s1 = o.s1 === undefined ? q.s : o.s1; q.drag = o.drag || 0; q.g = o.g || 0; q.a = o.a || 1; q.rot = Math.random() * 6.3; q.floor = o.floor; q.fol = o.fol; return q; },
  // A continuous stream: call every step while it burns.
  jet(p, dir, dt, sp = 17, w = 1) {
    this.acc = (this.acc || 0) + dt * (GAME.lowfx ? 75 : 135); while (this.acc > 1) { this.acc--; const j = () => (Math.random() - .5), v = V3().copy(dir).multiplyScalar(sp * (.85 + Math.random() * .3)).add(V3(j(), j(), j()).multiplyScalar(sp * .16 * w)); this.add(V3().copy(p).addScaledVector(dir, Math.random() * .5), { v, s: .22 * w, s1: (1.15 + Math.random() * .55) * w, life: .62 + Math.random() * .22, drag: .9, floor: 1 }); if (Math.random() < (GAME.w === COMIC || GAME.w === VOX ? .04 : .10)) this.add(V3().copy(p).addScaledVector(dir, 5 + Math.random() * 5), { v: V3(j() * 2, 2.5, j() * 2), k: 2, s: .7, s1: 2, life: 1.2, a: .8, drag: 1 }); if (Math.random() < .35) FX.spawn(0, p, { v: v.multiplyScalar(1.15), c: FIREC(), s: .06, s1: 0, life: .5 + Math.random() * .5, g: 5, drag: .8, floor: 1 }); }
  },
  burst(p, big = 1, cold) {
    const n = (9 + 11 * big) * (GAME.lowfx ? .6 : 1) | 0; for (let i = 0; i < n; i++) { const v = V3(Math.random() - .5, Math.random() * .7, Math.random() - .5).normalize().multiplyScalar((2 + Math.random() * 5) * (.5 + big * .5)); this.add(p, { v, s: .3 * big, s1: (.6 + Math.random() * .6) * big, life: .32 + Math.random() * .3, drag: 3.4, g: 3, cold, floor: 1 }); }
    for (let i = 0; i < 4 * big; i++) this.add(p, { v: V3((Math.random() - .5) * 3, 2 + Math.random() * 2, (Math.random() - .5) * 3), k: 2, s: .4 * big, s1: 1.3 * big, life: .8 + Math.random() * .5, drag: 1.5, a: .7 });
    for (let i = 0; i < 12 * big; i++) FX.spawn(0, p, { v: V3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(4 + Math.random() * 7), c: FIREC(cold), s: .07 + Math.random() * .05, s1: 0, life: .4 + Math.random() * .6, g: 9, drag: 1, floor: 1 });
  },
  scorch(x, z, r, life = 7) { const s = this.S[this.si = (this.si + 1) % this.SN]; s.t = 0; s.m = life; s.x = x; s.z = z; s.r = r; },
  // Ground that keeps burning. The game decides whom it hurts.
  zone(x, z, r, life = 3.5, o = {}) { const q = Object.assign({ x, z, r, t: 0, m: life, e: 0 }, o); this.zones.push(q); if (this.zones.length > 16) this.zones.shift(); this.scorch(x, z, r * 1.25, life + 4); return q; },
  // Flames along a moving line: a burning blade, a tail, a pair of fists.
  lick(a, b, dt, o = {}) { const n = (o.n || 40) * dt * (GAME.lowfx ? .5 : 1); let k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); while (k-- > 0) this.add(V3().lerpVectors(a, b, Math.random()), { k: 1, s: (o.s || .16) * (.6 + Math.random() * .8), life: .22 + Math.random() * .2, v: V3(0, .7, 0), cold: o.cold, a: o.a }); },
  shock(p, s = 1) { if (calm) return; this.shk.unshift({ p: p.clone(), t: 0, s }); if (this.shk.length > 3) this.shk.pop(); },
  // Two frames in pure black and white. Never more than two in a second.
  impact(p, t = .075) { if (calm || GAME.time - this.impT < .7 && GAME.time > this.impT) return; this.impT = GAME.time; this.imp = t; this.impP = p.clone(); },
  update(dt, still) {
    for (const z of this.zones) { z.t += dt; const k = z.t < z.m - .6 ? 1 : .3; z.e += dt * z.r * z.r * (GAME.lowfx ? 7 : 13) * k; while (z.e > 1) { z.e--; const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * z.r * .85; this.add(V3(z.x + Math.cos(a) * q, .02, z.z + Math.sin(a) * q), { k: 1, s: (.34 + Math.random() * .4) * (1.15 - q / z.r * .5), life: .4 + Math.random() * .35, cold: z.cold }); if (Math.random() < .16) FX.spawn(0, V3(z.x + Math.cos(a) * q, .4, z.z + Math.sin(a) * q), { v: V3((Math.random() - .5), 2 + Math.random() * 2, (Math.random() - .5)), c: FIREC(z.cold), s: .04, s1: 0, life: .9, g: -1, drag: .5 }); } } this.zones = this.zones.filter(z => z.t < z.m);
    let n = 0; const A = this.A.array, B = this.B.array, C = this.C.array; for (const q of this.L) if (q.on) { q.t += dt / q.m; if (q.t >= 1) { q.on = 0; continue; } if (q.drag) q.v.multiplyScalar(Math.exp(-dt * q.drag)); q.v.y += q.g * dt; q.p.addScaledVector(q.v, dt); if (q.floor && q.p.y < .25) { q.p.y = .25; if (q.v.y < 0) { const h = Math.hypot(q.v.x, q.v.z) || 1, k = 1 + Math.min(.6, -q.v.y / h * .4); q.v.x *= k * .8; q.v.z *= k * .8; q.v.y = .6; } } n++; }
    // oldest first, so that the white heart of the fire always ends on top
    const O = this.ord; O.sort((a, b) => (b.on - a.on) || ((b.k & 3) === 2) - ((a.k & 3) === 2) || (b.t - a.t)); for (let i = 0; i < n; i++) { const q = O[i], j = i * 4, e = 1 - Math.pow(1 - q.t, 2); A[j] = q.p.x; A[j + 1] = q.p.y; A[j + 2] = q.p.z; A[j + 3] = q.s + (q.s1 - q.s) * e; B[j] = q.v.x; B[j + 1] = q.v.y; B[j + 2] = q.v.z; B[j + 3] = q.t; C[j] = q.sd; C[j + 1] = q.k; C[j + 2] = q.a; C[j + 3] = q.rot; }
    this.geo.instanceCount = n; for (const a of [this.A, this.B, this.C]) { a.needsUpdate = true; a.updateRange.count = n * 4; }
    const D = this.D.array, E = this.E.array; this.S.forEach((s, i) => { s.t += dt / s.m; D[i * 4] = s.x; D[i * 4 + 1] = s.z; D[i * 4 + 2] = s.r; D[i * 4 + 3] = i * .0004; E[i * 3] = s.sd; E[i * 3 + 1] = s.t; }); this.D.needsUpdate = this.E.needsUpdate = true;
    // one steady light for the fire that matters most
    const l = this.light, c = U.uPc.value[3]; if (l) { const k = l.k * (.8 + .2 * Math.sin(U.uT.value * 31) * Math.sin(U.uT.value * 17)); U.uPt.value[3].set(l.p.x, l.p.y, l.p.z, l.r); const f = l.c || [[.5, .16, .10], [1.1, .3, .35], [1, .5, .08], [1, .5, .12], [1, .55, .14]][GAME.w]; c.set(f[0], f[1], f[2]).multiplyScalar(k); this.light = null; } else if (this.zones.length) { const z = this.zones[this.zones.length - 1]; U.uPt.value[3].set(z.x, .8, z.z, z.r * 3 + 2); const k = Math.min(1, (z.m - z.t) * 2) * (.6 + .15 * Math.sin(U.uT.value * 23)); c.set(1, .45, .12).multiplyScalar(k * (GAME.w === INK ? .4 : .8)); } else c.multiplyScalar(Math.exp(-dt * 9));
  },
  // Screen-space part, once per drawn frame (real time).
  screen(dt, off) {
    const P = GFX.P, K = P.uShk.value, asp = innerWidth / innerHeight, pr = (p, o) => { _p.copy(p).project(GFX.cam); o.x = _p.x * .5 + .5; o.y = _p.y * .5 + .5; return _p.z < 1; };
    this.shk.forEach(s => s.t += dt); this.shk = this.shk.filter(s => s.t < .5); for (let i = 0; i < 3; i++) { const s = this.shk[i]; if (!s || off) { K[i].set(0, 0, 0, 0); continue; } const f = pr(s.p, K[i]), d = 5 / Math.max(2, s.p.distanceTo(GFX.cam.position)); K[i].z = (.02 + 1.15 * (1 - Math.pow(1 - s.t / .5, 2.4))) * .42 * d * (.6 + .4 * s.s); K[i].w = f ? .032 * s.s * d * Math.pow(1 - s.t / .5, 1.4) : 0; }
    const h = this.heat, H = P.uHaze.value; if (h && !off && !calm) { pr(h.p, H); H.z = h.r; H.w += (h.k - H.w) * Math.min(1, dt * 8); this.heat = null; } else H.w *= Math.exp(-dt * 6);
    if (this.imp > 0 && !off) { this.imp -= dt; pr(this.impP, P.uImC.value); P.uImp.value = 1; } else P.uImp.value = 0;
  },
  clear() { this.L.forEach(q => q.on = 0); this.zones.length = 0; this.S.forEach(s => s.t = 9); this.shk.length = 0; this.imp = 0; this.light = this.heat = null; if (this.geo) this.geo.instanceCount = 0; }
};
const FIREC = cold => { const k = Math.random(), w = GAME.w; if (cold) return k < .5 ? [.2, .7, 1] : [.8, .95, 1]; if (w === INK) return k < .6 ? [.76, .045, .02] : [.04, .03, .03]; if (w === NEON) return k < .5 ? [1, .1, .45] : [1, .6, .2]; return k < .4 ? [1, .3, .04] : k < .8 ? [1, .62, .08] : [1, .95, .7]; };
