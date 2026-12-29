'use strict';
// Five renderers in one: a surface shader and a full-screen style per world, composited through masks.
// VELLUM: the ink world as an illuminated manuscript (Vellum & Iron sets window.VELLUM before this file).
const VD = w => w === 0 && window.VELLUM ? window.FIELD ? { WORLD: w, VELLUM: 1, FIELD: 1 } : { WORLD: w, VELLUM: 1 } : { WORLD: w };
const WNAME = ['INK', 'NEON', 'COMIC', 'VOXEL', 'OIL'];
const ACC = ['#e6392f', '#19e3ff', '#ffd21f', '#6be35f', '#ffb52e'];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = h => { const c = hex(h); return V3(c[0], c[1], c[2]); };

const NOISE = (() => {
  const r = rng(7), d = new Uint8Array(256 * 256 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  const t = new THREE.DataTexture(d, 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const U = {
  uT: { value: 0 }, tN: { value: NOISE }, uSun: { value: V3() }, uEye: { value: V3() }, uRes: { value: new THREE.Vector2(1, 1) },
  tSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uPt: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uPc: { value: [0, 1, 2, 3].map(() => V3()) },
  tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uAccW: { value: V3(1, 1, 1) }, uBeat: { value: 0 }
};
const GL_COMMON = `
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform float uT, uBeat; uniform sampler2D tN; uniform vec2 uRes; uniform vec3 uEye, uSun;
float n1(vec2 p){ return texture2D(tN, p / 256.).x; }
float n2(vec2 p){ return texture2D(tN, p / 256.).y; }
float fb(vec2 p){ return n1(p) * .55 + n2(p * 2.13 + 7.) * .28 + n1(p * 4.31 + 3.) * .17; }
float h11(float p){ return fract(sin(p * 127.1) * 43758.55); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.55); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;
const FOG = [[0xe9dfcb, .013], [0x1c0f3a, .014], [0x9fe0f2, .006], [0xa9dcf5, .009], [0x3c5a94, .009]];
const SUN = [V3(.35, .8, .5), V3(-.4, .75, .35), V3(-.5, .75, .5), V3(.55, .7, .45), V3(.45, .6, .4)].map(v => v.normalize());

const VERT = `
attribute vec3 aCol; attribute vec4 aFx; attribute float aSw;
varying vec3 vC, vN, vW; varying vec4 vF; uniform float uT, uGrow;
#ifdef VELLUM
varying vec3 vR, vRn;
#endif
#include <common>
#include <skinning_pars_vertex>
void main(){
  vC = aCol; vF = aFx; vec3 objectNormal = normal;
#ifdef VELLUM
  vR = position; vRn = normal;
#endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 w = vec4(transformed, 1.); vec3 n = objectNormal;
  #ifdef USE_INSTANCING
  w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
  #endif
  w = modelMatrix * w; n = mat3(modelMatrix) * n;
  w.xyz += normalize(n) * uGrow;
  if (aSw > 0.) { float q = w.x * .35 + w.z * .27; w.x += aSw * (sin(uT * 1.7 + q) * .10 + sin(uT * 4.1 + q * 3.) * .035); w.z += aSw * cos(uT * 1.3 + q) * .05; }
  vN = n; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
${GL_COMMON}
varying vec3 vC, vN, vW; varying vec4 vF;
#ifdef VELLUM
varying vec3 vR, vRn;
#endif
uniform sampler2DShadow tSh; uniform mat4 uShM, uRefM; uniform sampler2D tRef; uniform vec4 uPt[4]; uniform vec3 uPc[4]; uniform vec3 uAccW;
uniform vec3 uTint; uniform float uDyn, uFlash, uGhost, uId, uDis, uRim, uAng, uDark;
uniform vec3 uFog; uniform float uFogK;
float shadow(vec3 w, vec3 n){
  vec3 s = (uShM * vec4(w + n * .05, 1.)).xyz; if (abs(s.x - .5) > .49 || abs(s.y - .5) > .49 || s.z > 1.) return 1.;
  s.z -= .0012; float e = .75 / 1024.; 
  return (texture(tSh, s + vec3(-e, -e, 0)) + texture(tSh, s + vec3(e, -e, 0)) + texture(tSh, s + vec3(-e, e, 0)) + texture(tSh, s + vec3(e, e, 0))) * .25;
}
#if WORLD == 1
// The city as seen in polished metal: soft vertical signs on a glowing horizon.
vec3 city(vec3 d){
  float a = atan(d.x, -d.z) * 2.6, e = d.y, c = floor(a), f = fract(a) - .5, r = h11(c + 40.);
  vec3 o = mix(vec3(.30, .04, .30), vec3(.015, .015, .07), smoothstep(-.02, .5, e)); o = mix(o, vec3(.02, .025, .06), smoothstep(.02, -.12, e)); o += vec3(.9, .12, .5) * exp(-abs(e) * 14.) * .45;
  vec3 k = r > .6 ? vec3(.05, .85, 1.) : r > .25 ? vec3(1., .1, .55) : vec3(1., .55, .15); o += k * smoothstep(.30, .12, abs(f)) * smoothstep(.02, .12, e) * smoothstep(.35 + r * .4, .2 + r * .3, e) * 1.5; o += k * smoothstep(.34, .1, abs(f)) * smoothstep(.0, -.1, e) * smoothstep(-.75, -.1, e) * .3;
  return o + vec3(.35, .65, 1.) * smoothstep(.10, .02, abs(e - .72)) * .7;
}
#endif
void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vW); vec3 C = vC; float em = vF.x, kind = vF.y, ao = vF.z, id = vF.w; if (!gl_FrontFacing) N = -N;
  vec2 fc = gl_FragCoord.xy;
#ifdef FIELD
  if (uDis > 0.) { float q = fb(vW.xy * 14. + vW.z * 9.), e = uDis * .75 + .12 * smoothstep(0., .2, uDis); if (q < e) discard; if (q < e + .04) C = vec3(.03); } // men fade into ink, never into red
#else
  if (uDis > 0.) { float q = fb(vW.xy * 14. + vW.z * 9.); if (q < uDis * .75 + .12) discard; if (q < uDis * .75 + .17) { em = 2.5; C = uAccW; } }
#endif
  float gh = 0.;
  if (uGhost > .01) { // out of phase: scanned, half there
    float l = sin(vW.y * 34. - uT * 9.) * .5 + .5, g = h21(floor(fc * .5)); if (g < uGhost * (.42 + .4 * l)) discard; gh = min(uGhost, 1.);
  }
  if (uDark > 0.) C *= 1. - .86 * uDark;
  float sh = shadow(vW, N), ndl = dot(N, uSun), dist = length(uEye - vW), fr = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  vec3 H = normalize(uSun + V); vec3 pl = vec3(0.);
  for (int i = 0; i < 4; i++) { vec3 d = uPt[i].xyz - vW; float q = max(0., 1. - length(d) / uPt[i].w); pl += uPc[i] * q * q * (.35 + .65 * clamp(dot(N, normalize(d + .001)), 0., 1.)); }
  vec3 o; float R = length(vW.xz);
#if WORLD == 0
#ifdef FIELD
  if (kind > 3.5) { // water: rows of scallops, as the scribes drew the sea
    vec2 g = vec2(vW.x * .9 + uT * .45 + .3 * sin(vW.z * .8 + uT * .6), vW.z * 1.7 + .12 * sin(vW.x * 1.3 - uT)); float row = floor(g.y); g.x += .5 * mod(row, 2.); vec2 f = fract(g) - .5; float arc = abs(length(f * vec2(1., .75) + vec2(0., .28)) - .46), fd = smoothstep(46., 12., dist);
    C = mix(vec3(.035, .10, .34), vec3(.06, .16, .46), fb(vW.xz * .7)); C = mix(C, vec3(.72, .72, .66), smoothstep(.075, .03, arc) * step(f.y, .22) * fd * step(.22, n1(g * 3.))); id = .07;
  } else if (kind > 2.5) { // trodden earth, tinted by the terrain
    float b = fb(vW.xz * 1.6) * .6 + fb(vW.xz * 6.) * .4; C = vC * (1.05 - smoothstep(.42, .75, b) * .26); id = .03; float nr = smoothstep(26., 8., dist);
    C *= 1. - .22 * smoothstep(.47, .6, n1(vec2(vW.x * 1.1 + vW.z * .4, vW.z * 7.))) * nr; vec2 tu = vW.xz * 1.9; float tf = n1(floor(tu)); vec2 tl = fract(tu) - .5; C *= 1. - .5 * step(.72, tf) * nr * smoothstep(.09, .03, abs(tl.x + (tf - .85) * 1.6 * tl.y)) * smoothstep(.3, .1, abs(tl.y)); // tufts, one pen stroke each
  }
#else
  if (kind > 2.5) {
    float b = mix(.45, fb(vW.xz * 1.6) * .6 + fb(vW.xz * 6.) * .4, smoothstep(60., 22., R)); C = vec3(.82, .76, .64) * (1.04 - smoothstep(.42, .75, b) * .22); id = .03;
#ifdef VELLUM
    C *= 1. - .16 * smoothstep(.45, .6, n1(vec2(vW.x * 1.1 + vW.z * .4, vW.z * 9.))) * smoothstep(17., 7., R);
#else
    float a = atan(vW.x, vW.z), w = .8 + .5 * sin(a * .5 + .8), q = (R - 13.6 - sin(a * 2.) * .15) / w, dry = n1(vec2(a * 9., q * 46.)); 
    float ring = smoothstep(1., .8, abs(q)) * smoothstep(.12, .42, dry + .62 - .38 * smoothstep(-1., 3.1, a)); C = mix(C, vec3(.035), ring * .92);
    { float rk = R < 5.2 ? R * 2.6 : vW.z * 2.6 + .25 * sin(vW.x * .5); float fw = fwidth(rk) + .0001; rk = abs(fract(rk) - .5) * 2.; C *= 1. - .42 * smoothstep(.55, .9, rk + (dry - .5) * .5) * smoothstep(.55, .2, fw) * smoothstep(13., 11.8, R) * smoothstep(1.2, 2., R); }
    if (R > 15.) C *= 1. - .3 * smoothstep(.52, .7, fb(vW.xz * 2.7 + 9.)) * smoothstep(50., 25., R);
#endif
  }
#endif
#ifdef VELLUM
  if (kind > 1.5 && kind < 2.5) { // mail: rows of rings; lamellar: rows of laced plates. Painted on the rest pose, so they never swim.
    vec3 q = abs(normalize(vRn)); vec2 g = q.y > .75 ? vR.xz : q.x > .72 ? vR.zy : vR.xy; bool lam = kind > 2.; g *= lam ? vec2(27., 17.) : vec2(33., 33.); float row = floor(g.y); g.x += .5 * mod(row, 2.); vec2 f = fract(g) - .5; float fade = smoothstep(17., 7., dist);
    if (lam) { float e = smoothstep(.36, .46, max(abs(f.x), f.y + .02)); C *= mix(1., .16, e * fade); C *= 1. + .25 * smoothstep(.12, .05, length(f - vec2(0., .18))); }
    else { float e = smoothstep(.17, .05, abs(length(f * vec2(1., 1.15) + vec2(0., .1)) - .36)); C *= mix(.8, mix(1.18, .22, e), fade); }
  }
#endif
  float l = clamp(ndl * .5 + .5, 0., 1.); l = l * l * mix(.45, 1., sh); if (kind > 2.5) l = mix(.42, 1., sh);
  o = C * (.34 + .8 * l) * mix(.55, 1., ao); if (kind > .5 && kind < 1.5) o += .5 * pow(max(dot(N, H), 0.), 24.); o += C * em * .6 + pl * .35;
#elif WORLD == 1
  vec3 pink = vec3(1., .08, .5), cyan = vec3(.04, .78, 1.);
  if (kind > 2.5) {
    id = .03; float a = atan(vW.x, vW.z), px = max(fwidth(vW.x), fwidth(vW.z)) + .001;
    vec2 g = vW.xz / 2.4, q = abs(fract(g) - .5), tc = floor(g); float ed = (.5 - max(q.x, q.y)) * 2.4, tr = h21(tc);
    float seam = 1. - smoothstep(.015, .03 + px, ed), pud = smoothstep(.40, .60, fb(vW.xz * 1.5 + 20.));
    C = vec3(.010, .013, .028) * (1. + .8 * tr) * (1. - .7 * seam);
    // drops: one expanding ring per cell
    vec2 rp = vec2(0.); float rk = smoothstep(26., 8., dist);
    if (rk > 0.) for (int i = 0; i < 2; i++) { vec2 c = vW.xz * (1.25 + float(i) * .55) + float(i) * 7.3, k = floor(c); float t = uT * 1.3 + h21(k + 3.) * 9., n = floor(t); t -= n; vec2 d = fract(c) - .5 - (vec2(h21(k + n), h21(k + n + 40.)) - .5) * .5; float l = length(d); rp += d / (l + .01) * sin((l - t * .42) * 45.) * smoothstep(.05, .0, abs(l - t * .42)) * (1. - t) * rk; }
    vec2 rip = (vec2(n1(vW.xz * 4. + uT * 1.2), n2(vW.xz * 4. - uT)) - .5) * mix(.022, .005, pud) + rp * mix(.003, .008, pud);
    vec4 s = uRefM * vec4(vW, 1.); vec2 ru = s.xy / s.w + rip; float bl = mix(.034, .005, pud); vec3 ref = vec3(0.);
    for (int i = 0; i < 5; i++) { float k = float(i) - 2.; ref += min(texture2D(tRef, ru + vec2(k * bl * .12, k * bl)).rgb, vec3(3.)) * (i == 2 ? .3 : .175); }
    ref *= mix(.34, .92, pud) * (.30 + .70 * pow(1. - V.y, 2.)) * (1. - .6 * seam);
    vec3 nc = mix(cyan, pink, smoothstep(-.5, .5, sin(a * 2. + uT * .5)));
    float rg = smoothstep(.07 + px, .05, abs(R - 14.)) + .55 * smoothstep(.02 + px, .012, abs(R - 13.55));
    float seg = smoothstep(.14, .11, abs(R - 13.2)) * smoothstep(.36, .33, abs(fract(a * 57.2958 / 3. + uT * .25) - .5)) * step(.5, fract(a * 57.2958 / 30. - uT * .06));
    rg += .7 * seg + .30 * smoothstep(.018 + px, .010, abs(R - 5.)) + .5 * smoothstep(.05 + px, .03, abs(R - 5.18)) * step(.72, fract(a * 1.9099 + uT * .12));
    // circuit traces with travelling pulses
    float tk = step(.62, tr) * smoothstep(13.2, 12.6, R); vec2 f = fract(g) - .5; if (fract(tr * 7.) > .5) f = f.yx; float el = f.x < 0. ? f.y : f.y - clamp(f.x * 1.2, 0., .28); float ln = smoothstep(.007 + px * .4, .004, abs(el)) + .6 * smoothstep(.007 + px * .4, .004, abs(el + .06)) + smoothstep(.035, .028, length(f - vec2(.0, .0)));
    float pu = exp(-7. * fract(f.x * .5 + .5 - uT * .35 + tr * 5.)); vec3 lc = fract(tr * 13.) > .4 ? cyan : pink;
    o = nc * rg * (1.5 + uBeat) + lc * ln * tk * (.10 + 1.5 * pu) * smoothstep(30., 12., dist);
    vec3 sp = mix(pink, cyan, smoothstep(-6., 6., vW.x)); o += sp * smoothstep(8., 19., abs(vW.x)) * (.045 + .05 * fb(vW.xz * 3.));
    o += C * (.5 + 1.2 * sh) + ref + (C * 4. + .02) * pl;
  } else if (kind > 2.2) { // screens and shop windows: C holds uv and style
    vec2 u = C.xy; float st = floor(C.z * 8. + .5), as = ao * 4., t = uT + id * 40.; vec3 c1 = id < .33 ? cyan : id < .66 ? pink : vec3(1., .5, .1), c2 = id < .33 ? pink : id < .66 ? vec3(.45, .25, 1.) : cyan; o = vec3(0.);
    if (st < .5) { float n = 11., x = floor(u.x * n), h = .12 + .7 * pow(.5 + .5 * sin(t * (1.6 + h11(x) * 2.4) + x * 2.1), 1.5) * (.55 + .45 * sin(x * .55 + 1.)); vec2 f = fract(vec2(u.x * n, u.y * n / as)); o = mix(c1, c2, u.y) * step(u.y, h) * step(.16, f.x) * step(.25, f.y); o += c2 * .12 * (1. - u.y); }
    else if (st < 1.5) { vec2 q = (u - .5) * vec2(as, 1.) * 2.2; float r = length(q), lid = abs(q.y) - .62 * (1. - q.x * q.x / max(.2, as * as * 1.05)) * smoothstep(.0, .12, abs(fract(t * .11) - .5)); vec2 lk = q - vec2(sin(t * .7) * .22, 0.); float ir = length(lk), ag = atan(lk.y, lk.x); o = c2 * .10; if (lid < 0.) { o = vec3(.05, .07, .13) + c1 * .1; o = mix(o, c1 * (.45 + .55 * sin(ag * 22. + sin(ir * 30.))) + c2 * .25, smoothstep(.43, .41, ir)); o *= smoothstep(.13, .16, ir); o += vec3(1.) * smoothstep(.07, .05, length(lk - vec2(.12, .13))); } o += c1 * 1.3 * smoothstep(.05, .01, abs(lid)); o += c1 * .35 * smoothstep(.02, .0, abs(fract(r * 2. - t * .3) - .5) - .02) * step(0., lid) * .5; }
    else if (st < 2.5) { float n = max(1., floor(as * 5. + .5)); vec2 q = vec2(u.x * n, u.y * 5.); float cx = floor(q.x); q.y += t * (.12 + .2 * h11(cx + 3.)) * (h11(cx) > .5 ? 1. : -1.); vec2 k = floor(q), f = fract(q), m = floor(f * 7.); float gl = step(.46, h21(k * 9. + vec2(min(m.x, 6. - m.x), m.y))) * step(.5, m.x) * step(m.x, 5.5) * step(.5, m.y) * step(m.y, 5.5); o = (h21(k) > .7 ? c2 : c1) * gl * (.6 + .5 * h21(k + 9.)) + c1 * .05; }
    else if (st < 3.5) { vec2 q = u - vec2(.5, .42); float hz = q.y; if (hz < 0.) { float z = .12 / (.02 - hz), x = q.x * z * 9.; o = c2 * (smoothstep(.10, .03, abs(fract(x) - .5) * min(1., 6. / z)) + smoothstep(.12, .02, abs(fract(z * 2. + t * .8) - .5))) * .55 * smoothstep(-.02, -.12, hz) + c2 * .08; } else { o = mix(c2 * .5, vec3(.03, .02, .12), smoothstep(0., .5, hz)); float r = length(vec2(q.x * as, hz - .16)); o = mix(o, mix(vec3(1., .15, .45), vec3(1., .75, .2), smoothstep(-.02, .36, hz)) * 1.2, smoothstep(.205, .2, r) * step(.0, sin(hz * 120.) + hz * 7.)); } }
    else { // shop: back light, shelves, bottles, counter
      vec2 par = (vW - uEye).zy * vec2(sign(N.x), 1.) / max(.6, abs(vW.x - uEye.x)) * .10; vec2 q = u + par * vec2(1. / as, 1.) * .6; vec3 w = mix(c1, vec3(1., .8, .6), .35); o = w * (.10 + .32 * smoothstep(1., .2, u.y) * smoothstep(0., .3, u.y)) * (.75 + .25 * sin(q.x * as * 30.));
      float n = as * 9., row = floor(q.y * 4.), fy = fract(q.y * 4.); float cx = floor(q.x * n), fx = abs(fract(q.x * n) - .5), hh = .35 + .5 * h21(vec2(cx, row)); if (row > .5 && fy < hh && fx < (fy > hh - .16 ? .14 : .33) && h21(vec2(cx + 5., row)) > .18) { float hb = h21(vec2(cx, row + 9.)); o = (hb > .66 ? cyan : hb > .33 ? vec3(1., .55, .12) : pink) * (.35 + .5 * smoothstep(.33, 0., fx)); } o += w * .9 * smoothstep(.07, .02, abs(fy - .02)) * step(.5, row);
      if (u.y < .24) o = vec3(.012, .012, .03) + w * .5 * smoothstep(.02, .0, abs(u.y - .235)); vec2 pq = vec2((u.x - .3 - .35 * id - .02 * sin(t)) * as, u.y - .5); if (length(pq) < .10 || (u.y < .42 && abs(pq.x) < .16 * smoothstep(-.35, -.08, -abs(pq.y) + .02) + .10)) o = vec3(.012, .01, .025); o *= .92; if (min(abs(u.x - .5) * as, 9.) < .016) o = vec3(.02); }
    float sc = st > 3.5 ? 1. : .82 + .18 * sin(u.y * 260. / max(.6, as)); o *= sc * em * (.88 + .12 * uBeat) * (st > 3.5 ? 1. : .94 + .06 * step(.03, h11(floor(t * 14.)))); vec2 b = min(u, 1. - u) * vec2(as, 1.); o *= smoothstep(0., .02, min(b.x, b.y)); o += city(reflect(-V, N)) * (.04 + .35 * fr);
  } else {
    vec3 env = city(reflect(-V, N));
    if (kind > 1.5) { // towers: three facades, chosen per building
      vec2 u = abs(N.x) > .5 ? vW.zy : vW.xy; float ty = floor(fract(id * 17.) * 3.); vec2 dn = ty < .5 ? vec2(.62, .48) : ty < 1.5 ? vec2(.26, .40) : vec2(1.05, .30); vec2 g = u * dn, c = floor(g), f = fract(g), w = fwidth(g) + .002; float far = smoothstep(.35, .9, max(w.x, w.y));
      vec2 lo = ty < .5 ? vec2(.17, .24) : ty < 1.5 ? vec2(.03, .34) : vec2(.24, .10), hi = 1. - vec2(lo.x, ty < .5 ? .17 : ty < 1.5 ? .16 : .10); vec2 e2 = smoothstep(lo - w, lo + w, f) * smoothstep(hi + w, hi - w, f); float win = e2.x * e2.y * step(abs(N.y), .5);
      float r = h21(c + floor(id * 90.)), lit = step(.60, r) * step(.012, fract(r * 77. + uT * .03)), r2 = fract(r * 37.); vec3 wc = r2 > .86 ? pink : r2 > .70 ? cyan : r2 > .35 ? vec3(1., .62, .28) : vec3(1., .82, .58);
      vec2 iv = (f - lo) / (hi - lo); float mul = ty < .5 ? smoothstep(.02, .05, abs(iv.x - .5)) : ty < 1.5 ? smoothstep(.03, .08, abs(fract(iv.x * 4.) - .5) * .5 + .02) : smoothstep(.02, .06, abs(fract(iv.y * 3.) - .5) * .4); float bld = step(fract(r * 91.) * .75, iv.y) * .55 + .45; float inn = (.35 + .85 * iv.y * iv.y) * bld * mix(1., .55 + .45 * h21(floor(iv * vec2(5., 4.)) + c), .5);
      float rib = ty < 1.5 ? smoothstep(.10, .0, abs(f.y - .02)) : smoothstep(.12, .0, abs(f.x - .02)); vec3 wall = C * (.30 + .5 * clamp(ndl, 0., 1.)) * (.65 + .6 * fb(u * vec2(1.6, .35))) + C * rib * .8;
      vec3 glass = vec3(.012, .016, .035) + env * (.16 + .7 * fr); o = mix(wall, mix(glass, glass * .5 + wc * inn * mul * (.35 + .75 * fract(r * 9.)), lit), win * (1. - far)) + far * wc * .05;
      vec3 sp = mix(pink, cyan, smoothstep(-12., 12., vW.x + sin(vW.z * .15) * 9.)); o += sp * exp(-vW.y * .22) * .16 * (.6 + .4 * abs(N.z));
    } else {
      float mt = kind > .5 ? 1. : 0., s = pow(max(dot(N, H), 0.), mt > .5 ? 70. : 14.); o = C * (.16 + .7 * clamp(ndl, 0., 1.) * sh) * mix(.35, 1., ao); o += mix(.10, .8, mt) * s * sh * vec3(.7, .85, 1.);
      if (mt > .5) o = o * .7 + env * mix(C * 1.6 + .05, vec3(.9), fr) * mix(.25, 1., ao);
      vec3 rc = mix(pink, cyan, smoothstep(-.35, .35, N.x)); float rm = smoothstep(.28, .85, fr); o += rc * (rm * 1.1 + fr * .25) * mix(.7, 1., mt) * ao; o += rc * C * max(0., -N.y) * .8;
    }
    o += C * em * (.85 + .3 * uBeat) + C * pl * .8 + pl * .05;
  }
  { vec3 mc = mix(pink, cyan, smoothstep(-18., 18., vW.x + 6. * sin(vW.z * .1))) * .6 + vec3(.12, .05, .3); float ms = exp(-max(vW.y, 0.) * .42) * smoothstep(9., 48., dist) * (.45 + .8 * fb(vec2(vW.x + uT * .8, vW.z + vW.y * 2.) * .8)); o = mix(o, mc * .55, clamp(ms * .26, 0., .34)); }
#elif WORLD == 2
  float cr = max(-em, 0.), px = dist * 1.1 / uRes.y; em = max(em, 0.); const vec3 INKC = vec3(.012, .008, .03); bool flr = kind > 2.5;
  if (gl_FrontFacing && abs(id - .77) < .01) C = vec3(1., .56, .02); // cape lining
  if (flr && kind < 3.2) {
    id = .03; float a = atan(vW.x, vW.z), ry = sin(a * 14.), w = 14. * px / max(R, .1) * 1.5; C = mix(vec3(.98, .47, .04), vec3(1., .62, .1), smoothstep(-w, w, ry));
    vec2 hq = rot(.6) * vW.xz * 2.1; float hd = length(fract(hq) - .5), hr = .66 * smoothstep(5., 13.6, R), hw = px * 4., far = smoothstep(.10, .3, hw); C = mix(C, vec3(.90, .20, .03), mix(smoothstep(-hw, hw, hr - hd), hr * hr * 2.6, far) * .85);
    if (abs(R - 13.9) < .62) { bool k = fract(a * 7.639437) > .5; C = k ? vec3(.86, .04, .05) : vec3(1.); id = k ? .06 : .09; }
    if (R > 14.52) { vec2 q = vW.xz / 3., t = abs(fract(q) - .5); float r = h21(floor(q)); C = mix(vec3(.30, .20, .62), vec3(.40, .29, .74), r); id = .13; if (max(t.x, t.y) > .485) C *= .42; else if (r > .72) { vec2 d = fract(vW.xz * 1.4) - .5; if (length(d) < .16) C *= .74; } }
  } else if (kind > 1.5 && !flr && abs(N.y) < .5) {
    vec2 u = abs(N.x) > .5 ? vW.zy : vW.xy; float ty = fract(id * 7.3); vec2 g = u * (ty > .5 ? vec2(.5, .36) : vec2(.36, .42)), f = fract(g); float r = h21(floor(g) + id), on = step(.2, f.x) * step(f.x, .78) * step(.24, f.y) * step(f.y, .82);
    vec2 bk = u * vec2(1.1, 2.6); bk.x += .5 * mod(floor(bk.y), 2.); if (h21(floor(bk) + id) > .9 && fract(bk.y) > .25) C *= .68;
    if (f.y > .14 && f.y < .24 && f.x > .14 && f.x < .84) C = vec3(1., .95, .85);
    if (on > .5) { C = r > .42 ? vec3(1., .80, .24) : vec3(.10, .13, .42); float k = fract((f.x + f.y * .8) * 1.6 + r); if (k < .2 && r < .42) C = vec3(.45, .70, 1.); if (abs(f.x - .49) < .035) C *= .35; if (r > .42 && f.y > .82 - r * .35) C = vec3(.95, .42, .2); }
  }
  float cs = smoothstep(.32, .68, sh), l = ndl * cs + (ao - 1.) * .6, aw = clamp(fwidth(l), .004, .08); 
  vec2 hp = rot(.6) * fc / max(4.2, uRes.y / 185.); float dt = length(fract(hp) - .5); vec3 dk = mix(C * vec3(.52, .40, .66), vec3(.12, .03, .26), .24); dk = mix(dk, C * vec3(.86, .42, .3), .85 * smoothstep(.3, .6, min(C.r, C.g) - C.b)); // yellow shades to orange, not brown
 
  if (flr) { if (abs(id - .56) < .01 || abs(id - .74) < .01) { vec2 q = rot(.6) * vW.xz * 2.6; float w = px * 5., e = abs(id - .56) < .01 ? .70 * smoothstep(3.2, 7.6, R) : .62 * smoothstep(.6, 3.2, R); C = mix(C, vec3(1., .42, .02), mix(smoothstep(-w, w, e - length(fract(q) - .5)), e * e * 2.4, smoothstep(.12, .35, w))); } o = mix(C, mix(C * vec3(.5, .4, .7), vec3(.17, .05, .36), .55), 1. - cs); }
  else {
    float core = smoothstep(.10 + aw, .10 - aw, l), rad = .72 * (1. - clamp((l - .10) / .46, 0., 1.)); o = mix(C, dk, max(core, smoothstep(rad + .08, rad - .08, dt) * step(l, .56)));
    if (uDyn > .5) { float hh = abs(fract((fc.x - fc.y * .75) / max(4.6, uRes.y / 170.)) - .5) * 2., hw = smoothstep(-.12, -.95, l) * .95; o = mix(o, INKC, smoothstep(hw + .15, hw - .15, hh) * step(l, -.12)); if (fr > .34 && ndl < -.05) o = C * .82 + vec3(.02, .07, .2); }
    else if (l < -.3) o *= .8;
    float sp = pow(max(dot(N, H), 0.), 34.); if (kind > .5 && kind < 1.5 && sp * cs > .3) o = lum(C) < .06 ? vec3(.10, .34, .95) : vec3(1.);
    if (fr * smoothstep(-.1, .5, ndl) * cs > .34 && kind < 2. && lum(C) > .06) o = min(C * 1.35 + .07, vec3(1.05));
    if (cr > 0.) { float th = .30 + dist * .018; o = mix(o, INKC, smoothstep(th, th + .10, cr) * smoothstep(17., 11., dist)); }
  }
  o += C * em * .5; { float q = clamp(dot(pl, vec3(.5)), 0., 1.) * .78; o = mix(o, C * 1.15 + pl * .10 + .05, smoothstep(q + .06, q - .06, dt) * step(.05, q)); }
#elif WORLD == 3
  if (kind > 1.5) { vec2 u = abs(N.y) > .5 ? vW.xz : abs(N.x) > .5 ? vW.zy : vW.xy; C *= .9 + .2 * h21(floor(u * 8.) + .5); }
  float l = clamp(ndl, 0., 1.) * sh; o = C * (vec3(1.2, 1.02, .80) * l + vec3(.36, .46, .66) * (.55 + .45 * N.y) * mix(.35, 1., ao) + vec3(.2, .22, .1) * clamp(-N.y, 0., 1.)); o += C * em + C * min(pl, vec3(1.)) * .55; o += C * fr * .12;
#else
  if (kind > 2.5) {
    id = .03; float b = fb(vW.xz * 2.2), c = fb(vW.xz * vec2(9., 3.) + 30.); C = mix(vec3(.34, .22, .05), vec3(.58, .40, .09), b); C = mix(C, vec3(.13, .24, .10), smoothstep(.5, .68, c)); 
    float a = atan(vW.x, vW.z); float sw = sin(R * 2.4 + a * 3. + b * 3.); if (R < 14.) C = mix(C, mix(vec3(.30, .19, .10), vec3(.56, .40, .17), sw * .5 + .5), .8); C = mix(C, vec3(.10, .15, .32), smoothstep(.55, .2, abs(R - 14.))); 
  }
  float l = clamp(ndl * .7 + .3, 0., 1.) * mix(.35, 1., sh); if (kind > 2.5) l = mix(.12, .62, sh); vec3 wm = mix(vec3(.24, .32, .72), vec3(1.25, 1.06, .68), smoothstep(.05, .8, l)); o = C * wm * mix(.55, 1., ao) + C * .1;
  if (kind > .5 && kind < 1.5) o += .5 * pow(max(dot(N, H), 0.), 20.); o += vec3(1., .75, .3) * fr * .16 + C * em * .8 + C * pl * 1.2;
#endif
  if (uRim > 0. && WORLD != 2) o += uAccW * smoothstep(.12, .75, fr) * uRim;
  if (uAng > 0.) o = mix(o, vec3(1., .16, .05) * (WORLD == 1 ? 2. : 1.), uAng * (.25 + .6 * fr));
  if (uDark > 0.) o += uTint * (WORLD == 1 ? 1.4 : WORLD == 0 ? 1.9 : .75) * smoothstep(.10, .7, fr) * uDark * (.7 + .3 * sin(uT * 9. + vW.y * 7.));
  if (gh > 0.) o = mix(o, uTint * (WORLD == 1 ? 1.5 : 1.) * (.25 + 1.1 * fr + .25 * lum(C)), gh * .8);
  if (uFlash > 0.) o = mix(o, WORLD == 1 ? vec3(.75, .95, 1.) * (.35 + fr) : WORLD == 2 ? vec3(1.2, 1., .55) : vec3(1.15), uFlash * (WORLD == 2 ? .5 : .85));
  float fg = 1. - exp(-pow(dist * uFogK, 1.6)); o = mix(o, uFog, fg * step(kind, 9.));
  gl_FragColor = vec4(o, WORLD == 4 ? uDyn : fract(id * .9 + uId) * .94 + .04);
}`;

const SKYFRAG = `
${GL_COMMON}
varying vec3 vD; uniform vec3 uFog;
float ridge(float x, float s){ return fb(vec2(x * 9. + s, s)) ; }
void main(){
  vec3 d = normalize(vD); float a = atan(d.x, -d.z), e = asin(clamp(d.y, -1., 1.)); vec2 p = vec2(a, e); vec3 o = uFog;
#if WORLD == 0
  o = mix(vec3(.80, .74, .62), vec3(.88, .83, .72), smoothstep(0., .5, e)); o *= .97 + .06 * fb(p * 22.);
#ifdef VELLUM
  { // a gilded sun with a red rim and flaming rays
    vec2 q = p - vec2(.25, .20); float r = length(q) + (n1(p * 190.) - .5) * .006, g = atan(q.y, q.x), ray = abs(fract(g / 6.28318 * 16. + .06 * sin(r * 90.) * step(.5, fract(g / 6.28318 * 8.))) - .5) * 2.;
    vec3 gold = vec3(.80, .50, .035) * (.88 + .24 * fb(p * 70.)); float lim = .092 + .040 * (1. - ray) * step(.14, 1. - ray); o = mix(o, gold, smoothstep(lim, lim - .004, r)); o = mix(o, vec3(.70, .04, .02), smoothstep(.0055, .0035, abs(r - .083))); o = mix(o, vec3(.70, .04, .02), smoothstep(.0025, .001, abs(r - .070)) * .8);
  }
#ifdef FIELD
  a = abs(mod(a - 1.9 + 3.14159, 6.28318) - 3.14159); // mirrored, so that the horizon closes behind the viewer
#endif
  for (int i = 0; i < 4; i++) { float f = float(i), s = f * 41. + 3.; // rolling hills, a castle on some of them
    float x = a * (2.6 - f * .3) + s, h = .030 + (.075 - .012 * f) * fb(vec2(x * 1.15, s)) * (1.55 + .5 * sin(x * .9)) - f * .008, bl = 0.;
    if (i < 3) { float cw = 1.15, c = floor(x / cw), q = (fract(x / cw) - .5) * cw, r = h11(c * 7. + s); if (r > .42) { float k = (.75 + .7 * h11(c + s)) * (1. - .16 * f), z = q / k; float t = 0.;
        t = max(t, step(abs(z), .125) * .040); t = max(t, step(abs(z + .02), .034) * .094); t = max(t, step(abs(z - .115), .024) * .068); t = max(t, step(abs(z + .125), .022) * .058); t = max(t, (.030 - abs(z - .115)) * 1.1 * step(abs(z - .115), .030) + step(abs(z - .115), .030) * .068);
        t += step(.5, fract(z * 34.)) * step(.001, t) * step(.03, abs(z - .115)) * .0065; if (t > 0.) { float base = .030 + (.075 - .012 * f) * fb(vec2((c + .5) * cw * 1.15, s)) * (1.55 + .5 * sin((c + .5) * cw * .9)) - f * .008; bl = base + t * k - .006; } } }
    else h += .012 * pow(abs(sin(a * 46. + 3. * sin(a * 9.))), .6) * smoothstep(.35, .6, fb(vec2(a * 6., 4.)));
    h = max(h, bl); h += .004 * n1(vec2(a * 200., s)); float m = smoothstep(h + .0015, h - .001, e), f0 = -.01 + .012 * f, fade = smoothstep(f0, max(h * .95, f0 + .012), e);
    vec3 k = mix(vec3(.80, .74, .62), vec3(.80, .74, .62) * mix(.66, .16, f / 3.), fade * (.7 + .5 * fb(vec2(a * 60., e * 240.)))); o = mix(o, k, m * .95); }
#else
  float sd = length((p - vec2(.25, .19)) * vec2(1., 1.)); o = mix(o, vec3(.74, .05, .025), smoothstep(.098, .094, sd + (n1(p * 190.) - .5) * .008));
  for (int i = 0; i < 4; i++) { float f = float(i), s = f * 37. + 5.; float x = a * (3.4 - f * .42) + s; float c = floor(x), q = fract(x) - .5; float h = 0.;
    for (int k = -1; k < 2; k++) { float r = h11(c + float(k) + s); float w = q - float(k) - (r - .5) * .5; h = max(h, (.10 + .17 * r) * (1. - .16 * f) * exp(-pow(abs(w) * (2.1 + r * 1.3), 2.6))); }
    h += .013 * ridge(a * 3., s) + .010 * n1(vec2(a * 200., s)) + .012 - f * .006; float m = smoothstep(h + .003, h - .002, e); float f0 = -.01 + .015 * f, fade = smoothstep(f0, max(h * .95, f0 + .012), e); vec3 k = mix(vec3(.80, .74, .62), vec3(.80, .74, .62) * mix(.72, .10, f / 3.), fade * (.65 + .55 * fb(vec2(a * 60., e * 240.)))); o = mix(o, k, m * .93); }
#endif
  float mist = smoothstep(.62, .3, abs(e - .035) * 9. + fb(vec2(a * 14. + uT * .12, e * 60.)) * .7); o = mix(o, vec3(.86, .80, .69), mist * .75);
#elif WORLD == 1
  o = mix(vec3(.34, .035, .30), vec3(.018, .012, .085), smoothstep(-.02, .34, e)); o += vec3(.9, .15, .35) * exp(-abs(e) * 16.) * .28;
  float st = h21(floor(p * 240.)); o += step(.9965, st) * smoothstep(.1, .3, e) * (.5 + .5 * sin(uT * 3. + st * 900.));
  vec2 m = p - vec2(-.30, .24); float r = length(m); o += vec3(.75, .32, .9) * smoothstep(.108, .105, r) * (.35 + .5 * fb(m * 90.)) * smoothstep(-.12, .1, m.x - m.y * .4); vec2 mr = rot(.45) * m; float rr = length(mr * vec2(1., 4.6)); o += vec3(.1, .8, 1.) * (smoothstep(.012, .0, abs(rr - .17)) + .4 * smoothstep(.007, .0, abs(rr - .195))) * (mr.y > 0. && r < .108 ? 0. : .6);
  for (int i = 0; i < 3; i++) { float f = float(i); float n = 26. - f * 7.; float x = a * n + f * 9.; float c = floor(x), q = fract(x); float h = (.05 + .15 * pow(h11(c + f * 31.), 1.8)) * (1. - f * .14) ; h += q > .4 && q < .6 && h11(c * 3.) > .5 ? .018 : 0.; 
    if (e < h) { vec3 b = mix(vec3(.16, .03, .22), vec3(.018, .014, .05), f / 2.); b += vec3(.5, .05, .3) * exp(-max(e, 0.) * 26.) * .28; vec2 wq = vec2(q * 9., e * (330. - f * 60.)); float on = step(.66, h21(floor(wq) + c * 7. + f)) * step(.25, fract(wq.x)) * step(.35, fract(wq.y)); b += on * (h11(c) > .6 ? vec3(.1, .6, .8) : h11(c) > .3 ? vec3(.9, .5, .2) : vec3(.9, .1, .5)) * (.35 + .2 * f); if (h - e < .0025) b += vec3(.1, .7, 1.) * .6; o = b; } }
  float bm = abs(a - .38 - sin(uT * .23) * .35 * e * 3.); o += vec3(.12, .45, .7) * smoothstep(.012 + e * .06, 0., bm) * smoothstep(.55, .0, e) * .3;
#elif WORLD == 2
  float ry = step(0., sin(atan(a - .02, e + .13) * 22. + uT * .12)) * step(abs(a), 2.4); o = mix(vec3(.10, .55, .86), vec3(.24, .72, .95), ry); vec2 hp = rot(.6) * gl_FragCoord.xy / max(5., uRes.y / 130.); float dt = length(fract(hp) - .5); o = mix(o, vec3(.96, .95, .82), step(dt, .62 * smoothstep(.42, -.03, e))); 
  vec2 cp = vec2(a * 4.774648 + uT * .012, e * 7. - .5); float cl = 0.; vec2 ci = floor(cp); for (int i = -1; i < 2; i++) { float r = h11(mod(ci.x + float(i), 30.) + 4.); vec2 c = vec2(ci.x + float(i) + .5, .55 + r * 1.0); vec2 q = cp - c; if (r > .25) for (int k = 0; k < 4; k++) { float g = float(k); vec2 w = q - vec2((g - 1.5) * .26, sin(g * 2. + r * 9.) * .05 + .04); cl = max(cl, (.17 + .09 * h11(g + r * 7.) - length(w)) ); } }
  if (cl > .0) o = vec3(1.); if (cl > 0. && cl < .02) o = vec3(.02); if (cl > .02 && cl < .07 && step(dt, .3) > .5) o = vec3(.45, .75, .95);
  for (int i = 0; i < 2; i++) { float f = float(i); float x = a * (22. - f * 8.) + f * 5.; float c = floor(x), q = fract(x); float h = (.035 + .13 * h11(c + f * 17.)) * (1. - f * .2); h += abs(q - .5) < .07 && h11(c * 5.) > .4 ? .025 : 0.; if (e < h) { vec3 b = i == 0 ? vec3(.36, .42, .84) : vec3(.20, .13, .48); vec2 w = vec2(q * 6., e * (170. - 40. * f)); if (h21(floor(w) + c) > .55 && fract(w.x) > .35 && fract(w.y) > .4) b = i == 0 ? vec3(.62, .75, 1.) : vec3(1., .82, .3); if (h - e < .003 || q < .02) b = vec3(.02); o = b; } }
#elif WORLD == 3
  o = mix(vec3(.55, .82, .95), vec3(.09, .36, .80), smoothstep(-.05, .6, floor(e * 40.) / 40.)); vec2 s = abs(p - vec2(-.34, .235)); if (max(s.x, s.y) < .052) o = vec3(1.9, 1.7, .95); else o += vec3(1., .75, .3) * .4 * smoothstep(.26, .05, max(s.x, s.y));
  for (int i = 0; i < 2; i++) { float f = float(i); float c = floor(a * (70. - f * 20.)); float h = floor((.02 + .16 * pow(fb(vec2(c * (.42 + .1 * f) + f * 80., 3.)), 1.6)) * (70. - f * 20.)) / (70. - f * 20.); if (e < h) { float cy = floor(e * (70. - f * 20.)); o = mix(vec3(.38, .60, .78), vec3(.22, .47, .42), f) * (.92 + .16 * h21(vec2(c, cy))); if (h - e < .032 && h > .1 - f * .03) o = vec3(.86, .92, 1.); } }
#else
  vec2 q = p; vec2 ctr[4]; ctr[0] = vec2(-.10, .22); ctr[1] = vec2(.24, .17); ctr[2] = vec2(-.62, .27); ctr[3] = vec2(.80, .3); float gl = 0.;
  for (int i = 0; i < 4; i++) { vec2 v = q - ctr[i]; float r = length(v), k = i == 0 ? .19 : .15; float s = exp(-r * r / (k * k)) ; q = ctr[i] + rot(s * (i == 1 ? -5.2 : 5.2) + (i == 1 ? -1. : 1.) * uT * .05 * s) * v; gl += s; }
  float b = sin(q.y * 95. + sin(q.x * 9.) * 2.2 + fb(q * 26.) * 3.); float n = fb(q * 40.); o = mix(vec3(.022, .055, .24), vec3(.09, .27, .60), b * .5 + .5); o = mix(o, vec3(.42, .62, .66), smoothstep(.62, 1., b) * .65); o = mix(o, vec3(.75, .70, .32), smoothstep(.55, .9, gl) * smoothstep(.0, .9, b) * .55); o = mix(o, vec3(.30, .48, .56), smoothstep(.12, .0, e) * .55);
  for (int i = 0; i < 11; i++) { float f = float(i); vec2 c = vec2(-1.15 + f * .225 + h11(f) * .08, .115 + h11(f + 7.) * .27); float r = length(p - c), s = .013 + .012 * h11(f + 3.); float rg = sin(r * 210. - uT * .8) * .5 + .5; o = mix(o, mix(vec3(.55, .62, .35), vec3(1., .82, .22), rg), smoothstep(s * 4.2, s, r) * .85); o = mix(o, vec3(1.5, 1.25, .6), smoothstep(s, s * .6, r)); }
  { vec2 c = vec2(.44, .285); float r = length(p - c); float rg = sin(r * 150. - uT * .6) * .5 + .5; o = mix(o, mix(vec3(.75, .62, .2), vec3(1.1, .85, .25), rg), smoothstep(.15, .05, r) * .9); if (r < .047 && length(p - c - vec2(-.02, .012)) > .036) o = vec3(1.7, 1.2, .35); }
  for (int i = 0; i < 3; i++) { float f = float(i); float h = .075 - f * .026 + .05 * fb(vec2(a * (5. + f * 3.) + f * 60., 2.)) - .012; if (e < h) { float s = sin((e - h) * 260. + fb(vec2(a * 22., f)) * 4.); o = mix(mix(vec3(.06, .15, .42), vec3(.05, .19, .22), f / 2.), mix(vec3(.18, .36, .66), vec3(.18, .40, .24), f / 2.), s * .5 + .5); } }
#endif
  gl_FragColor = vec4(o, 0.);
}`;

const FSV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const BLUR = `${GL_COMMON} varying vec2 vUv; uniform sampler2D tC; uniform vec2 uD; uniform float uTh;
vec3 g(vec2 u){ vec3 c = min(texture2D(tC, u).rgb, vec3(6.)); if (uTh > 0.) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uTh * .8, uTh * 1.4, m); } return c; }
void main(){ vec3 s = g(vUv) * .227; s += (g(vUv + uD * 1.385) + g(vUv - uD * 1.385)) * .316; s += (g(vUv + uD * 3.231) + g(vUv - uD * 3.231)) * .0703; gl_FragColor = vec4(s, 1.); }`;
const FLOW = `${GL_COMMON} varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx;
float l(vec2 o){ return sqrt(lum(texture2D(tC, vUv + o * uPx).rgb)); }
void main(){ float a = l(vec2(-1.5, -1.5)), b = l(vec2(0., -1.5)), c = l(vec2(1.5, -1.5)), d = l(vec2(-1.5, 0.)), e = l(vec2(1.5, 0.)), f = l(vec2(-1.5, 1.5)), g = l(vec2(0., 1.5)), h = l(vec2(1.5, 1.5));
  vec2 G = vec2(c + 2. * e + h - a - 2. * d - f, f + 2. * g + h - a - 2. * b - c); float m = length(G); vec2 t = m > 1e-5 ? vec2(-G.y, G.x) / m : vec2(1., 0.); vec2 q = vec2(t.x * t.x - t.y * t.y, 2. * t.x * t.y);
  float n = (n1(vUv * 9.) - .5) * 2.6; q = mix(vec2(cos(n), sin(n)), q, smoothstep(.01, .1, m)); gl_FragColor = vec4(q, m, 1.); }`;

const POST = `
${GL_COMMON}
varying vec2 vUv; uniform sampler2D tC, tD, tB, tB2, tF; uniform mat4 uInv; uniform vec4 uNF;
uniform int uMode; uniform vec4 uM; uniform vec4 uM2; uniform vec3 uAccP; uniform float uHurt, uZoom, uSlow, uQ, uImp; uniform vec4 uShk[3], uHaze; uniform vec2 uImC; uniform vec4 uMood;
#ifdef FIELD
uniform vec4 uFire[4];
#endif

float lz(vec2 u){ float d = texture2D(tD, u).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
// Ink line where depth bends or the object changes.
float edge(vec2 u, float r){
  vec2 p = r / uRes; float z = lz(u), i = texture2D(tC, u).a, e = 0., fi = 1. - step(.99, i); if (z > 160.) z = 160.;
  for (int k = 0; k < 4; k++) { vec2 o = k == 0 ? vec2(1., 0.) : k == 1 ? vec2(0., 1.) : k == 2 ? vec2(.7, .7) : vec2(.7, -.7); float a = min(lz(u + o * p), 160.), b = min(lz(u - o * p), 160.); e = max(e, fi * smoothstep(.02 + z * .0008, .06 + z * .0016, abs(a + b - 2. * z) / z));
    float ia = texture2D(tC, u + o * p).a, ib = texture2D(tC, u - o * p).a; e = max(e, step(.012, abs(ia - i) + abs(ib - i)) * .8);
#ifdef VELLUM
    if (abs(i - .0654) + abs(ia - .0654) + abs(ib - .0654) < .015) e = 0.; // open ground seen edge-on is not an outline
#endif
  }
  return e * max(1. - fi, smoothstep(110., 34., z));
}
// Comic pen: heavy brush on silhouettes, fine nib where colours meet.
float pen(vec2 u, float wb, float wf){
  vec2 pb = wb / uRes, pf = wf / uRes; float z = min(lz(u), 160.), i = texture2D(tC, u).a, e = 0., fi = 1. - step(.99, i);
  for (int k = 0; k < 4; k++) { vec2 o = k == 0 ? vec2(1., 0.) : k == 1 ? vec2(0., 1.) : k == 2 ? vec2(.7, .7) : vec2(.7, -.7); float a = min(lz(u + o * pb), 160.), b = min(lz(u - o * pb), 160.); e = max(e, fi * smoothstep(.02 + z * .0008, .06 + z * .0016, abs(a + b - 2. * z) / z));
    float ia = texture2D(tC, u + o * pf).a, ib = texture2D(tC, u - o * pf).a; e = max(e, step(.012, abs(ia - i) + abs(ib - i)) * .85); }
  return e * max(1. - fi, smoothstep(120., 40., z));
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 srgb(vec3 c){ return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 fxaa(vec2 u){
  vec2 p = 1. / uRes; vec3 m = texture2D(tC, u).rgb; float a = lum(texture2D(tC, u + vec2(-1., -1.) * p).rgb), b = lum(texture2D(tC, u + vec2(1., -1.) * p).rgb), c = lum(texture2D(tC, u + vec2(-1., 1.) * p).rgb), d = lum(texture2D(tC, u + p).rgb), l = lum(m);
  float mn = min(l, min(min(a, b), min(c, d))), mx = max(l, max(max(a, b), max(c, d))); if (mx - mn < .06 * mx + .01) return m;
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03, .008)); g = clamp(g * k, -6., 6.) * p;
  return .5 * (texture2D(tC, u - g * .17).rgb + texture2D(tC, u + g * .17).rgb);
}
#if WORLD == 4
vec4 strokes(vec2 px, float s, float seed){
  vec2 ic = floor(px / s); float best = -1.; vec4 o = vec4(0.);
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    vec2 c0 = ic + vec2(float(i), float(j)); vec4 r = texelFetch(tN, ivec2(mod(c0 + seed, 256.)), 0); vec2 c = (c0 + .5 + (r.xy - .5) * .7) * s;
    vec2 cu = c / uRes; vec4 f = texture2D(tF, cu); float th = .5 * atan(f.y, f.x) + (r.z - .5) * .55; vec2 d = rot(-th) * (px - c) / s;
    float br = texture2D(tN, vec2(d.x * .012 + r.x, d.y * .085 + r.y)).z; float m = smoothstep(1.12, .8, abs(d.x) / 1.05 + (br - .5) * .55) * smoothstep(1., .62, abs(d.y) / .52 + (br - .5) * .3);
    if (m > .4 && r.w > best) { best = r.w; vec3 k = texture2D(tC, cu).rgb; o = vec4(k * (.84 + .32 * r.y) + (r.z - .5) * .03, m * (.5 + br * .7)); }
  }
  return o;
}
#endif
vec3 style(vec2 uv){
  vec2 px = uv * uRes; float S = uRes.y / 900.; float vg = length((uv - .5) * vec2(1.1, 1.)); 
#if WORLD == 0
  vec2 q = px / S; vec2 u = uv + (vec2(n1(q * .11), n2(q * .11)) - .5) * 5. * S / uRes; vec4 c = texture2D(tC, u); vec3 bl = texture2D(tB, u).rgb; float l = pow(lum(c.rgb), .4545), lb = pow(lum(bl), .4545);
  float g = n1(q * .5) * .35 + n2(q * .13) * .4 + n1(q * .035) * .25, d = 1. - l + (g - .5) * .26;
  float w = smoothstep(.16, .25, d) * .10 + smoothstep(.34, .42, d) * .22 + smoothstep(.54, .62, d) * .26 + smoothstep(.72, .80, d) * .34; w += clamp(lb - l, 0., .4) * .55 * smoothstep(.2, .6, d); w -= clamp(l - lb, 0., .3) * .3;
  float th = .6 + 1.9 * smoothstep(.3, .7, n2(q * .045)); float e = edge(u, th * S); e *= smoothstep(.16, .42, n1(q * vec2(.7, .22)) * .7 + n2(q * .06) * .5);
#ifdef VELLUM
  { float ph = (q.x + q.y * .8) * .215 + (n1(q * .02) - .5) * 2.4, ln = abs(fract(ph) - .5) * 2., ph2 = (q.x - q.y * .9) * .215 + (n2(q * .02) - .5) * 2., l2 = abs(fract(ph2) - .5) * 2.;
    float sh1 = smoothstep(.30, .66, d), sh2 = smoothstep(.56, .84, d); w = w * .62 + .55 * smoothstep(1. - sh1 * .62 + .1, 1. - sh1 * .62 - .1, 1. - ln) * step(.02, sh1) + .4 * smoothstep(1. - sh2 * .5 + .1, 1. - sh2 * .5 - .1, 1. - l2) * step(.02, sh2); }
#endif
  float ink = clamp(max(w, e * .96), 0., 1.); float fib = n1(q * vec2(.9, .12)) * .5 + n2(q * vec2(.15, .8)) * .5; vec3 pp = vec3(.945, .905, .815) * (.955 + .075 * fib) - .03 * smoothstep(.75, .9, n1(q * .6)); 
  vec3 o = mix(pp, vec3(.055, .055, .075), ink * (.94 + .1 * (fib - .5))); float rd = smoothstep(.10, .26, pow(c.r, .4545) - pow(max(c.g, c.b), .4545)); o = mix(o, vec3(.83, .13, .08) * (.72 + .5 * g) * mix(.45, 1.12, smoothstep(.15, .75, l)), rd * (1. - e * .75));
#ifdef VELLUM
  { vec3 z = pow(max(c.rgb, 0.), vec3(.4545)); float tone = mix(.42, 1.1, smoothstep(.12, .7, l)), k = 1. - e * .75, bu = smoothstep(.10, .22, z.b - max(z.r, z.g)), gn = smoothstep(.07, .17, z.g - max(z.r, z.b)), gd = smoothstep(.24, .40, min(z.r, z.g * 1.18) - z.b) * (1. - rd);
    o = mix(o, vec3(.13, .26, .56) * (.78 + .5 * g) * tone * 1.1, bu * k); o = mix(o, vec3(.17, .42, .27) * (.8 + .45 * g) * tone * 1.1, gn * k);
    float leaf = .5 + .5 * sin(q.x * .013 + q.y * .021 + n1(q * .03) * 5.); o = mix(o, vec3(.86, .62, .16) * (.8 + .22 * g + .26 * leaf * leaf * leaf) * tone, gd * k); float hh = clamp(ink - .35, 0., 1.) * .6; o *= 1. - hh * max(bu, max(gn, max(gd, rd))) * (1. - e); }
#endif
  if (uMood.x + uMood.y + uMood.z + uMood.w > .01) { // time of day and weather, washed over the finished page
    float zz = lz(uv), far = smoothstep(6., 26., zz), red = rd * (1. - e), fire = step(.99, c.a); vec3 k = o; zz *= 1. - fire;
    vec3 nt = o * mix(vec3(.62, .70, .90), mix(vec3(.30, .37, .60), vec3(.17, .22, .42), uv.y), far); nt = mix(nt, o * vec3(1.05, .62, .5), red * (1. - far) * .8); nt = mix(nt, vec3(.93, .94, .88) * (.86 + .2 * g), red * step(140., zz) * step(.5, uv.y + .12)); { vec2 sc = floor(q / 7.); float st = step(.9965, h21(sc)) * step(140., zz) * step(.62, uv.y); nt += st * smoothstep(3., 1., length(fract(q / 7.) * 7. - 3.5)) * (.35 + .35 * sin(uT * 2. + h21(sc + 3.) * 30.)); } nt = mix(nt, o * vec3(1.2, .95, .9), fire);
#ifdef FIELD
    { vec4 W = uInv * vec4(uv * 2. - 1., texture2D(tD, uv).x * 2. - 1., 1.); vec3 Q = W.xyz / W.w; float hf = 0.; for (int i = 0; i < 4; i++) if (uFire[i].w > .1) hf += pow(max(0., 1. - length((Q - uFire[i].xyz) * vec3(1., .75, 1.)) / (uFire[i].w * (.96 + .04 * sin(uT * (9. + float(i))) * sin(uT * 5.3 + float(i) * 2.)))), 1.3); hf = clamp(hf * 1.35 + (g - .5) * .12 * step(.03, hf), 0., 1.) * (1. - red); nt = mix(nt, o * vec3(1.10, .80, .47), hf); } // firelight on whatever stands near it
#endif
    k = mix(k, nt, uMood.x);
    k = mix(k, o * mix(vec3(1.08, .80, .58), vec3(.78, .56, .66), smoothstep(.1, .95, uv.y + (g - .5) * .2)) * mix(1.06, 1., far), uMood.y * mix(.55, 1., far));
    if (uMood.z > .01) { vec3 w = o * mix(vec3(.90, .93, .96), vec3(.66, .73, .78), far); float rn = 0.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 r = vec2(q.x + q.y * .16, q.y) / vec2(11. + f * 9., 130. + f * 90.); r.y += uT * (6.4 - f * 1.3); float h = h21(vec2(floor(r.x), f)); r.y += h * 9.; float on = step(.72, h21(vec2(floor(r.x), floor(r.y) + f))); rn += on * smoothstep(.10, .0, abs(fract(r.x) - .5) - .02) * smoothstep(0., .4, fract(r.y)) * smoothstep(.75, .4, fract(r.y)) * (.16 + .1 * f); } w = mix(w, w * .35, min(rn, .6)); k = mix(k, w, uMood.z); }
    if (uMood.w > .01) { vec3 w = k * mix(vec3(.95, .98, 1.02), vec3(.74, .80, .88), far); float fl = 0.; for (int i = 0; i < 4; i++) { float f = float(i), s = 34. + f * 26.; vec2 r = (q + vec2(sin(uT * .7 + q.y * .006 + f) * 26. + uT * (12. + f * 9.), uT * (46. + f * 34.))) / s, c = floor(r); vec2 h = vec2(h21(c + f * 7.), h21(c + 31. + f)); fl = max(fl, step(.45, h21(c + 77.)) * smoothstep(.10 + .05 * h.x, .05, length(fract(r) - .2 - .6 * h))); } w = mix(w, vec3(.985, .985, .97), fl); k = mix(k, w, uMood.w); }
    o = k;
  }
  o *= 1. - .34 * smoothstep(.42, .85, vg + (g - .5) * .12); return o;
#elif WORLD == 1
  vec2 d = (uv - .5) * (.0022 + .004 * dot(uv - .5, uv - .5) + uHurt * .012); vec3 c = fxaa(uv); c.r = texture2D(tC, uv + d).r * .7 + c.r * .3; c.b = texture2D(tC, uv - d).b * .7 + c.b * .3; vec3 st = vec3(0.); for (int i = 1; i < 5; i++) { float k = float(i) * .018; st += (texture2D(tB2, uv + vec2(k, 0.)).rgb + texture2D(tB2, uv - vec2(k, 0.)).rgb) * (.16 / float(i)); } c += texture2D(tB, uv).rgb * .42 + texture2D(tB2, uv).rgb * .34 + st * vec3(.5, .75, 1.1);
  vec2 r = px / S; float rain = 0.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 k = vec2(r.x / (9. + f * 7.) + r.y * .012, r.y / (150. + f * 110.) + uT * (5.2 - f * 1.1)); float h = h21(vec2(floor(k.x), f)); k.y += h * 9.; float on = step(.86, h21(vec2(floor(k.x), floor(k.y)))); rain += on * smoothstep(.12, .0, abs(fract(k.x) - .5) - .02) * smoothstep(.0, .5, fract(k.y)) * smoothstep(1., .6, fract(k.y)) * (.1 + .05 * f); }
  c += rain * vec3(.45, .7, 1.) * .8; c *= 1. - .012 * sin(px.y * 3.1416 / max(1., S * 1.5)); c *= 1.15 - .8 * vg * vg; c = aces(max(c - .006, 0.) * 1.12); c = mix(vec3(lum(c)), c, 1.14); c = max(c, 0.); return srgb(c) + (h21(px + fract(uT)) - .5) * .012;
#elif WORLD == 2
  float z = lz(uv), br = .75 + .55 * n2(px / S * .035); vec3 c = fxaa(uv); { vec2 m = vec2(1.1, .6) * S / uRes * smoothstep(7., 22., z); c.r = mix(c.r, texture2D(tC, uv + m).r, .7); c.b = mix(c.b, texture2D(tC, uv - m).b, .7); }
  float e = pen(uv, mix(1., 2.3, smoothstep(30., 5., z)) * S * br, mix(.7, 1.05, smoothstep(20., 5., z)) * S);
  c = srgb(c); c = mix(vec3(lum(c)), c, 1.14); c *= .975 + .035 * n1(px / S * .8); c = mix(c, vec3(.03, .018, .055), smoothstep(.25, .75, e)); c = c * vec3(1., .99, .955) + vec3(.012, .008, .0); return c * (1. - .22 * smoothstep(.55, .85, vg));
#elif WORLD == 3
  vec3 c = fxaa(uv); float z = lz(uv), bl = smoothstep(9., 34., z) * .75 ; if (float(uMode) < 1.5) bl = max(bl + smoothstep(7., 3.2, z), smoothstep(.36, .52, abs(uv.y - .46)) * .85); bl = clamp(bl, 0., 1.); c = mix(c, texture2D(tB, uv).rgb, bl); vec3 b2 = texture2D(tB2, uv).rgb; c += max(b2 - .55, 0.) * .5; c *= 1.06; c = srgb(c / (1. + max(c - .75, 0.) * .55)); c = mix(vec3(lum(c)), c, 1.1); c = mix(c, c * c * (3. - 2. * c), .35); return c * (1.04 - .38 * vg * vg);
#else
  vec3 b = texture2D(tB, uv).rgb; vec4 tt = texture2D(tC, uv); vec3 t = tt.rgb; vec2 e1 = 2.5 * S / uRes; float ob = step(.5, max(tt.a, max(max(texture2D(tC, uv + e1).a, texture2D(tC, uv - e1).a), max(texture2D(tC, uv + vec2(e1.x, -e1.y)).a, texture2D(tC, uv + vec2(-e1.x, e1.y)).a))));
  float det = max(smoothstep(.02, .10, abs(sqrt(lum(t)) - sqrt(lum(b)))), ob); vec3 c = b; float h = 0.;
  if (det > .3) { vec4 B = strokes(px, mix(6.4, 3.6, ob) * S * uQ, 91.); c = B.a > 0. ? B.rgb : mix(b, t, ob); h = .35 + B.a * .7; if (ob > .5) c = mix(c, t, tt.a > .5 ? .62 : .1); } else { vec4 A = strokes(px, 15. * S * uQ, 0.); c = A.a > .01 ? A.rgb : b; h = A.a; }
  vec2 g = vec2(dFdx(h), dFdy(h)); float li = clamp(dot(g, vec2(-.6, .75)), -.35, .35); c = srgb(c * 1.12); c = mix(vec3(lum(c)), c, 1.28); c += li * .42 * (.35 + lum(c)); float cv = n1(px * .5) * .5 + .5 * n2(px * .55); c *= .95 + .09 * cv; return c * (1.05 - .5 * vg * vg);
#endif
}
void main(){
  vec2 uv = vUv; float eg = 0., wl = 0.;
  if (uMode == 1) {
    float d = texture2D(tD, uv).x; vec4 w = uInv * vec4(uv * 2. - 1., d * 2. - 1., 1.); vec3 P = w.xyz / w.w; vec3 r = P - uEye; float L = length(r); if (L > 75.) P = uEye + r / L * 75.;
    float a = atan(P.x - uM.x, P.z - uM.z); float dd = uM.w - length(P - uM.xyz) + (n1(vec2(a * 26., uT * 40.)) - .5) * (.4 + uM.w * .05) ; if (dd < 0.) discard; eg = exp(-dd * 26. / (3. + uM.w)); 
  } else if (uMode == 2) {
    vec2 p = uv - .5; if (uM.w > .5) p = p.yx * vec2(-1., 1.); p.x += p.y * uM.y; float x = (p.x + .5) * 5. - uM.x; if (x < 0. || x > 1.) discard; wl = smoothstep(uM.z, uM.z * .55, min(x, 1. - x)); 
  } else if (uMode == 3) {
    vec2 p = (uv - uM.zw) * vec2(uRes.x / uRes.y, 1.); float a = fract((atan(p.y, p.x) + uM.y) / 6.28318) * 5. - uM.x; if (a < 0. || a > 1.) discard; float s = min(a, 1. - a) * length(p) * 1.25; wl = smoothstep(.0085, .004, s);
  }
  if (uZoom > 0.) { vec2 d = uv - .5; uv = .5 + d * (1. - uZoom * .06 * (1. - dot(d, d))); }
  vec2 asp = vec2(uRes.x / uRes.y, 1.);
  for (int i = 0; i < 3; i++) if (uShk[i].w > 0.) { vec2 d = (uv - uShk[i].xy) * asp; float l = length(d), q = (l - uShk[i].z) / (.018 + uShk[i].z * .22); uv -= d / (l + 1e-4) / asp * exp(-q * q) * uShk[i].w * (1. + .5 * q); }
  if (uHaze.w > .001) { vec2 d = (uv - uHaze.xy) * asp; float k = smoothstep(uHaze.z, 0., length(d)) * uHaze.w; uv += (vec2(n1(vec2(uv.x * 34., uv.y * 22. - uT * 9.)), n2(vec2(uv.x * 30. + 9., uv.y * 24. - uT * 11.))) - .5) * .02 * k; }
  vec3 c = style(clamp(uv, .001, .999));
  if (uImp > .5) { // impact frame: two tones and speed lines
    vec2 d = (vUv - uImC) * asp; float l = length(d), g = atan(d.y, d.x), ray = n1(vec2(g * 38., floor(uT * 20.) * 7.)) * .6 + n2(vec2(g * 90., 3.)) * .4, k = lum(c); float th = .46 + (ray - .5) * 1.5 * smoothstep(.12, .75, l), m = step(th, k); float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
#if WORLD == 0
    c = mix(vec3(.045, .04, .05), vec3(.96, .92, .83), 1. - m); if (c.r > .5 || sat > .42) c = mix(c, vec3(.82, .10, .06), step(.42, sat));
#else
    c = mix(vec3(.02, .015, .05), mix(vec3(1.), uAccP, step(.35, sat) * .85), m);
#endif
  }
  c = mix(c, c * vec3(1., .3, .25), uHurt * smoothstep(.3, .75, length(vUv - .5)) * .85); if (uSlow > 0.) { float v = smoothstep(.25, .8, length(vUv - .5)); c = mix(c, mix(c, uAccP, .5), v * uSlow * .6); }
  if (uMode == 1) c = mix(c, uAccP * (.75 + .5 * eg) + eg * eg * .55, clamp(eg * 1.1, 0., 1.)); 
  if (uMode > 1) c = mix(c, vec3(1.), wl);
  gl_FragColor = vec4(c, 1.);
}`;

const GFX = {
  scale: .8, W: 1, H: 1, worlds: [], quality: 1,
  init(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false; R.debug.checkShaderErrors = /[?&]debug/.test(location.search);
    this.scene = new THREE.Scene(); this.scene.matrixAutoUpdate = false; this.cam = new THREE.PerspectiveCamera(50, 1, .25, 400); this.cam.layers.enable(1);
    this.rcam = new THREE.PerspectiveCamera(); this.rcam.matrixAutoUpdate = false;
    this.sh = new THREE.OrthographicCamera(-17, 17, 17, -17, 1, 90); this.sh.layers.set(1);
    const dt = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
    this.shRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: dt }); U.tSh.value = dt;
    this.shMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', uniforms: { uT: U.uT, uGrow: { value: 0 } }, side: THREE.DoubleSide });
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o));
    this.rt = rt({ depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.ref = rt({ depthBuffer: true }); U.tRef.value = this.ref.texture;
    this.b = [rt(), rt()]; this.c = [rt(), rt()]; this.f = rt();
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    const fs = (f, u, d) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: f, uniforms: Object.assign({ tN: U.tN, uT: U.uT, uRes: U.uRes, uEye: U.uEye, uSun: U.uSun, uBeat: U.uBeat }, u), defines: d || {}, depthTest: false, depthWrite: false });
    this.blur = fs(BLUR, { tC: { value: null }, uD: { value: new THREE.Vector2() }, uTh: { value: 0 } }); this.flow = fs(FLOW, { tC: { value: null }, uPx: { value: new THREE.Vector2() } });
    const P = this.P = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, tB: { value: null }, tB2: { value: null }, tF: { value: this.f.texture }, uInv: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector4(.25, 400, 0, 0) }, uMode: { value: 0 }, uM: { value: new THREE.Vector4() }, uM2: { value: new THREE.Vector4() }, uAccP: { value: V3() }, uHurt: { value: 0 }, uMood: { value: new THREE.Vector4(0, 0, 0, 0) }, uFire: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uZoom: { value: 0 }, uSlow: { value: 0 }, uQ: { value: 1 }, uShk: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uHaze: { value: new THREE.Vector4() }, uImp: { value: 0 }, uImC: { value: new THREE.Vector2(.5, .5) } };
    for (let w = 0; w < 5; w++) {
      const g = new THREE.Group(); g.visible = false; this.scene.add(g);
      const fog = { value: lin(FOG[w][0]) }, k = { value: FOG[w][1] };
      const mk = (o = {}, dy = 0) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VERT, fragmentShader: FRAG, defines: VD(w), uniforms: Object.assign({ uFog: fog, uFogK: k, uTint: { value: V3(1, 1, 1) }, uFlash: { value: 0 }, uGhost: { value: 0 }, uId: { value: 0 }, uDis: { value: 0 }, uRim: { value: 0 }, uAng: { value: 0 }, uDark: { value: 0 }, uGrow: { value: 0 }, uDyn: { value: dy } }, U) }, o));
      const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }', fragmentShader: SKYFRAG, defines: VD(w), uniforms: Object.assign({ uFog: fog }, U), side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -5; sky.frustumCulled = false; g.add(sky);
      this.worlds.push({ g, st: mk(), dy: mk({}, 1), stD: mk({ side: THREE.DoubleSide }), dyD: mk({ side: THREE.DoubleSide }, 1), post: fs(POST, P, VD(w)), acc: lin(parseInt(ACC[w].slice(1), 16)), accS: V3(...[1, 3, 5].map(i => parseInt(ACC[w].substr(i, 2), 16) / 255)), upd: [], ground: null });
    }
    this.focus = V3(); this.resize();
  },
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5); let s = this.scale * d; const mx = 1600 / Math.max(w, h); s = Math.min(s, mx);
    this.W = Math.max(64, Math.round(w * s)); this.H = Math.max(64, Math.round(h * s)); this.R.setPixelRatio(1); this.R.setSize(this.W, this.H, false);
    const { W, H } = this, q = (t, k) => t.setSize(Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k)));
    q(this.rt, 1); q(this.ref, 2.6); this.b.forEach(t => q(t, 4)); this.c.forEach(t => q(t, 14)); q(this.f, 4); U.uRes.value.set(W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  },
  // A drawable whose look (flash, ghost, id...) comes from `st`.
  mesh(w, geo, st, o = {}) {
    const W = this.worlds[w], m = o.skin ? new THREE.SkinnedMesh(geo, o.dbl ? W.dyD : W.dy) : new THREE.Mesh(geo, o.mat || (st ? (o.dbl ? W.dyD : W.dy) : o.dbl ? W.stD : W.st)); m.frustumCulled = !!o.cull; m.matrixAutoUpdate = false;
    if (o.skin) m.bind(o.skin, new THREE.Matrix4());
    if (o.cast !== false && st) m.layers.enable(1); if (st) m.onBeforeRender = (r, s, c, g, mat) => { const u = mat.uniforms; if (!u.uFlash) return; u.uFlash.value = st.flash || 0; if (st.tint) u.uTint.value = st.tint; u.uGhost.value = w === st.world || st.world === undefined ? 0 : st.ghost === undefined ? 1 : st.ghost; u.uId.value = st.id || 0; u.uDis.value = st.dis || 0; u.uRim.value = st.rim || 0; u.uAng.value = st.ang || 0; u.uDark.value = st.dark || 0; u.uGrow.value = 0; mat.uniformsNeedUpdate = true; };
    W.g.add(m); return m;
  },
  pass(mat, rt) { this.q.material = mat; this.R.setRenderTarget(rt); this.R.render(this.qs, this.qc); },
  world(w, sc) {
    const R = this.R, W = this.worlds[w], S = this.scene, cam = this.cam; RW = w; this.worlds.forEach((q, i) => { q.g.visible = i === w; });
    for (const f of W.upd) f(U.uT.value);
    U.uSun.value.copy(SUN[w]); U.uAccW.value.copy(W.acc); U.uEye.value.copy(cam.position);
    const c = this.sh; c.position.copy(this.focus).addScaledVector(SUN[w], 45); c.lookAt(this.focus); c.updateMatrixWorld(); U.uShM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    S.overrideMaterial = this.shMat; R.setRenderTarget(this.shRT); R.clear(); R.render(S, c); S.overrideMaterial = null;
    if (w === NEON) { // wet street: draw the city again from below
      const r = this.rcam, p = cam.position; W.ground.visible = false; r.projectionMatrix.copy(cam.projectionMatrix); r.projectionMatrixInverse.copy(cam.projectionMatrixInverse); r.position.set(p.x, -p.y, p.z);
      const d = V3(0, 0, -1).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion); r.up.set(u.x, -u.y, u.z).negate(); r.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); r.updateMatrix(); r.updateMatrixWorld(true);
      U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(r.projectionMatrix).multiply(r.matrixWorldInverse); const t = U.tRef.value; U.tRef.value = NOISE; r.layers.set(0); R.setRenderTarget(this.ref); R.clear(); R.render(S, r); U.tRef.value = t; W.ground.visible = true;
    }
    const rt = this.rt; if (sc) { rt.scissorTest = true; rt.scissor.set(...sc); } else rt.scissorTest = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(S, cam); W.g.visible = false;
    const b = this.blur, B = this.b, C = this.c, bw = B[0].width, bh = B[0].height, u = b.uniforms; const step = (src, dst, x, y, th) => { u.tC.value = src.texture; u.uD.value.set(x, y); u.uTh.value = th || 0; this.pass(b, dst); };
    if (w !== COMIC) { step(rt, B[1], .9 / bw, 0, w === NEON ? .75 : 0); step(B[1], B[0], 0, .9 / bh); if (w === NEON || w === VOX) { step(B[0], C[1], 1.1 / C[0].width, 0); step(C[1], C[0], 0, 1.1 / C[0].height); step(C[0], C[1], 1.6 / C[0].width, 0); step(C[1], C[0], 0, 1.6 / C[0].height); } }
    if (w === OIL) { this.flow.uniforms.tC.value = B[0].texture; this.flow.uniforms.uPx.value.set(1 / bw, 1 / bh); this.pass(this.flow, this.f); }
    this.P.tB.value = B[0].texture; this.P.tB2.value = C[0].texture;
  },
  out(w, mode, m) { const P = this.P; P.uMode.value = mode; if (m) P.uM.value.set(...m); P.uAccP.value.copy(this.worlds[w].accS); P.uInv.value.copy(this.cam.matrixWorld).multiply(this.cam.projectionMatrixInverse); this.pass(this.worlds[w].post, null); },
  // views: [{ w, mode, m, sc }]
  frame(views) { this.R.info.reset(); for (const v of views) { if (v.cam) v.cam(this.cam); this.world(v.w, v.sc); this.out(v.w, v.mode || 0, v.m); } }
};
let RW = 0;
