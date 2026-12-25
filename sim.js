'use strict';
/* Regeln und Physik. Jedes Gerät rechnet sein eigenes Fahrzeug und entscheidet selbst über Treffer daran.
   Das andere Fahrzeug kommt über die Leitung (fern) oder vom Bot. */

const gewicht = c => c.spec.leer + c.S.kg + c.ro * c.W.kg;
const endtempo = c => ((c.spec.motor || MOTOR) + c.M.plus) * (1 - gewicht(c) / TEILER);
const stufen = u => ['motor', 'laser', 'rakete', 'schild'].reduce((o, k) => { o[k] = clamp(Math.round(+(u && u[k]) || 0), 0, 4); return o; }, {});

class Rennen {
  constructor(plan, o) {
    this.plan = plan; this.tr = new Strecke(plan); this.runden = o.runden || 2; this.hilfe = o.hilfe !== false; this.on = o.on || (() => {});
    this.t = -3.6; this.ende = null; this.ra = []; this.nr = 1; this.weg = new Set(); this.zu = new Map(); this.pl = new Map();
    this.cars = o.autos.map((a, i) => {
      const typ = FAHRZEUGE[a.typ] ? a.typ : 'wiesel', spec = FAHRZEUGE[typ], up = stufen(a.up);
      return { i, typ, spec, art: a.art, stufe: BOTS[a.stufe ?? 1], up, M: MOTOREN[up.motor], L: LASER[up.laser], W: RAKETEN[up.rakete], S: SCHILDE[up.schild], d: -10, th: i ? 0.45 : -0.45, om: 0, v: 0, y: 0, vy: 0, luft: false, hp: spec.hp, sh: SCHILDE[up.schild].halt, ro: spec.v, heiz: 0, aus: false, schubT: 0, lt: 0, pause: 0, geist: 0, wrack: 0, sturz: 0, schild: 0, turbo: 0, power: 0, fin: null, feuer: false, ein: { x: 0, br: false, la: false, ro: false }, stoss: 0, plan: 0, zth: 0, laune: 0, letzter: '', abschuss: 0, weggeschossen: 0 };
    });
  }
  offen(o, t) { return !(this.zu.get(o) > t); }     /* Boxen und Minen kommen nach einer Weile wieder */
  s(c) { return this.tr.mod(c.d); }
  runde(c) { return clamp(Math.floor(c.d / this.tr.L) + 1, 1, this.runden); }
  sog(c) { return this.hilfe ? clamp((this.cars[1 - c.i].d - c.d - 25) / SOG.je, 0, SOG.max) : 0; }
  ziel(c) { return endtempo(c) * (1 + this.sog(c)) + (c.turbo > 0 ? 90 : 0); }

  step(dt) {
    this.t += dt; const n = Math.ceil(dt / 0.0125), h = dt / n;
    for (let k = 0; k < n; k++) {
      const t = this.t - dt + h * (k + 1);
      for (const c of this.cars) { if (c.art === 'fern') this.fern(c, h); else { if (c.art === 'bot') this.bot(c, t, h); this.fahr(c, t, h); } }
      this.raketen(t, h);
    }
  }

  fahr(c, t, h) {
    const e = c.ein, tr = this.tr, sp = c.spec;
    for (const k of ['pause', 'geist', 'schild', 'turbo', 'power']) if (c[k] > 0) c[k] = Math.max(0, c[k] - h); c.stoss = Math.max(0, c.stoss - h * 2.4);
    if (t < 0) { c.v = 0; return; } if (c.fin != null && this.ende) c.v = Math.max(0, c.v - 160 * h);
    if (c.wrack > 0) { c.wrack -= h; c.v = Math.max(0, c.v - 420 * h); c.y = Math.max(0, c.y - 14 * h); if (c.wrack <= 0) { c.hp = sp.hp; c.sh = c.S.halt; c.v = 90; this.setze(c); this.on('zurueck', { c }); } c.d += c.v / 3.6 * h; c.om *= 0.96; return; }
    if (c.sturz > 0) { c.sturz -= h; c.vy -= PHY.fall * h; c.y += c.vy * h; c.d += c.v / 3.6 * h * 0.35; if (c.sturz <= 0) { this.setze(c, true); c.v = STURZ.tempo; this.on('zurueck', { c }); } return; }
    const s = tr.mod(c.d), a = tr.at(s), vm = this.ziel(c), ziel = vm - PHY.bergab * a.y, za = sp.zaeh || 1;
    /* Längs */
    if (c.luft) c.v = Math.max(0, c.v - 4 * h);
    else if (e.br) c.v = Math.max(0, c.v - PHY.brems * h);
    else if (c.v < ziel) c.v = Math.min(ziel, c.v + (sp.acc + c.M.acc + (c.turbo > 0 ? 70 : 0)) * h);
    else c.v = Math.max(ziel, c.v - (PHY.zerfall + (c.v - ziel) * 0.09) * za * h);
    if (c.schubT > 0) { c.schubT -= h; c.v = Math.min(vm + PHY.schubMax, c.v + PHY.schub * h); }
    /* Rollen um die Rohrachse, ohne Rückstellung.  */
    const ms = c.v / 3.6, x = clamp(e.x, -1, 1); c.om += (x * sp.roll * (c.luft ? 0.75 : 1) - c.om) * Math.min(1, h * 13);
    c.th += (c.om - PHY.drift * a.k * ms) * h;
    const lim = tr.rand(s);
    if (lim < 50) {
      c.th = wrap(c.th); const u = Math.abs(c.th) - lim;
      if (u > 0) { const g = Math.sign(c.th); c.th = u > 0.3 ? c.th - g * 6 * h : g * lim; if (c.om * g > 0.3 && u <= 0.3 && !c.luft) { c.v = Math.max(120, c.v - 70 * h); this.on('schleif', { c, g }); } }
    }
    /* Innen in der Kurve ist der Weg kürzer */
    const q = Math.sin(c.th) * (PHY.R - PHY.H - c.y), ds = ms * h / (1 - clamp(a.k * q, -0.35, 0.35)), alt = c.d; c.d += ds;
    this.hoehe(c, alt, h); if (c.sturz > 0) return;
    this.dinge(c, alt, c.d, t); this.rempler(c, h); this.waffen(c, t, h);
    const zielD = this.runden * tr.L;
    if (c.fin == null && c.d >= zielD) { c.fin = t - (c.d - zielD) / Math.max(1, ms); this.on('ziel', { c }); this.fertig(); }
  }

  /* Rampen, Flug, Landung, Absturz */
  hoehe(c, alt, h) {
    const tr = this.tr, s = tr.mod(c.d), loch = tr.loch(s);
    if (!c.luft) {
      if (loch) { c.y = Math.max(c.y, 2.6); this.sprung(c, PHY.absprung, true); return; }
      c.y = tr.rampe(s); return;
    }
    c.vy -= PHY.fall * h; c.y += c.vy * h;
    if (c.y <= 0) {
      if (loch) { c.sturz = STURZ.zeit; c.schubT = 0; c.hp = Math.max(c.hp, STURZ.schaden + 1); this.schaden(c, STURZ.schaden, 'sturz', true); this.on('sturz', { c }); return; }
      const hart = -c.vy; c.y = 0; c.vy = 0; c.luft = false; this.on('landung', { c, hart });
    }
  }
  sprung(c, vy, gross) { c.luft = true; c.vy = vy * (c.spec.sprung || 1); this.on('sprung', { c, gross }); }
  /* Nach Wrack oder Sturz: nie in oder kurz vor eine Lücke stellen */
  setze(c, sturz) { const tr = this.tr, s = tr.mod(c.d); for (const l of tr.luecke) { const v = tr.mod(l.a - s), i = s > l.a - 1 && s < l.b + 4; if (i || (sturz ? v < 30 : v < 150)) { c.d += tr.mod(l.b + 7 - s); break; } } c.th = clamp(wrap(c.th), -1.2, 1.2); c.om = 0; c.y = 0; c.vy = 0; c.luft = false; c.sturz = 0; c.geist = 1.8; }

  dinge(c, a, b, t) {
    const tr = this.tr, sa = tr.mod(a), ds = b - a, R = PHY.R, tief = c.y < 1.6, sp = c.spec, br = sp.brecher || c.schild > 0;
    for (const o of tr.dinge) {
      const w = tr.mod(o.s - sa); if (w >= ds && tr.L - w >= 6) continue; const dq = Math.abs(wrap(c.th - o.th));
      if (o.k === 'schub') { if (tief && dq * R < 2.6 && c.schubT < PHY.schubT - 0.25) this.schub(c); continue; }
      if (w >= ds) continue;
      if (o.k === 'tor') { if (c.geist <= 0 && c.y < TOR.hoch && !torFrei(o, c.th, t)) { c.v *= br ? 0.8 : TOR.bremse; c.geist = 0.5; c.schubT = 0; this.schaden(c, br ? 2 : TOR.schaden, 'tor'); } }
      else if (o.k === 'rotor') { if (c.geist <= 0 && !rotorFrei(o, c.th, c.y, t)) { c.v *= br ? 0.8 : ROTOR.bremse; c.geist = 0.6; c.schubT = 0; this.schaden(c, br ? 3 : ROTOR.schaden, 'tor'); } }
      else if (o.k === 'poller') { if (!this.weg.has(o) && c.geist <= 0 && c.y < 3 && dq * R < POLLER.breit + 0.9) { this.weg.add(o); c.v *= br ? 0.95 : POLLER.bremse; if (!br) c.schubT = 0; this.on('poller', { c, o }); this.schaden(c, br ? 1 : POLLER.schaden, 'poller'); } }
      else if (o.k === 'schanze') { if (!c.luft && dq * R < 3.2) this.sprung(c, PHY.absprung, false); }
      else if (o.k === 'ring') { if (Math.hypot(dq * (R - PHY.H - o.y), c.y - o.y) < 3.3) this.schub(c, true); }
      else if (o.k === 'box') { if (tief && dq * R < 2.7 && this.offen(o, t)) { this.zu.set(o, t + BOXWERT.wieder); this.auspacken(c, o); } }
      else if (o.k === 'mine') { if (c.geist <= 0 && c.y < 2.4 && dq * R < MINE.breit && this.offen(o, t)) { this.zu.set(o, t + MINE.wieder); c.v *= sp.minenfest || c.schild > 0 ? 0.85 : MINE.bremse; if (!sp.minenfest) c.schubT = 0; this.on('mine', { c, o }); this.schaden(c, sp.minenfest ? 8 : MINE.schaden, 'mine'); } }
    }
  }
  auspacken(c, o) {
    let n = Math.random() * BOX.reduce((v, b) => v + b.gew, 0), b = BOX[0]; for (const x of BOX) { n -= x.gew; if (n <= 0) { b = x; break; } } if (b.k === 'hp' && c.hp > c.spec.hp * 0.85) b = BOX[0]; if (b.k === 'ro' && c.ro >= c.spec.v + 2) b = BOX[3];
    if (b.k === 'ro') c.ro = Math.min(c.spec.v + 2, c.ro + BOXWERT.ro); else if (b.k === 'hp') { c.hp = Math.min(c.spec.hp, c.hp + BOXWERT.hp); c.sh = c.S.halt; } else c[b.k] = BOXWERT[b.k];
    this.on('box', { c, o, b });
  }
  schub(c, ring) { if (c.schubT <= 0 || ring) this.on('schub', { c, ring }); c.schubT = PHY.schubT; }

  rempler(c, h) {
    const o = this.cars[1 - c.i]; if (!o || o.wrack > 0 || o.sturz > 0 || c.geist > 0 || Math.abs(c.y - o.y) > 2) return;
    const g = this.tr.weg(this.s(c), this.s(o)), q = wrap(c.th - o.th); if (Math.abs(g) >= 5 || Math.abs(q) * PHY.R >= 3.2) return;
    const m = gewicht(o) / (gewicht(o) + gewicht(c)); c.th += (q >= 0 ? 1 : -1) * 2.5 * m * h; if (g > 1.5) c.v = Math.max(60, c.v - 60 * h);
    if (!c.stoss) this.on('stups', { c }); c.stoss = Math.max(c.stoss, 0.35); if (o.spec.dorn) this.schaden(c, o.spec.dorn * h, 'dorn');
  }

  waffen(c, t, h) {
    const e = c.ein, L = c.L; c.lt = Math.max(0, c.lt - h); c.heiz = Math.max(0, c.heiz - WAFF.kuehl * h); if (c.aus && c.heiz < 0.25) c.aus = false; c.feuer = e.la && !c.aus;
    if (c.feuer && c.lt <= 0) {
      c.lt = L.takt; if (c.power <= 0) c.heiz += WAFF.heiz; if (c.heiz >= 1) { c.aus = true; this.on('heiss', { c }); }
      const z = this.zielt(c, t), n = L.schaden * (c.power > 0 ? 2 : 1);
      if (z.auto) { if (z.auto.art === 'fern') this.on('lasertreffer', { c, o: z.auto, n }); else this.schaden(z.auto, n, 'laser'); }
      else if (z.ding) { const o = z.ding, k = (this.pl.get(o) || 0) + n; this.pl.set(o, k); if (o.k === 'mine' || k > 5) this.zerschuss(c, o, t); }
      this.on('laser', { c, g: z.g || WAFF.weit, hit: !!z.g });
    }
    if (e.ro) { e.ro = false; if (c.ro > 0 && c.pause <= 0) { c.ro--; c.pause = WAFF.pause; this.rakete({ id: c.i + '-' + this.nr++, st: c.up.rakete, von: c.i, d: c.d + 4, th: c.th, y: c.y, v: c.v + c.W.plus, t }, true); } }
  }
  /* Was liegt als Nächstes im Strahl: Gegner, Mine oder Poller? */
  zielt(c, t) {
    const o = this.cars[1 - c.i], s = this.s(c), r = PHY.R - Math.min(c.y, 6), tr = this.tr; let g = 0, auto = null, ding = null;
    if (o && !(o.wrack > 0) && !(o.sturz > 0)) { const w = tr.weg(s, this.s(o)); if (w > 2 && w < WAFF.weit && Math.hypot(wrap(c.th - o.th) * r, (c.y - o.y) * 0.8) < WAFF.breit) { g = w; auto = o; } }
    if (c.y < 2.5) for (const l of [tr.mine, tr.poller]) for (const q of l) { const w = tr.mod(q.s - s); if (w > 3 && w < 95 && (!g || w < g) && Math.abs(wrap(c.th - q.th)) * r < 1.7 && (q.k === 'mine' ? this.offen(q, t) : !this.weg.has(q))) { g = w; ding = q; auto = null; } }
    return { g, auto, ding };
  }
  /* Hindernis weggeschossen; ohne c kommt die Meldung vom anderen Gerät */
  zerschuss(c, o, t) { this.pl.delete(o); if (o.k === 'mine') this.zu.set(o, t + MINE.wieder); else this.weg.add(o); if (c) c.weggeschossen++; this.on('zerschuss', { c, o }); }
  rakete(r, neu) { r.th0 = r.th; this.ra.push(r); this.on('rakete', { r, neu }); }

  raketen(t, h) {
    const tr = this.tr;
    for (let i = this.ra.length; i--;) {
      const r = this.ra[i], W = RAKETEN[r.st], z = this.cars[1 - r.von], ich = this.cars[r.von]; let weg = t - r.t > WAFF.raZeit;
      const alt = r.d; r.d += r.v / 3.6 * h; const s = tr.mod(r.d); r.y = Math.max(0, r.y - 7 * h);
      if (W.pendel) r.th = r.th0 + Math.sin((t - r.t) * 5.2) * W.pendel;
      if (z && !(z.wrack > 0) && !(z.sturz > 0)) {
        const g = tr.weg(s, this.s(z)), q = wrap(z.th - r.th); if (W.zieht && g > 0 && g < 220) { r.th += clamp(q, -W.zieht * h, W.zieht * h); if (W.zieht > 1) r.y += clamp(z.y - r.y, -9 * h, 16 * h); }
        if (Math.abs(g) < WAFF.raLang && Math.hypot(q * PHY.R, (z.y - r.y) * 0.8) < WAFF.raBreit && z.geist <= 0 && z.art !== 'fern') { this.ra.splice(i, 1); if (z.schild <= 0) { z.v *= WAFF.raBremse; z.schubT = 0; } this.on('knall', { id: r.id, s, th: r.th, y: r.y, c: z }); this.schaden(z, W.schaden, 'rakete'); continue; }
      }
      const vor = tr.mod(alt);
      if (ich.art !== 'fern') for (const l of [tr.mine, tr.poller]) for (const o of l) if (r.y < 2.5 && tr.mod(o.s - vor) < r.d - alt && Math.abs(wrap(o.th - r.th)) * PHY.R < 2 && (o.k === 'mine' ? this.offen(o, t) : !this.weg.has(o))) { this.zerschuss(ich, o, t); weg = true; }
      for (const o of tr.tor) if (r.y < TOR.hoch && tr.mod(o.s - vor) < r.d - alt && !torFrei(o, r.th, t)) weg = true;
      for (const o of tr.rotor) if (tr.mod(o.s - vor) < r.d - alt && !rotorFrei(o, r.th, r.y, t)) weg = true;
      const lim = tr.rand(s); if (lim < 50) r.th = clamp(wrap(r.th), -lim, lim);
      if (weg) { this.ra.splice(i, 1); this.on('puff', { id: r.id, s, th: r.th, y: r.y, eigen: ich.art !== 'fern' }); }
    }
  }

  schaden(c, n, was, sanft) {
    if (c.wrack > 0 || this.ende || c.fin != null) return; if (c.schild > 0) { this.on('schaden', { c, n: 0, was, schild: true }); return; }
    const a = Math.min(c.sh, n); c.sh -= a; c.hp -= n - a; if (was !== 'dorn') c.stoss = 1; if (['laser', 'rakete', 'dorn'].includes(was)) c.letzter = 'gegner'; else c.letzter = was; this.on('schaden', { c, n, was });
    if (c.hp <= 0) { c.hp = 0; c.wrack = WRACK; c.schubT = 0; c.turbo = c.power = 0; const o = this.cars[1 - c.i]; if (c.letzter === 'gegner' && o) o.abschuss++; this.on('wrack', { c }); }
  }
  /* Nur das eigene Gerät oder der Bot entscheiden; über Leitung bestätigt der Host das Ergebnis */
  fertig() {
    if (this.ende || this.netz) return;
    const f = this.cars.filter(c => c.fin != null).sort((a, b) => a.fin - b.fin)[0]; if (f) this.schluss(f, 'ziel');
  }
  schluss(c, wie, d) { if (this.ende) return; this.ende = { sieger: c.i, wie, t: this.t, d: d ?? Math.abs(this.cars[0].d - this.cars[1].d) }; this.on('ende', this.ende); }

  /* ---- Abgleich ---- */
  zustand(c) { const r = (v, m) => Math.round(v * m) / m; return { k: 's', t: r(this.t, 1000), d: r(c.d, 100), th: r(c.th, 1000), om: r(c.om, 100), v: r(c.v, 10), y: r(c.y, 100), vy: r(c.vy, 10), hp: r(c.hp, 10), sh: r(c.sh, 10), ro: c.ro, f: (c.feuer ? 1 : 0) | (c.schubT > 0 ? 2 : 0) | (c.wrack > 0 ? 4 : 0) | (c.luft ? 8 : 0) | (c.sturz > 0 ? 16 : 0) | (c.geist > 0 ? 32 : 0) | (c.schild > 0 ? 64 : 0) | (c.turbo > 0 ? 128 : 0) | (c.power > 0 ? 256 : 0) }; }
  empfang(c, m) {
    if (c.netT != null && m.t <= c.netT) return; if (![m.t, m.d, m.th, m.om, m.v, m.y, m.vy, m.hp].every(Number.isFinite)) return;
    c.netT = m.t; c.nd = m.d; c.nth = m.th; c.om = m.om; c.v = m.v; c.ny = m.y; c.vy = m.vy; c.hp = m.hp; c.sh = +m.sh || 0; c.ro = m.ro | 0; c.feuer = !!(m.f & 1); c.schubT = m.f & 2 ? 0.2 : 0; c.wrack = m.f & 4 ? 1 : 0; c.luft = !!(m.f & 8); c.sturz = m.f & 16 ? 1 : 0; c.geist = m.f & 32 ? 0.3 : 0; c.schild = m.f & 64 ? 0.3 : 0; c.turbo = m.f & 128 ? 0.3 : 0; c.power = m.f & 256 ? 0.3 : 0;
  }
  fern(c, h) {
    c.stoss = Math.max(0, c.stoss - h * 2.4); c.geist = Math.max(0, c.geist - h); if (c.netT == null) return;
    const alt = clamp(this.t - c.netT, 0, 0.6), ms = c.v / 3.6, zd = c.nd + ms * alt, zth = c.nth + c.om * Math.min(alt, 0.25), zy = c.luft || c.sturz ? c.ny + c.vy * alt - PHY.fall / 2 * alt * alt : c.ny;
    c.d += ms * h; const e = zd - c.d; if (Math.abs(e) > 40) c.d = zd; else c.d += e * Math.min(1, h * 9);
    c.th += c.om * h * 0.5; c.th += wrap(zth - c.th) * Math.min(1, h * 12); c.y += ((c.sturz ? zy : Math.max(0, zy)) - c.y) * Math.min(1, h * 16);
    if (c.feuer) { c.lt -= h; if (c.lt <= 0) { c.lt = c.L.takt; const z = this.zielt(c, this.t); this.on('laser', { c, g: z.g || WAFF.weit, hit: !!z.g }); } }
  }

  /* ---- Bot ---- */
  bot(c, t, h) {
    const tr = this.tr, S = c.stufe, e = c.ein, s = this.s(c), ms = Math.max(12, c.v / 3.6), o = this.cars[1 - c.i];
    c.plan -= h;
    if (c.plan <= 0) {
      c.plan = 0.1 + S.fehl * 0.12; if (Math.random() < 0.08) c.laune = (Math.random() - 0.5) * S.fehl * 1.6;
      const sicht = 170, will = q => ((q.s * 7 | 0) % 10) / 10 >= S.fehl, reich = (q, tt) => Math.abs(wrap(q.th - c.th)) / c.spec.roll < tt * 0.85; let naehe = 1e9;
      let z = clamp(tr.at(s + ms * 0.8).k * 70, -0.9, 0.9); e.br = false; let dicht = false, sprungTor = null;
      for (const q of tr.dinge) {
        const w = tr.mod(q.s - s); if (w > sicht) continue; const tt = w / ms;
        if ((q.k === 'schub' || q.k === 'ring' && !tr.schanze.some(x => Math.abs(x.s + 52 - q.s) < 3) || q.k === 'box' && this.offen(q, t + tt)) && w > 12 && !dicht && reich(q, tt) && will(q) && w < naehe) { z = q.th; naehe = w; }
        if (q.k === 'schanze' && w > 10 && !dicht && reich(q, tt) && will(q) && w < naehe) { z = q.th; naehe = w; sprungTor = q; }
        if (q.k === 'tor') { if (sprungTor && q.s - sprungTor.s < 60 && q.s > sprungTor.s || c.luft && w < 60) continue; const auf = TORWEIT * torAuf(q, t + tt), auf2 = TORWEIT * torAuf(q, t + tt + 0.25), g = Math.min(auf, auf2) - 0.3; if (g > 0.15) { const u = wrap(z - q.th); if (Math.abs(u) > g || w < 90) z = q.th + clamp(u, -g, g); } else { z = q.th; if (!c.spec.brecher && w < 120 && w > 6 && Math.random() > S.fehl * 0.7 && c.v > 90) e.br = true; } dicht = true; }
        if (q.k === 'rotor') { let b = null, bw = 9; for (let k = -5; k <= 5; k++) { const a = clamp(z + k * 0.3, -1.6, 1.6); if (rotorFrei(q, a, 0, t + tt) && rotorFrei(q, a + 0.15, 0, t + tt) && rotorFrei(q, a - 0.15, 0, t + tt) && Math.abs(a - c.th) < bw) { b = a; bw = Math.abs(a - c.th); } } if (b != null && Math.random() > S.fehl * 0.5) z = b; dicht = true; }
        if ((q.k === 'poller' && !this.weg.has(q) || q.k === 'mine' && this.offen(q, t + tt)) && w < 100) { const u = wrap(z - q.th); if (Math.abs(u) < 0.36) z = q.th + (u >= 0 ? 0.42 : -0.42); }
      }
      const g = tr.weg(s, this.s(o)), q = wrap(o.th - c.th), W = c.W; e.la = false;
      if (g > 4 && g < 120 && !(o.wrack > 0)) { if (Math.random() < S.ziel && !dicht && naehe > 60) z = lerp(z, o.th, 0.6); e.la = Math.abs(q) < 0.27 && c.heiz < 0.88; if (c.ro && g > 16 && Math.abs(q) < (W.zieht > 1 ? 1.5 : W.pendel ? 1 : 0.35 + W.zieht * 0.3) && t > 5 && Math.random() < 0.05 * S.ziel) e.ro = true; }
      if (!e.la && c.heiz < 0.5 && Math.random() < S.ziel && this.zielt(c, t).ding) e.la = true;
      c.zth = z + c.laune;
    }
    const u = tr.rand(s) > 50 ? wrap(c.zth - c.th) : clamp(c.zth, 0.1 - tr.rand(s), tr.rand(s) - 0.1) - wrap(c.th);
    e.x = clamp(u * 4.5, -1, 1); if (c.v > endtempo(c) * S.tempo && S.tempo < 1 && c.schubT <= 0 && !c.luft && Math.random() < 0.3) c.v -= 40 * h;
  }
}
