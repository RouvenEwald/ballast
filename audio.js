'use strict';
/* Alle Klänge werden live erzeugt, es gibt keine Tondateien. */
const Ton = {
  an: true, last: {},
  init() { /* erst nach einer Berührung erlaubt */
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      const ac = this.ac = new A(), out = this.out = ac.createGain(); out.gain.value = 0.5; const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
      const n = this.rausch = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const m = this.mo = { g: ac.createGain(), f: ac.createBiquadFilter(), o: [], w: ac.createGain(), wf: ac.createBiquadFilter() }; m.g.gain.value = 0; m.f.type = 'lowpass'; m.f.frequency.value = 400; m.f.connect(m.g); m.g.connect(out);
      for (const [t, k] of [['sawtooth', 1], ['square', 0.501], ['sawtooth', 1.506]]) { const o = ac.createOscillator(); o.type = t; o.frequency.value = 60 * k; const g = ac.createGain(); g.gain.value = 0.3; o.connect(g); g.connect(m.f); o.start(); m.o.push([o, k]); }
      const s = ac.createBufferSource(); s.buffer = n; s.loop = true; m.wf.type = 'bandpass'; m.wf.Q.value = 0.6; m.w.gain.value = 0; s.connect(m.wf); m.wf.connect(m.w); m.w.connect(out); s.start(); ac.resume().catch(() => {});
    } catch (e) { this.ac = null; }
  },
  motor(v, last, schub, rohr) { /* Tempo, Ladung 0..1 (schwer = tiefer), Schub, geschlossenes Rohr */
    if (!this.ac) return; const t = this.ac.currentTime, m = this.mo, f = 46 + v * 0.2 - last * 12 + (schub ? 24 : 0); for (const [o, k] of m.o) o.frequency.setTargetAtTime(f * k, t, 0.07);
    m.f.frequency.setTargetAtTime(260 + v * 2 + (schub ? 900 : 0), t, 0.08); m.g.gain.setTargetAtTime(this.an && v >= 0 ? 0.11 + v / 6000 : 0, t, 0.08); m.wf.frequency.setTargetAtTime(500 + v * 3.2, t, 0.1); m.w.gain.setTargetAtTime(this.an && v >= 0 ? v / 1900 * (rohr ? 1.9 : 1) : 0, t, 0.12);
  },
  still() { if (this.ac) { const t = this.ac.currentTime; this.mo.g.gain.setTargetAtTime(0, t, 0.05); this.mo.w.gain.setTargetAtTime(0, t, 0.05); } },
  hu(l, v, t, a, b, q = 0.8, ty = 'lowpass') { const c = this.ac, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; s.loop = true; f.type = ty; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + l); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.8); s.stop(t + l); },
  to(l, v, t, a, b, ty = 'square') { const c = this.ac, o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + l); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + l); },
  spiel(n, v = 1) {
    if (!this.an || !this.ac || this.ac.state !== 'running' || v < 0.04) return; const t = this.ac.currentTime; if (t - (this.last[n] || -1) < ({ laser: 0.06, schleif: 0.12, treffer: 0.09, schild: 0.12 }[n] || 0.03)) return; this.last[n] = t;
    const h = (l, g, a, b, q, d = 0, ty) => this.hu(l, g * v, t + d, a, b, q, ty), o = (l, g, a, b, ty, d = 0) => this.to(l, g * v, t + d, a, b, ty);
    ({
      laser: () => o(0.09, 0.1, 1250, 320, 'sawtooth'),
      treffer: () => { h(0.06, 0.3, 2600, 700); o(0.05, 0.12, 700, 240, 'square'); },
      rakete: () => { h(0.7, 0.5, 500, 2600); o(0.25, 0.18, 130, 320, 'sawtooth'); },
      mine: () => { h(0.8, 0.9, 2200, 90); o(0.45, 0.5, 160, 32, 'sine'); o(0.2, 0.2, 900, 200, 'square'); },
      wrack: () => { h(1.5, 1.2, 1800, 45); o(0.9, 0.7, 110, 22, 'sine'); h(0.5, 0.6, 5200, 900, 1, 0.08); h(0.9, 0.4, 700, 120, 1, 0.35); },
      zurueck: () => { o(0.4, 0.16, 220, 660, 'triangle'); o(0.3, 0.1, 440, 1320, 'sine', 0.08); },
      box: () => [523, 659, 988].forEach((f, i) => o(0.12, 0.2, f, f * 1.01, 'triangle', i * 0.06)),
      turbo: () => { h(1.1, 0.6, 500, 6000, 0.7); o(0.9, 0.2, 140, 900, 'sawtooth'); },
      schild: () => { o(0.22, 0.2, 1400, 700, 'sine'); o(0.18, 0.12, 2100, 1050, 'sine', 0.02); },
      sprung: () => { h(0.5, 0.35, 700, 2600, 0.9, 0, 'bandpass'); o(0.3, 0.1, 200, 420, 'triangle'); },
      landung: () => { o(0.2, 0.45, 110, 38, 'sine'); h(0.18, 0.45, 1500, 180); },
      sturz: () => o(1.2, 0.22, 620, 70, 'triangle'),
      kauf: () => { o(0.08, 0.2, 988, 988, 'square'); o(0.28, 0.18, 1319, 1319, 'square', 0.08); }, nein: () => o(0.18, 0.2, 170, 130, 'square'),
      leicht: () => { o(0.09, 0.12, 520, 540, 'triangle', 0.08); o(0.14, 0.12, 780, 800, 'triangle', 0.17); },
      knall: () => { h(0.9, 1, 1500, 60); o(0.5, 0.55, 120, 28, 'sine'); },
      schub: () => { h(0.7, 0.5, 400, 4200, 0.7); o(0.5, 0.18, 180, 720, 'sawtooth'); },
      tor: () => { o(0.35, 0.4, 96, 40, 'square'); h(0.35, 0.7, 1800, 150); o(0.8, 0.12, 340, 330, 'triangle'); },
      poller: () => { o(0.16, 0.35, 220, 60, 'square'); h(0.2, 0.5, 2400, 300); },
      schleif: () => h(0.13, 0.22, 3600, 2200, 3, 0, 'bandpass'),
      stups: () => { o(0.1, 0.3, 150, 60, 'triangle'); h(0.08, 0.3, 1200, 300); },
      heiss: () => { h(0.5, 0.3, 5200, 2500, 2, 0, 'bandpass'); o(0.2, 0.1, 300, 130, 'sawtooth'); },
      drei: () => o(0.18, 0.3, 330, 328, 'square'), los: () => { o(0.55, 0.32, 660, 655, 'square'); o(0.55, 0.2, 990, 985, 'square'); },
      sieg: () => [392, 523, 659, 784].forEach((f, i) => o(i > 2 ? 0.7 : 0.17, 0.26, f, f, 'square', i * 0.13)), aus: () => [330, 262, 196].forEach((f, i) => o(0.3, 0.24, f, f * 0.97, 'square', i * 0.2)),
      runde: () => { o(0.1, 0.2, 660, 660, 'triangle'); o(0.2, 0.2, 880, 880, 'triangle', 0.1); }
    }[n] || (() => {}))();
  }
};
