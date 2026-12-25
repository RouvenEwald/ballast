'use strict';
/* Ablauf: Menüs, Werkstatt, Rennstart, Anzeige und der Abgleich zwischen zwei Geräten. */
{
  const $ = i => document.getElementById(i), MERK = 'ballast-1', KASSE = 'ballast-kasse', TEILE = Object.keys(AUSBAU);
  const conf = { typ: 'wiesel', runden: 3, haerte: 'wild', gleich: false, hilfe: true, stufe: 0, gefuehl: 'normal', hand: 'links', raster: 'retro', ton: true };
  /* Kasse: Credits, gekaufte Fahrzeuge, höchste gekaufte Stufe und gerade eingebaute Stufe je Teil */
  const kasse = { geld: LOHN.start, fz: Object.keys(FAHRZEUGE).filter(k => !FAHRZEUGE[k].preis), kauf: stufen(), up: stufen() };
  const lade = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }, sichere = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  { const m = lade(MERK); for (const k in conf) if (typeof m[k] === typeof conf[k]) conf[k] = m[k]; const q = lade(KASSE); if (Number.isFinite(q.geld)) kasse.geld = Math.max(0, Math.round(q.geld)); if (Array.isArray(q.fz)) for (const k of q.fz) if (FAHRZEUGE[k] && !kasse.fz.includes(k)) kasse.fz.push(k); kasse.kauf = stufen(q.kauf); kasse.up = stufen(q.up); for (const t of TEILE) kasse.up[t] = Math.min(kasse.up[t], kasse.kauf[t]); }
  if (!kasse.fz.includes(conf.typ)) conf.typ = 'wiesel'; if (!BOTS[conf.stufe]) conf.stufe = 1; if (!GEFUEHL[conf.gefuehl]) conf.gefuehl = 'normal'; if (!HAERTE[conf.haerte]) conf.haerte = 'wild'; if (!(conf.raster in RASTER)) conf.raster = 'retro';
  const merk = () => { sichere(MERK, conf); sichere(KASSE, kasse); };
  const OPT = { stufe: BOTS.map((b, i) => [i, b.name]), haerte: Object.entries(HAERTE).map(([k, h]) => [k, h.name]), runden: [[2, '2'], [3, '3'], [5, '5']], gleich: [[false, 'Jeder seinen'], [true, 'Beide gleich']], hilfe: [[true, 'An'], [false, 'Aus']], raster: [['grob', 'Grob'], ['retro', 'Wie 1999'], ['fein', 'Fein']], gefuehl: [['sanft', 'Sanft'], ['normal', 'Normal'], ['direkt', 'Direkt']], hand: [['links', 'linkem Daumen'], ['rechts', 'rechtem Daumen']] };
  const GLEICH = { motor: 2, laser: 2, rakete: 2, schild: 2 };

  const welt = new Welt3D($('cv')), lenk = new Lenkung({ lenk: $('lenk'), laser: $('k-la'), rakete: $('k-ro'), bremse: $('k-br') });
  let rn = null, wo = '', modus = '', ich = 0, net = null, gegner = null, versatz = 0, bestRtt = 1e9, t0 = 0, still = false, wach = null, letzte = 0, sendT = 0, lh = 0, lhT = 0, hudT = 0, urteil = null, rennNr = 0, warten = false, radarBild = null, reiter = 'fz', schau = conf.typ;

  /* ---------- Bildschirme ---------- */
  function zeig(w) {
    wo = w; for (const i of ['titel', 'duo', 'wahl', 'hilfe']) $(i).hidden = i !== w; $('hud').hidden = w !== 'rennen'; $('pause').hidden = $('ende').hidden = true;
    if (w === 'rennen') lenk.start(); else { lenk.stop(); Ton.still(); schlaf(); }
    if (w !== 'rennen' && modus !== 'titel') vorfuehrung();
  }
  const eins = l => l[Math.random() * l.length | 0], irgendwas = () => ({ typ: eins(Object.keys(FAHRZEUGE)), up: stufen({ motor: 1, laser: Math.random() * 4, rakete: Math.random() * 4, schild: 1 }) });
  function vorfuehrung() { modus = 'titel'; ich = 0; rn = new Rennen(bauplan(Math.random() * 1e9 | 0, 'wild'), { runden: 99, autos: [{ ...irgendwas(), art: 'bot', stufe: 2 }, { ...irgendwas(), art: 'bot', stufe: 1 }], on: ereignis }); rn.t = -0.1; welt.baue(rn, 0); }
  function note(s, d) { $('note').textContent = s || ''; if (d) { const e = document.createElement('small'); e.textContent = d; $('note').append(e); } }
  async function munter() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) {} } function schlaf() { try { wach && wach.release(); } catch (e) {} wach = null; }

  /* ---------- Werkstatt ---------- */
  const bilder = {}, REITER = [['fz', 'Fahrzeug'], ...TEILE.map(t => [t, AUSBAU[t].name]), ['rennen', 'Rennen']];
  const probe = (typ, up, ro) => { const spec = FAHRZEUGE[typ]; return { spec, M: MOTOREN[up.motor], L: LASER[up.laser], W: RAKETEN[up.rakete], S: SCHILDE[up.schild], ro: ro ?? spec.v }; }, geld = n => n.toLocaleString('de-DE'), komma = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const WIRKT = {
    motor: q => q.plus ? `+${q.plus} km/h Endtempo, Antritt +${q.acc}` : 'Läuft und läuft.',
    laser: q => `${['Ein Strahl', 'Zwei Strahlen', 'Drei Strahlen'][q.strahl - 1]}, ${komma(q.schaden / q.takt)} Schaden je Sekunde`,
    rakete: q => `${q.schaden} Schaden. ${{ gerade: 'Fliegt geradeaus und zieht leicht nach.', zickzack: 'Pendelt quer durchs ganze Rohr.', sucher: 'Verfolgt den Gegner.' }[q.art]}`,
    schild: q => q.halt ? `Fängt ${q.halt} Schaden ab, wiegt ${q.kg} kg` : 'Treffer gehen direkt auf die Hülle.'
  };
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function wahlBauen() {
    for (const k in FAHRZEUGE) bilder[k] = welt.bild(k, FARBEN.ich);
    $('tabs').replaceChildren(...REITER.map(([k, n]) => { const b = mk('button', '', n); b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => { reiter = k; schau = conf.typ; $('w-in').scrollTop = 0; wahlZeigen(); }; return b; }));
    for (const s of document.querySelectorAll('.seg')) { const k = s.dataset.k; s.replaceChildren(...OPT[k].map(([v, n]) => { const b = mk('button', '', n); b.onclick = () => { conf[k] = v; wahlZeigen(); merk(); sag(); }; b.dataset.v = v; return b; })); }
  }
  function kaufen(preis, f) { Ton.init(); if (kasse.geld < preis) { Ton.spiel('nein'); $('geld').classList.remove('fehlt'); void $('geld').offsetWidth; $('geld').classList.add('fehlt'); return; } kasse.geld -= preis; f(); Ton.spiel('kauf'); merk(); wahlZeigen(); sag(); }
  let buehneKey = '';
  function buehne() {
    const s = FAHRZEUGE[schau], a = probe(schau, kasse.up), v = Math.round(endtempo(a)), l = Math.round(endtempo({ ...a, ro: 0 })), hat = kasse.fz.includes(schau), key = schau + JSON.stringify(kasse.up), balken = (a, b) => `<i style="--a:${a}%;--b:${b}%"></i>`;
    if (key !== buehneKey) { buehneKey = key; $('b-bild').src = welt.bild(schau, FARBEN.ich, kasse.up); }
    $('b-name').textContent = s.name; $('b-satz').textContent = s.satz;
    $('b-wert').innerHTML = `<span>Endtempo</span>${balken((v - 280) / 1.6, (l - 280) / 1.6)}<span>${v} bis ${l}</span><span>Antritt</span>${balken(0, (s.acc + a.M.acc) * 0.9)}<span>${s.acc + a.M.acc}</span><span>Hülle</span>${balken(0, s.hp / 3.2)}<span>${s.hp}</span><span>Schild</span>${balken(0, a.S.halt / 3.2)}<span>${a.S.halt}</span><span>Raketen</span>${balken(0, s.v * 14)}<span>${s.v}</span>`;
    const k = $('b-kauf'); k.hidden = hat; $('wahl').classList.toggle('fremd', !hat); if (!hat) { k.textContent = kasse.geld >= s.preis ? `Kaufen für ${geld(s.preis)}` : `Noch ${geld(s.preis - kasse.geld)} Credits`; k.disabled = kasse.geld < s.preis; k.onclick = () => kaufen(s.preis, () => { kasse.fz.push(schau); conf.typ = schau; }); }
  }
  function inhalt() {
    const w = $('w-liste'); $('opt').hidden = reiter !== 'rennen'; w.hidden = reiter === 'rennen'; if (reiter === 'rennen') return; w.className = reiter === 'fz' ? 'fzs' : 'stufen';
    if (reiter === 'fz') w.replaceChildren(...Object.entries(FAHRZEUGE).map(([k, s]) => { const hat = kasse.fz.includes(k), b = mk('button', 'fz' + (hat ? '' : ' zu')), i = mk('img'); i.alt = ''; i.src = bilder[k]; b.append(i, mk('b', '', s.name), mk('small', '', hat ? (conf.typ === k ? 'Fährst du' : 'In der Garage') : geld(s.preis) + ' Credits')); b.dataset.typ = k; b.setAttribute('aria-pressed', schau === k); b.onclick = () => { Ton.init(); Ton.spiel('leicht'); schau = k; if (hat) { conf.typ = k; merk(); sag(); } wahlZeigen(); }; return b; }));
    else w.replaceChildren(...AUSBAU[reiter].liste.map((q, i) => {
      const t = reiter, hat = i <= kasse.kauf[t], drin = kasse.up[t] === i, dran = i === kasse.kauf[t] + 1, b = mk('button', 'st' + (drin ? ' drin' : dran ? (kasse.geld >= PREIS[i] ? ' dran' : '') : hat ? '' : ' zu')), l = mk('span'); if (LASER.includes(q)) b.style.setProperty('--f', q.farbe); l.append(mk('b', '', q.name), mk('small', '', WIRKT[t](q)));
      b.append(l, mk('em', '', drin ? 'Eingebaut' : hat ? 'Einbauen' : dran ? geld(PREIS[i]) : geld(PREIS[i]))); b.dataset.i = i; b.disabled = !hat && !dran; b.onclick = () => { if (hat) { Ton.init(); Ton.spiel('leicht'); kasse.up[t] = i; merk(); wahlZeigen(); sag(); } else kaufen(PREIS[i], () => { kasse.kauf[t] = kasse.up[t] = i; }); }; return b;
    }));
  }
  const ausbau = up => TEILE.reduce((n, t) => n + up[t], 0);
  function wahlZeigen() {
    for (const s of document.querySelectorAll('.seg')) for (const b of s.children) b.setAttribute('aria-pressed', b.dataset.v === String(conf[s.dataset.k])); for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.k === reiter);
    lenk.w = GEFUEHL[conf.gefuehl]; if (welt.raster !== conf.raster) { welt.raster = conf.raster; welt.groesse(); } document.body.classList.toggle('tausch', conf.hand === 'rechts'); Ton.an = conf.ton; $('b-ton').textContent = $('p-ton').textContent = conf.ton ? 'Ton aus' : 'Ton an';
    $('geld').textContent = geld(kasse.geld) + ' Credits'; buehne(); inhalt();
    const g = net && net.role === 'gast'; $('wahl').classList.toggle('gast', !!g); $('o-stufe').hidden = !!net; $('o-gleich').hidden = !net; $('mate').hidden = !net; $('mate').textContent = net ? (gegner && net.up ? `Gegner: ${FAHRZEUGE[gegner.typ].name}, Ausbau ${ausbau(gegner.up)} von 16` : 'Gegner fehlt') : '';
    $('los').disabled = !!net && (g || !net.up || !gegner || warten); $('los').textContent = net ? (g ? 'Das andere Gerät startet' : warten ? 'Strecke wird gebaut …' : 'Rennen starten') : schau !== conf.typ ? 'Los mit ' + FAHRZEUGE[conf.typ].name : 'Los';
  }
  function wahl() { zeig('wahl'); schau = conf.typ; wahlZeigen(); }

  /* ---------- Rennen ---------- */
  function rennen(plan, autos, o) {
    rn = new Rennen(plan, { ...o, autos, on: ereignis }); rn.netz = modus === 'duo'; welt.baue(rn, ich); radarMalen(); urteil = null; still = false; lh = 0; hudT = 0; aktivK = ''; $('plus').classList.remove('an'); $('blitz').style.opacity = 0; zeig('rennen'); munter(); letzte = performance.now();
  }
  const regeln = () => ({ runden: conf.runden, haerte: conf.haerte, gleich: conf.gleich, hilfe: conf.hilfe }), meins = () => ({ typ: conf.typ, up: { ...kasse.up } });
  function solo() {
    modus = 'solo'; ich = 0; const n = conf.stufe - 1, up = {}; for (const t of TEILE) up[t] = kasse.up[t] + n + (Math.random() < 0.3 ? 1 : 0); /* der Bot hält beim Ausbau ungefähr mit */
    rennen(bauplan(wurf(), conf.haerte), [{ ...meins(), art: 'ich' }, { typ: eins(Object.keys(FAHRZEUGE).filter(k => k !== conf.typ)), up: stufen(up), art: 'bot', stufe: conf.stufe }], { runden: conf.runden, hilfe: conf.hilfe });
  }
  function eroeffnen() { /* nur der Host würfelt, das andere Gerät bekommt den fertigen Plan */
    if (!net || net.role !== 'host' || !net.up || !gegner || warten) return; warten = true; const plan = bauplan(wurf(), conf.haerte), o = regeln(), nr = ++rennNr, autos = [meins(), gegner].map(a => ({ typ: a.typ, up: o.gleich ? GLEICH : a.up }));
    net.ctl({ k: 'plan', nr, plan, o, autos }); modus = 'duo'; ich = 0; rennen(plan, [{ ...autos[0], art: 'ich' }, { ...autos[1], art: 'fern' }], o); t0 = Infinity; ruf('Warte …', 1);
  }
  const wurf = () => { const s = +new URLSearchParams(location.search).get('strecke'); return s > 0 ? s : Math.random() * 1e9 | 0; }; /* ?strecke=123 fährt eine feste Strecke */
  const jetzt = () => Date.now() + versatz;
  const melde = (l, o, w) => { if (rn.netz) net.ctl({ k: 'weg', l, i: rn.tr[l].indexOf(o), w }); };

  const BOXRUF = { ro: 'Raketen', hp: 'Repariert', schild: 'Schutzschild', turbo: 'Turbo', power: 'Laserkraft' };
  function ereignis(k, e) {
    if (!rn) return; const laut = modus === 'titel' ? 0 : 1, mein = !!laut && !!e.c && e.c.i === ich, wegS = s => { if (!laut) return 0; const d = Math.abs(rn.tr.weg(rn.s(rn.cars[ich]), s)); return d < 260 ? 1 - d / 300 : 0; }, hoer = (n, a = 1, b = 0.5) => Ton.spiel(n, mein ? a : (e.c ? wegS(rn.s(e.c)) : 0) * b);
    if (k === 'laser') { welt.schuss(e.c, e.g, e.hit); hoer('laser', 0.7); if (mein && e.hit) Ton.spiel('treffer', 0.7); }
    else if (k === 'lasertreffer') { lh += e.n; if (e.o.sh > 0 || e.o.schild > 0) welt.schildBlitz(e.o); }
    else if (k === 'schub') hoer('schub', e.ring ? 1.2 : 1);
    else if (k === 'schleif') { if (mein) Ton.spiel('schleif'); if (Math.random() < 0.3) welt.spritz(rn.s(e.c), e.c.th, 1, '#fff0b8', 8, 0.35, 0.3, 0, PHY.R - 0.6, e.c.v / 4); }
    else if (k === 'stups') { if (mein) { Ton.spiel('stups'); welt.rueck(0.3); } }
    else if (k === 'heiss') { if (mein) Ton.spiel('heiss'); }
    else if (k === 'sprung') hoer('sprung', e.gross ? 1.2 : 0.9);
    else if (k === 'landung') { hoer('landung', clamp(e.hart / 18, 0.4, 1.2)); if (mein && e.hart > 8) welt.rueck(clamp(e.hart / 26, 0.2, 0.9)); welt.spritz(rn.s(e.c), e.c.th, 8, '#dfe8e6', 9, 0.6, 0.4, 1, PHY.R - 0.5, e.c.v / 5); }
    else if (k === 'sturz') { hoer('sturz', 1); if (mein) ruf('Abgestürzt', 1.3); }
    else if (k === 'zurueck') { hoer('zurueck', 1); welt.spritz(rn.s(e.c), e.c.th, 14, '#7fe6ff', 9, 0.7, 0.5, 0); }
    else if (k === 'box') { hoer('box', 1); welt.spritz(e.o.s, e.o.th, 14, '#ffd02e', 12, 0.6, 0.6, 0, PHY.R - 2, e.c.v / 4); if (mein) { ruf(BOXRUF[e.b.k], 0.9, true); if (e.b.k === 'turbo') Ton.spiel('turbo'); if (e.b.k === 'schild') Ton.spiel('schild'); melde('box', e.o); } }
    else if (k === 'mine') { welt.knall(e.o.s, e.o.th, e.c.v / 5); hoer('mine', 1, 0.8); if (mein) { welt.rueck(1.3); melde('mine', e.o); } }
    else if (k === 'zerschuss') { const m = e.o.k === 'mine'; if (m) welt.knall(e.o.s, e.o.th); else { welt.pollerWeg(e.o); welt.spritz(e.o.s, e.o.th, 12, '#ffd02e', 14, 0.7, 0.8, 0, PHY.R - 2); } Ton.spiel(m ? 'mine' : 'poller', wegS(e.o.s) * 0.8); if (mein) melde(e.o.k, e.o, 's'); }
    else if (k === 'poller') { welt.pollerWeg(e.o); welt.spritz(e.o.s, e.o.th, 12, '#ffd02e', 14, 0.7, 0.8, 0, PHY.R - 2, e.c.v / 4); hoer('poller', 1, 1); if (mein) melde('poller', e.o); }
    else if (k === 'rakete') { Ton.spiel('rakete', e.r.von === ich ? laut : 0.6 * laut); if (e.r.von === ich) { leichter(rn.cars[ich].W.kg); if (rn.netz) net.ctl({ k: 'ra', r: e.r }); } else ruf('Rakete!', 0.7); }
    else if (k === 'knall') { welt.knall(e.s, e.th, e.c ? e.c.v / 5 : 0); Ton.spiel('knall', Math.max(mein ? 1 : 0, wegS(e.s))); if (mein) { welt.rueck(1.3); if (rn.netz) net.ctl({ k: 'kn', id: e.id, s: e.s, th: e.th }); } else if (e.c) ruf('Treffer!', 0.7); }
    else if (k === 'puff') { welt.knall(e.s, e.th); Ton.spiel('knall', wegS(e.s) * 0.5); if (rn.netz && e.eigen) net.ctl({ k: 'pf', id: e.id }); }
    else if (k === 'schaden') schadenBild(e, mein, hoer);
    else if (k === 'wrack') { wrackBild(e.c); if (mein) { ruf('Zerstört', 1.6); if (rn.netz) net.ctl({ k: 'wr', von: e.c.letzter === 'gegner' }); } else if (e.c.letzter === 'gegner') setTimeout(ruf, 420, 'Abschuss!', 1.1); }
    else if (k === 'ziel') { if (rn.netz && mein) { net.ctl({ k: 'fin', t: e.c.fin }); if (net.role === 'host') richter(0, e.c.fin); } }
    else if (k === 'ende') { if (!laut) return; setTimeout(schlussbild, 1100); ruf(e.sieger === ich ? 'Sieg' : 'Niederlage', 1.6); Ton.spiel(e.sieger === ich ? 'sieg' : 'aus'); }
  }
  function schadenBild(e, mein, hoer) {
    const c = e.c, fest = e.was === 'tor'; if (e.schild || c.sh > 0) { welt.schildBlitz(c); if (mein) Ton.spiel('schild', e.was === 'laser' ? 0.6 : 1); } if (fest) { hoer('tor', 1, 0.7); welt.spritz(rn.s(c), c.th, 14, '#ffffff', 16, 0.6, 0.5, 0, PHY.R - 1.2 - c.y, c.v / 5); }
    if (!mein) return; const leicht = e.was === 'laser' || e.was === 'dorn'; if (!e.schild) $('blitz').style.opacity = leicht ? 0.35 : 0.9; if (leicht) Ton.spiel('treffer', 0.8); else welt.rueck(fest ? 1.4 : 0.8);
  }
  function wrackBild(c) { welt.explosion(rn.s(c), c.th, c.y, c.v / 5, c.i === welt.eigen ? FARBEN.ich : FARBEN.er); if (modus !== 'titel') { Ton.spiel('wrack', c.i === ich ? 1 : 0.8); welt.rueck(c.i === ich ? 2 : 0.8); } }
  function leichter(kg) { if (modus === 'titel') return; const p = $('plus'), a = rn.cars[ich]; p.textContent = '+' + Math.round(((a.spec.motor || MOTOR) + a.M.plus) * kg / TEILER) + ' km/h leichter'; p.classList.remove('an'); void p.offsetWidth; p.classList.add('an'); Ton.spiel('leicht'); }
  function ruf(s, l = 0.9, klein = false) { if (modus === 'titel') return; const r = $('ruf'); r.textContent = s; r.classList.toggle('klein', klein); r.style.animationDuration = l + 's'; r.classList.remove('an'); void r.offsetWidth; r.classList.add('an'); }

  /* Der Host wartet kurz, ob das andere Gerät früher im Ziel war, und legt dann den Sieger fest */
  function richter(sieger, t) {
    if (!urteil) { const u = urteil = { sieger, t }, R = rn; setTimeout(() => { if (rn !== R || R.ende) return; R.schluss(R.cars[u.sieger], 'ziel'); net && net.ctl({ k: 'ende', sieger: u.sieger, d: R.ende.d }); }, 450); } else if (t < urteil.t) Object.assign(urteil, { sieger, t });
  }
  function lohn(sieg) { const a = rn.cars[ich], H = HAERTE[rn.plan.stufe] || HAERTE.wild, f = H.mal * (modus === 'duo' ? LOHN.duo : LOHN.bot[conf.stufe]) * rn.runden / 3, z = [[sieg ? 'Sieg' : 'Zweiter Platz', LOHN.platz[sieg ? 0 : 1]], [a.abschuss === 1 ? '1 Abschuss' : a.abschuss + ' Abschüsse', a.abschuss * LOHN.abschuss], [a.weggeschossen === 1 ? '1 Hindernis' : a.weggeschossen + ' Hindernisse', a.weggeschossen * LOHN.hindernis]].map(([n, v]) => [n, Math.round(v * f)]).filter(q => q[1]); return { z, n: z.reduce((s, q) => s + q[1], 0) }; }
  function schlussbild() {
    if (wo !== 'rennen' || !rn || !rn.ende || rn.bezahlt) return; rn.bezahlt = true; const e = rn.ende, sieg = e.sieger === ich, a = rn.cars[ich], zeit = s => { const m = Math.floor(s / 60); return m + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ','); }, L = lohn(sieg), d = Math.round(e.d);
    kasse.geld += L.n; merk(); $('ende').classList.toggle('sieg', sieg); $('e-h').textContent = sieg ? 'Gewonnen' : 'Verloren'; $('e-t').textContent = sieg ? `Zeit ${zeit(a.fin ?? e.t)}, Vorsprung ${d} Meter.` : `Dir fehlten ${d} Meter.`;
    $('e-geld').replaceChildren(...L.z.flatMap(([n, v]) => [mk('span', '', n), mk('span', '', '+' + geld(v))]), mk('b', '', 'Credits'), mk('b', '', geld(kasse.geld)));
    $('e-rev').textContent = modus === 'duo' ? 'Revanche' : 'Nächstes Rennen'; $('e-rev').disabled = false; $('ende').hidden = false; $('pause').hidden = true; lenk.stop(); Ton.still(); warten = false;
  }

  /* ---------- Verbindung ---------- */
  const link = () => location.href.split('#')[0] + '#' + net.code;
  function trenne() { if (net) net.end(); net = null; gegner = null; warten = false; $('raum').hidden = true; $('pick').hidden = false; $('warte').hidden = true; if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  function verbinde(rolle, code) {
    if (self.claude) { note('Zu zweit geht es erst auf deiner GitHub-Seite. Diese Vorschau erlaubt keine Verbindung zwischen Geräten.'); return; }
    if (typeof Peer === 'undefined') { note('Der Verbindungsteil fehlt. Lade die Seite neu.'); return; }
    trenne(); bestRtt = 1e9; net = new Net(netz); note(rolle === 'host' ? 'Öffne das Rennen …' : 'Suche das Rennen …'); $('pick').hidden = true; if (rolle === 'host') net.host(Net.code()); else net.join(code);
  }
  const sag = () => { if (net && net.up) net.ctl({ k: 'wahl', ...meins(), ...(net.role === 'host' ? { o: regeln() } : {}) }); };
  const uhr = () => { if (net && net.up && net.role === 'gast') net.ctl({ k: 'uhr', a: Date.now() }); };

  function netz(k, m) {
    if (!net) return;
    if (k === 'raum') { const q = qrcode(0, 'M'); q.addData(link()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('code').textContent = m; $('raum').hidden = false; note('Warte auf das andere Gerät …'); }
    else if (k === 'stufe') { if (wo === 'duo') note(m); } else if (k === 'technik') { if (wo === 'duo') note('Baue die Direktverbindung auf …', m); }
    else if (k === 'da') { $('warte').hidden = true; net.ctl({ k: 'hallo', v: VERSION, ...meins() }); sag(); for (let i = 0; i < 7; i++) setTimeout(uhr, 60 + i * 140); if (wo === 'duo') { Ton.spiel('runde'); wahl(); } else wahlZeigen(); }
    else if (k === 'weg') { wahlZeigen(); if (wo === 'rennen' && !rn.ende) { $('warte-t').textContent = 'Verbindung unterbrochen. Ich versuche es weiter …'; $('warte').hidden = false; } }
    else if (k === 'fehler') { const s = m; trenne(); $('warte').hidden = true; zeig('duo'); note(s); }
    else if (k === 'msg') botschaft(m);
  }
  const zahl = (...a) => a.every(Number.isFinite), pruef = a => ({ typ: a && FAHRZEUGE[a.typ] ? a.typ : 'wiesel', up: stufen(a && a.up) });
  function botschaft(m) {
    const er = rn && rn.netz ? rn.cars[1 - ich] : null, laeuft = er && !rn.ende;
    switch (m.k) {
      case 'hallo': if (m.v !== VERSION) { const s = m.v > VERSION ? 'Dieses Gerät hat eine ältere Version. Lade die Seite neu.' : 'Das andere Gerät hat eine ältere Version. Lade dort die Seite neu.'; trenne(); zeig('duo'); note(s); return; } gegner = pruef(m); wahlZeigen(); break;
      case 'wahl': gegner = pruef(m); if (m.o && net.role === 'gast') { if ([2, 3, 5].includes(m.o.runden)) conf.runden = m.o.runden; if (HAERTE[m.o.haerte]) conf.haerte = m.o.haerte; conf.gleich = !!m.o.gleich; conf.hilfe = !!m.o.hilfe; } wahlZeigen(); break;
      case 'uhr': if (zahl(m.a)) net.ctl({ k: 'uhr2', a: m.a, b: Date.now() }); break;
      case 'uhr2': { if (!zahl(m.a, m.b)) break; const r = Date.now() - m.a; if (r < bestRtt) { bestRtt = r; versatz = m.b + r / 2 - Date.now(); } break; }
      case 'plan': { if (net.role !== 'gast' || !m.plan || !Array.isArray(m.plan.pts) || !Array.isArray(m.plan.plan) || !Array.isArray(m.autos)) break; rennNr = m.nr; modus = 'duo'; ich = 1; rennen(m.plan, [{ ...pruef(m.autos[0]), art: 'fern' }, { ...pruef(m.autos[1]), art: 'ich' }], m.o); t0 = Infinity; ruf('Gleich geht es los', 1.4); for (let i = 0; i < 4; i++) setTimeout(uhr, i * 90); setTimeout(() => net && net.ctl({ k: 'bereit', nr: m.nr }), 420); break; }
      case 'bereit': if (net.role === 'host' && m.nr === rennNr) { t0 = Date.now() + 3900; net.ctl({ k: 'los', nr: rennNr, t0 }); warten = false; } break;
      case 'los': if (m.nr === rennNr && zahl(m.t0)) t0 = m.t0; break;
      case 's': if (er) { const w = er.wrack > 0, st = er.sturz > 0, l = er.luft; rn.empfang(er, m); if (!w && er.wrack > 0) wrackBild(er); if (w && !(er.wrack > 0) || st && !(er.sturz > 0)) ereignis('zurueck', { c: er }); if (!st && er.sturz > 0) ereignis('sturz', { c: er }); if (!l && er.luft) ereignis('sprung', { c: er }); if (l && !er.luft && !er.sturz && !er.wrack) ereignis('landung', { c: er, hart: 12 }); } break;
      case 'ra': if (laeuft && m.r && zahl(m.r.d, m.r.th, m.r.v, m.r.t, m.r.y) && rn.ra.length < 40) { const r = { id: String(m.r.id), st: clamp(m.r.st | 0, 0, 4), von: er.i, d: m.r.d + clamp(rn.t - m.r.t, 0, 0.5) * m.r.v / 3.6, th: m.r.th, y: clamp(m.r.y, 0, 20), v: Math.min(m.r.v, 1300), t: m.r.t }; rn.rakete(r); } break;
      case 'kn': if (er && zahl(m.s, m.th)) { rn.ra = rn.ra.filter(x => x.id !== m.id); ereignis('knall', { s: m.s, th: m.th }); ruf('Treffer!', 0.7); } break;
      case 'pf': if (er) { const r = rn.ra.find(x => x.id === m.id && x.von === er.i); if (r) { rn.ra.splice(rn.ra.indexOf(r), 1); ereignis('puff', { s: rn.tr.mod(r.d), th: r.th }); } } break;
      case 'weg': { if (!er || !['box', 'mine', 'poller'].includes(m.l)) break; const o = rn.tr[m.l][m.i]; if (!o) break; if (m.l === 'box') { rn.zu.set(o, rn.t + BOXWERT.wieder); welt.spritz(o.s, o.th, 14, '#ffd02e', 12, 0.6, 0.6, 0, PHY.R - 2); } else if (m.l === 'poller' && rn.weg.has(o)) break; else if (m.w === 's') rn.zerschuss(null, o, rn.t); else if (m.l === 'mine') { rn.zu.set(o, rn.t + MINE.wieder); ereignis('mine', { c: er, o }); } else { rn.weg.add(o); ereignis('poller', { c: er, o }); } break; }
      case 'lh': if (laeuft && zahl(m.n)) rn.schaden(rn.cars[ich], clamp(m.n, 0, 12), 'laser'); break;
      case 'wr': if (er && m.von) { rn.cars[ich].abschuss++; setTimeout(ruf, 420, 'Abschuss!', 1.1); } break;
      case 'fin': if (er && zahl(m.t)) { er.fin = m.t; if (net.role === 'host') richter(1, m.t); } break;
      case 'ende': if (er && !rn.ende && (m.sieger === 0 || m.sieger === 1)) rn.schluss(rn.cars[m.sieger], 'ziel', zahl(m.d) ? m.d : undefined); break;
      case 'rev': if (net.role === 'host' && (!rn.netz || rn.ende || wo !== 'rennen')) eroeffnen(); break;
      case 'raus': if (wo === 'rennen') { wahl(); $('mate').textContent = 'Der Gegner ist in der Werkstatt'; } warten = false; break;
      case 'voll': { trenne(); zeig('duo'); note('In diesem Rennen sind schon zwei Geräte.'); break; }
      case 'tschuess': { trenne(); zeig('duo'); note('Das andere Gerät hat das Spiel verlassen.'); break; }
    }
  }

  /* ---------- Anzeige ---------- */
  function radarMalen() { /* grob gezeichnet wie der Rest: ein Pixel je Punkt */
    const c = $('radar'), W = 136, m = W / 2; c.width = c.height = W; const P = rn.tr.C, xs = P.map(p => p[0]), zs = P.map(p => p[2]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, k = 39 / Math.max(...P.map(p => Math.hypot(p[0] - mx, p[2] - mz))), f = p => [m + (p[0] - mx) * k, m + (p[2] - mz) * k];
    const b = document.createElement('canvas'); b.width = b.height = W; const x = b.getContext('2d'), g = x.createRadialGradient(m, m, 4, m, m, 48); g.addColorStop(0, 'rgba(14,120,40,.82)'); g.addColorStop(1, 'rgba(4,62,20,.86)'); x.fillStyle = g; x.beginPath(); x.arc(m, m, 47, 0, 7); x.fill(); x.strokeStyle = '#2fbf46'; x.lineWidth = 2; x.stroke(); x.strokeStyle = 'rgba(80,255,110,.22)'; x.lineWidth = 1; for (const q of [16, 32]) { x.beginPath(); x.arc(m, m, q, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(m - 46, m + 0.5); x.lineTo(m + 46, m + 0.5); x.moveTo(m + 0.5, m - 46); x.lineTo(m + 0.5, m + 46); x.stroke();
    x.lineWidth = 2; x.strokeStyle = '#c8ff9a'; x.beginPath(); let an = false; for (let i = 0; i <= P.length; i++) { const [a, c] = f(P[i % P.length]); if (rn.tr.loch((i % P.length) * rn.tr.ds)) { an = false; continue; } an ? x.lineTo(a, c) : x.moveTo(a, c); an = true; } x.stroke();
    x.strokeStyle = '#3f9a4a'; for (const d of rn.tr.dach) { x.beginPath(); for (let s = d.a; s < d.b; s += 8) { const [a, c] = f(rn.tr.frame(s).C); s === d.a ? x.moveTo(a, c) : x.lineTo(a, c); } x.stroke(); }
    radarBild = { b, f, W, m };
  }
  function radar() {
    const { b, f, W, m } = radarBild, x = $('radar').getContext('2d'), a = rn.cars[ich], bogen = (v, w, von, bis, farbe) => { for (const [n, c] of [[1, 'rgba(6,84,26,.78)'], [clamp(v / w, 0, 1), farbe]]) { if (n <= 0) continue; x.strokeStyle = c; x.lineWidth = 11; x.beginPath(); x.arc(m, m, 56, von, von + (bis - von) * n); x.stroke(); } x.strokeStyle = '#2fbf46'; x.lineWidth = 1; for (const q of [50, 62]) { x.beginPath(); x.arc(m, m, q, von, bis); x.stroke(); } };
    x.clearRect(0, 0, W, W); x.drawImage(b, 0, 0); bogen(a.hp, a.spec.hp, 2.55, 5.35, a.hp < a.spec.hp * 0.3 ? '#ff4a24' : '#e8dc3a'); bogen(a.sh, Math.max(1, a.S.halt), 5.45, 6.85, '#9ad8f0');
    for (const o of rn.tr.tor) { const [u, v] = f(rn.tr.frame(o.s).C); x.fillStyle = torAuf(o, rn.t) >= 1 ? '#e6fff0' : FARBEN.gefahr; x.fillRect(Math.round(u) - 2, Math.round(v) - 2, 4, 4); }
    for (const c of [rn.cars[1 - ich], a]) { const [u, v] = f(rn.tr.frame(rn.s(c)).C), g = c.i === ich ? 4 : 3; x.fillStyle = '#021005'; x.fillRect(Math.round(u) - g - 1, Math.round(v) - g - 1, g * 2 + 2, g * 2 + 2); x.fillStyle = c.i === ich ? FARBEN.ich : FARBEN.er; x.fillRect(Math.round(u) - g, Math.round(v) - g, g * 2, g * 2); }
  }
  let zuletztZahl = 9, zuletztRunde = 1, aktivK = '';
  const AKTIV = [['turbo', 'Turbo'], ['schild', 'Schutzschild'], ['power', 'Laserkraft']];
  function hud(dt) {
    const a = rn.cars[ich], b = rn.cars[1 - ich]; $('kmh').textContent = Math.round(a.v); const vm = rn.ziel(a), M = 640, L = $('leiste').style; L.setProperty('--v', Math.min(a.v, vm) / M * 100 + '%'); L.setProperty('--m', vm / M * 100 + '%'); L.setProperty('--u', Math.max(0, a.v - vm) / M * 100 + '%');
    const bl = $('blitz').style; bl.opacity = Math.max(0, bl.opacity - dt * 2.2);
    const z = Math.ceil(-rn.t); if (z !== zuletztZahl) { zuletztZahl = z; if (z > 0 && z <= 3) { ruf(String(z), 0.95); Ton.spiel('drei'); } else if (z === 0) { ruf('Los!', 0.9); Ton.spiel('los'); zuletztRunde = 1; } }
    const rd = rn.runde(a); if (rd !== zuletztRunde && rn.t > 5) { zuletztRunde = rd; if (!rn.ende) { ruf(rd === rn.runden ? 'Letzte Runde' : 'Runde ' + rd, 1.1); Ton.spiel('runde'); } }
    hudT -= dt; if (hudT > 0) return; hudT = 0.09;
    const s = a.spec, kg = a.ro * a.W.kg; $('tg').style.setProperty('--h', 8 + 82 * kg / ((s.v + 2) * a.W.kg) + '%'); $('kg').textContent = kg + ' kg'; $('vm').textContent = Math.round(endtempo(a));
$('hp1').style.setProperty('--p', b.hp / b.spec.hp * 100 + '%'); $('sh1').hidden = !b.S.halt; $('sh1').style.setProperty('--p', b.S.halt ? b.sh / b.S.halt * 100 + '%' : '0%');
    $('rd').textContent = 'Runde ' + rd + '/' + rn.runden; const d = Math.round(a.d - b.d); $('pl').textContent = 'Platz ' + (d >= 0 ? 1 : 2) + '/2'; $('gap').textContent = (d >= 0 ? '+' : '−') + Math.abs(d) + ' m';
    const p = $('k-ro').querySelector('.pips'); if (p.dataset.n !== String(a.ro)) { p.dataset.n = a.ro; p.textContent = a.ro; } $('k-ro').classList.toggle('leer', !a.ro);
    const ak = AKTIV.filter(q => a[q[0]] > 0), key = ak.map(q => q[0]).join(); if (key !== aktivK) { aktivK = key; $('aktiv').replaceChildren(...ak.map(q => { const e = mk('span', '', q[1]); e.dataset.k = q[0]; return e; })); } for (const e of $('aktiv').children) e.style.setProperty('--p', a[e.dataset.k] / BOXWERT[e.dataset.k] * 100 + '%');
    $('k-la').style.setProperty('--h', Math.min(100, a.heiz * 100)); $('k-la').classList.toggle('heiss', a.aus); radar();
  }

  /* ---------- Takt ---------- */
  function bild(now) {
    requestAnimationFrame(bild); let dt = Math.min(0.1, (now - letzte) / 1000); letzte = now; if (!rn || document.hidden) return;
    if (modus === 'titel') { if (wo !== 'titel' && wo !== 'duo') return; rn.step(Math.min(dt, 0.05)); welt.zeig(dt, 0, 'titel'); return; }
    if (wo !== 'rennen') return; const a = rn.cars[ich], hand = () => { if (!rn.ende) lenk.lies(a.ein); else { a.ein.x = 0; a.ein.la = a.ein.ro = false; } };
    if (modus === 'solo') { if (!still) { hand(); rn.step(Math.min(dt, 0.05)); } else dt = 0; }
    else {
      const ziel = t0 === Infinity ? -3.6 : (jetzt() - t0) / 1000; let d = ziel - rn.t; if (d > 0) { hand(); if (d > 0.5) d = Math.min(d, 1); rn.step(d); }
      sendT -= dt; if (sendT <= 0 && net) { sendT = 0.04; net.rt(rn.zustand(a)); } lhT -= dt; if (lh > 0 && lhT <= 0 && net) { net.ctl({ k: 'lh', n: Math.round(lh * 100) / 100 }); lh = 0; lhT = 0.12; }
    }
    if (rn.t > 0 && !rn.ende && !still && !(a.wrack > 0)) Ton.motor(a.v, a.ro / (a.spec.v + 2), a.schubT > 0 || a.turbo > 0, rn.tr.innen(a.d)); else if (rn.t > 0 || still) Ton.still(); else Ton.motor(30 + Math.max(0, rn.t + 3.6) * 20, 1, false, false);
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
  const pause = () => { if (wo !== 'rennen' || rn.ende) return; const p = $('pause'); p.hidden = !p.hidden; if (modus === 'solo') still = !p.hidden; $('pause-t').textContent = modus === 'duo' ? 'Das Rennen läuft auf dem anderen Gerät weiter.' : 'Credits gibt es nur, wenn du ins Ziel fährst.'; }; tap('p-b', pause); tap('p-go', pause);
  const raus = () => { still = false; if (net) net.ctl({ k: 'raus' }); wahl(); }; tap('p-raus', raus); tap('warte-x', () => { trenne(); zeig('titel'); });
  tap('e-rev', () => { if (modus === 'solo') { solo(); return; } if (!net || !net.up) { note(''); zeig('duo'); return; } if (net.role === 'host') eroeffnen(); else { net.ctl({ k: 'rev' }); $('e-rev').textContent = 'Warte auf Start …'; $('e-rev').disabled = true; } });
  tap('e-wahl', raus); tap('e-raus', () => { trenne(); zeig('titel'); });
  addEventListener('keydown', e => { if (e.code === 'Escape' && wo === 'rennen') pause(); if (e.code === 'Enter' && !$('ende').hidden) $('e-rev').click(); });
  addEventListener('resize', () => welt.groesse()); addEventListener('orientationchange', () => setTimeout(() => welt.groesse(), 250));
  document.addEventListener('visibilitychange', () => { letzte = performance.now(); if (document.hidden) { Ton.still(); if (modus === 'solo' && wo === 'rennen' && !still && !rn.ende) pause(); } else { if (net) net.wake(); if (wo === 'rennen') munter(); } }); for (const e of ['gesturestart', 'dblclick']) document.addEventListener(e, x => x.preventDefault(), { passive: false });

  /* ---------- Start ---------- */
  for (const [k, b] of [['metall', metallBild()], ['plan', planBild()]]) document.documentElement.style.setProperty('--' + k, `url(${b})`);
  const los = () => { wahlBauen(); wahlZeigen(); zeig('titel'); requestAnimationFrame(t => { letzte = t; bild(t); }); const c = Net.clean(location.hash.slice(1)); if (c.length === 5 && !self.claude) { zeig('duo'); verbinde('gast', c); } };
  const schrift = document.fonts && document.fonts.load ? Promise.race([Promise.all(['400 40px Anton', '600 20px Tektur'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve(); schrift.catch(() => {}).then(() => { for (const [k, f] of [['tafel', tafelMuster], ['box', boxMuster]]) { welt.T[k].dispose(); welt.T[k] = f(); } los(); });
  self.BALLAST = { get rn() { return rn; }, get wo() { return wo; }, get net() { return net; }, welt, conf, kasse, wahlZeigen, get ich() { return ich; }, get versatz() { return versatz; } };
}
