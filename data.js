'use strict';
/* Alle Zahlen zum Verstellen stehen hier. Tempo in km/h, Winkel in Radiant, Strecke in Metern.
   Ändert sich etwas an Regeln oder Strecken, VERSION erhöhen, damit zwei Geräte ungleiche Stände merken. */
const VERSION = 3;

/* Kernregel: Endtempo = Motor × (1 − Gewicht / TEILER). Jede abgefeuerte Last macht schneller. */
const MOTOR = 400, TEILER = 4000;

/* v: Raketenplätze. Dazu hat jedes Fahrzeug eine eigene Stärke. preis 0 = von Anfang an in der Garage */
const FAHRZEUGE = {
  wiesel: { name: 'Wiesel', satz: 'Klettert am schnellsten die Wand hoch.', preis: 0, leer: 455, hp: 105, v: 3, acc: 86, roll: 2.95 },
  dachs: { name: 'Dachs', satz: 'Schwer beladen und zäh. Legt mit jedem Schuss zu.', preis: 0, leer: 425, hp: 150, v: 6, acc: 84, roll: 2.55 },
  otter: { name: 'Otter', satz: 'Springt weiter und hält Schub doppelt so lang.', preis: 600, leer: 500, hp: 110, v: 3, acc: 80, roll: 2.5, sprung: 1.2, zaeh: 0.5 },
  igel: { name: 'Igel', satz: 'Wer ihn berührt, verliert Hülle. Minen machen ihm wenig.', preis: 900, leer: 490, hp: 135, v: 4, acc: 82, roll: 2.45, dorn: 28, minenfest: true },
  falke: { name: 'Falke', satz: 'Höchstes Endtempo, dünne Haut, lahmer Antritt.', preis: 1300, leer: 400, hp: 90, v: 3, acc: 66, roll: 2.5, motor: 424 },
  nashorn: { name: 'Nashorn', satz: 'Bricht fast ungebremst durch Tore, Rotoren und Poller.', preis: 1800, leer: 640, hp: 190, v: 5, acc: 80, roll: 2.25, brecher: true }
};

/* Ausbau in der Werkstatt. Erste Stufe hat jeder, die weiteren kosten Credits und gelten für alle Fahrzeuge. */
const PREIS = [0, 200, 400, 750, 1200];
const MOTOREN = [{ name: 'Serienmotor', plus: 0, acc: 0 }, { name: 'Kompressor', plus: 9, acc: 4 }, { name: 'Turbine', plus: 18, acc: 8 }, { name: 'Zwillingsturbine', plus: 28, acc: 13 }, { name: 'Glutkern', plus: 40, acc: 19 }];
const LASER = [
  { name: 'Laser I', farbe: '#ff7a5c', strahl: 1, takt: 0.15, schaden: 1.15 }, { name: 'Laser II', farbe: '#ff7a5c', strahl: 1, takt: 0.13, schaden: 1.4 }, { name: 'Doppellaser', farbe: '#6dff9a', strahl: 2, takt: 0.13, schaden: 1.8 },
  { name: 'Doppellaser II', farbe: '#6dff9a', strahl: 2, takt: 0.12, schaden: 2.1 }, { name: 'Dreifachlaser', farbe: '#7fb8ff', strahl: 3, takt: 0.115, schaden: 2.6 }
];
const RAKETEN = [
  { name: 'Rakete I', art: 'gerade', kg: 60, plus: 260, schaden: 42, zieht: 0.25 }, { name: 'Rakete II', art: 'gerade', kg: 60, plus: 310, schaden: 50, zieht: 0.6 }, { name: 'Zickzackrakete', art: 'zickzack', kg: 65, plus: 300, schaden: 62, zieht: 0, pendel: 1.0 },
  { name: 'Sucher', art: 'sucher', kg: 65, plus: 300, schaden: 60, zieht: 2.2 }, { name: 'Sucher II', art: 'sucher', kg: 65, plus: 360, schaden: 72, zieht: 3 }
];
const SCHILDE = [{ name: 'Kein Schild', halt: 0, kg: 0 }, { name: 'Schild I', halt: 35, kg: 15 }, { name: 'Schild II', halt: 60, kg: 20 }, { name: 'Schild III', halt: 90, kg: 25 }, { name: 'Schild IV', halt: 125, kg: 30 }];
const AUSBAU = { motor: { name: 'Motor', liste: MOTOREN }, laser: { name: 'Laser', liste: LASER }, rakete: { name: 'Raketen', liste: RAKETEN }, schild: { name: 'Schild', liste: SCHILDE } };

/* Item-Boxen: Inhalt und Gewichtung */
const BOX = [
  { k: 'ro', name: 'Raketen', gew: 30 }, { k: 'hp', name: 'Reparatur', gew: 20 }, { k: 'schild', name: 'Schutzschild', gew: 17 }, { k: 'turbo', name: 'Turbo', gew: 20 }, { k: 'power', name: 'Laserkraft', gew: 13 }
];
const BOXWERT = { ro: 2, hp: 50, schild: 6, turbo: 3.2, power: 7, wieder: 7 };

/* Credits: Platz 1 und 2, je Abschuss, je weggeschossenem Hindernis; mal Härte der Strecke, mal Gegner */
const LOHN = { start: 200, platz: [300, 160], abschuss: 90, hindernis: 6, bot: [1, 1.25, 1.6], duo: 1.4 };

const PHY = {
  R: 10, H: 1.0,                            /* Rohrradius, Schwebehöhe */
  rand: 1.42,                               /* so weit die Wand hoch, im offenen Rohr */
  brems: 230, bergab: 95, zerfall: 15,      /* Bremsen, Wirkung von Gefälle, Abbau von Übertempo je Sekunde */
  schub: 230, schubT: 0.75, schubMax: 185,  /* Schubplatte: Zuwachs je Sekunde, Dauer, höchstes Übertempo */
  drift: 0.17,                              /* Kurven drücken nach außen */
  fall: 32, absprung: 18, rampe: 16         /* Schwerkraft, Tempo nach oben am Absprung, Länge der großen Rampe */
};

const WAFF = { heiz: 0.075, kuehl: 0.34, weit: 125, breit: 2.4, pause: 0.6, raBreit: 2.6, raLang: 5, raZeit: 3.8, raBremse: 0.5 };
const MINE = { schaden: 34, bremse: 0.4, breit: 2.3, lang: 2.4, wieder: 14 };
const SOG = { je: 2400, max: 0.08 };                            /* Aufholhilfe: wer zurückliegt, wird bis zu 8 % schneller */
const TOR = { schaden: 9, bremse: 0.28, hoch: 4.2 }, ROTOR = { schaden: 12, bremse: 0.3 }, POLLER = { schaden: 6, bremse: 0.6, breit: 1.35 };
const STURZ = { schaden: 15, zeit: 1.4, tempo: 150 }, WRACK = 2.4;

const BOTS = [{ name: 'Gemütlich', tempo: 0.84, fehl: 0.6, ziel: 0.25 }, { name: 'Fordernd', tempo: 0.94, fehl: 0.28, ziel: 0.6 }, { name: 'Gnadenlos', tempo: 1, fehl: 0.04, ziel: 1 }];

/* Härte der Strecke: [von, bis] je Rennen */
const HAERTE = {
  hafen: { name: 'Stadtrunde', mal: 1, mine: 3, auf: 120, steil: 0.33, luecke: [1, 1], weit: [40, 50], loop: [0, 0], schraube: [0, 0], tor: [4, 6], rotor: [0, 0], schanze: [2, 2], dach: [1, 2], poller: 240, lang: [2100, 2900] },
  wild: { name: 'Wild', mal: 1.3, mine: 5, auf: 210, steil: 0.47, luecke: [2, 3], weit: [48, 64], loop: [1, 1], schraube: [0, 1], tor: [3, 5], rotor: [1, 2], schanze: [3, 4], dach: [1, 2], poller: 240, lang: [2300, 3000] },
  irr: { name: 'Irrsinn', mal: 1.7, mine: 7, auf: 280, steil: 0.6, luecke: [4, 5], weit: [60, 82], loop: [2, 2], schraube: [1, 2], tor: [3, 5], rotor: [2, 3], schanze: [3, 4], dach: [0, 1], poller: 210, lang: [2700, 3500] }
};

/* Lichtstimmungen, eine je Strecke: Wolken dunkel und hell, Berge am Horizont, Dunst, Grundlicht der Röhre, Farben der Lichtflecken */
const LICHT = [
  { name: 'Giftgrün', wolke: ['#041403', '#2f8f12'], berg: '#c98a18', dunst: '#030604', weit: 400, grund: '#6f746c', fleck: ['#3dff52', '#f2f4ea', '#ff4030', '#3dff52'], sonne: '#c9ffb8' },
  { name: 'Rotglut', wolke: ['#160302', '#c23a10'], berg: '#3a1408', dunst: '#070303', weit: 400, grund: '#70706e', fleck: ['#35ff48', '#ffe24a', '#f4f0ea', '#35ff48'], sonne: '#ffc9a0' },
  { name: 'Schwefel', wolke: ['#120f02', '#a88f16'], berg: '#5e2408', dunst: '#060502', weit: 380, grund: '#74736a', fleck: ['#ffe838', '#ff4a30', '#4dff5e', '#f6f2de'], sonne: '#fff0b0' },
  { name: 'Kobalt', wolke: ['#03041a', '#2743c4'], berg: '#0f6a3c', dunst: '#030409', weit: 380, grund: '#6a7078', fleck: ['#58a8ff', '#f0f4ff', '#ff3d5a', '#35ffb0'], sonne: '#c4d6ff' }
];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, glatt = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10);
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a <= -Math.PI ? a + Math.PI * 2 : a; };
function zufall(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
