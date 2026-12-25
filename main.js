'use strict';
/* Ablauf: Menüs, Rennstart, Anzeige und der Abgleich zwischen zwei Geräten. */
{
  const $ = i => document.getElementById(i), MERK = 'ballast-1';
  const conf = { typ: 'wiesel', runden: 3, regel: 'sieg', hilfe: true, stufe: 0, gefuehl: 'normal', hand: 'links', ton: true };
  try { const m = JSON.parse(localStorage.getItem(MERK) || '{}'); for (const k in conf) if (typeof m[k] === typeof conf[k]) conf[k] = m[k]; } catch (e) {}
  if (!FAHRZEUGE[conf.typ]) conf.typ = 'wiesel'; if (!BOTS[conf.stufe]) conf.stufe = 1; if (!GEFUEHL[conf.gefuehl]) conf.gefuehl = 'normal';
  const merk = () => { try { localStorage.setItem(MERK, JSON.stringify(conf)); } catch (e) {} };
  const OPT = { stufe: BOTS.map((b, i) => [i, b.name]), runden: [[2, '2'], [3, '3'], [5, '5']], regel: [['sieg', 'gewinnt sofort'], ['pause', 'kostet 3 Sekunden']], hilfe: [[true, 'An'], [false, 'Aus']], gefuehl: [['sanft', 'Sanft'], ['normal', 'Normal'], ['direkt', 'Direkt']], hand: [['links', 'linkem Daumen'], ['rechts', 'rechtem Daumen']] };

  const welt = new Welt3D($('cv')), lenk = new Lenkung({ lenk: $('lenk'), laser: $('k-la'), rakete: $('k-ro'), mine: $('k-mi'), bremse: $('k-br') });
  let rn = null, wo = '', modus = '', ich = 0, net = null, gegner = null, versatz = 0, bestRtt = 1e9, t0 = 0, still = false, wach = null, letzte = 0, sendT = 0, lh = 0, lhT = 0, hudT = 0, rufT = -9, urteil = null, rennNr = 0, warten = false, radarBild = null, vorVm = 0;

  /* ---------- Bildschirme ---------- */
  function zeig(w) {
    wo = w; for (const i of ['titel', 'duo', 'wahl', 'hilfe']) $(i).hidden = i !== w; $('hud').hidden = w !== 'rennen'; $('pause').hidden = $('ende').hidden = true;
    if (w === 'rennen') lenk.start(); else { lenk.stop(); Ton.still(); schlaf(); }
    if (w !== 'rennen' && modus !== 'titel') vorfuehrung();
  }
  function vorfuehrung() { modus = 'titel'; ich = 0; rn = new Rennen(bauplan(Math.random() * 1e9 | 0), { runden: 99, regel: 'pause', autos: [{ typ: 'wiesel', art: 'bot', stufe: 1 }, { typ: 'dachs', art: 'bot', stufe: 1 }], on: ereignis }); rn.t = -0.1; welt.baue(rn, 0); }
  function note(s, d) { $('note').textContent = s || ''; if (d) { const e = document.createElement('small'); e.textContent = d; $('note').append(e); } }
  async function munter() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) {} } function schlaf() { try { wach && wach.release(); } catch (e) {} wach = null; }

  function wahlBauen() {
    const vm = (s, voll) => Math.round(MOTOR * (1 - (s.leer + (voll ? s.ro * LAST.ro + s.mi * LAST.mi : 0)) / TEILER));
    $('fz').replaceChildren(...Object.entries(FAHRZEUGE).map(([k, s]) => {
      const b = document.createElement('button'), a = vm(s, true), z = vm(s, false), p = v => (v - 230) / 1.4; b.className = 'fz'; b.dataset.typ = k;
      b.innerHTML = `<img alt="" src="${welt.bild(k, FARBEN.ich)}"><b>${s.name}</b><small>${s.satz}</small><div class="wert"><span>Endtempo</span><i style="--a:${p(a)}%;--b:${p(z)}%"></i><span>${a} bis ${z}</span><span>Hülle</span><i style="--b:${s.hp / 2}%"></i><span>${s.hp}</span><span>Ladung</span><i style="--b:${(s.ro + s.mi) * 13}%"></i><span>${s.ro} R, ${s.mi} M</span></div>`;
      b.onclick = () => { conf.typ = k; Ton.init(); Ton.spiel('leicht'); wahlZeigen(); merk(); sag(); }; return b;
    }));
    for (const s of document.querySelectorAll('.seg')) { const k = s.dataset.k; s.replaceChildren(...OPT[k].map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { conf[k] = v; wahlZeigen(); merk(); sag(); }; b.dataset.v = v; return b; })); }
  }
  function wahlZeigen() {
    for (const b of $('fz').children) b.setAttribute('aria-pressed', b.dataset.typ === conf.typ); for (const s of document.querySelectorAll('.seg')) for (const b of s.children) b.setAttribute('aria-pressed', b.dataset.v === String(conf[s.dataset.k]));
    lenk.w = GEFUEHL[conf.gefuehl]; document.body.classList.toggle('tausch', conf.hand === 'rechts'); Ton.an = conf.ton; $('b-ton').textContent = $('p-ton').textContent = conf.ton ? 'Ton aus' : 'Ton an';
    const g = net && net.role === 'gast'; $('wahl').classList.toggle('gast', !!g); $('o-stufe').hidden = !!net; $('mate').textContent = net ? (gegner && net.up ? 'Verbunden. Gegner fährt ' + FAHRZEUGE[gegner.typ].name : 'Gegner fehlt') : '';
    $('los').disabled = !!net && (g || !net.up || !gegner || warten); $('los').textContent = net ? (g ? 'Das andere Gerät startet' : warten ? 'Strecke wird gebaut …' : 'Rennen starten') : 'Los';
  }
  function wahl() { zeig('wahl'); wahlZeigen(); }

  /* ---------- Rennen ---------- */
  function rennen(plan, autos, o) {
    rn = new Rennen(plan, { ...o, autos, on: ereignis }); rn.netz = modus === 'duo'; welt.baue(rn, ich); radarMalen(); urteil = null; still = false; lh = 0; hudT = 0; vorVm = 0; rufT = -9; $('plus').classList.remove('an'); $('blitz').style.opacity = 0; zeig('rennen'); munter(); letzte = performance.now();
  }
  function solo() { modus = 'solo'; ich = 0; rennen(bauplan(wurf()), [{ typ: conf.typ, art: 'ich' }, { typ: conf.typ === 'wiesel' ? 'dachs' : 'wiesel', art: 'bot', stufe: conf.stufe }], { runden: conf.runden, regel: conf.regel, hilfe: conf.hilfe }); }
  function eroeffnen() { /* nur der Host würfelt, das andere Gerät bekommt den fertigen Plan */
    if (!net || net.role !== 'host' || !net.up || !gegner || warten) return; warten = true; const plan = bauplan(wurf()), o = { runden: conf.runden, regel: conf.regel, hilfe: conf.hilfe }, nr = ++rennNr;
    net.ctl({ k: 'plan', nr, plan, o, typen: [conf.typ, gegner.typ] }); modus = 'duo'; ich = 0; rennen(plan, [{ typ: conf.typ, art: 'ich' }, { typ: gegner.typ, art: 'fern' }], o); t0 = Infinity; ruf('Warte …', 1);
  }
  const wurf = () => { const s = +new URLSearchParams(location.search).get('strecke'); return s > 0 ? s : Math.random() * 1e9 | 0; }; /* ?strecke=123 fährt eine feste Strecke */
  const jetzt = () => Date.now() + versatz;
  const auto = i => rn.cars[i];

  function ereignis(k, e) {
    const mein = modus !== 'titel' && e.c && e.c.i === ich, laut = modus === 'titel' ? 0 : 1, nah = c => { if (!laut || !rn) return 0; const d = Math.abs(rn.tr.weg(rn.s(rn.cars[ich]), rn.s(c))); return d < 260 ? 1 - d / 300 : 0; }, wegS = s => { if (!laut || !rn) return 0; const d = Math.abs(rn.tr.weg(rn.s(rn.cars[ich]), s)); return d < 260 ? 1 - d / 300 : 0; };
    if (!rn) return;
    if (k === 'laser') { welt.laser(e.c, e.g); Ton.spiel('laser', mein ? 0.7 : nah(e.c) * 0.5); if (mein && e.g < WAFFEN.laser.weit) Ton.spiel('treffer', 0.7); }
    else if (k === 'lasertreffer') lh += e.n;
    else if (k === 'schub') { Ton.spiel('schub', mein ? 1 : nah(e.c) * 0.5); }
    else if (k === 'schleif') { if (mein) Ton.spiel('schleif'); if (Math.random() < 0.3) welt.spritz(rn.s(e.c), e.c.th, 1, '#fff0b8', 8, 0.35, 0.3, 0, PHY.R - 0.6, e.c.v / 4); }
    else if (k === 'stups') { if (mein) { Ton.spiel('stups'); welt.rueck(0.3); } }
    else if (k === 'heiss') { if (mein) Ton.spiel('heiss'); }
    else if (k === 'rakete') { Ton.spiel('rakete', e.r.von === ich ? 1 : 0.6 * laut); if (e.r.von === ich) { leichter(LAST.ro); if (rn.netz) net.ctl({ k: 'ra', r: e.r }); } else if (laut) ruf('Rakete!', 0.7); }
    else if (k === 'mine') { Ton.spiel('mine', e.m.von === ich ? 1 : 0.4 * laut); if (e.m.von === ich) { leichter(LAST.mi); if (rn.netz) net.ctl({ k: 'mi', m: e.m }); } }
    else if (k === 'knall') { welt.knall(e.s, e.th, e.c ? e.c.v / 5 : 0); Ton.spiel('knall', Math.max(mein ? 1 : 0, wegS(e.s))); if (mein) welt.rueck(1.3); if (rn.netz && mein) net.ctl({ k: 'kn', was: e.was, id: e.id, s: e.s, th: e.th }); else if (laut && !mein && !rn.netz) ruf('Treffer!', 0.7); }
    else if (k === 'puff') { welt.knall(e.s, e.th); Ton.spiel('knall', wegS(e.s) * 0.5); }
    else if (k === 'poller') { welt.pollerWeg(e.o); welt.spritz(e.o.s, e.o.th, 12, '#ffd02e', 14, 0.7, 0.8, 0, PHY.R - 2, e.c.v / 4); Ton.spiel('poller', mein ? 1 : nah(e.c)); if (rn.netz && mein) net.ctl({ k: 'po', i: rn.tr.poller.indexOf(e.o) }); }
    else if (k === 'schaden') { if (mein) { $('blitz').style.opacity = e.was === 'laser' ? 0.35 : 0.9; if (e.was === 'laser') Ton.spiel('treffer', 0.8); else welt.rueck(e.was === 'tor' ? 1.4 : 0.8); if (e.was === 'tor') Ton.spiel('tor'); } else if (e.was === 'tor') Ton.spiel('tor', nah(e.c) * 0.7); if (e.was === 'tor') welt.spritz(rn.s(e.c), e.c.th, 14, '#ffffff', 16, 0.6, 0.5, 0, undefined, e.c.v / 5); }
    else if (k === 'wrack') { wrackBild(e.c); if (mein && rn.regel === 'pause') ruf('Wrack', 1.2); if (rn.netz && mein) { net.ctl({ k: 'wr', t: rn.t }); if (net.role === 'host') richter(1, rn.t, 'wrack'); } }
    else if (k === 'ziel') { if (rn.netz && mein) { net.ctl({ k: 'fin', t: e.c.fin }); if (net.role === 'host') richter(0, e.c.fin, 'ziel'); } }
    else if (k === 'ende') { if (modus === 'titel') return; setTimeout(schlussbild, e.wie === 'wrack' ? 1700 : 1100); ruf(e.sieger === ich ? 'Sieg' : 'Niederlage', 1.6); Ton.spiel(e.sieger === ich ? 'sieg' : 'aus'); }
  }
  function wrackBild(c) { const s = rn.s(c); welt.knall(s, c.th, c.v / 6); welt.knall(s + 2, c.th, c.v / 4); if (modus !== 'titel') { Ton.spiel('knall'); welt.rueck(c.i === ich ? 1.8 : 0.7); } }
  function leichter(n) { if (modus === 'titel') return; const p = $('plus'); p.textContent = '+' + Math.round(MOTOR * n / TEILER) + ' km/h leichter'; p.classList.remove('an'); void p.offsetWidth; p.classList.add('an'); Ton.spiel('leicht'); }
  function ruf(s, l = 0.9) { if (modus === 'titel') return; const r = $('ruf'); r.textContent = s; r.style.animationDuration = l + 's'; r.classList.remove('an'); void r.offsetWidth; r.classList.add('an'); }

  /* Der Host wartet kurz, ob das andere Ereignis früher war, und legt dann den Sieger fest */
  function richter(sieger, t, wie) {
    if (wie === 'wrack' && rn.regel !== 'sieg') return; if (!urteil) { const u = urteil = { sieger, t, wie }, R = rn; setTimeout(() => { if (rn !== R || R.ende) return; R.schluss(R.cars[u.sieger], u.wie); net && net.ctl({ k: 'ende', sieger: u.sieger, wie: u.wie, d: R.ende.d }); }, 450); } else if (t < urteil.t) Object.assign(urteil, { sieger, t, wie });
  }
  function schlussbild() {
    if (wo !== 'rennen' || !rn || !rn.ende) return; const e = rn.ende, sieg = e.sieger === ich, a = rn.cars[ich], z = s => { const m = Math.floor(s / 60); return m + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ','); };
    $('ende').classList.toggle('sieg', sieg); $('e-h').textContent = sieg ? 'Gewonnen' : 'Verloren'; const d = Math.round(e.d);
    $('e-t').textContent = e.wie === 'wrack' ? (sieg ? 'Du hast den Gegner abgeschossen.' : 'Dein Fahrzeug wurde abgeschossen.') : (sieg ? `Zeit ${z(a.fin ?? e.t)}, Vorsprung ${d} Meter.` : `Dir fehlten ${d} Meter.`);
    $('e-rev').textContent = 'Revanche'; $('e-rev').disabled = false; $('ende').hidden = false; $('pause').hidden = true; lenk.stop(); Ton.still(); warten = false;
  }

  /* ---------- Verbindung ---------- */
  const link = () => location.href.split('#')[0] + '#' + net.code;
  function trenne() { if (net) net.end(); net = null; gegner = null; warten = false; $('raum').hidden = true; $('pick').hidden = false; $('warte').hidden = true; if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  function verbinde(rolle, code) {
    if (self.claude) { note('Zu zweit geht es erst auf deiner GitHub-Seite. Diese Vorschau erlaubt keine Verbindung zwischen Geräten.'); return; }
    if (typeof Peer === 'undefined') { note('Der Verbindungsteil fehlt. Lade die Seite neu.'); return; }
    trenne(); bestRtt = 1e9; net = new Net(netz); note(rolle === 'host' ? 'Öffne das Rennen …' : 'Suche das Rennen …'); $('pick').hidden = true; if (rolle === 'host') net.host(Net.code()); else net.join(code);
  }
  const sag = () => { if (net && net.up) net.ctl({ k: 'wahl', typ: conf.typ, ...(net.role === 'host' ? { o: { runden: conf.runden, regel: conf.regel, hilfe: conf.hilfe } } : {}) }); };
  const uhr = () => { if (net && net.up && net.role === 'gast') net.ctl({ k: 'uhr', a: Date.now() }); };

  function netz(k, m) {
    if (!net) return;
    if (k === 'raum') { const q = qrcode(0, 'M'); q.addData(link()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('code').textContent = m; $('raum').hidden = false; note('Warte auf das andere Gerät …'); }
    else if (k === 'stufe') { if (wo === 'duo') note(m); } else if (k === 'technik') { if (wo === 'duo') note('Baue die Direktverbindung auf …', m); }
    else if (k === 'da') { $('warte').hidden = true; net.ctl({ k: 'hallo', v: VERSION, typ: conf.typ }); sag(); for (let i = 0; i < 7; i++) setTimeout(uhr, 60 + i * 140); if (wo === 'duo') { Ton.spiel('runde'); wahl(); } else wahlZeigen(); }
    else if (k === 'weg') { wahlZeigen(); if (wo === 'rennen' && !rn.ende) { $('warte-t').textContent = 'Verbindung unterbrochen. Ich versuche es weiter …'; $('warte').hidden = false; } }
    else if (k === 'fehler') { const s = m; trenne(); $('warte').hidden = true; zeig('duo'); note(s); }
    else if (k === 'msg') botschaft(m);
  }
  const zahl = (...a) => a.every(Number.isFinite);
  function botschaft(m) {
    const er = rn && rn.netz ? rn.cars[1 - ich] : null, laeuft = er && !rn.ende;
    switch (m.k) {
      case 'hallo': if (m.v !== VERSION) { const s = m.v > VERSION ? 'Dieses Gerät hat eine ältere Version. Lade die Seite neu.' : 'Das andere Gerät hat eine ältere Version. Lade dort die Seite neu.'; trenne(); zeig('duo'); note(s); return; } gegner = { typ: FAHRZEUGE[m.typ] ? m.typ : 'wiesel' }; wahlZeigen(); break;
      case 'wahl': if (FAHRZEUGE[m.typ]) gegner = { typ: m.typ }; if (m.o && net.role === 'gast') { if ([2, 3, 5].includes(m.o.runden)) conf.runden = m.o.runden; conf.regel = m.o.regel === 'pause' ? 'pause' : 'sieg'; conf.hilfe = !!m.o.hilfe; } wahlZeigen(); break;
      case 'uhr': if (zahl(m.a)) net.ctl({ k: 'uhr2', a: m.a, b: Date.now() }); break;
      case 'uhr2': { if (!zahl(m.a, m.b)) break; const r = Date.now() - m.a; if (r < bestRtt) { bestRtt = r; versatz = m.b + r / 2 - Date.now(); } break; }
      case 'plan': { if (net.role !== 'gast' || !m.plan || !Array.isArray(m.plan.pts) || !Array.isArray(m.plan.plan)) break; rennNr = m.nr; modus = 'duo'; ich = 1; const ty = m.typen.map(t => FAHRZEUGE[t] ? t : 'wiesel'); rennen(m.plan, [{ typ: ty[0], art: 'fern' }, { typ: ty[1], art: 'ich' }], m.o); t0 = Infinity; ruf('Gleich geht es los', 1.4); for (let i = 0; i < 4; i++) setTimeout(uhr, i * 90); setTimeout(() => net && net.ctl({ k: 'bereit', nr: m.nr }), 420); break; }
      case 'bereit': if (net.role === 'host' && m.nr === rennNr) { t0 = Date.now() + 3900; net.ctl({ k: 'los', nr: rennNr, t0 }); warten = false; } break;
      case 'los': if (m.nr === rennNr && zahl(m.t0)) t0 = m.t0; break;
      case 's': if (er) { const w = er.wrack > 0; rn.empfang(er, m); if (!w && er.wrack > 0) wrackBild(er); } break;
      case 'ra': if (laeuft && m.r && zahl(m.r.d, m.r.th, m.r.v, m.r.t)) { const r = { id: String(m.r.id), von: er.i, d: m.r.d + clamp(rn.t - m.r.t, 0, 0.5) * m.r.v / 3.6, th: m.r.th, v: Math.min(m.r.v, 1100), t: m.r.t }; rn.rakete(r); } break;
      case 'mi': if (laeuft && m.m && zahl(m.m.s, m.m.th, m.m.t) && rn.mn.length < 40) rn.mine({ id: String(m.m.id), von: er.i, s: m.m.s, th: m.m.th, t: m.m.t }); break;
      case 'kn': if (er && zahl(m.s, m.th)) { const l = m.was === 'ra' ? rn.ra : rn.mn, i = l.findIndex(x => x.id === m.id), von = m.id && String(m.id)[0] === String(ich); if (i >= 0) l.splice(i, 1); ereignis('knall', { s: m.s, th: m.th }); if (von) ruf('Treffer!', 0.7); } break;
      case 'po': if (er) { const o = rn.tr.poller[m.i]; if (o && !rn.weg.has(o)) { rn.weg.add(o); ereignis('poller', { c: er, o }); } } break;
      case 'lh': if (laeuft && zahl(m.n)) rn.schaden(rn.cars[ich], clamp(m.n, 0, 6), 'laser'); break;
      case 'wr': if (er && net.role === 'host') richter(0, m.t, 'wrack'); break;
      case 'fin': if (er && zahl(m.t)) { er.fin = m.t; if (net.role === 'host') richter(1, m.t, 'ziel'); } break;
      case 'ende': if (er && !rn.ende && (m.sieger === 0 || m.sieger === 1)) rn.schluss(rn.cars[m.sieger], m.wie === 'wrack' ? 'wrack' : 'ziel', zahl(m.d) ? m.d : undefined); break;
      case 'rev': if (net.role === 'host' && (!rn.netz || rn.ende || wo !== 'rennen')) eroeffnen(); break;
      case 'raus': if (wo === 'rennen') { wahl(); $('mate').textContent = 'Der Gegner hat das Rennen verlassen'; } warten = false; break;
      case 'voll': { trenne(); zeig('duo'); note('In diesem Rennen sind schon zwei Geräte.'); break; }
      case 'tschuess': { trenne(); zeig('duo'); note('Das andere Gerät hat das Spiel verlassen.'); break; }
    }
  }

  /* ---------- Anzeige ---------- */
  function radarMalen() {
    const c = $('radar'), q = Math.min(3, devicePixelRatio || 1), W = 98; c.width = c.height = W * q; const P = rn.tr.C, xs = P.map(p => p[0]), zs = P.map(p => p[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = (W - 22) / Math.max(x1 - x0, z1 - z0), f = p => [W / 2 + (p[0] - (x0 + x1) / 2) * k, W / 2 + (p[2] - (z0 + z1) / 2) * k];
    const b = document.createElement('canvas'); b.width = b.height = W * q; const x = b.getContext('2d'); x.scale(q, q); x.fillStyle = 'rgba(9,38,46,.66)'; x.beginPath(); x.roundRect ? x.roundRect(0, 0, W, W, 5) : x.rect(0, 0, W, W); x.fill(); x.lineJoin = 'round';
    for (const [w, s] of [[5, 'rgba(6,26,32,.8)'], [2.6, '#f4f8f6']]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); P.forEach((p, i) => { const [a, c] = f(p); i ? x.lineTo(a, c) : x.moveTo(a, c); }); x.closePath(); x.stroke(); }
    x.strokeStyle = '#8fb0b4'; x.lineWidth = 2.8; for (const d of rn.tr.dach) { x.beginPath(); for (let s = d.a; s < d.b; s += 8) { const [a, c] = f(rn.tr.frame(s).C); s === d.a ? x.moveTo(a, c) : x.lineTo(a, c); } x.stroke(); }
    radarBild = { b, f, q, W };
  }
  function radar() {
    const { b, f, q, W } = radarBild, x = $('radar').getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W * q, W * q); x.drawImage(b, 0, 0); x.scale(q, q);
    for (const o of rn.tr.tore) { const [a, c] = f(rn.tr.frame(o.s).C); x.fillStyle = torAuf(o, rn.t) >= 1 ? FARBEN.schub : FARBEN.gefahr; x.fillRect(a - 2.5, c - 2.5, 5, 5); }
    for (const c of [rn.cars[1 - ich], rn.cars[ich]]) { const [a, e] = f(rn.tr.frame(rn.s(c)).C); x.fillStyle = c.i === ich ? FARBEN.ich : FARBEN.er; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(a, e, c.i === ich ? 5 : 4.2, 0, 7); x.fill(); x.stroke(); }
  }
  let zuletztZahl = 9, zuletztRunde = 1;
  function hud(dt) {
    const a = rn.cars[ich], b = rn.cars[1 - ich]; $('kmh').textContent = Math.round(a.v); const vm = endtempo(a) * (1 + rn.sog(a)), M = 585, L = $('leiste').style; L.setProperty('--v', Math.min(a.v, vm) / M * 100 + '%'); L.setProperty('--m', vm / M * 100 + '%'); L.setProperty('--u', Math.max(0, a.v - vm) / M * 100 + '%');
    const bl = $('blitz').style; bl.opacity = Math.max(0, bl.opacity - dt * 2.2);
    const z = Math.ceil(-rn.t); if (z !== zuletztZahl) { zuletztZahl = z; if (z > 0 && z <= 3) { ruf(String(z), 0.95); Ton.spiel('drei'); } else if (z === 0) { ruf('Los!', 0.9); Ton.spiel('los'); zuletztRunde = 1; } }
    const rd = rn.runde(a); if (rd !== zuletztRunde && rn.t > 5) { zuletztRunde = rd; if (!rn.ende) { ruf(rd === rn.runden ? 'Letzte Runde' : 'Runde ' + rd, 1.1); Ton.spiel('runde'); } }
    hudT -= dt; if (hudT > 0) return; hudT = 0.09;
    const g = gewicht(a), s = a.spec, voll = s.leer + s.ro * LAST.ro + s.mi * LAST.mi; $('tg').style.setProperty('--h', 22 + 62 * (g - 400) / 760 + '%'); $('kg').textContent = g - s.leer + ' kg'; $('vm').textContent = Math.round(endtempo(a));
    $('hp0').style.setProperty('--p', a.hp / s.hp * 100 + '%'); $('hp1').style.setProperty('--p', b.hp / b.spec.hp * 100 + '%'); $('rd').textContent = 'Runde ' + rd + '/' + rn.runden; const d = Math.round(a.d - b.d); $('gap').textContent = (d >= 0 ? '+' : '−') + Math.abs(d) + ' m';
    for (const [i, n, v] of [['k-ro', a.ro, s.ro], ['k-mi', a.mi, s.mi]]) { const p = $(i).querySelector('.pips'); if (p.dataset.n !== n + '/' + v) { p.dataset.n = n + '/' + v; p.innerHTML = Array.from({ length: v }, (_, k) => `<s class="${k < n ? '' : 'w'}"></s>`).join(''); } $(i).classList.toggle('leer', !n); }
    $('k-la').style.setProperty('--h', Math.min(100, a.heiz * 100)); $('k-la').classList.toggle('heiss', a.aus); radar();
  }

  /* ---------- Takt ---------- */
  function bild(now) {
    requestAnimationFrame(bild); let dt = Math.min(0.1, (now - letzte) / 1000); letzte = now; if (!rn || document.hidden) return;
    if (modus === 'titel') { if (wo !== 'titel' && wo !== 'duo') return; rn.step(Math.min(dt, 0.05)); welt.zeig(dt, 0, 'titel'); return; }
    if (wo !== 'rennen') return; const a = rn.cars[ich];
    if (modus === 'solo') { if (!still) { if (!rn.ende) lenk.lies(a.ein); else { a.ein.x = 0; a.ein.la = false; } rn.step(Math.min(dt, 0.05)); } else dt = 0; }
    else {
      const ziel = t0 === Infinity ? -3.6 : (jetzt() - t0) / 1000; let d = ziel - rn.t; if (d > 0) { if (!rn.ende) lenk.lies(a.ein); else { a.ein.x = 0; a.ein.la = false; } if (d > 0.5) d = Math.min(d, 1); rn.step(d); }
      sendT -= dt; if (sendT <= 0 && net) { sendT = 0.04; net.rt(rn.zustand(a)); } lhT -= dt; if (lh > 0 && lhT <= 0 && net) { net.ctl({ k: 'lh', n: Math.round(lh * 100) / 100 }); lh = 0; lhT = 0.12; }
    }
    if (rn.t > 0 && !rn.ende && !still) Ton.motor(a.v, (gewicht(a) - 400) / 800, a.schubT > 0, rn.tr.innen(a.d)); else if (rn.ende || still) Ton.still(); else Ton.motor(30 + Math.max(0, rn.t + 3.6) * 20, 1, false, false);
    hud(dt); welt.zeig(dt, ich, 'fahrt');
    if (dt > 0 && a.v > 0) { messung.n++; messung.t += dt; if (messung.t > 3) { const f = messung.n / messung.t; if (f < 40 && (welt.dpr || 2) > 1.2 && devicePixelRatio > 1.2) { welt.dpr = Math.max(1.2, Math.min(welt.dpr || 2, devicePixelRatio) - 0.4); welt.groesse(); } messung.n = messung.t = 0; } }
  }
  const messung = { n: 0, t: 0 };

  /* ---------- Knöpfe ---------- */
  const tap = (i, f) => { $(i).onclick = () => { Ton.init(); f(); }; };
  tap('b-duo', () => { zeig('duo'); note(''); }); tap('b-solo', () => { trenne(); wahl(); }); tap('b-hilfe', () => zeig('hilfe')); tap('hilfe-back', () => zeig('titel')); const ton = () => { conf.ton = !conf.ton; merk(); wahlZeigen(); if (!conf.ton) Ton.still(); }; tap('b-ton', ton); tap('p-ton', ton);
  tap('duo-back', () => { trenne(); note(''); zeig('titel'); }); tap('b-host', () => verbinde('host')); tap('b-join', () => { const c = Net.clean($('code-in').value); if (c.length < 5) { note('Der Code hat 5 Buchstaben.'); return; } $('code-in').blur(); verbinde('gast', c); }); $('code-in').oninput = e => { e.target.value = Net.clean(e.target.value); }; $('code-in').onkeydown = e => { if (e.key === 'Enter') $('b-join').click(); };
  tap('b-share', async () => { try { if (navigator.share) { await navigator.share({ title: 'Ballast', text: 'Fahr gegen mich. Code: ' + net.code, url: link() }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(link()); note('Link kopiert.'); } catch (e) { note(link()); } });
  tap('wahl-back', () => { if (net) { trenne(); zeig('duo'); note(''); } else zeig('titel'); }); tap('los', () => { if (net) { eroeffnen(); if (wo === 'wahl') wahlZeigen(); } else solo(); });
  const pause = () => { if (wo !== 'rennen' || rn.ende) return; const p = $('pause'); p.hidden = !p.hidden; if (modus === 'solo') still = !p.hidden; $('pause-t').textContent = modus === 'duo' ? 'Das Rennen läuft auf dem anderen Gerät weiter.' : ''; }; tap('p-b', pause); tap('p-go', pause);
  const raus = () => { still = false; if (net) { net.ctl({ k: 'raus' }); wahl(); } else zeig('titel'); }; tap('p-raus', raus); tap('warte-x', () => { trenne(); zeig('titel'); });
  tap('e-rev', () => { if (modus === 'solo') { solo(); return; } if (!net || !net.up) { note(''); zeig('duo'); return; } if (net.role === 'host') eroeffnen(); else { net.ctl({ k: 'rev' }); $('e-rev').textContent = 'Warte auf Start …'; $('e-rev').disabled = true; } });
  tap('e-wahl', () => { if (net) net.ctl({ k: 'raus' }); wahl(); }); tap('e-raus', () => { trenne(); zeig('titel'); });
  addEventListener('keydown', e => { if (e.code === 'Escape' && wo === 'rennen') pause(); if (e.code === 'Enter' && !$('ende').hidden) $('e-rev').click(); });
  addEventListener('resize', () => welt.groesse()); addEventListener('orientationchange', () => setTimeout(() => welt.groesse(), 250));
  document.addEventListener('visibilitychange', () => { letzte = performance.now(); if (document.hidden) { Ton.still(); if (modus === 'solo' && wo === 'rennen' && !still && !rn.ende) pause(); } else { if (net) net.wake(); if (wo === 'rennen') munter(); } }); for (const e of ['gesturestart', 'dblclick']) document.addEventListener(e, x => x.preventDefault(), { passive: false });

  /* ---------- Start ---------- */
  const los = () => { wahlBauen(); wahlZeigen(); zeig('titel'); requestAnimationFrame(t => { letzte = t; bild(t); }); const c = Net.clean(location.hash.slice(1)); if (c.length === 5 && !self.claude) { zeig('duo'); verbinde('gast', c); } };
  const schrift = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 40px Archivo'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve(); schrift.catch(() => {}).then(() => { welt.T.rohr.dispose(); welt.T.rohr = rohrMuster(); welt.T.rohr.anisotropy = 8; los(); });
  self.BALLAST = { get rn() { return rn; }, get wo() { return wo; }, get net() { return net; }, welt, conf, get ich() { return ich; }, get versatz() { return versatz; } };
}
