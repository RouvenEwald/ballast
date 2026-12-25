'use strict';
/* Alle Texturen, beim Start gemalt: klein, dunkel und schmutzig wie bei einem PC-Spiel von 1999. Nichts davon kommt aus einer Datei. */

THREE.ColorManagement.enabled = false;         /* Licht und Farben rechnen wie damals direkt in Bildschirmwerten */
const col = h => new THREE.Color(h);

function leinwand(w, h, f, fein) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!fein) t.minFilter = THREE.LinearMipmapNearestFilter; return t;
}
/* Kachelbares Rauschen, 0..1; fx und fy sind die Zahl der Flecken quer und längs */
function rauschen(w, h, seed, fx, fy, okt = 4) {
  const r = zufall(seed), out = new Float32Array(w * h); let amp = 1, sum = 0;
  for (let o = 0; o < okt; o++) {
    const gx = fx << o, gy = fy << o, g = Float32Array.from({ length: gx * gy }, r);
    for (let y = 0; y < h; y++) { const v = y / h * gy, y0 = v | 0, y1 = (y0 + 1) % gy, b = v - y0, bs = b * b * (3 - 2 * b); for (let x = 0; x < w; x++) { const u = x / w * gx, x0 = u | 0, x1 = (x0 + 1) % gx, a = u - x0, as = a * a * (3 - 2 * a); out[y * w + x] += amp * ((g[y0 * gx + x0] * (1 - as) + g[y0 * gx + x1] * as) * (1 - bs) + (g[y1 * gx + x0] * (1 - as) + g[y1 * gx + x1] * as) * bs); } }
    sum += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
/* Dreck: Fläche mit Flecken und Körnung abdunkeln */
function dreck(c, w, h, seed, k = 0.5, korn = 0.12, x0 = 0, y0 = 0, fx = 6, fy = 6) {
  const d = c.getImageData(x0, y0, w, h), p = d.data, n = rauschen(w, h, seed, fx, fy, 4), r = zufall(seed + 5);
  for (let i = 0; i < w * h; i++) { const f = 1 - k + 2 * k * clamp((n[i] - 0.5) * 1.8 + 0.5, 0, 1) + (r() - 0.5) * korn; p[i * 4] *= f; p[i * 4 + 1] *= f; p[i * 4 + 2] *= f; } c.putImageData(d, x0, y0);
}
const grau = g => `rgb(${g | 0},${g | 0},${g | 0})`;

/* ---------- Röhre ---------- */
/* Grundplatten: 16 Bahnen quer, jede wie ein Kissen schattiert, alle acht Meter ein Querträger */
function platten(c, w, h, r, hell = 150, streu = 46, n = 16) {
  const p = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    const g = hell + (r() - 0.5) * streu, a = c.createLinearGradient(i * p, 0, i * p + p, 0); for (const [s, f] of [[0, 0.12], [0.1, 0.5], [0.3, 1], [0.5, 1.22], [0.72, 0.95], [0.9, 0.45], [1, 0.1]]) a.addColorStop(s, grau(g * f)); c.fillStyle = a; c.fillRect(i * p, j * h / 2, p, h / 2);
    const b = c.createLinearGradient(0, j * h / 2, 0, (j + 1) * h / 2); b.addColorStop(0, 'rgba(0,0,0,.7)'); b.addColorStop(0.2, 'rgba(0,0,0,0)'); b.addColorStop(0.75, 'rgba(0,0,0,.05)'); b.addColorStop(1, 'rgba(0,0,0,.65)'); c.fillStyle = b; c.fillRect(i * p, j * h / 2, p, h / 2);
    if (r() < 0.3) { c.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 5; k++) c.fillRect(i * p + p * 0.2, j * h / 2 + h * (0.12 + k * 0.055), p * 0.6, 3); }
  }
}
function traeger(c, w, h, r, n = 16) {
  for (let j = 0; j < 2; j++) { const y = j * h / 2, b = h * 0.075, a = c.createLinearGradient(0, y, 0, y + b); a.addColorStop(0, '#6e6e6a'); a.addColorStop(0.35, '#b4b4ac'); a.addColorStop(0.7, '#75756f'); a.addColorStop(1, '#141413'); c.fillStyle = a; c.fillRect(0, y, w, b); c.fillStyle = '#1b1b19'; for (let i = 0; i < n; i++) { c.fillRect(i * w / n - 1, y, 3, b); c.fillRect(i * w / n + w / n * 0.25, y + b * 0.35, 4, 4); c.fillRect(i * w / n + w / n * 0.7, y + b * 0.35, 4, 4); } }
}
const mitte = (c, w, h, f) => { c.fillStyle = f; for (let k = 0; k < 4; k++) c.fillRect(w / 2 - 5, k * h / 4 + h * 0.06, 10, h * 0.13); };
const ROHRE = {
  stahl: (c, w, h, r) => { platten(c, w, h, r); traeger(c, w, h, r); mitte(c, w, h, '#8f8f88'); },
  rippe: (c, w, h, r) => { platten(c, w, h, r, 128, 60); for (let i = 0; i < 16; i += 2) for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.12)'; c.fillRect(i * w / 16 + 3 + k * (w / 16 - 6) / 7, 0, (w / 16 - 6) / 7, h); } traeger(c, w, h, r); mitte(c, w, h, '#c9b23a'); },
  gitter: (c, w, h, r) => { platten(c, w, h, r, 120, 40); for (let i = 1; i < 15; i++) for (let k = 0; k < 2; k++) { c.fillStyle = '#020202'; c.fillRect(i * w / 16 + 4 + k * w / 32, h * 0.1, w / 32 - 6, h * 0.37); c.fillRect(i * w / 16 + 4 + k * w / 32, h * 0.6, w / 32 - 6, h * 0.37); } traeger(c, w, h, r); },
  rot: (c, w, h, r) => { platten(c, w, h, r, 140, 40); for (let i = 1; i < 15; i += 2) for (let j = 0; j < 2; j++) { const x = i * w / 16 + 3, y = j * h / 2 + h * 0.13, b = w / 16 - 6, a = c.createLinearGradient(0, y, 0, y + h * 0.3); a.addColorStop(0, '#4a0c06'); a.addColorStop(0.5, '#ff3a1e'); a.addColorStop(1, '#5a1008'); c.fillStyle = a; c.fillRect(x, y, b, h * 0.3); c.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 0; k < 6; k++) c.fillRect(x, y + k * h * 0.05, b, 3); } traeger(c, w, h, r); mitte(c, w, h, '#b8b8b0'); },
  warn: (c, w, h, r) => { platten(c, w, h, r, 130, 40); for (let i = 0; i < 16; i += 2) { const a = c.createLinearGradient(i * w / 16, 0, (i + 1) * w / 16, 0); a.addColorStop(0, '#2c2806'); a.addColorStop(0.5, '#e2cf2a'); a.addColorStop(1, '#2c2806'); c.fillStyle = a; c.fillRect(i * w / 16 + 2, 0, w / 16 - 4, h); c.fillStyle = 'rgba(0,0,0,.4)'; for (let k = 0; k < 3; k++) c.fillRect(i * w / 16 + 6 + k * 9, 0, 3, h); } traeger(c, w, h, r); },
  kachel: (c, w, h, r) => { platten(c, w, h, r, 92, 60); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(i * w / 16, j * h / 4, w / 16, 3); if (r() < 0.24) { c.fillStyle = eins(r, ['#7dffa0', '#ffb347', '#e8f6e6']); c.fillRect(i * w / 16 + 10, j * h / 4 + 18, 12, 7); } } traeger(c, w, h, r); c.fillStyle = '#0c0c0b'; c.fillRect(w / 2 - 20, 0, 40, h); c.strokeStyle = '#d6b43a'; c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(w / 2, h / 8 + k * h / 4, 11, 0, 7); c.stroke(); } }
};
const eins = (r, l) => l[r() * l.length | 0];
const rohrMuster = n => leinwand(512, 256, (c, w, h) => { const r = zufall(n.length * 77 + n.charCodeAt(0)); ROHRE[n](c, w, h, r); dreck(c, w, h, n.charCodeAt(1) * 9, 0.42, 0.16); });

/* Geländer mit Warnstreifen, Außenwange aus Wellblech */
const randMuster = () => leinwand(128, 64, (c, w, h) => { c.fillStyle = '#4a4a46'; c.fillRect(0, 0, w, h); c.fillStyle = '#050505'; for (let i = 0; i < 8; i++) c.fillRect(i * 16 + 4, h * 0.56, 9, h * 0.32); c.fillStyle = '#d2a21e'; c.fillRect(0, 2, w, h * 0.42); c.fillStyle = '#0d0c08'; for (let x = -32; x < w; x += 32) { c.beginPath(); c.moveTo(x, h * 0.44 + 2); c.lineTo(x + 16, h * 0.44 + 2); c.lineTo(x + 32, 2); c.lineTo(x + 16, 2); c.fill(); } dreck(c, w, h, 31, 0.4); });
const wangeMuster = () => leinwand(128, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { const a = c.createLinearGradient(i * 8, 0, i * 8 + 8, 0); a.addColorStop(0, '#0d1016'); a.addColorStop(0.5, '#39424f'); a.addColorStop(1, '#0a0c11'); c.fillStyle = a; c.fillRect(i * 8, 0, 8, h); } c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, h / 2 - 2, w, 4); c.fillRect(0, 0, 3, h); dreck(c, w, h, 41, 0.5); });

/* ---------- Markierungen und Hindernisse ---------- */
const pfeile = () => leinwand(64, 64, (c, w, h) => { c.fillStyle = '#021512'; c.fillRect(0, 0, w, h); for (const [f, b] of [['#0b6a58', 15], ['#7dfff0', 7]]) { c.strokeStyle = f; c.lineWidth = b; for (const y of [-32, 0, 32, 64]) { c.beginPath(); c.moveTo(-6, y + 28); c.lineTo(w / 2, y); c.lineTo(w + 6, y + 28); c.stroke(); } } });
const streifen = (a, b, seed = 3) => leinwand(64, 64, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; for (const x of [-64, 0, 64]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 96, 0); c.lineTo(x + 64, 0); c.fill(); } dreck(c, w, h, seed, 0.38, 0.14); });
const rampenMuster = () => leinwand(64, 64, (c, w, h) => { c.fillStyle = '#d8ae1c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#100e06'; c.lineWidth = 11; for (const y of [-32, 0, 32, 64]) { c.beginPath(); c.moveTo(-5, y + 5); c.lineTo(w / 2, y + 29); c.lineTo(w + 5, y + 5); c.stroke(); } dreck(c, w, h, 13, 0.36, 0.14); });
const boxMuster = () => leinwand(64, 64, (c, w, h) => { c.fillStyle = '#e8ece4'; c.fillRect(0, 0, w, h); dreck(c, w, h, 17, 0.3); c.fillStyle = '#12b52c'; c.fillRect(8, 8, 48, 48); c.fillStyle = '#04200a'; c.font = '400 44px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2 + 2); });
const mineMuster = () => leinwand(64, 64, (c, w, h) => { c.fillStyle = '#8d8d86'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a18'; for (let y = 0; y < 26; y += 7) c.fillRect(0, y, w, 3); c.fillStyle = '#ff4a14'; c.fillRect(0, 30, w, 16); c.fillStyle = '#ffd21e'; c.fillRect(0, 48, w, 16); c.fillStyle = '#120a06'; for (let x = 0; x < w; x += 16) c.fillRect(x, 30, 6, 34); dreck(c, w, h, 23, 0.3); });
const blechMuster = () => leinwand(64, 64, (c, w, h) => { const r = zufall(8); c.fillStyle = '#d9d9d2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const g = 170 + r() * 80 | 0; c.fillStyle = grau(g); c.fillRect(r() * 48 | 0, r() * 48 | 0, 8 + r() * 26, 6 + r() * 18); } c.fillStyle = '#3c3c38'; for (const y of [0, 22, 43]) c.fillRect(0, y, w, 2); for (const x of [0, 31]) c.fillRect(x, 0, 2, h); c.fillStyle = '#5a5a54'; for (let i = 0; i < 6; i++) c.fillRect(6 + i * 9, 32, 5, 7); dreck(c, w, h, 19, 0.36, 0.18, 0, 0, 3, 3); });
const plattform = (f, d) => leinwand(64, 64, (c, w, h) => { c.fillStyle = f; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 0; i < 4; i++) { c.fillRect(0, i * 16, w, 2); c.fillRect(i * 16, 0, 2, h); } dreck(c, w, h, d, 0.5); });

/* ---------- Stadt ---------- */
/* Turmwand: dunkle Platten, Rohre, vereinzelt Licht */
const turmMuster = () => leinwand(128, 256, (c, w, h) => { const r = zufall(51); c.fillStyle = '#1d2624'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { const g = 18 + r() * 26; c.fillStyle = `rgb(${g | 0},${g * 1.18 | 0},${g * 1.15 | 0})`; c.fillRect(x * w / 6 + 1, y * 16 + 1, w / 6 - 2, 14); if (r() < 0.13) { c.fillStyle = eins(r, ['#c8a03a', '#3f9a4c', '#9fb8ae']); c.fillRect(x * w / 6 + 5, y * 16 + 5, 6 + r() * 8, 4); } } for (const x of [10, 74, 100]) { const a = c.createLinearGradient(x, 0, x + 9, 0); a.addColorStop(0, '#07090a'); a.addColorStop(0.5, '#4b5654'); a.addColorStop(1, '#07090a'); c.fillStyle = a; c.fillRect(x, 0, 9, h); } dreck(c, w, h, 52, 0.45); });

/* Acht Leuchttafeln in einem Bild, je 128 × 256. Marken und Sprüche sind erfunden. */
const TAFELN = 8;
function tafelMuster() {
  return leinwand(512, 512, (c) => {
    const W = 128, H = 256, r = zufall(91), px = (n, f) => { const d = c.createImageData(W, H), q = rauschen(W, H, 100 + n, f[0], f[1], 4); return { d, q }; };
    const karte = (n, x0, y0, fx, stops) => { const { d, q } = px(n, fx); for (let i = 0; i < W * H; i++) { let t = clamp((q[i] - 0.5) * 2.6 + 0.5, 0, 1) * (stops.length - 1), k = Math.min(stops.length - 2, t | 0); t -= k; for (let j = 0; j < 3; j++) d.data[i * 4 + j] = lerp(stops[k][j], stops[k + 1][j], t); d.data[i * 4 + 3] = 255; } c.putImageData(d, x0, y0); };
    const text = (s, x, y, g, f, dreh = 0) => { c.save(); c.translate(x, y); c.rotate(dreh); c.fillStyle = f; c.font = `400 ${g}px Anton, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); };
    const rahmen = (x, y) => { c.strokeStyle = '#0a0c0b'; c.lineWidth = 8; c.strokeRect(x + 4, y + 4, W - 8, H - 8); c.strokeStyle = '#5b625e'; c.lineWidth = 2; c.strokeRect(x + 8, y + 8, W - 16, H - 16); }, bei = (x, y, f) => { c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.translate(x, y); f(); c.restore(); rahmen(x, y); };
    /* 0 Glut hinter Lamellen, 1 grüner Datenregen, 2 weißes Lichtfeld, 3 Fensterraster */
    karte(0, 0, 0, [3, 5], [[60, 8, 2], [210, 50, 6], [255, 140, 20], [255, 225, 90]]); bei(0, 0, () => { c.fillStyle = 'rgba(0,0,0,.4)'; for (let y = 0; y < H; y += 16) c.fillRect(0, y, W, 4); });
    karte(1, 128, 0, [8, 3], [[0, 14, 2], [4, 70, 12], [20, 160, 34], [140, 255, 120]]); bei(128, 0, () => { c.fillStyle = 'rgba(0,10,2,.55)'; for (let x = 0; x < W; x += 11) c.fillRect(x, 0, 3, H); c.fillStyle = '#c8ffb0'; for (let i = 0; i < 90; i++) c.fillRect((r() * 11 | 0) * 11 + 4, r() * H | 0, 5, 2 + r() * 9); });
    karte(2, 256, 0, [2, 4], [[150, 190, 176], [205, 236, 220], [238, 255, 246]]); bei(256, 0, () => { c.fillStyle = '#0b100e'; for (let i = 0; i < 26; i++) c.fillRect(96 + r() * 16, r() * H, 6 + r() * 14, 2 + r() * 6); c.fillRect(0, H * 0.72, W, 3); text('7', 52, 214, 60, '#0b100e'); });
    bei(384, 0, () => { c.fillStyle = '#0a0a05'; c.fillRect(0, 0, W, H); for (let y = 0; y < 10; y++) for (let x = 0; x < 4; x++) { const g = r(); c.fillStyle = g < 0.42 ? '#1c1804' : g < 0.62 ? '#8a6a10' : '#f2c226'; c.fillRect(10 + x * 28, 10 + y * 24, 24, 20); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(10 + x * 28, 10 + y * 24, 24, 5); } });
    /* 4 bis 7: Plakate */
    karte(4, 0, 256, [2, 3], [[120, 16, 2], [232, 70, 8], [255, 150, 24], [255, 200, 60]]); bei(0, 256, () => { c.strokeStyle = 'rgba(255,236,150,.6)'; c.lineWidth = 1.5; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(64, 30); c.lineTo(-20 + i * 21, 260); c.stroke(); } c.fillStyle = '#160703'; c.beginPath(); c.moveTo(64, 38); c.bezierCurveTo(92, 74, 90, 116, 84, 150); c.lineTo(104, 184); c.lineTo(24, 184); c.lineTo(44, 150); c.bezierCurveTo(38, 116, 36, 74, 64, 38); c.fill(); c.fillStyle = '#ffd75a'; c.beginPath(); c.arc(64, 98, 11, 0, 7); c.fill(); text('MEHR', 64, 204, 25, '#160703'); text('SCHUB', 64, 230, 31, '#160703'); });
    karte(5, 128, 256, [3, 3], [[36, 2, 2], [120, 8, 6], [206, 22, 12]]); bei(128, 256, () => { c.fillStyle = '#f1e2c4'; c.beginPath(); c.moveTo(8, 104); c.quadraticCurveTo(64, 36, 120, 104); c.quadraticCurveTo(64, 166, 8, 104); c.fill(); c.fillStyle = '#2f8d3a'; c.beginPath(); c.arc(64, 102, 29, 0, 7); c.fill(); c.fillStyle = '#050505'; c.beginPath(); c.arc(64, 102, 14, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(70, 90, 8, 8); c.strokeStyle = '#120202'; c.lineWidth = 7; c.beginPath(); c.moveTo(4, 88); c.quadraticCurveTo(64, 14, 124, 88); c.stroke(); text('NIE', 64, 188, 40, '#f1e2c4'); text('LANDEN', 64, 226, 32, '#f1e2c4'); });
    karte(6, 256, 256, [2, 2], [[4, 26, 10], [10, 78, 30], [52, 160, 60]]); bei(256, 256, () => { c.translate(64, 96); c.fillStyle = '#d7e64a'; for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.fillRect(-8, -52, 16, 22); } c.beginPath(); c.arc(0, 0, 41, 0, 7); c.fill(); c.fillStyle = '#062010'; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.fill(); c.translate(-64, -96); text('ROST IST', 64, 186, 30, '#e9ff8a'); text('RUHM', 64, 224, 44, '#e9ff8a'); });
    karte(7, 384, 256, [2, 4], [[14, 6, 44], [52, 24, 140], [120, 70, 236]]); bei(384, 256, () => { c.fillStyle = '#0a0418'; c.beginPath(); c.moveTo(34, 60); c.lineTo(94, 60); c.lineTo(114, 146); c.lineTo(14, 146); c.fill(); c.fillRect(50, 38, 28, 24); c.fillStyle = '#7a48f0'; c.fillRect(58, 45, 12, 17); text('60', 64, 112, 50, '#e6dcff'); text('LAST', 64, 180, 37, '#ffe14a', -0.07); text('AB!', 66, 222, 42, '#ffe14a', -0.07); });
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 512; y += 4) c.fillRect(0, y, 512, 1);
  });
}

/* ---------- Himmel ---------- */
const wolkenMuster = () => leinwand(256, 256, (c, w, h) => { const d = c.createImageData(w, h), a = rauschen(w, h, 61, 3, 6, 5), b = rauschen(w, h, 62, 2, 14, 3); for (let i = 0; i < w * h; i++) { const v = clamp(((a[i] * 0.72 + b[i] * 0.28) - 0.5) * 2.7 + 0.45, 0, 1) * 255; d.data.set([v, v, v, 255], i * 4); } c.putImageData(d, 0, 0); });
const gratMuster = () => leinwand(512, 64, (c, w, h) => { const a = rauschen(w, 1, 71, 12, 1, 5), b = rauschen(w, h, 72, 40, 6, 3), d = c.createImageData(w, h); for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const top = h * (0.95 - a[x] * 0.95), i = (y * w + x) * 4, v = clamp(0.25 + (b[y * w + x] - 0.4) * 2.4 + (y - top < 3 ? 0.4 : 0), 0, 1) * 255; d.data.set([v, v, v, y > top ? 255 : 0], i); } c.putImageData(d, 0, 0); });
const bodenMuster = () => leinwand(128, 128, (c, w, h) => { const r = zufall(81); c.fillStyle = '#020303'; c.fillRect(0, 0, w, h); c.fillStyle = '#0c1210'; for (let i = 0; i < 4; i++) { c.fillRect(i * 32, 0, 5, h); c.fillRect(0, i * 32, w, 5); } for (let i = 0; i < 70; i++) { c.fillStyle = eins(r, ['#b0801c', '#2f8f3a', '#8a9a90', '#a03a1a']); const a = (r() * 32 | 0) * 4, b = (r() * 4 | 0) * 32 + 1; r() < 0.5 ? c.fillRect(a, b, 2, 2) : c.fillRect(b, a, 2, 2); } });
/* Leuchtschrift für Start- und Zielbogen */
const schildMuster = t => leinwand(512, 64, (c, w, h) => { c.fillStyle = '#04080a'; c.fillRect(0, 0, w, h); c.font = '400 46px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#58ff5e'; for (const x of [0.17, 0.5, 0.83]) c.fillText(t, w * x, h / 2 + 3); c.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); c.fillStyle = '#d2a21e'; for (let x = 0; x < w; x += 24) { c.fillRect(x, 0, 12, 5); c.fillRect(x + 12, h - 5, 12, 5); } });

/* ---------- Menü ---------- */
/* Zerknülltes Flüssigmetall als Rahmen und Hintergrund */
function metallBild(w = 256, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h), a = rauschen(w, h, 121, 2, 4, 3), b = rauschen(w, h, 122, 5, 7, 3); for (let i = 0; i < w * h; i++) { const v = Math.pow(0.5 + 0.5 * Math.sin(a[i] * 34 + b[i] * 9), 1.7), g = 14 + v * 196; d.data.set([g * 0.97, g, g * 0.92, 255], i * 4); } x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.82); }
/* Dunkelgrüner Grund mit verblasster Konstruktionszeichnung */
function planBild(w = 420, h = 280) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e4e4e4'; x.lineWidth = 2;
  for (const [u, v, r] of [[92, 196, 46], [92, 196, 30], [330, 74, 60], [330, 74, 42], [330, 74, 12], [214, 214, 24]]) { x.beginPath(); x.arc(u, v, r, 0, 7); x.stroke(); } x.beginPath(); for (const [u, v] of [[20, 120], [130, 84], [214, 78], [286, 104], [392, 132], [300, 150], [206, 160], [96, 154], [20, 120]]) x.lineTo(u, v); x.stroke(); x.beginPath(); for (const [u, v] of [[130, 84], [150, 50], [206, 46], [214, 78], [206, 160], [286, 104]]) x.lineTo(u, v); x.stroke(); x.lineWidth = 1; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(330, 74); x.lineTo(330 + Math.cos(i * 0.5236) * 60, 74 + Math.sin(i * 0.5236) * 60); x.stroke(); }
  dreck(x, w, h, 131, 0.85, 0.5, 0, 0, 4, 4); const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < w * h; i++) { const v = p[i * 4] * (i % (w * 3) < w ? 0.7 : 1); p[i * 4] = v * 0.05; p[i * 4 + 1] = 4 + v * 0.36; p[i * 4 + 2] = v * 0.04; } x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.8);
}
