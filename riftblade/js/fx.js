'use strict';
// Effects: one instanced pool simulated once and drawn five different ways, plus blade ribbons, ambient life and hit lettering.
const FXK = { SPARK: 0, PUFF: 1, STAR: 2, RING: 3, TELE: 4, LANE: 5, ORB: 6, HALO: 7, BOLT: 8, ARC: 9 };
const FX_BLEND = w => w === OIL ? { blending: THREE.NormalBlending } : { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: w === NEON ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const FXVERT = `
attribute vec4 iA, iB, iC, iK; varying vec2 vQ; varying vec4 vC, vK; varying float vP; varying vec3 vNn;
mat2 ro(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main(){
  vC = iC; vK = iK; vP = iB.w; float k = iK.x; vec3 w = iA.xyz; float s = iA.w; vNn = vec3(0., 1., 0.); vec4 v;
#ifdef CUBES
  if (k > 1.5 || iC.a < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = position * s * (k > .5 ? .42 : 1.); float a = iK.z * 9. + iK.y; p.xz = ro(a) * p.xz; p.xy = ro(a * .7) * p.xy; vec3 n = normal; n.xz = ro(a) * n.xz; n.xy = ro(a * .7) * n.xy; vNn = n; v = viewMatrix * vec4(w + p, 1.); vQ = uv;
#else
  if (iC.a < .005 || (HIDE > .5 && k < 1.5)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 q = position.xy; vQ = q;
  if (k > 2.5 && k < 5.5) { vec3 p = vec3(q.x, 0., q.y) * s; if (k > 4.5) p.x *= iK.w; p.xz = ro(-iK.y) * p.xz; v = viewMatrix * vec4(w + p, 1.); }
  else if (k > 8.5) { float c = cos(iK.y), n = sin(iK.y); vec3 p = vec3(c, 0., -n) * q.x * s + vec3(n * .35, .62, c * .35) * q.y * s * .8; v = viewMatrix * vec4(w + p, 1.); }
  else if (k > 7.5) { vec3 a = (viewMatrix * vec4(w, 1.)).xyz, b = (viewMatrix * vec4(iB.xyz, 1.)).xyz; vec2 d = normalize(b.xy - a.xy + 1e-5); v = vec4(mix(a, b, q.y * .5 + .5) + vec3(-d.y, d.x, 0.) * q.x * s, 1.); }
  else { v = viewMatrix * vec4(w, 1.); vec2 e = (viewMatrix * vec4(iB.xyz, 0.)).xy; float l = length(e); if (k < .5 && l > .01) { vec2 d = e / l; v.xy += d * q.y * (s + l * .045) + vec2(-d.y, d.x) * q.x * s * .42; } else v.xy += ro(iK.y) * q * s;
#if WORLD == 2
  if (k > 1.5 && k < 2.5) v.xyz += normalize(v.xyz) * 1.5; // the burst sits behind the fighters
#endif
  }
#endif
  if ((k > .5 && k < 2.5) || (k > 6.5 && k < 7.5)) vC.a *= smoothstep(s * .8 + .4, s * 1.6 + 1.4, -v.z);
  gl_Position = projectionMatrix * v;
}`;
const FXFRAG = `
${GL_COMMON}
varying vec2 vQ; varying vec4 vC, vK; varying float vP; varying vec3 vNn;
float hx(vec2 p){ p = abs(p); return max(p.x * .866 + p.y * .5, p.y); }
void main(){
  vec3 c = vC.rgb; float a = vC.a, k = vK.x, r = length(vQ), g = atan(vQ.y, vQ.x), sd = vK.z;
#ifdef CUBES
  float l = .55 + .6 * max(0., dot(normalize(vNn), uSun)); gl_FragColor = vec4(k > .5 && k < 1.5 ? mix(c, vec3(.92), .35) * l : c * l * 1.25, a); if (a < h21(floor(gl_FragCoord.xy * .5)) ) discard; return;
#endif
  float m = 0.; vec3 o = c;
  if (k > 8.5) { // crescent wave, leading edge up
    vec2 q = vQ * vec2(1., 1.); float r2 = length(q - vec2(0., -.62)) / 1.05, th = 1. - smoothstep(.0, 1., abs(q.x)); float n = n1(vec2(g * 16., r * 7. - uT * 9.)), y = (length(q + vec2(0., .1)) - .92); m = smoothstep(.03, -.05, y) * smoothstep(.94, 1.06, r2 + (n - .5) * .22) * smoothstep(1., .82, abs(q.x)); float ed = smoothstep(-.20, -.04, y);
#if WORLD == 1
    o = c * 1.5 + ed * 1.4;
#elif WORLD == 0
    o = mix(vec3(.02), c, ed); m *= step(.18, n);
#else
    o = mix(c, vec3(1.), ed * .8);
#endif
  } else if (k > 7.5) { float j = (n1(vec2(vQ.y * 9. + sd * 50., uT * 60.)) - .5) * 1.1; float d = abs(vQ.x - j); m = smoothstep(.16, .05, d); 
#if WORLD == 1
    m += .35 * smoothstep(1., .0, d); o = c * 2. + smoothstep(.09, .0, d) * 2.;
#elif WORLD == 2
    m = step(d, .3); o = d < .16 ? vec3(1., .95, .4) : vec3(.02);
#else
    m = smoothstep(.3, .1, d);
#endif
  } else if (k > 5.5 && k < 6.5) { // orb
#if WORLD == 0
    float n = n2(vQ * 9. + sd * 90. + uT) ; m = smoothstep(.95, .55, r + (n - .5) * .5); o = mix(vec3(.02), c, smoothstep(.55, .2, r));
#elif WORLD == 1
    m = exp(-r * r * 5.) * .9 + smoothstep(.42, .3, r); o = c * 2.2 + smoothstep(.36, .1, r) * 2.;
#elif WORLD == 2
    float sp = abs(fract(g / 6.2832 * 13. + sd) - .5) * 2., st = r / (.62 + .36 * sp * (.7 + .3 * sin(floor(g / 6.2832 * 13. + sd) * 5.))); m = step(st, 1.); o = st > .91 ? vec3(.02, .01, .04) : st > .68 ? vec3(.93, .06, .04) : st > .4 ? vec3(1., .66, .02) : vec3(1., .96, .72); if (st > .4 && st < .68 && length(fract(gl_FragCoord.xy / 6.) - .5) < (st - .4) * 1.9) o = vec3(.93, .06, .04);
#elif WORLD == 3
    vec2 p = floor(vQ * 5. + .5) / 5.; float q = max(abs(p.x), abs(p.y)) + min(abs(p.x), abs(p.y)) * .5; m = step(q, .9); o = c * (q < .45 ? 2.2 : 1.1) + (q < .3 ? 1. : 0.);
#else
    float sw = sin(r * 22. - g * 2. - uT * 7.) * .5 + .5; m = smoothstep(1., .75, r + sw * .18); o = mix(c * .8, vec3(1., .9, .45), sw * smoothstep(.95, .1, r));
#endif
  } else if (k > 2.5 && k < 3.5 || k > 6.5) { // shock ring, flat or facing
    float t = vK.w, q = (r - (1. - t)) / t;
#if WORLD == 0
    float dry = n1(vec2(g * 14. + sd * 99., q * 5.)); m = smoothstep(1., .75, abs(q * 2. - 1.)) * smoothstep(1. - a, 1.25 - a, dry + .2); o = c * .4; a = min(1., a * 1.6);
#elif WORLD == 1
    m = exp(-pow(abs(r - (1. - t * .5)) / t * 5., 1.4)); o = c * 1.3;
#elif WORLD == 2
    float z = 1. - t * .5 + .1 * sin(g * 14.) * (1. - t); m = step(abs(r - z), t * .5); o = abs(r - z) > t * .33 ? vec3(.02) : mix(c, vec3(1.), .4); a = step(.12, a);
#elif WORLD == 3
    float s2 = 24.; float gg = floor(g / 6.2832 * s2); m = step(abs(r - (1. - t * .5) + .04 * mod(gg, 2.)), t * .5) * step(.12, fract(g / 6.2832 * s2)); o = c * 1.3; a = step(h11(gg + sd), a * 1.4);
#else
    float br = n1(vec2(g * 5. + r * 20., r * 60.)); m = smoothstep(1., .3, abs(q * 2. - 1.)) * smoothstep(.2, .6, br + a * .5); o = c * (.7 + .8 * br);
#endif
  } else if (k > 3.5) { // telegraphs: circle or lane, filling up to the strike
    float edge, fill; if (k < 4.5) { edge = smoothstep(.90, .94, r) * step(r, 1.); fill = step(r, vP) * .5 + .16 * step(r, 1.); } else { vec2 q = abs(vQ); edge = smoothstep(.93, .96, q.x) + step(.992, q.y); fill = .16 + .5 * step(vQ.y * .5 + .5, vP); fill += .3 * step(.5, fract(vQ.y * 9. - uT * 3. + abs(vQ.x) * .5)) ; }
    o = vec3(.95, .06, .03);
#if WORLD == 0
    float n = n1(gl_FragCoord.xy * .3) * .5 + n2(vQ * 60.) * .5; fill *= .3 + n * .8; m = max(edge * step(.25, n), fill * .6);
#elif WORLD == 1
    o = vec3(1., .05, .25) * 1.8; m = max(edge, fill * .7);
#elif WORLD == 2
    m = max(edge, step(length(fract(gl_FragCoord.xy / 8.) - .5), sqrt(fill) * .75)); 
#else
    m = max(edge, fill);
#endif
  } else if (k > 1.5) { // star burst
    float n = 5. + floor(sd * 4.), z = .45 + .5 * abs(fract(g / 6.2832 * n) * 2. - 1.); 
#if WORLD == 0
    float sp = n1(vec2(g * 9. + sd * 90., 3.)) ; m = smoothstep(.05, -.08, r - .25 - .7 * sp * sp); o = c;
#elif WORLD == 1
    m = exp(-r * 4.) + .7 * exp(-abs(vQ.x) * 22.) * smoothstep(1., .1, abs(vQ.y)) + .7 * exp(-abs(vQ.y) * 22.) * smoothstep(1., .1, abs(vQ.x)); o = c * 1.1 + exp(-r * 10.) * 1.2;
#elif WORLD == 3
    vec2 p = floor(vQ * 7. + .5) / 7.; float q = abs(p.x) + abs(p.y), b = max(abs(p.x), abs(p.y)); m = step(min(q, b + min(abs(p.x), abs(p.y)) * 2.2), .95) * step(b, .9); o = q < .4 ? vec3(1.3) : c * (q < .7 ? 1.4 : .9); a = step(.1, a);
#elif WORLD == 2
    m = step(r, z); o = r > z - .13 ? vec3(.02) : r > z - .27 ? c : r > z - .5 ? vec3(1., .2, .04) : vec3(1., .93, .6); a = step(.08, a);
#else
    float p = pow(abs(vQ.x), .6) + pow(abs(vQ.y), .6); m = smoothstep(1.05, .75, p + .3 * n1(vQ * 30. + sd * 50.)); o = mix(c, vec3(1., .95, .6), smoothstep(.8, .2, p));
#endif
  } else if (k > .5) { // puff
#if WORLD == 0
    m = smoothstep(.62, .3, r + (fb(vQ * 5. + sd * 90.) - .5) * 1.1) * .55; o = vec3(.12);
#elif WORLD == 1
    m = smoothstep(1., .0, r) * .22;
#elif WORLD == 2
    float z = .72 + .13 * sin(g * 6. + sd * 20.); m = step(r, z); o = r > z - .13 ? vec3(.02) : length(vQ - vec2(-.1, .14)) < z - .25 ? vec3(1.) : vec3(.72, .84, .95); a = step(.15, a);
#else
    float sw = sin(r * 14. + g * 2. + sd * 20.) * .5 + .5; m = smoothstep(.95, .5, r + .3 * n1(vQ * 14. + sd * 70.)) * .75; o = c * (.75 + .5 * sw);
#endif
  } else { // spark
#if WORLD == 0
    m = smoothstep(.85, .5, r + (n1(vQ * 6. + sd * 200.) - .5) * .9); o = c;
#elif WORLD == 1
    m = smoothstep(1., .0, r); m *= m; o = c * 2.6 + smoothstep(.4, .0, abs(vQ.x)) * m;
#elif WORLD == 2
    float z = hx(vQ); m = step(z, .8); o = z > .56 ? vec3(.02) : c; a = step(.08, a);
#else
    m = smoothstep(.95, .6, length(vQ * vec2(1., 1.)) + .35 * n1(vQ * vec2(26., 4.) + sd * 80.)); o = c * (.8 + .5 * n2(vQ * vec2(20., 3.) + sd * 40.));
#endif
  }
  a *= m; if (a < .01) discard; gl_FragColor = vec4(o, min(a, 1.));
}`;
const TRFRAG = `
${GL_COMMON}
varying vec2 vQ; varying vec3 vCc;
void main(){ // x: age 0 new .. 1 old; y: 0 hilt .. 1 tip
  float t = vQ.x, y = vQ.y; vec3 c = vCc, o; float a;
#if WORLD == 0
  float d = n1(vec2(y * 46., t * 5. + floor(uT * 3.))) * .7 + n1(vec2(y * 13., t * 3.)) * .3; a = smoothstep(t * .75 + .05, t * .75 + .3, d + .12) * smoothstep(0., .25, y); o = mix(vec3(.02), c, step(.86, y) * step(t, .5));
#elif WORLD == 1
  a = pow(y, 2.2) * (1. - t) * .75 + smoothstep(.9, .97, y) * (1. - t); o = c * (1. + 2.2 * smoothstep(.75, 1., y)) + smoothstep(.93, 1., y) * 1.5;
#elif WORLD == 2
  float w = 1. - t; float q = y; a = step(1. - w, q) * step(.02, w); o = q > .92 || q < 1. - w + .07 ? vec3(.02) : q > .62 ? vec3(1.) : c; if (q <= .62 && length(fract(gl_FragCoord.xy / 7.) - .5) > .42 * w + .2) o = vec3(1., .95, .6);
#elif WORLD == 3
  vec2 g = floor(vec2(t * 11., y * 7.)); float q = h21(g + 3.); a = step(t * 1.15 - .1, q) * step(.2, y); o = mix(c, vec3(1.), step(.7, q) * .7) * 1.2;
#else
  float s = n2(vec2(y * 26., t * 4.)), h = y * 3. + s; vec3 p = h < 1.2 ? vec3(.10, .22, .72) : h < 2.1 ? vec3(.95, .68, .10) : h < 3. ? vec3(.92, .28, .08) : vec3(.98, .92, .7); a = smoothstep(t * .8, t * .8 + .3, s * .7 + n1(vec2(y * 40., t * 2.)) * .4 + .1) * smoothstep(0., .15, y); o = p * (.8 + .5 * s);
#endif
  if (a < .02) discard; gl_FragColor = vec4(o, min(a, 1.));
}`;
const AMBVERT = `
${GL_COMMON.replace('uniform vec3 uEye, uSun;', 'uniform vec3 uEye, uSun;')}
attribute vec4 iS; varying vec2 vQ; varying float vR, vA;
void main(){
  vec3 s = iS.xyz, box = vec3(26., 11., 26.); float r = iS.w; vR = r; vQ = position.xy; vec3 v = vec3(.7, -.55 - .5 * r, .35);
#if WORLD == 1
  v = vec3(0., .5, 0.);
#elif WORLD == 3
  v = vec3(.4, .12, .1);
#elif WORLD == 4
  v = vec3(.5, .22 * sin(r * 40.), .15);
#endif
  
#ifdef FIELD
  vec3 c = vec3(uEye.x, 5.2, uEye.z);
#else
  vec3 c = vec3(uEye.x, 5.2, uEye.z - 9.);
#endif
   vec3 p = s * box + v * uT; p.x += sin(uT * (.6 + r) + r * 40.) * .7; p.y += sin(uT * (.9 + r * .5) + r * 70.) * .35; p = mod(p - c + box * .5, box) - box * .5 + c; vA = smoothstep(1.2, 3., distance(p, uEye)) * smoothstep(0., .5, p.y);
  float a = uT * (1. + 2. * r) + r * 30.; float z = .05 + .06 * r; vec2 q = vQ; 
#if WORLD == 0
  q.y *= .35 + .65 * abs(sin(a * 1.3)); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; z *= 1.3;
#elif WORLD == 1
  z *= .45;
#elif WORLD == 2
  q.x *= .3 + .7 * abs(cos(a * 1.7)); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
#elif WORLD == 3
  z *= .7;
#endif
  vec4 m = viewMatrix * vec4(p, 1.); m.xy += q * z; gl_Position = projectionMatrix * m;
}`;
const AMBFRAG = `
${GL_COMMON}
varying vec2 vQ; varying float vR, vA;
void main(){ float r = length(vQ), m = 1.; vec3 o; if (vA < .1) discard;
#if WORLD == 0
  vec2 q = vQ; m = step(length(q * vec2(1., 1.6)), .85 - .3 * max(0., q.x)); o = vR > .35 ? vec3(.72, .06, .03) : vec3(.06);
#ifdef VELLUM
  o = vR > .62 ? vec3(.80, .50, .035) : vec3(.10); m *= vR > .3 ? 1. : 0.;
#endif
#elif WORLD == 1
  m = smoothstep(1., 0., r) * (.5 + .5 * sin(uT * 3. + vR * 60.)); o = (vR > .5 ? vec3(.1, .8, 1.) : vec3(1., .15, .6)) * 2.;
#elif WORLD == 2
  if (vR > .55) discard; float e = max(abs(vQ.x), abs(vQ.y)); o = e > .72 ? vec3(.02) : vR > .4 ? vec3(1., .75, .1) : vR > .25 ? vec3(.9, .1, .08) : vR > .12 ? vec3(.1, .5, .9) : vec3(1.);
#elif WORLD == 3
  o = vR > .5 ? vec3(1., .95, .6) : vR > .25 ? vec3(.95, .55, .75) : vec3(1.); m = .9;
#else
  float p = .45 + .55 * sin(uT * (1. + vR * 2.) + vR * 80.); m = smoothstep(1., .1, r) * p; o = vec3(1.7, 1.3, .4);
#endif
  if (m < .05) discard; gl_FragColor = vec4(o, m); }`;

const FX = {
  N: 640, parts: [], fixed: [], shake: 0, texts: [],
  init(ov) {
    this.ov = ov; this.ctx = ov.getContext('2d'); const N = this.N, mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.A = mk(); this.B = mk(); this.C = mk(); this.K = mk(); const inst = g => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setAttribute('iA', this.A); q.setAttribute('iB', this.B); q.setAttribute('iC', this.C); q.setAttribute('iK', this.K); q.instanceCount = 0; return q; };
    this.quad = inst(new THREE.PlaneGeometry(2, 2)); this.cube = inst(new THREE.BoxGeometry(1.5, 1.5, 1.5));
    for (let i = 0; i < N; i++) this.parts.push({ on: 0, p: V3(), v: V3(), c: [1, 1, 1], life: 0, max: 1, s: 1, s1: 0, g: 0, drag: 0, k: 0, rot: 0, vr: 0, sd: Math.random(), w: 1, prog: 0, a: 1 }); this.next = 0;
    const mat = (w, vs, fs, d, x) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, defines: Object.assign(VD(w), d), uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide }, FX_BLEND(w), x));
    // blade ribbons (0 hero, 1.. spare)
    this.rib = [0, 1, 2].map(() => { const n = 40, g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(n * 6), 3), Q = new THREE.BufferAttribute(new Float32Array(n * 4), 2); P.setUsage(THREE.DynamicDrawUsage); Q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('uv', Q); const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); return { n, g, P, Q, pts: [], life: .16, c: V3(1, 1, 1) }; });
    const S = []; const r = rng(5); for (let i = 0; i < 150; i++) S.push(r(), r(), r(), r()); const ag = new THREE.InstancedBufferGeometry(), pq = new THREE.PlaneGeometry(2, 2); ag.index = pq.index; ag.setAttribute('position', pq.attributes.position); ag.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); ag.instanceCount = 150;
    for (let w = 0; w < 5; w++) {
      const G = GFX.worlds[w].g, add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = o; G.add(q); return q; };
      if (w === VOX) add(this.cube, new THREE.ShaderMaterial({ vertexShader: FXVERT, fragmentShader: FXFRAG, defines: { WORLD: w, CUBES: 1, HIDE: 0 }, uniforms: U }), 1);
      add(this.quad, mat(w, FXVERT, FXFRAG, { HIDE: w === VOX ? '1.' : '0.' }), 5);
      this.rib.forEach((b, i) => { const u = Object.assign({ uC: { value: b.c } }, U); add(b.g, mat(w, 'attribute vec3 aCol; uniform vec3 uC; varying vec2 vQ; varying vec3 vCc; void main(){ vQ = uv; vCc = uC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', TRFRAG, {}, { uniforms: u }), 6); });
      add(ag, mat(w, AMBVERT, AMBFRAG, {}, w === OIL ? { blending: THREE.AdditiveBlending } : {}), 4);
    }
    BLAZE.init();
  },
  spawn(k, p, o = {}) {
    const q = this.parts[this.next = (this.next + 1) % this.N]; q.on = 1; q.k = k; q.p.copy(p); if (o.v) q.v.copy(o.v); else q.v.set(0, 0, 0); q.c = o.c || [1, 1, 1]; q.life = q.max = o.life || .5; q.s = o.s || .2; q.s1 = o.s1 === undefined ? q.s : o.s1; q.g = o.g || 0; q.drag = o.drag || 0; q.rot = o.rot || 0; q.vr = o.vr || 0; q.w = o.w || .3; q.prog = 0; q.a = o.a || 1; q.floor = o.floor; q.end = o.end; return q;
  },
  // Colours that make sense in every world: `e` is the accent of a given world.
  acc(w) { const a = GFX.worlds[w].acc; return [a.x, a.y, a.z]; },
  hit(p, dir, w, big = 1, cur = w) {
    const c = this.acc(w), n = (10 + 10 * big) * (GAME.lowfx || cur === COMIC ? .5 : 1) | 0, z = (cur === VOX ? .55 : 1) * (GAME.ultT > 0 ? .5 : 1), S = [[.03, .03, .035], [.7, .95, 1], [1, .75, .08], [.95, .95, .9], [1, .75, .2]][cur];
    for (let i = 0; i < n; i++) { const v = V3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().addScaledVector(dir, .9 + Math.random()).multiplyScalar((3 + Math.random() * 7) * (.7 + big * .3)); this.spawn(0, p, { v, c: i % 3 ? c : S, life: .3 + Math.random() * .45, s: (.07 + Math.random() * .1) * (cur === INK ? 1.7 : cur === COMIC ? 1.3 : cur === OIL ? 1.7 : 1), s1: 0, g: 12, drag: 2.2, vr: 6, floor: 1 }); }
    this.spawn(2, p, { c: cur === INK && !(GAME.ultT > 0) ? [.02, .02, .025] : c, life: cur === COMIC ? .26 : .16, s: (.75 + big * .45) * z * (cur === NEON ? .6 : 1) * (cur === COMIC ? 1.35 : 1), s1: (1.1 + big * .7) * z * (cur === COMIC ? 1.3 : 1), rot: Math.random() * 6 }); if (cur !== INK || big > 1.4) this.spawn(7, p, { c, life: .3, s: .3, s1: (1 + big * .6) * (GAME.ultT > 0 ? .5 : 1) * (cur === VOX ? .8 : 1), w: cur === VOX ? .2 : cur === INK ? .07 : .13 }); if (big > 1.4) BLAZE.shock(p, .35 + big * .2);
    if (big > 1) for (let i = 0; i < 5; i++) this.spawn(1, p, { v: V3((Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3), c, life: .5 + Math.random() * .3, s: .4, s1: 1, drag: 3, rot: Math.random() * 6 });
    this.flash(p, cur === INK ? c.map(v => v * .4) : cur === VOX ? c.map(v => v * .55) : cur === NEON ? c.map(v => v * .4) : c, 4 + big * 1.5);
  },
  dust(p, n = 4, s = .35, sp = 2) { const c = [[.2, .2, .2], [.1, .35, .5], [.9, .85, .8], [.35, .55, .2], [.62, .45, .18]][GAME.w]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3; this.spawn(1, V3(p.x + Math.cos(a) * .2, .15 + Math.random() * .1, p.z + Math.sin(a) * .2), { v: V3(Math.cos(a) * sp, .6 + Math.random() * .8, Math.sin(a) * sp), c, life: .35 + Math.random() * .3, s: s * .5, s1: s * 1.3, drag: 4, rot: a, vr: 1 }); } },
  ring(p, r, c, o = {}) { this.spawn(3, V3(p.x, .06, p.z), Object.assign({ c, life: .5, s: .4, s1: r, w: .3 }, o)); },
  slam(p, r, w) { const c = this.acc(w); this.ring(p, r, c, { life: .55 }); this.ring(p, r * .7, [1, 1, 1], { life: .4, w: .2 }); this.dust(p, 14, .7, 5); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; this.spawn(0, V3(p.x + Math.cos(a) * .6, .2, p.z + Math.sin(a) * .6), { v: V3(Math.cos(a) * 5, 4 + Math.random() * 4, Math.sin(a) * 5), c: i % 2 ? c : [.3, .25, .2], life: .7, s: .14, s1: .03, g: 16, vr: 5, floor: 1 }); } this.flash(V3(p.x, .8, p.z), c, 9); },
  bolt(a, b, c) { this.spawn(8, a, { v: b, c, life: .22, s: .45, s1: .3 }); },
  lights: [], flash(p, c, r = 6, t = .22) { const l = this.lights.length < 3 ? (this.lights.push({}), this.lights[this.lights.length - 1]) : this.lights.reduce((a, b) => a.t < b.t ? a : b); l.p = p.clone(); l.c = c; l.r = r; l.t = l.m = t; },
  trail(i, a, b) { const r = this.rib[i]; r.pts.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (r.pts.length > r.n) r.pts.pop(); },
  update(dt, rdt) {
    const A = this.A.array, B = this.B.array, C = this.C.array, K = this.K.array; let n = 0;
    for (const q of this.parts) { if (!q.on) continue; if (q.k !== 4 && q.k !== 5) q.life -= dt; if (q.life <= 0) { q.on = 0; continue; } const t = 1 - q.life / q.max, e = q.k === 3 || q.k === 7 ? 1 - Math.pow(1 - t, 3) : t;
      if (q.k !== 8) { if (q.drag) q.v.multiplyScalar(Math.exp(-dt * q.drag)); q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.floor && q.p.y < .06 && q.v.y < 0) { q.p.y = .06; q.v.y *= -.35; q.v.x *= .6; q.v.z *= .6; } } q.rot += q.vr * dt;
      const j = n * 4; A[j] = q.p.x; A[j + 1] = q.p.y; A[j + 2] = q.p.z; A[j + 3] = q.s + (q.s1 - q.s) * e; B[j] = q.v.x; B[j + 1] = q.v.y; B[j + 2] = q.v.z; B[j + 3] = q.prog; C[j] = q.c[0]; C[j + 1] = q.c[1]; C[j + 2] = q.c[2]; C[j + 3] = q.k > 3 && q.k < 7 ? q.a : q.a * Math.min(1, (1 - t) * (q.k === 1 ? 1.5 : 2.5)); K[j] = q.k; K[j + 1] = q.rot; K[j + 2] = q.sd; K[j + 3] = q.w; n++; }
    this.quad.instanceCount = this.cube.instanceCount = n; for (const a of [this.A, this.B, this.C, this.K]) { a.needsUpdate = true; a.updateRange.count = n * 4; }
    for (const r of this.rib) { for (const p of r.pts) p.t += dt; while (r.pts.length && r.pts[r.pts.length - 1].t > r.life) r.pts.pop(); const m = r.pts.length; r.g.setDrawRange(0, Math.max(0, m - 1) * 6); for (let i = 0; i < m; i++) { const p = r.pts[i]; r.P.setXYZ(i * 2, p.a.x, p.a.y, p.a.z); r.P.setXYZ(i * 2 + 1, p.b.x, p.b.y, p.b.z); const t = Math.min(1, p.t / r.life); r.Q.setXY(i * 2, t, 0); r.Q.setXY(i * 2 + 1, t, 1); } r.P.needsUpdate = r.Q.needsUpdate = true; }
    for (let i = 0; i < 3; i++) { const l = this.lights[i], c = U.uPc.value[i]; if (!l || l.t <= 0) { c.set(0, 0, 0); continue; } l.t -= dt; const k = Math.max(0, l.t / l.m); U.uPt.value[i].set(l.p.x, l.p.y, l.p.z, l.r); c.set(l.c[0], l.c[1], l.c[2]).multiplyScalar(k * 1.6); }
    this.shake = Math.max(0, this.shake - rdt * 2.6); BLAZE.update(dt);
  },
  clear() { this.parts.forEach(p => p.on = 0); this.rib.forEach(r => r.pts.length = 0); this.texts.length = 0; BLAZE.clear(); },
  text(s, p, o = {}) { if (o.big) this.texts = this.texts.filter(t => !t.big || Math.abs(t.p.x - p.x) > 2.2); if (this.texts.length > 26) this.texts.shift(); this.texts.push({ s, p: p.clone(), t: 0, m: o.life || .8, z: o.z || 26, c: o.c || '#fff', big: o.big, r: (Math.random() - .5) * (o.big ? .3 : .12), vx: (Math.random() - .5) * 60, w: GAME.w }); },
  FONT: ['"Yu Mincho","Hiragino Mincho ProN",Georgia,serif', '"Bahnschrift","DIN Condensed","Arial Narrow",sans-serif', '"Bangers","Impact","Arial Black",sans-serif', '"Courier New",monospace', '"Segoe Print","Bradley Hand","Comic Sans MS",cursive'],
  proj(p, o = {}) { _p.copy(p).project(GFX.cam); o.x = (_p.x * .5 + .5) * this.ov.width; o.y = (-_p.y * .5 + .5) * this.ov.height; o.f = _p.z < 1; return o; },
  draw(dt) {
    const c = this.ctx, o = {}, k = this.ov.height / 900 * (innerHeight > innerWidth ? .8 : 1); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += dt; if (t.t > t.m) { this.texts.splice(i, 1); continue; } this.proj(t.p, o); if (!o.f) continue; const q = t.t / t.m, pop = t.t < .09 ? .5 + t.t / .09 * .75 : 1.25 - Math.min(.25, (t.t - .09) * 2.5);
      c.save(); c.translate(o.x + t.vx * k * q, o.y - (t.big ? t.w === COMIC ? 150 : 24 : 62) * k * Math.sqrt(t.big && t.w === COMIC ? Math.min(1, q * 5) : q)); c.rotate(t.r); c.scale(pop, pop); c.globalAlpha = q > .7 ? (1 - q) / .3 : 1; const z = t.z * k; c.font = `${t.w === INK || t.w === OIL ? 700 : 900} ${z}px ${this.FONT[t.w]}`;
      if (t.big && t.w === COMIC) { const w = c.measureText(t.s).width * .5 + z * .5; c.beginPath(); for (let j = 0; j < 26; j++) { const a = j / 26 * 6.283, r = j % 2 ? .78 : 1.12 + (j % 4) * .06; c[j ? 'lineTo' : 'moveTo'](Math.cos(a) * w * r, Math.sin(a) * z * .95 * r); } c.closePath(); c.fillStyle = '#ffd21f'; c.fill(); c.lineWidth = z * .09; c.strokeStyle = '#120a18'; c.stroke(); c.fillStyle = '#ee2f24'; }
      else c.fillStyle = t.c; c.lineWidth = z * (t.w === NEON ? .1 : .2); c.strokeStyle = t.w === INK ? '#f1e8d2' : t.w === COMIC ? '#120a18' : t.w === OIL ? '#101d4a' : 'rgba(8,8,24,.85)'; if (t.w === NEON) { c.shadowColor = t.c; c.shadowBlur = z * .5; } if (t.w === INK && t.c === '#fff') c.fillStyle = '#15151a'; c.strokeText(t.s, 0, 0); c.fillText(t.s, 0, 0); c.restore(); }
  }
};
