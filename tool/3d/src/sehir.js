// Uzak şehir manzarası: ışık ve sis köşe renklerine pişirilir, neredeyse her şey tek mesh.
import { rng } from './kit.js';

export function makeSehir(THREE, t) {
  const id = (t.city && t.city.id) || '';
  const time = t.time === 'night' || t.time === 'arena' ? 'night' : t.time === 'sunset' ? 'sunset' : 'day';
  const night = time === 'night', sunset = time === 'sunset';
  const R = rng((t.seed || 1) * 131 + 7);
  const rr = (a, b) => a + R() * (b - a);
  const pick = a => a[(R() * a.length) | 0];

  const V3 = THREE.Vector3, C = h => new THREE.Color(h);
  const HAZE = C({ day: '#cfe3f0', sunset: '#f3bf98', night: '#333f70' }[time]);
  const AMB = { day: [.55, .62, .76], sunset: [.46, .31, .44], night: [.11, .14, .30] }[time];
  const SUN = { day: [.74, .65, .50], sunset: [.95, .52, .27], night: [.09, .13, .27] }[time];
  const RIM = { day: [.30, .24, .12], sunset: [.62, .28, .09], night: [.07, .10, .24] }[time];
  const L = new V3(-.68, .52, .52).normalize();
  const CAM = new V3(4.85, 3.15, 15);
  const cache = new Map();
  const col = h => { let c = cache.get(h); if (!c) cache.set(h, c = C(h)); return c; };

  // ---------- mesh toplayıcı ----------
  const sink = () => ({ p: [], c: [] });
  const main = sink(), glowS = sink();
  let cur = main;
  const E = new V3(), F = new V3(), N = new V3(), W = new V3();
  const hazeAt = (x, y, z) => {
    let h = Math.min(1, Math.max(0, (-z - 40) / 195));
    h = h * .84;
    h += Math.max(0, 1 - y / 9) * .14 * Math.min(1, Math.max(0, (-z - 45) / 40));
    return Math.min(.95, h);
  };
  // o: emit (ışıklı, gölgesiz), flood (gece aydınlatması), haze çarpanı, nocull
  function vert(s, p, n, c, o) {
    let r = c.r, g = c.g, b = c.b, hz = hazeAt(p.x, p.y, p.z) * (o.haze === undefined ? 1 : o.haze);
    if (o.emit) { hz *= night ? .3 : .8; }
    else {
      const d = Math.max(0, n.dot(L));
      W.copy(CAM).sub(p).normalize();
      let rim = 1 - Math.abs(n.dot(W)); rim = rim * rim * rim * (n.x < .25 && n.y > -.3 ? 1 : .15);
      const up = .5 + .5 * n.y;
      r *= AMB[0] * (.8 + .35 * up) + SUN[0] * d;
      g *= AMB[1] * (.8 + .35 * up) + SUN[1] * d;
      b *= AMB[2] * (.8 + .35 * up) + SUN[2] * d;
      r += RIM[0] * rim; g += RIM[1] * rim; b += RIM[2] * rim;
      if (o.flood && night) {
        const k = .5 + .5 * Math.max(0, 1 - (p.y - 3) / 26);
        r = r * .35 + c.r * k * .60; g = g * .35 + c.g * k * .38; b = b * .35 + c.b * k * .18; hz *= .35;
      }
    }
    s.p.push(p.x, p.y, p.z);
    s.c.push(r + (HAZE.r - r) * hz, g + (HAZE.g - g) * hz, b + (HAZE.b - b) * hz);
  }
  const mid = new V3();
  function tri(a, b, c, color, o = {}, na, nb, nc) {
    E.subVectors(b, a); F.subVectors(c, a); N.crossVectors(E, F);
    if (N.lengthSq() < 1e-10) return;
    N.normalize();
    if (!o.nocull) { // kameraya sırtı dönük yüzleri at
      mid.copy(a).add(b).add(c).divideScalar(3);
      W.copy(CAM).sub(mid).normalize();
      if (N.dot(W) < -.12) return;
    }
    const fn = N.clone(), cc = typeof color === 'string' ? col(color) : color;
    vert(cur, a, na || fn, cc, o); vert(cur, b, nb || fn, cc, o); vert(cur, c, nc || fn, cc, o);
  }
  const P = (x, y, z) => new V3(x, y, z);
  const quad = (a, b, c, d, color, o) => { tri(a, b, c, color, o); tri(a, c, d, color, o); };
  const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
  const gcache = new Map();
  const geom = (k, f) => { let g = gcache.get(k); if (!g) { const s = f(); g = s.index ? s.toNonIndexed() : s; gcache.set(k, g); } return g; };
  function put(g, x, y, z, sx, sy, sz, color, o = {}, ry = 0, rz = 0, rx = 0) {
    M.compose(P(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), P(sx, sy, sz)); NM.getNormalMatrix(M);
    const p = g.attributes.position, n = g.attributes.normal;
    const v = [new V3(), new V3(), new V3()], m = [new V3(), new V3(), new V3()];
    for (let i = 0; i < p.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        v[j].fromBufferAttribute(p, i + j).applyMatrix4(M);
        m[j].fromBufferAttribute(n, i + j).applyMatrix3(NM).normalize();
      }
      tri(v[0], v[1], v[2], color, o, m[0].clone(), m[1].clone(), m[2].clone());
    }
  }

  // ---------- temel parçalar (y = taban) ----------
  const box = (x, y, z, w, h, d, c, o, ry, rz) => put(geom('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, c, o, ry, rz);
  const cyl = (x, y, z, rt, rb, h, c, seg = 10, o, open) => {
    const k = `cy${(rt / rb).toFixed(3)},${seg},${!!open}`;
    put(geom(k, () => new THREE.CylinderGeometry(rt / rb, 1, 1, seg, 1, !!open)), x, y + h / 2, z, rb, h, rb, c, o);
  };
  const cone = (x, y, z, r, h, c, seg = 10, o, ry) => put(geom('co' + seg, () => new THREE.ConeGeometry(1, 1, seg, 1, true)), x, y + h / 2, z, r, h, r, c, o, ry);
  const dome = (x, y, z, r, c, o, sy = 1, seg = 14) => put(geom('do' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(3, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2)), x, y, z, r, r * sy, r, c, o);
  const ball = (x, y, z, rx, ry, rz, c, o, seg = 8) => put(geom('sp' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(4, (seg * .7) | 0))), x, y, z, rx, ry, rz, c, o);
  const lathe = (x, y, z, s, sy, prof, c, seg = 12, o) => put(geom('la' + seg + prof.join(), () => new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg)), x, y, z, s, sy, s, c, o);
  function beam(x0, y0, z0, x1, y1, z1, th, c, o) {
    const d = P(x1 - x0, y1 - y0, z1 - z0), len = d.length();
    Q.setFromUnitVectors(P(0, 1, 0), d.normalize()); EU.setFromQuaternion(Q);
    put(geom('beam', () => new THREE.CylinderGeometry(.5, .5, 1, 4, 1, true)), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, th * 1.3, len, th * 1.3, c, o, EU.y, EU.z, EU.x);
  }
  function glow(x, y, z, r, hex, k = 1) { // gece halesi (toplamalı)
    if (!night) return;
    const c = C(hex).multiplyScalar(.11 * k), m = c.clone().multiplyScalar(.28), n = 16;
    const v = (i, rad) => [x + Math.cos(i / n * Math.PI * 2) * rad, y + Math.sin(i / n * Math.PI * 2) * rad, z];
    for (let i = 0; i < n; i++) { // iki halka: yumuşak sönüm
      const a = v(i, r * .48), b = v(i + 1, r * .48), e = v(i, r), f = v(i + 1, r);
      glowS.p.push(x, y, z, ...a, ...b, ...a, ...e, ...f, ...a, ...f, ...b);
      glowS.c.push(c.r, c.g, c.b, m.r, m.g, m.b, m.r, m.g, m.b, m.r, m.g, m.b, 0, 0, 0, 0, 0, 0, m.r, m.g, m.b, 0, 0, 0, m.r, m.g, m.b);
    }
  }
  const WARM = ['#ffd489', '#ffc163', '#ffe9bd', '#ffb45e', '#cfe4ff'];
  function windows(x, y, z, w, h, d, o = {}) {
    const dx = o.dx || .95, dy = o.dy || 1.15, nx = Math.max(1, Math.floor((w - .3) / dx)), ny = Math.max(1, Math.floor((h - .5) / dy));
    const glass = o.glass || '#4a6d93', ww = dx * (o.ww || .48), wh = dy * (o.wh || .52), lit = o.lit === undefined ? .38 : o.lit;
    const face = (u0, u1, n) => {
      for (let i = 0; i < n; i++) for (let j = 0; j < ny; j++) {
        const yy = y + .45 + j * (h - .5) / ny;
        if (yy < 2.5) continue;
        const on = night && R() < lit;
        if (night && !on) continue;
        const a = (i + .5) / n;
        u0(a - ww / 2 / (u1), a + ww / 2 / (u1), yy, yy + wh, on ? pick(o.cols || WARM) : glass, on ? { emit: 1, nocull: 1 } : { nocull: 1 });
      }
    };
    face((a, b, y0, y1, c, oo) => quad(P(x - w / 2 + a * w, y0, z + d / 2 + .06), P(x - w / 2 + b * w, y0, z + d / 2 + .06), P(x - w / 2 + b * w, y1, z + d / 2 + .06), P(x - w / 2 + a * w, y1, z + d / 2 + .06), c, oo), w, nx);
    const sx = x < CAM.x - w ? 1 : x > CAM.x + w ? -1 : 0; // görünen yan yüz
    const nz = Math.floor((d - .3) / dx);
    if (sx && nz > 0 && !o.noside) face((a, b, y0, y1, c, oo) => {
      const X = x + sx * (w / 2 + .06), za = z + sx * (d / 2 - a * d), zb = z + sx * (d / 2 - b * d);
      quad(P(X, y0, za), P(X, y0, zb), P(X, y1, zb), P(X, y1, za), c, oo);
    }, d, nz);
  }
  function roof(kind, x, y, z, w, d, h, c) {
    if (kind === 'gable') {
      const a = P(x - w / 2, y, z + d / 2), b = P(x + w / 2, y, z + d / 2), c2 = P(x + w / 2, y, z - d / 2), e = P(x - w / 2, y, z - d / 2), r0 = P(x - w / 2, y + h, z), r1 = P(x + w / 2, y + h, z);
      quad(a, b, r1, r0, c); quad(c2, e, r0, r1, c); tri(e, a, r0, c); tri(b, c2, r1, c);
    } else { // hip / mansard
      const k = kind === 'mansard' ? .72 : .08, T = (sx, sz) => P(x + sx * w / 2 * k, y + h, z + sz * d / 2 * k), B = (sx, sz) => P(x + sx * w / 2, y, z + sz * d / 2);
      const s = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
      for (let i = 0; i < 4; i++) { const p = s[i], q = s[(i + 1) % 4]; quad(B(...p), B(...q), T(...q), T(...p), c); }
      quad(T(-1, 1), T(1, 1), T(1, -1), T(-1, -1), kind === 'mansard' ? '#7d8a9a' : c);
    }
  }
  function house(x, y, z, w, h, d, c, o = {}) {
    box(x, y, z, w, h, d, c, o.o);
    if (o.roof) roof(o.roof, x, y + h, z, w * 1.08, d * 1.08, o.rh || Math.min(w, d) * .45, o.rc || '#b8543c');
    else box(x, y + h, z, w * 1.04, .22, d * 1.04, o.rc || c);
    if (o.win !== 0) windows(x, y, z, w, h, d, o.win || {});
  }
  // gürültülü tepe / dağ; snow: bu oranın üstü kar
  function hill(x, z, rx, rz, h, c, o = {}) {
    const seg = o.seg || 22, rings = o.rings || 7, sharp = o.sharp || 1, ph = R() * 9, pts = [];
    for (let j = 0; j <= rings; j++) {
      const u = j / rings, row = [];
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2;
        const nz = 1 + (j && j < rings ? (o.rough === undefined ? .14 : o.rough) * (Math.sin(a * 3 + ph + j) * .6 + Math.sin(a * 7 + ph * 2 - j * 1.7) * .4) : 0);
        const rad = (o.round ? Math.cos(u * Math.PI / 2) : Math.pow(1 - u, sharp) + (o.top || 0) * u) * nz;
        const yy = o.round ? Math.sin(u * Math.PI / 2) * h : u * h;
        row.push(P(x + Math.cos(a) * rx * rad + (o.lean || 0) * u, yy - .3 + (j && j < rings ? Math.sin(a * 5 + j * 2 + ph) * h * .018 : 0), z + Math.sin(a) * rz * rad));
      }
      pts.push(row);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const snow = o.snow && (j + .5 + Math.sin(i * 2.3 + ph) * .8) / rings > o.snow;
      const k = snow ? '#f4f8ff' : (o.c2 && (i * 7 + j * 3) % 5 < 2 ? o.c2 : c);
      const a = pts[j][i], b = pts[j][i + 1], cc = pts[j + 1][i + 1], d = pts[j + 1][i];
      tri(a, d, b, k); tri(b, d, cc, k);
    }
    if (o.top) { const row = pts[rings], ctr = P(x + (o.lean || 0), h - .3, z); for (let i = 0; i < seg; i++) tri(row[i + 1], row[i], ctr, o.topc || c); }
  }
  // ağaçlar
  const leaf = () => pick(['#4f8a4a', '#3f7a48', '#649a4c', '#3a6b50']);
  function tree(x, y, z, s, kind = 'round') {
    if (kind === 'cypress') { cone(x, y, z, s * .32, s * 2.2, '#2f5d43', 7); return; }
    if (kind === 'pine') { cyl(x, y, z, s * .08, s * .13, s * 1.6, '#6e4b36', 5); ball(x, y + s * 1.75, z, s * .95, s * .38, s * .75, '#3d6d40', {}, 9); return; }
    if (kind === 'fir') { cone(x, y, z, s * .6, s * 1.8, '#2f5a48', 7); return; }
    if (kind === 'palm') {
      const tx = x + rr(-.5, .5) * s * .4, ty = y + s * 3;
      beam(x, y, z, tx, ty, z, s * .16, '#8a6a4a');
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + R(); tri(P(tx, ty + s * .1, z), P(tx + Math.cos(a) * s * .7, ty + s * .35, z + Math.sin(a) * s * .5), P(tx + Math.cos(a) * s * 1.4, ty - s * .45, z + Math.sin(a) * s), '#3f8250', { nocull: 1 }); }
      return;
    }
    ball(x, y + s * .8, z, s * .8, s * .85, s * .7, leaf(), {}, 7);
  }
  function grove(x0, x1, z0, z1, n, s0, s1, kind, y = 0) { for (let i = 0; i < n; i++) tree(x0 + (x1 - x0) * (i + R()) / n, y, rr(z0, z1), rr(s0, s1), kind); }
  const calm = x => (x > -8 && x < 24 ? .65 : 1);
  // dolgu binaları
  function filler(o) {
    const { n, z0, z1, h0, h1, cols, rcs = ['#b8543c'], x0 = -80, x1 = 95, y = 0 } = o;
    const step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + step * (i + .5) + rr(-.3, .3) * step, z = rr(z0, z1), w = step * rr(.6, .95) * (o.wk || 1), h = rr(h0, h1) * calm(x);
      house(x, y, z, w, h, rr(2.2, 3.8), pick(cols), { roof: o.roof === 'mix' ? pick(['gable', 'hip', null]) : o.roof, rc: pick(rcs), win: o.win });
    }
  }
  function water(z0, z1, c, c2) {
    const hex = c || '#5b9fc4';
    for (let i = 0; i < 4; i++) {
      const a = z0 + (z1 - z0) * i / 4, b = z0 + (z1 - z0) * (i + 1) / 4;
      quad(P(-180, .02, a), P(190, .02, a), P(190, .02, b), P(-180, .02, b), hex, { nocull: 1 });
    }
    for (let i = 0; i < 90; i++) {
      const x = rr(-75, 90), z = rr(z1, z0), w = rr(1, 4);
      quad(P(x, .1, z + .25), P(x + w, .1, z + .25), P(x + w, .1, z - .25), P(x, .1, z - .25), night ? pick(WARM) : (c2 || '#b9e2ee'), night ? { emit: 1 } : {});
    }
  }
  function ridge(z, h, c, o = {}) { // ufuk sırtı
    for (let i = 0; i < (o.n || 9); i++) {
      const n = o.n || 9, x = -150 + 310 * (i + .5) / n + rr(-9, 9);
      hill(x, z + rr(-8, 8), rr(26, 36), 14, h * rr(.6, 1.15) * (x > -12 && x < 32 ? .75 : 1), c, { seg: 16, rings: o.snow ? 6 : 4, sharp: o.sharp || 1, snow: o.snow, round: o.round, rough: o.rough });
    }
  }
  const animated = [];
  function part(fn) { // ayrı mesh (hareketli)
    const prev = cur, s = sink(); cur = s; fn(); cur = prev; return s;
  }

  // ---------- anıtlar ----------
  const lit = { flood: 1 };
  function minaret(x, y, z, h, s = 1) {
    cyl(x, y, z, .38 * s, .52 * s, h * .84, '#efe4d2', 8, lit);
    for (const k of [.52, .72]) cyl(x, y + h * k, z, .8 * s, .5 * s, .45, '#d9c8ad', 8, lit);
    cone(x, y + h * .84, z, .5 * s, h * .18, '#5b7388', 8, lit);
    box(x, y + h * 1.01, z, .09, .7, .09, '#e8c468', lit);
    glow(x, y + h * .74, z + .6, 1.8, '#ffc878');
  }
  function mosque(x, y, z, s) {
    box(x, y, z, 11 * s, 3.4 * s, 6 * s, '#e3cfb4', lit);
    windows(x, y + .2, z, 11 * s, 2.6 * s, 6 * s, { dx: 1.3 * s, lit: .7, noside: 1 });
    for (const i of [-4, -2, 2, 4]) dome(x + i * s, y + 3.4 * s, z + 1.8 * s, .95 * s, '#8fa6b8', lit);
    for (const i of [-1, 1]) { cyl(x + i * 2.9 * s, y + 3.4 * s, z, 1.8 * s, 1.9 * s, 1.1 * s, '#e8d6bc', 10, lit); dome(x + i * 2.9 * s, y + 4.5 * s, z, 1.8 * s, '#7f98ac', lit); }
    cyl(x, y + 3.4 * s, z - .5, 3.1 * s, 3.3 * s, 2.3 * s, '#e8d6bc', 14, lit);
    windows(x, y + 3.6 * s, z - .5, 4.4 * s, 1.6 * s, 6.6 * s, { dx: .9 * s, lit: .9, noside: 1 });
    dome(x, y + 5.7 * s, z - .5, 3.15 * s, '#7a94aa', lit, .85, 18);
    box(x, y + 8.3 * s, z - .5, .14, 1.1 * s, .14, '#e8c468', lit);
    for (const [i, h] of [[-6.6, 14], [-4.6, 11.5], [4.6, 11.5], [6.6, 14]]) minaret(x + i * s, y, z + (Math.abs(i) > 5 ? 2.5 : -2) * s, h * s, s * .9);
    glow(x, y + 5 * s, z + 4, 11 * s, '#ffb260', .5);
  }
  // asma köprü: kuleler x0,x1
  function suspension(x0, x1, z, deck, top, tc, o = {}) {
    for (const x of [x0, x1]) {
      for (const dz of [-1.1, 1.1]) box(x, 0, z + dz, .9, top, .7, tc, lit);
      for (const y of [deck + (top - deck) * .5, top - 1]) box(x, y, z, .7, .8, 2.6, tc, lit);
      box(x, top, z, 1.3, .5, 3, tc, lit);
      glow(x, top + .5, z + 2, 1.5, '#ff7055');
    }
    const span = x1 - x0, side = span * .42;
    box((x0 + x1) / 2, deck, z, span + side * 2, .7, 2.4, o.deck || '#7c8494');
    const cy = u => deck + 1.4 + (top - deck - 1.4) * Math.pow(2 * u - 1, 2);
    const seg = 16;
    for (let i = 0; i < seg; i++) {
      const a = i / seg, b = (i + 1) / seg, xa = x0 + span * a, xb = x0 + span * b;
      beam(xa, cy(a), z + 1.2, xb, cy(b), z + 1.2, .22, tc, lit);
      if (i) beam(xa, deck, z + 1.2, xa, cy(a), z + 1.2, .08, '#c9c4cc');
      if (night) box(xa, cy(a), z + 1.45, .28, .28, .1, '#ffe0a0', { emit: 1 });
    }
    for (const [x, d] of [[x0, -1], [x1, 1]]) beam(x, top, z + 1.2, x + d * side, deck, z + 1.2, .22, tc, lit);
    if (night) for (let x = x0 - side; x < x1 + side; x += 1.6) box(x, deck + .75, z + 1.25, .3, .25, .1, '#ffcf80', { emit: 1 });
  }
  // kafes kule
  function lattice(x, z, h, wb, c1, c2, o = {}) {
    const W2 = u => wb * Math.pow(1 - u, 1.9) + wb * .05;
    const n = 9, oo = night && o.night ? { emit: 1 } : { flood: 1 };
    if (night && o.night) { c1 = o.night; c2 = null; }
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, wa = W2(a), wc = W2(b), c = c2 && i % 2 ? c2 : c1;
      for (const sz of [1, -1]) for (const sx of [-1, 1]) beam(x + sx * wa, a * h, z + sz * wa, x + sx * wc, b * h, z + sz * wc, .55 * (1 - a * .6), c, oo);
      beam(x - wa, a * h, z + wa, x + wc, b * h, z + wc, .2, c, oo);
      beam(x + wa, a * h, z + wa, x - wc, b * h, z + wc, .2, c, oo);
      beam(x - wc, b * h, z + wc, x + wc, b * h, z + wc, .22, c, oo);
    }
    for (const u of o.decks || [.34, .58]) box(x, u * h, z, W2(u) * 2.5, .7, W2(u) * 2.5, o.dc || c1, oo);
    box(x, h, z, .9, 1.1, .9, c2 || c1, oo); beam(x, h, z, x, h + 3, z, .22, c1, oo);
    for (const u of [.15, .4, .65, .9]) glow(x, h * u, z + wb, wb * 1.15, '#ffb050', .65);
  }
  function pyramid(x, y, z, r, h, c, o) { cone(x, y, z, r, h, c, 4, o, Math.PI / 4 - .18); }
  function onion(x, y, z, r, h, body, cap, stripe) {
    cyl(x, y, z, r * .8, r * .85, h, body, 10, lit);
    windows(x, y + h - 2, z, r * 1.2, 2, r * 1.7, { dx: .7, lit: .8, noside: 1 });
    cyl(x, y + h, z, r, r * .9, .4, '#f0e6d8', 10, lit);
    const pr = [[.75, 0], [1.12, .35], [1.18, .7], [.95, 1.1], [.5, 1.5], [.16, 1.85], [0, 2.3]];
    lathe(x, y + h + .4, z, r, r, pr, cap, 14, lit);
    if (stripe) for (let k = 0; k < 8; k++) { // dilimli soğan kubbe
      const a = k / 8 * Math.PI * 2;
      for (let j = 0; j < pr.length - 2; j++) {
        const [r0, y0] = pr[j], [r1, y1] = pr[j + 1], a0 = a + y0 * .9, a1 = a + y1 * .9, q = r * 1.03;
        beam(x + Math.sin(a0) * r0 * q, y + h + .4 + y0 * r, z + Math.cos(a0) * r0 * q, x + Math.sin(a1) * r1 * q, y + h + .4 + y1 * r, z + Math.cos(a1) * r1 * q, r * .2, stripe, lit);
      }
    }
    box(x, y + h + .4 + r * 2.2, z, .12, 1.1, .12, '#e8c468', lit);
    box(x, y + h + .4 + r * 2.2 + .65, z, .6, .12, .12, '#e8c468', lit);
    glow(x, y + h + r, z + r + .5, r * 2.6, cap, .45);
  }
  function tower(x, z, w, h, d, c, o = {}) { // cam gökdelen
    box(x, 0, z, w, h, d, c);
    windows(x, 1, z, w, h - 1.2, d, { dx: o.dx || 1.1, dy: o.dy || 1.25, ww: .72, wh: .45, glass: o.glass || '#86b4d6', lit: o.lit === undefined ? .42 : o.lit, cols: o.cols });
  }
  function junk(x, z, s) {
    lathe(x, .1, z, s, s * .5, [[0, 0], [1, .5], [1.5, 2]], '#6e3f30', 6);
    box(x, s, z, s * 3.6, s * .5, s, '#7c4a36');
    for (const [dx, h, w] of [[-1, 4.2, 1.5], [.7, 5.6, 2]]) {
      beam(x + dx * s, s, z, x + dx * s, s * (h + 1.6), z, s * .12, '#4c3228');
      for (let i = 0; i < 4; i++) {
        const y0 = s * (1.8 + i * h / 4), y1 = y0 + s * (h / 4 - .12), ww = s * w * (1 - i * .12);
        quad(P(x + dx * s - ww * .35, y0, z + .2), P(x + dx * s + ww, y0, z + .2), P(x + dx * s + ww * (.9 - i * .05), y1, z + .2), P(x + dx * s - ww * .3, y1, z + .2), '#d8603c', { nocull: 1, flood: 1 });
      }
    }
  }
  function flags(x0, y0, x1, y1, z, sag, n) {
    const cs = ['#3f78d8', '#f4f2ee', '#d8483c', '#3f9a5a', '#f2c038'];
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag;
      beam(px, py, z, x, y, z, .06, '#8a7a6a');
      quad(P(px + .15, py - .9, z), P(x - .15, y - .9, z), P(x - .1, y, z), P(px + .1, py, z), cs[i % 5], { nocull: 1, flood: 1 });
      px = x; py = y;
    }
  }

  // ---------- şehirler ----------
  const stone = ['#e9ddc7', '#d9c4a4', '#efe6d6', '#cdb79a'];
  const CITY = {
    istanbul() {
      ridge(-185, 14, '#6d8f7e', { round: 1 });
      water(-52, -125);
      hill(-30, -92, 26, 13, 9, '#5f8a58', { round: 1 });
      mosque(-24, 7.6, -82, 1.3);
      mosque(-52, 5, -105, .9);
      // Galata benzeri taş kule
      hill(27, -80, 14, 9, 7, '#6b8c58', { round: 1 });
      cyl(25, 4, -73, 2.7, 3, 13, '#d9c3a0', 14, lit);
      windows(25, 12, -73, 3.6, 4, 5.7, { dx: 1.1, lit: .9, noside: 1 });
      cyl(25, 17, -73, 3.3, 3.3, .6, '#c4ab85', 14, lit);
      cyl(25, 17.6, -73, 2.6, 2.6, 1.7, '#e3cfae', 14, lit);
      cyl(25, 19.3, -73, 3, 3, .4, '#c4ab85', 14, lit);
      cone(25, 19.7, -73, 3, 6, '#6a5a66', 14, lit); box(25, 25.6, -73, .16, 1.4, .16, '#e8c468', lit);
      glow(25, 17, -69, 7, '#ffb860', .7);
      suspension(40, 70, -102, 8, 27, '#c9584a');
      for (const [a, b, y] of [[-42, -8, 5.5], [14, 38, 4]]) filler({ n: (b - a) / 3 | 0, x0: a, x1: b, z0: -72, z1: -66, h0: 3 + y * .3, h1: 6 + y * .4, cols: ['#f0e0c8', '#d98c6a', '#e8c08a', '#c9d2d8', '#b86a58'], roof: 'hip' });
      filler({ n: 30, z0: -62, z1: -56, h0: 2.5, h1: 5.5, cols: stone, roof: 'hip' });
      grove(-70, 80, -66, -54, 40, 1, 1.8, 'round'); grove(-48, -2, -80, -74, 14, 1, 1.6, 'cypress', 3);
    },
    atina() {
      ridge(-175, 18, '#9d97a0', { round: 1 });
      hill(-25, -85, 27, 14, 14, '#c2a67e', { top: .55, sharp: .7, c2: '#a99070', rough: .2, rings: 6, topc: '#d8c498' });
      box(-25, 13.4, -85, 22, 1, 10, '#ddcda8', lit); box(-25, 14.4, -85, 20, .6, 9, '#e8dabc', lit);
      for (let i = 0; i < 9; i++) for (const z of [-81, -89]) { cyl(-33.8 + i * 2.2, 15, z, .42, .55, 7, z > -85 ? '#f5ead2' : '#cdbb9c', 8, lit); box(-33.8 + i * 2.2, 22, z, 1.25, .4, 1.25, '#efe2c4', lit); }
      box(-25, 22.4, -85, 20, 1.5, 9.4, '#ead9b6', lit);
      roof('gable', -25, 23.9, -85, 20.6, 9.8, 0.01, '#d9c49c');
      tri(P(-35.3, 23.9, -80.2), P(-14.7, 23.9, -80.2), P(-25, 27.2, -80.2), '#f0e0bc', lit);
      tri(P(-32.6, 24.3, -80.15), P(-17.4, 24.3, -80.15), P(-25, 26.6, -80.15), '#cdb38a', lit);
      for (const s of [-1, 1]) quad(P(-25 + s * 10.5, 23.9, -80), P(-25, 27.4, -80), P(-25, 27.4, -90), P(-25 + s * 10.5, 23.9, -90), '#d9a878', { nocull: 1, flood: 1 });
      glow(-25, 19, -78, 16, '#ffbe6a', .55);
      // ikinci tepe ve küçük şapel
      hill(36, -105, 17, 12, 19, '#98a070', { sharp: 1.1, c2: '#b0a37c' });
      house(36, 18, -105, 3, 2.5, 3, '#f7f4ec', { win: 0 }); dome(36, 20.7, -105, 1.3, '#4f86c4', lit); glow(36, 20, -102, 4, '#ffd090');
      for (const [z, y, h] of [[-58, 0, 4], [-66, 2, 4.5], [-73, 4, 4.5]]) filler({ n: 38, z0: z - 3, z1: z, h0: h * .6, h1: h * 1.4 + y, cols: ['#faf6ee', '#f1e9da', '#fdfcf8', '#e9dcc4'], rc: 0, rcs: ['#e4d6bc', '#c8684a', '#5a8ec2'], win: { dx: 1.2, glass: '#3f6fa0' } });
      grove(-65, 80, -68, -54, 34, 1, 1.6, 'cypress', 1);
    },
    roma() {
      ridge(-180, 14, '#8d9c8a', { round: 1 });
      // oval amfitiyatro kalıntısı
      const cx = -24, cz = -86, rx = 17, rz = 9, n = 40;
      for (let lv = 0; lv < 4; lv++) for (let i = 0; i < n; i++) {
        const a = (i + .5) / n * Math.PI * 2, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
        if (lv === 3 && !(Math.sin(a) < .2 || Math.cos(a) < -.45)) continue;
        if (lv === 2 && Math.cos(a) > .8) continue;
        const nx = Math.cos(a) / rx, nz = Math.sin(a) / rz, ry = Math.atan2(nx, nz), w = Math.hypot(rx * Math.sin(a), rz * Math.cos(a)) * Math.PI * 2 / n * 1.04;
        const y = 2 + lv * 4.3, front = Math.sin(a) > -.1;
        const tx = Math.cos(ry), tz = -Math.sin(ry), ox = Math.sin(ry), oz = Math.cos(ry);
        const at = (u, v, off = 0) => P(x + tx * u + ox * off, y + v, z + tz * u + oz * off);
        const sc = front ? '#e3c396' : '#c4a17c';
        if (lv < 3) {
          box(x + tx * -w * .42, y, z + tz * -w * .42, w * .26, 4.3, 1.1, sc, lit, ry);
          box(x, y + 3.2, z, w, 1.1, 1.1, sc, lit, ry);
          for (const s of [-1, 1]) tri(at(s * w * .5, 3.2, .57), at(s * w * .5, 1.9, .57), at(s * w * .05, 3.2, .57), sc, { flood: 1, nocull: 1 });
          quad(at(-w / 2, 0, -.3), at(w / 2, 0, -.3), at(w / 2, 3.2, -.3), at(-w / 2, 3.2, -.3), night ? '#ff9a3c' : '#6e4a3c', night ? { emit: 1 } : {});
          box(x, y + 4.05, z, w * 1.04, .3, 1.5, '#f0d8ac', lit, ry);
        } else { box(x, y, z, w, i % 3 ? 3 : 2.3, .9, sc, lit, ry); if (i % 2) box(x + ox * .5, y + 1, z + oz * .5, .7, 1, .1, '#5e4238', {}, ry); }
      }
      glow(cx, 9, -74, 20, '#ff9c40', .45);
      // kubbeli bazilika
      box(31, 0, -100, 16, 12, 8, '#e6cfa8', lit); windows(31, 3, -100, 16, 8, 8, { dx: 2, dy: 3 });
      cyl(31, 12, -100, 5, 5.2, 5.5, '#efdcb8', 16, lit); windows(31, 13, -100, 7, 3.5, 10.6, { dx: 1.4, lit: .9, noside: 1 });
      dome(31, 17.5, -100, 5, '#8ea4ae', lit, 1.25, 18); cyl(31, 23.6, -100, 1.1, 1.2, 2.2, '#f0e2c4', 10, lit); dome(31, 25.8, -100, 1.2, '#8ea4ae', lit); box(31, 26.8, -100, .16, 1.6, .16, '#e8c468', lit);
      glow(31, 19, -92, 10, '#ffc070', .6);
      for (const x of [50, -58]) { house(x, 0, -92, 6, 11, 5, '#d98f62', { roof: 'hip' }); dome(x, 12.8, -92, 2.4, '#9a7a6a', lit, 1.2); }
      filler({ n: 34, z0: -70, z1: -62, h0: 3.5, h1: 7, cols: ['#e8a870', '#d98a5c', '#f0cf9a', '#c97a58', '#eadcc0'], roof: 'hip' });
      for (const [a, b] of [[-72, -46], [-2, 14], [20, 72]]) grove(a, b, -66, -58, (b - a) / 6 | 0, 3, 4.6, 'pine', 1.5);
      grove(-60, 75, -58, -54, 30, 1, 2, 'cypress');
    },
    paris() {
      ridge(-190, 11, '#8d9fa8', { round: 1 });
      lattice(-21, -92, 29, 8.5, '#8a6a55', null, { decks: [.2, .42], dc: '#9c7a60', night: '#e8a448' });
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI / 2, b = (i + 1) / 8 * Math.PI / 2; beam(-21 + s * 5.6 * Math.cos(a), 5.8 * Math.sin(a), -85.4, -21 + s * 5.6 * Math.cos(b), 5.8 * Math.sin(b), -85.4, .35, '#8a6a55', lit); }
      // tepedeki beyaz bazilika
      hill(43, -112, 25, 14, 14, '#6e9460', { round: 1 });
      for (const [dx, r, y] of [[0, 3.6, 17], [-5, 2, 14.5], [5, 2, 14.5]]) { cyl(43 + dx, 11, -106, r, r, y - 11, '#f6f0e4', 10, lit); dome(43 + dx, y, -106, r, '#fbf6ec', lit, 1.7); cyl(43 + dx, y + r * 1.65, -106, .2, .5, 1.2, '#eee6d8', 6, lit); }
      glow(43, 18, -100, 11, '#ffe2b0', .7);
      for (const [z, h0, h1] of [[-60, 4, 6], [-69, 6, 8.5], [-79, 7, 10]]) filler({ n: 27, z0: z - 2, z1: z, h0, h1, wk: 1.08, cols: ['#efe1c6', '#e6d3b4', '#f3e9d4', '#dcc7a6'], roof: 'mansard', rcs: ['#66788e', '#596a80', '#72808e'], win: { dx: 1.15, dy: 1.4, wh: .62, glass: '#56667c' } });
      for (let i = 0; i < 40; i++) { const x = rr(-70, 80); box(x, rr(9, 11) * calm(x), rr(-82, -74), .5, 1, .5, '#b86a50'); }
      grove(-70, 85, -58, -53, 46, 1.2, 2, 'round');
    },
    londra() {
      ridge(-190, 10, '#8797a6', { round: 1 });
      water(-52, -130, '#6f93a8');
      // saat kulesi
      const x = -14, z = -74, sc = '#d9b77c';
      box(x, 0, z, 4.4, 17, 4.4, sc, lit); for (let i = -2; i <= 2; i++) box(x + i * 1.05, 0, z + 2.25, .28, 17, .2, '#c29c62', lit);
      windows(x, 4, z, 4.4, 12, 4.4, { dx: 1.05, dy: 2, ww: .35, wh: .6 });
      box(x, 17, z, 5.4, 5, 5.4, '#e4c48a', lit); box(x, 16.7, z, 5.8, .4, 5.8, '#a98650', lit); box(x, 22, z, 5.8, .5, 5.8, '#a98650', lit);
      put(geom('disc', () => new THREE.CircleGeometry(1, 24)), x, 19.5, z + 2.76, 2.05, 2.05, 1, '#fff6d8', night ? { emit: 1 } : {});
      put(geom('ring', () => new THREE.RingGeometry(.88, 1.05, 24)), x, 19.5, z + 2.8, 2.15, 2.15, 1, '#6a5030');
      box(x, 19.4, z + 2.9, .2, 1.6, .06, '#33343c'); box(x + .5, 19.4, z + 2.9, 1.1, .22, .06, '#33343c');
      box(x, 22.5, z, 4, 1, 4, sc, lit); roof('hip', x, 23.5, z, 4.6, 4.6, 4, '#4f6a70'); box(x, 27.3, z, .18, 1.6, .18, '#e8c468', lit);
      for (const s of [-1, 1]) for (const q of [-1, 1]) cone(x + s * 2.6, 22.4, z + q * 2.6, .45, 2.6, '#c29c62', 6, lit);
      glow(x, 19.5, z + 4, 6, '#ffe0a0', .9);
      house(x - 13, 0, -76, 20, 8, 4, '#cfab74', { roof: 'gable', rc: '#566a74', o: lit }); for (let i = 0; i < 11; i++) cone(x - 23 + i * 2, 8, -73.8, .3, 2.4, '#c29c62', 5, lit);
      // iki kuleli köprü
      for (const bx of [-57, -40]) { box(bx, 0, -90, 4.2, 19, 4.2, '#d8ccb4', lit); windows(bx, 8, -90, 4.2, 10, 4.2, { dx: 1.2, dy: 2.4 }); roof('hip', bx, 19, -90, 3.6, 3.6, 5, '#54708a'); for (const s of [-1, 1]) for (const q of [-1, 1]) { cyl(bx + s * 2.1, 0, -90 + q * 2.1, .55, .55, 20.5, '#c9bba0', 7, lit); cone(bx + s * 2.1, 20.5, -90 + q * 2.1, .7, 2.6, '#54708a', 7, lit); } glow(bx, 14, -85, 7, '#ffd9a0', .6); }
      box(-48.5, 15.5, -90, 13, .9, 1.4, '#6fa8c4', lit); box(-48.5, 7, -90, 56, 1, 3, '#5f92b4', lit);
      for (const [a, b] of [[-59, -72], [-38, -25]]) beam(a, a < -50 ? 16 : 16, -88.5, b, 8, -88.5, .35, '#6fa8c4', lit);
      // büyük dönme dolap (döner)
      const wx = 30, wy = 16, wz = -84, r = 12.5;
      for (const s of [-1, 1]) beam(wx + s * 5.5, 0, wz + 1.5, wx, wy, wz - .6, .7, '#dfe5ee', lit);
      const wheel = part(() => {
        for (let i = 0; i < 32; i++) {
          const a = i / 32 * Math.PI * 2, b = (i + 1) / 32 * Math.PI * 2;
          for (const k of [1, .9]) beam(wx + Math.cos(a) * r * k, wy + Math.sin(a) * r * k, wz, wx + Math.cos(b) * r * k, wy + Math.sin(b) * r * k, wz, k === 1 ? .38 : .18, night ? '#7fd4ff' : '#eef2f8', night ? { emit: 1 } : {});
          if (i % 2 === 0) { beam(wx, wy, wz, wx + Math.cos(a) * r, wy + Math.sin(a) * r, wz, .1, '#c8d2e0', lit); ball(wx + Math.cos(a) * r * 1.08, wy + Math.sin(a) * r * 1.08, wz, .7, .55, .6, night ? '#ffe6b0' : '#8fc4e6', night ? { emit: 1 } : {}, 6); }
        }
        ball(wx, wy, wz, 1.1, 1.1, .8, '#d8dee8', lit);
      });
      animated.push({ s: wheel, pivot: [wx, wy, wz], f: (m, t) => { m.rotation.z = t * .06; } });
      glow(wx, wy, wz - 1, 17, '#4aa8ff', .35);
      filler({ n: 16, x0: 46, x1: 92, z0: -100, z1: -80, h0: 9, h1: 17, cols: ['#b8c4d0', '#9fb0c2', '#c9bda8'] });
      filler({ n: 36, z0: -67, z1: -60, h0: 3.5, h1: 7, cols: ['#b4654c', '#c9806a', '#d8ccb8', '#9a6a58', '#c7b294'], roof: 'mix', rcs: ['#54606e', '#6a5a5a'] });
    },
    rio() {
      ridge(-190, 17, '#6f9a9c', { round: 1 });
      water(-60, -135, '#3fa6c0', '#d8f2f0');
      // şeker kellesi tepeleri
      hill(-34, -100, 10, 9, 26, '#8a7a70', { round: 0, sharp: .38, top: 0, c2: '#5f7c52', rough: .09, rings: 9, lean: 3 });
      hill(-52, -96, 12, 9, 14, '#66805a', { round: 1, c2: '#87766a' });
      hill(-34, -93, 13, 6, 6, '#3f7a4a', { round: 1 });
      for (let i = 0; i < 2; i++) beam(-52, 13.6, -95.5 + i * .4, -30, 24, -99, .1, '#555a66');
      box(-42, 17.2, -96.8, 1.6, 1.2, .8, '#f4c24a', { flood: 1 });
      // zirvede soyut anıt
      hill(34, -105, 24, 14, 24, '#3f7450', { sharp: .85, c2: '#4f8456', rough: .2, rings: 8, top: .04 });
      hill(52, -100, 18, 11, 15, '#4a7d52', { round: 1 });
      box(34, 23, -105, 2.2, 2, 2, '#b8ae9e', lit);
      cyl(34, 25, -105, .55, .95, 6, '#f4efe2', 8, lit); box(34, 29, -105, 7, .8, .7, '#f4efe2', lit); ball(34, 31.6, -105, .65, .75, .65, '#f4efe2', lit);
      glow(34, 28, -102, 7, '#fff0c8', 1.1);
      filler({ n: 30, z0: -64, z1: -58, h0: 4, h1: 9, cols: ['#fbf3e4', '#f6c88a', '#e8907a', '#bfe0e4', '#f4e0a0'], win: { dx: 1.1 } });
      filler({ n: 14, x0: -28, x1: -4, z0: -82, z1: -74, h0: 6, h1: 12, cols: ['#f2ece0', '#e4d8c8', '#cfe0ea'] });
      for (let i = 0; i < 50; i++) { const x = rr(14, 62), z = rr(-92, -84); house(x, rr(0, 6), z, 2, 1.8, 2, pick(['#f0a060', '#e8d0a0', '#d86a5a', '#7ab8c0', '#f4f0e4']), { win: { dx: 1, lit: .7 } }); }
      grove(-70, 85, -60, -54, 20, 1.7, 2.6, 'palm');
    },
    barselona() {
      ridge(-180, 17, '#8a9a80', { round: 1 });
      water(-58, -120, '#4aa4cc');
      const x = -22, z = -86, c = '#c99a6e';
      box(x, 0, z - 1, 19, 11, 7, c, lit); windows(x, 3, z - 1, 19, 8, 7, { dx: 1.6, dy: 2.6, ww: .4, wh: .75 });
      const spire = (dx, dz, h, r, k) => {
        lathe(x + dx, 6, z + dz, r, h, [[1, 0], [.98, .3], [.86, .55], [.66, .74], [.42, .9], [.2, .97], [0, 1]], k || c, 9, lit);
        for (let j = 0; j < 7; j++) for (const s of [-.45, .15, .7]) { const u = .3 + j * .09, rad = r * (1.02 - u * u * .75); box(x + dx + Math.sin(s) * rad, 6 + u * h, z + dz + Math.cos(s) * rad, r * .22, h * .045, .12, night ? '#ffb850' : '#6a4a3c', night ? { emit: 1 } : {}, s); }
        ball(x + dx, 6 + h + .3, z + dz, r * .36, r * .36, r * .36, pick(['#e8b840', '#d84a3a', '#4f9a70', '#f4efe0']), lit);
      };
      for (const [dx, h] of [[-7.5, 16], [-4.8, 19.5], [4.8, 19.5], [7.5, 16]]) spire(dx, 3, h, 1.35);
      spire(0, -1, 24, 2.3, '#d6ab7c'); spire(-2.5, -3, 19, 1.3); spire(2.5, -3, 19, 1.3);
      for (let i = -1; i <= 1; i++) { tri(P(x + i * 4 - 2, 6, z + 3), P(x + i * 4 + 2, 6, z + 3), P(x + i * 4, 12.5, z + 3), '#b4845c', lit); quad(P(x + i * 4 - .9, 2, z + 3.1), P(x + i * 4 + .9, 2, z + 3.1), P(x + i * 4 + .6, 8, z + 3.1), P(x + i * 4 - .6, 8, z + 3.1), night ? '#ff9a40' : '#7a5242', night ? { emit: 1 } : {}); }
      glow(x, 16, -78, 17, '#ff9e48', .4);
      // yuvarlak kule ve tepe
      lathe(35, 0, -100, 3.6, 25, [[1, 0], [1.1, .3], [1, .62], [.7, .86], [.35, .97], [0, 1]], night ? '#3a5a90' : '#6f9ec4', 14, lit);
      for (let i = 1; i < 16; i++) { const u = i / 17; cyl(35, u * 25, -100, 3.95 * (1 - u * u * u * .7), 3.95 * (1 - u * u * u * .7), .22, night ? pick(['#ff5a70', '#5a8aff', '#c060e0']) : '#cfe2f0', 14, night ? { emit: 1 } : {}, true); }
      hill(62, -115, 24, 13, 17, '#6f9058', { round: 1 });
      for (const [zz, h] of [[-62, 5], [-70, 7], [-77, 8]]) filler({ n: 30, z0: zz - 2, z1: zz, h0: h * .7, h1: h * 1.1, cols: ['#f0c890', '#e89870', '#f4e2b8', '#d8c0a0', '#e8b4a0', '#bcd4c0'], roof: 'hip', rcs: ['#c4603c', '#b4502f', '#d07848'] });
      grove(-70, 85, -60, -54, 16, 1.8, 2.6, 'palm');
    },
    sidney() {
      ridge(-190, 10, '#7f9a94', { round: 1 });
      water(-52, -140, '#2f8cc0');
      // yelken kabuklar
      const shell = (x, y, z, w, h, lean, c) => {
        const n = 9, m = 5, pt = (u, v) => { const th = v * (1 - u * u * .1); const half = w * (1 - Math.pow(u, 1.5)) * .5; return P(x + lean * Math.pow(u, 1.7) + th * half, y + h * Math.sin(u * Math.PI / 2 * .98), z + (1 - th * th) * half * .9); };
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u0 = i / n, u1 = (i + 1) / n, v0 = j / m * 2 - 1, v1 = (j + 1) / m * 2 - 1; quad(pt(u0, v0), pt(u0, v1), pt(u1, v1), pt(u1, v0), j % 2 ? c : '#f4f0e8', { nocull: 1, flood: 1 }); }
        for (const e of [-1, 1]) for (let i = 0; i < n; i++) beam(...pt(i / n, e).toArray(), ...pt((i + 1) / n, e).toArray(), .25, '#c8bca8', lit);
        quad(pt(0, -1), pt(0, 1), P(x + lean * .25, y + h * .45, z + .5), P(x + lean * .2, y + h * .45, z + .5), night ? '#ffb45a' : '#6e88a0', night ? { emit: 1, nocull: 1 } : { nocull: 1 });
      };
      box(-22, 0, -82, 34, 5.5, 12, '#c9a48a', lit); windows(-22, 2.6, -82, 34, 2.6, 12, { dx: 1.5, lit: .8 });
      shell(-31, 5.5, -81, 12, 15, 5.5, '#fffaf0'); shell(-25.5, 5.5, -82.5, 11, 12.5, 4.5, '#f8f4ea'); shell(-35, 5.5, -79, 8, 8, -4, '#fffaf0');
      shell(-17, 5.5, -80, 11, 17, -5, '#fffaf0'); shell(-11.5, 5.5, -81.5, 9, 11, -4, '#f4f0e8');
      glow(-23, 12, -74, 18, '#ffe8c0', .4);
      // kemerli köprü
      const x0 = 17, x1 = 67, z = -102, deck = 8;
      const up = u => deck - 4 + 21 * 4 * u * (1 - u), lo = u => deck - 5 + 16 * 4 * u * (1 - u);
      for (let i = 0; i < 18; i++) {
        const a = i / 18, b = (i + 1) / 18, xa = x0 + (x1 - x0) * a, xb = x0 + (x1 - x0) * b;
        for (const [f, th] of [[up, .65], [lo, .75]]) beam(xa, f(a), z + 1.5, xb, f(b), z + 1.5, th, '#66788c', lit);
        beam(xa, lo(a), z + 1.5, xa, up(a), z + 1.5, .28, '#66788c', lit); beam(xa, lo(a), z + 1.5, xb, up(b), z + 1.5, .24, '#66788c', lit);
        if (lo(a) > deck) beam(xa, deck, z + 1.5, xa, lo(a), z + 1.5, .18, '#8494a6');
        if (night) box(xa, up(a) + .2, z + 2, .4, .4, .1, '#ffe6b0', { emit: 1 });
      }
      box(42, deck - .8, z, 66, 1, 3, '#76808e');
      for (const x of [x0 - 1, x1 + 1]) { box(x, 0, z + 1, 4, 13, 5, '#d8c4a4', lit); box(x, 13, z + 1, 3, 1, 4, '#c8b090', lit); }
      for (let i = 0; i < 8; i++) tower(rr(-1, 4) + i * 1.6 + (i > 3 ? 8 : -9) - 40 * (i < 2), -115 + rr(-5, 5), rr(4, 6), rr(14, 24) * (i > 3 ? .7 : 1), 4, pick(['#8aa4bc', '#a8bccc', '#c8c0b0']));
      filler({ n: 32, z0: -66, z1: -60, h0: 2, h1: 4.5, cols: stone, roof: 'hip', x0: 2, x1: 92 });
      grove(-70, -44, -70, -60, 12, 1.5, 2.5, 'round'); grove(30, 90, -62, -56, 16, 1.5, 2.5, 'round');
      for (const [bx, bz] of [[4, -66], [26, -72]]) { box(bx, .2, bz, 5, 1, 2, '#2f6a58'); box(bx, 1.2, bz, 3.4, 1, 1.6, '#f4f0e4', lit); }
    },
    katmandu() {
      ridge(-215, 40, '#7b86b0', { snow: .42, sharp: 1.15, n: 11, rough: .25 });
      ridge(-168, 17, '#5f7f78', {});
      // stupa
      const x = -22, z = -80;
      box(x, 0, z, 22, 4, 12, '#e8dcc8', lit); box(x, 4, z, 18, 1.6, 10, '#f4ecdc', lit);
      dome(x, 5.6, z, 8, '#fbf7ee', lit, .82, 22);
      cyl(x, 11.6, z, 7.9 * .5, 7.9 * .56, .4, '#e8b040', 16, lit);
      box(x, 12, z, 5, 3.6, 5, '#e8b848', lit);
      for (const s of [-1, 1]) { box(x + s * 1.1, 13.5, z + 2.55, 1.3, .5, .1, '#f8f4ea', lit); box(x + s * 1.1, 13.55, z + 2.62, .45, .45, .08, '#2a4a8a'); }
      box(x, 12.4, z + 2.55, .3, 1, .1, '#a8503c');
      for (let i = 0; i < 9; i++) box(x, 15.6 + i * .75, z, 4.4 - i * .36, .55, 4.4 - i * .36, i % 2 ? '#d89830' : '#f0c050', lit);
      cyl(x, 22.3, z, 1.5, 1.2, .5, '#f0c050', 10, lit); cone(x, 22.8, z, .7, 2.6, '#f8cc58', 8, lit);
      glow(x, 14, -72, 13, '#ffb850', .6);
      for (const s of [-1, 1]) { flags(x, 23.5, x + s * 19, 3.5, z + 5, 2, 20); flags(x, 23, x + s * 11, 3, z + 8, 1.2, 15); }
      // pagoda tapınakları
      for (const [px, h, pz] of [[23, 1, -74], [38, .8, -86], [-52, .85, -82]]) {
        box(px, 0, pz, 9 * h, 5 * h, 8 * h, '#b8604a', lit); windows(px, 2, pz, 9 * h, 3 * h, 8 * h, { dx: 1.4, lit: .8 });
        for (let i = 0; i < 3; i++) { const y = (5 + i * 4.2) * h, w = (12 - i * 2.8) * h; roof('hip', px, y, pz, w, w, 2.2 * h, '#8a4438'); if (i < 2) box(px, y + 1.4 * h, pz, w * .45, 3 * h, w * .45, '#a85440', lit); if (i < 2) windows(px, y + 1.8 * h, pz, w * .45, 2.2 * h, w * .45, { dx: 1, lit: .8, noside: 1 }); }
        cone(px, 15.4 * h, pz, .5, 2.4 * h, '#f0c050', 6, lit);
      }
      filler({ n: 38, z0: -66, z1: -57, h0: 2.5, h1: 6, cols: ['#c8785a', '#d89870', '#b86048', '#e8d0b0', '#d8b878', '#a8c0c8'], roof: 'mix', rcs: ['#8a4a3c', '#a86048'] });
      grove(-70, 85, -56, -52, 24, 1, 1.7, 'round');
    },
    zermatt() {
      ridge(-215, 25, '#8290b4', { snow: .5, sharp: 1.1, n: 11 });
      // tek sivri piramit zirve (eğik tepeli)
      {
        const z = -150, x = -36, base = [[-34, 0, 0], [-20, 0, 13], [3, 0, 18], [23, 0, 11], [34, 0, -2]].map(a => P(x + a[0], a[1] - .3, z + a[2]));
        const mids = [[-13, 19, 1], [-6, 21, 8], [3, 23, 10], [9, 20, 6], [15, 18, 0]].map(a => P(x + a[0], a[1], z + a[2]));
        const sh = [[-2, 35, 0], [.5, 36, 3], [4, 37, 4], [6, 35, 2], [7.5, 33, 0]].map(a => P(x + a[0], a[1], z + a[2]));
        const tip = P(x + 8, 47, z);
        const cs = ['#d8e2f4', '#6f6a82', '#f6f9ff', '#8a7f92'];
        for (let i = 0; i < 4; i++) {
          quad(base[i], base[i + 1], mids[i + 1], mids[i], i % 2 ? '#5f5a72' : '#857a8c');
          quad(mids[i], mids[i + 1], sh[i + 1], sh[i], cs[i]);
          tri(sh[i], sh[i + 1], tip, i === 1 ? '#7c7490' : '#f6f9ff', { flood: 1 });
        }
        tri(mids[0].clone().add(P(2, 3, 9)), mids[1].clone().add(P(3, -4, 6)), sh[1].clone().add(P(0, -3, 7)), '#f4f8ff');
      }
      ridge(-118, 13, '#4e7466', { sharp: 1, n: 10 });
      for (let i = 0; i < 24; i++) {
        const x = i < 14 ? rr(-48, -2) : rr(16, 56), z = rr(-82, -64), y = Math.max(0, (-z - 64) * .3), w = rr(4, 5.5);
        hill(x, z - 2, 6, 3, y + .6, '#84a866', { round: 1, seg: 10, rings: 3 });
        box(x, y, z, w, 2.2, 4, '#f0e6d4', lit); box(x, y + 2.2, z, w, 2, 4, '#8a5638', lit);
        roof('gable', x, y + 4.2, z, w * 1.35, 5.2, 2.1, night || t.snow || R() < .4 ? '#e8eef8' : '#6a5048');
        tri(P(x - w * .42, y + 4.2, z + 2.05), P(x + w * .42, y + 4.2, z + 2.05), P(x, y + 5.4, z + 2.05), '#9a6440');
        box(x, y + 2.3, z + 2.2, w * 1.02, .25, .4, '#6a4030'); windows(x, y, z, w, 4.4, 4, { dx: 1.3, dy: 1.7, lit: .75 });
      }
      box(30, 0, -92, 3.4, 13, 3.4, '#e8e0d0', lit); roof('hip', 30, 13, -92, 4, 4, 8, '#4f6a78'); windows(30, 8, -92, 3.4, 4.5, 3.4, { dx: 1.2, lit: .9 }); glow(30, 11, -88, 5, '#ffd088');
      grove(-75, 90, -62, -53, 55, 1.6, 3, 'fir'); grove(-70, 85, -98, -88, 40, 2, 3.6, 'fir');
    },
    machu() {
      ridge(-195, 30, '#6d8c98', { sharp: .8, rough: .25 });
      hill(36, -110, 17, 13, 34, '#3f6e4c', { sharp: .55, c2: '#557f50', rough: .2, rings: 10, lean: -3 });
      hill(57, -100, 16, 12, 22, '#4a7850', { sharp: .7, c2: '#6a8a58', rings: 8 });
      hill(-60, -115, 25, 14, 32, '#3f6a50', { sharp: .75, c2: '#547a52', rings: 9 });
      hill(10, -135, 25, 12, 17, '#54805c', { sharp: .8 });
      // teraslar
      for (let i = 0; i < 7; i++) {
        const y = i * 2, w = 46 - i * 4.4, z = -72 - i * 3.2, x = -24;
        box(x, y - .3, z - 5, w, 2.1, 10, '#a89880');
        box(x, y + 1.8, z - 5, w + .2, .35, 10.2, i % 2 ? '#79a44e' : '#8ab456');
        for (let k = 0; k < w / 3; k++) box(x - w / 2 + k * 3 + 1, y + .2 + (k % 2) * .6, z + .05, 1.4, .5, .12, '#8a7a66');
        for (let k = -3; k <= 3; k++) box(x + 4 + k * .4, y + .3 + k * .28, z + .15, .7, .22, .3, '#c8b898');
      }
      for (const [dx, y, z, w] of [[-9, 14, -94, 5], [-2, 14, -96, 6], [6, 14, -94, 4.5], [13, 10, -86, 4], [-17, 10, -86, 4], [1, 12, -91, 3.5]]) {
        const x = -24 + dx;
        box(x, y, z, w, 2.8, 3, '#c4b49c', lit);
        for (const s of [-1, 1]) tri(P(x + s * w / 2, y + 2.8, z + 1.5), P(x - s * 0 + s * (w / 2 - 1.2), y + 2.8, z + 1.5), P(x + s * (w / 2 - .2), y + 4.6, z + 1.5), '#bcab92', { nocull: 1, flood: 1 });
        roof('gable', x, y + 2.8, z - .2, w * .96, 2.8, 1.7, '#a8894e');
        for (let k = -1; k <= 1; k++) box(x + k * w * .28, y + .4, z + 1.52, .6, 1.3, .08, night ? '#ffa848' : '#5a4636', night ? { emit: 1 } : {});
      }
      glow(-24, 16, -84, 14, '#ffac50', .4);
      hill(30, -80, 20, 9, 9, '#5a8a4c', { round: 1, c2: '#709c50' });
      for (let i = 0; i < 4; i++) box(27, 5 + i * 1.3, -74 - i, 11 - i * 2, 1.3, 2, '#b4a488');
      for (let i = 0; i < 5; i++) { const x = 46 + i * 2.6; ball(x, 4 + (i % 2), -84, 1, .6, .6, '#f0e8da'); beam(x + .8, 4.3 + (i % 2), -84, x + 1.2, 5.7 + (i % 2), -84, .35, '#f0e8da'); }
      grove(-75, 90, -66, -54, 50, 1.8, 3.2, 'round');
    },
    vegas() {
      ridge(-180, 17, '#b07a68', { sharp: .7, rough: .3 });
      ridge(-145, 8, '#c49468', { round: 1 });
      pyramid(-32, 0, -96, 19, 22, night ? '#2a3458' : '#5f7690', {});
      for (let i = 1; i < 10; i++) { const u = i / 10, r = 19.15 * (1 - u), y = 22 * u, q = (k) => P(-32 + Math.sin(Math.PI / 4 - .18 + k * Math.PI / 2) * r, y, -96 + Math.cos(Math.PI / 4 - .18 + k * Math.PI / 2) * r); for (const k of [-1, 0]) beam(...q(k).toArray(), ...q(k + 1).toArray(), .14, '#c8b070', night ? { emit: 1 } : {}); }
      beam(-32, 22, -96, -32, night ? 46 : 24, -96, night ? .8 : .3, '#d8ecff', { emit: 1 });
      glow(-32, 22, -92, 7, '#c8e0ff', 1.4);
      // neon kuleler
      const neon = ['#ff3f8a', '#38d8ff', '#ffd23a', '#b060ff', '#4aff9a', '#ff7a30'];
      const strip = (x, z, w, h, k) => {
        const n = pick(neon), o = night ? { emit: 1 } : {};
        tower(x, z, w, h, 4.5, k, { lit: .5, glass: '#8a90b8' });
        for (const s of [-1, 1]) box(x + s * w * .5, 0, z + 2.35, .3, h, .2, n, o);
        for (let i = 0; i < 3; i++) box(x, h + i * .7, z, w * (1 - i * .25), .45, 4.7, pick(neon), o);
        glow(x, h, z + 3, w * 1.2, n, .9);
      };
      for (const [x, h, z] of [[17, 17, -80], [25, 24, -92], [34, 14, -76], [43, 27, -98], [53, 18, -84], [64, 22, -95], [-58, 16, -86], [-9, 11, -100]]) strip(x, z, rr(4.5, 7), h * rr(.9, 1.1), pick(['#d8b48a', '#c87868', '#8a78b0', '#e8d0a8', '#6a80a8']));
      // seyir kulesi
      cyl(-52, 0, -112, .8, 1.8, 30, '#d8c8c0', 10, lit); lathe(-52, 29, -112, 3.4, 1, [[.4, 0], [1, 1], [1, 2.6], [.6, 3.4], [0, 4]], '#e8e0e0', 14, lit); cyl(-52, 31, -112, 3.6, 3.6, .3, pick(neon), 14, night ? { emit: 1 } : {}, true); beam(-52, 33, -112, -52, 39, -112, .35, '#c85040', lit);
      for (let i = 0; i < 16; i++) { const x = rr(-70, 85), z = rr(-70, -62), h = rr(4, 8) * calm(x); house(x, 0, z, rr(4, 7), h, 3, pick(['#e8b488', '#d89880', '#f0d8b0', '#b8a0c0']), { win: { dx: 1.3 } }); box(x, h + .25, z + 1.6, 3.5, .35, .2, pick(neon), night ? { emit: 1 } : {}); }
      grove(-70, 85, -60, -54, 18, 1.5, 2.4, 'palm');
    },
    tokyo() {
      // karlı volkan
      hill(-82, -205, 70, 24, 43, '#6c7aa8', { sharp: 1.7, top: .12, snow: .56, rings: 14, seg: 36, rough: .05, topc: '#eef4ff' });
      ridge(-175, 9, '#70889c', { round: 1 });
      lattice(27, -90, 30, 6.5, '#e0513a', '#f4f0ea', { decks: [.45, .7], dc: '#f4f0ea' });
      // pagoda
      const x = -13, z = -72;
      box(x, 0, z, 7, 5, 6, '#d8c8b0', lit);
      for (let i = 0; i < 5; i++) { const y = 5 + i * 3, w = 10 - i * 1.15; box(x, y, z, w * .48, 2.2, w * .48, '#c8473a', lit); windows(x, y + .2, z, w * .48, 2, w * .48, { dx: .9, lit: .8, noside: 1 }); roof('hip', x, y + 2, z, w, w, 1.3, '#3f4a5c'); }
      box(x, 21, z, .22, 4.6, .22, '#d8b050', lit); for (let i = 0; i < 6; i++) box(x, 21.8 + i * .5, z, .9, .16, .9, '#d8b050', lit);
      glow(x, 13, -66, 9, '#ff8a58', .5);
      for (const [a, b, zz, h0, h1] of [[-72, -24, -98, 9, 19], [40, 92, -106, 11, 24], [-6, 22, -118, 7, 13], [46, 92, -80, 7, 14]]) for (let i = 0; i < (b - a) / 6; i++) tower(a + i * 6 + rr(0, 2), zz + rr(-6, 6), rr(3.5, 5.5), rr(h0, h1), rr(3, 5), pick(['#a8b8c8', '#c8ccd4', '#8898b0', '#d8d0c4']), { dx: 1.2, dy: 1.5 });
      filler({ n: 34, z0: -66, z1: -59, h0: 3, h1: 7.5, cols: ['#e4e0d8', '#c8d0d8', '#d8b8a8', '#a8b4c4', '#f0e8d8'] });
      for (const [a, b] of [[-70, -22], [-4, 80]]) for (let i = 0; i < (b - a) / 6; i++) { const tx = a + i * 6 + rr(0, 3); cyl(tx, 0, -56, .2, .3, 2.5, '#7a5444', 5); ball(tx, 3.4, -56, rr(1.6, 2.4), 1.5, 1.4, pick(['#f4b0c4', '#f8c4d4', '#e898b4']), {}, 8); }
    },
    hongkong() {
      ridge(-190, 16, '#6c8c94', { round: 1 });
      hill(-30, -140, 52, 18, 30, '#3f6e52', { sharp: .8, c2: '#4c7c56', rings: 8, seg: 30, top: .1 });
      hill(46, -135, 42, 15, 22, '#487858', { round: 1, c2: '#55845c', seg: 26 });
      box(-30, 29, -140, 6, 1.6, 4, '#e0d8cc', lit); box(-30, 30.6, -140, 9, .7, 5, '#c8c0b4', lit);
      water(-48, -78, '#2f86a8');
      box(7, 0, -80, 180, 2.4, 3, '#a8a8ac');
      const cols = ['#9ab4c8', '#c8d0da', '#7a94b4', '#d8c8b4', '#6aa0a8', '#b4a0b8', '#e4e0d8'];
      for (const [a, b, h0, h1] of [[-62, -2, 13, 24], [14, 74, 13, 25], [-2, 14, 8, 13], [-80, -62, 8, 15], [74, 94, 8, 16]]) {
        for (let x = a; x < b; x += 4.6) { const h = rr(h0, h1), w = rr(2.8, 4), z = rr(-100, -84), c = pick(cols); tower(x + 2, z, w, h, 3.4, c, { dx: .9, dy: 1.15 }); box(x + 2, h, z, w * .6, .9, 2, c); if (R() < .4) beam(x + 2, h, z, x + 2, h + 3.5, z, .18, '#c8ccd4'); if (night && R() < .5) { const n = pick(['#ff4a7a', '#38d8ff', '#6aff9a', '#ffc83a']); box(x + 2 - w / 2, 2, z + 1.8, .25, h - 2, .15, n, { emit: 1 }); glow(x + 2, h, z + 2, 3.5, n, .6); } }
      }
      // üçgen kesimli simge kule
      box(-18, 0, -90, 5, 25, 4, '#88a8c8'); tri(P(-20.5, 25, -88), P(-15.5, 25, -88), P(-20.5, 32, -88), '#a8c4dc', lit);
      for (let i = 0; i < 5; i++) { beam(-20.5, i * 5, -87.9, -15.5, i * 5 + 5, -87.9, .25, '#eef4fa', night ? { emit: 1 } : {}); beam(-15.5, i * 5, -87.9, -20.5, i * 5 + 5, -87.9, .25, '#eef4fa', night ? { emit: 1 } : {}); }
      for (const [x, z, s] of [[-12, -60, 1.5], [24, -66, 1.8], [46, -58, 1.2]]) junk(x + rr(-3, 3), z, s);
    },
    harbin() {
      ridge(-185, 12, '#a8bcd4', { round: 1 });
      // soğan kubbeli katedral
      const x = -20, z = -88, br = '#b4604c';
      box(x, 0, z, 16, 11, 8, br, lit); windows(x, 3, z, 16, 8, 8, { dx: 1.8, dy: 3, ww: .4, wh: .7, lit: .8 });
      for (const s of [-1, 1]) { box(x + s * 6.5, 0, z + 2, 4, 13, 4, br, lit); roof('hip', x + s * 6.5, 13, z + 2, 4.4, 4.4, 2, '#4a7a66'); onion(x + s * 6.5, 14, z + 2, 1.3, 1.5, '#e8d8c0', '#3f8a6a'); }
      cyl(x, 11, z, 4.4, 4.8, 6, br, 8, lit); windows(x, 12, z, 6, 4, 9.6, { dx: 1.4, lit: .9, noside: 1 });
      onion(x, 17, z, 4, 1.4, '#e8d8c0', '#3c8468');
      for (const i of [-4, 0, 4]) { tri(P(x + i - 2, 11, z + 4.1), P(x + i + 2, 11, z + 4.1), P(x + i, 14, z + 4.1), '#e8d8c0', lit); }
      // buz sarayı
      const ice = (ix, iz, w, h, c) => {
        const o = night ? { emit: 1 } : {};
        box(ix, 0, iz, w, h, w, c, o);
        for (let y = 1.2; y < h; y += 1.3) box(ix, y, iz + .06, w + .05, .1, w, night ? '#e8fbff' : '#f4fcff', o);
        for (let i = 0; i < 3; i++) box(ix - w / 2 + (i + .5) * w / 3, h, iz + w / 2 - .25, w / 5, .7, .5, c, o);
        cone(ix, h, iz, w * .42, w * 1.1, night ? '#c8f0ff' : '#d8f2fc', 6, o); glow(ix, h, iz + w, w * 1.6, c, .6);
      };
      const ic = night ? ['#38c8ff', '#9a6aff', '#ff6ac8', '#40e8c0'] : ['#b4e0f4', '#a8d4f0', '#c4ecf8'];
      for (const [ix, h, w] of [[18, 9, 4], [23, 14, 4], [29, 20, 5], [35.5, 14, 4], [41, 9, 4], [-47, 12, 4], [-52, 8, 3.5], [-42, 8, 3.5]]) ice(ix, -76 + Math.abs(ix % 3), w, h, pick(ic));
      for (const [a, b] of [[16, 43], [-54, -40]]) for (let ix = a; ix < b; ix += 2) { box(ix, 0, -70, 1.9, 5 + (ix / 2 % 2 ? .8 : 0), 1.2, pick(ic), night ? { emit: 1 } : {}); }
      filler({ n: 16, z0: -115, z1: -105, h0: 9, h1: 18, cols: ['#c8c0c8', '#d8c4b0', '#a8b0c4'], x0: 48, x1: 95 });
      filler({ n: 36, z0: -66, z1: -59, h0: 3, h1: 6, cols: ['#e8c89c', '#d8a890', '#c8d0dc', '#f0e4d0'], roof: 'mix', rcs: ['#eef4fc', '#dce6f4'] });
      grove(-70, 85, -57, -53, 30, 1.4, 2.6, 'fir');
      for (let i = 0; i < 160; i++) { const sx = rr(-60, 75), sy = rr(3, 30); box(sx, sy, rr(-75, -55), .14, .14, .14, '#ffffff', { emit: 1, haze: .4 }); }
    },
    moskova() {
      ridge(-185, 10, '#8a9cac', { round: 1 });
      const x = -24, z = -82;
      box(x, 0, z, 18, 8, 7, '#b84a3c', lit); windows(x, 3, z, 18, 5, 7, { dx: 1.5, dy: 2.2, lit: .7 });
      for (let i = -3; i <= 3; i++) tri(P(x + i * 2.6 - 1.2, 8, z + 3.6), P(x + i * 2.6 + 1.2, 8, z + 3.6), P(x + i * 2.6, 10.2, z + 3.6), '#f0e4d4', lit);
      onion(x - 7, 8, z + 1, 2, 6, '#c85844', '#2f8a5c', '#f2c440');
      onion(x + 7, 8, z + 1, 2, 7, '#c85844', '#3a6ac8', '#f4f0e8');
      onion(x - 3.4, 8, z + 2.5, 1.6, 5, '#d87858', '#d8483c', '#f4f0e8');
      onion(x + 3.4, 8, z + 2.5, 1.6, 4.4, '#d87858', '#e8a838', '#3f8a5a');
      cyl(x, 8, z - 1, 2, 3, 9, '#c85844', 8, lit); windows(x, 11, z - 1, 3, 5, 5, { dx: .9, lit: .8, noside: 1 });
      cone(x, 17, z - 1, 2.8, 8, '#d8684c', 8, lit); onion(x, 23.5, z - 1, 1.1, 1.4, '#f0e4d4', '#e8b840');
      // kızıl sur ve kuleler
      const red = '#a84038';
      box(52, 0, -88, 78, 8, 2.5, red, lit);
      for (let wx = 14; wx < 90; wx += 2) box(wx, 8, -87, 1.1, 1.2, .8, red, lit);
      for (const [tx, s] of [[19, 1.15], [38, .95], [58, 1.1], [-56, 1]]) {
        const tz = -86;
        box(tx, 0, tz, 6 * s, 13 * s, 5 * s, red, lit); box(tx, 13 * s, tz, 6.6 * s, .6, 5.6 * s, '#f0e4d4', lit);
        box(tx, 13 * s + .6, tz, 4.2 * s, 4 * s, 4 * s, red, lit); windows(tx, 13 * s + .8, tz, 4.2 * s, 3.4 * s, 4 * s, { dx: 1.2, lit: .9, noside: 1 });
        roof('hip', tx, 17 * s + .6, tz, 4.8 * s, 4.8 * s, 8 * s, '#3f7a62');
        ball(tx, 25.6 * s, tz, .45, .45, .45, '#f2c440', { emit: 1 }); glow(tx, 25.6 * s, tz + 1, 2.4, '#ff6a50'); glow(tx, 10, tz + 6, 8, '#ff8a50', .4);
      }
      for (let i = 0; i < 5; i++) tower(-10 + i * 7 + rr(-1, 1), -128, 5, rr(10, 17), 4, '#d8ccb8', { glass: '#8a9ab0' });
      filler({ n: 34, z0: -68, z1: -60, h0: 3.5, h1: 7, cols: ['#e8c8a0', '#d8a0a0', '#b8c8d8', '#f0e4c8', '#c8d8b8'], roof: 'hip', rcs: ['#6a7a8a', '#4f7a66', t.snow ? '#eef4fc' : '#8a5a50'] });
      grove(-70, 85, -57, -53, 30, 1.2, 2.4, 'fir');
    },
    reykjavik() {
      ridge(-200, 17, '#7686a8', { snow: .55, sharp: .9 });
      hill(38, -170, 45, 18, 32, '#5c5c78', { sharp: 1.2, top: .14, topc: night ? '#ff7a40' : '#e4ecf8', snow: .68, rings: 9, seg: 30 });
      water(-50, -72, '#3f7aa4');
      // basamaklı beton kilise
      const x = -18, z = -86, c = '#dcd8d0';
      hill(x, z - 2, 20, 9, 5, '#6c8a58', { round: 1 });
      box(x, 4, z, 3.6, 24, 3.6, c, lit); cone(x, 28, z, 2.3, 3.4, c, 4, lit, Math.PI / 4); box(x, 31, z, .16, 1.5, .16, '#8a8a92', lit);
      for (let i = 1; i <= 8; i++) for (const s of [-1, 1]) { const h = 21 - i * 2.05; box(x + s * (1.3 + i * 1.02), 4, z + .2, 1, h, 2.6 - i * .08, i % 2 ? c : '#c9c4bc', lit); box(x + s * (1.3 + i * 1.02), 4 + h, z + .2, .55, .8, 1.4, c, lit); }
      for (let i = 0; i < 3; i++) box(x, 19 + i * 2.2, z + 1.85, 1.8, 1.4, .1, night ? '#ffd080' : '#5a6478', night ? { emit: 1 } : {});
      quad(P(x - 1, 4, z + 1.9), P(x + 1, 4, z + 1.9), P(x + 1, 12, z + 1.9), P(x - 1, 12, z + 1.9), night ? '#ffb860' : '#56627a', night ? { emit: 1 } : {});
      glow(x, 17, -78, 15, '#ffe0b0', .45);
      const cc = ['#e0503c', '#3f7ac8', '#f2b838', '#4a9a6a', '#f4efe2', '#8a5aa8', '#3fa8b0', '#e87838'];
      for (const [zz, y, n] of [[-62, 0, 34], [-70, 1.5, 30], [-77, 3, 24]]) for (let i = 0; i < n; i++) {
        const hx = -76 + i * 168 / n + rr(-1, 1), h = rr(2.8, 4.6) + y;
        house(hx, 0, zz + rr(-2, 2), rr(3, 4.4), h, 3.5, pick(cc), { roof: 'gable', rc: pick(['#4a5060', '#8a3c34', '#3c5a70', t.snow ? '#eef4fc' : '#5a6a5a']), rh: 1.7, win: { dx: 1.15, lit: .65, glass: '#e8f0f4' } });
      }
      grove(-70, 85, -58, -54, 18, 1, 1.8, 'fir');
    },
    dubai() {
      ridge(-175, 11, '#d0a476', { round: 1, rough: .05 });
      water(-54, -82, '#2fa0b8', '#d0f4f0');
      // iğne kule
      const x = -20, z = -112, sil = '#a8c0d4';
      for (let i = 0; i < 9; i++) {
        const y = i * 3.1, w = 8.4 - i * .85;
        box(x, y, z, w * .55, 3.2, w * .55, sil);
        for (const [k, s] of [[0, -1], [1, 1]]) if (i + k < 9) box(x + s * w * .4, y, z + 1, w * .34, 3 - k * 1.3, w * .4, k ? '#c4d8e8' : '#90a8c0');
        windows(x, y, z, w * .55, 3.1, w * .55, { dx: .8, dy: .85, ww: .7, wh: .35, lit: .5, noside: 1, cols: ['#ffe8c0', '#cfe4ff'] });
      }
      cyl(x, 27.9, z, .25, .7, 5, '#c8d8e8', 8, lit); beam(x, 32.5, z, x, 38, z, .22, '#e0ecf8', lit);
      glow(x, 29, z + 3, 6, '#cfe0ff');
      // yelken otel
      {
        const bx = 29, bz = -80, H = 21, edge = u => bx - 2 + Math.sin(u * Math.PI * .86 + .25) * 9 * (1 - u * .35);
        box(bx + 2, 0, bz, 16, 2.6, 8, '#e8d8b8', lit);
        for (let i = 0; i < 14; i++) { const a = i / 14, b = (i + 1) / 14; quad(P(bx - 2.5, 2.6 + a * H, bz), P(edge(a), 2.6 + a * H, bz + 1), P(edge(b), 2.6 + b * H, bz + 1), P(bx - 2.5, 2.6 + b * H, bz), night ? ['#4a78ff', '#8a5aff', '#38c0e8'][(i / 3 | 0) % 3] : (i % 2 ? '#f8f6f0' : '#e4e8ee'), night ? { emit: 1 } : {}); beam(edge(a), 2.6 + a * H, bz + 1, edge(b), 2.6 + b * H, bz + 1, .5, '#ffffff', lit); }
        beam(bx - 2.8, 0, bz + .3, bx - 2.8, 27, bz + .3, .7, '#f4f4f8', lit);
        cyl(bx + 6, 19, bz + 1.6, 2.2, 1.4, .6, '#e8e8ec', 12, lit); glow(bx + 1, 16, bz + 4, 12, '#7090ff', .5);
      }
      for (const [a, n, zz] of [[-64, 8, -96], [-14, 4, -125], [40, 10, -105]]) for (let i = 0; i < n; i++) { const tx = a + i * 5.2, h = rr(10, 22) * calm(tx), w = rr(3, 4.4); tower(tx, zz + rr(-6, 6), w, h, 3.4, pick(['#b8ccd8', '#d8c8a8', '#8ab0c4', '#c8b4a0'])); cone(tx, h, zz, w * .55, rr(1, 4), '#c8d4e0', 4, lit, Math.PI / 4); }
      for (const [dx, dz, w] of [[-50, -66, 24], [-6, -62, 20], [18, -68, 22], [62, -68, 28], [-24, -64, 16]]) hill(dx, dz, w, 6, rr(4, 6), '#e4b87a', { round: 1, c2: '#d8a86a', rough: .06 });
      grove(-70, 85, -56, -52, 30, 1.6, 2.6, 'palm');
    },
    newyork() {
      ridge(-190, 9, '#8494ac', { round: 1 });
      water(-48, -66, '#4a80a8');
      const deco = (x, z, h, w, c, needle) => {
        let y = 0, ww = w;
        for (const f of [.56, .2, .13]) { box(x, y, z, ww, h * f, ww * .8, c, lit); windows(x, y, z, ww, h * f, ww * .8, { dx: .9, dy: 1.1, ww: .45, wh: .6, lit: .42 }); y += h * f; ww *= .7; }
        if (needle === 'crown') for (let i = 0; i < 5; i++) { const r = ww * (.75 - i * .12); dome(x, y + i * 1.1, z, r, night ? '#ffe8b0' : '#c8d4e0', night ? { emit: 1 } : {}, 1.3, 10); }
        else { box(x, y, z, ww * .7, h * .06, ww * .6, c, lit); cone(x, y + h * .06, z, ww * .3, 2, '#c8ccd4', 8, lit); }
        const top = needle === 'crown' ? y + 5.5 : y + h * .06 + 1.6;
        beam(x, top, z, x, top + h * .14, z, .28, '#d8e0ec', lit);
        glow(x, y + 1, z + w, w * .9, '#ffe0a0', .8);
      };
      deco(-20, -94, 29, 8, '#d8c4a0');
      deco(30, -90, 25, 6.5, '#b8bcc8', 'crown');
      deco(-44, -104, 22, 6, '#c8a890', 'crown');
      for (const [a, b, h0, h1] of [[-66, -2, 10, 20], [16, 66, 9, 19], [-2, 16, 7, 12]]) for (let x = a; x < b; x += 5) tower(x + 2 + rr(-.5, .5), rr(-112, -82), rr(3, 4.6), rr(h0, h1), 3.6, pick(['#b86a58', '#d8c0a0', '#8a9cb4', '#a8a4ac', '#6a88a8', '#c89878']), { dx: 1, dy: 1.3, lit: .38 });
      suspension(46, 66, -72, 7, 22, '#9a7460', { deck: '#66707e' });
      for (const s of [46, 66]) for (const dx of [-1.5, 0, 1.5]) box(s + dx, 14, -70.4, .5, 3.6, .2, '#8a98ac');
      filler({ n: 38, z0: -65, z1: -59, h0: 3.5, h1: 8, cols: ['#b05c4a', '#c87c60', '#d8b890', '#8a6a68', '#e0d4c0'], x1: 40 });
      for (let i = 0; i < 9; i++) { const x = rr(-70, 40), z = -62, y = rr(7.5, 9) * calm(x); for (const s of [-1, 1]) beam(x + s * .7, y - 3, z, x + s * .6, y, z, .15, '#6a5048'); cyl(x, y, z, .9, .9, 1.6, '#a87858', 8); cone(x, y + 1.6, z, 1.05, .8, '#7a5444', 8); }
      grove(-70, 40, -56, -53, 20, 1, 1.8, 'round');
    },
    losangeles() {
      ridge(-185, 19, '#9a8c9c', { round: 1 });
      hill(36, -112, 34, 17, 18, '#8a8c58', { round: 1, c2: '#a89464', rings: 8, seg: 30 });
      // gözlemevi
      const x = 34, z = -106;
      box(x, 15.5, z, 17, 3.4, 5, '#f4eee0', lit); windows(x, 15.6, z, 17, 3, 5, { dx: 1.3, dy: 2, lit: .8, noside: 1 });
      cyl(x, 15.5, z + 1.5, 3, 3.1, 6, '#f8f2e4', 14, lit); dome(x, 21.5, z + 1.5, 3.1, night ? '#8aa0b0' : '#6f9a98', lit, 1, 16); box(x, 24.5, z + 1.5, .2, 1.6, .2, '#d8c890', lit);
      for (const s of [-1, 1]) { cyl(x + s * 8, 17, z, 1.6, 1.7, 3, '#f8f2e4', 10, lit); dome(x + s * 8, 20, z, 1.7, '#6f9a98', lit); }
      glow(x, 19, z + 8, 13, '#ffe0b0', .55);
      hill(64, -100, 18, 10, 10, '#948a5c', { round: 1 });
      hill(-62, -115, 30, 14, 14, '#8c8a5c', { round: 1, c2: '#a89060' });
      // şehir merkezi
      for (const [bx, h, w, bz] of [[-40, 15, 5, -96], [-33.5, 21, 5.5, -102], [-26, 30, 6, -96], [-19, 23, 5, -104], [-12.5, 18, 5.5, -92], [-6, 12, 4, -100], [-46, 10, 4, -90]]) {
        tower(bx, bz, w, h, 4.5, pick(['#9ab4cc', '#c8d0d8', '#6a90b0', '#d4c4b0']), { dx: 1.1, dy: 1.2 });
        if (bx === -26) { cyl(bx, h, bz, 2.4, 2.9, 2.4, '#b8c8d8', 14, lit); cyl(bx, h + 2.4, bz, 2.7, 2.7, .4, night ? '#8ae0ff' : '#e8eef4', 14, night ? { emit: 1 } : {}); glow(bx, h + 2, bz + 3, 5, '#8ad8ff'); } else box(bx, h, bz, w * .6, 1, 3, '#a8b4c0', lit);
      }
      filler({ n: 40, z0: -68, z1: -60, h0: 2.2, h1: 5, cols: ['#f4e4c8', '#f0c8a0', '#e8a890', '#c8dcd8', '#faf4e8'], roof: 'mix', rcs: ['#c4603c', '#b87050'] });
      for (let i = 0; i < 20; i++) { const px = -72 + i * 8.2 + rr(-2, 2); if (px > -4 && px < 14 && i % 2) continue; tree(px, 0, rr(-75, -56), rr(3, 4.6) * calm(px), 'palm'); }
    },
  };
  const generic = () => {
    ridge(-180, 17, '#7a94a0', { round: 1 });
    for (const [a, b, z, h0, h1] of [[-70, -4, -94, 9, 22], [18, 80, -90, 9, 23], [-4, 18, -112, 7, 12]]) for (let x = a; x < b; x += 6) tower(x + rr(0, 2), z + rr(-7, 7), rr(3.5, 5.5), rr(h0, h1), 4, pick(['#9ab0c4', '#c8c0b4', '#b48c80', '#8ca4b8', '#d8d4cc']));
    filler({ n: 36, z0: -68, z1: -60, h0: 3, h1: 7, cols: stone, roof: 'mix' });
    grove(-70, 85, -57, -53, 36, 1.2, 2.2, 'round');
  };

  // ---------- ortak zemin ----------
  const gc = { vegas: '#c9a070', dubai: '#e0bc84', harbin: '#e4ecf8', zermatt: t.snow ? '#eef2fa' : '#7ea064', katmandu: '#a89a78', atina: '#b8a880', rio: '#5c8c58' }[id] || (t.snow ? '#e8eef8' : '#7c9468');
  for (let i = 0; i < 10; i++) {
    const z0 = -40 - i * i * 3.2, z1 = -40 - (i + 1) * (i + 1) * 3.2;
    quad(P(-330, -.3, z0), P(340, -.3, z0), P(340, -.3, z1), P(-330, -.3, z1), gc, { nocull: 1 });
  }
  (Object.prototype.hasOwnProperty.call(CITY, id) ? CITY[id] : generic)();
  // yumuşak taban: ağaç / çalı şeridi
  const bush = { vegas: '#9a8a58', dubai: '#8a9a5c', harbin: '#a8bcd4' }[id] || '#4c7a50';
  for (let x = -96; x < 112; x += 4.2) ball(x + rr(-1, 1), 0, -50 + rr(-2, 2), rr(2.6, 3.8), rr(1.4, 2.6), 2, bush, {}, 6);

  // ---------- meshler ----------
  const group = new THREE.Group(); group.name = 'sehir';
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const mesh = (s, m, off) => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(s.p);
    if (off) for (let i = 0; i < p.length; i += 3) { p[i] -= off[0]; p[i + 1] -= off[1]; p[i + 2] -= off[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3));
    g.computeBoundingSphere();
    const me = new THREE.Mesh(g, m); if (off) me.position.set(...off);
    me.castShadow = me.receiveShadow = false; group.add(me); return me;
  };
  mesh(main, mat);
  const moving = animated.map(a => ({ m: mesh(a.s, mat, a.pivot), f: a.f }));
  let glowMat = null, aur = null;
  if (glowS.p.length) {
    glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    mesh(glowS, glowMat).renderOrder = 2;
  }
  if (id === 'reykjavik' && night) { // hafif kutup ışığı
    const n = 60, m = 3, p = [], c = [], idx = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) {
      const u = i / n, x = -170 + 340 * u, y0 = 34 + k * 14 + Math.sin(u * 9 + k * 2) * 7 + Math.sin(u * 23) * 2;
      p.push(x + j * 3, y0 + [0, 4, 24][j], -232 - k * 4); c.push(0, 0, 0);
    }
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = (k * (n + 1) + i) * m + j, b = a + m; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
    const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    me.frustumCulled = false; group.add(me);
    aur = time => {
      const a = g.attributes.color;
      for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) {
        const s = Math.max(0, .5 + .5 * Math.sin(i * .37 + time * .35 + k * 3)) * (.45 + .55 * Math.abs(Math.sin(i * 1.7 + time * .6))), o = (k * (n + 1) + i) * m;
        a.setXYZ(o, .005 * s, .03 * s, .025 * s); a.setXYZ(o + 1, .012 * s, .11 * s, .055 * s);
      }
      a.needsUpdate = true;
    };
    aur(0);
  }
  let clock = 0;
  return {
    group,
    update(dt, time2) {
      clock = time2 === undefined ? clock + (dt || 0) : time2;
      for (const a of moving) a.f(a.m, clock);
      if (glowMat) glowMat.opacity = .9 + .1 * Math.sin(clock * 2.3);
      if (aur) aur(clock);
    },
  };
}
