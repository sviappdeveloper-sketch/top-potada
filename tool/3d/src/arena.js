// Top Potada – indoor arena + reusable hoop. All geometry and textures are procedural.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T3 from 'three';

const TEAL = '#1f9d8f', ORANGE = '#e8590c', CREAM = '#fff6e4', NAVY = '#14233b';
const FONT = "'Arial Black', 'Montserrat', 'Roboto', sans-serif";
const HOOP_X = 12.425;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function canvasTex(THREE, c, aniso = 4) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }

// Non-indexed copy of a geometry, tinted with one vertex colour and placed.
function paint(THREE, geo, color, pos, rot, scale) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (scale) g.scale(...scale);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  if (pos) g.translate(...pos);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// Cylinder between two points.
function rod(THREE, a, b, r, seg = 10, open = false) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
const rbox = (w, h, d, r = 0.05, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));

/* ------------------------------------------------------------------ hoop */
export function buildHoop(THREE = T3, opts = {}) {
  const { poleColor = '#2b3347', padColor = TEAL, style = 'arena' } = opts;
  const group = new THREE.Group(); group.name = 'hoop';
  const parts = [];
  const add = (g, c, p, r, s) => parts.push(paint(THREE, g, c, p, r, s));
  const white = '#f6f3ea', rimC = '#ff5a0a', steel = '#aeb6c2', black = '#15161c';
  const BX = 0.375, y0 = -0.15, y1 = 0.9, ym = (y0 + y1) / 2;

  // backboard frame
  add(rbox(0.06, 0.06, 1.84, 0.02), white, [BX + 0.01, y1, 0]);
  add(rbox(0.06, 0.06, 1.84, 0.02), white, [BX + 0.01, y0, 0]);
  for (const z of [-0.9, 0.9]) add(rbox(0.06, 1.08, 0.06, 0.02), white, [BX + 0.01, ym, z]);
  // target square
  for (const y of [0.02, 0.45]) add(new THREE.BoxGeometry(0.012, 0.042, 0.62), white, [BX - 0.026, y, 0]);
  for (const z of [-0.29, 0.29]) add(new THREE.BoxGeometry(0.012, 0.45, 0.042), white, [BX - 0.026, 0.235, z]);
  // bottom + lower side padding
  add(rbox(0.13, 0.11, 1.92, 0.045, 3), padColor, [BX + 0.005, y0 - 0.035, 0]);
  for (const z of [-0.93, 0.93]) add(rbox(0.12, 0.4, 0.09, 0.04, 2), padColor, [BX + 0.005, y0 + 0.14, z]);
  // rim, bracket
  add(new THREE.TorusGeometry(0.2286, 0.022, 8, 36), rimC, null, [Math.PI / 2, 0, 0]);
  add(rbox(0.15, 0.05, 0.14, 0.015), rimC, [0.29, -0.015, 0]);
  add(rbox(0.035, 0.17, 0.22, 0.012), rimC, [BX - 0.035, -0.045, 0]);
  for (const s of [-1, 1]) add(rod(THREE, [0.16, -0.02, s * 0.165], [BX - 0.04, -0.12, s * 0.07], 0.014, 6), rimC);
  for (let i = 0; i < 12; i++) { // net hooks
    const a = i / 12 * Math.PI * 2;
    add(new THREE.SphereGeometry(0.018, 5, 4), rimC, [Math.cos(a) * 0.228, -0.022, Math.sin(a) * 0.228]);
  }
  // rear mounting frame
  add(rbox(0.09, 0.5, 0.5, 0.03), poleColor, [BX + 0.09, 0.28, 0]);

  if (style === 'arena') {
    const gy = -3.05;
    // wheeled padded base
    add(rbox(1.75, 0.55, 1.15, 0.14, 3), poleColor, [2.95, gy + 0.42, 0]);
    add(rbox(0.42, 1.05, 1.3, 0.16, 3), padColor, [2.12, gy + 0.62, 0]);
    add(rbox(0.05, 0.1, 1.1, 0.02), white, [1.9, gy + 0.82, 0]);
    add(rbox(0.7, 0.32, 0.85, 0.12, 2), padColor, [3.3, gy + 0.78, 0]);
    for (const x of [2.3, 3.65]) for (const z of [-0.56, 0.56]) {
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), black, [x, gy + 0.16, z], [Math.PI / 2, 0, 0]);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8), steel, [x, gy + 0.16, z], [Math.PI / 2, 0, 0]);
    }
    // articulated arm
    add(rod(THREE, [3.05, gy + 0.6, 0], [1.85, -0.3, 0], 0.16, 12), poleColor);
    add(rod(THREE, [1.85, -0.3, 0], [BX + 0.12, 0.28, 0], 0.13, 12), poleColor);
    for (const z of [-0.2, 0.2]) add(rod(THREE, [2.45, gy + 0.65, z], [BX + 0.14, 0.05, z], 0.045, 8), steel);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 14), steel, [1.85, -0.3, 0], [Math.PI / 2, 0, 0]);
    add(rod(THREE, [2.95, gy + 0.72, 0], [2.04, -0.56, 0], 0.22, 12), padColor); // arm padding
  } else {
    const curve = new THREE.CatmullRomCurve3([[1.45, -3.05, 0], [1.45, -1.6, 0], [1.42, -0.55, 0], [1.22, 0.08, 0], [0.85, 0.32, 0], [BX + 0.1, 0.3, 0]].map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, 32, 0.11, 12), poleColor);
    add(new THREE.CylinderGeometry(0.19, 0.19, 1.6, 16), padColor, [1.45, -2.2, 0]);
    for (const y of [-3.0, -1.4]) add(new THREE.TorusGeometry(0.18, 0.035, 8, 18), white, [1.45, y, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 16), steel, [1.45, -3.01, 0]);
  }
  const solid = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 }));
  solid.castShadow = true; solid.receiveShadow = false; group.add(solid);

  // glass with a painted sheen
  const [gc, g2] = canvas(256, 160);
  g2.fillStyle = 'rgba(190,225,240,0.2)'; g2.fillRect(0, 0, 256, 160);
  g2.fillStyle = 'rgba(255,255,255,0.28)';
  for (const [x, w] of [[30, 26], [66, 8], [180, 14]]) { g2.beginPath(); g2.moveTo(x, 160); g2.lineTo(x + w, 160); g2.lineTo(x + w + 70, 0); g2.lineTo(x + 70, 0); g2.fill(); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.05), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, gc), transparent: true, depthWrite: false, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide }));
  glass.rotation.y = -Math.PI / 2; glass.position.set(BX, ym, 0); glass.renderOrder = 2; group.add(glass);

  // net: diamond mesh of thin strands
  const N = 12, ys = [-0.02, -0.095, -0.17, -0.245, -0.33, -0.43], rs = [0.222, 0.19, 0.162, 0.14, 0.135, 0.145];
  const node = (j, i) => { const a = (i + (j % 2) * 0.5) / N * Math.PI * 2; return [Math.cos(a) * rs[j], ys[j], Math.sin(a) * rs[j]]; };
  const strands = [];
  const strand = (a, b) => { const g = rod(THREE, a, b, 0.0075, 3, true); g.deleteAttribute('uv'); strands.push(g); };
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < N; i++) { strand(node(j, i), node(j + 1, i)); strand(node(j, i), node(j + 1, j % 2 ? i + 1 : i - 1)); }
  for (let i = 0; i < N; i++) strand(node(ys.length - 1, i), node(ys.length - 1, i + 1));
  const uni = { uT: { value: 10 }, uA: { value: 0 } };
  const netMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#55524c' });
  netMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'uniform float uT,uA;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = clamp(-position.y / 0.43, 0.0, 1.0);
      float w = sin(uT * 17.0 - k * 4.0) * uA;
      transformed.xz *= 1.0 + w * 0.55 * sin(k * 2.6);
      transformed.y += (-0.11 * uA + 0.09 * w) * k * k;
      transformed.x -= sin(uT * 11.0) * uA * 0.07 * k * k;`);
  };
  netMat.customProgramCacheKey = () => 'tp-net';
  const netMesh = new THREE.Mesh(mergeGeometries(strands), netMat); netMesh.frustumCulled = true; group.add(netMesh);

  let time = 10;
  const net = { swish() { time = 0; uni.uT.value = 0; uni.uA.value = 1; } };
  function update(dt) { if (time > 3) { uni.uA.value = 0; return; } time += dt; uni.uT.value = time; uni.uA.value = Math.exp(-time * 3.2); }
  return { group, net, update };
}

/* ------------------------------------------------------------------ floor */
function floorTexture(THREE, aniso) {
  const W = 2048, H = 1216, S = 64; // 32 x 19 m
  const [c, g] = canvas(W * 1.5, H * 1.5); g.scale(1.5, 1.5); // net zemin
  const R = rng(7);
  const X = x => (x + 16) * S, Z = z => (z + 9.5) * S;
  const planks = (x0, y0, w, h, base, pw) => {
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    for (let y = y0; y < y0 + h; y += pw) {
      let x = x0 - R() * 120;
      while (x < x0 + w) {
        const len = 70 + R() * 130;
        g.fillStyle = `hsl(${base[0] + R() * 5 - 2.5},${base[1] + R() * 8 - 4}%,${base[2] + R() * 9 - 4.5}%)`;
        g.fillRect(x, y, len, pw);
        for (let k = 0; k < 4; k++) {
          g.strokeStyle = R() < 0.6 ? `rgba(110,58,18,${0.08 + R() * 0.12})` : `rgba(255,230,180,${0.08 + R() * 0.12})`;
          g.lineWidth = 0.6 + R() * 1.2;
          const yy = y + 1 + R() * (pw - 2);
          g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + R() * 4 - 2, x + len * .6, yy + R() * 4 - 2, x + len, yy + R() * 3 - 1.5); g.stroke();
        }
        g.fillStyle = 'rgba(70,35,10,0.35)'; g.fillRect(x, y, 1.2, pw);
        x += len;
      }
      g.fillStyle = 'rgba(70,35,10,0.22)'; g.fillRect(x0, y, w, 1);
    }
    g.restore();
  };
  planks(0, 0, W, H, [21, 55, 27], 12);                 // apron
  planks(X(-14), Z(-7.5), 28 * S, 15 * S, [34, 66, 60], 11); // court

  // painted areas (keep the grain visible)
  const stain = (color, path) => {
    g.save(); g.beginPath(); path(); g.globalAlpha = 0.9; g.fillStyle = color; g.fill();
    g.clip(); g.globalAlpha = 1;
    for (let y = 0; y < H; y += 11) { g.fillStyle = `rgba(255,240,200,${R() * 0.07})`; g.fillRect(0, y, W, 11); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, W, 1); }
    g.restore();
  };
  for (const s of [-1, 1]) {
    const col = s < 0 ? TEAL : ORANGE;
    stain(col, () => g.rect(X(s < 0 ? -14 : 14 - 5.8), Z(-2.45), 5.8 * S, 4.9 * S));
    stain(s < 0 ? '#2bb3a2' : '#f2742b', () => g.arc(X(s * 8.2), Z(0), 1.8 * S, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5));
  }
  stain(TEAL, () => g.arc(X(0), Z(0), 1.8 * S, Math.PI / 2, Math.PI * 1.5));
  stain(ORANGE, () => g.arc(X(0), Z(0), 1.8 * S, -Math.PI / 2, Math.PI / 2));

  // lines
  g.strokeStyle = CREAM; g.lineWidth = 4.2; g.lineCap = 'butt';
  const line = (a, b, c2, d) => { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(c2), Z(d)); g.stroke(); };
  const arc = (x, z, r, a0, a1) => { g.beginPath(); g.arc(X(x), Z(z), r * S, a0, a1); g.stroke(); };
  g.strokeRect(X(-14), Z(-7.5), 28 * S, 15 * S);
  line(0, -7.5, 0, 7.5);
  arc(0, 0, 1.8, 0, Math.PI * 2);
  const th = Math.asin(6.6 / 6.75), dx = Math.cos(th) * 6.75;
  for (const s of [-1, 1]) {
    const hx = s * HOOP_X, inward = s < 0 ? 0 : Math.PI;
    for (const z of [-6.6, 6.6]) line(s * 14, z, hx - s * dx, z);
    arc(hx, 0, 6.75, inward - th, inward + th);
    const fx = s * (14 - 5.8);
    g.strokeRect(X(Math.min(fx, s * 14)), Z(-2.45), 5.8 * S, 4.9 * S);
    arc(fx, 0, 1.8, inward - Math.PI / 2, inward + Math.PI / 2);
    g.save(); g.setLineDash([22, 16]); arc(fx, 0, 1.8, inward + Math.PI / 2, inward + Math.PI * 1.5); g.restore();
    arc(hx, 0, 1.25, inward - Math.PI / 2, inward + Math.PI / 2);
    for (const z of [-1.25, 1.25]) line(hx, z, s * (14 - 1.2), z);
    for (const d of [1.75, 2.6, 3.45, 4.3]) for (const z of [-1, 1]) line(s * (14 - d), z * 2.45, s * (14 - d), z * 2.62);
  }

  // centre badge
  g.save(); g.translate(X(0), Z(0));
  const disc = (r, col) => { g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); g.fillStyle = col; g.fill(); };
  disc(1.62, CREAM); disc(1.52, NAVY); disc(1.2, '#f6b13c'); disc(1.12, '#ef7a1a');
  g.strokeStyle = '#4a2008'; g.lineWidth = 6; g.lineCap = 'round';
  const br = 1.12 * S;
  g.beginPath(); g.moveTo(-br, 0); g.lineTo(br, 0); g.moveTo(0, -br); g.lineTo(0, br); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * br * .7, -br * .71); g.quadraticCurveTo(s * br * .22, 0, s * br * .7, br * .71); g.stroke(); }
  // ribbon with the name
  g.fillStyle = NAVY; g.strokeStyle = CREAM; g.lineWidth = 6; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(-1.74 * S, -0.43 * S, 3.48 * S, 0.86 * S, 18); g.fill(); g.stroke();
  g.fillStyle = CREAM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 34px ${FONT}`;
  g.fillText('TOP POTADA', 0, 2, 3.25 * S);
  g.fillStyle = '#ffc44d';
  for (const y of [-1.36, 1.36]) for (const x of [-0.3, 0, 0.3]) { g.beginPath(); g.arc(x * S, (y - Math.sign(y) * x * x * 0.2) * S, x ? 4 : 6, 0, 7); g.fill(); }
  g.restore();

  // apron lettering
  for (const s of [-1, 1]) {
    g.save(); g.translate(X(s * 15.05), Z(0)); g.rotate(s * -Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 82px ${FONT}`;
    g.fillStyle = CREAM; g.fillText('TOP POTADA', 0, 0, 11 * S);
    g.fillStyle = s < 0 ? TEAL : ORANGE; g.fillRect(-6.4 * S, -5, 0.6 * S, 10); g.fillRect(5.8 * S, -5, 0.6 * S, 10);
    g.restore();
  }
  g.strokeStyle = '#f2b35a'; g.lineWidth = 5; g.strokeRect(X(-15.94), Z(-9.44), 31.88 * S, 18.88 * S);
  return canvasTex(THREE, c, aniso);
}

/* ------------------------------------------------------------------ environment map */
function makeEnv(THREE, renderer) {
  const s = new THREE.Scene();
  const sky = new THREE.SphereGeometry(30, 24, 16);
  const col = [], p = sky.attributes.position;
  const lo = new THREE.Color('#3b2014'), mid = new THREE.Color('#7a5644'), hi = new THREE.Color('#1d1a26'), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; tmp.copy(mid).lerp(y < 0 ? lo : hi, Math.min(1, Math.abs(y) * 2.2)); col.push(tmp.r, tmp.g, tmp.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); // only used to bake the env map
  const lamp = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  for (const x of [-16, -6, 6, 16]) { lamp(x, 13, -18, 4, 2.4, '#fff0d8', 7); lamp(x, 18, 4, 4, 4, '#fff0d8', 4); }
  lamp(0, 4, -24, 40, 1.4, '#ffb066', 1.6);
  for (const x of [-15, -5, 5, 15]) lamp(x, 8.5, -22, 2.6, 1.6, '#fff4e2', 3.2); // soft glints on the parquet
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return tex;
}

/* ------------------------------------------------------------------ stand path */
// U shaped path around the court: right end, corner, far side, corner, left end.
export function standPath() {
  const pts = [], P = (x, z, nx, nz) => pts.push({ x, z, nx, nz });
  const r = 5.5, cx = 18 - r, cz = -10.6 + r;
  P(18, 10, 1, 0);
  for (let i = 0; i <= 10; i++) { const a = -i / 10 * Math.PI / 2; P(cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)); }
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 - i / 10 * Math.PI / 2; P(-cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)); }
  P(-18, 10, -1, 0);
  return pts;
}
// Ribbon between two profile points (d0,y0)-(d1,y1) swept along the path.
const basamak = (d0, y0, d1, y1, n) => { const o = []; for (let i = 0; i < n; i++) { const a = d0 + (d1 - d0) * i / n, b = d0 + (d1 - d0) * (i + 1) / n, y = y0 + (y1 - y0) * i / n, z = y0 + (y1 - y0) * (i + 1) / n; o.push([a, y, a, z], [a, z, b, z]); } return o; };
export function sweep(THREE, path, d0, y0, d1, y1, uScale = 1) {
  const pos = [], uv = [];
  let s = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const l = Math.hypot(b.x + b.nx * d0 - a.x - a.nx * d0, b.z + b.nz * d0 - a.z - a.nz * d0);
    if (l < 1e-4) continue;
    const q = (p, d, y) => [p.x + p.nx * d, y, p.z + p.nz * d];
    const A = q(a, d0, y0), B = q(b, d0, y0), C = q(b, d1, y1), D = q(a, d1, y1);
    // path runs clockwise seen from above, so A,B,C faces the court
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    const u0 = -s / uScale, u1 = -(s + l) / uScale;
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
    s += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
// Sample seats along the offset path.
function seatsAlong(path, d, step, fn) {
  let carry = step / 2, s = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const ax = a.x + a.nx * d, az = a.z + a.nz * d, bx = b.x + b.nx * d, bz = b.z + b.nz * d;
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-4) continue;
    while (carry < l) {
      const k = carry / l;
      fn(ax + (bx - ax) * k, az + (bz - az) * k, a.nx + (b.nx - a.nx) * k, a.nz + (b.nz - a.nz) * k, s + carry);
      carry += step;
    }
    carry -= l; s += l;
  }
}

/* ------------------------------------------------------------------ crowd */
function personGeometry(THREE) {
  const list = [];
  const add = (g, part, arm = 0) => {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
    g.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(n).fill(arm), 1));
    list.push(g);
  };
  const torso = new THREE.LatheGeometry([[0.19, 0], [0.235, 0.36], [0.001, 0.55]].map(p => new THREE.Vector2(...p)), 6);
  torso.scale(1.05, 1, 0.75); add(torso, 0);
  const head = new THREE.SphereGeometry(0.155, 5, 4); head.translate(0, 0.66, 0.01); add(head, 1);
  for (const s of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.042, 0.062, 0.36, 3, 1, true);
    arm.translate(s * 0.255, 0.24, 0.03); add(arm, 3, s);
  }
  return mergeGeometries(list);
}

function crowdMaterial(THREE, uni) {
  const m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = `attribute float aPart, aArm, aPhase; attribute vec3 aShirt, aSkin, aHair;
      uniform float uTime, uCheer; varying vec3 vTint;
      ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz;
      float wave = sin(uTime * (4.0 + fract(aPhase * 7.13) * 3.0) + aPhase * 6.283);
      float roll = pow(max(0.0, sin(uTime * 3.2 - ip.x * 0.35 + ip.z * 0.2)), 4.0);
      float up = smoothstep(0.15, 0.9, uCheer * (0.55 + fract(aPhase * 13.7)) + uCheer * roll * 0.4);
      if (aArm != 0.0) {
        float ang = aArm * up * (2.55 + 0.35 * wave);
        vec2 q = transformed.xy - vec2(aArm * 0.215, 0.4);
        float c = cos(ang), s = sin(ang);
        transformed.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + vec2(aArm * 0.215, 0.4);
      }
      transformed.y += max(0.0, wave) * (0.012 + uCheer * 0.16) + uCheer * roll * 0.14;
      transformed.x += sin(uTime * 1.3 + aPhase * 20.0) * 0.015 * transformed.y;
      vTint = aPart < 0.5 ? aShirt : aPart < 1.5 ? mix(aSkin, aHair, step(0.70, position.y - position.z * 0.45)) : aPart < 2.5 ? aHair : mix(aShirt, aSkin, step(position.y, 0.2));
      vTint *= 0.62 + 0.42 * clamp(normal.y * 0.7 + normal.z * 0.45, 0.0, 1.0);`);
    sh.fragmentShader = 'varying vec3 vTint;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  m.customProgramCacheKey = () => 'tp-crowd';
  return m;
}

function crowdMesh(THREE, people, base, mat) {
  const R = rng(people.length * 31 + 5);
  const geo = base.clone();
  const n = people.length;
  const shirt = new Float32Array(n * 3), skin = new Float32Array(n * 3), hair = new Float32Array(n * 3), phase = new Float32Array(n);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const o = new THREE.Object3D(), c = new THREE.Color(), grey = new THREE.Color();
  const skins = ['#f3c7a1', '#e0a878', '#c68a5c', '#9a623f', '#6e442c', '#f7d8bb'];
  const hairs = ['#17100c', '#2e1c10', '#5a3418', '#a9672a', '#d9a94f', '#77706a', '#0d0d12'];
  const others = ['#e9e1d2', '#2d3f66', '#8c2f3b', '#d8b23a', '#4a4f5c', '#5c7d4a', '#7a4d86', '#3b86c4'];
  const pick = a => a[Math.floor(R() * a.length)];
  const put = (arr, i, hex, k, desat) => {
    c.set(hex); const l = c.r * .3 + c.g * .59 + c.b * .11; grey.setRGB(l, l, l); c.lerp(grey, desat).multiplyScalar(k);
    arr.set([c.r, c.g, c.b], i * 3);
  };
  people.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(0, p.ry + (R() - .5) * 0.6, (R() - .5) * 0.08);
    const s = 0.93 + R() * 0.2; o.scale.set(s, s * (0.93 + R() * 0.14), s);
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    // supporters sit in blocks of their colour
    const block = Math.sin(p.x * 0.42 + p.y * 0.7) + Math.sin(p.z * 0.37 - p.x * 0.11);
    const team = p.x < 0 ? TEAL : ORANGE;
    const col = R() < (block > 0 ? 0.72 : 0.38) ? team : pick(others);
    const k = p.k * (0.85 + R() * 0.25);
    put(shirt, i, col, k, 0.12); put(skin, i, pick(skins), k, 0.18); put(hair, i, pick(hairs), k, 0.1);
    phase[i] = R();
  });
  geo.setAttribute('aShirt', new THREE.InstancedBufferAttribute(shirt, 3));
  geo.setAttribute('aSkin', new THREE.InstancedBufferAttribute(skin, 3));
  geo.setAttribute('aHair', new THREE.InstancedBufferAttribute(hair, 3));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1;
  return mesh;
}

/* ------------------------------------------------------------------ small textures */
function ledTexture(THREE, aniso) {
  const [c, g] = canvas(1024, 96);
  const seg = (x, w, bg, fg, txt) => {
    const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    g.fillStyle = gr; g.fillRect(x, 0, w, 96);
    g.fillStyle = fg; g.font = `900 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + w / 2 + 22, 50, w - 110);
    // little ball icon
    const bx = x + 42; g.beginPath(); g.arc(bx, 48, 24, 0, 7); g.fillStyle = '#ff8a1f'; g.fill();
    g.strokeStyle = '#48200a'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx - 24, 48); g.lineTo(bx + 24, 48); g.moveTo(bx, 24); g.lineTo(bx, 72); g.stroke();
  };
  seg(0, 512, ['#1fb5a4', '#0d5e58'], CREAM, 'TOP POTADA');
  seg(512, 512, ['#f4701c', '#9c3404'], CREAM, 'BASKETPUAN');
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < 96; y += 4) g.fillRect(0, y, 1024, 1);
  const t = canvasTex(THREE, c, aniso); t.wrapS = THREE.RepeatWrapping; return t;
}
const glow = (THREE, tex, k = 0.85, extra = {}) => new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: k, ...extra });

function bannerTexture(THREE) {
  const [c, g] = canvas(512, 256);
  const defs = [[TEAL, 'ball'], [ORANGE, 'star'], ['#27365e', 'bolt'], ['#8c2f3b', 'crown']];
  defs.forEach(([bg, kind], i) => {
    g.save(); g.translate(i * 128, 0);
    g.fillStyle = bg; g.beginPath(); g.moveTo(4, 0); g.lineTo(124, 0); g.lineTo(124, 220); g.lineTo(64, 254); g.lineTo(4, 220); g.fill();
    g.strokeStyle = '#f4c465'; g.lineWidth = 6; g.stroke();
    g.fillStyle = CREAM; g.strokeStyle = CREAM; g.lineWidth = 7; g.translate(64, 108);
    g.beginPath();
    if (kind === 'ball') { g.arc(0, 0, 40, 0, 7); g.moveTo(-40, 0); g.lineTo(40, 0); g.moveTo(0, -40); g.lineTo(0, 40); g.stroke(); }
    else if (kind === 'star') { for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 19 : 45; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
    else if (kind === 'bolt') { [[8, -50], [-28, 8], [-4, 8], [-12, 50], [28, -12], [4, -12]].forEach(p => g.lineTo(...p)); g.fill(); }
    else { [[-42, 30], [-46, -30], [-20, -4], [0, -40], [20, -4], [46, -30], [42, 30]].forEach(p => g.lineTo(...p)); g.fill(); }
    g.fillStyle = 'rgba(255,246,228,.9)'; g.fillRect(-40, 70, 80, 9); g.fillRect(-26, 88, 52, 7);
    g.restore();
  });
  return canvasTex(THREE, c);
}

/* ------------------------------------------------------------------ arena */
export function buildArena(THREE, scene, renderer) {
  const group = new THREE.Group(); group.name = 'arena'; scene.add(group);
  const aniso = renderer?.capabilities ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 8;
  const HALL = '#241510';
  scene.background = new THREE.Color(HALL);
  scene.fog = new THREE.Fog(HALL, 27, 72);
  const env = renderer ? makeEnv(THREE, renderer) : null;
  if (env) { scene.environment = env; scene.environmentIntensity = 0.32; }

  /* lights */
  const hemi = new THREE.HemisphereLight('#fff1de', '#5a3320', 1.05); group.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0db', 1.9);
  sun.position.set(-4, 20, 9); sun.target.position.set(0, 0, -0.5);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -17.5, right: 17.5, top: 10.5, bottom: -10.5, near: 5, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
  group.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#a9c8ff', 0.55); rim.position.set(16, 11, -3); group.add(rim);

  const mesh = (geo, mat, cast = false, recv = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; group.add(m); return m; };

  /* floor */
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture(THREE, aniso), roughness: 0.27, metalness: 0, envMap: env, envMapIntensity: 0.7 });
  const floor = mesh(new THREE.PlaneGeometry(32, 19), floorMat, false, true); floor.rotation.x = -Math.PI / 2;
  const outer = mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshLambertMaterial({ color: '#3c241c' }), false, true);
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.03, -6);

  /* stand structure */
  const path = standPath();
  const st = [];
  const band = (d0, y0, d1, y1, col) => st.push(paint(THREE, sweep(THREE, path, d0, y0, d1, y1), col));
  const lower = [], upper = [];
  for (let i = 0; i < 6; i++) lower.push({ d: 0.15 + i * 0.75, y: 0.55 + i * 0.42 });
  for (let i = 0; i < 7; i++) upper.push({ d: 5.0 + i * 0.82, y: 4.15 + i * 0.56 });
  band(0, 0, 0, 0.9, '#1b1c2a');
  band(0, 0.9, 0.15, 0.9, '#d9b98a');
  const tier = (rows, rise) => rows.forEach((r, i) => {
    band(r.d, r.y, r.d + (rows === lower ? 0.75 : 0.82), r.y, i % 2 ? '#4a2e30' : '#43292d');
    const d1 = r.d + (rows === lower ? 0.75 : 0.82);
    band(d1, r.y, d1, r.y + rise, '#2a1a22');
    band(d1 - 0.01, r.y + rise - 0.05, d1 - 0.01, r.y + rise, '#8a6558');
  });
  tier(lower, 0.42);
  // balcony wall
  band(4.65, 2.9, 4.65, 3.3, '#35222a');
  band(4.65, 3.3, 4.65, 3.95, '#15121c');
  band(4.6, 3.95, 4.6, 4.15, '#e0b477');
  band(4.6, 4.15, 5.0, 4.15, '#6a4a40');
  band(4.65, 2.82, 4.65, 2.9, '#e0b477');
  tier(upper, 0.56);
  const topD = 5.0 + 7 * 0.82;
  band(topD, 8.0, topD + 0.3, 14, '#1d1219');
  const standMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mesh(mergeGeometries(st), standMat);

  /* stairs in the aisles + rail posts */
  const aisle = s => ((s + 3.2) % 9.4) < 1.0;
  const stairs = [];
  for (const [rows, depth] of [[lower, 0.75], [upper, 0.82]]) rows.forEach(r => {
    seatsAlong(path, r.d + depth * 0.5, 0.45, (x, z, nx, nz, s) => {
      if (aisle(s)) stairs.push(paint(THREE, new THREE.BoxGeometry(0.46, 0.05, 0.3), '#8d7266', null, [0, Math.atan2(-nx, -nz), 0]).translate(x, r.y + 0.03, z));
    });
  });
  mesh(mergeGeometries(stairs), standMat);

  /* LED boards: stand front + balcony ribbon */
  const led = ledTexture(THREE, aniso);
  const ledMat = glow(THREE, led, 0.72, { side: THREE.DoubleSide });
  mesh(mergeGeometries([sweep(THREE, path, -0.04, 0.1, -0.04, 0.82, 7.6), sweep(THREE, path, 4.6, 3.38, 4.6, 3.87, 5.2)]), ledMat);

  /* crowd */
  const uni = { uTime: { value: 0 }, uCheer: { value: 0.1 } };
  const cmat = crowdMaterial(THREE, uni);
  const person = personGeometry(THREE);
  const groups = [[], [], []]; // left, far, right
  const R = rng(99);
  const fill = (rows, depth, step, kBase, kStep) => rows.forEach((r, i) => {
    seatsAlong(path, r.d + depth * 0.55, step, (x, z, nx, nz, s) => {
      if (aisle(s) || R() < 0.05 || z > 9) return;
      const p = { x: x + (R() - .5) * 0.2, y: r.y - 0.04 + (R() < 0.07 ? 0.2 : R() * 0.08), z, ry: Math.atan2(-nx, -nz), k: kBase - i * kStep };
      groups[x < -12.5 ? 0 : x > 12.5 ? 2 : 1].push(p);
    });
  });
  fill(lower, 0.75, 0.62, 0.72, 0.04);
  fill(upper.slice(0, 5), 0.82, 0.7, 0.5, 0.035);
  // table officials
  for (const x of [-2.2, -0.75, 0.75, 2.2]) groups[1].push({ x, y: 0.5, z: -9.55, ry: 0, k: 0.85 });
  groups.forEach(g => group.add(crowdMesh(THREE, g, person, cmat)));

  /* scorer's table */
  const tb = [];
  tb.push(paint(THREE, rbox(6.4, 0.09, 0.85, 0.035), '#d7c4a4', [0, 0.84, -9.05]));
  tb.push(paint(THREE, rbox(6.3, 0.8, 0.1, 0.03), '#161c2e', [0, 0.41, -8.72]));
  for (const x of [-3.15, 3.15]) tb.push(paint(THREE, rbox(0.12, 0.82, 0.72, 0.04), '#161c2e', [x, 0.41, -9.05]));
  for (const x of [-1.5, 0.1, 1.5]) tb.push(paint(THREE, rbox(0.46, 0.27, 0.05, 0.02), '#22262f', [x, 1.03, -9.0], null));
  tb.push(paint(THREE, new THREE.SphereGeometry(0.12, 12, 8), '#e8741c', [2.75, 1.0, -8.95]));
  mesh(mergeGeometries(tb), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
  const front = mesh(new THREE.PlaneGeometry(6.1, 0.57), glow(THREE, led, 0.85)); front.position.set(0, 0.45, -8.66);

  /* team benches: chairs */
  const chair = color => {
    const l = [];
    l.push(paint(THREE, rbox(0.56, 0.1, 0.52, 0.045, 1), color, [0, 0.5, 0]));
    l.push(paint(THREE, rbox(0.56, 0.52, 0.09, 0.045, 1), color, [0, 0.9, -0.25], [-0.1, 0, 0]));
    for (const x of [-0.23, 0.23]) {
      for (const z of [-0.22, 0.2]) l.push(paint(THREE, new THREE.CylinderGeometry(0.022, 0.022, 0.46, 6), '#b9c0cc', [x, 0.23, z]));
      l.push(paint(THREE, new THREE.CylinderGeometry(0.022, 0.022, 0.36, 6), '#b9c0cc', [x, 0.68, -0.24]));
    }
    return l;
  };
  const ch = [];
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    for (const g of chair(s < 0 ? TEAL : ORANGE)) ch.push(g.translate(s * (4.3 + i * 0.74), 0, -9.15));
    if (i % 3 === 1) { // towel and bottle
      ch.push(paint(THREE, rbox(0.3, 0.05, 0.3, 0.02, 1), CREAM, [s * (4.3 + i * 0.74), 0.57, -9.1]));
      ch.push(paint(THREE, new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8), '#8fd3ff', [s * (4.65 + i * 0.74), 0.15, -8.75]));
    }
  }
  mesh(mergeGeometries(ch), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), true);

  /* banners */
  const banTex = bannerTexture(THREE);
  const bans = [];
  const banner = (x, z, ry, k) => {
    const g = new THREE.PlaneGeometry(1.05, 2.1);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 4);
    g.rotateY(ry); g.translate(x, 5.6, z); bans.push(g);
  };
  [-11.2, -6.6, -3.4, 3.4, 6.6, 11.2].forEach((x, i) => banner(x, -14.6, 0, i % 4));
  for (const s of [-1, 1]) [-8, -1].forEach((z, i) => banner(s * 21.9, z, -s * Math.PI / 2, (i + (s > 0 ? 2 : 0)) % 4));
  mesh(mergeGeometries(bans), new THREE.MeshLambertMaterial({ map: banTex, emissive: '#ffffff', emissiveMap: banTex, emissiveIntensity: 0.12, color: '#9a9a9a', alphaTest: 0.5 }));

  /* hanging cube scoreboard */
  const [sc, sg] = canvas(1024, 256);
  const scoreTex = canvasTex(THREE, sc, aniso);
  let last = '';
  function setScore(home = 0, away = 0, clockText = '10:00', period = 1, shotClock = '') {
    const key = [home, away, clockText, period, shotClock].join('|');
    if (key === last) return; last = key;
    sg.fillStyle = '#0a0d18'; sg.fillRect(0, 0, 1024, 256);
    sg.textAlign = 'center'; sg.textBaseline = 'middle';
    const side = (x, col, name, val) => {
      sg.fillStyle = col; sg.fillRect(x, 8, 330, 62);
      sg.fillStyle = CREAM; sg.font = `900 44px ${FONT}`; sg.fillText(name, x + 165, 41);
      sg.font = `900 160px ${FONT}`; sg.fillText(String(val), x + 165, 164, 310);
    };
    side(8, TEAL, 'EV', home); side(686, ORANGE, 'KONUK', away);
    sg.fillStyle = '#ffd35a'; sg.font = `900 98px ${FONT}`; sg.fillText(String(clockText), 512, 68, 320);
    sg.fillStyle = CREAM; sg.font = `900 44px ${FONT}`; sg.fillText(typeof period === 'number' ? `${period}. PERİYOT` : String(period), 512, 146, 320);
    sg.fillStyle = '#ff4b2e'; sg.font = `900 68px ${FONT}`; sg.fillText(String(shotClock ?? ''), 512, 212, 320);
    scoreTex.needsUpdate = true;
  }
  setScore(0, 0, '10:00', 1, 24);
  const CY = 6.08, CZ = -9, CW = 3.5;
  const faces = [];
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(CW - 0.2, (CW - 0.2) / 4); g.translate(0, 0, CW / 2 + 0.005); g.rotateY(i * Math.PI / 2); g.translate(0, CY, CZ); faces.push(g); }
  if (!window.__kupsuz) mesh(mergeGeometries(faces), glow(THREE, scoreTex, 1.0, { fog: false }));
  const cb = [];
  cb.push(paint(THREE, rbox(CW, 0.98, CW, 0.08), '#252c42', [0, CY, CZ]));
  cb.push(paint(THREE, rbox(CW + 0.12, 0.12, CW + 0.12, 0.05), '#e0b477', [0, CY - 0.54, CZ]));
  cb.push(paint(THREE, rbox(CW + 0.12, 0.12, CW + 0.12, 0.05), '#e0b477', [0, CY + 0.54, CZ]));
  if (window.__kupsuz) cb.length = 0; else for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) cb.push(paint(THREE, new THREE.CylinderGeometry(0.03, 0.03, 5, 5), '#5a5f6e', [x, CY + 3, CZ + z]));
  /* roof trusses (same material) */
  for (const z of [-18, -11, -3]) {
    cb.push(paint(THREE, new THREE.BoxGeometry(64, 0.16, 0.16), '#34242a', [0, 11.2, z]));
    cb.push(paint(THREE, new THREE.BoxGeometry(64, 0.16, 0.16), '#34242a', [0, 12.6, z]));
    for (let x = -32; x < 32; x += 2) cb.push(paint(THREE, rod(THREE, [x, 11.2, z], [x + 1, 12.6, z], 0.05, 4), '#34242a'), paint(THREE, rod(THREE, [x + 1, 12.6, z], [x + 2, 11.2, z], 0.05, 4), '#34242a'));
  }
  mesh(mergeGeometries(cb), new THREE.MeshLambertMaterial({ vertexColors: true }));
  const lamps = [];
  for (const z of [-18, -11, -3]) for (let x = -24; x <= 24; x += 8) { const g = new THREE.BoxGeometry(2.2, 0.3, 0.7); g.translate(x, 10.95, z + 0.2); lamps.push(g); }
  mesh(mergeGeometries(lamps), new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#fff0cf', emissiveIntensity: 2.2, fog: false }));

  /* light cones */
  const [lc, lg] = canvas(8, 128);
  const gr = lg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#777777'); gr.addColorStop(1, '#000000');
  lg.fillStyle = gr; lg.fillRect(0, 0, 8, 128);
  const coneMat = new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#ffdcaa', emissiveMap: canvasTex(THREE, lc), emissiveIntensity: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  coneMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float soft = pow(abs(dot(normal, normalize(vViewPosition))), 2.5);
      outgoingLight = totalEmissiveRadiance * soft;
      #include <opaque_fragment>`);
  };
  coneMat.customProgramCacheKey = () => 'tp-cone';
  const cones = [];
  for (const [x, z, tx] of [[-20, -15, -17], [-10, -15, -8], [10, -15, 8], [20, -15, 17]]) {
    const top = new THREE.Vector3(x, 10.8, z), bot = new THREE.Vector3(tx, 0.5, z + 2.5);
    const d = top.clone().sub(bot);
    const g = new THREE.CylinderGeometry(0.3, 2.4, d.length(), 20, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((x + tx) / 2, 5.65, z + 1.25); cones.push(g);
  }
  mesh(mergeGeometries(cones), coneMat).renderOrder = 3;

  /* hoops */
  const right = buildHoop(THREE, { padColor: ORANGE, poleColor: '#2b3550' });
  right.group.position.set(HOOP_X, 3.05, 0);
  const left = buildHoop(THREE, { padColor: TEAL, poleColor: '#2b3550' });
  left.group.position.set(-HOOP_X, 3.05, 0); left.group.rotation.y = Math.PI;
  group.add(left.group, right.group);
  const hoops = [left, right];

  let target = 0.1, level = 0.1;
  function cheer(v = 1) { target = Math.max(0, Math.min(1, v)); }
  function update(dt = 0.016, t = 0) {
    uni.uTime.value = t;
    level += (target - level) * Math.min(1, dt * 5);
    target += (0.1 - target) * Math.min(1, dt * 0.45); // excitement calms down by itself
    uni.uCheer.value = level;
    led.offset.x = (t * 0.035) % 1;
    for (const h of hoops) h.update(dt);
  }
  return { update, hoops, setScore, cheer, group, sun, kabuk: () => mergeGeometries([[-0.05,-0.02,-0.05,0.86],[2.4,-0.6,2.4,4.05],[6.8,1.5,6.8,18]].map(a => sweep(THREE, path, ...a))) };
}
