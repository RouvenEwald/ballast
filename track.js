'use strict';
/* Strecken würfeln. bauplan(seed) liefert reine Daten (geht über die Leitung), Strecke macht daraus ein befahrbares Rohr. */

const RING = 4;                              /* Abstand der Rohrringe */

function kurve(pts, n) {                     /* geschlossene Catmull-Rom-Kurve, gleichmäßig abgetastet */
  const m = pts.length, raw = [], sub = 60;
  for (let i = 0; i < m; i++) {
    const [a, b, c, d] = [pts[(i + m - 1) % m], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      raw.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  const len = [0]; for (let i = 1; i <= raw.length; i++) { const p = raw[i - 1], q = raw[i % raw.length]; len.push(len[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }
  const L = len[raw.length]; n = n || Math.round(L / RING); const out = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const s = L * i / n; while (len[j + 1] < s) j++;
    const f = (s - len[j]) / (len[j + 1] - len[j]), p = raw[j], q = raw[(j + 1) % raw.length]; out.push([0, 1, 2].map(k => p[k] + (q[k] - p[k]) * f));
  }
  return { out, L };
}

function bauplan(seed) {
  const r = zufall(seed); let pts, q;
  for (let tries = 0; tries < 400; tries++) {
    const n = 9 + Math.floor(r() * 5), base = 330 + r() * 110; pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i + (r() - 0.5) * 0.62) / n * Math.PI * 2, d = base * (0.5 + r() * 0.78);
      pts.push([Math.cos(a) * d, 0, Math.sin(a) * d]);
    }
    let h = pts.map(() => (r() - 0.5) * 120); h = h.map((v, i) => (h[(i + n - 1) % n] + 2 * v + h[(i + 1) % n]) / 4 + 62);
    pts.forEach((p, i) => { p[1] = h[i]; }); pts = pts.map(p => p.map(v => Math.round(v * 10) / 10));
    q = kurve(pts); if (q.L < 2050 || q.L > 3050) continue;
    const t = new Strecke({ pts, plan: [] }); if (t.kmax < 1 / 46 && t.smax < 0.33 && t.eng > 44) break;
  }
  const plan = [], t = new Strecke({ pts, plan: [] }), L = t.L, frei = [], R2 = v => Math.round(v * 100) / 100;
  const ok = (s, d) => s > 170 && s < L - 60 && frei.every(f => Math.abs(f[0] - s) > d + f[1]);
  /* geschlossene Rohre */
  const nr = 1 + Math.floor(r() * 3); for (let i = 0, c = 0; i < nr && c < 60; c++) { const l = 130 + r() * 150, s = 260 + r() * (L - 560 - l); if (plan.every(p => s > p.b + 220 || s + l < p.a - 220)) { plan.push({ k: 'dach', a: R2(s), b: R2(s + l) }); i++; } }
  const dach = s => plan.some(p => p.k === 'dach' && s > p.a + 20 && s < p.b - 55);
  /* Schleusentore, möglichst auf gerader Strecke */
  const nt = 4 + Math.floor(r() * 4); for (let i = 0, c = 0; i < nt && c < 300; c++) { const s = 240 + r() * (L - 330); if (ok(s, 150) && Math.abs(t.at(s).k) < 1 / 110 && !plan.some(p => p.k === 'dach' && s > p.a - 25 && s < p.b + 25)) { plan.push({ k: 'tor', s: R2(s), th: R2((r() - 0.5) * 1.5), p: R2(3.8 + r() * 1.2), o: R2(r() * 5) }); frei.push([s, 22]); i++; } }
  /* Schubplatten */
  const ns = Math.round(L / 165); for (let i = 0, c = 0; i < ns && c < 400; c++) { const s = 190 + r() * (L - 260); if (!ok(s, 26)) continue; const w = dach(s) ? (r() - 0.5) * 6 : (r() < 0.5 ? -1 : 1) * r() * 1.35; plan.push({ k: 'schub', s: R2(s), th: R2(w) }); frei.push([s, 18]); i++; }
  /* Poller, gern in Gruppen mit Lücke */
  const np = Math.round(L / 230); for (let i = 0, c = 0; i < np && c < 400; c++) { const s = 230 + r() * (L - 300); if (!ok(s, 34)) continue; const m = 1 + Math.floor(r() * 3), a = (r() - 0.5) * 2, g = 0.62 + r() * 0.35; for (let j = 0; j < m; j++) { const w = a + (j - (m - 1) / 2) * g; if (dach(s) || Math.abs(w) < 1.6) plan.push({ k: 'poller', s: R2(s), th: R2(w) }); } frei.push([s, 14]); i++; }
  plan.sort((x, y) => (x.s ?? x.a) - (y.s ?? y.a));
  return { v: VERSION, seed, pts, plan, licht: Math.floor(r() * LICHT.length) };
}

const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };

class Strecke {
  constructor(p) {
    this.p = p; const { out, L } = kurve(p.pts), n = this.n = out.length; this.C = out; this.L = L; this.ds = L / n;
    const T = this.T = out.map((_, i) => V3.norm(V3.sub(out[(i + 1) % n], out[(i + n - 1) % n])));
    const flach = T.map(t => V3.norm(V3.cross(t, [0, 1, 0])));
    let K = T.map((_, i) => V3.dot(V3.sub(T[(i + 1) % n], T[(i + n - 1) % n]), flach[i]) / (2 * this.ds));
    for (let k = 0; k < 6; k++) K = K.map((v, i) => (K[(i + n - 1) % n] + 2 * v + K[(i + 1) % n]) / 4);
    this.K = K; this.kmax = Math.max(...K.map(Math.abs)); this.smax = Math.max(...T.map(t => Math.abs(t[1])));
    /* Rohr legt sich in die Kurve */
    this.U = T.map((t, i) => { const u = V3.cross(flach[i], t), b = clamp(K[i] * 26, -0.6, 0.6); return V3.norm([0, 1, 2].map(j => u[j] * Math.cos(b) + flach[i][j] * Math.sin(b))); });
    this.Q = T.map((t, i) => V3.norm(V3.cross(t, this.U[i])));
    this.eng = 1e9; for (let i = 0; i < n; i += 4) for (let j = i + 26; j < n; j += 4) { if (n - j + i < 26) break; const a = out[i], b = out[j]; this.eng = Math.min(this.eng, Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.1, a[2] - b[2])); }
    this.dach = p.plan.filter(o => o.k === 'dach'); this.tore = p.plan.filter(o => o.k === 'tor'); this.schub = p.plan.filter(o => o.k === 'schub'); this.poller = p.plan.filter(o => o.k === 'poller');
    this.dinge = [...this.tore, ...this.schub, ...this.poller].sort((a, b) => a.s - b.s);
  }
  mod(s) { s %= this.L; return s < 0 ? s + this.L : s; }
  at(s) {
    const f = this.mod(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    return { k: lerp(this.K[i], this.K[j], t), y: lerp(this.T[i][1], this.T[j][1], t) };
  }
  frame(s) {
    const f = this.mod(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    return { C: V3.mix(this.C[i], this.C[j], t), T: V3.norm(V3.mix(this.T[i], this.T[j], t)), U: V3.norm(V3.mix(this.U[i], this.U[j], t)), Q: V3.norm(V3.mix(this.Q[i], this.Q[j], t)) };
  }
  pos(s, th, r) { const f = this.frame(s), a = Math.sin(th) * r, b = -Math.cos(th) * r; return [0, 1, 2].map(j => f.C[j] + f.Q[j] * a + f.U[j] * b); }
  /* Wie weit darf man an dieser Stelle die Wand hoch? Im geschlossenen Rohr ganz herum. */
  rand(s) {
    s = this.mod(s); for (const d of this.dach) if (s >= d.a && s <= d.b) return s > d.b - 45 ? lerp(PHY.rand, Math.PI, (d.b - s) / 45) : Infinity;
    return PHY.rand;
  }
  innen(s) { s = this.mod(s); return this.dach.some(d => s >= d.a && s <= d.b); }
  /* Abstand von a nach b in Fahrtrichtung, kürzester Weg */
  weg(a, b) { let d = this.mod(b - a); return d > this.L / 2 ? d - this.L : d; }
}

/* Öffnung eines Tors zur Rennzeit t: 0 zu, 1 ganz offen */
function torAuf(o, t) {
  const f = ((t + o.o) % o.p + o.p) % o.p / o.p;
  return f < 0.46 ? 1 : f < 0.62 ? 1 - (f - 0.46) / 0.16 : f < 0.8 ? 0 : (f - 0.8) / 0.2;
}
const TORWEIT = 2.1, torFrei = (o, th, t) => Math.abs(wrap(th - o.th)) < TORWEIT * torAuf(o, t) - 0.09;
