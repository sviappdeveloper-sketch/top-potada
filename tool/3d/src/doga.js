// Nature scenes: park, beach, ice, and every rough floor. makeDoga(THREE, t) -> { group, update(dt,t), info }
// Terrain / material / tree ideas are adapted from mountain.js.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './kit.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
function fbm(x, y, o = 3) {
  let s = 0, a = .5, f = 1;
  for (let i = 0; i < o; i++) { s += a * noise(x * f + i * 17.3, y * f + i * 9.1); f *= 2.03; a *= .5; }
  return s / (1 - Math.pow(.5, o));
}
function ridged(x, y, o = 3) {
  let s = 0, a = .5, f = 1;
  for (let i = 0; i < o; i++) {
    const n = 1 - Math.abs(noise(x * f + i * 31.7, y * f + i * 5.9) * 2 - 1);
    s += a * n * n; f *= 2.1; a *= .5;
  }
  return s / (1 - Math.pow(.5, o));
}

const ROUGH = ['cim', 'toprak', 'tasli', 'patika', 'yol'];
const BIOMES = ['alp', 'mesa', 'hills', 'forest', 'cliffs'];
const PAL = {
  alp:    { grass: ['#6c9a35', '#a3b043', '#3f7335'], rock: ['#a89a8a', '#7f7b80', '#c3a47c', '#63606a'], dirt: '#a98457', far: ['#6d7894', '#3f5a48'] },
  mesa:   { grass: ['#b79a48', '#cfa94f', '#8d8a3c'], rock: ['#c86a3c', '#a84a32', '#e59a5a', '#7d3a30'], dirt: '#cc8450', far: ['#b06048', '#8a5a4a'] },
  hills:  { grass: ['#74ad34', '#b3c53f', '#4b9138'], rock: ['#b5a58c', '#918674', '#cdb488', '#766a5e'], dirt: '#b98a55', far: ['#5f8a78', '#4e7d48'] },
  forest: { grass: ['#528a30', '#82a234', '#2f6533'], rock: ['#8f9086', '#6f726e', '#a89e86', '#55585a'], dirt: '#8f6a42', far: ['#4f6f78', '#2f5744'] },
  cliffs: { grass: ['#6fa238', '#9ab53e', '#417b3c'], rock: ['#bcae98', '#938a82', '#d6c29a', '#6d6668'], dirt: '#b08a60', far: ['#667f9a', '#486a52'] },
  sahil:  { grass: ['#8aa63c', '#c2bb55', '#5b8c3a'], rock: ['#c19a72', '#9a7a64', '#dbbd8c', '#77605a'], dirt: '#e8c583', far: ['#5d829a', '#4d7a58'] },
};

export function makeDoga(THREE, t) {
  const V3 = THREE.Vector3, C = h => new THREE.Color(h);
  const seed = (t.seed | 0) || 1, R = rng(seed * 7 + 3);
  const rr = (a, b) => a + (b - a) * R(), pick = a => a[(R() * a.length) | 0];
  const rough = ROUGH.includes(t.floorKey);
  const venue = t.venue === 'sahil' || t.venue === 'buz' ? t.venue : 'park';
  const pier = t.floorKey === 'iskele';
  const snow = !!t.snow || venue === 'buz';
  const night = t.time === 'night';
  const biome = venue === 'sahil' ? 'sahil' : venue === 'buz' ? ['alp', 'forest', 'cliffs'][seed % 3] : BIOMES[seed % 5];
  const sea = venue === 'sahil';
  const P = PAL[biome];
  const lake = !!t.water;
  const shoreX = lake ? (t.shoreX ?? 14.5) : 1e9;
  const long = t.floorKey === 'yol' || t.floorKey === 'patika';
  const floor = t.floor || { floor: '#8a8f98', dark: '#5d626c', line: '#ffffff' };

  const group = new THREE.Group();
  const time = { value: 0 };
  const add = (m, cast = false, recv = false) => { m.castShadow = cast; m.receiveShadow = recv; group.add(m); return m; };
  const ox = rr(0, 60), oz = rr(0, 60);

  /* ------------------------------------------------ landscape features */
  const feats = [];                                    // {k:'peak'|'butte'|'dome'|'wall', x,z,r,h}
  const F = (k, x, z, r, h) => feats.push({ k, x, z, r, h, ph: rr(0, 40) });
  const side = () => (R() < .5 ? -1 : 1);
  if (biome === 'alp') {
    F('peak', rr(-20, -13), rr(-38, -28), rr(15, 19), rr(11, 15)); F('peak', rr(24, 31), rr(-40, -30), rr(15, 20), rr(10, 14));
    F('peak', rr(-42, -30), rr(-70, -55), rr(22, 28), rr(18, 25)); F('peak', rr(42, 54), rr(-75, -58), rr(22, 28), rr(17, 24));
    F('peak', rr(-8, -4), rr(-20, -16), rr(6, 8), rr(3, 4.5)); F('peak', rr(15, 19), rr(-18, -13), rr(6, 8), rr(3, 4.5));
  } else if (biome === 'mesa') {
    F('butte', rr(-12, -7), rr(-24, -18), rr(3, 4.5), rr(6, 8.5)); F('butte', rr(18, 23), rr(-30, -22), rr(3.5, 5), rr(7, 10));
    F('butte', rr(-30, -20), rr(-45, -32), rr(5, 8), rr(9, 13)); F('butte', rr(33, 42), rr(-55, -40), rr(6, 9), rr(10, 15));
    F('butte', rr(-3, 3), rr(-75, -65), rr(3, 4), rr(6, 8)); F('butte', rr(14, 20), rr(-90, -78), rr(5, 7), rr(8, 11));
    F('butte', rr(-55, -45), rr(-70, -60), rr(9, 12), rr(14, 18)); F('butte', rr(56, 68), rr(-80, -68), rr(9, 13), rr(13, 18));
  } else if (biome === 'cliffs') {
    const s = side();
    F('wall', 5 - s * rr(15, 18), rr(-19, -15), rr(10, 12), rr(7.5, 9.5)); F('wall', 5 + s * rr(17, 21), rr(-28, -22), rr(9, 11), rr(5.5, 7.5));
    F('wall', 5 - s * rr(28, 34), rr(-50, -40), 16, rr(12, 15)); F('wall', 5 + s * rr(34, 42), rr(-62, -50), 16, rr(11, 15));
    F('peak', rr(-10, 0), -140, 40, rr(18, 24));
  } else if (biome === 'sahil') {
    const s = side();
    F('wall', 5 - s * rr(17, 21), rr(-26, -19), rr(7, 9), rr(5, 7.5)); F('dome', 5 + s * rr(18, 23), rr(-42, -30), rr(8, 11), rr(4, 6));
    F('wall', 5 + s * rr(34, 44), rr(-85, -70), 13, rr(8, 11)); F('dome', 5 - s * rr(30, 40), rr(-130, -105), 20, rr(9, 13));
    F('dome', rr(-9, -5), rr(-9, -7), 4.5, rr(.8, 1.4)); F('dome', rr(15, 19), rr(-10, -8), 5, rr(.9, 1.6));
  } else {
    for (const s of [-1, 1]) {
      F('dome', 5 + s * rr(10, 14), rr(-20, -13), rr(7, 10), rr(2.8, 4.8)); F('dome', 5 + s * rr(18, 26), rr(-42, -28), rr(12, 17), rr(6, 10));
      F('dome', 5 + s * rr(34, 46), rr(-75, -55), rr(18, 25), rr(9, 14));
    }
    F('dome', rr(0, 10), rr(-36, -28), 9, rr(.8, 2));
  }

  /* water region: >0 means water (metres past the shore) */
  const coast = x => -(14 + Math.sin(x * .17 + ox) * 2.4 + fbm(x * .11 + oz, 3.3) * 5);
  function wet(x, z) {
    let w = -9;
    if (lake) w = x - shoreX - (Math.abs(z) > 2 ? Math.sin(z * .45 + ox) * .7 * sm(2, 6, Math.abs(z)) : 0);
    if (sea) w = Math.max(w, coast(x) - z);
    if (pier) w = Math.max(w, Math.min(x + 13, 26 - x, 3));
    if (lake || sea) w = Math.min(w, (z + 135 + fbm(x * .03, 7) * 25) * .2); // far shore
    return w;
  }
  /* pond / stream for dry parks */
  const pondX = rr(0, 1) < .5 ? rr(-7, -3) : rr(13, 17), pondZ = rr(-10, -7.5), pondR = rr(2.4, 3.4);
  const hasPond = !lake && !sea && venue === 'park' && biome !== 'mesa';
  const pondD = (x, z) => Math.hypot((x - pondX) * .7, z - pondZ) - pondR + (fbm(x * .8, z * .8) - .5) * 1.2;

  const bumpy = { alp: 1.15, mesa: 1, hills: .8, forest: .9, cliffs: 1.1, sahil: .55 }[biome] * (rough ? 1.25 : .8) * (t.floorKey === 'tasli' ? 1.2 : 1);

  function ground(x, z) {
    // distance from the flat play area
    const dx = long ? Math.max(-32 - x, x - 42, 0) : Math.max(-5.2 - x, x - 15.8, 0);
    const dz = Math.max(Math.abs(z) - 1.6, 0);
    const free = sm(0, 2.2, Math.hypot(dx, dz));
    const near = sm(-48, -36, z);                        // flat again where the city stands
    let h = 0;
    const centre = 1 - sm(4, 17, Math.abs(x - 4.85));
    // mounds, ledges and gullies
    let rel = (fbm(x * .23 + ox, z * .23 + oz) - .45) * 2.4 + (ridged(x * .55 + oz, z * .55 + ox) - .5) * .8 + (fbm(x * 1.4, z * 1.4, 2) - .5) * .25;
    if (biome !== 'sahil' && !snow) rel = lerp(rel, Math.round(rel / .34) * .34, rough ? .6 : .25);
    rel -= (1 - sm(.0, .09, Math.abs(noise(x * .13 + oz, z * .19 + ox) - .5))) * (rough ? 1.1 : .5);
    h += rel * bumpy * (1 - centre * .45) * lerp(.35, 1, near);
    // feature masses
    const before = h;
    for (const f of feats) {
      let ddx = x - f.x, ddz = z - f.z;
      if (Math.abs(ddx) > f.r * 2.2 || Math.abs(ddz) > f.r * 2.2) continue;
      let v = 0;
      if (f.k === 'peak') {
        const d = Math.hypot(ddx, ddz * 1.25) / f.r, a = Math.atan2(ddz, ddx);
        const spur = 1 + (.28 - Math.abs(noise(a * 2.6 + f.ph, d * 1.3) - .5) * 1.3) * Math.min(1, d * 2.4);
        v = f.h * Math.pow(Math.max(0, 1 - d * (2 - spur)), 1.15);
        if (v > 0) v += (ridged(x * .28 + f.ph, z * .28) - .5) * (.6 + v * .25);
      } else if (f.k === 'butte') {
        const d = Math.hypot(ddx, ddz) + (fbm(x * .5 + f.ph, z * .5) - .5) * f.r * .9;
        v = f.h * (.34 * sm(f.r * 2.1, f.r * 1.15, d) + .66 * sm(f.r * 1.08, f.r * .86, d));
        if (v > 0) v += (noise(x * .9, z * .9) - .5) * .35;
      } else if (f.k === 'wall') {
        const d = Math.hypot(ddx * .8, ddz * 1.5) + (ridged(x * .35 + f.ph, z * .35) - .5) * f.r * .8;
        v = f.h * (.28 * sm(f.r * 1.5, f.r * 1.05, d) + .72 * sm(f.r * 1.0, f.r * .72, d));
        if (v > 0) v += (ridged(x * .6, z * .6) - .5) * .9;
      } else {
        const d = Math.hypot(ddx, ddz) / f.r;
        v = f.h * Math.exp(-d * d * 2.2) * (1 + (fbm(x * .25 + f.ph, z * .25) - .5) * .7);
      }
      h += v;
    }
    const mass = h - before;
    // general climb behind, sides only
    h += sm(-4, -22, z) * sm(7, 20, Math.abs(x - 4.85)) * (1.4 + ridged(x * .11 + ox, z * .11) * 2.2) * (biome === 'sahil' ? .25 : 1) * near;
    if (z > -4.2) h = Math.min(h, lerp(.95, 8, sm(-3, -4.2, z)));
    // near side: ledge dropping towards the camera
    if (z > 1.6) {
      const d = sm(1.9, 3.6, z + (noise(x * .7 + ox, 1.7) - .5) * 1.4);
      h -= d * (rough ? .75 : .3) * bumpy;
      h = Math.min(h, .24);
    }
    h *= free;
    if (hasPond && z < -3) h = lerp(h, -.55, sm(.9, -.4, pondD(x, z)));
    const w = wet(x, z);
    if ((lake || sea) && w > -7 && w <= -1.2) h = Math.max(h, -.035); // no stray puddles beside the shore
    if (w > -1.2) h = lerp(h, -.9 - clamp(w, 0, 3) * .25, sm(sea && !lake ? -1.2 : -.35, .25, w) * (sea && x < shoreX ? 1 - sm(.4, 2, mass) : 1));
    return h;
  }

  /* ------------------------------------------------ textures */
  const canvasTex = (w, h, draw, repeat, srgb) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const x = new THREE.CanvasTexture(c);
    if (repeat) x.wrapS = x.wrapT = THREE.RepeatWrapping;
    if (srgb) x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 4; return x;
  };
  const detail = canvasTex(256, 256, (g, W) => {
    const img = g.createImageData(W, W), d = img.data;
    const pn = (x, y, p) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const H = (a, b) => hash(a % p + p * 7, b % p);
      return lerp(lerp(H(xi, yi), H(xi + 1, yi), u), lerp(H(xi, yi + 1), H(xi + 1, yi + 1), u), v);
    };
    for (let y = 0, k = 0; y < W; y++) for (let x = 0; x < W; x++, k += 4) {
      const u = x / W, v = y / W;
      const f = pn(u * 6, v * 6, 6) * .5 + pn(u * 17, v * 17, 17) * .3 + pn(u * 49, v * 49, 49) * .2, gr = hash(x, y);
      d[k] = clamp((.9 + (f - .5) * .42 + (gr - .5) * .07) * 255, 0, 255); d[k + 1] = d[k + 2] = (f * .85 + gr * .1) * 255; d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, true, false);

  function detailMat(opt, scale, bump, amt = 1) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, ...opt });
    m.onBeforeCompile = s => {
      s.uniforms.detailTex = { value: detail };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
        .replace('#include <fog_vertex>', `#include <fog_vertex>
        mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        vWp = (wm * vec4(transformed,1.)).xyz; vWn = normalize(mat3(wm) * objectNormal);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D detailTex; varying vec3 vWp; varying vec3 vWn;
        vec2 triSample(float sc){ vec3 w = pow(abs(normalize(vWn)), vec3(4.)); w /= w.x+w.y+w.z;
          return texture2D(detailTex, vWp.zy*sc).rg*w.x + texture2D(detailTex, vWp.xz*sc).rg*w.y + texture2D(detailTex, vWp.xy*sc).rg*w.z; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 dA = triSample(${scale.toFixed(3)}); vec2 dB = triSample(${(scale * 3.7).toFixed(3)});
        diffuseColor.rgb *= mix(1., (0.12 + dA.r*0.98) * (0.45 + dB.r*0.61), ${amt.toFixed(2)});`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float bh = (dA.g + dB.g*0.4) * ${bump.toFixed(3)};
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 gr = sign(det) * (dFdx(bh)*r1 + dFdy(bh)*r2);
          normal = normalize(abs(det)*normal - gr); }`);
    };
    m.customProgramCacheKey = () => 'doga' + scale + '_' + bump + '_' + amt;
    return m;
  }

  /* ------------------------------------------------ terrain */
  const axis = segs => { const out = [segs[0][0]]; for (const [a, b, step] of segs) { const n = Math.round((b - a) / step); for (let i = 1; i <= n; i++) out.push(a + (b - a) * i / n); } return out; };
  const xs = axis([[-95, -46, 5], [-46, -22, 1.6], [-22, -9, .75], [-9, 19, .46], [19, 34, .8], [34, 56, 1.7], [56, 110, 5.4]]);
  const zs = axis([[-160, -92, 8.5], [-92, -46, 3.3], [-46, -24, 1.5], [-24, -9, .8], [-9, -1.6, .46], [-1.6, 1.6, 1.07], [1.6, 4.4, .35], [4.4, 8, .9], [8, 16, 4]]);
  const nx = xs.length, nz = zs.length;
  const hs = new Float32Array(nx * nz), pos = new Float32Array(nx * nz * 3), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; hs[k] = ground(xs[i], zs[j]); pos.set([xs[i], hs[k], zs[j]], k * 3);
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    // skip cells hidden under open water
    if (Math.max(hs[a], hs[b], hs[c], hs[d]) < -1.2) continue;
    if (Math.abs(hs[a] - hs[d]) < Math.abs(hs[b] - hs[c])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
  }
  const lut = (arr, v) => { let a = 0, b = arr.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (arr[m] > v) b = m; else a = m; } return a; };
  const gridH = (x, z) => {
    const i = lut(xs, x), j = lut(zs, z), u = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]), 0, 1), k = j * nx + i;
    return lerp(lerp(hs[k], hs[k + 1], u), lerp(hs[k + nx], hs[k + nx + 1], u), v);
  };
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  const sn = tg.attributes.normal.array;
  const normalY = (x, z) => { const e = .3, a = (gridH(x + e, z) - gridH(x - e, z)) / (2 * e), b = (gridH(x, z + e) - gridH(x, z - e)) / (2 * e); return 1 / Math.sqrt(1 + a * a + b * b); };

  // winding footpath leading into the distance
  const pathX = z => 4.85 + Math.sin(z * .16 + ox) * 3.6 + (seed % 2 ? 1 : -1) * sm(-2, -20, z) * 3;
  const sandy = biome === 'sahil';
  const WHITE = C('#eef3fb'), SNOWSH = C('#c9d9f2');
  const [gA, gB, gC] = P.grass.map(C), [rA, rB, rC, rD] = P.rock.map(C), dirt = C(P.dirt), mud = C('#5a4c3c'), wetSand = C('#b98f5c'), sand = C('#f0d093');
  const floorC = C(floor.floor);
  const cols = new Float32Array(nx * nz * 3), flat = new Float32Array(nx * nz), tc = new THREE.Color(), gc = new THREE.Color();
  const sunD = new V3(-6, 13, 10.5).normalize();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = hs[k], ny = sn[k * 3 + 1];
    const n1 = fbm(x * .42 + ox, z * .42), n2 = fbm(x * 1.7 + 5, z * 1.7);
    const band = y * 1.3 + x * .05 + n1 * 1.5, bh = hash(Math.floor(band), seed);
    tc.copy(rA).lerp(rB, sm(.35, .65, n1)); if (bh > .62) tc.lerp(rC, .75); else if (bh < .28) tc.lerp(rD, .65);
    tc.multiplyScalar(.9 + (band - Math.floor(band)) * .2);
    let g = sm(biome === 'mesa' ? .8 : .66, biome === 'mesa' ? .93 : .84, ny + (n2 - .5) * .3);
    gc.copy(gA).lerp(gB, sm(.4, .68, n1)).lerp(gC, sm(.45, .7, fbm(x * .8 + 9, z * .8))).multiplyScalar(.85 + n2 * .32);
    if (sandy) {
      const veg = sm(.55, .66, fbm(x * .13 + oz, z * .13)) * sm(.5, 1.4, y);
      gc.copy(sand).multiplyScalar(.9 + n2 * .18 + Math.sin(z * 5 + n1 * 14) * .035).lerp(tc.clone().copy(gA).multiplyScalar(.9 + n2 * .3), veg);
      gc.lerp(wetSand, sm(-.02, -.3, y)); g = sm(.6, .85, ny);
    }
    tc.lerp(gc, g); flat[k] = g;
    if (t.floorKey === 'toprak' || biome === 'mesa') { const p = sm(.42, .62, n1) * .8 + (1 - sm(1.8, 4, Math.abs(z))) * .6; tc.lerp(gc.copy(dirt).multiplyScalar(.85 + n2 * .3), clamp(p, 0, .95) * g); }
    if (t.floorKey === 'tasli') tc.lerp(gc.copy(rA).lerp(rB, n1).multiplyScalar(.8 + n2 * .4), sm(.38, .55, fbm(x * .9, z * .9 + 4)) * .85);
    if (venue === 'park' && !lake) {
      const pth = (1 - sm(.55, 1, Math.abs(x - pathX(z)) + (n2 - .5) * .6)) * sm(-2, -3.5, z) * sm(-34, -24, z);
      tc.lerp(gc.copy(dirt).multiplyScalar(.95 + n2 * .25), pth);
    }
    if (biome === 'forest') tc.multiplyScalar(.93);
    if (!sandy) tc.lerp(mud, sm(-.12, -.45, y) * .7);
    if (biome === 'alp') tc.lerp(WHITE, sm(8, 11, y + (n2 - .5) * 5) * sm(.45, .75, ny));
    if (snow) {
      const cover = clamp(sm(.42, .72, ny + (n2 - .5) * .35), 0, 1) * (biome === 'sahil' ? .7 : 1);
      tc.lerp(gc.copy(WHITE).lerp(SNOWSH, sm(.35, .7, n1)), cover * .97); flat[k] = Math.max(flat[k], cover);
    }
    // baked occlusion and soft sun shadow
    let occ = 0;
    for (const [a, b] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) occ += clamp((gridH(x + a, z + b) - y) / 1.5, 0, 1);
    let sh = 0;
    for (let s = .5; s < 12; s *= 1.7) sh = Math.max(sh, clamp((gridH(x + sunD.x * s, z + sunD.z * s) - (y + sunD.y * s)) * 1.6, 0, 1));
    const ao = 1 - occ * .13;
    cols[k * 3] = tc.r * ao * (1 - sh * .42); cols[k * 3 + 1] = tc.g * ao * (1 - sh * .38); cols[k * 3 + 2] = tc.b * ao * (1 - sh * .24);
  }
  { // blend faceted and smooth normals: crisp rock, soft turf
    const n = idx.length, Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3);
    const a = new V3(), b = new V3(), c = new V3(), f = new V3(), v = new V3();
    for (let q0 = 0; q0 < n; q0 += 3) {
      a.fromArray(pos, idx[q0] * 3); b.fromArray(pos, idx[q0 + 1] * 3); c.fromArray(pos, idx[q0 + 2] * 3);
      f.copy(c).sub(b).cross(v.copy(a).sub(b)).normalize();
      for (let q = 0; q < 3; q++) {
        const s = idx[q0 + q];
        v.fromArray(sn, s * 3).lerp(f, lerp(.75, .06, flat[s])).normalize();
        Pp.set(pos.subarray(s * 3, s * 3 + 3), (q0 + q) * 3); K.set(cols.subarray(s * 3, s * 3 + 3), (q0 + q) * 3); v.toArray(N, (q0 + q) * 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3));
    add(new THREE.Mesh(g, detailMat({}, .27, .09, snow || sandy ? .4 : 1)), false, true).name = 'terrain';
  }

  /* ------------------------------------------------ geometry helpers */
  const paint = (g, fn) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), v = new V3(), m = new V3();
    for (let i = 0; i < p.count; i++) fn(v.fromBufferAttribute(p, i), m.fromBufferAttribute(n, i)).toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const rawGeo = (p, c, up) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (up) g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); else g.computeVertexNormals();
    return g;
  };
  const tri = (ar, co, a, b, c, ca, cb = ca, cc = ca) => { ar.push(...a, ...b, ...c); co.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); };
  const dummy = new THREE.Object3D();
  function instanced(geo, mat, list, cast, recv) {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
      dummy.scale.set(o.sx || o.s, o.sy || o.s, o.sz || o.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      if (o.c) m.setColorAt(i, o.c);
    });
    m.computeBoundingSphere(); return add(m, cast, recv);
  }
  const tint = (a, b, k) => C(a).lerp(C(b), k);
  const dry = (x, z, m = .5) => wet(x, z) < -m && (!hasPond || pondD(x, z) > m);
  const clearOfStrip = (x, z, r) => !(x > (long ? -32 : -5.6) && x < (long ? 42 : 16) && z > -1.7 - r && z < 1.7 + r);

  /* ------------------------------------------------ boulders */
  function rockGeo(lv, cuts) {
    const g = new THREE.IcosahedronGeometry(1, lv), planes = [];
    for (let i = 0; i < cuts; i++) planes.push([new V3(rr(-1, 1), rr(-.8, 1), rr(-1, 1)).normalize(), rr(.55, .82)]);
    const p = g.attributes.position, v = new V3(), off = rr(0, 40);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); v.multiplyScalar(1 + (fbm(v.x * 1.6 + off, v.y * 1.6 + v.z * 1.3) - .5) * .7);
      for (const [n, d] of planes) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e); }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return paint(g, (q, n) => {
      const c = rA.clone().lerp(rB, sm(.35, .65, fbm(q.x * 2 + off, q.z * 2 + q.y)));
      c.lerp(rC, sm(.55, .7, fbm(q.y * 3.5, q.x + off, 2)) * .8).multiplyScalar(.75 + .34 * sm(-.7, .6, q.y));
      if (snow) c.lerp(WHITE, sm(.45, .75, n.y));
      else if (!sandy && biome !== 'mesa') c.lerp(C('#6c8a2a'), sm(.62, .85, n.y + (fbm(q.x * 3, q.z * 3, 2) - .5) * .8) * .85);
      return c;
    });
  }
  const rockM = detailMat({}, .42, .05);
  const rockHi = rockGeo(2, 11), rockLo = [rockGeo(1, 8), rockGeo(1, 10)];
  const hiR = [], loR = [[], []];
  const rock = (list, x, z, s, o = {}) => list.push({ x, z, y: (o.y ?? gridH(x, z)) + s * (o.lift ?? .18), sx: s * rr(.85, 1.3), sy: s * rr(.6, 1) * (o.tall || 1), sz: s * rr(.85, 1.2), ry: rr(0, 6.3), rx: rr(-.25, .25), rz: rr(-.25, .25) });
  const rockiness = { alp: 1, mesa: .9, hills: .55, forest: .7, cliffs: 1, sahil: .35 }[biome] * (rough ? 1 : .6);
  if (!pier) {
    // framing groups at the edges of the view
    for (const [x, z, s] of [[-5.6, -2.8, .65], [-6.3, -2.2, .35], [-7.6, -4.5, 1], [16.3, -3, .8], [17.4, -4.4, 1.2], [15.6, -2.4, .35]])
      if (dry(x, z) && R() < rockiness + .3) rock(hiR, x + rr(-.6, .6), z + rr(-.4, .4), s * rr(.8, 1.2));
    for (let i = 0; i < 60 && hiR.length < 24; i++) {
      const x = rr(-9, 19), z = rr(-9, -2.6), s = rr(.2, .55) * (R() < .15 ? 1.7 : 1);
      if (!dry(x, z) || R() > rockiness || (x > 1 && x < 11 && s > .25)) continue;
      rock(hiR, x, z, z > -3.4 ? Math.min(s, .5) : s);
    }
    // ledge stones on the near side
    for (let i = 0; i < 90; i++) {
      const x = rr(-8, 18), z = rr(2.1, 4.4), s = rr(.08, .32);
      if (!dry(x, z, .1) || R() > rockiness + .1) continue;
      const y = Math.min(gridH(x, z), .2 - s * .9);
      rock(loR[(R() * 2) | 0], x, z, s, { y, lift: .1 });
    }
    for (let i = 0; i < 500 && loR[0].length + loR[1].length < 112; i++) {
      const x = rr(-28, 38), z = rr(-34, -3);
      if (!dry(x, z) || R() > rockiness || normalY(x, z) < .62 || (Math.abs(x - 4.85) < 6 && (z > -8 || R() < .8))) continue;
      rock(loR[(R() * 2) | 0], x, z, rr(.2, .75) * (R() < .1 ? 2 : 1), { lift: .08 });
    }
  }
  // water bank stones
  if (lake) for (let i = 0; i < 46; i++) {
    const z = i < 14 ? rr(-3, 4) : rr(-30, -3), x = shoreX + (Math.abs(z) > 2 ? Math.sin(z * .45 + ox) * .7 * sm(2, 6, Math.abs(z)) : 0) + rr(-.15, .5);
    const s = rr(.14, .42) * (Math.abs(z) < 1.7 ? .5 : 1);
    rock(loR[i % 2], Math.abs(z) < 1.7 ? x + .35 : x, z, z > 1.4 ? Math.min(s, .3) : s, { y: z > -3 ? -.25 : -.1, lift: .2 });
  }
  if (sea) for (let i = 0; i < 40; i++) { const x = rr(-25, 34), z = coast(x) + rr(-4, .8); if (Math.abs(x - 4.85) > 6) rock(loR[i % 2], x, z, rr(.3, 1.1), { y: -.2, lift: .15 }); }
  instanced(rockHi, rockM, hiR, true, true);
  loR.forEach((l, i) => instanced(rockLo[i], rockM, l, false, false));

  /* ------------------------------------------------ vegetation */
  const sway = (mat, amp, key) => {
    mat.onBeforeCompile = s => {
      s.uniforms.uT = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x*1.3 + instanceMatrix[3].z*.9;
        transformed.x += sin(uT*1.8 + ph) * ${amp.toFixed(3)} * position.y * position.y;`);
      if (key === 'up') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    mat.customProgramCacheKey = () => 'dsway' + amp + key;
    return mat;
  };
  // layered fir (unit height)
  function firGeo(layers, seg, trunk) {
    const p = [], c = [];
    const bend = y => Math.pow(clamp((y - .55) / .5, 0, 1), 2) * .2;
    for (let l = 0; l < layers; l++) {
      const k = l / layers, y0 = .16 + k * .74, r = .33 * (1 - k * .8), top = y0 + (.34 + (5 - Math.min(layers, 5)) * .05) * (1 - k * .45);
      let lit = tint('#2b6140', '#84a63c', k * .8); const dark = tint('#0f2f2c', '#24502f', k);
      if (snow) lit = lit.lerp(WHITE, .25);
      const ring = [];
      for (let i = 0; i < seg; i++) {
        const a = i / seg * 6.283 + l * 1.7, odd = i % 2, rad = r * (odd ? .66 : 1.08) * rr(.9, 1.1);
        ring.push([Math.cos(a) * rad + bend(y0), y0 + (odd ? .05 : -.025), Math.sin(a) * rad]);
      }
      for (let i = 0; i < seg; i++) {
        const a = ring[i], b = ring[(i + 1) % seg], ap = [bend(top), top, 0];
        if (snow) tri(p, c, ap, b, a, WHITE, i % 2 ? WHITE : lit, i % 2 ? lit : WHITE);
        else tri(p, c, ap, b, a, lit, i % 2 ? lit : dark.clone().lerp(lit, .75), i % 2 ? dark.clone().lerp(lit, .75) : lit);
        tri(p, c, [bend(y0), y0 + .09, 0], a, b, dark);
      }
    }
    let g = rawGeo(p, c);
    { const n = g.attributes.normal, q = g.attributes.position, v = new V3(), m = new V3();
      for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(n, i); if (v.y < -.2) continue; m.set(q.getX(i) - bend(q.getY(i)), 0, q.getZ(i)).normalize(); m.y = .7; v.lerp(m.normalize(), .6).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
    if (trunk) g = mergeGeometries([g, paint(new THREE.CylinderGeometry(.03, .055, .34, 5, 1, true).translate(0, .15, 0), () => C('#5b3c25'))]);
    return g;
  }
  // lumpy cartoon crown blob
  function blob(x, y, z, r, lv, base, top) {
    const g = new THREE.IcosahedronGeometry(1, lv), p = g.attributes.position, n = g.attributes.normal, v = new V3();
    const off = rr(0, 30);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const k = 1 + (noise(v.x * 2.6 + off, v.y * 2.6 + v.z * 2.1) - .5) * .55;
      n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, v.x * r * k + x, v.y * r * k * .88 + y, v.z * r * k + z);
    }
    return paint(g, (q, m) => {
      const c = base.clone().lerp(top, sm(-.55, .85, m.y - m.x * .25 + (hash(q.x * 97, q.z * 89 + q.y * 53) - .5) * .5));
      if (snow) c.lerp(WHITE, sm(.2, .65, m.y));
      return c;
    });
  }
  const trunkG = (h, r, col = '#6b4429') => paint(new THREE.CylinderGeometry(r * .6, r, h, 6, 1, true).translate(0, h / 2, 0), () => C(col));
  const leafSets = [['#2e6b2a', '#a9cf3f'], ['#2f7a3a', '#7fcb4a'], ['#b4501e', '#ffc23d'], ['#c24f7e', '#ffc0d4'], ['#1f5a46', '#63a860']];
  const leafA = biome === 'forest' ? pick([0, 1, 4]) : pick([0, 1, 2, 3]), leafB = pick([0, 1, 4]);
  function broadGeo(set, lv, many) {
    const [b, tp] = leafSets[set].map(C), parts = [trunkG(.5, .065)];
    if (many) {
      for (const [x, y, z, r] of [[0, .68, 0, .3], [-.24, .55, .05, .2], [.25, .58, -.02, .21], [.05, .9, .03, .18], [-.08, .55, -.2, .19], [.08, .52, .2, .17]]) parts.push(blob(x, y, z, r, lv, b, tp));
      for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(.015, .028, .3, 5, 1, true).translate(0, .15, 0).rotateZ(s * .75).translate(0, .32, 0), () => C('#6b4429')));
    } else parts.push(blob(0, .68, 0, .32, lv, b, tp), blob(.14, .48, .08, .22, 0, b, tp));
    return mergeGeometries(parts);
  }
  function palmGeo() {
    const parts = [], bend = y => Math.pow(y, 2) * .28;
    for (let i = 0; i < 7; i++) {
      const y0 = i / 7 * .82, y1 = (i + 1) / 7 * .82;
      parts.push(paint(new THREE.CylinderGeometry(.033 - i * .0016, .048 - i * .0018, y1 - y0, 6, 1, true).translate(bend((y0 + y1) / 2), (y0 + y1) / 2, 0), q => tint('#8a5e34', '#c29256', ((q.y - y0) / (y1 - y0)))));
    }
    const p = [], c = [], top = [bend(.82), .83, 0];
    for (let f = 0; f < 9; f++) {
      const a = f * 6.283 / 9 + rr(-.2, .2), len = rr(.34, .48), rise = f % 3 === 0 ? .2 : .08;
      const col = tint('#2f7d32', '#9ccc3a', R());
      let prev = top, pw = 0;
      for (let i = 1; i <= 6; i++) {
        const k = i / 6, w = Math.sin(k * 3.14) * .09 + .006;
        const q = [top[0] + Math.cos(a) * len * k, top[1] + rise * Math.sin(k * 3.14) - k * k * .2, Math.sin(a) * len * k];
        const sx = -Math.sin(a), sz = Math.cos(a);
        for (const s of [-1, 1]) {
          const e = [prev[0] + sx * pw * s + Math.cos(a) * .03, prev[1] - pw * .6, prev[2] + sz * pw * s + Math.sin(a) * .03];
          tri(p, c, prev, s > 0 ? q : e, s > 0 ? e : q, col, col, col.clone().multiplyScalar(.7));
          const e2 = [q[0] + sx * w * s, q[1] - w * .7, q[2] + sz * w * s];
          tri(p, c, prev, s > 0 ? e2 : q, s > 0 ? q : e2, col, col.clone().multiplyScalar(1.15), col);
        }
        prev = q; pw = w;
      }
    }
    const fr = rawGeo(p, c);
    { const n = fr.attributes.normal; for (let i = 0; i < n.count; i++) { const v = new V3().fromBufferAttribute(n, i); if (v.y < 0) v.negate(); v.y += .5; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
    parts.push(fr);
    for (let i = 0; i < 3; i++) parts.push(paint(new THREE.IcosahedronGeometry(.032, 0).translate(bend(.8) + Math.cos(i * 2.1) * .035, .8, Math.sin(i * 2.1) * .035), () => C('#7a4a1c')));
    return mergeGeometries(parts);
  }
  function cactusGeo() {
    const col = q => tint('#2f6b3a', '#7aa84a', sm(0, 1, q.y) * .7 + noise(q.x * 60, q.z * 60) * .3), parts = [];
    const cap = (r, l, x, y, rz = 0) => parts.push(paint(new THREE.CapsuleGeometry(r, l, 2, 8).rotateZ(rz).translate(x, y, 0), col));
    cap(.09, .72, 0, .45); cap(.055, .1, -.15, .45, 1.57); cap(.055, .25, -.21, .6); cap(.05, .1, .14, .34, 1.57); cap(.05, .2, .2, .46);
    return mergeGeometries(parts);
  }
  const folMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: night ? '#050a0c' : '#0a140a' });
  const dbl = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#0a1406' });
  const inst = (x, z, s, k = .5) => ({ x, z, y: gridH(x, z) - s * .03, sx: s * rr(.85, 1.12), sy: s, sz: s * rr(.85, 1.12), ry: rr(0, 6.3), rz: rr(-.04, .04), c: C('#ffffff').lerp(C(R() < .5 ? '#d8ffb0' : '#a8d4e0'), R() * k) });
  const corridor = (x, z, w = 6) => Math.abs(x - 4.85) < w - z * .12;
  const heroSpots = [[-5.6, -4.6, 4.8], [-7.8, -2.8, 6], [-9.8, -7, 4.2], [15.6, -4, 4.6], [17.8, -3, 5.8], [20, -8, 4.4], [-2.8, -9.5, 2.8], [13.8, -10, 3], [-12, -5, 5], [23, -5, 5]];
  const placeHero = (list, k, scale = 1) => heroSpots.forEach(([x, z, s], i) => {
    if (i % 2 !== k && k >= 0) return;
    x += rr(-.8, .8); z += rr(-.8, .8);
    if (dry(x, z, .6) && R() < .9) list.push(inst(x, z, s * scale * rr(.8, 1.1), .4));
  });
  const scatter = (list, n, sMin, sMax, noiseCut = .42, filter) => {
    for (let i = 0, got = 0; i < n * 8 && got < n; i++) {
      const x = rr(-46, 56), z = R() < .55 ? rr(-30, -6) : rr(-70, -25);
      if (corridor(x, z, 7.5) || !dry(x, z, .7) || fbm(x * .13 + ox, z * .13) < noiseCut || normalY(x, z) < .62 || gridH(x, z) > 10) continue;
      if (z < -44 && Math.abs(x - 4.85) < 26) continue;
      if (filter && !filter(x, z)) continue;
      list.push(inst(x, z, rr(sMin, sMax))); got++;
    }
  };
  if (biome === 'sahil') {
    const hero = [], mids = [];
    placeHero(hero, -1, snow ? .9 : 1.05);
    scatter(mids, 26, 1.8, 3.6, .45, (x, z) => gridH(x, z) > .25);
    for (const o of hero) o.rz = rr(-.14, .14);
    const pg = palmGeo();
    instanced(pg, dbl, hero.slice(0, 8), true, false);
    instanced(pg, dbl, mids.concat(hero.slice(8)), false, false);
  } else {
    const firs = snow ? 1 : { alp: .92, mesa: 0, hills: .2, forest: .65, cliffs: .7 }[biome];
    const heroF = [], heroB = [], midF = [], midB = [];
    if (biome !== 'mesa' || snow) {
      if (firs > .5) { placeHero(heroF, 0); placeHero(snow || biome === 'alp' ? heroF : heroB, 1, .85); }
      else { placeHero(heroB, 0, .85); placeHero(heroB, 1, .8); }
      const total = biome === 'forest' ? 190 : biome === 'alp' ? 130 : 100;
      const nf = Math.round(total * firs), nb = total - nf;
      scatter(midF, Math.min(nf, 144), 1.2, 3.1, biome === 'forest' ? .36 : .46);
      scatter(midB, Math.min(nb, 75), 1.3, 2.8, .46);
    }
    if (heroF.length) instanced(firGeo(7, 14, true), folMat, heroF, true, false);
    if (midF.length) instanced(firGeo(3, 7, false), folMat, midF, false, false);
    if (heroB.length) instanced(broadGeo(leafA, 1, true), folMat, heroB, true, false);
    if (midB.length) instanced(broadGeo(leafB === leafA ? 1 : leafB, 0, false), folMat, midB, false, false);
    if (biome === 'mesa' && !snow) {
      const big = [], small = [], cg = cactusGeo();
      placeHero(big, -1, .48);
      scatter(small, 34, .9, 2.2, .46);
      instanced(cg, folMat, big.slice(0, 7), true, false);
      instanced(cg, folMat, small, false, false);
    }
  }
  // shrubs
  if (!pier) {
    const set = snow ? ['#3f6070', '#a8c4d8'] : biome === 'mesa' ? ['#6a6a2a', '#c4b052'] : ['#2b5a20', '#97bb38'];
    const sg = mergeGeometries([blob(0, .35, 0, .55, 1, C(set[0]), C(set[1])), blob(.45, .22, .15, .35, 0, C(set[0]), C(set[1])), blob(-.42, .2, .1, .33, 0, C(set[0]), C(set[1]))]);
    const list = [], fl = (snow ? ['#ffffff', '#e4eeff', '#cfe0f4'] : ['#ffffff', '#ffe9a0', '#c0f0a0', '#ffb8a0']).map(C);
    const bush = (x, z, s) => { if (dry(x, z, .3)) list.push({ x, z, y: Math.min(gridH(x, z), gridH(x - s * .5, z), gridH(x + s * .5, z), gridH(x, z + s * .5)) - .12 * s, s, ry: rr(0, 6), c: pick(fl) }); };
    if (!sandy) { bush(-4.6, -2.7, .55); bush(-6.8, -3.4, .9); bush(14.6, -2.6, .5); bush(16.6, -5, 1); }
    for (let i = 0; i < 300 && list.length < (sandy ? 14 : 34); i++) {
      const x = rr(-20, 30), z = rr(-20, -3.4);
      if ((corridor(x, z, 5) && z > -15) || normalY(x, z) < .6 || (sandy && gridH(x, z) < .5) || (venue === 'park' && Math.abs(x - pathX(z)) < 1.3)) continue;
      bush(x, z, rr(.4, .95));
    }
    instanced(sg, folMat, list, false, false);
  }
  // grass tufts and flowers
  if (!pier) {
    const gp = [], gcl = [];
    const base = C(snow ? '#8a7a50' : biome === 'mesa' ? '#8a6a2a' : sandy ? '#7a8030' : '#47701c'), tipc = C(snow ? '#e8dcb0' : biome === 'mesa' ? '#f0cc70' : sandy ? '#d8d478' : '#c8dc58');
    const mid = base.clone().lerp(tipc, .55);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, lean = rr(.15, .7), h = rr(.6, 1.1), w = .065, cx = Math.cos(a), cz = Math.sin(a), qx = cx * rr(0, .2), qz = cz * rr(0, .2);
      const L = [qx - cz * w, 0, qz + cx * w], Rt = [qx + cz * w, 0, qz - cx * w];
      const M = [qx + cx * lean * .35, h * .65, qz + cz * lean * .35], T = [qx + cx * lean, h, qz + cz * lean];
      tri(gp, gcl, L, Rt, M, base, base, mid); tri(gp, gcl, M, [M[0] - cz * w * .5, M[1] - .02, M[2] + cx * w * .5], T, mid, mid, tipc);
    }
    const mat = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .07, 'up');
    const want = snow ? 90 : biome === 'mesa' ? 200 : sandy ? 170 : t.floorKey === 'tasli' ? 300 : 520;
    const list = [];
    for (let i = 0; i < 5000 && list.length < want; i++) {
      const x = rr(-12, 22), z = R() < .7 ? rr(-6, 4.3) : rr(-13, -5);
      if (!dry(x, z, .1) || normalY(x, z) < .7 || fbm(x * .9 + 9, z * .9) < .45) continue;
      const strip = !clearOfStrip(x, z, 0);
      if (strip && t.floorKey !== 'cim') continue;
      let s = rr(.16, .42);
      if (strip) s = rr(.02, .034); else if (z > 1.4) s = Math.min(s, .2);
      list.push({ x, y: gridH(x, z) - .02, z, s, ry: rr(0, 6.3), c: C('#ffffff').lerp(C(R() < .5 ? '#ffe9a0' : '#b8e0a0'), R() * .7) });
    }
    instanced(rawGeo(gp, gcl, true), mat, list, false, true);
    if (!snow && !sandy) {
      const fp = [], fc = [], white = C('#ffffff'), eye = C('#ffb11a');
      tri(fp, fc, [-.04, 0, 0], [.04, 0, 0], [0, 1, 0], C('#4c7a22'));
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * 6.283, b = a + .6, d = a + 1.2;
        tri(fp, fc, [0, 1, 0], [Math.cos(b) * .5, 1.12, -Math.sin(b) * .5], [Math.cos(d) * .34, 1.08, -Math.sin(d) * .34], white);
        tri(fp, fc, [0, 1, 0], [Math.cos(a) * .34, 1.08, -Math.sin(a) * .34], [Math.cos(b) * .5, 1.12, -Math.sin(b) * .5], white);
      }
      tri(fp, fc, [-.17, 1.14, .1], [.17, 1.14, .1], [0, 1.16, -.18], eye);
      const petals = ['#ffffff', '#ffd93a', '#b58cff', '#ff8fb4', '#ff6a4a', '#6fb4ff'].map(C), fl = [];
      const want2 = biome === 'mesa' ? 40 : 190;
      for (let k = 0; k < 500 && fl.length < want2; k++) {
        const x = rr(-9, 19), z = R() < .25 ? rr(2, 3.6) : rr(-9, -2), col = pick(petals);
        for (let i = 0; i < 6 && fl.length < want2; i++) {
          const px = x + rr(-.45, .45), pz = z + rr(-.45, .45);
          if (!dry(px, pz, .2) || normalY(px, pz) < .75 || !clearOfStrip(px, pz, .1)) continue;
          fl.push({ x: px, y: gridH(px, pz) - .02, z: pz, s: pz > 1.4 ? rr(.09, .15) : rr(.16, .28), ry: rr(-.5, .5), rx: rr(.2, .6), c: col });
        }
      }
      instanced(rawGeo(fp, fc, true), sway(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#151208', side: THREE.DoubleSide }), .09, 'up'), fl, false, false);
    }
  }
  // reeds at water edges
  if (lake || hasPond) {
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const x = rr(-.2, .2), z = rr(-.2, .2), h = rr(.6, 1), lean = rr(-.15, .15);
      parts.push(paint(new THREE.CylinderGeometry(.006, .018, h, 3, 1, true).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), q => tint('#4a6a20', '#c4c055', q.y)));
      if (i % 2) parts.push(paint(new THREE.CylinderGeometry(.028, .028, .16, 5).translate(0, h, 0).rotateZ(lean).translate(x, 0, z), () => C('#6b3f1e')));
    }
    const list = [];
    for (let i = 0; i < 600 && list.length < 60; i++) {
      let x, z;
      if (lake) { z = rr(-22, -2.4); x = shoreX + Math.sin(z * .45 + ox) * .7 * sm(2, 6, Math.abs(z)) + rr(-.35, .5); }
      else { const a = rr(0, 6.3), r = pondR + rr(-.2, .3); x = pondX + Math.cos(a) * r / .7; z = pondZ + Math.sin(a) * r; }
      if (z > -2.4 || fbm(x * 1.2, z * 1.2) < .46) continue;
      list.push({ x, z, y: Math.max(gridH(x, z), -.25), s: rr(.6, 1.05), ry: rr(0, 6) });
    }
    instanced(mergeGeometries(parts), sway(new THREE.MeshLambertMaterial({ vertexColors: true }), .06, ''), list, false, false);
  }

  /* ------------------------------------------------ props (merged) */
  const near = [], far = [], glow = [];
  const box = (w, h, d, x, y, z, col, ry = 0, rz = 0, list = near) => {
    const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z);
    const base = C(col); list.push(paint(g, (q, n) => base.clone().multiplyScalar(.85 + noise(q.x * 9, q.y * 9 + q.z * 9) * .3)));
  };
  const cyl = (rt, rb, h, x, y, z, col, seg = 7, list = near) => { const base = C(col); list.push(paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z), () => base)); };
  const fence = (x0, x1, z) => {
    const n = Math.round((x1 - x0) / 1.1); let prev = null;
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n), zz = z + rr(-.08, .08), y = gridH(x, zz);
      if (!dry(x, zz, .1)) { prev = null; continue; }
      box(.13, .95, .13, x, y + .35, zz, '#8a5f38', rr(-.2, .2), rr(-.04, .04));
      if (snow) box(.17, .07, .17, x, y + .85, zz, '#eef3fb');
      if (prev) for (const h of [.38, .66]) {
        const a = prev, dx = x - a.x, dy = y - a.y, len = Math.hypot(dx, dy);
        box(len, .08, .05, (x + a.x) / 2, (y + a.y) / 2 + h, (zz + a.z) / 2, '#b0824e', Math.atan2(a.z - zz, dx), Math.atan2(dy, dx));
      }
      prev = { x, y, z: zz };
    }
  };
  const bench = (x, z, ry) => {
    const g = [], y = gridH(x, z);
    const b = (w, h, d, px, py, pz, col) => g.push(paint(new THREE.BoxGeometry(w, h, d).translate(px, py, pz), () => C(col)));
    for (let i = 0; i < 3; i++) b(1.5, .05, .13, 0, .46, -.15 + i * .15, '#c8813c');
    for (let i = 0; i < 2; i++) b(1.5, .11, .04, 0, .68 + i * .15, -.27 - i * .03, '#c8813c');
    for (const s of [-.65, .65]) { b(.07, .46, .42, s, .23, 0, '#33414a'); b(.07, .5, .06, s, .7, -.26, '#33414a'); }
    for (const q of g) near.push(q.rotateY(ry).translate(x, y - .02, z));
  };
  const lamp = (x, z) => {
    const y = gridH(x, z) - .05;
    cyl(.1, .16, .25, x, y, z, '#24333c'); cyl(.045, .06, 2.7, x, y + .2, z, '#2c3f4a');
    cyl(.2, .14, .08, x, y + 2.9, z, '#24333c'); cyl(.02, .24, .2, x, y + 3.34, z, '#24333c', 8);
    glow.push(new THREE.CylinderGeometry(.17, .12, .36, 8).translate(x, y + 3.16, z));
  };
  if (venue === 'park' && !pier) {
    if (!rough || t.floorKey === 'cim' || t.floorKey === 'patika') {
      for (const [x, z, r] of [[-4.6 + rr(-1, 1), -4.2, .25], [15 + rr(-1, 1), -4.6, -.3]]) if (dry(x, z, .9)) bench(x, z, r);
      if (R() < .6) bench(rr(-1.5, 1), -6, .1);
    }
    if (!rough) for (const [x, z] of [[-3.2 + rr(-1, .5), -5.6], [13 + rr(-.5, 1.5), -5.2], [pathX(-16) + 1.6, -16]]) if (dry(x, z)) lamp(x, z);
    fence(-13, -3.4 + rr(-1, 1), -3.3 - rr(0, .4)); fence(12.6 + rr(0, 1.5), 23, -3.4 - rr(0, .4));
    
  }
  if (venue === 'sahil') {
    // parasols and towels
    const hue = ['#ff5a4a', '#ffb021', '#19a7b8', '#9b5cff', '#ff6fa5'];
    for (let i = 0, got = 0; i < 40 && got < 4; i++) {
      const x = got % 2 ? rr(-7, 0) : rr(11, 19), z = rr(-8.5, -3.6);
      if (!dry(x, z, .6) || pier) continue; got++;
      const y = gridH(x, z), col = C(pick(hue)), tilt = rr(-.18, .18);
      cyl(.025, .03, 1.7, x, y - .05, z, '#e8e0d0');
      let u = new THREE.ConeGeometry(.95, .4, 12, 1, true).toNonIndexed(); u.computeVertexNormals(); u.deleteAttribute('uv');
      const a = new Float32Array(u.attributes.position.count * 3);
      for (let k = 0; k < u.attributes.position.count; k++) (((k / 3) | 0) % 2 ? col : C('#fff6e8')).toArray(a, k * 3);
      u.setAttribute('color', new THREE.BufferAttribute(a, 3));
      near.push(u.rotateZ(tilt).translate(x - Math.sin(tilt) * .2, y + 1.68, z));
      box(.7, .04, 1.3, x + .7, y + .03, z + .1, pick(hue), rr(-.4, .4));
    }
    // lifeguard hut on stilts
    const hx = pier ? -8 : rr(0, 1) < .5 ? rr(-6.5, -3.5) : rr(14, 17), hz = pier ? -8 : rr(-10, -8), hy = pier ? 0 : gridH(hx, hz);
    for (const a of [-.65, .65]) for (const b of [-.5, .5]) box(.1, 2, .1, hx + a, hy + .6, hz + b, '#b98a58', 0, a * -.12);
    box(1.9, .12, 1.5, hx, hy + 1.55, hz, '#d9a86a'); box(1.3, .95, 1, hx, hy + 2.08, hz - .1, '#fff2dc'); box(1.34, .18, 1.04, hx, hy + 2.05, hz - .1, '#e5483b');
    for (const s of [-1, 1]) box(1.05, .09, 1.45, hx + s * .45, hy + 2.82, hz, '#e5483b', 0, -s * .48);
    glow.push(new THREE.PlaneGeometry(.55, .38).translate(hx, hy + 2.32, hz + .41));
    for (let i = 0; i < 5; i++) box(.5, .06, .12, hx + 1.15 + i * .07, hy + 1.35 - i * .3, hz + .3, '#c49258');
    // surf boards stuck in the sand
    for (let i = 0; i < 4; i++) {
      const x = hx + (hx < 5 ? 1.7 : -1.9) + i * .38, z = hz + 1.2, y = pier ? -.1 : gridH(x, z), col = C(pick(hue)), tilt = rr(-.16, .16);
      const g = new THREE.SphereGeometry(1, 10, 14).scale(.17, .85, .04);
      near.push(paint(g, q => (Math.abs(q.x) < .03 || Math.abs(q.y - .2) < .07 ? C('#ffffff') : col.clone())).rotateZ(tilt).translate(x, y + .7, z));
    }
    // boats
    for (let i = 0; i < 3; i++) {
      const x = i === 0 ? rr(-6, 1) : i === 1 ? rr(12, 20) : rr(-22, -10), z = -rr(24, 52), col = C(pick(hue)), s = rr(.9, 1.4);
      const hull = new THREE.CylinderGeometry(.5, .32, 2.6, 8, 1).rotateZ(Math.PI / 2).scale(1, .9, .7);
      const hp = hull.attributes.position; for (let k = 0; k < hp.count; k++) hp.setY(k, hp.getY(k) + Math.pow(Math.abs(hp.getX(k)) / 1.3, 3) * .25);
      hull.computeVertexNormals();
      far.push(paint(hull.scale(s, s, s).translate(x, .12 * s, z), q => (q.y > .25 * s ? C('#fff6e8') : col.clone())));
      cyl(.04, .05, 2.6 * s, x, .3, z, '#d8c6a0', 5, far);
      const sail = rawGeo([x + .08, .9, z, x + 1.35 * s, .95, z, x + .08, 2.7 * s, z, x - .08, 1, z, x - .08, 2.4 * s, z, x - 1 * s, 1.05, z], Array(6).fill(0).flatMap((_, k) => C(k < 3 ? '#fffaf0' : '#ffd9a0').toArray()));
      far.push(sail);
    }
  }
  if (venue === 'buz') {
    // wooden cabin with glowing windows
    const s0 = seed % 2 ? -1 : 1, cx = 4.85 + s0 * rr(10, 11.5), cz = -rr(8.5, 11), cy = gridH(cx, cz) - .15, ry = -s0 * .3;
    const parts = [], gl = [];
    const bx = (w, h, d, x, y, z, col, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); parts.push(paint(g.translate(x, y, z), () => C(col))); };
    for (let i = 0; i < 9; i++) { bx(3.4, .2, 2.5, 0, .12 + i * .22, 0, i % 2 ? '#8a5530' : '#9c6438'); }
    for (const x of [-1.72, 1.72]) for (const z of [-1.27, 1.27]) bx(.18, 2.05, .18, x, 1, z, '#6e4025');
    for (const s of [-1, 1]) { bx(2.35, .16, 3, s * .95, 2.6, 0, '#7a3428', -s * .62); bx(2.4, .2, 3.1, s * .95, 2.77, 0, '#eef3fb', -s * .62); }
    for (let i = 0; i < 5; i++) bx(2.8 - i * .58, .2, 2.4, 0, 2.02 + i * .2, 0, '#9c6438');
    bx(.4, 1.1, .4, 1, 3.05, -.3, '#8c8880'); bx(.52, .14, .52, 1, 3.65, -.3, '#eef3fb'); bx(.6, 1.25, .08, -.2, .65, 1.29, '#4a2c1c');
    for (const x of [-1.15, .9]) { gl.push(new THREE.PlaneGeometry(.62, .62).translate(x, 1.15, 1.262)); bx(.76, .07, .1, x, 1.15, 1.28, '#5a321e'); bx(.07, .76, .1, x, 1.15, 1.28, '#5a321e'); bx(.8, .1, .16, x, .76, 1.3, '#eef3fb'); }
    gl.push(new THREE.PlaneGeometry(.4, .4).translate(0, 2.45, 1.215));
    for (const g of parts) near.push(g.rotateY(ry).translate(cx, cy, cz));
    for (const g of gl) glow.push(g.rotateY(ry).translate(cx, cy, cz));
    // ice blocks and cut ice stacks
    const ice = [];
    const iceBlock = (x, z, s, y) => {
      const g = new THREE.BoxGeometry(s * rr(.9, 1.4), s, s * rr(.8, 1.1), 2, 2, 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i); const k = 1 - (Math.abs(v.x) > s * .3 && Math.abs(v.y) > s * .3 ? .09 : 0) + (noise(v.x * 9 + x, v.y * 9 + v.z * 5) - .5) * .12; p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      g.computeVertexNormals();
      ice.push(paint(g.rotateY(rr(-.6, .6)).translate(x, y ?? gridH(x, z) + s * .4, z), (q, n) => tint('#4aa4d8', '#e6fbff', sm(-.4, 1, n.y + (noise(q.x * 5, q.y * 5 + q.z * 3) - .5)))));
    };
    for (const [x, z, s] of [[-5.4, -3.2, .8], [-6.3, -3.5, .65], [-5.8, -3.3, .5], [15.8, -3.4, .9], [17, -3, .6], [-2.6, -7, .7], [12.6, -8, 1]]) {
      const xx = x + rr(-.6, .6); iceBlock(xx, z, s); if (s === .5) iceBlock(xx, z, .45, gridH(xx, z) + 1);
    }
    for (let i = 0; i < 6; i++) {
      const x = rr(-9, 19), z = rr(-12, -4); if (corridor(x, z, 5)) continue;
      for (let k = 0; k < 3; k++) { const h = rr(.5, 1.5); ice.push(paint(new THREE.ConeGeometry(h * .2, h, 5).rotateZ(rr(-.35, .35)).translate(x + rr(-.4, .4), gridH(x, z) + h * .4, z + rr(-.3, .3)), (q, n) => tint('#3f8fd0', '#dff8ff', sm(-.5, .9, n.x * -.6 + n.z * .5)))); }
    }
    add(new THREE.Mesh(mergeGeometries(ice), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .14, metalness: .05, emissive: '#12384c' })), true, true);
    // snowman for scale and charm
    const sx = 4.85 - s0 * rr(8.6, 10), sz = -4.4, sy = gridH(sx, sz);
    for (const [r, h] of [[.42, .32], [.3, .86], [.2, 1.27]]) near.push(paint(new THREE.IcosahedronGeometry(r, 2).translate(sx, sy + h, sz), (q, n) => SNOWSH.clone().lerp(WHITE, sm(-.3, .7, n.y))));
    near.push(paint(new THREE.ConeGeometry(.04, .24, 6).rotateX(Math.PI / 2).translate(sx, sy + 1.27, sz + .28), () => C('#ff8a1e')));
    cyl(.22, .22, .04, sx, sy + 1.42, sz, '#2b3048'); cyl(.14, .14, .22, sx, sy + 1.44, sz, '#2b3048'); cyl(.23, .25, .09, sx, sy + 1.02, sz, '#d8362c', 10);
    for (const s of [-1, 1]) box(.5, .035, .035, sx + s * .45, sy + 1.02, sz, '#5a3a22', 0, s * .5);
  }
  const propMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mg = l => mergeGeometries(l.map(g => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }));
  if (near.length) add(new THREE.Mesh(mg(near), propMat), true, true);
  if (far.length) add(new THREE.Mesh(mg(far), propMat));
  if (glow.length) add(new THREE.Mesh(mg(glow), new THREE.MeshLambertMaterial({ color: '#4a3a30', emissive: '#ffb54a', emissiveIntensity: night ? 1.8 : t.time === 'sunset' ? 1.1 : .45, side: THREE.DoubleSide })));

  /* ------------------------------------------------ play surface */
  {
    const slab = !rough && !pier && venue !== 'buz' && !(sea && /kum|sahil|plaj/.test(t.floorKey || ''));
    const x0 = long ? -30 : -5.2, x1 = pier ? 17 : Math.min(long ? 40 : 15.8, shoreX - .12);
    const z0 = slab ? -3 : -1.75, z1 = slab ? 2.2 : 1.75;
    const TW = 1024, TH = 256, W = x1 - x0, D = z1 - z0;
    const X = x => (x - x0) / W * TW, Z = z => (z - z0) / D * TH;
    const tr = rng(seed + 99), tv = (a, b) => a + (b - a) * tr();
    const shade = (hex, k, a = 1) => { const c = C(hex).multiplyScalar(k).getStyle(); return a < 1 ? c.replace('rgb(', 'rgba(').replace(')', `,${a})`) : c; };
    const tex = canvasTex(TW, TH, g => {
      const dot = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, tv(-.3, .3), 0, 7); g.fill(); };
      const speck = (n, ks, r0, r1, a = 1, col = floor.floor) => { for (let i = 0; i < n; i++) dot(tv(0, TW), tv(0, TH), tv(r0, r1), tv(r0, r1), shade(col, pickR(ks), a)); };
      const pickR = a => a[(tr() * a.length) | 0];
      g.fillStyle = floor.floor; g.fillRect(0, 0, TW, TH);
      if (slab) {
        speck(2600, [.85, 1.12], 1, 3, .5);
        g.fillStyle = floor.dark; g.fillRect(0, 0, TW, TH); g.fillStyle = floor.floor; g.fillRect(X(-4.6), Z(-2.6), X(15.3) - X(-4.6), Z(1.9) - Z(-2.6));
        g.fillStyle = floor.dark; g.fillRect(X(4.7), Z(-1.9), X(15) - X(4.7), Z(1.45) - Z(-1.9));
        speck(3000, [.8, 1.2], 1, 2.5, .25);
        g.strokeStyle = floor.line; g.lineWidth = 6;
        g.strokeRect(X(-4.4), Z(-2.4), X(15.1) - X(-4.4), Z(1.7) - Z(-2.4));
        g.strokeRect(X(4.7), Z(-1.9), X(15) - X(4.7), Z(1.45) - Z(-1.9));
        g.beginPath(); g.ellipse(X(4.7), Z(-.22), 1.4 / W * TW, 1.67 / D * TH, 0, 0, 7); g.stroke();
        g.beginPath(); g.ellipse(X(12.6), Z(-.22), X(12.6) - X(1.8), 2.1 / D * TH, 0, Math.PI * .5, Math.PI * 1.5); g.stroke();
        g.beginPath(); g.moveTo(X(-.6), Z(-2.4)); g.lineTo(X(-.6), Z(1.7)); g.stroke();
      } else if (venue === 'buz' && !rough) {
        const gr = g.createLinearGradient(0, 0, TW, TH); gr.addColorStop(0, '#8fc4e6'); gr.addColorStop(.5, '#cdeafa'); gr.addColorStop(1, '#8abce0');
        g.fillStyle = gr; g.fillRect(0, 0, TW, TH); g.fillStyle = shade(floor.dark, 1, .6); g.fillRect(X(4.7), Z(-1.4), X(15) - X(4.7), Z(1.4) - Z(-1.4));
        g.strokeStyle = floor.line; g.lineWidth = 6; g.beginPath(); g.ellipse(X(4.7), Z(0), 1.4 / W * TW, 1.2 / D * TH, 0, 0, 7); g.moveTo(X(-.6), Z(-1.4)); g.lineTo(X(-.6), Z(1.4)); g.stroke();
        for (let i = 0; i < 120; i++) { let x = tv(0, TW), y = tv(0, TH); g.strokeStyle = `rgba(255,255,255,${tv(.2, .8)})`; g.lineWidth = tv(.6, 2); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += tv(-40, 40); y += tv(-14, 14); g.lineTo(x, y); } g.stroke(); }
        g.strokeStyle = floor.line; g.lineWidth = 6; g.strokeRect(X(4.7), Z(-1.4), X(15) - X(4.7), Z(1.4) - Z(-1.4));
        g.beginPath(); g.moveTo(0, Z(-1.4)); g.lineTo(TW, Z(-1.4)); g.moveTo(0, Z(1.4)); g.lineTo(TW, Z(1.4)); g.stroke();
      } else if (t.floorKey === 'cim') {
        for (let i = 0; i < 14; i++) if (i % 2) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(i * TW / 14, 0, TW / 14, TH); }
        for (let i = 0; i < 6000; i++) { const x = tv(0, TW), y = tv(0, TH); g.strokeStyle = shade(floor.floor, pickR([.6, .8, 1.25, 1.45])); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + tv(-4, 4), y - tv(5, 13)); g.stroke(); }
        speck(14, [1], 14, 34, .5, '#a58352');
      } else if (t.floorKey === 'toprak') {
        speck(130, [.82, 1.15], 14, 50, .35); speck(2600, [.6, .8, 1.3], 1, 3.5);
        g.lineWidth = 2; for (let i = 0; i < 70; i++) { let x = tv(0, TW), y = tv(0, TH); g.strokeStyle = shade(floor.dark, .6, .7); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += tv(-22, 22); y += tv(-12, 12); g.lineTo(x, y); } g.stroke(); }
      } else if (t.floorKey === 'tasli') {
        speck(1500, [.7, 1.2], 2, 6);
        for (let i = 0; i < 420; i++) { const x = tv(0, TW), y = tv(0, TH), r = tv(5, 17); dot(x + 3, y + 4, r, r * .8, 'rgba(20,14,10,.45)'); dot(x, y, r, r * .8, shade(pickR([floor.floor, floor.dark, '#9a948a']), pickR([.9, 1.15]))); dot(x - r * .25, y - r * .28, r * .5, r * .35, 'rgba(255,245,225,.28)'); }
      } else if (t.floorKey === 'patika') {
        for (let i = 0; i < 4200; i++) { const x = tv(0, TW), y = tv(0, TH), r = tv(1.5, 5); dot(x + 1.5, y + 2, r, r * .8, 'rgba(30,20,10,.4)'); dot(x, y, r, r * .8, shade(pickR([floor.floor, floor.floor, floor.dark, '#d8cdb8']), pickR([.85, 1, 1.2]))); }
      } else if (t.floorKey === 'yol') {
        speck(5000, [.7, 1.3], .8, 2.4, .7); speck(40, [.75, 1.1], 16, 46, .5, floor.dark);
        g.fillStyle = shade(floor.line, 1, .85); for (let x = 10; x < TW; x += 120) g.fillRect(x, Z(-.62) - 4, 60, 8);
        g.fillStyle = shade(floor.line, 1, .6); g.fillRect(0, Z(-1.5), TW, 6); g.fillRect(0, Z(1.4), TW, 6);
        for (let i = 0; i < 46; i++) { let x = tv(0, TW), y = tv(0, TH); g.strokeStyle = 'rgba(16,14,16,.75)'; g.lineWidth = tv(1.2, 3); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += tv(-18, 18); y += tv(-14, 14); g.lineTo(x, y); } g.stroke(); }
      } else {
        speck(3500, [.85, 1.12], 1, 3); for (let i = 0; i < 60; i++) { const y = tv(0, TH); g.strokeStyle = 'rgba(140,100,50,.18)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= TW; x += 40) g.lineTo(x, y + Math.sin(x * .03 + i) * 3); g.stroke(); }
        g.strokeStyle = floor.line; g.lineWidth = 7; g.strokeRect(X(4.7), Z(-1.35), X(15) - X(4.7), Z(1.35) - Z(-1.35));
      }
      if (snow && venue !== 'buz') speck(260, [1], 5, 26, .6, '#eef3fb');
      if (!slab && !pier) { // soft ragged border
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 520; i++) {
          const e = i % 2, side = tr() < .08;
          const x = side && !long ? (tr() < .5 ? 0 : TW) : tv(0, TW), y = side && !long ? tv(0, TH) : e ? tv(-6, 8) : TH - tv(-6, 8), r = tv(6, side ? 34 : 22);
          const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, '#000'); rg.addColorStop(.6, 'rgba(0,0,0,.85)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
    }, false, true);
    if (pier) {
      const planks = [], base = C(floor.floor);
      for (let x = -9; x < 17.2; x += .42) {
        const k = .82 + R() * .36;
        planks.push(paint(new THREE.BoxGeometry(.385, .1, 4.4).translate(x, -.05 - R() * .006, -.35), (q, n) => base.clone().multiplyScalar(k * (.85 + noise(q.x * 23, q.z * 1.6) * .3) * (n.y > .5 ? 1 : .6))));
      }
      for (let x = -9; x < 17.2; x += 2.6) for (const z of [1.75, -2.45]) {
        planks.push(paint(new THREE.CylinderGeometry(.14, .16, 1.7, 8).translate(x, -.93, z), q => (q.y < -.2 ? C('#3c4a30') : C('#6a4a30'))));
        if (z < 0) { planks.push(paint(new THREE.CylinderGeometry(.09, .1, .85, 8).translate(x, .35, z), () => C('#8a6238'))); if (x < 14) planks.push(paint(new THREE.BoxGeometry(2.6, .06, .06).translate(x + 1.3, .68, z), () => C('#d8c090'))); }
      }
      for (const z of [1.78, -2.45]) planks.push(paint(new THREE.BoxGeometry(26.4, .16, .1).translate(4.1, -.14, z), () => C('#5a3c26')));
      add(new THREE.Mesh(mg(planks), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })), true, true);
    } else {
      if (long) { tex.wrapS = THREE.ClampToEdgeWrapping; }
      const m = new THREE.MeshStandardMaterial({ map: tex, transparent: !slab, depthWrite: slab, roughness: venue === 'buz' && !rough ? .16 : slab ? .78 : .95, metalness: venue === 'buz' && !rough ? .1 : 0, emissive: venue === 'buz' && !rough ? '#10304a' : '#000000', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const g = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, .006, (z0 + z1) / 2);
      add(new THREE.Mesh(g, m), false, true);
      if (slab) { // raised concrete rim
        const rim = [], col = C('#b9b2a4');
        const b = (w, d, x, z) => rim.push(paint(new THREE.BoxGeometry(w, .16, d).translate(x, -.076, z), (q, n) => col.clone().multiplyScalar(n.y > .5 ? 1 : .65)));
        b(W + .3, .15, (x0 + x1) / 2, z1 + .075); b(W + .3, .15, (x0 + x1) / 2, z0 - .075); b(.15, D, x0 - .075, (z0 + z1) / 2); b(.15, D, x1 + .075, (z0 + z1) / 2);
        add(new THREE.Mesh(mergeGeometries(rim), new THREE.MeshLambertMaterial({ vertexColors: true })), false, true);
      }
    }
  }

  /* ------------------------------------------------ water */
  if (lake || sea || hasPond) {
    let g;
    if (lake || sea) {
      const wx = axis([[-110, -40, 10], [-40, 60, 2], [60, 130, 10]]), wz = axis([[-170, -60, 10], [-60, -20, 4], [-20, 18, 1]]);
      const p = [], id = [];
      for (const z of wz) for (const x of wx) p.push(x, -.06, z);
      for (let j = 0; j < wz.length - 1; j++) for (let i = 0; i < wx.length - 1; i++) {
        const a = j * wx.length + i, mx = (wx[i] + wx[i + 1]) / 2, mz = (wz[j] + wz[j + 1]) / 2;
        const e = Math.max(wx[i + 1] - wx[i], wz[j + 1] - wz[j]);
        if (wet(mx, mz) < -e - 1) continue;
        id.push(a, a + wx.length, a + 1, a + 1, a + wx.length, a + wx.length + 1);
      }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
    } else {
      g = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale((pondR + 1) / .7, 1, pondR + 1).translate(pondX, -.14, pondZ);
      g.deleteAttribute('uv');
    }
    g.computeVertexNormals();
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const shallow = C(sea ? '#35d0c4' : '#3fb6a8'), deep = C(sea ? '#0b6fb0' : '#17628a'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = hasPond && !lake && !sea ? -pondD(x, z) * 2 : wet(x, z);
      c.copy(shallow).lerp(deep, sm(.2, 7, d)).toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const sky = C(night ? '#3a4a86' : t.time === 'sunset' ? '#ffa27a' : '#bfe4f8');
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: .05, emissive: C(night ? '#050b20' : '#06222c') });
    mat.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uSky = { value: sky };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT; uniform vec3 uSky; varying vec3 vWp;
        float wv(vec2 p){ return sin(p.x*2.1+p.y*.9+uT*1.3)*.35 + sin(p.y*3.3-p.x*1.2-uT*1.7)*.35 + sin(p.y*1.3+p.x*.4+uT)*.5 + sin(p.x*5.3+p.y*4.1+uT*2.3)*.14; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float w = wv(vWp.xz), fres = smoothstep(8., 60., -vWp.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSky*.75, fres*.55 + smoothstep(.55,1.1,w)*.55);
        diffuseColor.rgb *= 1. - smoothstep(.2,1.1,-w)*.22;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e=.12; vec3 n = vec3(wv(vWp.xz)-wv(vWp.xz+vec2(e,0.)), 2.2, wv(vWp.xz)-wv(vWp.xz+vec2(0.,e))); normal = normalize((viewMatrix*vec4(normalize(n),0.)).xyz); }`);
    };
    mat.customProgramCacheKey = () => 'dogawater';
    add(new THREE.Mesh(g, mat), false, true);
  }
  let foam = null;
  if (lake || sea) {
    const p = [], col = [], id = [];
    const strip = (pts, nx0, nz0) => {
      const start = p.length / 3;
      pts.forEach(([x, z], i) => {
        const w = .07 + noise(i * .7, 3) * .16;
        p.push(x - nx0 * .1, -.04, z - nz0 * .1, x + nx0 * w, -.042, z + nz0 * w);
        col.push(1, 1, 1, .95, .98, 1);
      });
      for (let i = 0; i < pts.length - 1; i++) { const a = start + i * 2; if (noise(i * .43, 9) > .28) id.push(a, a + 1, a + 2, a + 2, a + 1, a + 3, a, a + 2, a + 1, a + 2, a + 3, a + 1); }
    };
    const shoreAt = z => shoreX + (Math.abs(z) > 2 ? Math.sin(z * .45 + ox) * .7 * sm(2, 6, Math.abs(z)) : 0);
    if (lake) { const pts = []; for (let z = sea ? -13 : -55; z <= 14; z += .45) pts.push([shoreAt(z) + .05, z]); strip(pts, 1, 0); strip(pts.map(([x, z], i) => [x + .8 + noise(i * .3, 1) * .5, z]), .45, 0); }
    if (sea && !pier) { const pts = []; for (let x = -55; x <= Math.min(65, shoreX); x += .7) pts.push([x, coast(x) - .15]); strip(pts, 0, -1); strip(pts.map(([x, z], i) => [x, z - 1.8 - noise(i * .2, 5)]), 0, -.7); }
    if (pier) for (let x = -9; x < 17.2; x += 2.6) for (const z of [1.75, -2.45]) { const pts = []; for (let a = 0; a <= 8; a++) pts.push([x + Math.cos(a / 8 * 6.283) * .25, z + Math.sin(a / 8 * 6.283) * .25]); strip(pts, .3, .3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    foam = add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: night ? '#26305a' : '#6a7c80', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide })), false, false);
  }

  /* ------------------------------------------------ distant ranges and clouds */
  {
    const peaky = biome === 'alp' ? 1.45 : biome === 'mesa' ? .8 : biome === 'cliffs' ? 1 : biome === 'sahil' ? .4 : .62;
    const parts = [];
    const range = (z, depth, base, amp, segX, col, hz) => {
      const g = new THREE.PlaneGeometry(520 + -z, depth, segX, 6).rotateX(-Math.PI / 2).translate(5, 0, z);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), zz = p.getZ(i), across = 1 - Math.abs(zz - z) / (depth / 2);
        const open = lerp(.35, 1, sm(10, 70, Math.abs(x - 5)));
        let h = ridged(x * .022 + ox, hz + zz * .03, 4); h = Math.pow(h, 1.8) * amp * (.4 + open * .8);
        if (biome === 'mesa') h = lerp(h, Math.round(h / 6) * 6, .85);
        if (biome === 'hills' || biome === 'forest') h = lerp(h, fbm(x * .03 + ox, hz) * amp * .9, .6);
        p.setY(i, base - 1 + h * sm(0, .75, across) + (noise(x * .25, zz * .25) - .5) * 1.6 * sm(0, .3, across));
      }
      const ng = g.toNonIndexed(); ng.computeVertexNormals();
      const lo = C(col[1]).multiplyScalar(.62), hi = C(col[0]).multiplyScalar(.72);
      parts.push(paint(ng, (q, n) => {
        const k = (q.y - base) / amp;
        const c = lo.clone().lerp(hi, sm(.12, .45, k + (noise(q.x * .1, q.z * .1) - .5) * .25));
        if (sea) c.lerp(C('#d8c090'), sm(1.5, .2, q.y));
        const sl = snow ? .12 : biome === 'alp' ? .42 : 9;
        c.lerp(C('#e6eefc'), sm(sl - .04, sl + .06, k + (n.y - .7) * .35 + (noise(q.x * .15, q.y * .4) - .5) * .3));
        return c;
      }));
    };
    range(-134, 40, 0, 19 * peaky, 110, P.far.slice().reverse(), 3.7);
    range(-200, 60, 0, 48 * peaky, 90, P.far, 9.2);
    add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: night ? '#04081a' : '#0c141c' })));
  }
  let clouds = null;
  {
    const tex = canvasTex(1024, 256, g => {
      for (let k = 0; k < 4; k++) {
        for (let i = 0; i < 46; i++) {
          const u = R(), hump = Math.sin(u * 3.14), x = k * 256 + 46 + u * 164, r = rr(10, 16) + hump * rr(6, 26), y = 180 - R() * hump * 74;
          const gr = g.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r);
          gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(236,238,250,.7)'); gr.addColorStop(1, 'rgba(210,218,245,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        }
      }
      g.globalCompositeOperation = 'destination-out';
      const f = g.createLinearGradient(0, 168, 0, 212); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, 168, 1024, 88);
    }, false, true);
    const geos = [];
    for (let i = 0; i < 7; i++) {
      const w = rr(60, 120), g = new THREE.PlaneGeometry(w, w * .5), uv = g.attributes.uv, k = i % 4;
      for (let q = 0; q < 4; q++) uv.setX(q, (k + uv.getX(q)) / 4);
      geos.push(g.translate(-200 + i * 66 + rr(-25, 25), rr(40, 95), -300 - i));
    }
    clouds = add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ color: '#000000', emissive: night ? '#2c3668' : t.time === 'sunset' ? '#ffb496' : '#ffffff', map: tex, emissiveMap: tex, transparent: true, depthWrite: false, fog: false, opacity: night ? .55 : .92 })));
    clouds.renderOrder = -1;
  }

  function update(dt, tm) {
    time.value = tm;
    if (clouds) clouds.position.x = Math.sin(tm * .012) * 30;
    if (foam) { foam.material.opacity = .7 + Math.sin(tm * 1.7) * .18; foam.position.y = Math.sin(tm * 1.7) * .006; }
  }
  update(0, 0);
  return { group, update, info: { biome, venue } };
}
