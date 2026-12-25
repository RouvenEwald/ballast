'use strict';
/* Alle Zahlen zum Verstellen stehen hier. Tempo in km/h, Winkel in Radiant, Strecke in Metern.
   Ändert sich etwas an Regeln oder Strecken, VERSION erhöhen, damit zwei Geräte ungleiche Stände merken. */
const VERSION = 1;

/* Kernregel: Endtempo = MOTOR × (1 − Gewicht / TEILER). Jede abgefeuerte Last macht schneller. */
const MOTOR = 400, TEILER = 4000;

const LAST = { ro: 80, mi: 110 };          /* Gewicht je Rakete und Mine */

const FAHRZEUGE = {
  wiesel: { name: 'Wiesel', satz: 'Leicht und wendig, hält wenig aus.', leer: 430, hp: 140, ro: 2, mi: 2, acc: 84, roll: 2.7 },
  dachs: { name: 'Dachs', satz: 'Schwer beladen und zäh. Wird mit jedem Schuss schneller.', leer: 560, hp: 180, ro: 4, mi: 3, acc: 78, roll: 2.3 }
};

const PHY = {
  R: 10, H: 1.0,                            /* Rohrradius, Schwebehöhe */
  rand: 1.72,                               /* so weit die Wand hoch, im offenen Rohr */
  brems: 230, bergab: 95, zerfall: 15,      /* Bremsen, Wirkung von Gefälle, Abbau von Übertempo je Sekunde */
  schub: 230, schubT: 0.75, schubMax: 185,  /* Schubplatte: Zuwachs je Sekunde, Dauer, höchstes Übertempo */
  drift: 0.17                               /* Kurven drücken nach außen */
};

const WAFFEN = {
  laser: { takt: 0.14, schaden: 0.75, weit: 120, breit: 2.3, heiz: 0.052, kuehl: 0.34 },
  rakete: { plus: 270, schaden: 36, bremse: 0.5, zeit: 3.6, zieht: 0.95, breit: 2.6, lang: 5, pause: 0.7 },
  mine: { schaden: 30, bremse: 0.42, scharf: 0.7, breit: 2.7, lang: 3.2, pause: 0.7 }
};
const SOG = { je: 2400, max: 0.08 };              /* Aufholhilfe: wer zurückliegt, wird bis zu 8 % schneller */
const TOR = { schaden: 9, bremse: 0.28 }, POLLER = { schaden: 6, bremse: 0.6, breit: 1.35 };

const BOTS = [{ name: 'Gemütlich', tempo: 0.84, fehl: 0.6, ziel: 0.25 }, { name: 'Fordernd', tempo: 0.94, fehl: 0.28, ziel: 0.6 }, { name: 'Gnadenlos', tempo: 1, fehl: 0.04, ziel: 1 }];

/* Lichtstimmungen, eine je Strecke */
const LICHT = [
  { name: 'Morgennebel', oben: '#6fa3b5', mitte: '#f3d9cf', sonne: '#ffe2c4', boden: '#a9bfc0', hell: 1.25, dunst: 520 },
  { name: 'Mittag', oben: '#2f8fc4', mitte: '#cfe9ec', sonne: '#ffffff', boden: '#7fb0b4', hell: 1.45, dunst: 640 },
  { name: 'Abendrot', oben: '#4b3f78', mitte: '#ff9d6c', sonne: '#ffb27a', boden: '#7a5a72', hell: 1.15, dunst: 560 },
  { name: 'Nachtschicht', oben: '#061a24', mitte: '#1d5563', sonne: '#9fd6e0', boden: '#0c2a34', hell: 0.75, dunst: 430 }
];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a <= -Math.PI ? a + Math.PI * 2 : a; };
function zufall(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
