// Top Potada – şehir mekânları: sokak, çatı, meydan, kapalı salon. Her şey prosedürel.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './kit.js';

let T, M, NM, V, S, Q, E, tmp; // THREE ve yeniden kullanılan nesneler (makeKent ile gelir)
const PI = Math.PI;
const COURT = { x0: -12, x1: 15, z0: -6.8, z1: 3.6 };

/* ---------------------------------------------------------------- geometri torbası */
// Tek renkli parçaları doğrudan dizilere yazar: tek çizim çağrısı, hızlı kurulum.
const cache = new Map();
function base(key, make) {
  let g = cache.get(key);
  if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); cache.set(key, g); }
  return g;
}
class Bag {
  constructor() { this.oy = 0; this.p = []; this.n = []; this.c = []; this.u = []; }
  geo(g, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    M.compose(V.set(x, y + this.oy, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
    NM.getNormalMatrix(M);
    const e = M.elements, f = NM.elements, P = g.attributes.position.array, N = g.attributes.normal.array, col = color.isColor ? color : tmp.set(color);
    for (let i = 0; i < P.length; i += 3) {
      const a = P[i], b = P[i + 1], c = P[i + 2], u = N[i], v = N[i + 1], w = N[i + 2];
      this.p.push(e[0] * a + e[4] * b + e[8] * c + e[12], e[1] * a + e[5] * b + e[9] * c + e[13], e[2] * a + e[6] * b + e[10] * c + e[14]);
      const nx = f[0] * u + f[3] * v + f[6] * w, ny = f[1] * u + f[4] * v + f[7] * w, nz = f[2] * u + f[5] * v + f[8] * w, l = Math.hypot(nx, ny, nz) || 1;
      this.n.push(nx / l, ny / l, nz / l);
      this.c.push(col.r, col.g, col.b);
    }
    return this;
  }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.geo(base('box', () => new T.BoxGeometry(1, 1, 1)), c, x, y, z, w, h, d, rx, ry, rz); }
  cyl(c, rt, rb, h, x, y, z, seg = 10, rx, ry, rz) { const k = (rt / rb).toFixed(2); return this.geo(base('cy' + k + '_' + seg, () => new T.CylinderGeometry(rt / rb, 1, 1, seg)), c, x, y, z, rb, h, rb, rx, ry, rz); }
  ball(c, sx, sy, sz, x, y, z, w = 10, h = 7, rx, ry, rz) { return this.geo(base('sp' + w + '_' + h, () => new T.SphereGeometry(1, w, h)), c, x, y, z, sx, sy, sz, rx, ry, rz); }
  dome(c, sx, sy, sz, x, y, z, w = 14) { return this.geo(base('dm' + w, () => new T.SphereGeometry(1, w, 3, 0, PI * 2, 0, PI / 2)), c, x, y, z, sx, sy, sz); }
  torus(c, r, t, x, y, z, rx, ry, rz, arc = PI * 2) { const k = (t / r).toFixed(3) + '_' + arc.toFixed(2); return this.geo(base('to' + k, () => new T.TorusGeometry(1, t / r, 5, 16, arc)), c, x, y, z, r, r, r, rx, ry, rz); }
  rod(c, a, b, r, seg = 6) {
    const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), len = d.length();
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
    A.addScaledVector(d, .5);
    return this.cyl(c, r, r, len, A.x, A.y, A.z, seg, e.x, e.y, e.z);
  }
  // xy düzleminde şekil, z yönünde kalınlık (yuvarlatılmış kenarlı)
  shape(c, sh, depth, x, y, z, bevel = 0, curve = 8, ry = 0) {
    let g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve });
    if (g.index) g = g.toNonIndexed();
    return this.geo(g, c, x, y, z, 1, 1, 1, 0, ry, 0);
  }
  tri(c, a, b, d) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d], 3)); g.computeVertexNormals(); return this.geo(g, c); }
  quad(c, a, b, d, e) { this.tri(c, a, b, d); return this.tri(c, a, d, e); }
  // zemin dikdörtgeni
  flat(c, x0, x1, z0, z1, y = 0) { return this.quad(c, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); }
  get count() { return this.p.length / 3; }
  build(uvFn) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (uvFn) { const u = []; for (let i = 0; i < this.p.length; i += 3) u.push(...uvFn(this.p[i], this.p[i + 2])); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); }
    g.computeBoundingSphere();
    return g;
  }
}

/* ---------------------------------------------------------------- yardımcılar */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);
const pick = (R, a) => a[Math.floor(R() * a.length)];
const rect = (w, h) => new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(w / 2, h), new T.Vector2(-w / 2, h)]);
function archPath(x, w, h, y = 0) { const p = new T.Path(), r = w / 2; p.moveTo(x - r, y); p.lineTo(x - r, y + h - r); p.absarc(x, y + h - r, r, PI, 0, true); p.lineTo(x + r, y); p.lineTo(x - r, y); return p; }
function emissiveVC(opts = {}) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, color: '#222222', emissive: '#ffffff', ...opts });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); };
  m.customProgramCacheKey = () => 'kent-glow';
  return m;
}

/* ---------------------------------------------------------------- şehir havası */
const CITY = {
  istanbul: { w: ['#e8b48a', '#d9775a', '#f1dcb4', '#9fb7b0', '#c9685a'], roof: 'tile', rc: '#b4513a', accent: 'dome' },
  atina: { w: ['#f4efe4', '#eadfc8', '#dfe8ee', '#f0d9b5'], roof: 'flat', rc: '#3d78b5', accent: 'dome' },
  roma: { w: ['#d98e55', '#e3b070', '#c4694a', '#e8cf9a'], roof: 'tile', rc: '#a9533a', accent: 'dome' },
  paris: { w: ['#e9dfc9', '#dcd0b8', '#efe7d6', '#d6c7ae'], roof: 'mansard', rc: '#5e6b80' },
  londra: { w: ['#a9553f', '#8f4a3c', '#c57b58', '#d8cbb5'], roof: 'gable', rc: '#4a4e5c', brick: true },
  vegas: { w: ['#e2b27e', '#d58a72', '#c9a0c0', '#8fbfc0'], roof: 'flat', rc: '#ae3ec9' },
  tokyo: { w: ['#ece6da', '#b9c2c8', '#d9a7a0', '#8d7460'], roof: 'pagoda', rc: '#3f4a5a' },
  hongkong: { w: ['#8fbab2', '#e3c28e', '#c98a8a', '#a9b4c6'], roof: 'pagoda', rc: '#2f6a62' },
  harbin: { w: ['#d9a96a', '#e8d2a6', '#b86a55', '#9db3c4'], roof: 'mansard', rc: '#3f7f70', accent: 'onion' },
  moskova: { w: ['#e2b4a0', '#efdcae', '#a8c2b4', '#c96f66'], roof: 'mansard', rc: '#4f7a68', accent: 'onion' },
  katmandu: { w: ['#b4583c', '#c9744c', '#d9a066', '#8a4a38'], roof: 'pagoda', rc: '#6e3a2a', brick: true },
  machu: { w: ['#c9a57c', '#b08c68', '#d9bd92', '#a87555'], roof: 'gable', rc: '#8a5a38' },
  dubai: { w: ['#e8cfa0', '#d9b47e', '#f0dfba', '#c99a6c'], roof: 'flat', rc: '#b08050', accent: 'dome' },
  reykjavik: { w: ['#c94f4a', '#3f78a8', '#e0b23c', '#e9e4d8', '#4f8a6a'], roof: 'gable', rc: '#39414f' },
  newyork: { w: ['#9c4a38', '#b4654a', '#7c4a44', '#c9a58a'], roof: 'flat', rc: '#3c3438', brick: true },
  losangeles: { w: ['#f0d2a8', '#e8a48a', '#a8cfc4', '#f4e6c8'], roof: 'tile', rc: '#c0603e' },
  other: { w: ['#e3b98f', '#c97a62', '#efe0bd', '#9db8b4', '#b9a0b8'], roof: 'tile', rc: '#a85540' },
};

/* ---------------------------------------------------------------- sahne bağlamı */
function context(t) {
  const night = t.time === 'night', sunset = t.time === 'sunset';
  const R = rng((t.seed | 0) * 97 + 13);
  const group = new T.Group(); group.name = 'kent-' + t.venue;
  const C = {
    t, R, group, night, sunset, snow: !!t.snow, city: CITY[t.city?.id] || CITY.other, c: t.city?.c || '#c0392b',
    haze: night ? '#2b3262' : sunset ? '#e79c8c' : '#c3dcef',
    far: new Bag(), near: new Bag(), glow: new Bag(), ups: [],
  };
  // uzaktakiler ufuk rengine karışır: derinlik
  C.air = (c, z) => mix(c, C.haze, Math.max(0, Math.min(.68, (-z - 13) / 62)));
  C.add = (geo, mat, cast = false, recv = false) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; group.add(m); return m; };
  C.inst = (geo, mat, list) => {
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); o.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (p.c) m.setColorAt(i, new T.Color(p.c)); });
    m.frustumCulled = false; group.add(m); return m;
  };
  C.leaves = [];
  return C;
}

/* ---------------------------------------------------------------- saha zemini */
function detailTexture(C, pat) {
  const W = 1024, H = 1024, [cv, g] = canvas(W, H), R = rng(C.t.seed * 31 + 7);
  // dünya: x -16..24, z -10..6
  const X = x => (x + 16) / 40 * W, Z = z => (z + 10) / 16 * H, mx = W / 40, mz = H / 16;
  const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  g.fillStyle = grey(235); g.fillRect(0, 0, W, H);
  const speck = (n, lo, hi, a, s) => { for (let i = 0; i < n; i++) { g.fillStyle = grey((lo + R() * (hi - lo)) | 0, a); g.fillRect(R() * W, R() * H, s * (.5 + R()), s * 1.8 * (.5 + R())); } };
  const blot = (n, v, a, rmin, rmax) => { for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, r = rmin + R() * (rmax - rmin); g.save(); g.translate(x, y); g.scale(1, mz / mx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, grey(v, a)); gr.addColorStop(1, grey(v, 0)); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } };
  const crack = (n, a) => { g.strokeStyle = grey(70, a); g.lineWidth = 1.6; for (let i = 0; i < n; i++) { let x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += 4 + R() * 16; y += (R() - .5) * 34; g.lineTo(x, y); } g.stroke(); } };
  const grid = (sx, sz, a, v, stagger) => {
    g.fillStyle = grey(v, a);
    let row = 0;
    for (let z = -10; z < 6; z += sz, row++) {
      g.fillRect(0, Z(z), W, 3);
      for (let x = -16 + (stagger && row % 2 ? sx / 2 : 0); x < 24; x += sx) g.fillRect(X(x), Z(z), 1.6, sz * mz);
    }
  };
  const tiles = (sx, sz, amp, stagger) => { let row = 0; for (let z = -10; z < 6; z += sz, row++) for (let x = -16 - (stagger && row % 2 ? sx / 2 : 0); x < 24; x += sx) { const v = R(); g.fillStyle = grey(v < .5 ? 40 : 255, Math.abs(v - .5) * amp); g.fillRect(X(x), Z(z), sx * mx, sz * mz); } };
  if (pat === 'parke') {
    for (let z = -10; z < 6; z += .2) {
      let x = -16 - R() * 2;
      while (x < 24) { const len = 1 + R() * 2.2, v = R(); g.fillStyle = grey(v < .5 ? 90 : 255, Math.abs(v - .5) * .42); g.fillRect(X(x), Z(z), len * mx, .2 * mz); g.fillStyle = grey(70, .4); g.fillRect(X(x), Z(z), 1.2, .2 * mz); x += len; }
      g.fillStyle = grey(80, .26); g.fillRect(0, Z(z), W, 1);
      for (let k = 0; k < 14; k++) { g.fillStyle = grey(90, .18); g.fillRect(R() * W, Z(z) + 2 + R() * 8, 20 + R() * 70, 1); }
    }
    for (const x of [-9, 0, 6, 13]) { const gr = g.createLinearGradient(X(x - .8), 0, X(x + .8), 0); gr.addColorStop(0, grey(255, 0)); gr.addColorStop(.5, grey(255, .22)); gr.addColorStop(1, grey(255, 0)); g.fillStyle = gr; g.fillRect(X(x - .8), 0, 1.6 * mx, H); }
  } else {
    blot(70, 90, .13, 20, 120); blot(50, 255, .16, 20, 90);
    if (pat === 'tas') { tiles(.9, .55, .3, true); grid(.9, .55, .34, 90, true); crack(10, .25); }
    else if (pat === 'karo') { tiles(.8, .8, .16); let r = 0; for (let z = -10; z < 6; z += .8, r++) for (let x = -16 + (r % 2) * .8; x < 24; x += 1.6) { g.fillStyle = grey(80, .12); g.fillRect(X(x), Z(z), .8 * mx, .8 * mz); } grid(.8, .8, .3, 255); crack(5, .2); }
    else if (pat === 'beton') { tiles(3, 2.4, .12); grid(3, 2.4, .5, 80); crack(16, .35); blot(30, 60, .14, 10, 40); }
    else if (pat === 'tartan') { speck(16000, 120, 255, .28, 2); speck(5000, 40, 90, .22, 2); }
    else if (pat === 'asfalt') { speck(15000, 80, 255, .28, 2); speck(5000, 30, 80, .3, 2); crack(22, .45); g.fillStyle = grey(80, .18); for (let i = 0; i < 4; i++) { g.save(); g.translate(R() * W, R() * H); g.rotate((R() - .5) * .2); g.fillRect(0, 0, 60 + R() * 100, 30 + R() * 60); g.restore(); } }
    else { speck(7000, 100, 255, .2, 2); crack(7, .22); }
  }
  // aşınma: potanın altı ve serbest atış çizgisi
  for (const [x, z, r] of [[11, 0, 70], [6, .2, 46], [2.6, 0, 40], [13, -1, 50]]) { g.save(); g.translate(X(x), Z(z)); g.scale(1, mz / mx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, grey(255, pat === 'parke' ? .12 : .24)); gr.addColorStop(1, grey(255, 0)); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
  if (pat !== 'parke') { g.strokeStyle = grey(60, .14); g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = X(-4 + R() * 18), y = Z(-2 + R() * 4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + 2, x + 12 + R() * 14, y - 3 + R() * 6); g.stroke(); } }
  if (C.snow) { blot(90, 255, .55, 15, 60); speck(2500, 250, 255, .8, 3); }
  return tex(cv);
}

function court(C) {
  const { t } = C, F = t.floor;
  const pat = F.pat ?? { sokak: 'asfalt', yol: 'asfalt', parke: 'parke', salon: 'parke', meydan: 'tas' }[t.floorKey] ?? t.floorKey;
  const map = detailTexture(C, pat);
  const uv = (x, z) => [(x + 16) / 40, 1 - (z + 10) / 16];
  const fl = new T.Color(F.floor), dk = new T.Color(F.dark), b = new Bag();
  if (C.snow) { fl.lerp(new T.Color('#ffffff'), .12); dk.lerp(new T.Color('#ffffff'), .08); }
  const apron = fl.clone().lerp(t.venue === 'salon' ? new T.Color(C.c) : new T.Color('#2a2a30'), t.venue === 'salon' ? .55 : .2);
  b.flat(apron, -34, 44, t.venue === 'salon' ? -9.4 : -7.8, t.venue === 'salon' ? 30 : 4.6, -.004);
  b.flat(fl, COURT.x0, COURT.x1, COURT.z0, COURT.z1, 0);
  b.flat(dk, 4.7, COURT.x1, -2.45, 2.45, .002);
  const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: pat === 'parke' ? .36 : .92, metalness: 0 });
  C.add(b.build(uv), m, false, true);

  const L = new Bag(), lc = new T.Color(F.line), y = .005, w = .085;
  const seg = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; L.quad(lc, [x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz]); };
  const arc = (cx, cz, r, a0, a1, dash) => { const n = Math.ceil(Math.abs(a1 - a0) * r / .28); for (let i = 0; i < n; i++) { if (dash && i % 2) continue; const a = a0 + (a1 - a0) * i / n, c = a0 + (a1 - a0) * (i + 1.04) / n; seg(cx + Math.cos(a) * r, cz + Math.sin(a) * r, cx + Math.cos(c) * r, cz + Math.sin(c) * r); } };
  const { x0, x1, z0, z1 } = COURT;
  seg(x0, z0, x1, z0); seg(x0, z1, x1, z1); seg(x1, z0, x1, z1); seg(x0, z0, x0, z1);
  seg(4.7, -2.45, x1, -2.45); seg(4.7, 2.45, x1, 2.45); seg(4.7, -2.45, 4.7, 2.45);
  arc(4.7, 0, 1.8, PI / 2, PI * 1.5); arc(4.7, 0, 1.8, -PI / 2, PI / 2, true);
  for (const d of [1.75, 2.6, 3.45, 4.3]) for (const s of [-1, 1]) seg(x1 - d, s * 2.45, x1 - d, s * 2.68);
  const a = Math.asin(5.9 / 6.75);
  arc(13.4, 0, 6.75, PI - a, PI + a);
  for (const s of [-1, 1]) seg(13.4 - Math.cos(a) * 6.75, s * 5.9, x1, s * 5.9);
  seg(-2, z0, -2, z1); arc(-2, 0, 1.8, 0, PI * 2);
  C.add(L.build(), new T.MeshLambertMaterial({ vertexColors: true }), false, true);
}

/* ---------------------------------------------------------------- çevre zemini */
function surround(C, color, { z0 = -90, z1 = -7.8, kind = 'slab' } = {}) {
  const [cv, g] = canvas(512, 512), R = rng(C.t.seed + 41);
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3500; i++) { const v = 90 + R() * 165 | 0; g.fillStyle = `rgba(${v},${v},${v},.3)`; g.fillRect(R() * 512, R() * 512, 3, 3); }
  const n = kind === 'cobble' ? 10 : 4, s = 512 / n;
  for (let j = 0; j < n; j++) for (let i = -1; i < n; i++) {
    const x = i * s + (j % 2) * s / 2, v = R();
    g.fillStyle = v < .5 ? `rgba(60,50,50,${(.5 - v) * .3})` : `rgba(255,255,255,${(v - .5) * .4})`;
    g.beginPath(); g.roundRect(x + 3, j * s + 3, s - 6, s - 6, kind === 'cobble' ? 16 : 5); g.fill();
    g.strokeStyle = 'rgba(70,60,60,.35)'; g.lineWidth = 3; g.stroke();
  }
  const map = tex(cv, true), b = new Bag();
  const col = C.snow ? mix(color, '#eef4ff', .7) : new T.Color(color);
  b.flat(col, -90, 110, z0, z1, -.008);
  b.flat(col.clone().multiplyScalar(.88), -90, 110, 4.6, 45, -.008);
  C.add(b.build((x, z) => [x / 5, z / 5]), new T.MeshLambertMaterial({ map, vertexColors: true }), false, true);
  // ön tarafta küçük taşlar
  for (let i = 0; i < 60; i++) { const x = -10 + C.R() * 32, z = 4.7 + C.R() * 3; C.far.ball(mix(color, '#777', .5), .05, .025, .04, x, .01, z, 5, 3); }
  if (C.snow) for (let i = 0; i < 46; i++) { const x = -20 + C.R() * 52, z = i % 3 ? -7.9 - C.R() * 1.4 : 4.9 + C.R() * 1.5; C.far.dome('#eef4ff', .4 + C.R() * .8, .08 + C.R() * .18, .3 + C.R() * .3, x, -.01, z, 9); }
}

/* ---------------------------------------------------------------- küçük parçalar */
function tree(C, x, z, s = 1, planter = true) {
  const R = C.R, B = z > -9.5 ? C.near : C.far, trunk = C.air('#6f4a32', z);
  if (planter) { B.cyl(C.air('#a85c42', z), .52 * s, .4 * s, .55 * s, x, .27 * s, z, 12); B.torus(C.air('#c4755a', z), .52 * s, .07 * s, x, .55 * s, z, PI / 2); }
  B.cyl(trunk, .08 * s, .14 * s, 1.7 * s, x, 1.2 * s, z, 7);
  for (const d of [-1, 1]) B.rod(trunk, [x, 1.5 * s, z], [x + d * .45 * s, 2.3 * s, z], .05 * s);
  const hue = C.sunset ? ['#8a9a3c', '#a9983a', '#6e8a40'] : ['#4f9a4a', '#66ac4c', '#3f8550', '#7fb652'];
  const tone = pick(R, hue);
  for (let i = 0; i < 12; i++) {
    const a = R() * PI * 2, r = i < 2 ? 0 : (.35 + R() * .45) * s, yy = 2.55 * s + (R() - .4) * .9 * s + (i < 2 ? .35 * s : 0), rr = (.38 + R() * .24) * s;
    C.leaves.push({ x: x + Math.cos(a) * r, y: yy, z: z + Math.sin(a) * r * .6, s: rr, ry: R() * 6, c: C.air(mix(tone, '#d8e070', Math.max(0, (yy - 2.4 * s) * .25) + R() * .08), z) });
    if (C.snow && i % 4 === 0) C.far.dome('#eef4ff', rr * .8, rr * .5, rr * .8, x + Math.cos(a) * r, yy + rr * .55, z + Math.sin(a) * r * .6, 8);
  }
}
function bush(C, x, y, z, s) { for (let i = 0; i < 4; i++) C.leaves.push({ x: x + (i - 1.5) * s * .55, y: y + (i % 2) * s * .3, z: z + C.R() * .1, s: s * (.55 + C.R() * .25), ry: C.R() * 6, c: C.air(pick(C.R, ['#4c9148', '#6aa84a', '#3d7d4c']), z) }); }
function foliage(C) {
  if (!C.leaves.length) return;
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .16 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8 + v.x * 5); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  // köşeleri paylaşmayan geometride yumuşak gölge: normal = konum yönü
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  C.inst(g, new T.MeshLambertMaterial({ emissive: C.night ? '#050a10' : '#0a1606' }), C.leaves);
}
function lamp(C, x, z, h = 4.4) {
  const B = z > -9.5 ? C.near : C.far, iron = C.air('#2f3a48', z);
  B.cyl(iron, .14, .2, .35, x, .17, z); B.cyl(iron, .055, .085, h, x, h / 2, z, 8);
  B.torus(iron, .12, .03, x, .4, z, PI / 2);
  B.cyl(iron, .2, .06, .1, x, h + .03, z, 8);
  const glass = C.night ? '#ffd68a' : C.sunset ? '#e8b060' : '#e9f2f4';
  (C.night || C.sunset ? C.glow : B).cyl(glass, .24, .17, .42, x, h + .29, z, 8);
  B.cyl(iron, .04, .34, .24, x, h + .62, z, 8); B.ball(iron, .06, .06, .06, x, h + .78, z, 6, 4);
  if (C.snow) B.cyl('#eef4ff', .05, .34, .12, x, h + .72, z, 8);
}
function bench(C, x, z) {
  const B = C.near, wood = '#b0733f', iron = '#33404d';
  for (let i = 0; i < 3; i++) { B.box(wood, 1.9, .06, .13, x, .48, z - .16 + i * .16); B.box(wood, 1.9, .12, .05, x, .66 + i * .15, z - .3 - i * .025, -.18); }
  for (const d of [-.8, .8]) { B.box(iron, .07, .48, .46, x + d, .24, z); B.box(iron, .06, .55, .06, x + d, .73, z - .3, -.18); }
}
function bin(C, x, z) { const B = C.near; B.cyl('#3f7a5c', .28, .23, .75, x, .39, z, 12); B.cyl('#2f5c46', .32, .32, .08, x, .8, z, 12); B.torus('#e0c070', .262, .018, x, .55, z, PI / 2); }
function car(C, x, z, color, dir) {
  const B = C.far, col = C.air(color, z), d = dir;
  const s = new T.Shape(); s.moveTo(-1.75 * d, .38); s.lineTo(1.7 * d, .38); s.quadraticCurveTo(1.98 * d, .45, 1.9 * d, .82); s.quadraticCurveTo(1.82 * d, 1.02, 1.1 * d, 1.08); s.quadraticCurveTo(.75 * d, 1.72, .2 * d, 1.74); s.lineTo(-.75 * d, 1.72); s.quadraticCurveTo(-1.3 * d, 1.66, -1.45 * d, 1.14); s.quadraticCurveTo(-1.95 * d, 1.08, -1.9 * d, .75); s.quadraticCurveTo(-1.9 * d, .4, -1.75 * d, .38);
  B.shape(col, s, 1.5, x, 0, z - .75, .16, 6);
  const glass = C.air(C.night ? '#27314a' : '#9cc6de', z);
  const win = pts => { const w = new T.Shape(pts.map(p => new T.Vector2(p[0] * d, p[1]))); B.shape(glass, w, .04, x, 0, z + .73, 0, 2); };
  win([[-.1, 1.15], [.9, 1.15], [.62, 1.55], [.2, 1.62], [-.1, 1.62]]); win([[-1.22, 1.15], [-.24, 1.15], [-.24, 1.62], [-.95, 1.6]]);
  for (const wx of [-1.15, 1.18]) { B.cyl('#20222a', .4, .4, .28, x + wx * d, .4, z + .7, 14, PI / 2); B.cyl('#c9ced6', .2, .2, .3, x + wx * d, .4, z + .72, 10, PI / 2); B.torus(col, .44, .06, x + wx * d, .42, z + .76, 0, 0, 0, PI); }
  (C.night ? C.glow : B).ball('#ffe9b0', .09, .11, .1, x + 1.88 * d, .76, z + .6, 8, 5);
  B.ball('#d94a3a', .07, .1, .1, x - 1.88 * d, .82, z + .6, 8, 5);
  if (C.snow) B.box('#eef4ff', 1.1, .12, 1.45, x - .25 * d, 1.8, z);
}

/* ---------------------------------------------------------------- binalar */
function windowAt(C, B, x, y, z, w, h, frame, opt = {}) {
  const lit = C.night ? C.R() < .5 : C.sunset && C.R() < .18;
  B.box(frame, w + .18, h + .16, .1, x, y, z + .02);
  const pane = lit ? pick(C.R, ['#ffd27a', '#ffc066', '#ffe4a8', '#e8a060']) : C.air(C.night ? '#1c2648' : C.sunset ? '#8a6a82' : '#557f9e', z);
  (lit ? C.glow : B).box(pane, w, h, .08, x, y, z + .05);
  B.box(frame, .05, h, .04, x, y, z + .1); B.box(frame, w, .05, .04, x, y + h * .18, z + .1);
  B.box(frame, w + .34, .1, .24, x, y - h / 2 - .1, z + .1);
  if (C.snow) B.box('#eef4ff', w + .3, .08, .24, x, y - h / 2 - .02, z + .1);
  if (opt.shutter) for (const s of [-1, 1]) { B.box(opt.shutter, w * .42, h + .08, .07, x + s * (w * .73), y, z + .07); for (let i = -2; i <= 2; i++) B.box(mix(opt.shutter, '#000', .2), w * .36, .03, .03, x + s * w * .73, y + i * h * .17, z + .12); }
}
function snowCap(C, B, w, d, x, y, z) { if (C.snow) { B.box('#eef4ff', w, .16, d, x, y + .08, z); for (let i = 0; i < w / 2; i++) B.dome('#eef4ff', .45, .14, d * .4, x - w / 2 + .6 + i * 2, y + .12, z, 7); } }
function roof(C, B, x, y, z, w, d, style, color, wall) {
  const c = C.air(color, z), hi = C.air(mix(color, '#ffffff', .25), z), zf = z + d / 2;
  const trim = C.air('#efe6d4', z);
  if (style === 'flat') {
    B.box(trim, w + .2, .22, d + .2, x, y + .11, z); B.box(wall, w, .45, .18, x, y + .42, zf - .1); B.box(trim, w + .1, .1, .3, x, y + .68, zf - .1);
    snowCap(C, B, w, .34, x, y + .72, zf - .1);
  } else if (style === 'tile' || style === 'gable') {
    const h = style === 'tile' ? 1.15 : 1.8, o = .3, a = [x - w / 2 - o, y, zf + o], b = [x + w / 2 + o, y, zf + o];
    if (style === 'tile') {
      const r0 = [x - w / 2 + .7, y + h, z], r1 = [x + w / 2 - .7, y + h, z];
      B.quad(c, a, b, r1, r0); B.tri(C.air(mix(color, '#000', .2), z), b, [x + w / 2 + o, y, z - d / 2], r1); B.tri(c, [x - w / 2 - o, y, z - d / 2], a, r0);
      for (let i = 0; i <= (w + .6) / .42; i++) { const px = x - w / 2 - o + i * .42, k = (px - x) / (w / 2 + o), top = Math.max(-1, Math.min(1, k)) * (w / 2 - .7); B.rod(hi, [px, y + .04, zf + o], [x + top, y + h + .02, z + .02], .035, 4); }
      B.rod(hi, r0, r1, .1);
      snowCap(C, B, w - 1.4, .5, x, y + h, z);
    } else { // üçgen alınlık, cepheye bakar
      const top = y + h;
      B.tri(wall, [x - w / 2, y, zf], [x + w / 2, y, zf], [x, top, zf]);
      for (const s of [-1, 1]) {
        B.rod(c, [x + s * (w / 2 + .25), y, zf + .1], [x, top + .12, zf + .1], .13, 6);
        const p = [x + s * (w / 2 + .25), y, zf], q = [x, top + .12, zf], r = [x, top + .12, z - d / 2], e = [x + s * (w / 2 + .25), y, z - d / 2];
        s > 0 ? B.quad(c, p, e, r, q) : B.quad(c, p, q, r, e);
        if (C.snow) B.rod('#eef4ff', [x + s * (w / 2 + .2), y + .16, zf + .1], [x, top + .28, zf + .1], .11, 6);
      }
      windowAt(C, B, x, y + h * .36, zf, .5, .55, trim);
    }
    B.box(trim, w + .3, .14, .25, x, y - .02, zf + .05);
  } else if (style === 'mansard') {
    const s = new T.Shape([new T.Vector2(-w / 2 - .15, 0), new T.Vector2(w / 2 + .15, 0), new T.Vector2(w / 2 - .45, 1.35), new T.Vector2(-w / 2 + .45, 1.35)]);
    B.shape(c, s, d, x, y, z - d / 2, .06);
    B.box(trim, w + .35, .18, d + .3, x, y, z); B.box(hi, w - .8, .1, d + .1, x, y + 1.4, z);
    for (let i = 0; i < Math.floor(w / 1.8); i++) { const px = x - w / 2 + (i + .5) * w / Math.floor(w / 1.8); windowAt(C, B, px, y + .62, zf, .48, .6, trim); B.dome(c, .46, .28, .3, px, y + 1.0, zf, 8); }
    snowCap(C, B, w - .9, d * .7, x, y + 1.45, z);
  } else if (style === 'pagoda') {
    for (let k = 0; k < 2; k++) {
      const ww = w + .7 - k * 1.6, yy = y + k * .85;
      const s = new T.Shape(); s.moveTo(-ww / 2 - .35, .28); s.quadraticCurveTo(-ww / 2, 0, -ww / 2 + .6, 0); s.lineTo(ww / 2 - .6, 0); s.quadraticCurveTo(ww / 2, 0, ww / 2 + .35, .28); s.quadraticCurveTo(ww * .32, .32, ww * .25, .8); s.lineTo(-ww * .25, .8); s.quadraticCurveTo(-ww * .32, .32, -ww / 2 - .35, .28);
      B.shape(c, s, d + .4 - k * .8, x, yy, z - d / 2 - .2 + k * .4, 0, 5);
      B.rod(hi, [x - ww * .25, yy + .82, z], [x + ww * .25, yy + .82, z], .08);
    }
    snowCap(C, B, w * .45, d * .5, x, y + 1.68, z);
  }
}
function railing(B, c, x, y, z, w, h = .75) { B.box(c, w, .07, .07, x, y + h, z); B.box(c, w, .05, .05, x, y + .06, z); for (let i = 0; i <= Math.round(w / .24); i++) B.box(c, .035, h, .035, x - w / 2 + i * w / Math.round(w / .24), y + h / 2, z); }
function awning(C, x, y, z, w, color) {
  const B = C.far, n = Math.round(w / .36);
  for (let i = 0; i < n; i++) { const c = C.air(i % 2 ? '#f4ecd8' : color, z), px = x - w / 2 + (i + .5) * w / n; B.box(c, w / n, .05, .95, px, y, z + .43, .42); B.ball(c, w / n / 2, .11, .03, px, y - .22, z + .86, 6, 4); }
  if (C.snow) B.box('#eef4ff', w, .07, .5, x, y + .2, z + .22, .42);
}
// dükkân tabelası: uydurma simgeler (ekmek, fincan, çiçek, balık, top)
function icon(C, kind, x, y, z) {
  const B = C.far;
  B.cyl(C.air('#f6ead0', z), .42, .42, .08, x, y, z, 18, PI / 2); B.torus(C.air('#6a4636', z), .42, .045, x, y, z + .05);
  const f = z + .09;
  if (kind === 0) { B.ball('#d9913f', .27, .15, .08, x, y - .02, f, 10, 6); for (const d of [-.11, 0, .11]) B.box('#8a521f', .03, .16, .04, x + d, y + .04, f + .07, 0, 0, -.5); }
  else if (kind === 1) { B.cyl('#b9483c', .17, .12, .24, x - .03, y - .05, f, 10); B.torus('#b9483c', .08, .025, x + .16, y - .04, f); for (const d of [-.07, .04]) B.rod('#8a7a70', [x + d, y + .12, f], [x + d + .05, y + .27, f], .018); }
  else if (kind === 2) { for (let i = 0; i < 6; i++) B.ball('#d65a82', .1, .1, .05, x + Math.cos(i * PI / 3) * .16, y + Math.sin(i * PI / 3) * .16, f, 7, 5); B.ball('#f2c23c', .09, .09, .07, x, y, f + .02, 8, 5); }
  else if (kind === 3) { B.ball('#3f86b0', .22, .13, .06, x - .05, y, f, 10, 6); B.tri('#3f86b0', [x + .12, y, f + .04], [x + .32, y - .15, f + .04], [x + .32, y + .15, f + .04]); B.ball('#222', .03, .03, .03, x - .16, y + .03, f + .06, 5, 4); }
  else { B.ball('#e8761f', .25, .25, .07, x, y, f, 12, 8); B.box('#4a2008', .5, .025, .02, x, y, f + .08); B.box('#4a2008', .025, .5, .02, x, y, f + .08); }
}
// sokak evi
function house(C, x, z, w, floors, wallHex, o = {}) {
  const B = C.far, R = C.R, d = 3, wall = C.air(wallHex, z), zf = z + d / 2, FH = 2.55, H = floors * FH + .4, city = C.city;
  const trim = C.air('#f1e7d2', z), shutter = C.air(pick(R, ['#3f7a78', '#8a4a3a', '#4f6a9a', '#5f8a54']), z);
  B.box(wall, w, H, d, x, H / 2, z);
  B.box(C.air(mix(wallHex, '#54464a', .45), z), w + .06, .55, d + .06, x, .27, z);
  if (city.brick || R() < .25) { // tuğla dokusu: seyrek çıkıntılı tuğlalar
    const bc = [C.air(mix(wallHex, '#000', .14), z), C.air(mix(wallHex, '#fff', .14), z)];
    for (let i = 0; i < w * floors * 1.8; i++) { const row = Math.floor(R() * (H - .7) / .2); B.box(pick(R, bc), .34, .12, .02, x - w / 2 + .2 + R() * (w - .4), .65 + row * .2, zf + .01); }
  } else for (let i = 0; i < 5; i++) B.ball(C.air(mix(wallHex, '#fff', .1), z), .3 + R() * .5, .18 + R() * .3, .02, x + (R() - .5) * (w - 1.4), .9 + R() * (H - 1.8), zf - .005, 7, 3);
  const cols = Math.max(2, Math.floor(w / 1.7));
  for (let f = o.shop ? 1 : 0; f < floors; f++) {
    const y = f * FH + 1.6, balc = f > 0 && R() < .5, one = Math.floor(R() * cols);
    B.box(trim, w + .12, .1, .12, x, f * FH + .45, zf);
    for (let i = 0; i < cols; i++) {
      const px = x - w / 2 + (i + .5) * w / cols, isB = balc && i === one;
      windowAt(C, B, px, isB ? y - .2 : y, zf, .68, isB ? 1.45 : 1.05, trim, { shutter: !isB && R() < .45 ? shutter : null });
      if (isB) { B.box(C.air('#cbbba2', z), 1.45, .12, .7, px, y - 1.03, zf + .34); railing(B, C.air('#39434e', z), px, y - .97, zf + .66, 1.4); for (const s of [-.7, .7]) B.box(C.air('#39434e', z), .04, .75, .66, px + s, y - .6, zf + .33); bush(C, px - .2, y - .8, zf + .5, .18); snowCap(C, B, 1.4, .3, px, y - .2, zf + .66); }
      else if (R() < .2) { B.box(C.air('#a85c42', z), .7, .18, .22, px, y - .7, zf + .16); bush(C, px, y - .55, zf + .2, .14); }
    }
  }
  if (o.shop) {
    const awc = pick(R, ['#c4483c', '#2f8a80', '#d99a2b', '#5468b0']);
    B.box(C.air('#4a3a3a', z), w - .5, 2.05, .1, x, 1.2, zf + .02);
    const lit = C.night || C.sunset, gw = w - 1.9;
    (lit ? C.glow : B).box(lit ? '#e8a862' : C.air('#8fb4c4', z), gw, 1.4, .08, x - .5, 1.3, zf + .07);
    for (let i = 0; i <= 2; i++) B.box(trim, .08, 1.5, .1, x - .5 - gw / 2 + i * gw / 2, 1.3, zf + .12);
    B.box(trim, gw + .16, .1, .14, x - .5, .58, zf + .12);
    for (let i = 0; i < gw / .4; i++) B.ball(pick(R, ['#d9913f', '#c4483c', '#7fae48', '#e0c04c']), .13, .13, .06, x - .3 - gw / 2 + i * .4, .72, zf + .14, 5, 4);
    B.box(C.air('#7a4a36', z), .8, 1.85, .12, x + w / 2 - .75, 1.1, zf + .08); B.ball('#e0c070', .05, .05, .05, x + w / 2 - 1.02, 1.1, zf + .17, 6, 4);
    awning(C, x, 2.5, zf, w - .4, awc);
    icon(C, Math.floor(R() * 5), x + (R() < .5 ? -1 : 1) * w * .22, 3.02, zf + .12);
  } else { B.box(C.air('#7a4a36', z), .9, 1.8, .1, x + w * .27, .9, zf + .08); B.dome(trim, .6, .28, .2, x + w * .27, 1.8, zf + .08, 10); }
  // oluk borusu
  B.cyl(C.air('#6d7480', z), .055, .055, H, x - w / 2 + .12, H / 2, zf + .08, 6);
  const style = o.roof || city.roof;
  roof(C, B, x, H, z, w, d, style, city.rc, wall);
  if (city.accent && R() < .22) { const ty = H + .5; B.cyl(wall, .65, .65, 1, x, ty, z, 12); if (city.accent === 'onion') { B.ball(C.air(city.rc, z), .72, .7, .72, x, ty + .95, z, 12, 9); B.cyl(C.air(city.rc, z), .02, .42, .8, x, ty + 1.75, z, 10); } else B.dome(C.air(city.rc, z), .8, .85, .8, x, ty + .5, z); B.cyl('#d9b04c', .02, .03, .7, x, ty + 2.2, z, 5); }
  else if (R() < .5) { const cx = x + (R() - .5) * w * .5; B.box(C.air('#9a5a48', z), .4, .9, .4, cx, H + 1, z - .6); B.box(trim, .52, .12, .52, cx, H + 1.5, z - .6); snowCap(C, B, .5, .5, cx, H + 1.55, z - .6); }
}
function farRow(C, z, hmin, hmax, x0 = -36, x1 = 48) {
  const R = C.R, B = C.far;
  for (let x = x0; x < x1;) {
    const w = 3 + R() * 3.4, centre = x > -2 && x < 14, h = hmin + R() * (hmax - hmin) * (centre ? .35 : 1), zz = z - R() * 2;
    const wall = pick(R, C.city.w), wc = C.air(wall, zz);
    B.box(wc, w - .15, h, 3, x + w / 2, h / 2, zz);
    for (let yy = 1.6; yy < h - .8; yy += 1.9) for (let px = x + .8; px < x + w - .7; px += 1.25) {
      const lit = C.night && R() < .4;
      (lit ? C.glow : B).box(lit ? mix('#ffc870', C.haze, .25) : C.air(C.night ? '#202c52' : '#62809c', zz), .55, .85, .06, px, yy, zz + 1.52);
    }
    const st = C.city.roof === 'tile' ? 'tile' : C.city.roof;
    if (st === 'flat') { B.box(C.air('#e8ddc8', zz), w, .22, 3.2, x + w / 2, h + .1, zz); if (R() < .5) B.cyl(C.air('#8a6a58', zz), .5, .5, .9, x + w / 2 + R() - .5, h + .65, zz, 9); snowCap(C, B, w - .3, 2, x + w / 2, h + .2, zz); }
    else roof(C, B, x + w / 2, h, zz, w - .2, 3, st, C.city.rc, wc);
    x += w;
  }
}
function chainLink(C, x0, x1, z, y0, y1, color, step = .34, opacity = .6) {
  const b = new Bag(), W = .011, h = y1 - y0;
  const seg = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * W, ny = (bx - ax) / l * W; b.quad(color, [ax - nx, ay - ny, z], [bx - nx, by - ny, z], [bx + nx, by + ny, z], [ax + nx, ay + ny, z]); };
  for (let s = x0 - h; s < x1; s += step) { const t0 = Math.max(0, x0 - s), t1 = Math.min(h, x1 - s); if (t1 > t0) { seg(s + t0, y0 + t0, s + t1, y0 + t1); seg(s + t0, y1 - t0, s + t1, y1 - t1); } }
  C.add(b.build(), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }));
}
function mural(C, x, y, z, w, h) {
  const [cv, g] = canvas(1024, 256), R = rng(C.t.seed * 7 + 3);
  const base = pick(R, ['#d9c3a0', '#b9c9c4', '#d8b7a8', '#c5bfd4']);
  g.fillStyle = base; g.fillRect(0, 0, 1024, 256);
  const cols = ['#c9705c', '#4f8a92', '#d9a24c', '#7a6aa0', '#8aa66a', '#f0e4cc'];
  g.globalAlpha = .82;
  for (let i = 0; i < 12; i++) { g.fillStyle = pick(R, cols); const px = R() * 1024, py = R() * 256, r = 40 + R() * 100, k = R() * 3 | 0; g.beginPath(); if (k === 0) g.arc(px, py, r, 0, 7); else if (k === 1) { g.moveTo(px - r, py + r); g.lineTo(px, py - r); g.lineTo(px + r, py + r * .6); } else g.arc(px, 256, r * 1.3, PI, 0); g.fill(); }
  g.lineWidth = 18; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.strokeStyle = pick(R, cols); g.beginPath(); let px = R() * 200, py = 40 + R() * 180; g.moveTo(px, py); for (let k = 0; k < 4; k++) { g.quadraticCurveTo(px + 110, py + (k % 2 ? -110 : 110), px + 220, py); px += 220; } g.stroke(); }
  g.globalAlpha = 1;
  const bx = 180 + R() * 660;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx + s * 52, 68); g.quadraticCurveTo(bx + s * 12, 120, bx + s * 52, 172); g.stroke(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,250,240' : '60,40,30'},.1)`; g.fillRect(R() * 1024, R() * 256, 3, 3); }
  const m = C.add(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex(cv) })); m.position.set(x, y, z);
}
// ip üstünde çamaşır (rüzgârda sallanır)
function laundry(C, x0, x1, y, z) {
  const R = C.R, b = new Bag(), n = Math.floor((x1 - x0) / .75);
  const sag = k => y - Math.sin(k * PI) * .25;
  for (let i = 0; i < 8; i++) C.far.rod(C.air('#4a4a50', z), [x0 + (x1 - x0) * i / 8, sag(i / 8), z], [x0 + (x1 - x0) * (i + 1) / 8, sag((i + 1) / 8), z], .012, 4);
  for (let i = 0; i < n; i++) {
    const k = (i + .5) / n, px = x0 + (x1 - x0) * k, py = sag(k) - y, c = C.air(pick(R, ['#e8e2d4', '#c4564a', '#4f86b0', '#e0b244', '#7aa06a']), z);
    if (R() < .5) { const s = new T.Shape([[-.3, -.6], [.3, -.6], [.3, -.18], [.45, -.22], [.45, -.02], [.16, 0], [-.16, 0], [-.45, -.02], [-.45, -.22], [-.3, -.18]].map(p => new T.Vector2(...p))); b.shape(c, s, .02, px, py, 0); }
    else b.shape(c, rect(.45, .55 + R() * .35), .02, px, py - .72, 0);
  }
  const g = b.build(); const p = g.attributes.position; // boy sınırı
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -1.1) p.setY(i, -1.1);
  const m = C.add(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.position.set(0, y, z);
  C.ups.push((dt, t) => { m.rotation.x = Math.sin(t * 1.7) * .09 + Math.sin(t * 3.1) * .03; m.position.z = z; });
}
function cat(C, x, y, z) {
  const B = C.far, R = C.R, col = pick(R, ['#e08a3a', '#3a3540', '#d8d2c8', '#8a7a6a']), dk = mix(col, '#000', .25);
  B.ball(col, .3, .24, .2, x, y + .24, z, 12, 9); B.ball(col, .2, .28, .17, x + .16, y + .34, z, 10, 8);
  B.ball(col, .19, .17, .17, x + .22, y + .7, z + .02, 12, 9);
  for (const s of [-1, 1]) { B.cyl(col, .001, .075, .16, x + .22 + s * .11, y + .87, z, 4, 0, 0, -s * .3); B.ball('#f4f0b0', .032, .042, .02, x + .22 + s * .068, y + .72, z + .18, 6, 5); B.ball('#1a1a1a', .012, .032, .01, x + .22 + s * .068, y + .72, z + .2, 5, 4); B.ball(col, .07, .05, .1, x + .2 + s * .09, y + .04, z + .14, 7, 5); }
  B.ball('#d98a8a', .022, .018, .015, x + .22, y + .66, z + .19, 5, 4);
  const b = new Bag(); b.torus(col, .24, .05, -.22, 0, 0, 0, 0, PI * .9, PI * 1.1); b.ball(dk, .065, .065, .065, -.22 + Math.cos(PI * 2) * .24, Math.sin(PI * .9) * .24, 0, 6, 5);
  const tail = C.add(b.build(), new T.MeshLambertMaterial({ vertexColors: true })); tail.position.set(x - .02, y + .14, z + .1);
  C.ups.push((dt, t) => { tail.rotation.z = Math.sin(t * 2.2) * .28; });
}

/* ---------------------------------------------------------------- sokak */
function sokak(C) {
  const R = C.R, B = C.far, z = -8.7;
  surround(C, '#b4a99c', {});
  // yol
  B.flat(C.air(C.snow ? '#9aa4b4' : '#55565e', -11), -60, 70, -13, -9.6, -.002);
  for (let x = -40; x < 50; x += 2.4) B.flat('#cfc6a8', x, x + 1.2, -11.35, -11.22, .001);
  C.near.box('#cfc6b6', 80, .14, .3, 5, .07, -9.5); B.box('#cfc6b6', 80, .14, .3, 5, .07, -13.1);
  // tel örgü
  const post = '#5f7078';
  for (let x = -23.4; x < 33; x += 3.2) { C.near.cyl(post, .055, .055, 3.3, x, 1.65, z, 7); C.near.ball(post, .08, .08, .08, x, 3.32, z, 7, 5); if (C.snow) C.near.dome('#eef4ff', .11, .1, .11, x, 3.36, z, 7); }
  C.near.box(post, 58, .07, .07, 4.8, 3.22, z); C.near.box(post, 58, .05, .05, 4.8, .2, z);
  chainLink(C, -24, 34, z - .02, .2, 3.2, C.night ? '#8a98b8' : '#d5dde0', .34, .42);
  // ortada duvar resmi (sakin tonlar)
  const mx = 4 + R() * 4, mw = 11;
  B.box(C.air('#b7a48e', -13.8), mw + .4, 2.7, .5, mx, 1.35, -13.8); B.box(C.air('#e4d8c2', -13.8), mw + .7, .18, .7, mx, 2.75, -13.8);
  mural(C, mx, 1.4, -13.53, mw, 2.3);
  snowCap(C, B, mw + .5, .6, mx, 2.82, -13.8);
  cat(C, mx - mw / 2 + .9 + R() * 1.4, 2.84, -13.65);
  // evler
  let x = -25 + R() * 2;
  while (x < 36) {
    const w = 4.2 + R() * 2.4, cx = x + w / 2, mid = cx > -1 && cx < 13;
    const floors = mid ? 2 : 2 + (R() < .6 ? 1 : 0);
    const roofs = R() < .25 ? pick(R, ['flat', 'tile', 'gable']) : null;
    house(C, cx, -17.2 - R() * 1.2 - (mid ? 1.5 : 0), w - .12, floors, pick(R, C.city.w), { shop: R() < (mid ? .45 : .7), roof: roofs });
    x += w;
  }
  farRow(C, -28, 6, 11); farRow(C, -40, 7, 14);
  // park etmiş arabalar
  const cars = ['#c9533f', '#3f86a8', '#e0a93a', '#6f9a6a', '#d8d4cc', '#7a5a9a'];
  car(C, -4.3 + R() * 2, -10.6, pick(R, cars), 1);
  car(C, 14 + R() * 3, -10.6, pick(R, cars), R() < .5 ? 1 : -1);
  if (R() < .5) car(C, 23 + R() * 2, -10.6, pick(R, cars), -1);
  // ağaçlar
  for (const tx of [-7.5 + R(), -1.6 - R(), 12.6 + R(), 18.5 + R() * 2, 27 + R() * 2, -17 + R() * 3]) tree(C, tx, -13.0, 1.05 + R() * .3);
  lamp(C, -3.3 + R(), -7.9); lamp(C, 15.4 + R(), -7.9);
  lamp(C, -14, -9.3); lamp(C, 26, -9.3);
  const side = R() < .5;
  bench(C, side ? -.8 + R() : 12.4 + R(), -8.0); bin(C, side ? 13.4 + R() : -1.4 + R(), -8.0);
  for (const bx of [-13, -9, 1.5, 6, 10, 21, 25.5]) bush(C, bx + R(), .2, -9.25, .24 + R() * .1);
  const lx = R() < .5 ? -8.5 : 13.5;
  C.far.cyl('#5a626a', .06, .06, 4.9, lx, 2.45, -14.2, 6); C.far.cyl('#5a626a', .06, .06, 4.9, lx + 5, 2.45, -14.2, 6);
  laundry(C, lx, lx + 5, 4.75, -14.2);
}

/* ---------------------------------------------------------------- çatı */
function stringLights(C, a, b, n, sag, bulbs) {
  const at = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * PI) * sag, a[2] + (b[2] - a[2]) * k];
  for (let i = 0; i < 10; i++) C.far.rod('#2a2a30', at(i / 10), at((i + 1) / 10), .012, 4);
  for (let i = 1; i < n; i++) { const p = at(i / n); bulbs.push({ x: p[0], y: p[1] - .09, z: p[2], s: .075, sy: .1, c: pick(C.R, ['#ffd98a', '#ffb066', '#fff0c8']) }); }
}
function bulbsMesh(C, bulbs) {
  if (!bulbs.length) return;
  const k = C.night ? 1 : C.sunset ? .8 : .28;
  const m = new T.MeshLambertMaterial({ color: '#9a9284', emissive: '#ffcc77', emissiveIntensity: k * 1.3 });
  C.inst(new T.SphereGeometry(1, 6, 5), m, bulbs);
}
function cati(C) {
  const R = C.R, B = C.far, N = C.near, edge = -9.2;
  surround(C, pick(R, ['#8d8890', '#9a8f88', '#868e94']), { z0: edge });
  // parapet
  const pc = pick(R, ['#c9b9a2', '#b87a62', '#aab4ba']);
  N.box(pc, 110, .46, .34, 5, .23, edge); N.box('#e8ddc6', 110, .09, .48, 5, .5, edge);
  for (let x = -40; x < 52; x += .8) N.box(mix(pc, '#000', .18), .03, .4, .02, x, .23, edge + .18);
  snowCap(C, N, 60, .4, 5, .54, edge);
  B.box(mix(pc, '#000', .35), 110, 20, .3, 5, -10, edge - .2);
  // güvenlik ağı
  for (let x = -23; x < 34; x += 3.5) { N.cyl('#44525c', .045, .045, 3.4, x, 2.2, edge, 7); N.ball('#d9a03c', .075, .075, .075, x, 3.92, edge, 7, 5); }
  N.box('#44525c', 60, .05, .05, 5, 3.86, edge);
  chainLink(C, -24, 35, edge - .01, .55, 3.85, C.night ? '#7c88a8' : '#e6ecee', .5, .34);
  // aşağıdaki şehir: sıra sıra çatılar
  const rows = [[-15, -2.6, .1], [-21, -1.8, .7], [-28, -1.4, 1.4], [-37, -.6, 2.4], [-48, -.8, 3.2], [-62, -2, 3.6]];
  rows.forEach(([rz, lo, hi], ri) => {
    for (let x = -48 - R() * 3; x < 62;) {
      const w = 2.6 + R() * (3 + ri * .4), mid = x > 0 && x < 12;
      let top = lo + R() * (hi - lo);
      if (ri > 1 && !mid && R() < .14) top += 2 + R() * 3.5;
      const z = rz - R() * 2.5, wall = C.air(pick(R, C.city.w), z), cx = x + w / 2;
      B.box(wall, w - .2, top + 14, 3.4, cx, (top - 14) / 2, z);
      B.box(C.air('#e6dcc6', z), w - .05, .14, 3.55, cx, top + .05, z);
      B.box(C.air(mix(C.city.rc, '#888', .3), z), w - .5, .05, 3, cx, top + .13, z);
      for (let yy = top - .65; yy > top - 3.8; yy -= 1.05) for (let px = x + .55; px < x + w - .5; px += .85) {
        const lit = C.night && R() < .42;
        (lit ? C.glow : B).box(lit ? mix(pick(R, ['#ffc870', '#ffe0a0', '#a8d8ff']), C.haze, ri * .09) : C.air(C.night ? '#1c2750' : C.sunset ? '#7a6080' : '#56788f', z), .42, .56, .05, px, yy, z + 1.72);
      }
      const k = R();
      if (k < .18) { B.cyl(C.air('#8a5a42', z), .55, .55, .9, cx, top + .9, z, 10); B.cyl(C.air('#5a3a2c', z), .02, .65, .45, cx, top + 1.57, z, 10); for (const s of [-.35, .35]) B.box(C.air('#4a3428', z), .1, .5, .1, cx + s, top + .25, z); snowCap(C, B, .8, .8, cx, top + 1.55, z); }
      else if (k < .4) B.box(C.air('#c4c8cc', z), .9, .5, .9, cx + R() - .5, top + .4, z);
      else if (k < .55 && C.city.accent) B.dome(C.air(C.city.rc, z), w * .28, w * .3, 1.2, cx, top + .1, z);
      else if (k < .72) roof(C, B, cx, top + .1, z, w - .5, 2.8, C.city.roof === 'flat' ? 'tile' : C.city.roof, C.city.rc, wall);
      else { snowCap(C, B, w - .4, 2.6, cx, top + .15, z); if (ri < 2) B.cyl(C.air('#555', z), .03, .03, 1.1, cx, top + .65, z, 5); }
      x += w + R() * .5;
    }
  });
  // su deposu (ahşap fıçı)
  const tx = R() < .5 ? -4.2 - R() : 16.3 + R() * 1.5, tz = -8.2;
  for (const dx of [-.55, .55]) for (const dz of [-.4, .4]) N.box('#4a4048', .12, 1.6, .12, tx + dx, .8, tz + dz);
  N.cyl('#a8714a', .82, .88, 1.6, tx, 2.35, tz, 16);
  for (const y of [1.8, 2.4, 3.0]) N.torus('#3f3a44', .87, .035, tx, y, tz, PI / 2);
  N.cyl('#6a4a40', .03, 1.0, .6, tx, 3.45, tz, 16); if (C.snow) N.cyl('#eef4ff', .03, .8, .3, tx, 3.68, tz, 16);
  // merdiven kulübesi
  const hx = tx < 0 ? 17.2 : -6.4, hz = -8.1;
  N.box(pick(R, ['#d8b890', '#b8c4c0', '#c98a70']), 2.6, 3, 1.4, hx, 1.5, hz); N.box('#6a5250', 2.85, .2, 1.65, hx, 3.1, hz);
  N.box('#4f6f78', .95, 1.95, .08, hx - .4, .98, hz + .72); N.ball('#e0c070', .05, .05, .05, hx - .08, 1, hz + .79, 6, 4);
  (C.night ? C.glow : N).ball('#ffd890', .13, .13, .1, hx - .4, 2.3, hz + .76, 8, 6);
  windowAt(C, N, hx + .7, 1.7, hz + .68, .55, .6, new T.Color('#efe6d2'));
  snowCap(C, N, 2.7, 1.5, hx, 3.2, hz);
  // klimalar, güneş panelleri, saksılar
  const slot = tx < 0 ? [-1.4, 13.2] : [13.6, -1.8];
  for (let i = 0; i < 2; i++) { const x = slot[0] + i * 1.25; N.box('#d3d6da', 1.05, .72, .6, x, .4, -8.45); N.cyl('#59616c', .25, .25, .04, x - .18, .4, -8.13, 14, PI / 2); N.torus('#c4c9d0', .25, .025, x - .18, .4, -8.1); for (let k = 0; k < 5; k++) N.box('#8a929c', .25, .025, .03, x + .32, .2 + k * .1, -8.14); snowCap(C, N, 1.05, .6, x, .77, -8.45); }
  for (let i = 0; i < 3; i++) { const x = slot[1] + i * 1.35; N.box('#c8ccd2', 1.25, .06, 1.0, x, .62, -8.35, .65); N.box('#27457a', 1.15, .05, .9, x, .65, -8.33, .65); for (const k of [-.38, 0, .38]) N.box('#7ea0d0', .02, .02, .9, x + k, .685, -8.31, .65); N.box('#555d68', .08, .55, .08, x, .27, -8.55); }
  for (const x of [-9.5, -2.8 + R(), 1.5 + R() * 2, 9 + R() * 2, 12 + R(), 19.5, 22]) { const s = .7 + R() * .35; N.cyl(pick(R, ['#b4603e', '#3f7a80', '#c9a04c']), .27 * s, .2 * s, .45 * s, x, .22 * s, -8.65, 10); bush(C, x, .55 * s, -8.65, .28 * s); if (R() < .4) N.ball(pick(R, ['#e05a6a', '#f2c23c', '#fff']), .06, .06, .06, x, .75 * s, -8.45, 6, 4); }
  const bulbs = [], poles = [-9.5 + R(), -2.5 + R(), 6 + R() * 2, 14 + R(), 22];
  poles.forEach(x => N.cyl('#39434e', .045, .06, 4.3, x, 2.15, -8.85, 7));
  for (let i = 0; i < poles.length - 1; i++) stringLights(C, [poles[i], 4.25, -8.85], [poles[i + 1], 4.25, -8.85], 13, .55, bulbs);
  bulbsMesh(C, bulbs);
}

/* ---------------------------------------------------------------- meydan */
function arcade(C, x0, x1, z, wall, h1, upper) {
  const B = C.far, R = C.R, span = 2.6, n = Math.round((x1 - x0) / span), w = (x1 - x0) / n, c = C.air(wall, z), trim = C.air('#f0e6cf', z), dk = C.air(mix(wall, '#2a1c28', .55), z - 2);
  const s = rect(x1 - x0, h1);
  for (let i = 0; i < n; i++) s.holes.push(archPath(-(x1 - x0) / 2 + (i + .5) * w, w - .65, h1 - .45));
  B.shape(c, s, .7, (x0 + x1) / 2, 0, z - .7, .05, 7);
  B.box(dk, x1 - x0, h1, .2, (x0 + x1) / 2, h1 / 2, z - 2.4);
  B.box(C.air('#8a6a60', z), x1 - x0, .15, 1.8, (x0 + x1) / 2, h1 - .1, z - 1.5);
  for (let i = 0; i <= n; i++) { const px = x0 + i * w; B.box(trim, .82, .18, .9, px, h1 - .45 - (w - .65) / 2, z - .3); B.box(trim, .84, .28, .9, px, .14, z - .3); }
  for (let i = 0; i < n; i++) {
    const px = x0 + (i + .5) * w, r = (w - .65) / 2;
    B.torus(trim, r + .05, .09, px, h1 - .45 - r, z + .02, 0, 0, 0, PI);
    B.box(trim, .2, .34, .12, px, h1 - .42, z + .04);
    if (i % 2 === 0) { B.rod('#3a3438', [px, h1 - .5, z - .9], [px, h1 - 1, z - .9], .015, 4); (C.night || C.sunset ? C.glow : B).ball('#ffcf80', .13, .17, .13, px, h1 - 1.12, z - .9, 7, 5); }
    const door = R() < .5;
    (C.night && R() < .65 ? C.glow : B).box(C.night ? '#c98a50' : C.air(door ? '#6a4434' : '#5a7890', z - 2), door ? .85 : 1.1, door ? 1.9 : 1.1, .08, px, door ? .95 : 1.45, z - 2.28);
  }
  B.box(trim, x1 - x0 + .2, .22, .95, (x0 + x1) / 2, h1 + .1, z - .33);
  B.box(c, x1 - x0, upper, 1.2, (x0 + x1) / 2, h1 + .2 + upper / 2, z - .9);
  const shut = C.air(pick(R, ['#3f7a78', '#8a4a3a', '#4f6a9a', '#5f8a54']), z);
  for (let i = 0; i < n; i++) {
    const px = x0 + (i + .5) * w;
    windowAt(C, B, px, h1 + .2 + upper * .48, z - .3, .7, Math.min(1.35, upper * .6), trim, { shutter: R() < .4 ? shut : null });
    B.dome(trim, .5, .24, .14, px, h1 + .2 + upper * .48 + Math.min(1.35, upper * .6) / 2 + .1, z - .26, 9);
    B.box(C.air(mix(wall, '#fff', .2), z), .16, upper, .08, x0 + i * w, h1 + .2 + upper / 2, z - .28);
  }
  const H = h1 + .2 + upper;
  B.box(trim, x1 - x0 + .3, .26, 1.5, (x0 + x1) / 2, H + .1, z - .9);
  snowCap(C, B, x1 - x0, .6, (x0 + x1) / 2, H + .22, z - .55);
  return H + .22;
}
function meydan(C) {
  const R = C.R, B = C.far, N = C.near, w = C.city.w;
  surround(C, mix(C.t.floor.floor, '#8a7a70', .25), { kind: 'cobble' });
  // basamaklar
  for (let i = 0; i < 3; i++) B.box(C.air(i % 2 ? '#d6c8ae' : '#c8b89c', -13), 80, .18, 3 - i * .7, 5, .09 + i * .18, -13.6 - i * .35);
  C.far.oy = C.glow.oy = .54; // kemerli binalar basamağın üstünde
  // ortadaki kemerli sıra (alçak, sakin) ve yanlarda daha yüksek binalar
  const a = -3 - R() * 2, b = 12.5 + R() * 2;
  const stone = mix(pick(R, w), '#e6d8bc', .55);
  const Hm = arcade(C, a, b, -16.5, stone, 3.6, 2.2);
  roof(C, C.far, (a + b) / 2, Hm, -17.4, b - a, 1.6, C.city.roof === 'flat' ? 'flat' : 'tile', C.city.rc, C.air(stone, -17));
  for (const [x0, x1] of [[a - 9.5, a - .35], [b + .35, b + 9.5], [a - 20, a - 9.9], [b + 9.9, b + 21]]) {
    const wall = mix(pick(R, w), '#e6d8bc', .15), H = arcade(C, x0, x1, -15.8 - R(), wall, 3.6 + R() * .4, 2.6 + R() * 1);
    roof(C, C.far, (x0 + x1) / 2, H, -17.2, x1 - x0 - .2, 1.8, C.city.roof, C.city.rc, C.air(wall, -17));
  }
  // bayrak değil: flama dizisi
  for (let i = 0; i < 26; i++) { const k = i / 26, px = a + (b - a) * k, py = 4.05 - Math.abs(Math.sin(k * PI * 3)) * .28; const c = C.air(['#c9584c', '#e0b24c', '#4f8a92', '#f0e6d0'][i % 4], -16); C.far.tri(c, [px, py, -15.7], [px + .17, py - .34, -15.7], [px + .34, py, -15.7]); }
  C.far.oy = C.glow.oy = 0;
  // arka kuleler
  farRow(C, -30, 6, 11); farRow(C, -42, 7, 13);
  const towerX = R() < .5 ? -10 - R() * 4 : 20 + R() * 4, tc = C.air(mix(pick(R, w), '#e6d8bc', .4), -23);
  C.far.box(tc, 2.6, 11, 2.6, towerX, 5.5, -23); C.far.box(C.air('#f0e6cf', -23), 2.9, .3, 2.9, towerX, 11, -23);
  C.far.cyl(C.air('#f6efdc', -23), .7, .7, .1, towerX, 9.7, -21.65, 20, PI / 2); C.far.box('#33303a', .06, .5, .05, towerX, 9.9, -21.57); C.far.box('#33303a', .36, .06, .05, towerX + .16, 9.7, -21.57);
  if (C.city.accent === 'onion') { C.far.ball(C.air(C.city.rc, -23), 1.4, 1.5, 1.4, towerX, 12.2, -23); C.far.cyl(C.air(C.city.rc, -23), .02, .8, 1.3, towerX, 13.9, -23, 10); }
  else { C.far.cyl(C.air(C.city.rc, -23), .02, 2, 2.3, towerX, 12.3, -23, 4, 0, PI / 4); }
  // çeşme
  const fx = R() < .5 ? -.6 - R() : 1 + R(), fz = -10.4, st = '#dccfb6';
  const lathe = (pts, c, x, y, z) => C.near.geo(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 20).toNonIndexed(), c, x, y, z);
  lathe([[1.75, 0], [1.9, .12], [1.82, .5], [1.98, .6], [1.86, .7], [1.6, .62], [1.55, .25]], st, fx, 0, fz);
  lathe([[.42, 0], [.22, .3], [.18, .95], [.3, 1.2], [.95, 1.42], [1.0, 1.52], [.85, 1.52], [.2, 1.35]], '#e6dac2', fx, .2, fz);
  lathe([[.15, 0], [.11, .6], [.5, .85], [.52, .92], [.4, .92], [.08, .82]], st, fx, 1.6, fz);
  N.ball(st, .14, .18, .14, fx, 2.66, fz, 10, 8);
  const water = new Bag(); const wc = C.night ? '#4a78b0' : '#7cc8dc';
  for (const [r, y] of [[1.65, .5], [.84, 1.68], [.4, 2.48]]) water.cyl(wc, r, r, .02, fx, y, fz, 24);
  const wm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .1, emissive: C.night ? '#122a50' : '#0a2430' });
  C.add(water.build(), wm, false, true);
  const drops = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) drops.push({ a: j * PI / 4, k: i / 12 });
  const dm = new T.InstancedMesh(new T.SphereGeometry(1, 5, 4), new T.MeshLambertMaterial({ color: '#dff4ff', emissive: '#4a7a90', transparent: true, opacity: .8 }), drops.length);
  dm.frustumCulled = false; C.group.add(dm);
  const o = new T.Object3D();
  C.ups.push((dt, t) => { drops.forEach((d, i) => { const k = (d.k + t * .8) % 1, r = .18 + k * 1.15; o.position.set(fx + Math.cos(d.a) * r, 2.75 + k * .9 - k * k * 3.0, fz + Math.sin(d.a) * r); o.scale.set(.03, .06, .03); o.updateMatrix(); dm.setMatrixAt(i, o.matrix); }); dm.instanceMatrix.needsUpdate = true; });
  // kafe masaları
  const umb = ['#c9584c', '#3f8a86', '#d9a23c', '#f0e4cc', '#6a70a8'], uc = pick(R, umb);
  for (const [x, z] of [[-6.2 + R(), -9.6], [-10.5, -11.4], [13.4 + R(), -9.4], [17.6 + R(), -11.2], [22, -9.8]]) {
    N.cyl('#39434e', .03, .03, 2.45, x, 1.22, z, 6); N.cyl('#f0e8da', .55, .55, .05, x, .74, z, 16); N.cyl('#39434e', .25, .3, .05, x, .03, z, 10);
    const cc = R() < .7 ? uc : pick(R, umb);
    for (let i = 0; i < 10; i++) { const a0 = i * PI / 5, a1 = a0 + PI / 5, r = 1.2, col = i % 2 ? cc : mix(cc, '#fff6e4', .6); N.tri(col, [x, 2.75, z], [x + Math.cos(a1) * r, 2.25, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, 2.25, z + Math.sin(a0) * r]); N.tri(mix(col, '#000', .12), [x + Math.cos(a0) * r, 2.25, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, 2.25, z + Math.sin(a1) * r], [x + Math.cos(a0 + PI / 10) * r * 1.02, 2.08, z + Math.sin(a0 + PI / 10) * r * 1.02]); }
    N.ball('#39434e', .06, .06, .06, x, 2.8, z, 6, 4); if (C.snow) N.dome('#eef4ff', .8, .28, .8, x, 2.55, z, 12);
    for (const s of [-1, 1]) { const cx = x + s * .95; N.box('#8a5a3c', .42, .06, .42, cx, .46, z); N.box('#8a5a3c', .06, .5, .42, cx + s * .2, .74, z, 0, 0, -s * .12); for (const dx of [-.17, .17]) for (const dz of [-.17, .17]) N.box('#39434e', .035, .46, .035, cx + dx, .23, z + dz); }
    N.cyl('#c9584c', .06, .045, .11, x + .2, .83, z + .1, 8);
  }
  lamp(C, -3.6 + R() * .5, -8.2, 4.2); lamp(C, 12 + R(), -8.2, 4.2); lamp(C, -13, -10, 4.2); lamp(C, 20, -10, 4.2);
  for (const x of [-8.2, 4.4 + R() * 2, 8.6 + R() * 2, 15.6, 25]) { const zz = x > 3 && x < 12 ? -12 : -12.4; N.box('#b07a58', 1.5, .5, .7, x, .25, zz); N.box('#d9b896', 1.64, .1, .82, x, .52, zz); bush(C, x, .75, zz, .42); for (let i = 0; i < 6; i++) N.ball(pick(R, ['#d65a82', '#f2c23c', '#e8e0f0', '#c9483c']), .07, .07, .07, x - .6 + R() * 1.2, .9 + R() * .25, zz + .32, 6, 4); }
  tree(C, -15, -12, 1.25); tree(C, 24, -12.5, 1.2); tree(C, -9.5 + R(), -13, 1.0);
  pigeons(C);
}
function pigeons(C) {
  const R = C.R, b = new Bag();
  b.ball('#8f97a8', .15, .11, .09, 0, .16, 0, 9, 7); b.ball('#6f7890', .12, .06, .1, -.04, .19, 0, 8, 5);
  b.ball('#7a88a6', .065, .07, .06, .12, .28, 0, 8, 6); b.ball('#5f9a8a', .058, .045, .056, .11, .23, 0, 7, 5);
  b.cyl('#e0a040', .002, .022, .06, .2, .275, 0, 5, 0, 0, -PI / 2); b.box('#646c80', .14, .025, .09, -.19, .17, 0, 0, 0, .25);
  for (const s of [-1, 1]) { b.box('#d9705a', .016, .08, .016, .01, .04, s * .035); b.ball('#222', .01, .01, .008, .15, .3, s * .052, 4, 3); }
  const list = [];
  const spots = [[-3.5, -8.3], [-2.9, -8.9], [-2, -8.1], [11, -8.6], [11.8, -8.2], [13, -7.9], [3.5, -9.2], [-7, -8]];
  for (const [x, z] of spots) if (R() < .8) list.push({ x: x + R() * .5, y: 0, z: z + R() * .4, ry: R() * 6.28, s: .9 + R() * .25, ph: R() * 6 });
  if (!list.length) list.push({ x: -3, y: 0, z: -8.5, s: 1, ph: 0 });
  const m = C.inst(b.build(), new T.MeshLambertMaterial({ vertexColors: true }), list), o = new T.Object3D();
  C.ups.push((dt, t) => { list.forEach((p, i) => { const peck = Math.max(0, Math.sin(t * 2.3 + p.ph)) ** 6; o.position.set(p.x, Math.max(0, Math.sin(t * 7 + p.ph)) * .015, p.z); o.rotation.set(0, p.ry || 0, -peck * .55, 'YXZ'); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
}

/* ---------------------------------------------------------------- kapalı salon */
function crowd(C, seats) {
  const R = C.R, parts = [];
  const add = (g, part, arm = 0) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aPart', new T.BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('aArm', new T.BufferAttribute(new Float32Array(n).fill(arm), 1)); parts.push(g); };
  const torso = new T.LatheGeometry([[.2, 0], [.25, .36], [.001, .55]].map(p => new T.Vector2(...p)), 6); torso.scale(1.05, 1, .75); add(torso, 0);
  const head = new T.SphereGeometry(.165, 6, 4); head.translate(0, .68, .01); add(head, 1);
  const hair = new T.SphereGeometry(.18, 6, 2, 0, PI * 2, 0, PI * .5); hair.rotateX(-.35); hair.translate(0, .705, -.005); add(hair, 2);
  for (const s of [-1, 1]) { const a = new T.CylinderGeometry(.045, .066, .38, 4, 1, true); a.translate(s * .27, .23, .03); add(a, 3, s); }
  const geo = mergeGeometries(parts), n = seats.length;
  const shirt = new Float32Array(n * 3), skin = new Float32Array(n * 3), ph = new Float32Array(n);
  const uni = { uT: { value: 0 }, uC: { value: .08 } };
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'attribute float aPart, aArm, aPh; attribute vec3 aShirt, aSkin; uniform float uT, uC; varying vec3 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz;
      float wv = sin(uT * (4.0 + fract(aPh * 7.13) * 3.0) + aPh * 6.283);
      float up = smoothstep(0.15, 0.9, uC * (0.6 + fract(aPh * 13.7)) + uC * 0.4 * pow(max(0.0, sin(uT * 3.2 - ip.x * 0.35)), 4.0));
      if (aArm != 0.0) { float a = aArm * up * (2.55 + 0.35 * wv); vec2 q = transformed.xy - vec2(aArm * 0.22, 0.4); transformed.xy = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y) + vec2(aArm * 0.22, 0.4); }
      transformed.y += max(0.0, wv) * (0.015 + uC * 0.17);
      vT = aPart < 0.5 ? aShirt : aPart < 1.5 ? aSkin : aPart < 2.5 ? aSkin * fract(aPh * 3.7) * 0.45 : mix(aShirt, aSkin, step(position.y, 0.2));`);
    sh.fragmentShader = 'varying vec3 vT;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vT;');
  };
  mat.customProgramCacheKey = () => 'kent-crowd';
  const m = new T.InstancedMesh(geo, mat, n), o = new T.Object3D();
  const skins = ['#f3c7a1', '#e0a878', '#c68a5c', '#9a623f', '#6e442c'], others = ['#e9e1d2', '#2d3f66', '#d8b23a', '#4a4f5c', '#5c7d4a', '#7a4d86'], team2 = mix(C.c, '#ffffff', .72);
  seats.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z); o.rotation.set(0, (R() - .5) * .6, (R() - .5) * .08); o.scale.setScalar(.95 + R() * .2); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    const block = Math.sin(p.x * .35 + p.y * .9) > 0;
    const c = new T.Color(R() < (block ? .7 : .3) ? (R() < .75 ? C.c : team2) : pick(R, others)).multiplyScalar(p.k);
    shirt.set([c.r, c.g, c.b], i * 3);
    const s = new T.Color(pick(R, skins)).multiplyScalar(p.k); skin.set([s.r, s.g, s.b], i * 3);
    ph[i] = R();
  });
  geo.setAttribute('aShirt', new T.InstancedBufferAttribute(shirt, 3)); geo.setAttribute('aSkin', new T.InstancedBufferAttribute(skin, 3)); geo.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1));
  m.frustumCulled = false; C.group.add(m);
  return uni;
}
function textures(C) {
  const FONT = "'Arial Black','Montserrat','Roboto',sans-serif";
  const [lc, g] = canvas(1024, 96);
  const seg = (x, bg, txt) => {
    const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, bg); gr.addColorStop(1, '#' + mix(bg, '#000', .45).getHexString()); g.fillStyle = gr; g.fillRect(x, 0, 512, 96);
    g.fillStyle = '#fff6e4'; g.font = `900 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + 290, 50, 390);
    g.beginPath(); g.arc(x + 52, 48, 25, 0, 7); g.fillStyle = '#ff8a1f'; g.fill(); g.strokeStyle = '#48200a'; g.lineWidth = 3; g.beginPath(); g.arc(x + 52, 48, 25, 0, 7); g.moveTo(x + 27, 48); g.lineTo(x + 77, 48); g.moveTo(x + 52, 23); g.lineTo(x + 52, 73); g.stroke();
  };
  seg(0, C.c, 'TOP POTADA'); seg(512, '#17233f', 'BASKETPUAN');
  g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 96; y += 4) g.fillRect(0, y, 1024, 1);
  const [bc, h] = canvas(512, 256), R = rng(C.t.seed + 5);
  [C.c, '#17233f', '#f0e4cc', C.c].forEach((bg, i) => {
    h.save(); h.translate(i * 128, 0); h.fillStyle = bg; h.beginPath(); h.moveTo(4, 0); h.lineTo(124, 0); h.lineTo(124, 220); h.lineTo(64, 254); h.lineTo(4, 220); h.fill(); h.strokeStyle = '#f4c465'; h.lineWidth = 6; h.stroke();
    h.fillStyle = h.strokeStyle = i === 2 ? C.c : '#fff6e4'; h.lineWidth = 7; h.translate(64, 108); h.beginPath();
    const k = (i + Math.floor(R() * 4)) % 4;
    if (k === 0) { h.arc(0, 0, 40, 0, 7); h.moveTo(-40, 0); h.lineTo(40, 0); h.moveTo(0, -40); h.lineTo(0, 40); h.stroke(); }
    else if (k === 1) { for (let j = 0; j < 10; j++) { const a = j * PI / 5 - PI / 2, r = j % 2 ? 19 : 46; h.lineTo(Math.cos(a) * r, Math.sin(a) * r); } h.fill(); }
    else if (k === 2) { [[8, -50], [-28, 8], [-4, 8], [-12, 50], [28, -12], [4, -12]].forEach(p => h.lineTo(...p)); h.fill(); }
    else { [[-42, 30], [-46, -30], [-20, -4], [0, -40], [20, -4], [46, -30], [42, 30]].forEach(p => h.lineTo(...p)); h.fill(); }
    h.restore();
  });
  return { led: tex(lc, true), ban: tex(bc) };
}
function salon(C) {
  const R = C.R, B = C.far, team = C.c;
  const { led, ban } = textures(C);
  const x0 = -34, x1 = 46, mid = 5, W = x1 - x0;
  const wallc = mix('#241a2a', team, .14);
  // tribün: alt kat, balkon, üst kat
  const seats = [], rows = [];
  for (let i = 0; i < 6; i++) rows.push({ z: -10.2 - i * .95, y: .75 + i * .5, k: .82 - i * .05 });
  for (let i = 0; i < 5; i++) rows.push({ z: -17.4 - i * 1.05, y: 5.2 + i * .72, k: .6 - i * .045 });
  const seatC = mix(team, '#14101c', .5);
  rows.forEach((r, i) => {
    B.box(i % 2 ? '#4a3a48' : '#42333f', W, .12, 1.06, mid, r.y - .06, r.z);
    B.box('#2b2030', W, .5, .1, mid, r.y - .36, r.z + .5);
    B.box('#9a7a66', W, .05, .12, mid, r.y - .09, r.z + .52);
    for (let x = -24; x < 36; x += .66) {
      const aisle = ((x + 30) % 9.2) < 1.0;
      if (aisle) { B.box('#b59a80', .5, .06, .4, x, r.y + .03, r.z + .1); continue; }
      const px = x + (R() - .5) * .14;
      if (i === 0 || R() < .12) B.box(seatC, .5, .5, .08, x, r.y + .25, r.z - .28);
      if (R() > .14 && (i < 9 ? true : R() < .6)) seats.push({ x: px, y: r.y - .02 + R() * .07, z: r.z - .05, k: r.k * (x > 0 && x < 12 ? .62 : 1) });
    }
  });
  const uni = crowd(C, seats);
  B.box('#1c1626', W, 1.6, .3, mid, .8, -9.6);
  B.box(wallc, W, 4.6, .3, mid, 2.3, -16.2);
  B.box(mix(team, '#000', .3), W, .7, .3, mid, 4.55, -16.5); B.box('#e0b477', W, .12, .42, mid, 4.95, -16.5); B.box('#e0b477', W, .1, .4, mid, 4.14, -16.5);
  for (let x = -24; x < 36; x += .5) B.box('#8a8f9c', .03, .55, .03, x, 5.27, -16.45);
  B.box('#c9ced8', W, .06, .06, mid, 5.56, -16.45);
  B.box(wallc, W, 22, .5, mid, 11, -23);
  // tünel girişleri
  for (const tx of [-9 - R() * 3, 19 + R() * 3]) { B.box('#e0b477', 2.6, 2.6, .12, tx, 1.3, -10.6); B.box('#0d0a12', 2.3, 2.45, .14, tx, 1.22, -10.56); }
  // LED panolar
  const ledMat = new T.MeshLambertMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: led, emissiveIntensity: .7 });
  const strip = (y, z, h, unit) => { const g = new T.PlaneGeometry(W, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * W / unit); g.translate(mid, y, z); return g; };
  C.add(mergeGeometries([strip(1.08, -9.42, .82, 8.4), strip(4.55, -16.33, .52, 5.4)]), ledMat);
  // flamalar
  const bans = [], off = R() * 2;
  for (let i = 0; i < 12; i++) { const g = new T.PlaneGeometry(1.25, 2.5), uv = g.attributes.uv, k = (i + (C.t.seed | 0)) % 4; for (let j = 0; j < uv.count; j++) uv.setX(j, (k + uv.getX(j)) / 4); const bx = -23 + i * 5 + off; if (Math.abs(bx + 3) < 2.6 || Math.abs(bx - 13) < 2.6) continue; g.translate(bx, 11, -22.6); bans.push(g); }
  C.add(mergeGeometries(bans), new T.MeshLambertMaterial({ map: ban, emissive: '#ffffff', emissiveMap: ban, emissiveIntensity: .22, color: '#b0b0b0', alphaTest: .5 }));
  // tavan kafesi ve projektörler
  for (const [y, z] of [[12.6, -18], [10.4, -9]]) {
    B.box('#4a4250', W, .14, .14, mid, y, z); B.box('#4a4250', W, .14, .14, mid, y + 1, z);
    for (let x = -26; x < 38; x += 1.6) { B.rod('#4a4250', [x, y, z], [x + .8, y + 1, z], .045, 4); B.rod('#4a4250', [x + .8, y + 1, z], [x + 1.6, y, z], .045, 4); }
    for (let x = -20; x <= 32; x += 6.5) { B.box('#22202a', 1.5, .42, .6, x, y - .25, z + .1); for (const d of [-.45, 0, .45]) C.glow.ball('#fff2d0', .18, .18, .1, x + d, y - .3, z + .42, 8, 5); }
  }
  // skor küpü yerine yan skor ekranı
  for (const x of [-3, 13]) { B.box('#e0b477', 3.6, 1.9, .2, x, 11, -22.6); B.box('#10131f', 3.35, 1.65, .24, x, 11, -22.55); for (let i = 0; i < 9; i++) C.glow.box(i < 4 ? team : i > 4 ? '#f0a030' : '#10131f', .24, .55, .05, x - 1.2 + i * .3, 11.2, -22.4); C.glow.box('#d8d0b8', 2.2, .12, .05, x, 10.5, -22.4); }
  // kenar: hakem masası, yedek sandalyeleri
  const N = C.near, tx = -1.5 + R() * 2;
  N.box('#d7c4a4', 4.2, .08, .7, tx, .8, -8.2); N.box('#17233f', 4.1, .76, .1, tx, .39, -7.95);
  const front = C.add(strip(.4, -7.89, .5, 4), ledMat); front.geometry = new T.PlaneGeometry(3.9, .5); front.position.set(tx, .42, -7.89);
  for (const d of [-1.2, 0, 1.2]) N.box('#22262f', .42, .26, .05, tx + d, .98, -8.2);
  for (const s of [tx - 7.4, tx + 9.5]) for (let i = 0; i < 6; i++) { const x = s + i * .7; N.box(team, .52, .09, .5, x, .48, -8.3); N.box(team, .52, .5, .08, x, .86, -8.55, -.1); for (const d of [-.21, .21]) N.box('#b9c0cc', .04, .46, .42, x + d, .23, -8.34); if (i % 3 === 1) N.cyl('#8fd3ff', .055, .055, .3, x + .33, .15, -8, 8); }
  N.ball('#e8741c', .12, .12, .12, tx + 2.5, .12, -8, 10, 8);

  let level = 0, t0 = 0;
  C.ups.push((dt, t) => { t0 += dt || 0; level = Math.max(0, level - (dt || 0) * .45); uni.uT.value = t0; uni.uC.value = .08 + level * .92; led.offset.x = (t0 * .025) % 1; ledMat.emissiveIntensity = .7 + level * (.25 + .25 * Math.sin(t0 * 14)); });
  return k => { level = Math.max(level, Math.min(1, k === undefined ? 1 : k)); };
}

/* ---------------------------------------------------------------- giriş */
export function makeKent(THREE, t) {
  T = THREE; cache.clear();
  M = new T.Matrix4(); NM = new T.Matrix3(); V = new T.Vector3(); S = new T.Vector3(); Q = new T.Quaternion(); E = new T.Euler(); tmp = new T.Color();
  const C = context(t);
  const venue = { sokak, cati, meydan, salon }[t.venue] || sokak;
  court(C);
  const cheer = venue(C);
  foliage(C);
  const vc = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  if (C.far.count) C.add(C.far.build(), vc());
  if (C.near.count) C.add(C.near.build(), vc(), true, true);
  if (C.glow.count) C.add(C.glow.build(), emissiveVC({ emissiveIntensity: C.night ? .95 : .8, fog: false }));
  const out = { group: C.group, update(dt, time) { for (const f of C.ups) f(dt, time ?? 0); } };
  if (cheer) out.cheer = cheer;
  out.update(0, 0);
  return out;
}
