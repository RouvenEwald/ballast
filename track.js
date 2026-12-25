'use strict';
/* Strecken würfeln. bauplan(seed, haerte) liefert reine Daten (geht über die Leitung), Strecke macht daraus ein befahrbares Rohr.
   Ein Punkt im Rohr ist: s = Meter entlang der Achse, th = Winkel um die Achse, y = Höhe über der Wand. */

const RING = 4;                              /* Abstand der Rohrringe */
const LOOPWEIT = 30, LOOPZURUECK = 66;       /* seitlicher Versatz eines Loopings, Ringe bis zurück auf die Spur */

const V3 = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };

function abtasten(raw, up, n) {              /* geschlossenen Linienzug gleichmäßig abtasten, up = eigene Oben-Richtung oder null */
  const len = [0], m = raw.length; for (let i = 1; i <= m; i++) { const d = V3.sub(raw[i % m], raw[i - 1]); len.push(len[i - 1] + Math.hypot(...d)); }
  const L = len[m]; n = n || Math.round(L / RING); const out = [], ob = []; let j = 0;
  for (let i = 0; i < n; i++) { const s = L * i / n; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1), k = (j + 1) % m; out.push(V3.mix(raw[j], raw[k], f)); const a = up && up[j], b = up && up[k]; ob.push(a && b ? V3.mix(a, b, f) : null); }
  return { out, ob, L };
}
function kurve(pts) {                        /* geschlossene Catmull-Rom-Kurve */
  const m = pts.length, raw = [], sub = 60;
  for (let i = 0; i < m; i++) { const [a, b, c, d] = [pts[(i + m - 1) % m], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]]; for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t; raw.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  return abtasten(raw, null);
}
const richtung = C => { const n = C.length; return C.map((_, i) => V3.norm(V3.sub(C[(i + 1) % n], C[(i + n - 1) % n]))); };

/* Loopings in die Grundkurve setzen. Danach läuft die Spur sanft auf die alte Linie zurück. */
function weg(p) {
  const g = kurve(p.pts), lo = p.loops || []; if (!lo.length) return g;
  const T = richtung(g.out), raw = [], up = [];
  const versatz = i => lo.reduce((v, l) => v + (i > l.i && i < l.i + LOOPZURUECK ? l.d * LOOPWEIT * (1 - glatt((i - l.i) / LOOPZURUECK)) : 0), 0);
  g.out.forEach((c, i) => {
    const q = V3.norm(V3.cross(T[i], [0, 1, 0])), P = V3.add(c, q, versatz(i)); raw.push(P); up.push(null);
    const l = lo.find(l => l.i === i); if (!l) return; const U = V3.cross(q, T[i]), N = 64;
    for (let k = 1; k < N; k++) { const f = k / N * Math.PI * 2, r = l.r; let X = V3.add(P, T[i], r * Math.sin(f)); X = V3.add(X, U, r * (1 - Math.cos(f))); X = V3.add(X, q, l.d * LOOPWEIT * glatt(k / N)); raw.push(X); up.push(V3.norm(V3.add(V3.add([0, 0, 0], T[i], -Math.sin(f)), U, Math.cos(f)))); }
  });
  return abtasten(raw, up);
}

class Strecke {
  constructor(p) {
    this.p = p; const { out, ob, L } = weg(p), n = this.n = out.length; this.C = out; this.L = L; this.ds = L / n; const ds = this.ds, T = this.T = richtung(out), plan = p.plan || [];
    const flach = T.map(t => V3.norm(V3.cross(t, [0, 1, 0]))), kr = (Q, w) => { let K = T.map((_, i) => ob[i] && w ? 0 : V3.dot(V3.sub(T[(i + 1) % n], T[(i + n - 1) % n]), Q[i]) / (2 * ds)); for (let k = 0; k < 6; k++) K = K.map((v, i) => (K[(i + n - 1) % n] + 2 * v + K[(i + 1) % n]) / 4); return K; };
    const Kf = kr(flach, true), schr = plan.filter(o => o.k === 'schraube');
    let U = T.map((t, i) => {
      if (ob[i]) return V3.norm(V3.add(ob[i], t, -V3.dot(ob[i], t)));
      const b = clamp(Kf[i] * 26, -0.6, 0.6), s = i * ds, u = V3.cross(flach[i], t); let w = b; for (const o of schr) if (s > o.a && s < o.b) w += o.d * Math.PI * 2 * glatt((s - o.a) / (o.b - o.a));
      return V3.add(V3.add([0, 0, 0], u, Math.cos(w)), flach[i], Math.sin(w));
    });
    this.U = U.map((u, i) => { const m = V3.add(V3.add(V3.add([0, 0, 0], U[(i + n - 1) % n]), u, 2), U[(i + 1) % n]); return V3.norm(V3.add(m, T[i], -V3.dot(m, T[i]))); });
    this.Q = T.map((t, i) => V3.norm(V3.cross(t, this.U[i]))); this.K = kr(this.Q, false);
    this.kmax = Math.max(...Kf.map(Math.abs)); this.smax = Math.max(...T.map((t, i) => ob[i] ? 0 : Math.abs(t[1])));
    this.loops = []; let a = -1; for (let i = 0; i <= n; i++) { if (i < n && ob[i]) { if (a < 0) a = i; } else if (a >= 0) { this.loops.push({ a: a * ds, b: (i - 1) * ds }); a = -1; } }
    for (const k of ['dach', 'luecke', 'schraube', 'tor', 'rotor', 'schub', 'poller', 'schanze', 'ring', 'box', 'mine']) this[k] = plan.filter(o => o.k === k);
    this.dinge = plan.filter(o => o.s != null).sort((x, y) => x.s - y.s);
  }
  /* kleinster Abstand zweier Rohrteile, die nicht direkt aufeinander folgen */
  get eng() { let e = 1e9; const C = this.C, n = this.n; for (let i = 0; i < n; i += 3) for (let j = i + 26; j < n; j += 3) { if (n - j + i < 26) break; const a = C[i], b = C[j]; e = Math.min(e, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } return e; }
  mod(s) { s %= this.L; return s < 0 ? s + this.L : s; }
  at(s) { const f = this.mod(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f); return { k: lerp(this.K[i], this.K[j], t), y: lerp(this.T[i][1], this.T[j][1], t) }; }
  frame(s) { const f = this.mod(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f); return { C: V3.mix(this.C[i], this.C[j], t), T: V3.norm(V3.mix(this.T[i], this.T[j], t)), U: V3.norm(V3.mix(this.U[i], this.U[j], t)), Q: V3.norm(V3.mix(this.Q[i], this.Q[j], t)) }; }
  pos(s, th, r) { const f = this.frame(s), a = Math.sin(th) * r, b = -Math.cos(th) * r; return [0, 1, 2].map(j => f.C[j] + f.Q[j] * a + f.U[j] * b); }
  /* Wie weit darf man an dieser Stelle die Wand hoch? Im geschlossenen Rohr ganz herum. */
  rand(s) { s = this.mod(s); for (const d of this.dach) if (s >= d.a && s <= d.b) return s > d.b - 45 ? lerp(PHY.rand, Math.PI, (d.b - s) / 45) : Infinity; return PHY.rand; }
  innen(s) { s = this.mod(s); return this.dach.some(d => s >= d.a && s <= d.b); }
  loch(s) { s = this.mod(s); for (const l of this.luecke) if (s > l.a && s < l.b) return l; return null; }
  /* Höhe der großen Rampe vor einer Lücke */
  rampe(s) { s = this.mod(s); for (const l of this.luecke) if (s > l.a - PHY.rampe && s <= l.a) { const u = (s - l.a + PHY.rampe) / PHY.rampe; return 2.6 * u * u; } return 0; }
  /* Abstand von a nach b in Fahrtrichtung, kürzester Weg */
  weg(a, b) { const d = this.mod(b - a); return d > this.L / 2 ? d - this.L : d; }
}

function bauplan(seed, stufe = 'wild') {
  const H = HAERTE[stufe] || HAERTE.wild, r = zufall(seed), von = (a, b) => a + r() * (b - a), ganz = ([a, b]) => a + Math.floor(r() * (b - a + 1)), R2 = v => Math.round(v * 100) / 100;
  let best = null; const wollen = ganz(H.loop);
  for (let tries = 0; tries < 700; tries++) {
    /* Grundform: Ring mit Beulen oder liegende Acht mit Überführung */
    const acht = stufe !== 'hafen' && r() < 0.45; let pts = [];
    if (acht) { const n = 12, A = von(400, 500), B = von(210, 290), hoch = von(26, 38) * (r() < 0.5 ? -1 : 1); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (r() - 0.5) * 0.12, mitte = i % 6 === 0; pts.push([A * Math.sin(a) + (mitte ? 0 : (r() - 0.5) * 90), hoch * Math.cos(a) + (r() - 0.5) * H.auf * (mitte ? 0.04 : 0.32), B * Math.sin(2 * a) + (mitte ? 0 : (r() - 0.5) * 90)]); } }
    else { const n = 9 + Math.floor(r() * 5), base = von(330, 450); for (let i = 0; i < n; i++) { const a = (i + (r() - 0.5) * 0.62) / n * Math.PI * 2, d = base * (0.5 + r() * 0.78); pts.push([Math.cos(a) * d, (r() - 0.5) * H.auf, Math.sin(a) * d]); } const h = pts.map(p => p[1]); pts.forEach((p, i) => { p[1] = (h[(i + n - 1) % n] + 2 * h[i] + h[(i + 1) % n]) / 4; }); }
    const tief = Math.min(...pts.map(p => p[1])); pts = pts.map(p => [p[0], p[1] - tief + 20, p[2]].map(v => Math.round(v * 10) / 10));
    const g = new Strecke({ pts }); if (g.L < H.lang[0] || g.L > H.lang[1] || g.kmax > 1 / 46 || g.smax > H.steil || g.eng < 34) continue;
    /* Plätze für Loopings: gerade und flach */
    const loops = []; if (wollen) { const pl = []; for (let i = 62; i < g.n - LOOPZURUECK - 16; i++) { let ok = Math.abs(g.T[i][1]) < 0.16; for (let j = i - 16; ok && j < i + 12; j++) if (Math.abs(g.K[j]) > 1 / 150) ok = false; if (ok) pl.push(i); }
      for (let v = 0; v < 24 && loops.length < wollen && pl.length; v++) { const i = pl[Math.floor(r() * pl.length)]; if (loops.some(l => Math.abs(l.i - i) < LOOPZURUECK + 60)) continue; const l = { i, r: Math.round(von(31, 39)), d: r() < 0.5 ? -1 : 1 }, t = new Strecke({ pts, loops: [...loops, l].sort((a, b) => a.i - b.i) }); if (t.eng > 23 && t.kmax < 1 / 44) loops.push(l); } loops.sort((a, b) => a.i - b.i); }
    if (!best || loops.length > best.loops.length) best = { pts, loops }; if (best.loops.length >= wollen || tries > 320) break;
  }
  const t = new Strecke(best), L = t.L, plan = [], belegt = [], gerade = (a, b, k) => { for (let s = a; s <= b; s += 6) if (Math.abs(t.at(s).k) > k) return false; return true; };
  const inLoop = (a, b) => t.loops.some(l => b > l.a && a < l.b), zone = (k, a, b, d) => plan.some(o => o.k === k && b + d > o.a && a - d < o.b);
  const suche = (n, f, m = 500) => { for (let i = 0, c = 0; i < n && c < m; c++) if (f()) i++; };
  const frei = (s, d) => s > 170 && s < L - 60 && belegt.every(f => Math.abs(f[0] - s) > d + f[1]), vorSprung = (s, a, b) => plan.some(o => o.k === 'luecke' && s > o.a - a && s < o.b + b), dach = s => plan.some(p => p.k === 'dach' && s > p.a + 20 && s < p.b - 55);
  /* Schrauben: das Rohr dreht sich einmal um sich selbst */
  suche(ganz(H.schraube), () => { const l = von(170, 220), s = von(230, L - 170 - l); if (inLoop(s - 50, s + l + 50) || zone('schraube', s, s + l, 120) || !gerade(s, s + l, 1 / 90)) return false; plan.push({ k: 'schraube', a: R2(s), b: R2(s + l), d: r() < 0.5 ? -1 : 1 }); return true; });
  /* Lücken mit großer Rampe */
  suche(ganz(H.luecke), () => { const l = von(...H.weit), s = von(300, L - 160 - l); if (inLoop(s - 110, s + l + 45) || zone('schraube', s - 50, s + l + 40, 0) || zone('luecke', s, s + l, 230) || !gerade(s - 50, s + l + 30, 1 / 85)) return false; plan.push({ k: 'luecke', a: R2(s), b: R2(s + l) }); const th = R2((r() - 0.5) * 1.5); if (r() < 0.75) plan.push({ k: 'ring', s: R2(s + l * 0.5), th, y: 5 }); belegt.push([s + l / 2, l / 2 + 26]); const n = l > 58 ? 2 : 1; for (let i = 0; i < n; i++) plan.push({ k: 'schub', s: R2(s - 74), th: R2(n > 1 ? (i ? 0.62 : -0.62) : (r() - 0.5) * 1.2) }); belegt.push([s - 74, 16]); return true; });
  /* geschlossene Rohre */
  suche(ganz(H.dach), () => { const l = von(130, 260), s = von(250, L - 300 - l); if (inLoop(s - 30, s + l + 30) || zone('dach', s, s + l, 200) || zone('luecke', s, s + l, 70) || zone('schraube', s, s + l, 30)) return false; plan.push({ k: 'dach', a: R2(s), b: R2(s + l) }); return true; });
  const offen = (s, d) => !plan.some(p => p.k === 'dach' && s > p.a - d && s < p.b + d);
  /* Schleusentore, oft mit Schanze davor: wer springt, fliegt darüber */
  suche(ganz(H.tor), () => { const s = von(260, L - 90); if (!frei(s, 125) || vorSprung(s, 200, 70) || inLoop(s - 60, s + 20) || !gerade(s - 60, s, 1 / 105) || !offen(s, 28)) return false; plan.push({ k: 'tor', s: R2(s), th: R2((r() - 0.5) * 1.5), p: R2(von(3.8, 5)), o: R2(r() * 5) }); belegt.push([s, 22]); if (r() < 0.6 && offen(s - 50, 20)) { plan.push({ k: 'schanze', s: R2(s - 52), th: R2((r() < 0.5 ? -1 : 1) * von(0.3, 1.25)) }); belegt.push([s - 50, 12]); } return true; });
  /* Rotoren */
  suche(ganz(H.rotor), () => { const s = von(260, L - 90); if (!frei(s, 110) || vorSprung(s, 200, 70) || inLoop(s - 40, s + 20) || !gerade(s - 60, s, 1 / 90)) return false; plan.push({ k: 'rotor', s: R2(s), n: r() < 0.55 ? 2 : 3, w: R2((r() < 0.5 ? -1 : 1) * von(0.9, 1.6)), o: R2(r() * 6) }); belegt.push([s, 20]); return true; });
  /* freie Schanzen mit Ring in der Luft */
  suche(ganz(H.schanze), () => { const s = von(220, L - 130); if (!frei(s, 45) || vorSprung(s, 130, 40) || !offen(s + 30, 45) || inLoop(s - 10, s + 90)) return false; const th = R2((r() - 0.5) * 2.4); plan.push({ k: 'schanze', s: R2(s), th }, { k: 'ring', s: R2(s + 52), th, y: 4.6 }); belegt.push([s + 28, 42]); return true; });
  /* Item-Boxen in festen Abständen, meist drei nebeneinander */
  suche(Math.round(L / 420), () => { const s = von(240, L - 80); if (!frei(s, 26) || vorSprung(s, 30, 24) || plan.some(o => o.k === 'box' && Math.abs(o.s - s) < 270)) return false; const m = r() < 0.6 ? 3 : 2, a = (r() - 0.5) * 1.3; for (let i = 0; i < m; i++) plan.push({ k: 'box', s: R2(s), th: R2(a + (i - (m - 1) / 2) * 0.72) }); belegt.push([s, 14]); return true; });
  /* Minen in Trauben */
  suche(H.mine, () => { const s = von(220, L - 70); if (!frei(s, 24) || vorSprung(s, 60, 50)) return false; const m = 2 + Math.floor(r() * 3), dr = dach(s); for (let i = 0; i < m; i++) plan.push({ k: 'mine', s: R2(s + (r() - 0.5) * 22), th: R2(dr ? (r() - 0.5) * 6 : (i - (m - 1) / 2) * 0.62 + (r() - 0.5) * 0.35) }); belegt.push([s, 20]); return true; });
  /* Schubplatten und Poller */
  suche(Math.round(L / 185), () => { const s = von(190, L - 70); if (!frei(s, 24) || vorSprung(s, 24, 14)) return false; plan.push({ k: 'schub', s: R2(s), th: R2(dach(s) ? (r() - 0.5) * 6 : (r() < 0.5 ? -1 : 1) * r() * 1.35) }); belegt.push([s, 16]); return true; });
  suche(Math.round(L / H.poller), () => { const s = von(230, L - 70); if (!frei(s, 32) || vorSprung(s, 170, 60)) return false; const m = 1 + Math.floor(r() * 3), a = (r() - 0.5) * 2, g = von(0.62, 0.97); for (let j = 0; j < m; j++) { const w = a + (j - (m - 1) / 2) * g; if (dach(s) || Math.abs(w) < 1.6) plan.push({ k: 'poller', s: R2(s), th: R2(w) }); } belegt.push([s, 14]); return true; });
  return { v: VERSION, seed, stufe, pts: best.pts, loops: best.loops, plan, licht: Math.floor(r() * LICHT.length) };
}

/* Öffnung eines Tors zur Rennzeit t: 0 zu, 1 ganz offen */
function torAuf(o, t) { const f = ((t + o.o) % o.p + o.p) % o.p / o.p; return f < 0.46 ? 1 : f < 0.62 ? 1 - (f - 0.46) / 0.16 : f < 0.8 ? 0 : (f - 0.8) / 0.2; }
const TORWEIT = 2.1, torFrei = (o, th, t) => Math.abs(wrap(th - o.th)) < TORWEIT * torAuf(o, t) - 0.09;
/* Trifft man zur Zeit t einen Rotorarm? */
function rotorFrei(o, th, y, t) { const g = 2.1 / Math.max(3, PHY.R - PHY.H - y); for (let k = 0; k < o.n; k++) if (Math.abs(wrap(th - o.o - o.w * t - k * Math.PI * 2 / o.n)) < g) return false; return true; }
