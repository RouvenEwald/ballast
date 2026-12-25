'use strict';
/* Die 3D-Welt: Rohr, Hafen, Fahrzeuge, Effekte. Alles wird hier aus Formen und gemalten Mustern gebaut. */

const FARBEN = { ich: '#ff4a2e', er: '#ffd02e', schub: '#35ffd0', gefahr: '#ff3b2f', weiss: '#f4f8f6', petrol: '#12515c' };
const LACKE = ['#1f7f8c', '#cf4630', '#c9d6d4', '#2c5584', '#d9b23c', '#4a9070', '#7f8f9c'];
const CON = ['#a63d2f', '#2f6f86', '#c08a2e', '#6b7f86', '#355a45', '#8b5a4a', '#c9d2d0', '#40506e'];
const AUF = 1.92;                              /* halber Öffnungswinkel des offenen Rohrs */

const col = h => new THREE.Color(h);
function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

function rohrMuster() {
  const r = zufall(7);
  return leinwand(1024, 1024, (c, w, h) => {
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, w, h);
    const nx = 8, ny = 4, pw = w / nx, ph = h / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const g = 178 + r() * 44 | 0; c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(i * pw, j * ph, pw, ph);
      if (r() < 0.22) { c.fillStyle = 'rgba(30,40,45,.28)'; c.fillRect(i * pw + 18, j * ph + 24, pw - 36, 46); for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(i * pw + 24 + k * (pw - 48) / 5, j * ph + 30, (pw - 48) / 5 - 6, 34); } }
      const a = c.createLinearGradient(0, j * ph, 0, j * ph + ph); a.addColorStop(0, 'rgba(0,0,0,.2)'); a.addColorStop(0.18, 'rgba(0,0,0,0)'); a.addColorStop(1, 'rgba(255,255,255,.08)'); c.fillStyle = a; c.fillRect(i * pw, j * ph, pw, ph);
    }
    c.fillStyle = 'rgba(8,20,24,.62)'; for (let i = 0; i <= nx; i++) c.fillRect(i * pw - 2.5, 0, 5, h); for (let j = 0; j <= ny; j++) c.fillRect(0, j * ph - 4, w, 8);
    c.fillStyle = 'rgba(8,20,24,.5)'; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(i * pw + 14 + k * (pw - 28) / 4, j * ph + 14, 3.2, 0, 7); c.fill(); }
    c.fillStyle = '#ffffff'; for (const x of [0.37, 0.63]) c.fillRect(w * x - 5, 0, 10, h); for (let j = 0; j < 4; j++) c.fillRect(w / 2 - 6, j * h / 4 + 30, 12, h / 8);
    /* Tiefgangsmarken wie am Schiffsrumpf */
    c.fillStyle = '#ffffff'; c.font = '800 74px Archivo, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [['4', 0.215], ['6', 0.13], ['8', 0.045]].forEach(([z, x]) => { for (const d of [1, -1]) { c.save(); c.translate(w * (d > 0 ? x : 1 - x), h * 0.64); c.fillText(z, 0, 0); c.restore(); c.fillRect(w * (d > 0 ? x : 1 - x) - 26, h * 0.64 + 48, 52, 8); } });
  });
}
const pfeile = () => leinwand(128, 128, (c, w, h) => { c.fillStyle = '#0c8f7c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7dffe6'; c.lineWidth = 20; for (const y of [-64, 0, 64, 128]) { c.beginPath(); c.moveTo(-10, y + 52); c.lineTo(w / 2, y); c.lineTo(w + 10, y + 52); c.stroke(); } });
const streifen = (a, b) => leinwand(128, 128, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; for (const x of [-128, 0, 128]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 64, h); c.lineTo(x + 192, 0); c.lineTo(x + 128, 0); c.fill(); } });
const container = () => leinwand(128, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.16)' : 'rgba(0,0,0,.02)'; c.fillRect(i * 8, 0, 8, h); } c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); });

/* Netz aus Vierecken sammeln */
class Netz {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  v(p, u, c) { this.p.push(p[0], p[1], p[2]); this.u.push(u[0], u[1]); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

/* Sechsflächner: vorn und hinten je Breite, Höhe, Mitte */
function keil(z0, w0, h0, y0, z1, w1, h1, y1, x = 0, x1 = x) {
  const g = new THREE.BufferGeometry(), P = [[x - w0, y0 - h0, z0], [x + w0, y0 - h0, z0], [x + w0, y0 + h0, z0], [x - w0, y0 + h0, z0], [x1 - w1, y1 - h1, z1], [x1 + w1, y1 - h1, z1], [x1 + w1, y1 + h1, z1], [x1 - w1, y1 + h1, z1]], F = [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]], a = [];
  for (const f of F) for (const k of [0, 1, 2, 0, 2, 3]) a.push(...P[f[k]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
}

function baueFahrzeug(typ, farbe) {
  const G = new THREE.Group(), L = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000', flatShading: true });
  const lack = L(farbe), hell = L('#eef3f1'), dunkel = L('#16262c'), glas = L('#0b2a36', '#0a3a48'), metall = L('#7d8b90'), rot = L('#e23a22'), glut = new THREE.MeshBasicMaterial({ color: '#9ffff0' });
  const add = (g, m, p) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); G.add(o); return o; };
  const duese = (x, y, z, r) => { const o = add(new THREE.CylinderGeometry(r, r * 0.8, 0.5, 10), dunkel, [x, y, z]); o.rotation.x = Math.PI / 2; const f = add(new THREE.CircleGeometry(r * 0.82, 12), glut, [x, y, z + 0.27]); const s = add(new THREE.ConeGeometry(r * 0.7, 1.7, 10, 1, true), new THREE.MeshBasicMaterial({ color: FARBEN.schub, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [x, y, z + 1.05]); s.rotation.x = Math.PI / 2; G.userData.duesen.push(s); return f; };
  const rakete = p => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.7, 8), hell), b = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 8), rot), f = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.06), rot); a.rotation.x = b.rotation.x = -Math.PI / 2; b.position.z = -1.1; f.position.z = 0.7; f.rotation.x = Math.PI / 2; g.add(a, b, f); g.position.set(...p); G.add(g); G.userData.ro.push(g); };
  const mine = p => { const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), dunkel); g.position.set(...p); const r = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), rot); g.add(r); G.add(g); G.userData.mi.push(g); };
  G.userData = { duesen: [], ro: [], mi: [], lack };
  if (typ === 'dachs') {
    add(keil(-2.5, 1.0, 0.28, -0.15, -1.1, 1.45, 0.6, 0.1), lack); add(keil(-1.1, 1.45, 0.6, 0.1, 1.8, 1.45, 0.72, 0.18), lack); add(keil(1.8, 1.45, 0.72, 0.18, 2.4, 1.1, 0.5, 0.14), dunkel);
    add(keil(-2.8, 1.25, 0.22, -0.3, -2.3, 1.35, 0.3, -0.25), hell);
    add(keil(-1.35, 0.62, 0.05, 0.72, -0.5, 0.75, 0.4, 0.98), glas); add(keil(-0.5, 0.75, 0.4, 0.98, 0.7, 0.8, 0.36, 0.95), hell);
    for (const d of [-1, 1]) { add(keil(-1.2, 0.3, 0.42, -0.1, 2.0, 0.34, 0.5, -0.05, d * 1.85), dunkel); add(keil(-1.9, 0.12, 0.2, -0.1, -1.2, 0.3, 0.42, -0.1, d * 1.75, d * 1.85), hell); add(new THREE.BoxGeometry(0.22, 0.9, 1.1), lack, [d * 0.95, 1.1, 1.5]); }
    for (const [x, y] of [[-1.85, 0.62], [1.85, 0.62], [-1.85, 1.05], [1.85, 1.05]]) rakete([x, y, 0]);
    for (const x of [-0.95, 0, 0.95]) mine([x, 0.45, 2.75]);
    duese(-0.72, 0.1, 2.5, 0.42); duese(0.72, 0.1, 2.5, 0.42);
  } else {
    add(keil(-3.3, 0.12, 0.06, -0.12, -0.6, 0.62, 0.3, 0.04), lack); add(keil(-0.6, 0.62, 0.3, 0.04, 1.7, 0.8, 0.36, 0.08), lack); add(keil(1.7, 0.8, 0.36, 0.08, 2.1, 0.55, 0.26, 0.08), dunkel);
    add(keil(-1.5, 0.2, 0.03, 0.24, -0.5, 0.36, 0.2, 0.46), glas); add(keil(-0.5, 0.36, 0.2, 0.46, 0.9, 0.24, 0.1, 0.44), glas);
    for (const d of [-1, 1]) { add(keil(-0.2, 0.1, 0.05, -0.02, 1.0, 0.45, 0.06, -0.08, d * 0.7, d * 1.25), hell); add(keil(-1.9, 0.05, 0.05, -0.2, -0.4, 0.2, 0.2, -0.15, d * 1.5), hell); add(keil(-0.4, 0.2, 0.2, -0.15, 1.9, 0.22, 0.24, -0.12, d * 1.5), lack); add(keil(0.7, 0.04, 0.1, 0.4, 2.0, 0.05, 0.42, 0.72, d * 0.6, d * 0.75), hell); }
    rakete([-1.02, 0.18, 0.3]); rakete([1.02, 0.18, 0.3]); mine([-0.45, 0.35, 2.15]); mine([0.45, 0.35, 2.15]);
    duese(0, 0.06, 2.1, 0.4);
  }
  return G;
}

class Funken {
  constructor(n) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.l = new Float32Array(n); this.m = new Float32Array(n).fill(1); this.w = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('farbe', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('gr', new THREE.BufferAttribute(this.s, 1));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 600 } }, vertexShader: 'attribute vec4 farbe;attribute float gr;uniform float h;varying vec4 f;void main(){f=farbe;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=gr*h/max(.5,-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec4 f;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(f.rgb,f.a*smoothstep(.5,.25,d));}' })); this.mesh.frustumCulled = false;
  }
  neu(p, v, farbe, gr, leben, wachs = 0) { const i = this.i = (this.i + 1) % this.n; this.p.set(p, i * 3); this.v.set(v, i * 3); this.c.set([farbe.r, farbe.g, farbe.b, 1], i * 4); this.s[i] = gr; this.l[i] = this.m[i] = leben; this.w[i] = wachs; }
  tick(dt) { for (let i = 0; i < this.n; i++) if (this.l[i] > 0) { this.l[i] -= dt; const k = Math.max(0, this.l[i] / this.m[i]); for (let j = 0; j < 3; j++) { this.p[i * 3 + j] += this.v[i * 3 + j] * dt; this.v[i * 3 + j] *= 1 - 1.6 * dt; } this.c[i * 4 + 3] = k; this.s[i] += this.w[i] * dt; if (k <= 0) this.s[i] = 0; } for (const a of ['position', 'farbe', 'gr']) this.g.attributes[a].needsUpdate = true; }
}

class Welt3D {
  constructor(cv) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(66, 1, 0.3, 1500); this.T = { rohr: rohrMuster(), pfeil: pfeile(), tor: streifen('#f4f8f6', '#e23a22'), poller: streifen('#ffd02e', '#1a2a30'), con: container() };
    this.T.rohr.anisotropy = this.T.pfeil.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); this.zeit = 0; this.kick = 0; this.wackel = 0; this.camTh = 0; this.dachz = 0; this.scene = null; this.groesse();
  }
  groesse() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.dpr || 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.fu) this.fu.mesh.material.uniforms.h.value = h * this.r.getPixelRatio() * 0.8; }
  leer() { if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && !Object.values(this.T).includes(m.map)) m.map.dispose(); m.dispose(); }); }); }

  baue(rn, eigen) {
    this.leer(); const S = this.scene = new THREE.Scene(), tr = rn.tr, li = this.li = LICHT[rn.plan.licht % LICHT.length], r = zufall(rn.plan.seed ^ 77), nacht = li.hell < 0.9; this.rn = rn; this.eigen = eigen;
    S.fog = new THREE.Fog(li.mitte, 40, li.dunst); S.background = col(li.mitte);
    this.hemi = new THREE.HemisphereLight(col(li.mitte).lerp(col('#ffffff'), 0.55), col(li.boden).lerp(col('#ffffff'), 0.35), li.hell * 1.75); S.add(this.hemi); const so = new THREE.DirectionalLight(col(li.sonne).lerp(col('#ffffff'), 0.35), li.hell * 1.9); so.position.set(0.5, 1, 0.35); S.add(so);
    /* Himmel */
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: col(li.oben) }, b: { value: col(li.mitte) }, c: { value: col(li.sonne) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 a,b,c;void main(){float y=max(0.,d.y);vec3 f=mix(b,a,pow(smoothstep(0.,.75,y),.7));float s=max(0.,dot(normalize(d),normalize(vec3(.5,.22,.35))));f=mix(f,c,pow(s,220.)*.95+pow(s,9.)*.35);gl_FragColor=vec4(f,1.);\n#include <colorspace_fragment>\n}' })); this.himmel.renderOrder = -1; S.add(this.himmel);
    const see = new THREE.Mesh(new THREE.CircleGeometry(1300, 40), new THREE.MeshLambertMaterial({ color: li.boden })); see.rotation.x = -Math.PI / 2; see.position.y = -16; S.add(see); this.see = see;

    this.rohr(S, tr, r, nacht); this.hafen(S, tr, r, nacht); this.dinge(S, tr);
    /* Fahrzeuge */
    this.fz = rn.cars.map((c, i) => { const g = baueFahrzeug(c.typ, i === eigen ? FARBEN.ich : FARBEN.er); S.add(g); const sch = new THREE.Mesh(new THREE.CircleGeometry(2.2, 18), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.38, depthWrite: false })); S.add(sch); g.userData.schatten = sch; return g; });
    this.fu = new Funken(420); S.add(this.fu.mesh); this.fu.mesh.material.uniforms.h.value = this.h * this.r.getPixelRatio() * 0.8;
    this.strahl = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData.l = 0; S.add(m); this.strahl.push(m); } this.si = 0;
    this.raM = new Map(); this.miM = new Map();
    /* Fahrtwind */
    const w = this.wind = { n: 70, p: new Float32Array(70 * 6), z: [] }; for (let i = 0; i < w.n; i++) w.z.push([Math.random() * 6.283, 3 + Math.random() * 5, -Math.random() * 90]);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(w.p, 3)); w.m = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, fog: false })); w.m.frustumCulled = false; this.cam.add(w.m); S.add(this.cam);
    this.camTh = rn.cars[Math.max(0, eigen)].th * 0.6; this.kick = 0; this.wackel = 0; this.dachz = 0; this.nah = 0;
  }

  rohr(S, tr, r, nacht) {
    const n = tr.n, R = PHY.R, seg = 16, lack = new Array(n); let i = 0, vor = -1;
    while (i < n) { const l = 34 + r() * 50 | 0; let k; do k = r() * LACKE.length | 0; while (k === vor); vor = k; for (let j = 0; j < l && i < n; j++, i++) lack[i] = j < 2 ? '#ffffff' : LACKE[k]; }
    const farbe = lack.map((h, i) => { const c = col(h), in_ = tr.innen(i * tr.ds); return c.multiplyScalar(in_ ? (nacht ? 0.62 : 0.5) : 1); });
    const mat = new THREE.MeshLambertMaterial({ map: this.T.rohr, vertexColors: true, side: THREE.DoubleSide, emissive: nacht ? '#0a1a1e' : '#000' }), chunk = 24;
    /* Weiße Markierungen im Muster bleiben weiß, nur der Lack nimmt die Abschnittsfarbe an */
    mat.onBeforeCompile = o => { o.fragmentShader = o.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(vColor*1.25,vec3(1.),smoothstep(.72,.9,diffuseColor.r));'); };
    const punkt = (i, th, rad) => { const C = tr.C[i], Q = tr.Q[i], U = tr.U[i], a = Math.sin(th) * rad, b = -Math.cos(th) * rad; return [C[0] + Q[0] * a + U[0] * b, C[1] + Q[1] * a + U[1] * b, C[2] + Q[2] * a + U[2] * b]; };
    const rm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), rot = col('#e23a22'), ws = col('#f4f8f6');
    for (let a = 0; a < n; a += chunk) {
      const N = new Netz(), K = new Netz(), e = Math.min(n, a + chunk);
      for (let i = a; i <= e; i++) {
        const j = i % n, c = farbe[Math.min(i, e - 1) % n], v = i * tr.ds / 32, innen = tr.innen((i - 0.5) * tr.ds) && i > a;
        for (let k = 0; k <= seg; k++) { const th = -AUF + 2 * AUF * k / seg; N.v(punkt(j, th, R), [k / seg, v], c); if (i > a && k) { const q = i - a, w = seg + 1; N.q((q - 1) * w + k - 1, (q - 1) * w + k, q * w + k, q * w + k - 1); } }
        const rc = (i >> 1) % 2 ? rot : ws; for (const d of [-1, 1]) { K.v(punkt(j, d * AUF, R - 0.15), [0, 0], rc); K.v(punkt(j, d * (AUF + 0.05), R + 0.9), [0, 0], rc); } if (i > a) { const q = (i - a) * 4; for (const o of [0, 2]) K.q(q - 4 + o, q - 3 + o, q + 1 + o, q + o); }
      }
      S.add(new THREE.Mesh(N.geo(), mat), new THREE.Mesh(K.geo(), rm));
    }
    /* Deckel der geschlossenen Rohre, Leuchtringe, Portale */
    const lampe = new THREE.MeshBasicMaterial({ color: '#c9fff4', fog: true }), portal = new THREE.MeshLambertMaterial({ map: this.T.poller, side: THREE.DoubleSide, emissive: '#2a2205' });
    for (const d of tr.dach) {
      const a = Math.round(d.a / tr.ds), b = Math.round(d.b / tr.ds), N = new Netz(), sg = 10;
      for (let i = a; i <= b; i++) for (let k = 0; k <= sg; k++) { const th = AUF + (2 * Math.PI - 2 * AUF) * k / sg; N.v(punkt(i % n, th, R), [k / sg, i * tr.ds / 32], farbe[i % n]); if (i > a && k) { const q = i - a, w = sg + 1; N.q((q - 1) * w + k - 1, (q - 1) * w + k, q * w + k, q * w + k - 1); } }
      S.add(new THREE.Mesh(N.geo(), mat));
      const ringe = new Netz(), w1 = col('#fff'); for (let i = a + 2; i < b; i += 6) for (let k = 0; k < 28; k++) { const t0 = k / 28 * 6.2832, t1 = (k + 1) / 28 * 6.2832, i2 = (i + 0.12), f0 = tr.frame(i * tr.ds), f1 = tr.frame((i + 0.13) * tr.ds), P = (f, t) => { const x = Math.sin(t) * (R - 0.12), y = -Math.cos(t) * (R - 0.12); return [0, 1, 2].map(j => f.C[j] + f.Q[j] * x + f.U[j] * y); }; const q = [P(f0, t0), P(f0, t1), P(f1, t1), P(f1, t0)].map(p => ringe.v(p, [0, 0], w1)); ringe.q(...q); }
      const rg = new THREE.Mesh(ringe.geo(), lampe); rg.material.side = THREE.DoubleSide; S.add(rg);
      for (const s of [d.a, d.b]) { const m = new THREE.Mesh(new THREE.TorusGeometry(R + 0.5, 0.95, 6, 40), portal); m.material.map.repeat.set(1, 1); this.stelle(m, tr, s, Math.PI, 0); S.add(m); }
    }
    /* Startlinie */
    const st = new Netz(), sw = col('#10252b'); for (let k = 0; k < 24; k++) for (let j = 0; j < 3; j++) { const t0 = -AUF + 2 * AUF * k / 24, t1 = t0 + 2 * AUF / 24, s0 = j * 1.6, q = [[s0, t0], [s0, t1], [s0 + 1.6, t1], [s0 + 1.6, t0]].map(([s, t]) => st.v(tr.pos(s, t, R - 0.06), [0, 0], (k + j) % 2 ? sw : ws)); st.q(...q); }
    S.add(new THREE.Mesh(st.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    this.bogen(S, tr, 1.6, '#ffffff', leinwand(1024, 96, (c, w, h) => { c.fillStyle = '#e23a22'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 78px Archivo, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [0.18, 0.5, 0.82]) c.fillText('BALLAST', w * x, h / 2 + 5); }));
  }
  bogen(S, tr, s, farbe, tex) {
    const N = new Netz(), w = col('#fff'), R = PHY.R, a0 = AUF, a1 = 2 * Math.PI - AUF, m = 20; for (let k = 0; k <= m; k++) { const t = lerp(a0, a1, k / m); for (const [r, v] of [[R + 0.2, 0], [R + 2.3, 1]]) N.v(tr.pos(s, t, r), [1 - k / m, v], w); if (k) { const q = k * 2; N.q(q - 2, q, q + 1, q - 1); } }
    const o = new THREE.Mesh(N.geo(), new THREE.MeshBasicMaterial({ map: tex, color: farbe, side: THREE.DoubleSide })); S.add(o); return o;
  }

  hafen(S, tr, r, nacht) {
    const M = new THREE.Matrix4(), frei = (x, z, d) => { for (let i = 0; i < tr.n; i += 4) if (Math.hypot(tr.C[i][0] - x, tr.C[i][2] - z) < d) return false; return true; };
    /* Stützen */
    const ps = []; for (let i = 6; i < tr.n; i += 15) ps.push(i); const pf = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1, 2.6), new THREE.MeshLambertMaterial({ color: '#5c6d72' }), ps.length);
    ps.forEach((i, k) => { const y1 = tr.C[i][1] - 11.2, y0 = -16; M.makeScale(1, y1 - y0, 1).setPosition(tr.C[i][0], (y0 + y1) / 2, tr.C[i][2]); pf.setMatrixAt(k, M); }); pf.frustumCulled = false; S.add(pf);
    /* Containerstapel */
    const L = []; for (let c = 0; c < 900 && L.length < 620; c++) {
      const i = r() * tr.n | 0, d = 32 + r() * r() * 190, a = r() * 6.283, x = tr.C[i][0] + Math.cos(a) * d, z = tr.C[i][2] + Math.sin(a) * d; if (!frei(x, z, 27)) continue;
      const hoch = 2 + r() * 9 | 0, dr = r() < 0.7 ? 0 : Math.PI / 2; for (let h = 0; h < hoch; h++) L.push([x + (r() - 0.5) * 0.8, -13.4 + h * 5.2, z + (r() - 0.5) * 0.8, dr, CON[r() * CON.length | 0]]);
    }
    const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(15, 5.1, 5.4), new THREE.MeshLambertMaterial({ map: this.T.con }), L.length); L.forEach((q, k) => { M.makeRotationY(q[3]).setPosition(q[0], q[1], q[2]); cm.setMatrixAt(k, M); cm.setColorAt(k, col(q[4])); }); cm.frustumCulled = false; S.add(cm);
    /* Kräne */
    const K = new THREE.MeshLambertMaterial({ color: nacht ? '#3a5a64' : '#b8452f' }), kr = []; for (let c = 0; c < 200 && kr.length < 9; c++) { const a = r() * 6.283, d = 120 + r() * 420, x = Math.cos(a) * d, z = Math.sin(a) * d; if (frei(x, z, 62) && kr.every(k => Math.hypot(k[0] - x, k[1] - z) > 110)) kr.push([x, z, r() * 6.283]); }
    const T = [[-14, 40, -9, 3, 112, 3], [14, 40, -9, 3, 112, 3], [-14, 40, 9, 3, 112, 3], [14, 40, 9, 3, 112, 3], [0, 97, 0, 34, 4, 24], [0, 60, -9, 30, 2.4, 2], [0, 60, 9, 30, 2.4, 2], [0, 101, 34, 5, 4, 110], [0, 118, 0, 3, 38, 3], [0, 108, -14, 10, 8, 12]];
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), K, kr.length * T.length), A = new THREE.Matrix4(), B = new THREE.Matrix4(); let q = 0; for (const [x, z, w] of kr) { A.makeRotationY(w).setPosition(x, 0, z); for (const t of T) { B.makeScale(t[3], t[4], t[5]).setPosition(t[0], t[1], t[2]); im.setMatrixAt(q++, M.multiplyMatrices(A, B)); } } im.frustumCulled = false; S.add(im);
    if (nacht) { const N = 260, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = r() * 6.283, d = 100 + r() * 700; p.set([Math.cos(a) * d, -10 + r() * 60, Math.sin(a) * d], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); S.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffe2a0', size: 3.2 }))); }
  }

  dinge(S, tr) {
    const R = PHY.R, w = col('#fff');
    /* Schubplatten */
    const N = new Netz(); for (const o of tr.schub) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const f = (a, b) => N.v(tr.pos(o.s + a * 3, o.th - 0.26 + b * 0.13, R - 0.12), [b / 4, a / 2], w); N.q(f(i, k), f(i, k + 1), f(i + 1, k + 1), f(i + 1, k)); }
    S.add(new THREE.Mesh(N.geo(), new THREE.MeshBasicMaterial({ map: this.T.pfeil, side: THREE.DoubleSide })));
    /* Poller */
    const pm = this.po = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 1.15, 4.4, 10), new THREE.MeshLambertMaterial({ map: this.T.poller, emissive: '#3a2c04' }), Math.max(1, tr.poller.length)), D = new THREE.Object3D(); pm.frustumCulled = false; if (!tr.poller.length) pm.count = 0;
    tr.poller.forEach((o, i) => { this.stelle(D, tr, o.s, o.th, R - 2.1); D.updateMatrix(); pm.setMatrixAt(i, D.matrix); }); S.add(pm);
    /* Tore */
    this.tore = tr.tore.map(o => {
      const K = 12, g = new THREE.BufferGeometry(), n = 2 * (K + 1) * 2, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (let b = 0; b < 2; b++) for (let k = 0; k < K; k++) { const a = b * (K + 1) * 2 + k * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1); } g.setIndex(ix);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.T.tor, side: THREE.DoubleSide, fog: true })); m.frustumCulled = false; S.add(m);
      const kn = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: FARBEN.gefahr, side: THREE.DoubleSide })); kn.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3)); kn.geometry.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]); kn.frustumCulled = false; S.add(kn);
      const bo = this.bogen(S, tr, o.s, FARBEN.schub, null); return { o, m, kn, bo, K, a: -1 };
    });
  }
  /* Objekt auf die Rohrwand setzen: y zeigt nach innen, -z in Fahrtrichtung */
  stelle(ob, tr, s, th, rad, gier = 0, roll = 0) {
    const f = tr.frame(s), si = Math.sin(th), co = Math.cos(th), N = [0, 1, 2].map(j => -f.Q[j] * si + f.U[j] * co), X = [0, 1, 2].map(j => f.Q[j] * co + f.U[j] * si), P = [0, 1, 2].map(j => f.C[j] - N[j] * rad);
    this._m = this._m || new THREE.Matrix4(); this._m.set(X[0], N[0], -f.T[0], 0, X[1], N[1], -f.T[1], 0, X[2], N[2], -f.T[2], 0, 0, 0, 0, 1); ob.quaternion.setFromRotationMatrix(this._m); if (gier) ob.rotateY(gier); if (roll) ob.rotateZ(roll); ob.position.set(...P); return { N, X, P, T: f.T };
  }

  tor(q, t) {
    const a = torAuf(q.o, t); const rot = a < 1 && !(a > 0 && torAuf(q.o, t + 0.05) > a); q.bo.material.color.set(a >= 1 ? FARBEN.schub : rot ? FARBEN.gefahr : '#ffd02e');
    if (a === q.a) return; q.a = a; const w = TORWEIT * a, tr = this.rn.tr, p = q.m.geometry.attributes.position, u = q.m.geometry.attributes.uv, kp = q.kn.geometry.attributes.position, R = PHY.R, f = tr.frame(q.o.s), P = (th, r) => { const x = Math.sin(th) * r, y = -Math.cos(th) * r; return [0, 1, 2].map(j => f.C[j] + f.Q[j] * x + f.U[j] * y); };
    for (let b = 0; b < 2; b++) {
      const d = b ? 1 : -1, von = clamp(q.o.th + d * w, -AUF, AUF), bis = d * AUF, i0 = b * (q.K + 1) * 2;
      for (let k = 0; k <= q.K; k++) { const th = lerp(von, bis, k / q.K), l = Math.abs(th - von) * R / 5; p.setXYZ(i0 + k * 2, ...P(th, R - 0.05)); p.setXYZ(i0 + k * 2 + 1, ...P(th, R - 5.4)); u.setXY(i0 + k * 2, d * l, 0); u.setXY(i0 + k * 2 + 1, d * l, 1); }
      const zu = Math.abs(bis - von) < 0.02 ? 0 : 0.07; [[von, 0], [von - d * 0 + d * zu, 0], [von, 1], [von + d * zu, 1]].forEach(([th, r], k) => kp.setXYZ(b * 4 + k, ...P(th, r ? R - 5.5 : R)));
    }
    p.needsUpdate = u.needsUpdate = kp.needsUpdate = true;
  }

  /* Effekte */
  spritz(s, th, n, farbe, v, gr, leben, wachs = 0, rad = PHY.R - 1.2, mit = 0) { const f = this.rn.tr.frame(s), p = this.rn.tr.pos(s, th, rad), c = col(farbe); for (let i = 0; i < n; i++) this.fu.neu(p, [0, 1, 2].map(j => (Math.random() - 0.5) * 2 * v + f.T[j] * mit), c, gr * (0.5 + Math.random()), leben * (0.5 + Math.random() * 0.7), wachs); }
  knall(s, th, mit = 0) { this.spritz(s, th, 16, '#ffb03a', 17, 1.3, 0.55, 2, undefined, mit); this.spritz(s, th, 10, '#fff2c8', 26, 0.7, 0.35, 0, undefined, mit); this.spritz(s, th, 9, '#46545a', 8, 1.8, 1.1, 3.4, undefined, mit * 0.6); }
  laser(c, g) { const m = this.strahl[this.si = (this.si + 1) % this.strahl.length], tr = this.rn.tr, s = this.rn.s(c), len = Math.min(g, 60), a = tr.pos(s + 3, c.th, PHY.R - 1.25), b = tr.pos(s + 3 + len, c.th, PHY.R - 1.25), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); m.position.copy(A).add(B).multiplyScalar(0.5); m.lookAt(B); m.scale.set(1, 1, A.distanceTo(B)); m.material.color.set(c.i === this.eigen ? '#ff9a80' : '#ffe680'); m.visible = true; m.userData.l = 0.07; if (g < WAFFEN.laser.weit) this.spritz(s + g, c.th, 2, '#fff3b0', 9, 0.4, 0.25, 0, undefined, c.v / 3.6); }
  rueck(n) { this.wackel = Math.max(this.wackel, n); }

  zeig(dt, wer, art) {
    const rn = this.rn, tr = rn.tr, t = rn.t; this.zeit += dt; const c = rn.cars[wer], s = rn.s(c), ms = c.v / 3.6;
    this.T.pfeil.offset.y = this.zeit * -1.8 % 1; for (const q of this.tore) this.tor(q, t);
    /* Fahrzeuge */
    rn.cars.forEach((a, i) => {
      const g = this.fz[i], u = g.userData, sa = rn.s(a), hoch = Math.sin(this.zeit * 5 + i * 2) * 0.08, kipp = -clamp(a.om * 0.16, -0.45, 0.45); const w = a.wrack > 0;
      this.stelle(g, tr, sa, a.th, PHY.R - PHY.H - hoch, -a.om * 0.07, kipp + (w ? Math.sin(this.zeit * 9) * 0.5 : 0)); g.visible = !(a.geist > 0 && !w && a.geist * 12 % 2 > 1.2);
      this.stelle(u.schatten, tr, sa, a.th, PHY.R - 0.1); u.schatten.rotateX(-Math.PI / 2); u.schatten.scale.set(0.8, 1.35, 1);
      u.ro.forEach((o, k) => { o.visible = k < a.ro; }); u.mi.forEach((o, k) => { o.visible = k < a.mi; });
      const kraft = w ? 0 : clamp(a.v / 380, 0.15, 1) + (a.schubT > 0 ? 0.9 : 0); u.duesen.forEach(d => { d.scale.set(1, kraft * (0.85 + Math.random() * 0.3), 1); d.position.z = d.userData.z ?? (d.userData.z = d.position.z); });
      u.lack.emissive.set(a.stoss > 0.55 ? '#ffffff' : '#000000'); u.lack.emissiveIntensity = 0.6;
      if (w && Math.random() < dt * 40) this.spritz(sa, a.th, 1, Math.random() < 0.5 ? '#ff8a2a' : '#3c484c', 4, 1.2, 0.9, 3); else if (a.hp < a.spec.hp * 0.35 && Math.random() < dt * 16) this.spritz(sa - 2, a.th, 1, '#3c484c', 2, 0.8, 0.7, 2.4, undefined, a.v / 5);
      if (a.schubT > 0 && Math.random() < dt * 50) this.spritz(sa - 3, a.th, 1, FARBEN.schub, 5, 0.6, 0.35, 0, undefined, a.v / 6);
    });
    /* Geschosse */
    const da = new Set(); for (const r of rn.ra) { da.add(r.id); let g = this.raM.get(r.id); if (!g) { g = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 8), new THREE.MeshLambertMaterial({ color: '#fff' })), b = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 8), new THREE.MeshLambertMaterial({ color: '#e23a22' })); a.rotation.x = b.rotation.x = -Math.PI / 2; b.position.z = -1.6; g.add(a, b); this.scene.add(g); this.raM.set(r.id, g); } this.stelle(g, tr, tr.mod(r.d), r.th, PHY.R - 1.3); this.spritz(tr.mod(r.d) - 1.5, r.th, 1, '#ffc46b', 1.5, 1.0, 0.4, 1.8, PHY.R - 1.3); }
    for (const [k, g] of this.raM) if (!da.has(k)) { this.scene.remove(g); this.raM.delete(k); }
    const dm = new Set(); for (const m of rn.mn) { dm.add(m.id); let g = this.miM.get(m.id); if (!g) { g = new THREE.Group(); const k = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 0), new THREE.MeshLambertMaterial({ color: '#1c2b31', flatShading: true })); g.add(k); for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22 + x * 2.6, 0.22 + y * 2.6, 0.22 + z * 2.6), new THREE.MeshLambertMaterial({ color: '#8b979b' })); g.add(b); } const l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b2f' })); l.position.y = 1.25; g.add(l); g.userData.l = l; this.scene.add(g); this.miM.set(m.id, g); } this.stelle(g, tr, m.s, m.th, PHY.R - 1.4, this.zeit * 1.5); g.userData.l.scale.setScalar(this.zeit * 3 % 1 < 0.5 ? 1.5 : 0.6); }
    for (const [k, g] of this.miM) if (!dm.has(k)) { this.scene.remove(g); this.miM.delete(k); }
    for (const m of this.strahl) if (m.visible && (m.userData.l -= dt) <= 0) m.visible = false;
    this.fu.tick(dt);

    /* Kamera */
    const cam = this.cam, port = this.w < this.h; let fov;
    if (art === 'titel') {
      if (port) cam.setViewOffset(this.w, this.h, 0, this.h * 0.2, this.w, this.h); else cam.setViewOffset(this.w, this.h, -this.w * 0.21, 0, this.w, this.h); /* neben der Tafel zeigen */
      const a = this.zeit * 0.13, f = tr.frame(s + 12), P = [0, 1, 2].map(j => f.C[j] + f.Q[j] * Math.sin(a) * 9 + f.U[j] * (3.5 + Math.cos(a) * 2) + f.T[j] * 9), z = tr.pos(s - 4, c.th * 0.5, PHY.R - 3); cam.up.set(...f.U); cam.position.set(...P); cam.lookAt(...z); fov = port ? 74 : 56;
    } else {
      if (cam.view) cam.clearViewOffset();
      this.dachz += ((tr.rand(s + 12) > PHY.rand + 0.01 ? 1 : 0) - this.dachz) * Math.min(1, dt * 3); const ziel = c.th * lerp(0.62, 0.9, this.dachz);
      this.camTh = wrap(this.camTh + wrap(ziel - this.camTh) * Math.min(1, dt * 7)); const ab = (port ? 13 : 9.5) + clamp((c.v - 300) / 200, 0, 1) * 2.2, f = tr.frame(s - ab), g = tr.frame(s + 20), th = this.camTh, si = Math.sin(th), co = Math.cos(th), hoch = port ? 6.2 : 4.9;
      const N = f => [0, 1, 2].map(j => -f.Q[j] * si + f.U[j] * co), n0 = N(f), n1 = N(g), rad = PHY.R - hoch, W = this.wackel * 0.5; const P = [0, 1, 2].map(j => f.C[j] - n0[j] * rad + (Math.random() - 0.5) * W), Z = [0, 1, 2].map(j => g.C[j] - n1[j] * (PHY.R - (port ? 1.2 : 0.4)));
      cam.up.set(...n0); cam.position.set(...P); cam.lookAt(...Z); this.kick += (clamp((c.v - 280) / 230, 0, 1) * 15 - this.kick) * Math.min(1, dt * 5); fov = (port ? 78 : 64) + this.kick; this.wackel = Math.max(0, this.wackel - dt * 2.6);
    }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.himmel.position.copy(cam.position); this.see.position.x = cam.position.x; this.see.position.z = cam.position.z;
    const w = this.wind, st = art === 'titel' ? 0 : clamp((c.v - 330) / 200, 0, 1); w.m.material.opacity = st * 0.5; w.m.visible = st > 0.02;
    if (w.m.visible) { const len = 2 + ms * 0.05; w.z.forEach((q, i) => { q[2] += ms * dt * 1.2; if (q[2] > -2) { q[2] -= 90; q[0] = Math.random() * 6.283; } const x = Math.cos(q[0]) * q[1], y = Math.sin(q[0]) * q[1]; w.p.set([x, y, q[2], x, y, q[2] - len], i * 6); }); w.m.geometry.attributes.position.needsUpdate = true; }
    this.r.render(this.scene, cam);
  }
  pollerWeg(o) { const i = this.rn.tr.poller.indexOf(o); if (i >= 0) { this.po.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.po.instanceMatrix.needsUpdate = true; } }

  /* Bild eines Fahrzeugs für die Auswahl */
  bild(typ, farbe) {
    const S = new THREE.Scene(), g = baueFahrzeug(typ, farbe), k = new THREE.PerspectiveCamera(24, 2, 0.1, 100), rt = new THREE.WebGLRenderTarget(560, 280, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace; g.userData.duesen.forEach(d => { d.scale.y = 0.5; }); S.add(g, new THREE.HemisphereLight('#ffffff', '#4a6a74', 2.4)); const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-2, 4, -3); S.add(l); k.position.set(-7.5, 5.2, -9.5); k.lookAt(0, 0.1, 0);
    const r = this.r, bg = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(S, k); const b = new Uint8Array(560 * 280 * 4); r.readRenderTargetPixels(rt, 0, 0, 560, 280, b); r.setRenderTarget(null); r.setClearColor(bg, al); rt.dispose();
    const c = document.createElement('canvas'); c.width = 560; c.height = 280; const x = c.getContext('2d'), d = x.createImageData(560, 280); for (let y = 0; y < 280; y++) d.data.set(b.subarray((279 - y) * 2240, (280 - y) * 2240), y * 2240); x.putImageData(d, 0, 0); return c.toDataURL();
  }
}
