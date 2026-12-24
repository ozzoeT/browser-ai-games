'use strict';
// One score, five orchestras: the harmony never stops, only the instruments change with the world.
const AUDIO = {
  on: true, w: 0, mix: 0, step: 0, next: 0, slow: 0,
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C();
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.vol = c.createGain(); this.vol.gain.value = this.on ? .8 : 0; this.out.connect(this.vol).connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.lp).connect(this.out); this.sfx = c.createGain(); this.sfx.gain.value = .75; this.sfx.connect(this.out);
    const n = c.sampleRate * 1.8 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); } this.rev = c.createConvolver(); this.rev.buffer = b; const rg = c.createGain(); rg.gain.value = .22; this.rev.connect(rg).connect(this.lp);
    const m = c.sampleRate, nb = this.nb = c.createBuffer(1, m, m), d = nb.getChannelData(0); for (let i = 0; i < m; i++) d[i] = Math.random() * 2 - 1; this.next = c.currentTime + .1; this.tm = setInterval(() => this.tick(), 40);
  },
  toggle() { this.on = !this.on; if (this.vol) this.vol.gain.setTargetAtTime(this.on ? .8 : 0, this.c.currentTime, .05); return this.on; },
  hz: m => 440 * Math.pow(2, (m - 69) / 12),
  // One note: oscillator, envelope, optional filter sweep and reverb.
  n(t, m, d, o) { const c = this.c, os = c.createOscillator(), g = c.createGain(), v = o.v || .1; os.type = o.w || 'sine'; const f = this.hz(m); os.frequency.setValueAtTime(o.f0 ? f * o.f0 : f, t); if (o.f0) os.frequency.exponentialRampToValueAtTime(f, t + (o.ft || .05)); if (o.f1) os.frequency.exponentialRampToValueAtTime(f * o.f1, t + d); if (o.det) os.detune.value = o.det; if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.4; lg.gain.value = o.vib; l.connect(lg).connect(os.detune); l.start(t); l.stop(t + d + .1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); if (o.hold) g.gain.setValueAtTime(v, t + d * .7); g.gain.exponentialRampToValueAtTime(.0004, t + d); let x = os; if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.Q.value = o.q || 1; f2.frequency.setValueAtTime(o.lp, t); f2.frequency.exponentialRampToValueAtTime(o.lp1 || o.lp, t + d); os.connect(f2); x = f2; } x.connect(g); g.connect(o.s ? this.sfx : this.mus); if (o.r) g.connect(this.rev); os.start(t); os.stop(t + d + .05); },
  z(t, d, o) { const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.nb; s.loop = true; f.type = o.ty || 'highpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.f || 6000, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v || .1, t + (o.a || .002)); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(f).connect(g); g.connect(o.s ? this.sfx : this.mus); if (o.r) g.connect(this.rev); s.start(t, Math.random() * .5); s.stop(t + d + .02); },
  CH: [[50, 62, 65, 69], [46, 62, 65, 70], [53, 60, 65, 69], [48, 60, 64, 67], [50, 62, 65, 69], [46, 62, 65, 70], [43, 62, 67, 70], [45, 61, 64, 69]],
  // Lead line, one number per sixteenth over 4 bars (0 rest); same tune for every orchestra.
  LD: [74, 0, 0, 72, 74, 0, 77, 0, 81, 0, 0, 79, 77, 0, 76, 0, 74, 0, 0, 70, 74, 0, 77, 0, 79, 0, 77, 0, 74, 0, 72, 0, 72, 0, 0, 69, 72, 0, 77, 0, 81, 0, 0, 84, 81, 0, 79, 0, 76, 0, 0, 72, 76, 0, 79, 0, 77, 76, 74, 0, 72, 0, 0, 0],
  tick() { const c = this.c; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05; while (this.next < c.currentTime + .13) { this.play(this.step++, this.next); this.next += .125; } },
  play(s, t) {
    const w = this.w, q = s % 16, bar = (s >> 4) % 8, ch = this.CH[bar], f = this.mix, ld = this.LD[s % 64], N = (m, d, o) => this.n(t, m, d, o), Z = (d, o) => this.z(t, d, o), hot = f > .5, lead = (s >> 6) % 2 === 1 || !hot;
    if (w === INK) {
      if (hot) { if ([0, 3, 6, 10].includes(q)) { N(33, .45, { f0: 2.6, ft: .07, v: q ? .3 : .5, r: 1 }); Z(.05, { f: 500, ty: 'bandpass', v: .12 }); } if (q === 12 || q === 14) N(45, .2, { f0: 2, ft: .04, v: .25, r: 1 }); if (q % 4 === 2) Z(.04, { f: 3200, ty: 'bandpass', q: 6, v: .16 }); if (q === 0) N(ch[0] - 12, 1.6, { w: 'triangle', v: .2 }); }
      if (lead && ld) { N(ld, .7, { w: 'triangle', v: .15, r: 1 }); N(ld + 12, .16, { w: 'square', v: .03 }); } if (q % 4 === 0) N(ch[1 + (q >> 2) % 3], .55, { w: 'triangle', v: .09, r: 1 }); if (q === 0 && bar % 4 === 0) N(ch[2] + 12, 3.4, { w: 'sine', v: .06, a: .5, vib: 22, r: 1 });
    } else if (w === NEON) {
      if (hot) { if (q % 4 === 0) { N(33, .28, { f0: 4, ft: .05, v: .55 }); } if (q % 8 === 4) { Z(.22, { f: 1500, ty: 'bandpass', v: .26, r: 1 }); } if (q % 2) Z(.04, { f: 8000, v: .07 }); }
      N(ch[0] - 12 + (q % 4 === 3 ? 12 : 0), .13, { w: 'sawtooth', v: .17, lp: q % 4 ? 900 : 1800, lp1: 200, q: 6 }); N(ch[1 + q % 3] + (q % 6 > 2 ? 12 : 0), .12, { w: 'square', v: .035, lp: 3200, r: 1 });
      if (lead && ld) for (const d of [-9, 9]) N(ld, .32, { w: 'sawtooth', v: .055, det: d, lp: 4200, lp1: 900, r: 1 }); if (q === 0) for (const m of ch.slice(1)) N(m, 1.95, { w: 'sawtooth', v: .022, a: .2, hold: 1, lp: 1100, r: 1 });
    } else if (w === COMIC) {
      if (hot) { if ([0, 6, 8, 13].includes(q)) N(34, .18, { f0: 3.4, ft: .04, v: .5 }); if (q % 8 === 4) { Z(.15, { f: 2200, ty: 'bandpass', v: .3 }); N(55, .1, { v: .15 }); } Z(.035, { f: 9000, v: q % 4 === 2 ? .13 : .05 }); }
      const bl = [0, 0, 12, 0, 0, 7, 0, 10, 12, 0, 0, 0, 7, 0, 10, 12][q]; if ([0, 2, 3, 5, 7, 8, 10, 12, 14, 15].includes(q)) N(ch[0] - 12 + bl, .12, { w: 'square', v: .14, lp: 1500, lp1: 300, q: 5 }); if ([2, 6, 11, 14].includes(q)) for (const m of ch.slice(1)) N(m, .09, { w: 'sawtooth', v: .05, lp: 3000 });
      if (lead && ld) for (const d of [-6, 6, 0]) N(ld - (d ? 0 : 12), .2, { w: 'sawtooth', v: .06, det: d, a: .02, lp: 800, lp1: 3500 });
    } else if (w === VOX) {
      if (hot) { if (q % 4 === 0) N(38, .12, { w: 'square', f0: 4, ft: .04, v: .16 }); if (q % 8 === 4) Z(.1, { f: 3000, v: .14 }); if (q % 2 === 0) Z(.025, { f: 10000, v: .06 }); }
      if (q % 2 === 0) N(ch[0] - (q % 4 ? 0 : 12), .11, { w: 'triangle', v: .24, hold: 1 }); N(ch[1 + q % 3] + 12, .055, { w: 'square', v: .035, hold: 1 }); if (lead && ld) N(ld + 12, .13, { w: 'square', v: .075, hold: 1, vib: 14 });
    } else {
      if (hot) { if (q === 0 || q === 10) N(33, .7, { f0: 2, ft: .08, v: .42, r: 1 }); if (q % 4 === 0) Z(.08, { f: 4000, v: .035, a: .03 }); if (q % 2 === 0) for (const d of [-7, 7]) N(ch[1 + (q >> 1) % 3] - 12, .19, { w: 'sawtooth', v: .06, det: d, a: .02, lp: 1900, r: 1 }); }
      if (q === 0) { N(ch[0] - 12, 2, { w: 'sawtooth', v: .11, a: .15, hold: 1, lp: 600 }); for (const m of ch.slice(1)) for (const d of [-8, 8]) N(m, 2.1, { w: 'sawtooth', v: .028, det: d, a: .3, hold: 1, lp: 1700, vib: 9, r: 1 }); } if (lead && ld) for (const d of [-5, 5]) N(ld, .5, { w: 'sawtooth', v: .055, det: d, a: .05, lp: 2600, vib: 16, r: 1 });
    }
  },
  sync(rdt) { if (!this.c) return; const f = this.slow > .3 ? 500 : 18000; if (this.lf !== f) { this.lf = f; this.lp.frequency.setTargetAtTime(f, this.c.currentTime, .06); } },
  s(k, a = 1) {
    if (!this.c || this.c.state !== 'running' || !this.on) return; const t = this.c.currentTime, w = this.w, N = (m, d, o, dt = 0) => this.n(t + dt, m, d, Object.assign({ s: 1 }, o)), Z = (d, o, dt = 0) => this.z(t + dt, d, Object.assign({ s: 1 }, o)), r = Math.random();
    if (k === 'swing') { Z(.16 * a, { ty: 'bandpass', f: 900 + r * 500, f1: 3800, q: 1.4, v: .3, a: .03 }); if (w === NEON) N(52, .18, { w: 'sawtooth', f1: 1.8, v: .06, lp: 1600 }); if (w === VOX) N(70 + r * 4, .08, { w: 'square', f1: 1.6, v: .05 }); }
    else if (k === 'hit') { const v = .5 * Math.min(1.3, .7 + a * .3); N(34, .16, { f0: 4, ft: .05, v }); if (w === INK) { Z(.09, { ty: 'bandpass', f: 1200, q: 4, v: .5 }); N(88 + r * 5, .3, { w: 'triangle', v: .06, r: 1 }); } else if (w === NEON) { N(60, .2, { w: 'sawtooth', f1: .2, v: .16, lp: 5000, lp1: 300 }); Z(.12, { f: 5000, v: .22 }); } else if (w === COMIC) { Z(.13, { ty: 'bandpass', f: 1700, f1: 350, q: 1, v: .65 }); N(58, .12, { w: 'square', f1: .4, v: .12 }); } else if (w === VOX) { N(64 + r * 7, .1, { w: 'square', f1: .3, v: .16 }); Z(.07, { f: 2500, v: .18 }); } else { Z(.16, { ty: 'lowpass', f: 900, f1: 200, v: .7 }); N(74 + r * 3, .3, { w: 'triangle', v: .07, r: 1 }); } }
    else if (k === 'reso') { for (let i = 0; i < 3; i++) N([74, 81, 86][i] + (this.rs = ((this.rs || 0) + 2) % 8), .22, { w: w === VOX ? 'square' : 'triangle', v: .11, r: 1 }, i * .035); }
    else if (k === 'shift') { const b = this.CH[(this.step >> 4) % 8]; Z(.5, { ty: 'bandpass', f: 300, f1: 6000, q: 1.2, v: .35, a: .12, r: 1 }); b.slice(1).forEach((m, i) => N(m + 12, .7, { w: ['triangle', 'sawtooth', 'square', 'square', 'sawtooth'][w], v: .05, lp: 3000, r: 1 }, .04 + i * .03)); N(38, .5, { f0: 3, ft: .12, v: .4 }); }
    else if (k === 'dash') Z(.2, { ty: 'bandpass', f: 2500, f1: 500, v: .25, a: .02 });
    else if (k === 'phase') { N(62, .8, { f0: .5, ft: .3, w: 'triangle', v: .2, r: 1 }); N(81, .8, { v: .12, r: 1 }, .08); Z(.6, { f: 7000, v: .08, a: .2 }); }
    else if (k === 'hurt') { N(45, .3, { w: 'sawtooth', f1: .4, v: .25, lp: 1200 }); Z(.2, { ty: 'lowpass', f: 1400, f1: 200, v: .6 }); }
    else if (k === 'warn') N(76, .1, { w: 'square', v: .045 });
    else if (k === 'slam') { N(26, .55, { f0: 4, ft: .1, v: .8 }); Z(.5, { ty: 'lowpass', f: 1200, f1: 90, v: .8, r: 1 }); }
    else if (k === 'die') { N(57, .35, { w: 'sawtooth', f1: .3, v: .14, lp: 2400, r: 1 }); Z(.4, { ty: 'bandpass', f: 3000, f1: 400, v: .25, r: 1 }); }
    else if (k === 'roar') { for (const d of [-20, 0, 25]) N(33, 1.5, { w: 'sawtooth', f0: 1.7, ft: .25, f1: .7, det: d, a: .08, hold: 1, vib: 60, v: .2, lp: 900, lp1: 260, q: 3, r: 1 }); Z(1.4, { ty: 'bandpass', f: 500, f1: 220, q: 1, v: .7, a: .12, r: 1 }); }
    else if (k === 'fire') { Z(a, { ty: 'lowpass', f: 700, f1: 420, q: .7, v: .95, a: .25, r: 1 }); Z(a, { ty: 'bandpass', f: 1900, f1: 900, q: .6, v: .3, a: .3 }); N(31, a, { w: 'sawtooth', v: .16, a: .2, hold: 1, vib: 70, lp: 300 }); }
    else if (k === 'whoof') { Z(.45, { ty: 'lowpass', f: 1800, f1: 160, v: .7 * a, a: .02, r: 1 }); N(30, .35, { f0: 3, ft: .09, v: .45 * a }); }
    else if (k === 'inhale') { Z(1, { ty: 'bandpass', f: 250, f1: 2600, q: 2, v: .45, a: .9 }); N(40, 1, { w: 'sawtooth', f1: 2, v: .08, a: .8, lp: 700 }); }
    else if (k === 'crack') { N(26, .7, { f0: 5, ft: .1, v: .8 }); Z(.06, { f: 3500, v: .8 }); Z(.7, { ty: 'bandpass', f: 2400, f1: 200, q: .6, v: .5, r: 1 }); }
    else if (k === 'pick') [62, 69, 74, 81].forEach((m, i) => N(m, .5, { w: 'triangle', v: .12, r: 1 }, i * .05));
    else if (k === 'orb') N(58, .4, { f1: 2.2, w: 'triangle', v: .14, r: 1 });
    else if (k === 'deflect') { N(93, .4, { w: 'triangle', v: .16, r: 1 }); N(88, .3, { w: 'square', v: .04 }); }
    else if (k === 'ult') { [50, 57, 62, 65, 69, 74].forEach((m, i) => N(m, 1.6, { w: 'sawtooth', v: .06, lp: 500, lp1: 5000, r: 1 }, i * .05)); N(26, 1.4, { f0: 5, ft: .3, v: .6 }); }
    else if (k === 'boom') { N(24, 1, { f0: 6, ft: .15, v: .9 }); Z(1, { ty: 'lowpass', f: 5000, f1: 100, v: .8, r: 1 }); [74, 77, 81, 86].forEach((m, i) => N(m, .9, { w: 'triangle', v: .1, r: 1 }, i * .04)); }
    else if (k === 'win') [62, 65, 69, 74, 77, 81].forEach((m, i) => N(m, .9, { w: 'triangle', v: .14, r: 1 }, i * .11)); else if (k === 'ready') [69, 74, 81].forEach((m, i) => N(m, .3, { w: 'square', v: .06, r: 1 }, i * .07)); else if (k === 'ui') N(74, .08, { w: 'triangle', v: .12 }); else if (k === 'heal') [65, 69, 72, 77].forEach((m, i) => N(m, .35, { v: .1, r: 1 }, i * .06));
  }
};
