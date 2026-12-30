'use strict';
// SHIELD BROTHERS, cinematic look, part three: light. Shaders only.
// One sun, a sky that lights everything through PMREM, three shadow cascades, measured materials (GGX), light shafts, ambient
// occlusion, bloom on highlights only, ACES. The recipe comes from Riftblade's Campaign; men, ford and first-person arms are new.
SBC.GL = (() => {
  const MTL = SBC.MTL;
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
  const UN = `
uniform sampler2DShadow tShA; uniform mat4 uCM[3]; uniform vec4 uCK; uniform sampler2D tEnv; uniform vec3 uSunC, uZen, uHor, uGlow; uniform vec4 uAir; uniform float uWetK, uSnow, uNight, uRays; uniform vec2 uCl; uniform float uBolt;`;
  const SMOOTHN = `
#ifndef LEVEL
#define LEVEL 2
#endif
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return texture2D(tN, (i + f + .5) / 256.).x; }
#if LEVEL > 0
float sf(vec2 p){ return sn(p) * .5 + sn(p * 2.03 + 17.) * .26 + sn(p * 4.1 + 5.) * .14 + sn(p * 8.3 + 31.) * .07 + sn(p * 16.9) * .03; }
#else
float sf(vec2 p){ return sn(p) * .55 + sn(p * 2.03 + 17.) * .29 + sn(p * 4.1 + 5.) * .16; }
#endif
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
  // The sky: scattered light, the glow around the sun, two decks of clouds lit from the side, ridges on the horizon.
  const SKY = `
vec3 sky(vec3 d, float full){
  float e = max(d.y, 0.), s = max(dot(d, uSun), 0.), sh = max(dot(normalize(vec3(d.x, .001, d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.);
  vec3 c = mix(uHor, uZen, 1. - exp(-e * 3.6)); c = mix(c, uGlow, clamp(pow(sh, 3.) * exp(-e * 4.6) * .82 + pow(s, 10.) * .30, 0., 1.));
  c += uSunC * (pow(s, 40.) * .035 + pow(s, 420.) * .16);
  if (uNight > .5) { vec2 q = d.xz / (d.y + .35) * 58.; vec2 g = floor(q); float h = h21(g); c += vec3(.8, .9, 1.) * step(.955, h) * smoothstep(.16, .0, length(fract(q) - .3 - .4 * vec2(h21(g + 3.), h21(g + 7.)))) * smoothstep(.04, .3, d.y) * (.12 + .5 * fract(h * 77.)) * full; }
  float cv_ = 0.; if (d.y > .004) {
    float k = 1. / (d.y + .10); vec2 p = d.xz * k * 1.5 + vec2(uT * .006, uT * .003); vec2 l = normalize(uSun.xz + 1e-4) * .16; float w = sf(p * .55 + 4.); float f0 = sf(p + w * 1.3), f1 = sf(p + l + w * 1.3), th = 1. - uCl.x, wd = .24;
#if LEVEL > 0
    if (full > .5) { vec2 q = p + w * 1.3; float n1 = abs(sn(q * 3.3 + 3.) * 2. - 1.), n2 = abs(sn(q * 7.9 + 11. + w * 2.) * 2. - 1.), n3 = sf(q * 15. + 5.), k2 = smoothstep(.03, .22, d.y); vec2 q1 = q + l * .55; f0 += ((n1 - .5) * -.13 + (n2 - .5) * -.07 + (n3 - .5) * .10) * k2; f1 += ((abs(sn(q1 * 3.3 + 3.) * 2. - 1.) - .5) * -.17 + (abs(sn(q1 * 7.9 + 11. + w * 2.) * 2. - 1.) - .5) * -.10) * k2; wd = .20; }
#endif
    float a = smoothstep(th * .74, th * .74 + wd, f0), b = smoothstep(th * .74, th * .74 + .40, f1), lit = exp(-b * 2.4) * .92 + .08;
    vec3 far = mix(uHor, uZen, .35), day = mix(uGlow * 1.05, uSunC * .20 + uHor * .55, smoothstep(.02, .4, d.y)); vec3 o = mix(far * .50 + uZen * .12, day * uCl.y * (1. + 1.5 * pow(s, 6.)), lit); o += uSunC * .16 * pow(s, 24.) * (1. - a) ; c = mix(c, o, a * smoothstep(.004, .12, d.y) * .96); cv_ = a;
    vec2 r = d.xz * k * vec2(1.1, 3.2) + 21.; float ci = smoothstep(.44, .86, sf(vec2(r.x * .7 + r.y * .35, r.y * 1.4))) * (1. - a) * smoothstep(.05, .3, d.y); c = mix(c, mix(uHor * 1.25, uGlow * .8, pow(s, 2.)), ci * .34);
  }
  if (full > .5) {
    float m = smoothstep(.99965, .99994, s); m *= m; c += uSunC * (uNight > .5 ? 3.4 : 26.) * m * (1. - .985 * cv_) * smoothstep(-.01, .02, d.y);
    float a = atan(d.x, d.z) * 6.; for (int i = 0; i < 3; i++) { float f = float(i); float h = .070 - f * .020 + (sn(vec2(a * (1.1 + f * .9) + f * 31., f * 9.)) - .5) * (.066 - f * .012) + (sn(vec2(a * (5. + f * 4.) + f * 7., 3.)) - .5) * .012 + (sn(vec2(a * (34. + f * 20.), 8.)) - .5) * .0035 * f; vec3 hz = mix(uHor, uGlow, pow(sh, 3.) * .82); vec3 r = mix(vec3(.030, .040, .034) * (uHor + .15), hz, .80 - f * .17 + (.18 + f * .15) * smoothstep(.062, -.002, d.y)); c = mix(c, r, smoothstep(h + .0016, h - .0016, d.y)); }
  }
  if (d.y < 0.) { vec3 g = (uSunC * max(uSun.y, 0.) * .32 + mix(uHor, uZen, .5)) * vec3(.115, .110, .070); if (uSnow > .5) g *= 6.; if (full > .5) g = mix(g, mix(uHor, uGlow, pow(sh, 3.) * .82), .93); c = mix(c, g, full > .5 ? smoothstep(.0, -.004, d.y) : smoothstep(.02, -.08, d.y)); }
  return c;
}`;
  const LIT = `
vec3 cas(vec3 w, vec3 n, out float lay){
  for (int i = 0; i < 3; i++) { vec3 s = (uCM[i] * vec4(w + n * uCK[i], 1.)).xyz; float x0 = float(i) / 3.; vec2 q = vec2((s.x - x0) * 3., s.y); if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) > .015 && s.z < 1.) { lay = float(i); return s; } } lay = -1.; return vec3(0.);
}
float shade(vec3 w, vec3 n){
  float l; vec3 s = cas(w, n, l); if (l < 0.) return 1.; s.z -= l < 1.5 ? .00022 + .0001 * l : .0011; float t = 1. / uCK.w, o = 0.;
#if LEVEL > 1
  float R = (l < .5 ? 2.3 : 1.7); for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., a = float(i) * 2.39996; o += texture(tShA, s + vec3(vec2(cos(a) * .3333, sin(a)) * sqrt(f) * R * t, 0.)); } return o / 12.;
#else
  for (int i = 0; i < 4; i++) o += texture(tShA, s + vec3((mod(float(i), 2.) - .5) * t * .4667, (float(i / 2) - .5) * t * 1.4, 0.)); return o * .25;
#endif
}
#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_TEXEL_WIDTH .0013020833
#define CUBEUV_TEXEL_HEIGHT .0009765625
#define CUBEUV_MAX_MIP 8.0
#include <cube_uv_reflection_fragment>
vec3 env(vec3 d, float r){ return textureCubeUV(tEnv, d, r).rgb; }
vec3 airlight(vec3 v, float d, out float f){ // v from the eye
  float h0 = max(uEye.y, 0.), h1 = max(uEye.y + v.y * d, 0.), k = uAir.y; float a = abs(h1 - h0) < .02 ? exp(-k * h0) : (exp(-k * h0) - exp(-k * h1)) / (k * (h1 - h0)); f = 1. - exp(-uAir.x * d * (.35 + 1.1 * max(a, 0.)));
  float s = max(dot(v, uSun), 0.), sh = max(dot(normalize(v.xz + 1e-4), normalize(uSun.xz + 1e-4)), 0.); vec3 c = mix(uHor, uGlow, pow(sh, 3.) * .82); 
#if LEVEL < 2
  c += uSunC * pow(s, 14.) * .05;
#endif
  return c * uAir.z;
}`;
  const VERT2 = `
attribute vec3 aCol; attribute vec4 aFx, aMt; attribute float aSw;
varying vec3 vC, vN, vW, vR, vRn; varying vec4 vF, vM; uniform float uT, uGust; uniform vec3 uDye[6];
#ifdef MEN
attribute vec4 iA, aBi, aBw; uniform highp sampler2D tPose; // iA: row in the pose texture, army, chance, blow
mat4 slot(float b){ int x = int(b + .5) * 3, y = int(iA.x + .5); vec4 p = texelFetch(tPose, ivec2(x, y), 0), q = texelFetch(tPose, ivec2(x + 1, y), 0), r = texelFetch(tPose, ivec2(x + 2, y), 0); return mat4(p.x, q.x, r.x, 0., p.y, q.y, r.y, 0., p.z, q.z, r.z, 0., p.w, q.w, r.w, 1.); }
#endif
#ifdef VM
uniform mat4 uVP; uniform float uArmy;
#endif
void main(){
  vC = aCol; vF = aFx; vM = aMt; vR = position; vRn = normal; vec4 w = vec4(position, 1.); vec3 n = normal;
#if defined(MEN) || defined(VM)
  float mx = max(aCol.x, max(aCol.y, aCol.z));
#ifdef MEN
  float army = iA.y, luck = iA.z;
#else
  float army = uArmy, luck = .37;
#endif
  float mn = min(aCol.x, min(aCol.y, aCol.z)); if (mx > 1.01 || mx > .72 && mn < mx * .35) { vec3 k = aCol - mn; int q = int(army + .5) * 3; vC = (uDye[q] * k.x + uDye[q + 1] * k.y + uDye[q + 2] * k.z) / (k.x + k.y + k.z) * (.84 + .30 * fract(luck * 13.7)); } else if (aMt.z > 39.5 && aFx.y < .5) { float q = fract(luck * 5.3), old = step(.88, fract(luck * 29.)); if (aMt.x < -.5 && aMt.y > .2) vC = mix(vC * (.45 + 1.05 * q), vec3(.34, .33, .31), old); else if (aMt.x > .5) { vC *= .84 + .22 * fract(luck * 17.); vM.y = mix(aMt.y * (.45 + 1.05 * q), .42, old); } else vC *= .80 + .38 * fract(luck * 23.); }
  if (abs(aMt.z - 31.) < .5) vM.w = aMt.w + army;
#endif
#ifdef MEN
  mat4 S = slot(aBi.x) * aBw.x; if (aBw.y > .002) S += slot(aBi.y) * aBw.y; if (aBw.z > .002) S += slot(aBi.z) * aBw.z; if (aBw.w > .002) S += slot(aBi.w) * aBw.w; w = S * w; n = mat3(S) * n;
#endif
#ifdef VM
  if (aMt.z > 39.5) vR.y += 3.;
#endif
  #ifdef USE_INSTANCING
  w = instanceMatrix * w; n = mat3(instanceMatrix) * n; vM.w = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17 + aMt.w);
  #endif
  w = modelMatrix * w; n = mat3(modelMatrix) * n;
  if (aSw > 0.) { float q = w.x * .35 + w.z * .27, g = .7 + .5 * sin(uT * .37 + q * .3); w.x += aSw * uGust * g * (sin(uT * 1.7 + q) * .10 + sin(uT * 4.1 + q * 3. + position.y * 2.) * .04); w.z += aSw * g * (cos(uT * 1.3 + q) * .06 + sin(uT * 5.3 + position.y * 3. + q * 4.) * .03); }
  vN = n; vW = w.xyz;
#ifdef VM
  gl_Position = uVP * viewMatrix * w; gl_Position.z = (gl_Position.z / gl_Position.w * .008 - .991) * gl_Position.w;
#else
  gl_Position = projectionMatrix * viewMatrix * w;
#endif
}`;
  // Grass that grows around whoever walks: the patch wraps about the eye, height and density come from the terrain.
  const GRASSV = `
attribute vec4 iG; attribute vec4 aB; varying vec3 vC, vN, vW, vR, vRn; varying vec4 vF, vM; uniform float uT; uniform sampler2D tN, tH; uniform vec4 uHb; uniform vec3 uGr; uniform vec3 uFeet[8], uBlade; uniform vec2 uMid;
void main(){
  float S = uGr.x; vec2 p = iG.xy * S; p += S * floor((uMid - p) / S + .5); vec4 h = texture2D(tH, (p - uHb.xy) / uHb.zw); float d = length(p - uMid) / S, k = smoothstep(.49, .36, d) * step(iG.z, h.y * 1.25 - .15) * uGr.z; if (k < .02 || h.y < .1) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float a = iG.w * 6.2832 + aB.z, c = cos(a), s = sin(a), y = position.y, z = (.55 + .75 * fract(iG.z * 71.)) * (.6 + .4 * aB.w) * k * uGr.y * (.55 + .6 * h.y); vec2 b = p + mat2(c, s, -s, c) * aB.xy * (.6 + .4 * uGr.x / 16.); vec2 f = vec2(cos(a + aB.w * 9.), sin(a + aB.w * 9.));
  float gu = texture2D(tN, (p * .9 + vec2(uT * 1.6, uT * .7)) / 256. * 2.).x; vec2 le = f * (.16 + .30 * aB.w) + vec2(.75, .35) * (gu - .35) * .55; float cr = 0.; for (int i = 0; i < 8; i++) { vec2 q = b - uFeet[i].xy; float l = length(q), w = smoothstep(uFeet[i].z, uFeet[i].z * .3, l); le += q / (l + .05) * w * 1.1; cr = max(cr, w); } z *= 1. - .62 * cr;
  vec2 sd = vec2(-f.y, f.x) * position.x * (.7 + .5 * uGr.x / 30.); vec3 w = vec3(b.x, texture2D(tH, (b - uHb.xy) / uHb.zw).x - .015, b.y); w.xz += sd + le * y * y * z; w.y += y * z * (1. - .35 * dot(le, le) * y);
  vC = mix(vec3(.050, .068, .020), vec3(.120, .150, .042), aB.w) * mix(vec3(1.), vec3(1.6, 1.22, .92), h.z * fract(iG.z * 37.)); vC = mix(vC, vec3(.22, .185, .085), step(.80, fract(iG.z * 53. + aB.w)) * .8) * uBlade; vN = normalize(vec3(f.x * .30 + le.x * .3, 1., f.y * .30 + le.y * .3)); vW = w; vR = w; vRn = vN; vF = vec4(0., 0., .25 + .75 * y, 0.); vM = vec4(position.x, y, 36., iG.w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
  // Pebbles on the bare soil and flowers in the grass, thrown by the same rule: a square that follows the walker.
  const HEAD_ = `
attribute vec4 iG; varying vec3 vC, vN, vW, vR, vRn; varying vec4 vF, vM; uniform sampler2D tN, tH; uniform vec4 uHb; uniform vec3 uGr; uniform vec2 uMid; uniform float uT, uLevel, uPave, uSnow; uniform vec3 uSoil;
float sp(vec2 p){ return texture2D(tN, (p + .5) / 256.).x; }`;
  const STONEV = `${HEAD_}
void main(){
  float S = uGr.x; vec2 p = iG.xy * S; p += S * floor((uMid - p) / S + .5); vec2 b = (p - uHb.xy) / uHb.zw; vec4 h = texture2D(tH, b); float d = length(p - uMid) / S, k = smoothstep(.49, .38, d) * smoothstep(.45, .05, h.y) * smoothstep(.36, .62, sp(p * .55) * .7 + .3 * iG.z);
  if (k < .06 || b.x < .01 || b.y < .01 || b.x > .99 || b.y > .99 || uPave > .5 && abs(p.x) < 2.8) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float q = fract(iG.z * 57.), z = uGr.y * (.22 + q * q * q * 1.7) * k, a = iG.w * 6.2832, c = cos(a), s = sin(a), j = fract(sin(dot(position + iG.zwz * 7., vec3(41.3, 17.7, 29.1))) * 437.5); vec3 v = position * (.78 + .40 * j) * vec3(1. + .5 * fract(iG.w * 31.), .58, 1.); v.xz = mat2(c, s, -s, c) * v.xz; vec3 n = normalize(v * vec3(1., 2.2, 1.)); vec3 w = vec3(p.x, h.x + z * .12, p.y) + v * z;
  vC = mix(vec3(.20, .17, .135), vec3(.36, .34, .31), fract(iG.w * 13.)) * (.7 + .5 * fract(iG.z * 91.)) * mix(vec3(1.), uSoil, .6); vN = n; vRn = n; vW = w; vR = w; vF = vec4(0., 0., clamp(.42 + (v.y + .3) * 1.1, .25, 1.), 0.); vM = vec4(w.x + w.y, w.z + w.y * .7, 9., iG.w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
  const FLOWV = `${HEAD_}
void main(){
  float S = uGr.x; vec2 p = iG.xy * S; p += S * floor((uMid - p) / S + .5); vec4 h = texture2D(tH, (p - uHb.xy) / uHb.zw); float d = length(p - uMid) / S, cl = sp(p * .16 + 40.), k = smoothstep(.49, .36, d) * smoothstep(.55, .9, h.y) * smoothstep(.50, .60, cl + .12 * (iG.z - .5)) * (1. - uSnow);
  if (k < .1) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float a = iG.w * 6.2832, c = cos(a), s = sin(a), H = uGr.y * (.65 + .7 * fract(iG.z * 71.)) * k, y = position.y, gu = sp((p * .9 + vec2(uT * 1.6, uT * .7)) * 2.); vec2 le = (vec2(c, s) * .12 + vec2(.75, .35) * (gu - .35) * .5) * y * y * H; float head = step(1.5, position.z), z = .017 + .012 * fract(iG.z * 19.);
  vec3 w; if (head > .5) { vec3 q = vec3(position.x, 0., position.z - 3.); q.y = dot(q, q) * .35; q.xz = mat2(c, s, -s, c) * q.xz; q = vec3(q.x, q.y + q.z * .45, q.z * .9 - q.y * .3); w = vec3(p.x + le.x, h.x + H, p.y + le.y) + q * z; } else w = vec3(p.x + le.x + c * position.x, h.x + y * H, p.y + le.y + s * position.x);
  float t = fract(iG.z * 7. + floor(sp(p * .05 + 11.) * 9.) * .37), rim = length(vec2(position.x, position.z - 3.)); vec3 pe = t < .38 ? vec3(.80, .78, .70) : t < .62 ? vec3(.78, .52, .05) : t < .82 ? vec3(.20, .16, .52) : vec3(.66, .07, .03); vC = head > .5 ? mix(vec3(.62, .36, .03), pe, step(.35, rim)) : vec3(.09, .12, .035); vN = normalize(vec3(0., 1., .3)); vRn = vN; vW = w; vR = w; vF = vec4(0., 0., .6 + .4 * y, 0.); vM = vec4(0., head > .5 ? .8 : y * .5, 36., iG.w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
  const FRAG2 = `
${GL_COMMON}
precision highp sampler2DArray;
varying vec3 vC, vN, vW, vR, vRn; varying vec4 vF, vM; uniform sampler2DArray tA, tB, tArm; uniform sampler2D tLeaf, tRef; uniform mat4 uRefM; uniform vec4 uPt[4]; uniform vec3 uPc[4]; uniform vec4 uFire[4]; uniform vec3 uFeet[8], uTurf, uSoil, uLeafA, uLeafB; uniform sampler2D tH; uniform vec4 uHb;
uniform float uFlash, uClip, uLevel, uPave, uMirror; uniform vec4 uRut;
${UN}${SMOOTHN}${LIT}
const float TL[21] = float[21](${MTL.map(v => v.toFixed(3)).join(',')});
vec3 dWx, dWy; vec3 g_c; float g_r, g_v, g_h; vec2 g_s; // what the last sample found: colour, roughness, cavity, height, slope along the screen
vec3 bump(vec3 N, vec2 h){ vec3 a = cross(dWy, N), b = cross(N, dWx); float d = dot(dWx, a); return normalize(abs(d) * N - sign(d) * (h.x * a + h.y * b) + N * 1e-9); }
void uvs(vec2 p, vec2 dx, vec2 dy, int L){ float t = TL[L]; vec3 q = vec3(p / t, float(L - 1)); vec4 a = textureGrad(tA, q, dx / t, dy / t), b = textureGrad(tB, q, dx / t, dy / t); g_c = a.rgb * a.rgb * 2.; g_h = a.a; g_r = b.z; g_v = b.w; vec2 s = (b.xy - .5) * 4.; g_s = vec2(dot(s, dx), dot(s, dy)); }
void tri(vec3 p, vec3 n, vec3 dx, vec3 dy, int L){
  vec3 w = pow(abs(n), vec3(6.)); w /= w.x + w.y + w.z; w = max(w - .06, 0.); w /= w.x + w.y + w.z; vec3 c = vec3(0.); vec2 s = vec2(0.); float r = 0., v = 0., h = 0.;
  if (w.x > 0.) { uvs(p.zy, dx.zy, dy.zy, L); c += g_c * w.x; s += g_s * w.x; r += g_r * w.x; v += g_v * w.x; h += g_h * w.x; }
  if (w.y > 0.) { uvs(p.xz, dx.xz, dy.xz, L); c += g_c * w.y; s += g_s * w.y; r += g_r * w.y; v += g_v * w.y; h += g_h * w.y; }
  if (w.z > 0.) { uvs(p.xy, dx.xy, dy.xy, L); c += g_c * w.z; s += g_s * w.z; r += g_r * w.z; v += g_v * w.z; h += g_h * w.z; }
  g_c = c; g_s = s; g_r = r; g_v = v; g_h = h;
}
vec3 sat(vec3 c, float k){ return max(mix(vec3(lum(c)), c, k), 0.); }
float box2(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float ggx(float nh, float a){ float d = nh * nh * (a * a - 1.) + 1.; return a * a / (3.14159 * d * d); }
float vis(float nl, float nv, float a){ return .5 / (mix(2. * nl * nv, nl + nv, a) + 1e-4); }

// A face, painted: f in radii of the head from its middle. Returns how much of the pixel is wet eye.
float face(vec3 f, float aa, vec3 hair, inout vec3 C, inout float r){
  if (f.z < .35 || abs(f.y) > .95) return 0.; float ax = abs(f.x), sd = f.x < 0. ? 1. : -1.; vec2 e = vec2(ax - .335, f.y - .035); e.y -= e.x * .10; float q = clamp(1. - e.x * e.x / .0235, 0., 1.), up = .060 * pow(q, .62), lo = .041 * pow(q, .8), in_ = min(up - e.y, e.y + lo), ey = q > 0. ? smoothstep(-aa, aa, in_) : 0.;
  float hr = sn(vec2(f.x * 30. + f.y * 26. * sign(f.x), f.y * 9.)); { float t = clamp((ax - .08) / .58, 0., 1.), yb = .180 + .070 * sin(t * 2.6), th = mix(.058, .020, t) * smoothstep(.0, .12, t + .06) * (.75 + .5 * hr); C = mix(C, hair * (.7 + .6 * hr), smoothstep(aa + .010, -aa - .004, abs(f.y - yb) - th) * step(ax, .68) * step(.06, ax) * .9); }
  C *= 1. - .30 * smoothstep(.03, .0, abs(e.y - up - .052)) * smoothstep(-.02, .25, q); C *= mix(vec3(1.), vec3(.82, .70, .70), smoothstep(.13, .03, length(vec2(e.x * .6, e.y + .085))) * .8); // the fold of the lid, tired skin below
  vec3 S = vec3(.44, .39, .35) * mix(.38, 1., smoothstep(-.004, .062, up - e.y)) * mix(vec3(1.), vec3(1.0, .68, .60), smoothstep(.085, .155, abs(e.x))); float d = length(vec2(e.x + .012 * sd, e.y - .012)); float lt = step(.18, hair.r + .02); vec3 iris = mix(vec3(.085, .040, .018), vec3(.12, .19, .24), lt) * (.55 + .9 * sn(vec2(atan(e.y - .012, e.x) * 9. + 20., d * 40.))) * mix(.5, 1.5, smoothstep(.02, .06, d)); S = mix(S, iris * mix(1., .35, smoothstep(.052, .066, d)) * mix(.5, 1., smoothstep(-.004, .05, up - e.y)), smoothstep(aa * .7 + .004, -aa * .7 - .004, d - .058)); S *= 1. - .95 * smoothstep(aa * .6 + .004, -aa * .6 - .004, d - .026);
  C = mix(C, S, ey); C = mix(C, vec3(.012, .008, .006), (smoothstep(.017 + aa, .004, abs(e.y - up - .003)) + .35 * smoothstep(.010 + aa, .0, abs(e.y + lo))) * smoothstep(-.10, .12, 1. - e.x * e.x / .027) * .80);
  float my = -.487 + .012 * cos(f.x * 21.), mk = smoothstep(.235, .16, ax) * step(.55, f.z); C *= mix(vec3(1.), vec3(.90, .62, .60), smoothstep(.075, .05, abs(f.y - my + .012 * step(f.y, my))) * mk * .75); C *= 1. - .78 * smoothstep(.013 + aa, .002, abs(f.y - my)) * smoothstep(.26, .20, ax) * step(.55, f.z);
  C *= 1. - .85 * smoothstep(1.1, .55, length(vec2(ax - .062, f.y + .292) / vec2(.034, .020))) * step(.85, f.z); C *= 1. - .22 * smoothstep(.030, .0, abs(ax - .20 - (-.24 - f.y) * .55)) * smoothstep(-.58, -.48, f.y) * smoothstep(-.20, -.27, f.y) * step(.4, f.z); // nostrils, the crease from nose to mouth
  r = mix(r, .07, ey); return ey;
}

// The ford: a sheet of fast shallow water that breaks around every leg.
vec3 river(vec3 V, float dist){
  vec2 p = vW.xz, hb = (p - uHb.xy) / uHb.zw; float inb = step(0., min(min(hb.x, hb.y), min(1. - hb.x, 1. - hb.y))), sh = mix(.30, max(uLevel - texture2D(tH, hb).x, 0.), inb), t = uT; vec2 fl = vec2(t * .80, sin(p.x * .3) * .05), s = vec2(0.), dx = dWx.xz, dy = dWy.xz;
  { mat2 R = mat2(.88, .47, -.47, .88); vec4 b = textureGrad(tB, vec3((p - fl) / 4.2, 19.), dx / 4.2, dy / 4.2); s += (b.xy - .5) * 1.25; vec2 q = R * p; b = textureGrad(tB, vec3((q - fl * vec2(1.5, .8)) / 1.7 + .3, 19.), R * dx / 1.7, R * dy / 1.7); s += ((b.xy - .5) * 1.0) * mat2(.88, -.47, .47, .88) * .75; b = textureGrad(tB, vec3((p - fl * .6) / vec2(17., 11.), 19.), dx / 14., dy / 14.); s += (b.xy - .5) * .8; }
  float n = sf(vec2(p.x * 1.6 - t * 1.4, p.y * 3.2) + s * 2.), n2 = sf(p * 5. - vec2(t * 2.4, 0.) + s * 4.), foam = 0., wake = 0.; for (int i = 0; i < 8; i++) { vec2 q = p - uFeet[i].xy; float l = length(q); if (l > 4.5) continue; for (int k = 0; k < 2; k++) { float a = float(i) * 2.4 + float(k) * 3.1416; vec2 u = q - vec2(cos(a), sin(a)) * .15; float r = length(u), w = fract(t * 1.1 + float(i) * .37 + float(k) * .5); foam += smoothstep(.17, .05, r) * (.5 + .7 * n2) + smoothstep(.05, .0, abs(r - .10 - w * .55)) * (1. - w) * .32 * n2; s += u / (r + .02) * sin((r - w * .5) * 26.) * exp(-r * 3.4) * .55; if (u.x > 0.) wake = max(wake, smoothstep(.09 + u.x * .05, .02, abs(abs(u.y) - .07 - u.x * .14)) * exp(-u.x * .9)); } }
  foam += smoothstep(.40, .72, n + .16 * wake) * wake * .75 + smoothstep(.10, .015, sh + (n2 - .5) * .09 + .025 * sin(t * .9 + p.x * .7)) * .22 + smoothstep(.70, .80, n) * .16; foam = clamp(foam, 0., 1.) * smoothstep(80., 25., dist);
  s *= mix(1., .30, smoothstep(12., 80., dist)); vec3 N = normalize(vec3(-s.x, 3.0, -s.y)); float nv = max(dot(N, V), .02), F = .02 + .98 * pow(1. - nv, 5.); F = mix(F, F * .8, smoothstep(20., 120., dist)); vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 rf;
#if LEVEL > 1
  vec4 q = uRefM * vec4(vW, 1.); vec2 ru = q.xy / q.w + vec2(-s.x, -s.y) * vec2(.055, .11) / (1. + dist * .02); rf = texture2D(tRef, clamp(ru, .002, .998)).rgb; if (uMirror < .5) rf = env(R, .08);
#else
  rf = env(R, .06);
#endif
  float so = shade(vW, vec3(0., 1., 0.)); vec3 amb = env(vec3(0., 1., 0.), 1.), sun = uSunC * max(uSun.y, .05) * so; vec2 bp = p + s * .05 * sh; bp += (vec2(sf(bp * 2.1), sf(bp * 2.1 + 9.)) - .5) * .30; uvs(bp * 6.5, dx * 6.5, dy * 6.5, 17); vec3 bed = mix(vec3(.15, .115, .070) * (.6 + .7 * sf(bp * 2.3)), g_c * (.45 + .6 * sf(bp * 5.1 + 3.)), .42) * exp(-sh * vec3(3.4, 2.3, 2.7)); float cau = pow(1. - abs(sn(bp * 2.6 + s + t * .35) - sn(bp * 2.9 - s - t * .3)), 9.); vec3 body = bed * (amb + sun * (.55 + .8 * cau * smoothstep(.02, .2, sh))) + vec3(.018, .030, .023) * (1. - exp(-sh * 2.4)) * (amb + sun * .3);
  vec3 H = normalize(uSun + V); float al = .014 + .03 * smoothstep(10., 90., dist), sp = min(ggx(max(dot(N, H), 0.), sqrt(al)) * .25, 40.) * (.02 + .98 * pow(1. - max(dot(V, H), 0.), 5.)); vec3 o = mix(body, rf, F) + uSunC * sp * so * .9, fo = vec3(.62, .64, .63) * (.55 + .45 * n2) * (amb + uSunC * (.25 + .75 * max(uSun.y, 0.)) * so / 3.14159);
  for (int i = 0; i < 4; i++) { vec3 l = uPt[i].xyz - vW; float q2 = max(0., 1. - length(l) / (uPt[i].w + 1e-3)); o += uPc[i] * q2 * q2 * pow(max(dot(reflect(-V, N), normalize(l)), 0.), 30.) * 2.; }
  return mix(o, fo, foam);
}

void main(){
  if (vW.y < uClip || uClip > -50. && vF.y > 3.5) discard; vec2 fc = gl_FragCoord.xy; int m = int(vM.z + .5); float kind = vF.y; 
  dWx = dFdx(vW); dWy = dFdy(vW); vec3 dRx = dFdx(vR), dRy = dFdy(vR); vec2 dUx = dFdx(vM.xy), dUy = dFdy(vM.xy);
  vec3 E = uEye - vW; float dist = length(E); vec3 V = E / dist, N = normalize(vN), G; if (!gl_FrontFacing) N = -N; G = N; vec3 C = vC, o, sheen = vec3(0.); float cover = 1., r = .8, mt = 0., ao = vF.z, trans = 0., skin = 0., spec = 1.; vec2 hs = vec2(0.);
  float up = N.y;
  if (kind > 3.5) { o = river(V, dist); }
  else {
  if (kind > 2.5) { // the ground
    vec2 p = vW.xz + vec2(0., vW.y), dx = dWx.xz + vec2(0., dWx.y), dy = dWy.xz + vec2(0., dWy.y); float ra = vC.g / max(vC.r, .001), nz = sf(p * .42), big = sf(p * .07 + 9.), gw = smoothstep(.90, 1.04, ra + (nz - .5) * .10), cutb = smoothstep(.90, .72, G.y), rut = 0.; gw *= 1. - cutb * smoothstep(.30, .55, nz + .1); float md = smoothstep(.86, .75, ra + (nz - .5) * .08) * (1. - gw), pv = uPave * smoothstep(2.75, 2.35, abs(p.x) + (nz - .5) * .35) * smoothstep(.30, .42, sf(p * .8) + .12); vec3 c = vec3(0.); vec2 s = vec2(0.); float rr = 0., v = 0., hb;
    mat2 T = mat2(.81, .59, -.59, .81); float mx = LEVEL > 0 ? smoothstep(.42, .58, sf(p * .19 + 3.)) : 0.; vec3 ct = vec3(0.), ce = vec3(0.); vec2 st = vec2(0.), se = vec2(0.); float rt = .9, re = .9, vt = 1., ve = 1., ht = 0., he = 0.;
    if (gw > .003) { uvs(p, dx, dy, 14); ct = g_c; st = g_s; ht = g_h; vt = g_v; if (mx > .003) { uvs(T * p * .73 + 7., T * dx * .73, T * dy * .73, 14); ct = mix(ct, g_c, mx); st = mix(st, g_s, mx); ht = mix(ht, g_h, mx); vt = mix(vt, g_v, mx); } ct *= mix(vec3(.86, 1.0, .80), vec3(1.42, 1.24, .92), smoothstep(.35, .68, big)) * (.82 + .4 * nz) * uTurf; }
    if (gw < .997) { uvs(p, dx, dy, 15); ce = g_c; se = g_s; he = g_h; re = g_r; ve = g_v; if (mx > .003) { uvs(T * p * .69 + 3., T * dx * .69, T * dy * .69, 15); ce = mix(ce, g_c, mx); se = mix(se, g_s, mx); he = mix(he, g_h, mx); ve = mix(ve, g_v, mx); } ce *= .74 + .5 * big; if (md > .003) { uvs(p, dx, dy, 16); ce = mix(ce, g_c, md); se = mix(se, g_s, md); he = mix(he, g_h, md); re = mix(re, g_r, md); ve = mix(ve, g_v, md); } if (pv > .003) { uvs(p * .62, dx * .62, dy * .62, 17); ce = mix(ce, g_c * .95, pv); se = mix(se, g_s, pv); re = mix(re, g_r, pv); ve = mix(ve, g_v, pv); he = mix(he, g_h, pv); } }
    ce *= mix(uSoil, vec3(1.), pv);
    if (cutb > .01 && gw < .997) { float la = sf(vec2(p.x * .35, vW.y * 5.5 + nz * 1.4)), ro = smoothstep(.62, .72, sf(vec2(vW.x * 6.5 + 1.5 * sf(vW.xy * 2.), vW.y * .9))) * smoothstep(-1.5, -.1, vW.y); ce *= mix(vec3(1.), mix(vec3(.50, .42, .36), vec3(1.75, 1.50, 1.20), la), cutb); ce = mix(ce, vec3(.060, .042, .026), ro * cutb * .8); ve *= mix(1., .55 + .6 * la, cutb); }
    if (uRut.w > 0. && gw < .9 && dist < 60.) { // cart tracks: worn grooves with a lip of pushed-up earth, broken here and there, damp where they are deepest
      float bx = p.x - uRut.x * sin(p.y * .075) - uRut.y * sin(p.y * .19), n1 = sf(vec2(p.y * .45, 2.)), n2 = sf(p * 1.9), n3 = sf(p * 6.); bx += (n1 - .5) * .30 + (n2 - .5) * .12; float xr = uRut.w > 1.5 ? (fract((p.x + 1.5 * sin(p.y * .05)) / 2.2) - .5) * 2.2 : bx, si = sign(xr), wd = .11 + .07 * sf(vec2(p.y * .3, si * 4.)), q = (abs(xr) - uRut.z) / wd, aq = abs(q), g = exp(-q * q), l = exp(-(aq - 1.9) * (aq - 1.9) * 1.3), k = smoothstep(.22, .70, sf(vec2(p.y * .16 + 5., si * 3.)) * .7 + .5 * n2) * (1. - gw) * (1. - pv);
      se += vec2(dx.x, dy.x) * (si * k * (q * g * .55 - (aq - 1.9) * l * sign(q) * .30) * (.7 + .6 * n3)); he -= g * k * .35; ce *= mix(1., .74 + .16 * n3, g * k); ve *= 1. - .18 * g * k; re = mix(re, .72, g * k * .6); rut = g * k * .55; }
    hb = clamp((gw * 2. - 1.) * 1.3 + (ht - he) * 1.4 + gw, 0., 1.); hb = gw < .003 ? 0. : gw > .997 ? 1. : smoothstep(.25, .75, hb); C = mix(ce, ct, hb); hs = mix(se, st, hb); r = mix(re, .92, hb); g_v = mix(ve, vt, hb); ao *= mix(.55, 1., g_v);
    float pd = smoothstep(.56, .64, sf(p * .33 + 21.) + .16 * uWetK - .06) * (1. - hb) * smoothstep(.9, .99, up) * max(max(md, uWetK), rut * .9) * (1. - pv * .6) * smoothstep(.05, .5, uWetK + md * .5); pd *= smoothstep(.62, .40, he); float wt = max(uWetK * mix(.8, .25, smoothstep(25., 90., dist)), pd);
    if (uLevel > -50.) { float w = smoothstep(uLevel + .20, uLevel + .02, vW.y + (nz - .5) * .14); wt = max(wt, w); C = mix(C, vec3(.062, .050, .034) * (.6 + .8 * nz), w * .75); }
    C *= mix(1., .52, wt); r = mix(r, mix(.50, .11, pd), wt); hs *= 1. - pd * .97; if (pd > .3) ao = 1.; spec = mix(.6, 1., wt); hs *= 1. - .35 * md * (1. - hb);
    N = bump(G, hs * mix(1.15, .55, smoothstep(6., 40., dist)));
  } else if (m == 40 || m == 0) {
#ifdef MEN
    if (dist < .62 && uClip < -50. && dist < .34 + .28 * h21(gl_FragCoord.xy)) discard;
#endif
    // men: dyed wool, hide, skin, rings and plates, all fixed to the pose they were carved in
    vec3 rn = normalize(vRn); float sk = vM.x, le = vM.y, wet = 0., foot = smoothstep(.62, .02, vR.y + (sf(vR.xy * 9. + vR.z * 7.) - .5) * .5) * step(39.5, vM.z); int L = 1; float sc = 1.;
    if (kind > 2.05) L = 4; else if (kind > 1.4) { L = 3; sc = 1.5; } else if (kind > .5) L = 5; else if (sk > .5 || le < -.5) L = 6; else if (sk < -.5) { L = 12; sc = 3.4; } else if (le > .5) L = 2; else sc = 2.1;
    tri(vR * sc, rn, dRx * sc, dRy * sc, L); vec3 tc = g_c; vec2 ts = g_s / sc; r = g_r; float cv = g_v;
    if (L == 1) { C = sat(C, .88) * .74 * tc; float fv = 1.;
#if LEVEL > 0
      tri(vR + vec3(0., 0., .2), rn, dRx, dRy, 19); ts = ts * smoothstep(9., 2., dist) * 1.5 + g_s * 2.6; fv = g_v; C *= .70 + .36 * fv; cv *= mix(.6, 1., fv);
#endif
      sheen = C * .55 + .012; trans = .10; spec = .5; C = mix(C, C * vec3(.60, .54, .48), .5 * smoothstep(.5, .8, sf(vR.xy * 5. + vR.z * 4. + 40.)));
    } else if (L == 2) { C = max(C, vec3(.030, .020, .013)) * vec3(.95, .80, .66) * tc; r = clamp(r, .3, .9); spec = .9; }
    else if (L == 6) { if (le < -.5) C = vec3(.48, .31, .20); C = sat(C, .80) * vec3(.66, .545, .575) * tc; C *= mix(vec3(1.), vec3(.80, .78, .80), smoothstep(1.62, 1.54, vR.y) * step(1.3, vR.y) * step(0., rn.z) * (.5 + .5 * sf(vR.xy * 60.))); float ch = smoothstep(1.35, 1.75, vR.y); C *= mix(vec3(1.), vec3(1.10, .86, .82), ch * smoothstep(.35, .75, sf(vR.xy * 17.))); skin = 1.; ts *= .8; if (vM.w > 1.) { vec3 f = (vR - vec3(0., vM.w, .015)) / .105; wet = face(f, max(length(vec2(dRx.y, dRy.y)), length(vec2(dRx.x, dRy.x))) / .105 * .6, mix(vec3(.020, .013, .009), vec3(.26, .15, .06), clamp(le / .45, 0., 1.)), C, r); ts *= 1. - wet; skin = 1. - wet; cv = mix(cv, 1., wet); spec = 1. + .8 * wet; } }
    else if (L == 12) { C = max(C, vec3(.012, .009, .007)) * .8 * tc; r = .46; ts *= .8; }
    else { float gd = smoothstep(.55, .30, vC.b / max(vC.r, .01)); C = mix(vec3(lum(vC)) * vec3(1.0, .985, .96) * (L == 5 ? 1.05 : 1.6), vec3(.90, .60, .23) * (.55 + .6 * lum(vC) * 2.), gd); C *= tc; mt = L == 5 ? 1. : cv < .2 ? .2 : .96; float fd = smoothstep(5., 26., dist); if (L == 3) { r = mix(r + .04, .52, fd); ts *= 1. - .65 * fd; C *= mix(1., .92, fd); } if (L == 4) ts *= 1. - .5 * fd; r = clamp(r - (L == 5 ? .04 : 0.), .12, .9); }
    if (foot > .01) { float k = foot * smoothstep(.30, .62, sf(vR.xy * 23. + vR.z * 19.) + foot * .5); C = mix(C, uSnow > .5 ? vec3(.5) : vec3(.085, .062, .040), k * .82); r = mix(r, .84, k); mt *= 1. - k; sheen *= 1. - k; }
    if (uLevel > -50. && vR.y < .9) { float w = smoothstep(.62, .30, vR.y + .1 * sf(vR.xy * 9.)) * smoothstep(9., 7., abs(vW.z)); C *= mix(1., .55, w * (1. - mt)); r = mix(r, .28, w * .7); }
    if (uWetK > .3) { C *= mix(1., .66, uWetK * (1. - mt)); r = mix(r, .30, uWetK * .55 * (1. - mt * .6)); }
    ao *= mix(.42, 1., cv); N = bump(G, ts * mix(1.1, .5, smoothstep(8., 40., dist)));
  } else if (m == 34) { // leaves
    vec4 t = texture2D(tLeaf, vM.xy); float ml = max(0., .5 * log2(max(dot(dUx * vec2(1024., 512.), dUx * vec2(1024., 512.)), dot(dUy * vec2(1024., 512.), dUy * vec2(1024., 512.))))), a = t.a * (1. + ml * .22);
#if LEVEL > 1
    cover = clamp((a - .40) / max(fwidth(a), .02) + .5, 0., 1.); if (cover < .04) discard;
#else
    if (a < .42) discard;
#endif
    C = t.rgb * t.rgb * 1.5; C *= mix(uLeafA, uLeafB, vM.w) * vC; r = .66; trans = .55; spec = .30; if (dot(N, V) < 0.) N = -N; N = normalize(normalize(vN) + .30 * N); ao = vF.z; { float lf = sn(vec2(vW.x * 4.1 + vW.y * 1.7, vW.z * 4.3 + vW.y * 3.9)) * .55 + sn(vec2(vW.x * 9.7 - vW.y * 6.1, vW.z * 9.1 + vW.y * 7.3)) * .45, fw = smoothstep(9., 42., dist); C *= mix(1., .50 + .95 * lf, fw); ao *= mix(1., .55 + .70 * lf, fw * .9); }
  } else if (m == 36) { float y = vF.x > 0. ? 1. : vM.y; bool own = kind == 0. && abs(vR.x - vW.x) + abs(vR.z - vW.z) < .001 && vF.w == 0.; if (!own) { C = sat(vC, 1.1) * .42; y = .8; } else C *= .45 + 1.1 * vM.y; r = .55; trans = .5; spec = .45; vec3 q = own ? normalize(vN) : normalize(vec3(N.x * .4, 1., N.z * .4)); N = q; ao = own ? mix(.35, 1., vM.y) : .8;
  } else if (m == 37) { // a mantle: woven border with lozenges, a lining a shade darker
    int k = int(vM.w + .5), dy = k & 3; float u = vM.x, t = vM.y, w = .40, l = 1.05; vec2 p = vec2(u * w, t * l), dx = vec2(dUx.x * w, dUx.y * l), dy2 = vec2(dUy.x * w, dUy.y * l); uvs(p * 2.1, dx * 2.1, dy2 * 2.1, 1); vec3 tc = g_c; vec2 ts = g_s * 1.2; float cv = g_v; uvs(p * vec2(1., .8), dx * vec2(1., .8), dy2 * vec2(1., .8), 19); ts += g_s * .8; C = sat(vC, .92) * .80; float aa = fwidth(u) * .7, at = fwidth(t) * .7, b = 0.;
    if (dy == 3) b = max(smoothstep(at, -at, abs(t - .40) - .055) * smoothstep(aa, -aa, abs(u) - .52), smoothstep(aa, -aa, abs(u) - .13) * smoothstep(at, -at, abs(t - .42) - .22)); else { if ((k & 4) > 0) b = smoothstep(-at, at, t - .895); if ((k & 8) > 0) b = max(b, smoothstep(-aa, aa, abs(u) - .885)); }
    if (b > 0.) { vec3 e = dy == 1 ? vec3(.62, .32, .035) : vec3(.40, .035, .018); if (dy != 3) { bool ft = t > .895 && (k & 4) > 0; vec2 g = ft ? vec2(p.x * 30., (t - .9475) / .0525) : vec2(p.y * 30., (abs(u) - .9425) / .0575); float z = abs(fract(g.x) - .5) * 2. + abs(g.y) * .95, fa = fwidth(g.x) * 1.6 + .02; e = mix(e, dy == 1 ? vec3(.23, .030, .018) : vec3(.55, .32, .06), (smoothstep(fa, -fa, abs(z - .80) - .13) + smoothstep(fa, -fa, z - .30)) * .85); e *= 1. - .6 * smoothstep(.10, .0, abs(abs(g.y) - .93)); } C = mix(C, e, b); ts += vec2(dFdx(b), dFdy(b)) * -.0025; }
    if (!gl_FrontFacing) C *= .72; C *= tc * (.80 + .24 * g_v); C *= mix(1., .62, smoothstep(.72, 1., t + (sf(p * 9.) - .5) * .5) * .5); r = .9; trans = .30; spec = .45; sheen = C * .5 + .006; ao *= mix(.5, 1., cv); if (uWetK > .3) { C *= mix(1., .62, uWetK); r = .55; } N = bump(G, ts * mix(1.1, .5, smoothstep(8., 40., dist)));
  } else if (m == 30) { C = vec3(.010, .009, .008); r = .7; spec = .3; }
  else if (m == 42) { C = vec3(.012, .012, .016); r = .45; }
  else { // built and forged things, with the grain along the piece
    int L = m == 31 ? 2 : m == 38 ? 5 : m; if (m == 33) { vec2 q = vM.xy * 2. - 1.; vec3 e = textureGrad(tArm, vec3(q.y < -.66 ? vec2(.5, .985) : clamp(vM.xy + vec2(0., .01), .004, .996), floor(vM.w + .5)), dUx, dUy).rgb; C = e * e; if (q.y < -.66 && fract(q.x * 3.) < .5) C = vec3(.69, .356, .013); if (abs(q.x) > .93) C = vec3(.012, .012, .016); L = 1; } if (m == 9) tri(vW, N, dWx, dWy, 9); else if (m == 31) uvs(vR.xy, dRx.xy, dRy.xy, L); else if (m == 33) uvs(vM.xy * vec2(1.4, 1.8), dUx * vec2(1.4, 1.8), dUy * vec2(1.4, 1.8), 1); else uvs(vM.xy + vec2(vM.w * 3.7, floor(vM.w * 7.) * .343), dUx, dUy, L); vec3 tc = g_c; vec2 ts = g_s; float cv = g_v, id = vM.w; r = g_r;
    if (m == 38) { C = vec3(.34, .325, .31) * tc; mt = 1.; r = clamp(r + .16, .3, .8); }
    else if (m == 5) { float gd = smoothstep(.55, .30, vC.b / max(vC.r, .01)); C = mix(vec3(lum(vC)) * vec3(1., .99, .97) * 1.05, vec3(.90, .60, .23) * .95, gd) * tc; mt = 1.; r = clamp(r - .02, .14, .8); }
    else if (m == 31) { // painted boards: the paint chips where blows land and along the rim
      vec3 em = textureGrad(tArm, vec3(vM.xy + (vec2(sn(vR.xy * 60.), sn(vR.xy * 60. + 9.)) - .5) * .008, floor(vM.w + .5)), dUx, dUy).rgb; C = em * em; float w = sf(vR.xy * 19. + id * 17.), w2 = sf(vR.xy * vec2(70., 24.) + 7.); float ch = smoothstep(.70, .75, w * .80 + w2 * .32 + smoothstep(.16, .5, length(vR.xy)) * .07); C = sat(C, .90) * .78 * mix(vec3(1.), tc, .45); uvs(vR.yx, vec2(dRx.y, dRx.x), vec2(dRy.y, dRy.x), 7); C = mix(C, vec3(.24, .165, .10) * g_c, ch); ts = mix(ts * .5, g_s * .8, ch); r = mix(.46 + .2 * w2, .85, ch); C *= .82 + .3 * w; cv = mix(1., cv, .5); }
    else {
      float st = .62, k = .80; if (m == 8 || m == 18 || m == 9) { st = .50; k = .74; } else if (m == 10) { st = .55; k = .80; } else if (L == 1) { st = .88; k = .80; } else if (m == 11) { st = .66; k = 1.16; C *= vec3(.98, 1.06, .92); } else if (m == 12) { st = .80; k = .82; } C = sat(C, st) * k * tc * (m == 33 ? 1. : .86 + .28 * id);
      if (L == 1) { trans = .42; spec = .45; sheen = C * .4; float q = sf(vec2(vM.x * 2.2 + 9., vM.y * .5)); if (dist < 40.) { uvs(vM.xy * .8, dUx * .8, dUy * .8, 19); ts = ts * .6 + g_s * .9; C *= .82 + .22 * g_v; } C *= .86 + .26 * q; }
      if (m == 7 || m == 13) C *= mix(1., .72, smoothstep(.5, .0, vW.y) * .6);
      if (m == 8 || m == 18 || m == 9 || m == 10) { // time on stone: rain streaks, damp and moss from below, slime at the waterline
        float n = sf(vW.xz * 1.7 + vW.y * 2.1), sr = sf(vec2((vW.x + vW.z) * 2.6, vW.y * .24)); C *= 1. - .36 * smoothstep(.50, .74, sr) * (1. - max(up, 0.)); float bs = 0., g = smoothstep(1.3, .0, vW.y - bs + (n - .5) * 1.3); float ms = max(g, smoothstep(.55, .8, up) * .55) * smoothstep(.46, .66, n + .10 * g) * (m == 10 ? .4 : 1.) * (1. - uPave * .75); C = mix(C, vec3(.060, .078, .022) * (.6 + .9 * n), ms * .72); r = mix(r, .95, ms); C *= 1. - .30 * g;
        if (bs < -.5) { float w = smoothstep(.42, .06, vW.y - bs + (n - .5) * .3 + .05 * sin(uT * .9 + vW.x)); C *= mix(vec3(1.), vec3(.30, .34, .24), w); r = mix(r, .16, w); } ts *= 1.1; }
      if (uWetK > .02) { float w = uWetK * (m == 11 || m == 8 || m == 18 || m == 9 ? 1. : .7); C *= mix(1., .60, w); r = mix(r, r * .42, w); }
    }
    ao *= mix(.40, 1., cv); N = bump(G, ts * mix(1.05, .45, smoothstep(10., 60., dist)));
  }
  #ifndef VM
  if (uSnow > .5 && skin < .5)
#else
  if (false)
#endif
  { float w = smoothstep(.42, .80, G.y + (sf(vW.xz * 3.) - .5) * .5 + (kind > 2.5 ? .4 : 0.)) * (m == 40 || m == 0 && kind < 2.5 ? .35 : m == 1 ? .25 : m == 36 ? .8 : m == 37 ? .10 : .96) * (kind > 2.5 ? mix(1., .55, smoothstep(.9, .75, vC.g / max(vC.r, .001)) * sf(vW.xz * 1.3)) : 1.); C = mix(C, vec3(.80, .83, .88), w); r = mix(r, .72, w); mt *= 1. - w; N = normalize(mix(N, G, w * .75)); ao = mix(ao, 1., w * .5); }
  // light
  float nv = clamp(abs(dot(N, V)), .02, 1.), a; { vec3 q = dFdx(N), w = dFdy(N); float va = min(.25 * (dot(q, q) + dot(w, w)), .18); r = clamp(r, .05, 1.); a = r * r; a = sqrt(clamp(a * a + va, 0., 1.)); }
  #ifdef VM
  vec3 vs = vW + uSun * 1.15;
#else
  vec3 vs = vW;
#endif
  float sh = dot(G, uSun) < -.35 && trans < .05 ? 0. : shade(vs, G * (dot(G, uSun) < 0. ? .3 : 1.)), nl = dot(N, uSun); vec3 F0 = mix(vec3(.04 * spec), C, mt), D = C * (1. - mt); vec3 H = normalize(uSun + V); float nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), l = max(nl, 0.);
  vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.) * (1. - r * .6); vec3 dl = D * l; if (skin > .5) { vec3 w = vec3(.34, .16, .10); dl = D * max((nl + w) / ((1. + w) * (1. + w)), 0.); }
  dl += sheen * pow(1. - nv, 3.) * (.25 + .75 * l) * .55; if (trans > 0.) dl += C * vec3(1.15, 1.05, .55) * trans * (.55 * max(-nl, 0.) + pow(max(dot(V, -uSun), 0.), 4.) * .9) + D * max((nl + .3) / 1.69, 0.) * trans * .3; o = (dl / 3.14159 + min(ggx(nh, max(a, .012)), 60.) * vis(l, nv, a) * F * l) * uSunC * sh;
  vec3 R = reflect(-V, N); vec3 ir = env(N, 1.); float hz = clamp(1. + dot(R, G), 0., 1.); vec2 ab = vec2(-1.04, 1.04) * (min((1. - r) * (1. - r), exp2(-9.28 * nv)) * (1. - r) + (-.0275 * r + .0425)) + vec2(-.572 * r + 1.04, .022 * r - .04); { vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float x = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; ab = vec2(-1.04, 1.04) * x + q.zw; }
  float so = clamp(pow(nv + ao, exp2(-16. * r - 1.)) - 1. + ao, 0., 1.); vec3 im = env(R, sqrt(a)); im *= mix(.45, 1., smoothstep(-.35, .25, R.y + .1)); o += D * ir * ao + im * (F0 * ab.x + ab.y * spec) * so * (m == 34 ? ao : 1.) * hz * hz + sheen * ir * pow(1. - nv, 3.) * ao * .5; if (trans > 0.) o += C * env(-N, 1.) * trans * .4 * ao * (m == 34 ? ao * .8 : 1.);
  for (int i = 0; i < 8; i++) { vec4 P = i < 4 ? uPt[i] : uFire[i - 4]; if (P.w < .1) continue; vec3 c = i < 4 ? uPc[i] : vec3(5.2, 2.05, .62) * (.86 + .10 * sin(uT * (9. + float(i))) * sin(uT * 5.3 + float(i) * 2.) + .06 * sin(uT * 23. + float(i))); float R0 = i < 4 ? P.w : P.w * 1.9; vec3 q = P.xyz - vW; float d = length(q); if (d > R0) continue; q /= d; float at = 1. - d * d / (R0 * R0); at = at * at / (1. + d * d * .22); vec3 h = normalize(q + V); float n = max(dot(N, q), 0.); o += c * at * (D * mix(n, max((dot(N, q) + .4) / 1.96, 0.), max(trans, skin * .5)) * 1.2 + min(ggx(max(dot(N, h), 0.), max(a, .05)), 12.) * vis(n, nv, a) * (F0 + (1. - F0) * pow(1. - max(dot(V, h), 0.), 5.)) * n * 2.2); }
  o += C * vF.x * .8 + vec3(1., .72, .42) * uFlash * .16 * (.4 + .6 * nl * nl);
  }
  float f; vec3 al = airlight(-V, dist, f); o = mix(o, al, f); 
  gl_FragColor = vec4(min(max(o, 0.), vec3(60.)), cover);
}`;
  const SHF = `varying vec4 vM; uniform sampler2D tLeaf; void main(){ if (abs(vM.z - 34.) < .5 && texture2D(tLeaf, vM.xy).a < .4) discard; gl_FragColor = vec4(1.); }`;
  const SKYV = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }';
  const SKYF = `${GL_COMMON}\nuniform vec3 uSunC, uZen, uHor, uGlow; uniform vec2 uCl; uniform float uSnow, uNight; uniform float uBolt; uniform vec4 uBoltP; varying vec3 vD;${SMOOTHN}${SKY}\nvoid main(){ gl_FragColor = vec4(min(sky(normalize(vD), FULL), vec3(FULL > .5 ? 60. : 9.)), 1.); }`;

  /* ---------- after the picture is lit ---------- */
  const DEP = `
uniform sampler2D tD; uniform mat4 uInv; uniform vec4 uNF;
float lin(float z){ return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - (z * 2. - 1.) * (uNF.y - uNF.x)); }
vec3 wpos(vec2 uv, float z){ vec4 p = uInv * vec4(uv * 2. - 1., z * 2. - 1., 1.); return p.xyz / p.w; }`;
  // Occlusion: a spiral of samples in world space; tight enough to seat feet on the ground and shields on arms.
  const AOF = `${GL_COMMON}${SMOOTHN}${DEP}\nvarying vec2 vUv; uniform vec2 uPx; uniform float uFy;
void main(){ float z = texture2D(tD, vUv).x; if (z > .99999 || z < .012) { gl_FragColor = vec4(1., 1., 0., 1.); return; } vec3 p = wpos(vUv, z); vec3 a = wpos(vUv + vec2(uPx.x, 0.), texture2D(tD, vUv + vec2(uPx.x, 0.)).x) - p, b = p - wpos(vUv - vec2(uPx.x, 0.), texture2D(tD, vUv - vec2(uPx.x, 0.)).x), c = wpos(vUv + vec2(0., uPx.y), texture2D(tD, vUv + vec2(0., uPx.y)).x) - p, d = p - wpos(vUv - vec2(0., uPx.y), texture2D(tD, vUv - vec2(0., uPx.y)).x); vec3 N = normalize(cross(dot(a, a) < dot(b, b) ? a : b, dot(c, c) < dot(d, d) ? c : d)); float L = lin(z), R = mix(.42, 1.3, smoothstep(4., 40., L)), pr = min(R * uFy / L, .16), o = 0., q = ign(gl_FragCoord.xy) * 6.2832;
  for (int i = 0; i < 14; i++) { float f = (float(i) + .5) / 14., t = q + float(i) * 2.39996; vec2 u = vUv + vec2(cos(t) * uPx.x / uPx.y, sin(t)) * f * f * pr + 0.; vec3 s = wpos(u, texture2D(tD, u).x) - p; float l = length(s); o += max(dot(s, N) / (l + 1e-4) - .10, 0.) * smoothstep(R * 1.6, R * .3, l); }
  gl_FragColor = vec4(mix(clamp(1. - o / 14. * 2.5, 0., 1.), 1., smoothstep(45., 110., L)), 1., 0., 1.); }`;
  const AOB = `${GL_COMMON}${DEP}\nvarying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; void main(){ float z = lin(texture2D(tD, vUv).x), s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 u = vUv + vec2(x, y) * uPx; float k = exp(-abs(lin(texture2D(tD, u).x) - z) * 5. / (1. + z * .06)) ; s += texture2D(tC, u).x * k; w += k; } gl_FragColor = vec4(s / w); }`;
  // Light shafts: walk from the eye, ask the shadow maps where the air is lit.
  const RAYF = `${GL_COMMON}${UN}${SMOOTHN}${DEP}\nvarying vec2 vUv;
void main(){ float z = texture2D(tD, vUv).x; vec3 p = wpos(vUv, z < .012 ? .9 : min(z, .99999)) - uEye; float L = min(length(p), 52.); vec3 v = normalize(p); float j = ign(gl_FragCoord.xy), o = 0., dt = L / 18.; for (int i = 0; i < 18; i++) { float f = (float(i) + j) / 18.; float t = f * f * L, w = 2. * f * dt; vec3 q = uEye + v * t; float s = 1.; for (int k = 0; k < 3; k++) { vec3 c = (uCM[k] * vec4(q, 1.)).xyz; vec2 e = vec2((c.x - float(k) / 3.) * 3., c.y); if (min(min(e.x, e.y), min(1. - e.x, 1. - e.y)) > .01) { s = texture(tShA, vec3(c.xy, c.z - .0004)); break; } } float dn = exp(-max(q.y, -1.) * uAir.y * 1.5) * (.35 + 1.3 * sn(q.xz * .22 + vec2(uT * .16, q.y * .3)) * sn(q.xz * .7 - uT * .2 + q.y)); o += s * dn * w; }
  float c = dot(v, uSun), g = .74, ph = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .0796 + .022; gl_FragColor = vec4(uSunC * o * uAir.x * ph * uRays * 1.15, 1.); }`;
  const DOWN = `${GL_COMMON}\nvarying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uTh, uP1; uniform sampler2D tP; vec3 S(float x, float y){ vec3 c = min(texture2D(tC, vUv + vec2(x, y) * uPx).rgb, vec3(24.)); if (uP1 > .5) { vec4 p = texture2D(tP, vUv + vec2(x, y) * uPx); c = c * (1. - p.a) + min(p.rgb, vec3(24.)); } if (uTh > 0.) { float l = max(c.r, max(c.g, c.b)); c *= max(l - uTh, 0.) / (l + .2); c /= 1. + lum(c) * .12; } return c; } void main(){ vec3 o = S(0., 0.) * .125 + (S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.)) * .125 + (S(-2., -2.) + S(2., -2.) + S(-2., 2.) + S(2., 2.)) * .03125 + (S(0., -2.) + S(-2., 0.) + S(2., 0.) + S(0., 2.)) * .0625; gl_FragColor = vec4(o, 1.); }`;
  const UPS = `${GL_COMMON}\nvarying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uTh; vec3 S(float x, float y){ return texture2D(tC, vUv + vec2(x, y) * uPx).rgb; } void main(){ gl_FragColor = vec4((S(0., 0.) * 4. + (S(-1., 0.) + S(1., 0.) + S(0., -1.) + S(0., 1.)) * 2. + S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.)) / 16. * uTh, 1.); }`;
  const GRADE = `${GL_COMMON}${SMOOTHN}${DEP}\nvarying vec2 vUv; uniform sampler2D tC, tAO, tRay, tB, tP; uniform vec4 uMood; uniform float uBolt; uniform vec3 uCool, uWarm, uZen, uHor, uSunC; uniform float uZoom, uSlow, uHurt, uExp, uSatK, uCon, uAoOn, uRayOn, uDof, uFocus, uBl;
vec3 aces(vec3 c){ c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
float coc(float d){ return clamp(abs(1. / uFocus - 1. / d) * uFocus * 1.5 - .06, 0., 1.) * uDof; }
void main(){
  vec2 uv = vUv, asp = vec2(uRes.x / uRes.y, 1.); if (uZoom > 0.) { vec2 d = uv - .5; uv = .5 + d * (1. - uZoom * .05 * (1. - dot(d, d))); }
  float z0 = texture2D(tD, uv).x, z = z0 < .012 ? uFocus : lin(z0); vec3 c;
  if (uDof > .01) { float k = coc(z), w = 1.; c = texture2D(tC, uv).rgb; float R = .0125; for (int i = 1; i < 44; i++) { float f = sqrt(float(i) / 44.), a = float(i) * 2.39996; vec2 u = uv + vec2(cos(a), sin(a)) / asp * f * R * uDof; float d = lin(texture2D(tD, u).x), q = d > z - .4 ? min(coc(d), max(k, d < z ? 1. : 0.)) : coc(d); q = smoothstep(f - .08, f + .08, q); c += min(texture2D(tC, u).rgb, vec3(7.)) * q; w += q; } c /= w; } else c = texture2D(tC, uv).rgb;
  if (uAoOn > .5 && z0 > .012) { float a = texture2D(tAO, uv).x; c *= mix(mix(vec3(a), vec3(1.), .10), vec3(1.), smoothstep(.6, 3.5, lum(c)) * .7); }
  if (uRayOn > .5) c += texture2D(tRay, uv).rgb; { vec4 p = texture2D(tP, uv); c = c * (1. - p.a) + p.rgb; } c += texture2D(tB, uv).rgb * uBl;
  vec2 q = gl_FragCoord.xy * 900. / uRes.y; 
  if (uMood.z > .01) { float rn = 0.; for (int i = 0; i < 4; i++) { float f = float(i), S = 1. + f * .8; vec2 r = vec2(q.x + q.y * (.10 + .03 * sin(uT * .3)), q.y) * S / vec2(9., 210.); r.y += uT * (7.5 - f * .7); float h = h21(vec2(floor(r.x), f)); r.y += h * 9.; float on = step(.70, h21(vec2(floor(r.x), floor(r.y) + f * 3.))); rn += on * smoothstep(.16 / S + .05, .0, abs(fract(r.x) - .5)) * smoothstep(0., .5, fract(r.y)) * smoothstep(1., .55, fract(r.y)) * (.21 - .035 * f) * smoothstep(2. + f * 6., 5. + f * 11., z + 2.5); } c = mix(c, (uHor + uZen) * .62 + c * .5, min(rn, .5) * uMood.z); }
  if (uMood.w > .01) { float fl = 0.; for (int i = 0; i < 5; i++) { float f = float(i), s = 118. - f * 22.; vec2 r = (q + vec2(sin(uT * .7 + q.y * .006 + f) * 30. + uT * (34. - f * 4.), uT * (120. - f * 16.))) / s, g = floor(r); vec2 h = vec2(h21(g + f * 7.), h21(g + 31. + f)); float on = step(.52, h21(g + 77.)); fl += on * smoothstep(.055 + .05 * h.x, .01, length(fract(r) - .2 - .6 * h)) * (f < 1. ? .35 : .8) * step(2.5 + f * 4., z); } c = mix(c, uHor * 1.15 + uSunC * .10, min(fl, .85) * uMood.w); }
  c *= uExp * (1. + uBolt * .9); vec2 vg = (vUv - .5) * vec2(1.05, .95); float vd = dot(vg, vg); c *= 1. - .62 * smoothstep(.10, .62, vd); c = mix(c, c * vec3(1.10, .74, .60), uHurt * smoothstep(.05, .4, vd) * .8); if (uSlow > 0.) c *= 1. - uSlow * .55 * smoothstep(.06, .42, vd);
  c = aces(c * 1.55); float l = lum(c); c *= mix(uCool, uWarm, smoothstep(.02, .62, l)); c = mix(vec3(l), c, uSatK * (1. - uSlow * .25)); c = clamp(c, 0., 1.); c = pow(c, vec3(.4545)); c = clamp(mix(vec3(.46), c, uCon), 0., 1.); c = c + .0; gl_FragColor = vec4(c, lum(c)); }`;
  // Edges, and the grain of the film.
  const FXAA = `${GL_COMMON}\nvarying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; void main(){ vec4 M = texture2D(tC, vUv); float n = texture2D(tC, vUv + vec2(0., uPx.y)).a, s = texture2D(tC, vUv - vec2(0., uPx.y)).a, e = texture2D(tC, vUv + vec2(uPx.x, 0.)).a, w = texture2D(tC, vUv - vec2(uPx.x, 0.)).a, hi = max(M.a, max(max(n, s), max(e, w))), lo = min(M.a, min(min(n, s), min(e, w))), r = hi - lo; vec3 c = M.rgb;
  if (r > max(.035, hi * .10)) { float nw = texture2D(tC, vUv + vec2(-uPx.x, uPx.y)).a, ne = texture2D(tC, vUv + uPx).a, sw = texture2D(tC, vUv - uPx).a, se = texture2D(tC, vUv + vec2(uPx.x, -uPx.y)).a; vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03125, .0078)), -8., 8.) * uPx; vec3 a = .5 * (texture2D(tC, vUv + d * (1. / 3. - .5)).rgb + texture2D(tC, vUv + d * (2. / 3. - .5)).rgb), b = a * .5 + .25 * (texture2D(tC, vUv - d * .5).rgb + texture2D(tC, vUv + d * .5).rgb); float l = lum(b); c = l < lo || l > hi ? a : b; }
  else { vec3 b = (texture2D(tC, vUv + vec2(uPx.x, 0.)).rgb + texture2D(tC, vUv - vec2(uPx.x, 0.)).rgb + texture2D(tC, vUv + vec2(0., uPx.y)).rgb + texture2D(tC, vUv - vec2(0., uPx.y)).rgb) * .25; c = clamp(c + (c - b) * .32, lo * .0, 1.); }
  float g = h21(gl_FragCoord.xy + fract(uT * 7.13) * 311.) + h21(gl_FragCoord.yx + fract(uT * 3.7) * 173.) - 1.; c += g * .020 * (1. - .6 * lum(c)); gl_FragColor = vec4(c, 1.); }`;


  /* ---------- things in the air: dust, sparks, flames, spray, splinters, leaves, snow, rain ---------- */
  // iP: place and age (0..1); iV: size, spin, kind, chance; iC: colour and strength
  const PV = `${GL_COMMON}
attribute vec4 iP, iV, iC; attribute vec3 iD; varying vec2 vQ; varying vec4 vC, vK; varying float vD;
void main(){ vQ = position.xy; vC = iC; vK = vec4(iP.w, iV.z, iV.w, 0.); vec4 c = viewMatrix * vec4(iP.xyz, 1.); float s = iV.x, a = iV.y; vec2 q = position.xy;
  if (iV.z > .5 && iV.z < 1.5) { vec3 d = (viewMatrix * vec4(iD, 0.)).xyz; float l = length(d); vec2 u = l > .01 ? normalize(d.xy + 1e-5) : vec2(0., 1.); c.xyz += d * q.y * .030; c.xy += vec2(-u.y, u.x) * q.x * s + u * q.y * s; } else { float k = cos(a), z = sin(a); q = mat2(k, z, -z, k) * q; if (iV.z > 3.5 && iV.z < 4.5) q.x *= .35 + .65 * abs(sin(iP.w * 9. + iV.w * 6.)); c.xy += q * s; }
  vD = -c.z; gl_Position = projectionMatrix * c; }`;
  const PF = `${GL_COMMON}\nuniform vec3 uSunC, uZen, uHor; uniform float uNight; ${SMOOTHN}${DEP}
varying vec2 vQ; varying vec4 vC, vK; varying float vD;
void main(){ // premultiplied: adds where alpha is low, covers where it is high
  float t = vK.x, k = vK.y, sd = vK.z, r = length(vQ), al = 0.; vec3 o = vec3(0.), lit = uSunC * .11 + (uHor + uZen) * .42; float soft = clamp((lin(texture2D(tD, gl_FragCoord.xy / uRes).x) - vD) * (k < .5 ? 2.2 : 9.), 0., 1.); if (texture2D(tD, gl_FragCoord.xy / uRes).x < .012) soft = 0.;
  if (k < .5) { float n = sf(vQ * 1.5 + sd * 60. + t * .8), m = smoothstep(1., .1, r + (n - .5) * 1.2); al = m * vC.a * soft; float top = .72 + .5 * smoothstep(-.6, .8, vQ.y + (n - .5)); o = vC.rgb * lit * top * (.65 + .7 * n) * al; } // dust, smoke, spray
  else if (k < 1.5) { float w = 1. - abs(vQ.y), m = smoothstep(1., .0, abs(vQ.x) / max(w, .05)) * smoothstep(0., .25, w); o = mix(vec3(3.2, .55, .06), vec3(9., 4.6, 1.5), (1. - t) * (1. - t)) * m * vC.a * soft; } // sparks
  else if (k < 2.5) { float h = vQ.y * .5 + .5, n = sn(vec2(vQ.x * 2.4 + sd * 90., h * 2.2 - t * 3. + sd * 50.)) * .6 + sn(vec2(vQ.x * 6. + sd * 30., h * 5. - t * 7.)) * .4, d = 1. - r * 1.12 + (n - .5) * 1.5 - t * t * .7; float e = clamp(d * 1.3, 0., 1.) * (1. - t * .5); vec3 b = mix(vec3(1.0, .11, .012), vec3(4.4, 1.3, .16), smoothstep(.05, .45, e)); b = mix(b, vec3(9., 4.6, 1.3), smoothstep(.45, .95, e)); float a = smoothstep(0., .36, d) * vC.a * soft; o = b * a * .55; al = a * .22; } // flame
  else if (k < 3.5) { float m = smoothstep(1., .75, r * (1. + .35 * sin(atan(vQ.y, vQ.x) * 3. + sd * 9.))); al = m * vC.a; o = vC.rgb * lit * 1.5 * al; } // splinters, clods, drops
  else if (k < 4.5) { float w = (1. - vQ.y * vQ.y) * .52, m = smoothstep(.06, -.06, abs(vQ.x) - w); al = m * vC.a; o = vC.rgb * lit * (1.3 + .5 * vQ.x) * al; } // a leaf
  else if (k < 5.5) { al = smoothstep(1., .2, r) * vC.a * soft; o = vC.rgb * lit * 1.35 * al; } // a flake of snow
  else { o = vC.rgb * exp(-r * r * 4.5) * vC.a * soft; } // a glow
  if (max(al, max(o.r, o.g)) < .003) discard; gl_FragColor = vec4(o, al); }`;
  // Rain: long thin streaks that live in a box around the eye, all of it in the shader.
  const RAINV = `${GL_COMMON}
attribute vec4 iP; varying vec2 vQ; varying float vA; void main(){ vec3 B = vec3(26., 15., 26.), v = vec3(1.4, -15., .5); vec3 p = iP.xyz * B + v * uT * (.8 + .4 * iP.w); p = mod(p - uEye + B * .5, B) - B * .5 + uEye; vec3 d = normalize(v), s = normalize(cross(d, p - uEye)); float l = length(p - uEye), L = .34 + .3 * iP.w; vec3 w = p + d * position.y * L + s * position.x * (.0028 + l * .00042); vQ = position.xy; vA = smoothstep(.6, 2.2, l) * smoothstep(14., 8., l) * smoothstep(.0, .25, w.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
  const RAINF = `${GL_COMMON}\nuniform vec3 uSunC, uZen, uHor; varying vec2 vQ; varying float vA; void main(){ float m = (1. - abs(vQ.x)) * smoothstep(1., .2, abs(vQ.y)) * vA * .34; if (m < .004) discard; gl_FragColor = vec4((uHor * 1.25 + uZen * .4) * m, m * .55); }`;
  const FSV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  return { COMMON: GL_COMMON, FSV, VERT2, FRAG2, GRASSV, STONEV, FLOWV, SHF, SKYV, SKYF, AOF, AOB, RAYF, DOWN, UPS, GRADE, FXAA, PV, PF, RAINV, RAINF };
})();
