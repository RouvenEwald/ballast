'use strict';
/* Regeln und Physik. Jedes Gerät rechnet sein eigenes Fahrzeug und entscheidet selbst über Treffer daran.
   Das andere Fahrzeug kommt über die Leitung (fern) oder vom Bot. */

const gewicht = c => c.spec.leer + c.ro * LAST.ro + c.mi * LAST.mi;
const endtempo = c => MOTOR * (1 - gewicht(c) / TEILER);

class Rennen {
  constructor(plan, o) {
    this.plan = plan; this.tr = new Strecke(plan); this.runden = o.runden || 2; this.regel = o.regel || 'sieg'; this.hilfe = o.hilfe !== false; this.on = o.on || (() => {});
    this.t = -3.6; this.ende = null; this.ra = []; this.mn = []; this.nr = 1; this.weg = new Set(); this.kopf = o.kopf || 0;
    this.cars = o.autos.map((a, i) => {
      const spec = FAHRZEUGE[a.typ] || FAHRZEUGE.wiesel;
      return { i, typ: a.typ, spec, art: a.art, stufe: BOTS[a.stufe ?? 1], d: -10, th: i ? 0.45 : -0.45, om: 0, v: 0, hp: spec.hp, ro: spec.ro, mi: spec.mi, heiz: 0, aus: false, schubT: 0, lt: 0, pause: 0, geist: 0, wrack: 0, fin: null, feuer: false, ein: { x: 0, br: false, la: false, ro: false, mi: false }, stoss: 0, plan: 0, zth: 0, laune: 0 };
    });
  }
  s(c) { return this.tr.mod(c.d); }
  runde(c) { return clamp(Math.floor(c.d / this.tr.L) + 1, 1, this.runden); }
  platz(c) { return this.cars.every(o => o === c || o.d <= c.d) ? 1 : 2; }

  step(dt) {
    this.t += dt; const n = Math.ceil(dt / 0.0125), h = dt / n;
    for (let k = 0; k < n; k++) {
      const t = this.t - dt + h * (k + 1);
      for (const c of this.cars) { if (c.art === 'fern') this.fern(c, h); else { if (c.art === 'bot') this.bot(c, t, h); this.fahr(c, t, h); } }
      this.raketen(t, h); this.minen(t);
    }
  }

  fahr(c, t, h) {
    const e = c.ein, tr = this.tr, sp = c.spec;
    c.pause = Math.max(0, c.pause - h); c.geist = Math.max(0, c.geist - h); c.stoss = Math.max(0, c.stoss - h * 2.4);
    if (t < 0 || c.fin != null && this.ende) { c.v = Math.max(0, c.v - 160 * h); if (t < 0) return; }
    if (c.wrack > 0) { c.wrack -= h; c.v = Math.max(0, c.v - 420 * h); if (c.wrack <= 0) { c.hp = sp.hp; c.v = 0; c.geist = 1.2; this.on('zurueck', { c }); } c.d += c.v / 3.6 * h; c.om *= 0.96; return; }
    const s = tr.mod(c.d), a = tr.at(s), vm = endtempo(c) * (1 + this.sog(c)), ziel = vm - PHY.bergab * a.y;
    /* Längs */
    if (e.br) c.v = Math.max(0, c.v - PHY.brems * h);
    else if (c.v < ziel) c.v = Math.min(ziel, c.v + sp.acc * h);
    else c.v = Math.max(ziel, c.v - (PHY.zerfall + (c.v - ziel) * 0.09) * h);
    if (c.schubT > 0) { c.schubT -= h; c.v = Math.min(vm + PHY.schubMax, c.v + PHY.schub * h); }
    /* Rollen um die Rohrachse, ohne Rückstellung */
    const ms = c.v / 3.6, x = clamp(e.x, -1, 1);
    c.om += (x * sp.roll - c.om) * Math.min(1, h * 13);
    c.th += (c.om - PHY.drift * a.k * ms) * h;
    const lim = tr.rand(s);
    if (lim < 50) {
      c.th = wrap(c.th); const u = Math.abs(c.th) - lim;
      if (u > 0) { const g = Math.sign(c.th); c.th = u > 0.3 ? c.th - g * 6 * h : g * lim; if (c.om * g > 0.3 && u <= 0.3) { c.v = Math.max(120, c.v - 70 * h); this.on('schleif', { c, g }); } }
    }
    /* Innen in der Kurve ist der Weg kürzer */
    const q = Math.sin(c.th) * (PHY.R - PHY.H), ds = ms * h / (1 - clamp(a.k * q, -0.35, 0.35)), alt = c.d; c.d += ds;
    this.dinge(c, alt, c.d, t); this.rempler(c, h); this.waffen(c, t, h);
    const zielD = this.runden * tr.L;
    if (c.fin == null && c.d >= zielD) { c.fin = t - (c.d - zielD) / Math.max(1, ms); this.on('ziel', { c }); this.fertig(); }
  }

  sog(c) { return this.hilfe ? clamp((this.cars[1 - c.i].d - c.d - 25) / SOG.je, 0, SOG.max) : 0; }

  dinge(c, a, b, t) {
    const tr = this.tr, sa = tr.mod(a), ds = b - a, R = PHY.R;
    for (const o of tr.dinge) {
      const w = tr.mod(o.s - sa);
      if (o.k === 'schub') { if ((w < ds || tr.L - w < 6) && Math.abs(wrap(c.th - o.th)) * R < 2.6 && c.schubT < PHY.schubT - 0.25) { if (c.schubT <= 0) this.on('schub', { c }); c.schubT = PHY.schubT; } continue; }
      if (w >= ds) continue;
      if (o.k === 'tor') { if (c.geist <= 0 && !torFrei(o, c.th, t)) { c.v *= TOR.bremse; c.geist = 0.5; c.schubT = 0; this.schaden(c, TOR.schaden, 'tor'); } }
      else if (!this.weg.has(o) && c.geist <= 0 && Math.abs(wrap(c.th - o.th)) * R < POLLER.breit + 0.9) { this.weg.add(o); c.v *= POLLER.bremse; c.schubT = 0; this.on('poller', { c, o }); this.schaden(c, POLLER.schaden, 'poller'); }
    }
  }

  rempler(c, h) {
    for (const o of this.cars) if (o !== c && !(o.wrack > 0) && c.geist <= 0) {
      const g = this.tr.weg(this.s(c), this.s(o)), q = wrap(c.th - o.th);
      if (Math.abs(g) < 5 && Math.abs(q) * PHY.R < 3.2) { const m = gewicht(o) / (gewicht(o) + gewicht(c)); c.th += (q >= 0 ? 1 : -1) * 2.5 * m * h; if (g > 1.5) c.v = Math.max(60, c.v - 60 * h); if (!c.stoss) this.on('stups', { c }); c.stoss = Math.max(c.stoss, 0.35); }
    }
  }

  waffen(c, t, h) {
    const e = c.ein, L = WAFFEN.laser; c.lt = Math.max(0, c.lt - h); c.heiz = Math.max(0, c.heiz - L.kuehl * h); if (c.aus && c.heiz < 0.25) c.aus = false;
    c.feuer = e.la && !c.aus;
    if (c.feuer && c.lt <= 0) {
      c.lt = L.takt; c.heiz += L.heiz * 1.6; if (c.heiz >= 1) { c.aus = true; this.on('heiss', { c }); }
      let tr = false; for (const o of this.cars) if (o !== c && !(o.wrack > 0)) { const g = this.tr.weg(this.s(c), this.s(o)); if (g > 2 && g < L.weit && Math.abs(wrap(c.th - o.th)) * PHY.R < L.breit) { tr = g; if (o.art === 'fern') this.on('lasertreffer', { c, o, n: L.schaden }); else this.schaden(o, L.schaden, 'laser'); } }
      this.on('laser', { c, g: tr || L.weit });
    }
    if (e.ro) { e.ro = false; if (c.ro > 0 && c.pause <= 0) { c.ro--; c.pause = WAFFEN.rakete.pause; this.rakete({ id: c.i + '-' + this.nr++, von: c.i, d: c.d + 4, th: c.th, v: c.v + WAFFEN.rakete.plus, t }, true); } }
    if (e.mi) { e.mi = false; if (c.mi > 0 && c.pause <= 0) { c.mi--; c.pause = WAFFEN.mine.pause; this.mine({ id: c.i + '-' + this.nr++, von: c.i, s: this.tr.mod(c.d - 5), th: c.th, t }, true); } }
  }
  rakete(r, neu) { this.ra.push(r); this.on('rakete', { r, neu }); }
  mine(m, neu) { this.mn.push(m); this.on('mine', { m, neu }); }

  raketen(t, h) {
    const W = WAFFEN.rakete, tr = this.tr;
    for (let i = this.ra.length; i--;) {
      const r = this.ra[i], z = this.cars[1 - r.von]; let weg = t - r.t > W.zeit;
      const alt = r.d; r.d += r.v / 3.6 * h; const s = tr.mod(r.d);
      if (z && !(z.wrack > 0)) {
        const g = tr.weg(s, this.s(z)), q = wrap(z.th - r.th); if (g > 0 && g < 190) r.th += clamp(q, -W.zieht * h, W.zieht * h);
        if (Math.abs(g) < W.lang && Math.abs(q) * PHY.R < W.breit && z.geist <= 0 && z.art !== 'fern') { z.v *= W.bremse; z.schubT = 0; this.on('knall', { was: 'ra', id: r.id, s, th: r.th, c: z }); this.schaden(z, W.schaden, 'rakete'); this.ra.splice(i, 1); continue; }
      }
      for (const o of tr.tore) if (tr.mod(o.s - tr.mod(alt)) < r.d - alt && !torFrei(o, r.th, t)) weg = true;
      const lim = tr.rand(s); if (lim < 50) { r.th = wrap(r.th); r.th = clamp(r.th, -lim, lim); }
      if (weg) { this.ra.splice(i, 1); this.on('puff', { s, th: r.th }); }
    }
  }

  minen(t) {
    const W = WAFFEN.mine;
    for (let i = this.mn.length; i--;) {
      const m = this.mn[i]; if (t - m.t < W.scharf) continue;
      for (const c of this.cars) if (c.art !== 'fern' && !(c.wrack > 0) && c.geist <= 0 && (m.von !== c.i || t - m.t > 3) && Math.abs(this.tr.weg(this.s(c), m.s)) < W.lang && Math.abs(wrap(c.th - m.th)) * PHY.R < W.breit) {
        c.v *= W.bremse; c.schubT = 0; this.mn.splice(i, 1); this.on('knall', { was: 'mi', id: m.id, s: m.s, th: m.th, c }); this.schaden(c, W.schaden, 'mine'); break;
      }
    }
  }

  schaden(c, n, was) {
    if (c.wrack > 0 || this.ende || c.fin != null) return; c.hp -= n; c.stoss = 1; this.on('schaden', { c, n, was });
    if (c.hp <= 0) { c.hp = 0; c.wrack = 3; c.schubT = 0; this.on('wrack', { c }); this.fertig(); }
  }
  /* Nur das eigene Gerät oder der Bot entscheiden; über Leitung bestätigt der Host das Ergebnis */
  fertig() {
    if (this.ende || this.netz) return; const w = this.cars.find(c => c.hp <= 0);
    if (w && this.regel === 'sieg') { this.schluss(this.cars[1 - w.i], 'wrack'); return; }
    const f = this.cars.filter(c => c.fin != null).sort((a, b) => a.fin - b.fin)[0]; if (f) this.schluss(f, 'ziel');
  }
  schluss(c, wie, d) { if (this.ende) return; this.ende = { sieger: c.i, wie, t: this.t, d: d ?? Math.abs(this.cars[0].d - this.cars[1].d) }; this.on('ende', this.ende); }

  /* ---- Abgleich ---- */
  zustand(c) { const r = (v, m) => Math.round(v * m) / m; return { k: 's', t: r(this.t, 1000), d: r(c.d, 100), th: r(c.th, 1000), om: r(c.om, 100), v: r(c.v, 10), hp: r(c.hp, 10), ro: c.ro, mi: c.mi, f: (c.feuer ? 1 : 0) | (c.schubT > 0 ? 2 : 0) | (c.wrack > 0 ? 4 : 0) }; }
  empfang(c, m) {
    if (c.netT != null && m.t <= c.netT) return; if (![m.t, m.d, m.th, m.om, m.v, m.hp].every(Number.isFinite)) return;
    c.netT = m.t; c.nd = m.d; c.nth = m.th; c.om = m.om; c.v = m.v; c.hp = m.hp; c.ro = m.ro | 0; c.mi = m.mi | 0; c.feuer = !!(m.f & 1); c.schubT = m.f & 2 ? 0.2 : 0; c.wrack = m.f & 4 ? 1 : 0;
  }
  fern(c, h) {
    c.stoss = Math.max(0, c.stoss - h * 2.4); if (c.netT == null) return;
    const alt = clamp(this.t - c.netT, 0, 0.6), ms = c.v / 3.6, zd = c.nd + ms * alt, zth = c.nth + c.om * Math.min(alt, 0.25);
    c.d += ms * h; const e = zd - c.d; if (Math.abs(e) > 40) c.d = zd; else c.d += e * Math.min(1, h * 9);
    c.th += c.om * h * 0.5; c.th += wrap(zth - c.th) * Math.min(1, h * 12);
    if (c.feuer) { c.lt -= h; if (c.lt <= 0) { c.lt = WAFFEN.laser.takt; const o = this.cars[1 - c.i], g = this.tr.weg(this.s(c), this.s(o)); this.on('laser', { c, g: g > 2 && g < WAFFEN.laser.weit && Math.abs(wrap(c.th - o.th)) * PHY.R < WAFFEN.laser.breit ? g : WAFFEN.laser.weit }); } }
  }

  /* ---- Bot ---- */
  bot(c, t, h) {
    const tr = this.tr, S = c.stufe, e = c.ein, s = this.s(c), ms = Math.max(12, c.v / 3.6), o = this.cars[1 - c.i];
    c.plan -= h;
    if (c.plan <= 0) {
      c.plan = 0.1 + S.fehl * 0.12; if (Math.random() < 0.08) c.laune = (Math.random() - 0.5) * S.fehl * 1.6;
      let z = clamp(tr.at(s + ms * 0.8).k * 70, -0.9, 0.9); e.br = false; const dicht = [];
      for (const q of tr.dinge) {
        const w = tr.mod(q.s - s); if (w > 170) continue; const tt = w / ms;
        if (q.k === 'schub' && w > 12 && !dicht.length && Math.abs(wrap(q.th - c.th)) / c.spec.roll < tt * 0.85 && ((q.s * 7 | 0) % 10) / 10 >= S.fehl) { if (!c.zs || c.zs < 0 || w < c.zs) { z = q.th; c.zs = w; } }
        if (q.k === 'tor') { const auf = TORWEIT * torAuf(q, t + tt), auf2 = TORWEIT * torAuf(q, t + tt + 0.25), g = Math.min(auf, auf2) - 0.3; if (g > 0.15) { const u = wrap(z - q.th); if (Math.abs(u) > g || w < 90) z = q.th + clamp(u, -g, g); } else { z = q.th; if (w < 120 && w > 6 && Math.random() > S.fehl * 0.7 && c.v > 90) e.br = true; } dicht.push(1); }
        if (q.k === 'poller' && !this.weg.has(q) && w < 100) { const u = wrap(z - q.th); if (Math.abs(u) < 0.36) z = q.th + (u >= 0 ? 0.42 : -0.42); }
      }
      c.zs = 0;
      for (const m of this.mn) { const w = tr.mod(m.s - s); if (w < 80) { const u = wrap(z - m.th); if (Math.abs(u) < 0.4) z = m.th + (u >= 0 ? 0.45 : -0.45); } }
      const g = tr.weg(s, this.s(o)), q = wrap(o.th - c.th);
      e.la = false;
      if (g > 4 && g < 120 && !o.wrack) { if (Math.random() < S.ziel && !dicht.length) z = lerp(z, o.th, 0.6); e.la = Math.abs(q) < 0.24 && c.heiz < 0.85; if (c.ro && g > 18 && g < 110 && Math.abs(q) < 0.5 && t > 5 && Math.random() < 0.05 * S.ziel) e.ro = true; }
      if (g < -8 && g > -130 && c.mi && t > 5 && Math.abs(q) < 0.45 && Math.random() < 0.06 * S.ziel) e.mi = true;
      if (g < -130 && c.mi && t > 8 && Math.random() < 0.01) e.mi = true;
      c.zth = z + c.laune;
    }
    const u = tr.rand(s) > 50 ? wrap(c.zth - c.th) : clamp(c.zth, -1.62, 1.62) - wrap(c.th);
    e.x = clamp(u * 4.5, -1, 1); if (c.v > endtempo(c) * S.tempo && S.tempo < 1 && c.schubT <= 0 && Math.random() < 0.3) c.v -= 40 * h;
  }
}
