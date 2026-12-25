'use strict';
/* Die 3D-Welt: Röhre, Stadt, Fahrzeuge, Effekte. Formen entstehen hier, die Texturen in muster.js. */

const FARBEN = { ich: '#f4c81a', er: '#18c8dc', schub: '#4dffe6', gefahr: '#ff3b2f', weiss: '#f4f8f6' };
const AUF = 1.6;                              /* halber Öffnungswinkel des offenen Rohrs */
const RASTER = { grob: 230, retro: 350, fein: 0 };   /* Bildzeilen auf der kurzen Seite, 0 = volle Auflösung */
let BLECH = null; const blech = () => BLECH || (BLECH = blechMuster());

/* Netz aus Vierecken sammeln */
class Netz {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; this.b = 0; }
  v(p, u, c) { this.p.push(p[0], p[1], p[2]); this.u.push(u[0], u[1]); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

/* Sechsflächner: vorn und hinten je Breite, Höhe, Mitte */
function keil(z0, w0, h0, y0, z1, w1, h1, y1, x = 0, x1 = x) {
  const g = new THREE.BufferGeometry(), P = [[x - w0, y0 - h0, z0], [x + w0, y0 - h0, z0], [x + w0, y0 + h0, z0], [x - w0, y0 + h0, z0], [x1 - w1, y1 - h1, z1], [x1 + w1, y1 - h1, z1], [x1 + w1, y1 + h1, z1], [x1 - w1, y1 + h1, z1]], F = [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]], a = [];
  for (const f of F) for (const k of [0, 1, 2, 0, 2, 3]) a.push(...P[f[k]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); const n = g.attributes.normal, uv = []; for (let i = 0; i < a.length / 3; i++) { const X = Math.abs(n.getX(i)), Y = Math.abs(n.getY(i)), Z = Math.abs(n.getZ(i)), [x, y, z] = [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; uv.push(...(Y >= X && Y >= Z ? [x, z] : X >= Z ? [z, y] : [x, y]).map(q => q * 0.42)); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

let MINE_TEX = null;
const LM = (c, e, map) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000', flatShading: true, map: map || null });
const SPITZE = { gerade: '#e23a22', zickzack: '#46d17a', sucher: '#ffd02e' }, SCHWEIF = { gerade: '#ffc46b', zickzack: '#7dffab', sucher: '#ffe98a' };

function geschoss(art, k = 1) {               /* Rakete, zeigt nach -z; die Farbe verrät den Typ */
  const g = new THREE.Group(), f = SPITZE[art], add = (geo, m, z, rx = -Math.PI / 2) => { const o = new THREE.Mesh(geo, m); o.rotation.x = rx; o.position.z = z; g.add(o); return o; };
  if (art === 'zickzack') { for (let i = 0; i < 4; i++) add(new THREE.IcosahedronGeometry(0.27 - i * 0.035, 0), LM(i % 2 ? '#1f6b3d' : f), -0.7 + i * 0.45, 0); }
  else { const d = art === 'sucher'; add(new THREE.CylinderGeometry(0.17, 0.17, d ? 1.35 : 1.7, 8), LM('#eef3f1'), 0); add(new THREE.ConeGeometry(d ? 0.23 : 0.17, 0.5, 8), LM(f), d ? -0.9 : -1.1); const q = add(new THREE.BoxGeometry(0.75, 0.3, 0.06), LM(f), 0.65); q.rotation.x = Math.PI / 2; }
  g.scale.setScalar(k); return g;
}
/* Mine: zwei Pyramiden Boden an Boden, mit leuchtenden Kanten */
function mine(k = 1) { const g = new THREE.Group(), o = new THREE.OctahedronGeometry(1.2, 0); o.scale(1, 1.4, 1); g.add(new THREE.Mesh(o, LM('#ffffff', '#ff2a10', MINE_TEX)), new THREE.LineSegments(new THREE.EdgesGeometry(o), new THREE.LineBasicMaterial({ color: '#ff5a2a' }))); g.scale.setScalar(k); g.userData.m = g.children[0].material; return g; }

function baueFahrzeug(typ, farbe, up = {}) {
  const G = new THREE.Group(), sp = FAHRZEUGE[typ], lack = LM(farbe, 0, blech()), hell = LM('#a4a69e', 0, blech()), dunkel = LM('#34383a', 0, blech()), glas = LM('#0a1410', '#04200c'), stahl = LM('#74787a', 0, blech()), glut = new THREE.MeshBasicMaterial({ color: '#ffb45a' });
  const add = (g, m, p) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); G.add(o); return o; };
  const duese = (x, y, z, r) => { const o = add(new THREE.CylinderGeometry(r, r * 0.8, 0.5, 10), dunkel, [x, y, z]); o.rotation.x = Math.PI / 2; add(new THREE.CircleGeometry(r * 0.82, 12), glut, [x, y, z + 0.27]); const s = add(new THREE.ConeGeometry(r * 0.7, 1.7, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff7a28', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [x, y, z + 1.05]); s.rotation.x = Math.PI / 2; G.userData.duesen.push(s); };
  const stachel = (x, y, z, nx, ny, nz, l = 0.9) => { const o = add(new THREE.ConeGeometry(0.13, l, 5), stahl, [x + nx * l * 0.4, y + ny * l * 0.4, z + nz * l * 0.4]); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz).normalize()); };
  G.userData = { duesen: [], ro: [], lack }; let V, N; const beide = f => { f(-1); f(1); };
  if (typ === 'dachs') {
    add(keil(-2.5, 1.0, 0.28, -0.15, -1.1, 1.45, 0.6, 0.1), lack); add(keil(-1.1, 1.45, 0.6, 0.1, 1.8, 1.45, 0.72, 0.18), lack); add(keil(1.8, 1.45, 0.72, 0.18, 2.4, 1.1, 0.5, 0.14), dunkel);
    add(keil(-2.8, 1.25, 0.22, -0.3, -2.3, 1.35, 0.3, -0.25), hell); add(keil(-1.35, 0.62, 0.05, 0.72, -0.5, 0.75, 0.4, 0.98), glas); add(keil(-0.5, 0.75, 0.4, 0.98, 0.7, 0.8, 0.36, 0.95), hell);
    beide(d => { add(keil(-1.2, 0.3, 0.42, -0.1, 2.0, 0.34, 0.5, -0.05, d * 1.85), dunkel); add(keil(-1.9, 0.12, 0.2, -0.1, -1.2, 0.3, 0.42, -0.1, d * 1.75, d * 1.85), hell); add(new THREE.BoxGeometry(0.22, 0.9, 1.1), lack, [d * 0.95, 1.1, 1.5]); });
    V = [-1.85, 1.85].flatMap(x => [0.55, 0.95, 1.35].map(y => [x, y, 0])); N = [0.45, -2.9]; duese(-0.72, 0.1, 2.5, 0.42); duese(0.72, 0.1, 2.5, 0.42);
  } else if (typ === 'falke') {
    add(keil(-3.9, 0.06, 0.05, -0.1, 0.2, 0.42, 0.26, 0.02), lack); add(keil(0.2, 0.42, 0.26, 0.02, 2.2, 0.5, 0.3, 0.05), lack); add(keil(-1.7, 0.1, 0.02, 0.12, -0.5, 0.26, 0.17, 0.34), glas); add(keil(-0.5, 0.26, 0.17, 0.34, 1.6, 0.12, 0.1, 0.36), glas);
    beide(d => { add(keil(-1.9, 0.05, 0.03, -0.08, 0.9, 0.5, 0.06, -0.05, d * 2.15, d * 0.85), hell); add(keil(0.9, 0.5, 0.06, -0.05, 2.0, 0.16, 0.05, 0, d * 0.85, d * 0.65), hell); add(keil(-2.7, 0.04, 0.05, -0.08, -1.0, 0.09, 0.09, -0.08, d * 2.2), lack); add(keil(1.0, 0.05, 0.08, 0.3, 2.5, 0.06, 0.55, 0.8, d * 0.35, d * 0.75), lack); });
    V = [[-1.15, 0.12, 0.3], [1.15, 0.12, 0.3], [0, 0.6, 1.1]]; N = [0.12, -3.1]; duese(-0.36, 0.05, 2.25, 0.3); duese(0.36, 0.05, 2.25, 0.3);
  } else if (typ === 'otter') {
    add(keil(-2.6, 0.45, 0.16, 0.0, -1.2, 0.85, 0.4, 0.16), lack); add(keil(-1.2, 0.85, 0.4, 0.16, 1.5, 0.9, 0.42, 0.2), lack); add(keil(1.5, 0.9, 0.42, 0.2, 2.2, 0.5, 0.24, 0.2), dunkel); add(keil(-1.5, 0.35, 0.05, 0.5, -0.6, 0.55, 0.28, 0.72), glas); add(keil(-0.6, 0.55, 0.28, 0.72, 0.6, 0.35, 0.12, 0.68), glas);
    beide(d => { const s = add(new THREE.CapsuleGeometry(0.4, 2.9, 4, 10), hell, [d * 1.6, -0.18, 0.1]); s.rotation.x = Math.PI / 2; add(keil(-0.9, 0.35, 0.06, 0, 0.9, 0.35, 0.06, 0.06, d * 1.1), dunkel); add(keil(-2.5, 0.42, 0.03, 0.22, -1.8, 0.5, 0.04, 0.24, d * 0.95), hell); });
    add(keil(0.4, 0.06, 0.08, 0.7, 2.1, 0.07, 0.55, 1.0), hell); add(keil(1.6, 1.05, 0.05, 1.42, 2.2, 1.05, 0.06, 1.48), lack); V = [[-1.6, 0.42, 0], [1.6, 0.42, 0], [0, 0.95, 0.1]]; N = [0.18, -2.8]; duese(0, 0.18, 2.25, 0.46);
  } else if (typ === 'igel') {
    add(keil(-2.2, 0.35, 0.12, -0.18, -1.0, 1.2, 0.42, 0.05), lack); add(keil(-1.0, 1.2, 0.42, 0.05, 1.5, 1.25, 0.5, 0.1), lack); add(keil(1.5, 1.25, 0.5, 0.1, 2.1, 0.85, 0.34, 0.1), dunkel); const k = add(new THREE.IcosahedronGeometry(1.0, 1), hell, [0, 0.42, 0.35]); k.scale.set(1.05, 0.62, 1.35); add(keil(-1.4, 0.3, 0.04, 0.36, -0.6, 0.5, 0.24, 0.56), glas);
    beide(d => { for (const z of [-0.9, -0.1, 0.7, 1.4]) stachel(d * 1.2, 0.05, z, d, 0.12, -0.15, 1.0); for (const [x, y, z] of [[0.45, 0.95, -0.2], [0.75, 0.8, 0.5], [0.4, 1.0, 0.9]]) stachel(d * x, y, z, d * 0.5, 0.8, 0.15, 0.75); stachel(d * 0.35, -0.12, -2.0, d * 0.25, 0, -1, 1.1); });
    V = [[-0.42, 1.12, -0.1], [0.42, 1.12, -0.1], [-1.05, 0.85, 0.3], [1.05, 0.85, 0.3]]; N = [0.1, -2.4]; duese(-0.6, -0.1, 2.1, 0.34); duese(0.6, -0.1, 2.1, 0.34);
  } else if (typ === 'nashorn') {
    add(keil(-3.0, 1.55, 0.1, -0.38, -1.7, 1.6, 0.62, 0.05), hell); add(keil(-1.7, 1.45, 0.62, 0.05, 1.9, 1.5, 0.82, 0.2), lack); add(keil(1.9, 1.5, 0.82, 0.2, 2.6, 1.2, 0.55, 0.15), dunkel); const h = add(new THREE.ConeGeometry(0.3, 1.9, 6), stahl, [0, 0.55, -3.0]); h.rotation.x = -1.15; add(keil(-1.1, 0.7, 0.05, 0.78, -0.3, 0.85, 0.36, 1.08), glas); add(keil(-0.3, 0.85, 0.36, 1.08, 1.5, 0.9, 0.3, 1.05), lack);
    beide(d => { add(keil(-2.0, 0.16, 0.45, -0.1, 2.2, 0.24, 0.72, 0.05, d * 1.8), stahl); add(keil(-1.4, 0.05, 0.3, 0.05, 1.6, 0.05, 0.44, 0.12, d * 2.06), dunkel); });
    V = [[-0.95, 1.55, 0.5], [0.95, 1.55, 0.5], [0, 1.6, 0.5], [-1.8, 1.0, 0], [1.8, 1.0, 0]]; N = [0.0, -3.1]; for (const x of [-0.85, 0, 0.85]) duese(x, 0.0, 2.65, 0.36);
  } else {
    add(keil(-3.3, 0.12, 0.06, -0.12, -0.6, 0.62, 0.3, 0.04), lack); add(keil(-0.6, 0.62, 0.3, 0.04, 1.7, 0.8, 0.36, 0.08), lack); add(keil(1.7, 0.8, 0.36, 0.08, 2.1, 0.55, 0.26, 0.08), dunkel); add(keil(-1.5, 0.2, 0.03, 0.24, -0.5, 0.36, 0.2, 0.46), glas); add(keil(-0.5, 0.36, 0.2, 0.46, 0.9, 0.24, 0.1, 0.44), glas);
    beide(d => { add(keil(-0.2, 0.1, 0.05, -0.02, 1.0, 0.45, 0.06, -0.08, d * 0.7, d * 1.25), hell); add(keil(-1.9, 0.05, 0.05, -0.2, -0.4, 0.2, 0.2, -0.15, d * 1.5), hell); add(keil(-0.4, 0.2, 0.2, -0.15, 1.9, 0.22, 0.24, -0.12, d * 1.5), lack); add(keil(0.7, 0.04, 0.1, 0.4, 2.0, 0.05, 0.42, 0.72, d * 0.6, d * 0.75), hell); });
    V = [[-1.02, 0.18, 0.3], [1.02, 0.18, 0.3], [0, 0.75, 0.9]]; N = [0.1, -3.0]; duese(0, 0.06, 2.1, 0.4);
  }
  const W = RAKETEN[up.rakete || 0], L = LASER[up.laser || 0]; for (let i = 0; i < sp.v; i++) { const g = geschoss(W.art); g.position.set(...V[i]); G.add(g); G.userData.ro.push(g); }
  /* Laserrohre: je Ausbau eins bis drei, die Spitze zeigt die Strahlfarbe */
  for (let i = 0; i < L.strahl; i++) { const x = (i - (L.strahl - 1) / 2) * 0.5, z = N[1] + Math.abs(x) * 0.8; const a = add(new THREE.CylinderGeometry(0.09, 0.12, 1.3, 7), dunkel, [x, N[0], z + 0.3]); a.rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(0.13, 7, 6), new THREE.MeshBasicMaterial({ color: L.farbe }), [x, N[0], z - 0.36]); }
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
    this.cv = cv; this.raster = 'retro'; this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false;
    this.cam = new THREE.PerspectiveCamera(66, 1, 0.3, 1500);
    const R = this.R = {}; for (const n in ROHRE) R[n] = rohrMuster(n);
    this.T = { ...Object.fromEntries(Object.entries(R).map(([k, t]) => ['r_' + k, t])), rand: randMuster(), wange: wangeMuster(), pfeil: pfeile(), tor: streifen('#c9c9c0', '#b4200e', 5), poller: streifen('#d8ae1c', '#100e06', 6), rampe: rampenMuster(), box: boxMuster(), mine: mineMuster(), blech: blech(), turm: turmMuster(), tafel: tafelMuster(), wolken: wolkenMuster(), grat: gratMuster(), boden: bodenMuster(), stahl: plattform('#5a605c', 7) };
    MINE_TEX = this.T.mine; this.T.grat.repeat.set(5, 1);
    /* Letzter Schritt: Bild auf 16 Bit Farbtiefe rastern, wie es Grafikkarten damals taten */
    const m = this.nachM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, q: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;uniform float q;varying vec2 u;float b2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}void main(){vec3 c=texture2D(t,u).rgb;if(q>0.){vec3 n=vec3(31.,63.,31.);float b=b2(.5*gl_FragCoord.xy)*.25+b2(gl_FragCoord.xy);c=floor(c*n+b)/n;}gl_FragColor=vec4(c,1.);}' });
    this.nachS = new THREE.Scene(); this.nachS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); this.nachS.children[0].frustumCulled = false; this.nachK = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.zeit = 0; this.kick = 0; this.wackel = 0; this.camTh = 0; this.dachz = 0; this.scene = null; this.groesse();
  }
  groesse() {
    const w = innerWidth, h = innerHeight, kurz = Math.min(w, h), z = RASTER[this.raster]; this.w = w; this.h = h; const k = z ? z * (kurz > 600 ? 1.3 : 1) / kurz : Math.min(devicePixelRatio || 1, this.dpr || 2), rw = Math.round(w * k), rh = Math.round(h * k);
    this.r.setPixelRatio(1); this.r.setSize(rw, rh, false); this.rh = rh; this.cv.style.imageRendering = z ? 'pixelated' : 'auto'; if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(rw, rh, { samples: z ? 0 : 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.nachM.uniforms.t.value = this.rt.texture; this.nachM.uniforms.q.value = z ? 1 : 0;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.fu) this.fu.mesh.material.uniforms.h.value = rh * 0.8;
  }
  male(S, k) { const r = this.r; r.info.reset(); r.setRenderTarget(this.rt); r.render(S, k); r.setRenderTarget(null); r.render(this.nachS, this.nachK); }
  leer() { const T = new Set(Object.values(this.T)); if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && !T.has(m.map)) m.map.dispose(); m.dispose(); }); }); }

  baue(rn, eigen) {
    this.leer(); const S = this.scene = new THREE.Scene(), tr = rn.tr, li = this.li = LICHT[rn.plan.licht % LICHT.length], r = zufall(rn.plan.seed ^ 77); this.rn = rn; this.eigen = eigen;
    S.fog = new THREE.Fog(li.dunst, 30, li.weite || li.weit); S.background = col(li.dunst);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#3a3f3a', 2.3); S.add(this.hemi); const so = new THREE.DirectionalLight(li.sonne, 2.1); so.position.set(0.5, 1, 0.35); S.add(so); this.hemiF = col('#ffffff');
    /* Wolkenhimmel, Bergkante, Lichter am Boden; alles wandert mit der Kamera */
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: this.T.wolken }, z: { value: 0 }, a: { value: col(li.wolke[0]) }, b: { value: col(li.wolke[1]) }, d: { value: col(li.dunst) } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D t;uniform float z;uniform vec3 a,b,d;void main(){vec3 e=normalize(v);float y=max(e.y,0.);vec2 p=e.xz/(y+.16)*.17;float n=texture2D(t,p+vec2(z,z*.4)).r*.7+texture2D(t,p*2.7-vec2(z*1.6,0.)).r*.3;gl_FragColor=vec4(mix(d,mix(a,b,n),smoothstep(-.01,.05,e.y)),1.);}' })); this.himmel.renderOrder = -2; S.add(this.himmel);
    this.berg = new THREE.Mesh(new THREE.CylinderGeometry(1100, 1100, 90, 40, 1, true), new THREE.MeshBasicMaterial({ map: this.T.grat, color: li.berg, alphaTest: 0.5, side: THREE.BackSide, fog: false, depthWrite: false })); this.berg.renderOrder = -1; S.add(this.berg);
    const see = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ map: this.T.boden })); see.rotation.x = -Math.PI / 2; see.position.y = -16; const su = see.geometry.attributes.uv; for (let i = 0; i < 4; i++) su.setXY(i, su.getX(i) * 20, su.getY(i) * 20); S.add(see); this.see = see;

    this.rohr(S, tr, r, li); this.stadt(S, tr, r, li); this.dinge(S, tr);
    /* Fahrzeuge */
    this.fz = rn.cars.map((c, i) => { const g = baueFahrzeug(c.typ, i === eigen ? FARBEN.ich : FARBEN.er, c.up); S.add(g); const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshBasicMaterial({ color: '#58ff6a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })), dr = new THREE.Mesh(bl.geometry, new THREE.MeshBasicMaterial({ color: '#c8ffc8', wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); bl.add(dr); bl.scale.set(1, 0.8, 1.25); bl.visible = false; S.add(bl); g.userData.blase = bl; g.userData.dr = dr; g.userData.sf = 0; const sch = new THREE.Mesh(new THREE.CircleGeometry(2.2, 10), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.38, depthWrite: false })); S.add(sch); g.userData.schatten = sch; return g; });
    this.fu = new Funken(560); S.add(this.fu.mesh); this.fu.mesh.material.uniforms.h.value = this.rh * 0.8;
    this.strahl = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData.l = 0; S.add(m); this.strahl.push(m); } this.si = 0;
    this.raM = new Map();
    /* Trümmer und Feuerball für Explosionen */
    this.tru = []; for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5 + i % 3 * 0.4, 0.16 + i % 2 * 0.2, 0.6 + i % 4 * 0.35), LM(['#a9aaa2', '#26282a', '#ff4a2e'][i % 3], 0, blech())); m.visible = false; S.add(m); this.tru.push({ m, l: 0, v: [0, 0, 0], w: [0, 0, 0], g: [0, 0, 0] }); } this.ti = 0;
    this.ball = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; S.add(m); this.ball.push({ m, l: 0 }); } this.bi = 0;
    /* Fahrtwind */
    const w = this.wind = { n: 46, p: new Float32Array(46 * 6), z: [] }; for (let i = 0; i < w.n; i++) w.z.push([Math.random() * 6.283, 3 + Math.random() * 5, -Math.random() * 90]);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(w.p, 3)); w.m = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#a8ffb0', transparent: true, opacity: 0, depthWrite: false, fog: false })); w.m.frustumCulled = false; this.cam.add(w.m); S.add(this.cam);
    this.camTh = rn.cars[Math.max(0, eigen)].th * 0.6; this.kick = 0; this.camY = 0; this.wackel = 0; this.dachz = 0;
  }

  rohr(S, tr, r, li) {
    const n = tr.n, R = PHY.R, seg = 16, ds = tr.ds, grund = col(li.grund), namen = ['stahl', 'stahl', 'stahl', 'rippe', 'rippe', 'gitter', 'gitter', 'rot', 'warn', 'kachel', 'kachel'], teile = [];
    /* Abschnitte: jeder hat ein Plattenmuster, mancher taucht hart in farbiges Licht. Dazu weiche Lichtflecken. */
    for (let i = 0, vor = ''; i < n;) { let l = Math.round((24 + r() * 74) / ds), k; if (n - i - l < 20 / ds) l = n - i; do k = eins(r, namen); while (k === vor); vor = k; teile.push({ a: i, b: Math.min(n, i + l), k, f: r() < 0.3 ? eins(r, li.fleck) : null }); i += l; }
    const lampen = []; for (let s = 20; s < tr.L - 30; s += 55 + r() * 80) lampen.push([s, 13 + r() * 15, col(eins(r, li.fleck)), 0.55 + r() * 0.75]);
    const licht = this.licht = new Array(n); for (const t of teile) for (let i = t.a; i < t.b; i++) { const c = grund.clone(); if (t.f) c.lerp(col(t.f), 0.62).multiplyScalar(1.22); licht[i] = c; }
    for (const [s, w, c, k] of lampen) for (let i = Math.floor((s - w * 2.5) / ds); i <= (s + w * 2.5) / ds; i++) { const j = (i + n) % n, g = Math.exp(-(((i * ds - s) / w) ** 2)) * k; licht[j].r += c.r * g; licht[j].g += c.g * g; licht[j].b += c.b * g; }
    for (const c of licht) { const m = Math.max(c.r, c.g, c.b); if (m > 1.02) c.multiplyScalar((1.02 + (m - 1.02) * 0.25) / m); }
    const punkt = (i, th, rad) => { const C = tr.C[i], Q = tr.Q[i], U = tr.U[i], a = Math.sin(th) * rad, b = -Math.cos(th) * rad; return [0, 1, 2].map(j => C[j] + Q[j] * a + U[j] * b); };
    const lochRing = i => tr.luecke.some(l => (i - 0.5) * ds > l.a - ds * 0.4 && (i - 0.5) * ds < l.b + ds * 0.4), mats = {}, mat = k => mats[k] || (mats[k] = new THREE.MeshBasicMaterial({ map: this.R[k], vertexColors: true, side: THREE.DoubleSide }));
    const rm = new THREE.MeshBasicMaterial({ map: this.T.rand, vertexColors: true, side: THREE.DoubleSide }), wm = new THREE.MeshBasicMaterial({ map: this.T.wange, vertexColors: true, side: THREE.DoubleSide }), AW = AUF + 0.16;
    for (const t of teile) {
      const N = new Netz(), K = new Netz(), W = new Netz(), w = seg + 1;
      for (let i = t.a; i <= t.b; i++) {
        const j = i % n, c = licht[Math.min(i, t.b - 1)], v = i * ds / 16, zu = i > t.a && !lochRing(i), innen = i > t.a && tr.innen((i - 0.5) * ds), q = i - t.a;
        for (let k = 0; k <= seg; k++) { const th = -AUF + 2 * AUF * k / seg, f = 1.12 - 0.34 * Math.abs(k / seg - 0.5) * 2; N.v(punkt(j, th, R), [k / seg, v], { r: c.r * f, g: c.g * f, b: c.b * f }); if (k && zu) N.q((q - 1) * w + k - 1, (q - 1) * w + k, q * w + k, q * w + k - 1); }
        const wc = { r: c.r * 0.75 + 0.1, g: c.g * 0.75 + 0.1, b: c.b * 0.75 + 0.1 };
        for (const d of [-1, 1]) { const P = punkt(j, d * AUF, R), P1 = punkt(j, d * AW, R), P2 = P1.map((x, m) => x + tr.Q[j][m] * d * 5.5 - tr.U[j][m] * 1.4), P3 = P2.map((x, m) => x - tr.U[j][m] * 6); K.v(P, [i * ds / 8, 0], c); K.v(P1, [i * ds / 8, 1], c); W.v(P1, [0, v * 1.4], wc); W.v(P2, [1, v * 1.4], wc); W.v(P3, [2, v * 1.4], { r: wc.r * 0.3, g: wc.g * 0.3, b: wc.b * 0.3 }); }
        if (zu && !innen) { const a = q * 4, e = q * 6; for (const o of [0, 2]) K.q(a - 4 + o, a - 3 + o, a + 1 + o, a + o); for (const o of [0, 1, 3, 4]) W.q(e - 6 + o, e - 5 + o, e + 1 + o, e + o); }
      }
      S.add(new THREE.Mesh(N.geo(), mat(t.k)), new THREE.Mesh(K.geo(), rm), new THREE.Mesh(W.geo(), wm));
    }
    /* Deckel der geschlossenen Rohre, Leuchtringe, Portale */
    const lampe = new THREE.MeshBasicMaterial({ color: li.sonne, side: THREE.DoubleSide }), portal = new THREE.MeshLambertMaterial({ map: this.T.poller, side: THREE.DoubleSide, flatShading: true });
    for (const d of tr.dach) {
      const a = Math.round(d.a / ds), b = Math.round(d.b / ds), N = new Netz(), sg = 10;
      for (let i = a; i <= b; i++) for (let k = 0; k <= sg; k++) { const th = AUF + (2 * Math.PI - 2 * AUF) * k / sg, c = licht[i % n], f = 0.8; N.v(punkt(i % n, th, R), [k / sg * 0.6, i * ds / 16], { r: c.r * f, g: c.g * f, b: c.b * f }); if (i > a && k) { const q = i - a, w = sg + 1; N.q((q - 1) * w + k - 1, (q - 1) * w + k, q * w + k, q * w + k - 1); } }
      S.add(new THREE.Mesh(N.geo(), mat('kachel')));
      const ringe = new Netz(), w1 = col('#fff'); for (let i = a + 2; i < b; i += 6) for (let k = 0; k < 20; k++) { const t0 = k / 20 * 6.2832, t1 = (k + 1) / 20 * 6.2832, f0 = tr.frame(i * ds), f1 = tr.frame((i + 0.13) * ds), P = (f, t) => { const x = Math.sin(t) * (R - 0.12), y = -Math.cos(t) * (R - 0.12); return [0, 1, 2].map(j => f.C[j] + f.Q[j] * x + f.U[j] * y); }; ringe.q(...[P(f0, t0), P(f0, t1), P(f1, t1), P(f1, t0)].map(p => ringe.v(p, [0, 0], w1))); }
      S.add(new THREE.Mesh(ringe.geo(), lampe)); for (const s of [d.a, d.b]) { const g = new THREE.TorusGeometry(R + 0.7, 1.3, 4, 12), m = new THREE.Mesh(g, portal), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14, u.getY(i) * 2); this.stelle(m, tr, s, Math.PI, 0); S.add(m); }
    }
    /* Rampen und Bruchkanten an den Lücken */
    const RA = new Netz(), KA = new Netz(), wf = col('#ffffff'), gr = col('#6c706c'), rot = col('#c02414'), ws = col('#c9c9c0');
    for (const l of tr.luecke) {
      const m = 8, sg = 24; for (let i = 0; i <= m; i++) for (let k = 0; k <= sg; k++) { const sx = l.a - PHY.rampe + PHY.rampe * i / m, u = i / m, th = -AUF + 2 * AUF * k / sg; RA.v(tr.pos(sx, th, R - 0.08 - 2.6 * u * u), [k / 3, u * 2], wf); if (i && k) { const w = sg + 1; RA.q((i - 1) * w + k - 1 + RA.b, (i - 1) * w + k + RA.b, i * w + k + RA.b, i * w + k - 1 + RA.b); } } RA.b = RA.p.length / 3;
      for (const [s, r0, r1, f] of [[l.a, R + 0.9, R - 2.7, gr], [l.b, R + 1.1, R - 0.15, rot]]) { const b = KA.p.length / 3; for (let k = 0; k <= sg; k++) { const th = -AUF + 2 * AUF * k / sg; KA.v(tr.pos(s, th, r0), [0, 0], f); KA.v(tr.pos(s, th, r1), [0, 0], s === l.b && k % 2 ? ws : f); if (k) { const q = b + k * 2; KA.q(q - 2, q, q + 1, q - 1); } } }
    }
    if (tr.luecke.length) S.add(new THREE.Mesh(RA.geo(), new THREE.MeshBasicMaterial({ map: this.T.rampe, side: THREE.DoubleSide })), new THREE.Mesh(KA.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    /* Startlinie */
    const st = new Netz(), sw = col('#0a0c0a'); for (let k = 0; k < 24; k++) for (let j = 0; j < 3; j++) { const t0 = -AUF + 2 * AUF * k / 24, t1 = t0 + 2 * AUF / 24, s0 = j * 1.6, q = [[s0, t0], [s0, t1], [s0 + 1.6, t1], [s0 + 1.6, t0]].map(([s, t]) => st.v(tr.pos(s, t, R - 0.06), [0, 0], (k + j) % 2 ? sw : ws)); st.q(...q); }
    S.add(new THREE.Mesh(st.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))); this.bogen(S, tr, 1.6, '#ffffff', schildMuster('BALLAST'));
  }
  bogen(S, tr, s, farbe, tex) {
    const N = new Netz(), w = col('#fff'), R = PHY.R, a0 = AUF, a1 = 2 * Math.PI - AUF, m = 12; for (let k = 0; k <= m; k++) { const t = lerp(a0, a1, k / m); for (const [r, v] of [[R + 0.2, 0], [R + 2.3, 1]]) N.v(tr.pos(s, t, r), [1 - k / m, v], w); if (k) { const q = k * 2; N.q(q - 2, q, q + 1, q - 1); } }
    const o = new THREE.Mesh(N.geo(), new THREE.MeshBasicMaterial({ map: tex, color: farbe, side: THREE.DoubleSide })); S.add(o); return o;
  }

  /* Hochhausschlucht links und rechts der Strecke, dahinter dunkle Türme */
  stadt(S, tr, r, li) {
    const n = tr.n, R = PHY.R, M = new THREE.Matrix4(), W = new Netz(), P = new Netz(), weiss = col('#ffffff'), add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    /* Bis zu welcher Höhe ist der Platz frei? */
    const frei = (x, z, d) => { let y = 999; for (let j = 0; j < n; j++) { const C = tr.C[j]; if (Math.abs(C[0] - x) < d && Math.abs(C[2] - z) < d && Math.hypot(C[0] - x, C[2] - z) < d) y = Math.min(y, C[1] - 17); } return y; };
    const turm = (F, h, q, b, t, y1, hell) => { /* F Mitte der Front, h entlang, q nach hinten */
      const y0 = -16, E = [add(F, h, -b / 2), add(F, h, b / 2), add(add(F, h, b / 2), q, t), add(add(F, h, -b / 2), q, t)], u0 = r() * 4 | 0; let u = u0;
      for (let k = 0; k < 4; k++) { const A = E[k], B = E[(k + 1) % 4], l = k % 2 ? t : b, f = [1, 0.62, 0.4, 0.62][k] * hell, s = l / 13; const e = [[A, y0, 0.25], [B, y0, 0.25], [B, y1, 1], [A, y1, 1]].map(([p, y, g], i) => W.v([p[0], y, p[2]], [u + (i === 1 || i === 2 ? s : 0), (y - y0) / 26], { r: f * g, g: f * g, b: f * g })); W.q(...e); u += s; }
      const e = E.map(p => W.v([p[0], y1, p[2]], [0.3, 0.3], { r: 0.25 * hell, g: 0.25 * hell, b: 0.25 * hell })); W.q(...e);
    };
    const tafel = (F, q, b, y, k) => { const re = [-q[2], 0, q[0]], h = b * 2, u = (k % 4) / 4, v = k < 4 ? 0.5 : 0, o = add(F, q, -0.5), l = add(o, re, -b / 2), m = add(o, re, b / 2); P.q(...[[l, y, 0, 0], [m, y, 1, 0], [m, y + h, 1, 1], [l, y + h, 0, 1]].map(([p, yy, a, c]) => P.v([p[0], yy, p[2]], [u + 0.004 + a * 0.242, v + 0.004 + c * 0.492], weiss))); return h; };
    const quer = []; let art = 0;
    for (let i = 4; i < n - 3; i += 1) {
      const T = tr.T[i], U = tr.U[i], C = tr.C[i], hl = Math.hypot(T[0], T[2]); if (U[1] < 0.86 || hl < 0.8) continue; const h = [T[0] / hl, 0, T[2] / hl], rechts = [-h[2], 0, h[0]]; let weit = 0;
      if (r() < 0.12) art = r() * TAFELN | 0;
      for (const d of [-1, 1]) {
        const b = 13 + r() * 7, t = 14 + r() * 12; if (r() < 0.14) continue; weit = Math.max(weit, b); const q = rechts.map(x => x * d), F = add(C, q, R + 9 + r() * 2.5); let y1 = C[1] + 26 + r() * 46;
        for (const [u, v] of [[0, t / 2], [-b / 2, 0], [b / 2, 0], [-b / 2, t], [b / 2, t]]) { const p = add(add(F, h, u), q, v); y1 = Math.min(y1, frei(p[0], p[2], R + 7.5 - (v ? 0 : 0.6))); } if (y1 < C[1] - 8) { if (y1 > 0) turm(F, h, q, b, t, y1, 0.7); continue; }
        turm(F, h, q, b, t, y1, 0.8 + r() * 0.5); let y = C[1] - 4 + r() * 3; const pb = b * (0.6 + r() * 0.16); while (y + pb * 2 < y1 - 1 && y < C[1] + 48) { const k = r() < 0.6 ? art : r() * TAFELN | 0; y += tafel(F, q, pb, y, k) + 2.5 + r() * 9; if (r() < 0.3) break; }
      }
      if (weit && r() < 0.13) quer.push([i, h]); i += Math.max(2, Math.round((weit || 12) / tr.ds) - (r() < 0.8 ? 0 : -3));
    }
    /* Querträger hoch über der Bahn */
    for (const [i, h] of quer) { const C = tr.C[i], y = C[1] + 24 + r() * 5; let ok = true; for (let j = 0; j < n; j++) if (Math.min(Math.abs(j - i), n - Math.abs(j - i)) > 8 && Math.hypot(tr.C[j][0] - C[0], tr.C[j][2] - C[2]) < 34 && tr.C[j][1] > C[1]) { ok = false; break; } if (!ok) continue; const q = [-h[2], 0, h[0]], b = 24, f = [[-1, 0], [1, 0], [1, 3], [-1, 3]]; for (const o of [-1.6, 1.6]) W.q(...f.map(([a, c]) => { const p = add(add(C, q, a * b), h, o); return W.v([p[0], y + c, p[2]], [a * 1.8, c / 9], { r: 1, g: 1, b: 1 }); })); W.q(...[[-1, -1.6], [1, -1.6], [1, 1.6], [-1, 1.6]].map(([a, o]) => { const p = add(add(C, q, a * b), h, o); return W.v([p[0], y, p[2]], [a * 1.8, o / 9], { r: 0.7, g: 0.7, b: 0.7 }); })); }
    /* Türme im Hintergrund */
    for (let c = 0, m = 0; c < 700 && m < 150; c++) { const i = r() * n | 0, d = 60 + r() * r() * 200, a = r() * 6.283, x = tr.C[i][0] + Math.cos(a) * d, z = tr.C[i][2] + Math.sin(a) * d, b = 16 + r() * 16, fr = frei(x, z, b * 0.75 + R + 9); if (fr < 900) continue; const w = r() * 1.57, h = [Math.cos(w), 0, Math.sin(w)], q = [-h[2], 0, h[0]], F = [x - q[0] * b / 2, 0, z - q[2] * b / 2], y1 = 10 + r() * 90; turm(F, h, q, b, b, y1, 0.7); if (r() < 0.5) tafel(F, q, b * 0.55, y1 - b * 1.2, r() * TAFELN | 0); m++; }
    S.add(new THREE.Mesh(W.geo(), new THREE.MeshBasicMaterial({ map: this.T.turm, vertexColors: true, side: THREE.DoubleSide }))); S.add(new THREE.Mesh(P.geo(), new THREE.MeshBasicMaterial({ map: this.T.tafel, side: THREE.DoubleSide })));
    /* Stützen, nur wo darunter nichts im Weg ist */
    const frei2 = i => { for (let j = 0; j < n; j += 2) if (Math.abs(j - i) > 8 && Math.abs(j - i) < n - 8 && tr.C[j][1] < tr.C[i][1] && Math.hypot(tr.C[j][0] - tr.C[i][0], tr.C[j][2] - tr.C[i][2]) < 14) return false; return true; };
    const ps = []; for (let i = 6; i < n; i += 15) if (tr.U[i][1] > 0.75 && !tr.loch(i * tr.ds) && frei2(i)) ps.push(i); const pf = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshLambertMaterial({ map: this.T.stahl, color: '#5a625e' }), ps.length);
    ps.forEach((i, k) => { const y1 = tr.C[i][1] - 11.2, y0 = -16; M.makeScale(1, y1 - y0, 1).setPosition(tr.C[i][0], (y0 + y1) / 2, tr.C[i][2]); pf.setMatrixAt(k, M); }); pf.frustumCulled = false; S.add(pf);
  }

  dinge(S, tr) {
    const R = PHY.R, w = col('#fff');
    /* Schubplatten */
    const N = new Netz(); for (const o of tr.schub) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const f = (a, b) => N.v(tr.pos(o.s + a * 3, o.th - 0.26 + b * 0.13, R - 0.12), [b / 4, a / 2], w); N.q(f(i, k), f(i, k + 1), f(i + 1, k + 1), f(i + 1, k)); }
    S.add(new THREE.Mesh(N.geo(), new THREE.MeshBasicMaterial({ map: this.T.pfeil, side: THREE.DoubleSide })));
    /* Poller */
    const pm = this.po = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 1.15, 4.4, 10), new THREE.MeshLambertMaterial({ map: this.T.poller, emissive: '#2a2610' }), Math.max(1, tr.poller.length)), D = new THREE.Object3D(); pm.frustumCulled = false; if (!tr.poller.length) pm.count = 0;
    tr.poller.forEach((o, i) => { this.stelle(D, tr, o.s, o.th, R - 2.1); D.updateMatrix(); pm.setMatrixAt(i, D.matrix); }); S.add(pm);
    /* Schanzen: Keil auf der Rohrwand */
    const SC = new Netz(), SK = new Netz(), dk = col('#8b979b'); for (const o of tr.schanze) { const m = 5, w0 = 0.32; for (let i = 0; i <= m; i++) for (let k = 0; k <= 4; k++) { const u = i / m, th = o.th - w0 + 2 * w0 * k / 4; SC.v(tr.pos(o.s - 9 + 9 * u, th, R - 0.1 - 2.2 * u * u), [k / 4 * 2, u * 1.5], w); if (i && k) SC.q(SC.b + (i - 1) * 5 + k - 1, SC.b + (i - 1) * 5 + k, SC.b + i * 5 + k, SC.b + i * 5 + k - 1); } SC.b = SC.p.length / 3; const b = SK.p.length / 3; for (let k = 0; k <= 4; k++) { const th = o.th - w0 + 2 * w0 * k / 4; SK.v(tr.pos(o.s, th, R - 2.3), [0, 0], dk); SK.v(tr.pos(o.s, th, R), [0, 0], dk); if (k) SK.q(b + k * 2 - 2, b + k * 2, b + k * 2 + 1, b + k * 2 - 1); } for (const d of [-1, 1]) for (let i = 0; i < m; i++) { const f = (j, r) => SK.v(tr.pos(o.s - 9 + 9 * j / m, o.th + d * w0, r), [0, 0], dk), h = j => R - 0.1 - 2.2 * (j / m) ** 2; SK.q(f(i, R), f(i + 1, R), f(i + 1, h(i + 1)), f(i, h(i))); } }
    if (tr.schanze.length) S.add(new THREE.Mesh(SC.geo(), new THREE.MeshBasicMaterial({ map: this.T.rampe, side: THREE.DoubleSide })), new THREE.Mesh(SK.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    /* Ringe in der Luft */
    this.ringe = tr.ring.map(o => { const m = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.28, 6, 28), new THREE.MeshBasicMaterial({ color: FARBEN.schub })); this.stelle(m, tr, o.s, o.th, R - PHY.H - o.y); S.add(m); return m; });
    /* Item-Boxen und Minen */
    this.boxen = tr.box.map(o => { const g = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 2.3), new THREE.MeshBasicMaterial({ map: this.T.box })); S.add(g); return { o, g }; });
    this.minen = tr.mine.map(o => { const g = mine(1.1); this.stelle(g, tr, o.s, o.th, R - 1.8); S.add(g); return { o, g }; });
    /* Rotoren */
    this.roto = tr.rotor.map(o => { const g = new THREE.Group(), d = new THREE.Group(), str = new THREE.MeshLambertMaterial({ map: this.T.tor, emissive: '#2a2a28' }), ge = new THREE.MeshLambertMaterial({ map: this.T.poller, emissive: '#1c1a10' }); this.stelle(g, tr, o.s, 0, 0); for (let k = 0; k < o.n; k++) { const h = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(2.2, R - 1.3, 1.1), str); a.position.y = -(R - 1.3) / 2 - 0.9; h.rotation.z = k * Math.PI * 2 / o.n; h.add(a); d.add(h); } const n = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12), LM('#1a2a30')); n.rotation.x = Math.PI / 2; d.add(n); g.add(d); const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.4, 0.6, 6, 40), ge); t.position.z = 1.5; const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, R, 0.7), LM('#5c6d72')); b.position.set(0, R / 2, 1.5); g.add(t, b); S.add(g); return { o, d }; });
    /* Tore */
    this.tore = tr.tor.map(o => {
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
  strich(c, off, g, breit, farbe, l) { const m = this.strahl[this.si = (this.si + 1) % this.strahl.length], tr = this.rn.tr, s = this.rn.s(c), r = PHY.R - 1.25 - c.y, A = new THREE.Vector3(...tr.pos(s + 3, c.th + off, r)), B = new THREE.Vector3(...tr.pos(s + 3 + g, c.th + off * 0.6, r)); m.position.copy(A).add(B).multiplyScalar(0.5); m.lookAt(B); m.scale.set(breit, breit, A.distanceTo(B)); m.material.color.set(farbe); m.visible = true; m.userData.l = l; }
  schuss(c, g, hit) { const L = c.L, p = c.power > 0; for (let i = 0; i < L.strahl; i++) this.strich(c, (i - (L.strahl - 1) / 2) * 0.07, Math.min(g, 60), p ? 2.6 : 1.1, p ? '#ffffff' : L.farbe, 0.08); if (hit) this.spritz(this.rn.s(c) + g, c.th, 2, L.farbe, 11, 0.5, 0.25, 0, PHY.R - 1.25 - Math.min(c.y, 2), c.v / 3.6); }
  /* Fahrzeug zerlegt sich: Feuerball, Funken, Trümmer */
  explosion(s, th, y, mit, farbe) {
    const tr = this.rn.tr, f = tr.frame(s), p = tr.pos(s, th, PHY.R - 1.4 - y), rad = PHY.R - 1.4 - y; const b = this.ball[this.bi = (this.bi + 1) % 3]; b.m.position.set(...p); b.l = 0.5; b.m.visible = true;
    this.spritz(s, th, 34, '#ffb03a', 24, 1.9, 0.7, 2.4, rad, mit); this.spritz(s, th, 22, '#fff2c8', 38, 0.8, 0.5, 0, rad, mit); this.spritz(s, th, 20, '#3c484c', 9, 2.6, 1.6, 4, rad, mit * 0.5);
    for (let i = 0; i < 14; i++) { const t = this.tru[this.ti = (this.ti + 1) % this.tru.length]; t.m.position.set(...p); t.m.visible = true; t.l = 1.3 + Math.random() * 0.6; if (this.ti % 3 === 2) t.m.material.color.set(farbe); t.v = [0, 1, 2].map(j => (Math.random() - 0.5) * 34 + f.T[j] * mit * (0.4 + Math.random() * 0.7) + f.U[j] * (8 + Math.random() * 12)); t.w = [0, 0, 0].map(() => (Math.random() - 0.5) * 16); t.g = f.U.map(u => -u * 32); }
  }
  schildBlitz(c) { this.fz[c.i].userData.sf = 1; }
  rueck(n) { this.wackel = Math.max(this.wackel, n); }

  zeig(dt, wer, art) {
    const rn = this.rn, tr = rn.tr, t = rn.t; this.zeit += dt; const c = rn.cars[wer], s = rn.s(c), ms = c.v / 3.6;
    this.T.pfeil.offset.y = this.zeit * -1.8 % 1; for (const q of this.tore) this.tor(q, t);
    /* Fahrzeuge */
    rn.cars.forEach((a, i) => {
      const g = this.fz[i], u = g.userData, sa = rn.s(a), hoch = Math.sin(this.zeit * 5 + i * 2) * 0.08, kipp = -clamp(a.om * 0.16, -0.45, 0.45); const w = a.wrack > 0;
      this.stelle(g, tr, sa, a.th, PHY.R - PHY.H - hoch - a.y, -a.om * 0.07, kipp); const nick = a.sturz > 0 ? -0.9 : a.luft ? clamp(a.vy * 0.016, -0.3, 0.3) : tr.rampe(sa) * 0.11; u.nick = (u.nick || 0) + (nick - (u.nick || 0)) * Math.min(1, dt * 8); g.rotateX(u.nick); g.visible = !w && !(a.geist > 0.5 && a.geist * 10 % 2 > 1.3);
      u.sf = Math.max(0, u.sf - dt * 3); const bk = Math.max(a.schild > 0 ? (a.art !== 'fern' && a.schild < 1.5 && a.schild * 8 % 2 > 1 ? 0.25 : 0.8) : 0, u.sf * (a.sh > 0 || a.schild > 0 ? 0.9 : 0)); u.blase.visible = g.visible && bk > 0.02; if (u.blase.visible) { u.blase.position.copy(g.position); u.blase.quaternion.copy(g.quaternion); u.blase.material.opacity = bk * 0.2; u.dr.material.opacity = bk * 0.5; }
      u.schatten.visible = !w && !tr.loch(sa); this.stelle(u.schatten, tr, sa, a.th, PHY.R - 0.1 - tr.rampe(sa)); u.schatten.rotateX(-Math.PI / 2); const sk = 1 + a.y * 0.08; u.schatten.scale.set(0.8 * sk, 1.35 * sk, 1); u.schatten.material.opacity = 0.38 / sk;
      u.ro.forEach((o, k) => { o.visible = k < a.ro; });
      const kraft = w ? 0 : clamp(a.v / 380, 0.15, 1) + (a.schubT > 0 || a.turbo > 0 ? 0.9 : 0); u.duesen.forEach(d => { d.scale.set(1, kraft * (0.85 + Math.random() * 0.3), 1); d.position.z = d.userData.z ?? (d.userData.z = d.position.z); });
      u.lack.emissive.set(a.stoss > 0.55 ? '#ffffff' : '#000000'); u.lack.emissiveIntensity = 0.6;
      if (!w && a.hp < a.spec.hp * 0.35 && Math.random() < dt * 16) this.spritz(sa - 2, a.th, 1, '#3c484c', 2, 0.8, 0.7, 2.4, PHY.R - 1.2 - a.y, a.v / 5);
      if (!w && (a.schubT > 0 || a.turbo > 0) && Math.random() < dt * 50) this.spritz(sa - 3, a.th, 1, FARBEN.schub, 5, 0.6, 0.35, 0, PHY.R - 1.2 - a.y, a.v / 6);
    });
    /* Raketen, Boxen, Minen, Rotoren */
    const da = new Set(); for (const q of rn.ra) { da.add(q.id); const A = RAKETEN[q.st].art; let g = this.raM.get(q.id); if (!g) { g = geschoss(A, 1.7); this.scene.add(g); this.raM.set(q.id, g); } this.stelle(g, tr, tr.mod(q.d), q.th, PHY.R - 1.3 - q.y, 0, A === 'zickzack' ? this.zeit * 8 : 0); this.spritz(tr.mod(q.d) - 1.5, q.th, 1, SCHWEIF[A], 1.5, 1.0, 0.4, 1.8, PHY.R - 1.3 - q.y); }
    for (const [k, g] of this.raM) if (!da.has(k)) { this.scene.remove(g); this.raM.delete(k); }
    for (const q of this.roto) q.d.rotation.z = q.o.o + q.o.w * t; for (const m of this.ringe) m.scale.setScalar(1 + Math.sin(this.zeit * 5) * 0.05);
    for (const { o, g } of this.boxen) { g.visible = Math.abs(tr.weg(s, o.s)) < 330 && rn.offen(o, t); if (g.visible) { this.stelle(g, tr, o.s, o.th, PHY.R - 2.1 - Math.sin(this.zeit * 2.4 + o.s) * 0.25, this.zeit * 1.3 + o.th); } }
    const pu = 0.35 + 0.45 * Math.abs(Math.sin(this.zeit * 4)); for (const { o, g } of this.minen) { g.visible = Math.abs(tr.weg(s, o.s)) < 330 && rn.offen(o, t); if (g.visible) { g.rotateY(dt * 1.6); g.userData.m.emissiveIntensity = pu; } }
    for (const q of this.tru) if (q.l > 0) { q.l -= dt; if (q.l <= 0) { q.m.visible = false; continue; } for (let j = 0; j < 3; j++) q.v[j] += q.g[j] * dt; q.m.position.x += q.v[0] * dt; q.m.position.y += q.v[1] * dt; q.m.position.z += q.v[2] * dt; q.m.rotation.x += q.w[0] * dt; q.m.rotation.y += q.w[1] * dt; }
    for (const q of this.ball) if (q.l > 0) { q.l -= dt; const u = 1 - q.l / 0.5; q.m.scale.setScalar(1.5 + 7.5 * Math.sqrt(Math.max(0, u))); q.m.material.opacity = Math.max(0, 1 - u) * 0.9; if (q.l <= 0) q.m.visible = false; }
    for (const m of this.strahl) if (m.visible && (m.userData.l -= dt) <= 0) m.visible = false;
    this.fu.tick(dt);

    /* Kamera */
    const cam = this.cam, port = this.w < this.h; let fov;
    if (art === 'titel') {
      if (port) cam.setViewOffset(this.w, this.h, 0, this.h * 0.2, this.w, this.h); else cam.setViewOffset(this.w, this.h, -this.w * 0.21, 0, this.w, this.h); /* neben der Tafel zeigen */
      const a = this.zeit * 0.13, f = tr.frame(s + 12), P = [0, 1, 2].map(j => f.C[j] + f.Q[j] * Math.sin(a) * 9 + f.U[j] * (3.5 + Math.cos(a) * 2) + f.T[j] * 9), z = tr.pos(s - 4, c.th * 0.5, PHY.R - 3); cam.up.set(...f.U); cam.position.set(...P); cam.lookAt(...z); fov = port ? 74 : 56;
    } else {
      if (cam.view) cam.clearViewOffset();
      const yz = c.sturz > 0 ? Math.max(-6, c.y) * 0.4 : c.y * 0.62; this.camY = (this.camY || 0) + (yz - (this.camY || 0)) * Math.min(1, dt * 9); this.dachz += ((tr.rand(s + 12) > PHY.rand + 0.01 ? 1 : 0) - this.dachz) * Math.min(1, dt * 3); const ziel = c.th * lerp(0.62, 0.9, this.dachz);
      this.camTh = wrap(this.camTh + wrap(ziel - this.camTh) * Math.min(1, dt * 7)); const ab = (port ? 14 : 10.5) + clamp((c.v - 300) / 200, 0, 1) * 2.2, f = tr.frame(s - ab), g = tr.frame(s + 20), th = this.camTh, si = Math.sin(th), co = Math.cos(th), hoch = port ? 7.6 : 6.9;
      const N = f => [0, 1, 2].map(j => -f.Q[j] * si + f.U[j] * co), n0 = N(f), n1 = N(g), rad = PHY.R - hoch - this.camY, W = this.wackel * 0.5; const P = [0, 1, 2].map(j => f.C[j] - n0[j] * rad + (Math.random() - 0.5) * W), steil = clamp((g.T[0] * n0[0] + g.T[1] * n0[1] + g.T[2] * n0[2]) * 1.15 + (1 - n0[0] * n1[0] - n0[1] * n1[1] - n0[2] * n1[2]) * 1.6, 0, 0.75), fc = tr.frame(s), nc = N(fc), rz = PHY.R - (port ? 1.2 : 0.4) - this.camY * 0.75, Z = [0, 1, 2].map(j => lerp(g.C[j] - n1[j] * rz, fc.C[j] - nc[j] * rz + fc.T[j] * 12, steil)); /* im Looping näher am Fahrzeug zielen, sonst rutscht es aus dem Bild */
      cam.up.set(...n0); cam.position.set(...P); cam.lookAt(...Z); this.kick += (clamp((c.v - 280) / 230, 0, 1) * 15 - this.kick) * Math.min(1, dt * 5); fov = (port ? 78 : 64) + this.kick; this.wackel = Math.max(0, this.wackel - dt * 2.6);
    }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.himmel.position.copy(cam.position); this.himmel.material.uniforms.z.value = this.zeit * 0.004; this.berg.position.set(cam.position.x, cam.position.y + 26, cam.position.z); const bo = this.see.material.map; this.see.position.set(cam.position.x, -16, cam.position.z); bo.offset.set(cam.position.x / 80, -cam.position.z / 80);
    /* Fahrzeuge nehmen das Licht der Röhre an */
    const lf = this.licht[Math.round(s / tr.ds) % tr.n]; this.hemiF.lerp(lf, Math.min(1, dt * 8)); this.hemi.color.setRGB(0.35 + this.hemiF.r * 0.62, 0.35 + this.hemiF.g * 0.62, 0.35 + this.hemiF.b * 0.62);
    const w = this.wind, st = art === 'titel' ? 0 : clamp((c.v - 330) / 200, 0, 1); w.m.material.opacity = st * 0.5; w.m.visible = st > 0.02;
    if (w.m.visible) { const len = 2 + ms * 0.05; w.z.forEach((q, i) => { q[2] += ms * dt * 1.2; if (q[2] > -2) { q[2] -= 90; q[0] = Math.random() * 6.283; } const x = Math.cos(q[0]) * q[1], y = Math.sin(q[0]) * q[1]; w.p.set([x, y, q[2], x, y, q[2] - len], i * 6); }); w.m.geometry.attributes.position.needsUpdate = true; }
    this.male(this.scene, cam);
  }
  pollerWeg(o) { const i = this.rn.tr.poller.indexOf(o); if (i >= 0) { this.po.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.po.instanceMatrix.needsUpdate = true; } }

  /* Bild eines Fahrzeugs für die Auswahl */
  bild(typ, farbe, up) {
    const W = 260, H = 130, S = new THREE.Scene(), g = baueFahrzeug(typ, farbe, up), k = new THREE.PerspectiveCamera(20, 2, 0.1, 100), rt = new THREE.WebGLRenderTarget(W, H); g.userData.duesen.forEach(d => { d.scale.y = 0.5; }); S.add(g, new THREE.HemisphereLight('#f2fff0', '#2a3a2c', 2.6)); const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-2, 4, -3); S.add(l); k.position.set(-7.5, 5.2, -9.5); k.lookAt(0, 0.1, 0);
    const r = this.r, bg = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(S, k); const b = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, b); r.setRenderTarget(null); r.setClearColor(bg, al); rt.dispose(); S.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H); for (let y = 0; y < H; y++) d.data.set(b.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 0; i < d.data.length; i += 4) for (let j = 0; j < 3; j++) d.data[i + j] = Math.round(d.data[i + j] / 17) * 17; x.putImageData(d, 0, 0); return c.toDataURL();
  }
}
