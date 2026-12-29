// Shared maths, terrain shape, baked textures, GLSL chunks and mesh helpers.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const SIZE = 640, N = 512, A0 = Math.PI / 2; // A0: the direction of the main beach
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

let seed = 20261224;
export const reseed = (n) => { seed = n; };
export const rnd = (a = 1, b) => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const pick = (a) => a[Math.floor(rnd(a.length))];

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
export function vnoise(x, y, per = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = per ? (a, b) => hash(mod(a, per), mod(b, per)) : hash;
  return lerp(lerp(h(ix, iy), h(ix + 1, iy), u), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), u), v);
}
export function fbm(x, y, o = 4) {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; }
  return s / n;
}

// ---- Island shape -------------------------------------------------------
export const coastR = (a) => 95 + 10 * Math.sin(2 * a + .6) + 6 * Math.sin(3 * a + 2) + 3 * Math.sin(7 * a);
export const seaward = (x, z) => Math.hypot(x, z) - coastR(Math.atan2(z, x)); // metres out from the waterline
export const at = (a, s) => { const r = coastR(a) + s; return [Math.cos(a) * r, Math.sin(a) * r]; };
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function mainland(x, z) {
  const a = Math.atan2(z, x), s = Math.hypot(x, z) - coastR(a);
  if (s > 0) {
    let h = -20 * (1 - Math.exp(-s / 220)) + (fbm(x * .04, z * .04, 3) - .5) * 1.6 * sm(10, 60, s);
    const m = sm(1.35, .9, angDiff(a, A0)) * sm(40, 58, s) * sm(180, 130, s);
    if (m > 0) h = Math.min(h + m * Math.max(0, fbm(x * .06 + 40, z * .06, 4) - .47) * 22, Math.max(h, -1.7));
    return h;
  }
  const d = -s;
  return 1.9 * (1 - Math.exp(-d / 18))
    + sm(12, 28, d) * fbm(x * .07, z * .07, 3) * 1.3
    + sm(24, 88, d) * (11 + fbm(x * .035 + 9, z * .035, 4) * 7);
}

// A small islet off the beach, joined by a sandbar you can wade across, and a level clearing for the hot spring
const place = (a, s) => { const [x, z] = at(a, s); return { a, x, z }; };
export const ISLE = { ...place(A0 - .85, 62), r: 19 }, SPRING = place(A0 + .58, -34), HUT = place(A0 + .36, -13);
SPRING.y = mainland(SPRING.x, SPRING.z);
// The sea grotto: a hollow rock off the quiet side, with a deeper bowl inside. The waves lie down around it
export const GROTTO = { ...place(A0 + 2.25, 33), depth: -4.4 };
// The blue hole: straight out from the water slide, a round shaft in the reef flat
export const HOLE = { ...place(A0 + 1.3, 80), r: 12, depth: -30 };
// The old schooner, on deep sand off the lighthouse, and the fruit grove on the west slope
export const SHIP = { x: 214, z: -6, ry: 1.45 }, GROVE = { x: -46, z: -3 };
// The mangrove lagoon, between the waterfall stream and the kite beach: still, knee-deep water (see mangrove.js)
export const LAGOON = place(A0 - 2.0, 15);
const calmAt = (x, z) => (.1 + .9 * sm(5, 15, Math.hypot(x - GROTTO.x, z - GROTTO.z))) * (.08 + .92 * sm(17, 29, Math.hypot(x - LAGOON.x, z - LAGOON.z)));
// The water slide on the east beach. Local x points out to sea, z along the shore; run: where the open flume goes after the tower
export const SLIDE = { ...place(A0 + 1.25, -9), run: [[0, -5.2], [6, -6.6], [11, -3.4], [15, 2.4], [20, 5.2], [26, 1.2], [31, -1.4], [35.5, -1.8]] };
SLIDE.w = (x, z) => { const c = Math.cos(SLIDE.a), s = Math.sin(SLIDE.a); return [SLIDE.x + c * x - s * z, SLIDE.z + s * x + c * z]; };
// ---- The waterfall on the quiet west side ----
// Local frame: u points inland (up the hill), v across. A terrace with a stream ends in a cliff; the water falls into a pool,
// and a second stream winds from the pool down to the sea. Fresh water has its own level, so you can swim in the pool.
export const FALLS = place(A0 - 1.55, -44);
{ const c = Math.cos(FALLS.a), s = Math.sin(FALLS.a); Object.assign(FALLS, { nx: -c, nz: -s, tx: -s, tz: c }); }
FALLS.w = (u, v) => [FALLS.x + FALLS.nx * u + FALLS.tx * v, FALLS.z + FALLS.nz * u + FALLS.tz * v];
FALLS.uv = (x, z) => { const dx = x - FALLS.x, dz = z - FALLS.z; return [dx * FALLS.nx + dz * FALLS.nz, dx * FALLS.tx + dz * FALLS.tz]; };
FALLS.pl = Math.round((mainland(FALLS.x, FALLS.z) - .7) * 10) / 10; // the pool's surface
FALLS.top = FALLS.pl + 6.6; // the lip the water pours over
FALLS.lip = 4.3; // how far out (u) the lip rock reaches
const poolR = (u, v) => { const du = (u + .8) / 3.9, dv = v / 5.4, q = Math.atan2(dv, du); return Math.hypot(du, dv) / (1 + .06 * Math.sin(3 * q + 1) + .04 * Math.sin(5 * q + 2)); };
FALLS.poolR = poolR;
function fallsBase(x, z, h) {
  const [u, v] = FALLS.uv(x, z); if (u < -24 || u > 40 || Math.abs(v) > 30) return h;
  const PL = FALLS.pl, TOP = FALLS.top, rg = Math.hypot((u + 1) * .85, v);
  // a level glade round the pool, a little bumpy further out
  h = lerp(h, PL + .45 + (fbm(x * .13, z * .13, 3) - .5) * .5 * sm(6, 10, rg) + Math.max(0, rg - 8.5) * .12, sm(15, 8.5, rg));
  // the terrace behind the cliff, sticking out of the hill like a spur
  const T = TOP + .35 + Math.max(0, u - 7.5) * .1 + (fbm(x * .11 + 7, z * .11, 3) - .5) * .8 * sm(8.5, 12, u);
  h = lerp(h, Math.max(h, T), sm(12, 7.5, Math.abs(v)) * sm(6.3, 7.5, u) * sm(30, 18, u)); // the rocks in front of it are the real cliff face
  // the pool, deepest under the falling water
  const rp = poolR(u, v); if (rp < 1.4) h = lerp(PL - .25 - 2.1 * Math.pow(Math.max(0, 1 - rp * rp), .7), h, sm(.98, 1.32, rp));
  return h;
}
const isleD = (x, z) => { const dx = x - ISLE.x, dz = z - ISLE.z, q = Math.atan2(dz, dx); return Math.hypot(dx, dz) - ISLE.r * (1 + .07 * Math.sin(3 * q + 1) + .04 * Math.sin(5 * q)); };
const B0 = at(ISLE.a, -1), BX = ISLE.x - B0[0], BZ = ISLE.z - B0[1], BL = Math.hypot(BX, BZ);
function heightFn(x, z) {
  let h = mainland(x, z); const d = isleD(x, z);
  if (d < 90) h = Math.max(h, d > 0 ? -20 * (1 - Math.exp(-d / 55)) : 1.7 * (1 - Math.exp(d / 6)) + sm(4, 16, -d) * (1 + fbm(x * .1, z * .1, 3) * .6));
  const u = ((x - B0[0]) * BX + (z - B0[1]) * BZ) / BL / BL, w = ((x - B0[0]) * BZ - (z - B0[1]) * BX) / BL + 1.6 * Math.sin(u * Math.PI * 2);
  if (u > 0 && u < 1) h = Math.max(h, -.3 - .22 * Math.sin(Math.PI * u) - (w / 6.5) ** 2 * 1.2);
  h = fallsBase(x, z, h);
  { const gx = x - GROTTO.x, gz = z - GROTTO.z, f = clamp((gx * Math.cos(GROTTO.a) + gz * Math.sin(GROTTO.a)) / 14); h = lerp(h, Math.min(h, GROTTO.depth), sm(7.5, 4, Math.hypot(gx - Math.cos(GROTTO.a) * 14 * f, gz - Math.sin(GROTTO.a) * 14 * f) * (1 + f * .5))); } // with a channel out to sea
  { const d = Math.hypot(x - HOLE.x, z - HOLE.z); if (d < 17) h = lerp(h, HOLE.depth + (fbm(x * .16, z * .16, 3) - .5) * 1.3, sm(15.4, 13.6, d)); }
  return lerp(h, SPRING.y, sm(10, 5.5, Math.hypot(x - SPRING.x, z - SPRING.z)));
}
function shoreFn(x, z) { // smooth union of both coastlines
  const s = seaward(x, z), i = isleD(x, z), d = i < 0 ? i * 1.9 : i, k = clamp(.5 + .5 * (d - s) / 10); return lerp(d, s, k) - 10 * k * (1 - k);
}

// The two streams, sampled every half metre: where they run, how high the water is, and how wide they are
function stream(cp, upper) {
  const curve = new THREE.CatmullRomCurve3(cp.map(([u, v]) => { const [x, z] = FALLS.w(u, v); return new THREE.Vector3(x, 0, z); }), false, 'centripetal');
  const n = Math.round(curve.getLength() / .5), pts = curve.getSpacedPoints(n), S = { x: [], z: [], wl: [], hw: [] };
  let wl = upper ? 1e9 : FALLS.pl - .02;
  pts.forEach((p, i) => {
    const f = i / n, base = heightFn(p.x, p.z);
    wl = upper ? Math.max(FALLS.top + .08, Math.min(wl, base - .3)) : Math.min(wl, base - .45);
    S.x.push(p.x); S.z.push(p.z); S.wl.push(wl); S.hw.push(upper ? lerp(.55, .8, f) : lerp(1.0, 1.65, f));
  });
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; S.x.forEach((x, i) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, S.z[i]); z1 = Math.max(z1, S.z[i]); });
  S.box = [x0 - 5, x1 + 5, z0 - 5, z1 + 5]; S.n = pts.length; S.upper = upper; return S;
}
FALLS.low = stream([[-5, 0], [-8.5, 1.6], [-12.5, 3.6], [-17, 2.8], [-21, -.4], [-25.5, -2.8], [-30, -2.2], [-34.5, .6], [-39, 2.4], [-43.5, 2], [-47.5, 1.2]], false);
FALLS.up = stream([[19, 1.5], [16.5, -.6], [13, .9], [10, -.3], [7.8, 0], [FALLS.lip + .2, 0]], true);
// The tube run: a stream made for floating, winding from a spring near the hilltop down the north slope to the sea.
// It widens into three quiet pools. wl never rises, and stays below both banks so the water sits in its bed
export const RUN = (() => {
  const curve = new THREE.CatmullRomCurve3([[-26.5, -21], [-28, -27], [-28.6, -33], [-26.6, -39], [-21.5, -43], [-16.2, -46.2], [-14, -50.4], [-16.2, -55], [-21.6, -55.7], [-28.5, -56.6], [-33.8, -60.5], [-33.8, -65.6], [-31.2, -70.8], [-28.2, -76.5], [-29, -83], [-28.4, -90], [-29.2, -99]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const len = curve.getLength(), n = Math.round(len / .5), pts = curve.getSpacedPoints(n), S = { x: [], z: [], wl: [], hw: [], len, n: pts.length, upper: false, deep: .55 }, POOL = [[.035, 2.7], [.43, 2.7], [.645, 2.9]];
  pts.forEach((p, i) => { const f = i / n; S.x.push(p.x); S.z.push(p.z); let hw = lerp(1.45, 1.7, f); for (const [c, w] of POOL) hw = lerp(hw, w, sm(5.2, 1.6, Math.abs(f - c) * len)); S.hw.push(hw); });
  const low = S.x.map((x, i) => { const a = Math.max(i - 1, 0), b = Math.min(i + 1, n), dx = S.x[b] - S.x[a], dz = S.z[b] - S.z[a], l = Math.hypot(dx, dz), w = S.hw[i] + .8; return Math.min(...[-1, -.5, 0, .5, 1].map((k) => heightFn(x - dz / l * w * k, S.z[i] + dx / l * w * k))) - .16; });
  const settle = () => { for (let i = 1; i <= n; i++) S.wl[i] = Math.min(S.wl[i], S.wl[i - 1]); };
  S.wl = low.slice(); settle(); for (let k = 0; k < 6; k++) S.wl = S.wl.map((v, i, a) => Math.min(low[i], (a[Math.max(0, i - 1)] + v * 2 + a[Math.min(n, i + 1)]) / 4)); settle();
  for (const [c] of POOL) { const m = Math.round(c * n), e = Math.min(n, m + 6), v = S.wl[e]; for (let i = c < .1 ? 0 : m - 6; i <= e; i++) S.wl[i] = v; } settle(); // pools lie flat
  for (let k = 0; k < 5; k++) S.wl = S.wl.map((v, i, a) => Math.min(v + .02, (a[Math.max(0, i - 1)] + v * 2 + a[Math.min(n, i + 1)]) / 4)); settle(); // and pour over a rounded lip
  S.box = [Math.min(...S.x) - 6, Math.max(...S.x) + 6, Math.min(...S.z) - 6, Math.max(...S.z) + 6]; S.pools = POOL.map(([c]) => Math.round(c * n));
  S.near = (x, z, pad = 0) => { const q = nearest(S, x, z); return !!q && q.w < q.hw + pad; };
  return S;
})();
// Nearest point of a stream: distance from its middle, water level and half width there
var near = { w: 0, wl: 0, hw: 0, i: 0, f: 0 };
function nearest(S, x, z) {
  const b = S.box; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return null;
  let best = 1e9, bi = 0, bf = 0;
  for (let i = 0; i < S.n - 1; i++) {
    const ax = S.x[i], az = S.z[i], dx = S.x[i + 1] - ax, dz = S.z[i + 1] - az, l2 = dx * dx + dz * dz, f = clamp(((x - ax) * dx + (z - az) * dz) / l2);
    const d = (ax + dx * f - x) ** 2 + (az + dz * f - z) ** 2; if (d < best) { best = d; bi = i; bf = f; }
  }
  near.w = Math.sqrt(best); near.i = bi; near.f = bf; near.wl = lerp(S.wl[bi], S.wl[bi + 1], bf); near.hw = lerp(S.hw[bi], S.hw[bi + 1], bf); return near;
}
FALLS.nearest = nearest;
function carve(x, z, h) {
  for (const S of [FALLS.low, FALLS.up, RUN]) {
    const q = nearest(S, x, z); if (!q || q.w > q.hw + 3) continue;
    const dep = S.deep || (S.upper ? .26 : .4), t = q.w < q.hw ? q.wl - dep * (1 - (q.w / q.hw) ** 2) - .04 : q.wl - .04 + (q.w - q.hw) * .8;
    h = Math.min(h, t);
  }
  return h;
}
// Where fresh water is, how high its surface stands (or -1e9): for swimming, wading and the sound
// The splash pools at the foot of the slides, filled in by splash.js: {x, z, r: inside, R: outside, y: the water}
export const pools = [];
// Walk round a pool, not through it
export function skirt(o, pad = .15) {
  for (const p of pools) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || .01, m = p.R + pad; if (d < m) { o.x = p.x + dx / d * m - dz / d * .012; o.z = p.z + dz / d * m + dx / d * .012; return true; } }
  return false;
}
export function freshAt(x, z) {
  for (const p of pools) if (Math.hypot(p.x - x, p.z - z) < p.r) return p.y;
  { const q = nearest(RUN, x, z); if (q && q.w < q.hw + .4 && q.wl > .1) return q.wl; }
  const [u, v] = FALLS.uv(x, z); if (u < -50 || u > 22 || Math.abs(v) > 16) return -1e9;
  if (poolR(u, v) < 1.3 && u < FALLS.lip) return FALLS.pl;
  for (const S of [FALLS.up, FALLS.low]) { const q = nearest(S, x, z); if (q && q.w < q.hw + .5) return q.wl; }
  return -1e9;
}
// Two more baked layers: b = wet stream or pool bed, a = how jungly the ground is
function wetFn(x, z) {
  { const q = nearest(RUN, x, z); if (q && q.w < 12) return [sm(q.hw + .7, q.hw - .1, q.w) * sm(-.1, .4, q.wl), sm(6.5, 2, q.w) * .6 * sm(1.2, 2.6, q.wl)]; }
  const [u, v] = FALLS.uv(x, z); if (u < -55 || u > 40 || Math.abs(v) > 30) return [0, 0];
  let bed = sm(1.38, 1.08, poolR(u, v)) * (u < 5 ? 1 : 0), jun = sm(26, 12, Math.hypot(u - 2, v * .8));
  for (const S of [FALLS.low, FALLS.up]) { const q = nearest(S, x, z); if (q) { bed = Math.max(bed, sm(q.hw + .9, q.hw + .1, q.w)); jun = Math.max(jun, sm(8, 2.5, q.w) * .7 * sm(-3, 1.5, q.wl)); } }
  return [bed, jun];
}
// Places other things should keep clear of
FALLS.clear = [[FALLS.x, FALLS.z, 9.5], [...FALLS.w(10, 0), 7.5], [...FALLS.w(16, 0), 6]];
for (const S of [FALLS.low, FALLS.up]) for (let i = 0; i < S.n; i += 4) FALLS.clear.push([S.x[i], S.z[i], S.hw[i] + 1.6]);
FALLS.near = (x, z, pad = 0) => FALLS.clear.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + pad);

const field = new Float32Array(N * N * 2), wetF = new Float32Array(N * N * 2);
const texel = (i) => (i + .5) / N * SIZE - SIZE / 2;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = texel(i), z = texel(j), k = (j * N + i) * 2;
  field[k] = carve(x, z, heightFn(x, z)); field[k + 1] = shoreFn(x, z); const [b, a] = wetFn(x, z); wetF[k] = b; wetF[k + 1] = a;
}
function sample(x, z, c) {
  const u = clamp((x / SIZE + .5) * N - .5, 0, N - 1.001), v = clamp((z / SIZE + .5) * N - .5, 0, N - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, k = (j * N + i) * 2 + c;
  return lerp(lerp(field[k], field[k + 2], fx), lerp(field[k + N * 2], field[k + N * 2 + 2], fx), fy);
}
export { texel };
export const ground = (x, z) => sample(x, z, 0);
export const shore = (x, z) => sample(x, z, 1);

// ---- Baked textures -----------------------------------------------------
const hf = new Uint16Array(N * N * 4);
for (let i = 0; i < N * N; i++) {
  hf[i * 4] = THREE.DataUtils.toHalfFloat(field[i * 2]);
  hf[i * 4 + 1] = THREE.DataUtils.toHalfFloat(field[i * 2 + 1]);
  hf[i * 4 + 2] = THREE.DataUtils.toHalfFloat(wetF[i * 2]); hf[i * 4 + 3] = THREE.DataUtils.toHalfFloat(wetF[i * 2 + 1]);
}
const heightTex = new THREE.DataTexture(hf, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter; heightTex.needsUpdate = true;

// Change the ground afterwards, within a box, without disturbing anything that was placed by chance before it
export function reshape([x0, x1, z0, z1], fn) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = texel(i), z = texel(j); if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const k = j * N + i; field[k * 2] = fn(x, z, field[k * 2]); hf[k * 4] = THREE.DataUtils.toHalfFloat(field[k * 2]);
  }
  heightTex.needsUpdate = true;
}

function makeNoise() {
  const n = 256, H = [0, 1].map((c) => {
    const f = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = 0, a = .5, p = c ? 8 : 4;
      for (let o = 0; o < 5; o++) { s += a * vnoise(i / n * p + o * p * 3, j / n * p + c * p * 5, p); a *= .52; p *= 2; }
      f[j * n + i] = s;
    }
    return f;
  });
  const d = new Uint8Array(n * n * 4), g = (f, i, j) => f[mod(j, n) * n + mod(i, n)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4, f = H[0];
    d[k] = clamp((H[0][j * n + i] - .15) / .7) * 255; d[k + 1] = clamp((H[1][j * n + i] - .15) / .7) * 255;
    d[k + 2] = clamp((g(f, i + 1, j) - g(f, i - 1, j)) * 6 + .5) * 255;
    d[k + 3] = clamp((g(f, i, j + 1) - g(f, i, j - 1)) * 6 + .5) * 255;
  }
  const t = new THREE.DataTexture(d, n, n); // rg: two noises, ba: slope of the first
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const V3 = (...a) => new THREE.Vector3(...a);
export const U = {
  uPools: { value: Array.from({ length: 10 }, () => V3(1e4, 1e4, 0)) }, // splash pools: x, z, radius. The sea stays out of them
  uTime: { value: 0 }, uHeight: { value: heightTex }, uNoise: { value: makeNoise() },
  uSun: { value: V3(0, 1, 0) }, uSunCol: { value: V3(1, 1, 1) }, uLight: { value: V3(0, 1, 0) },
  uZenith: { value: V3() }, uHorizon: { value: V3() }, uCloud: { value: V3() },
  uNight: { value: 0 }, uDay: { value: 1 }, uFogCol: { value: V3() }, uFogD: { value: .03 }, uUnder: { value: 0 }, uBloom: { value: .1 },
  uCover: { value: .36 }, uRain: { value: 0 }, uWet: { value: 0 }, uWind: { value: .3 }, uMist: { value: 0 }, uHaze: { value: .00065 }, uMoon: { value: V3(-.35, .62, .7).normalize() },
};

// ---- Waves: the same function in JS (for the swimmer) and GLSL (for the sea) ----
// Every wave is one crest travelling to the shore. X is the distance to that crest in metres (minus = the wave is
// still coming). It rises as the water gets shallow, throws its lip where it is as high as the water is deep, then rolls on as foam.
const PERIOD = 9;
const phase = (x, z, s, t) => t / PERIOD + Math.log(1 + .0474 * Math.max(s, -12)) / .09 / PERIOD + .13 * Math.sin(x * .03) + .1 * Math.sin(z * .041 + 1);
const swellAt = (x, z, n) => (.80 + .22 * Math.sin(n * 2.4) + .13 * Math.sin(n * 1.13)) * (.92 + .16 * Math.sin(x * .07 + n * 2.1) + .12 * Math.sin(z * .09 - n * 1.7)) * (.82 + .4 * U.uWind.value) * calmAt(x, z);
const sech2 = (v) => { const c = Math.cosh(Math.min(Math.abs(v), 9)); return 1 / (c * c); };
function surf(x, z, s, h, t) {
  const th = phase(x, z, s, t), n = Math.floor(th), X = (th - n - .5) * PERIOD * (1.9 + .09 * Math.max(s, -12));
  const As = .96 * swellAt(x, z, n) * lerp(.36, 1, sm(5, 1.5, h)) * (1 - sm(70, 130, s)), r = As / Math.max(h, .02);
  const A = Math.min(As, .92 * h + .02) * sm(-.02, .12, h), steep = sm(.3, .8, r), bore = sm(1.05, 1.6, r), wf = lerp(3.2 + Math.max(s, 0) * .05, .95, steep), wb = 3.2 + Math.max(s, 0) * .05;
  return { X, A, bore, curl: sm(.62, .85, r), y: A * (sech2(X / (X < 0 ? wf : wb)) - .16 * steep * Math.exp(-(((X + 2.6) / 1.7) ** 2))) };
}
function swash(x, z, s, t) {
  const g = phase(x, z, s, t) - .44, n = Math.floor(g), q = g - n - .06;
  return (.36 * swellAt(x, z, n) * sm(-.05, .06, q) * Math.pow(1 - clamp(q / .82), 1.5)) * (1 - sm(1, 8, s)) - .05;
}
export function breaker(x, z, s, t) { const w = surf(x, z, s, .09 * s, t); return Math.exp(-((w.X / 3.4) ** 2)) * clamp(w.A * 1.7); }
export function waveH(x, z, t) {
  const s = shore(x, z), off = sm(4, 70, s) * calmAt(x, z);
  return off * (.16 * Math.sin(x * .06 + z * .05 + t * .8) + .09 * Math.sin(-x * .11 + z * .13 + t * 1.15) + .05 * Math.sin(x * .27 + z * .16 + t * 1.7))
    + surf(x, z, s, -ground(x, z), t).y + swash(x, z, s, t);
}
// How hard a passing wave pushes you towards the beach, 0..1, and which way that is
export function surge(x, z, t, out) {
  for (const p of pools) if (Math.hypot(p.x - x, p.z - z) < p.R) { out.set(0, 0, 0); return 0; }
  const s = shore(x, z), w = surf(x, z, s, -ground(x, z), t), gx = shore(x + 1.5, z) - shore(x - 1.5, z), gz = shore(x, z + 1.5) - shore(x, z - 1.5), l = Math.hypot(gx, gz) || 1;
  out.set(-gx / l, 0, -gz / l); return Math.max(w.curl, w.bore) * clamp(w.A * 1.8) * Math.exp(-(((w.X + .3) / 1.3) ** 2));
}

export const GLSL = /* glsl */`
uniform float uTime,uNight,uDay,uFogD,uUnder,uBloom,uCover,uRain,uWet,uWind,uHaze; uniform sampler2D uHeight,uNoise;
uniform vec3 uSun,uSunCol,uLight,uZenith,uHorizon,uCloud,uFogCol,uMoon;
vec2 hmap(vec2 p){ return texture2D(uHeight,p/${SIZE}.+.5).rg; }
vec2 seaDir(vec2 p){ vec2 g=vec2(hmap(p+vec2(1.5,0.)).y-hmap(p-vec2(1.5,0.)).y,hmap(p+vec2(0.,1.5)).y-hmap(p-vec2(0.,1.5)).y); return g/max(length(g),.001); }
float phase(vec2 p,float s){ return uTime/9.+log(1.+.0474*max(s,-12.))/.81+.13*sin(p.x*.03)+.1*sin(p.y*.041+1.); }
float calmAt(vec2 p){ return (.1+.9*smoothstep(5.,15.,distance(p,vec2(${GROTTO.x.toFixed(2)},${GROTTO.z.toFixed(2)}))))*(.08+.92*smoothstep(17.,29.,distance(p,vec2(${LAGOON.x.toFixed(2)},${LAGOON.z.toFixed(2)})))); }
float swellAt(vec2 p,float n){ return calmAt(p)*(.80+.22*sin(n*2.4)+.13*sin(n*1.13))*(.92+.16*sin(p.x*.07+n*2.1)+.12*sin(p.y*.09-n*1.7))*(.82+.4*uWind); }
struct Surf{ float X,A,steep,curl,plunge,bore,wf,wb; };
Surf surfAt(vec2 p,vec2 hm){ float s=max(hm.y,-12.), h=-hm.x, th=phase(p,s), n=floor(th); Surf w; w.X=(th-n-.5)*9.*(1.9+.09*s);
  float As=.96*swellAt(p,n)*mix(.36,1.,smoothstep(5.,1.5,h))*(1.-smoothstep(70.,130.,s)), r=As/max(h,.02);
  w.A=min(As,.92*h+.02)*smoothstep(-.02,.12,h); w.steep=smoothstep(.3,.8,r); w.curl=smoothstep(.62,.85,r)*(1.-smoothstep(1.3,1.75,r)); w.plunge=smoothstep(.7,1.3,r); w.bore=smoothstep(1.05,1.6,r);
  w.wb=3.2+max(s,0.)*.05; w.wf=mix(w.wb,.95,w.steep); return w; }
// Side view of a wave: x = how far the water is thrown forward, y = its height
vec2 profile(Surf w,float X,float lod){ float a=X/(X<0.?w.wf:w.wb), c=1./cosh(min(abs(a),9.)), y=c*c-.16*w.steep*exp(-pow((X+2.6)/1.7,2.));
  float q=(X+.34)/(X<-.34?.34:1.1), l=exp(-q*q)*w.curl*lod, d=(X+.42)/.30; return vec2(-l*(.55+.95*w.plunge),y-exp(-d*d)*w.curl*w.plunge*w.plunge*.62*lod)*w.A; }
float swash(vec2 p,float s){ float g=phase(p,s)-.44, n=floor(g), q=g-n-.06; return .36*swellAt(p,n)*smoothstep(-.05,.06,q)*pow(1.-clamp(q/.82,0.,1.),1.5)*(1.-smoothstep(1.,8.,s))-.05; }
float swell(vec2 p,float s){ return smoothstep(4.,70.,s)*calmAt(p)*(.16*sin(p.x*.06+p.y*.05+uTime*.8)+.09*sin(-p.x*.11+p.y*.13+uTime*1.15)+.05*sin(p.x*.27+p.y*.16+uTime*1.7)); }
float waveH(vec2 p,vec2 hm){ Surf w=surfAt(p,hm); return swell(p,hm.y)+profile(w,w.X,0.).y+swash(p,hm.y); }
float caustic(vec2 p){
  vec2 q=p*1.7; float c=0., t=uTime*.7;
  for(int i=0;i<3;i++){ float f=float(i);
    q+=vec2(sin(q.y*1.3+t+f*2.1),cos(q.x*1.2-t*.8+f))*.55;
    c+=1.-abs(sin(q.x+f)*cos(q.y*1.1-f)); q=q.yx*1.25+1.7; }
  return min(pow(c/3.,7.)*6.,2.2);
}
// Triplanar noise, so stone and wood get grain on every side
vec3 triW(vec3 n){ vec3 w=pow(abs(n),vec3(4.)); return w/(w.x+w.y+w.z); }
vec4 tri(vec3 p,vec3 n,float s){ vec3 w=triW(n); return texture2D(uNoise,p.zy*s)*w.x+texture2D(uNoise,p.xz*s)*w.y+texture2D(uNoise,p.xy*s)*w.z; }
vec3 rough3(vec3 p,vec3 n,float s,float k){ vec3 w=triW(n); vec2 a=texture2D(uNoise,p.zy*s).ba-.5,b=texture2D(uNoise,p.xz*s).ba-.5,c=texture2D(uNoise,p.xy*s).ba-.5;
  return (vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z)*k; }
vec3 grassCol(vec2 p){ vec4 a=texture2D(uNoise,p*.021),b=texture2D(uNoise,p*.19); vec3 g=mix(vec3(.075,.130,.026),vec3(.185,.235,.060),b.r*.75+a.g*.35);
  g*=.72+.55*texture2D(uNoise,p*.07).g;
  return mix(g,vec3(.25,.215,.09),smoothstep(.50,.78,a.g*.55+b.g*.45)*.65); }
// Sunlight glowing through a leaf when you look towards the sun
vec3 through(vec3 c,vec3 p){ vec3 v=normalize(p-cameraPosition); return c*uLight*uDay*(.05+.42*pow(max(dot(v,uSun),0.),3.)); }
float cloudN(vec2 q,float hi){ vec2 w=uTime*vec2(.0021,.0012)*(.6+uWind);
  float n=texture2D(uNoise,q*.034+w).r*.58+texture2D(uNoise,q*.091+w*1.7+.3).g*.27;
  return n+(hi>.5?texture2D(uNoise,q*.27+w*2.6).r*.11+texture2D(uNoise,q*.83+w*4.).g*.05:.08); }
float cloudT(){ return mix(.64,.30,uCover)-.24*smoothstep(.7,.95,uCover); }
float cloudShade(vec2 p){ float t=cloudT(); return 1.-.42*smoothstep(t,t+.2,cloudN(p*.012+uSun.xz*2.,0.))*uDay; }
vec3 skyColor(vec3 d,float detail){
  float y=max(d.y,0.);
  vec3 c=mix(uHorizon,uZenith,pow(1.-exp(-y*3.4),.8));
  float sd=max(dot(d,uSun),0.);
  c+=uSunCol*(pow(sd,8.)*.10+pow(sd,90.)*.22)*uDay;
  // A rainbow opposite a low sun, brighter the happier the island is
  float rb=(dot(d,-uSun)-.725)/.042;
  if(rb>0.&&rb<1.){ vec3 rc=clamp(vec3(1.4-abs(rb-.12)*4.2,1.25-abs(rb-.45)*3.6,1.3-abs(rb-.8)*3.8),0.,1.);
    c+=rc*sin(rb*3.1416)*.34*uDay*max(smoothstep(.55,.25,uSun.y)*smoothstep(.2,.6,uBloom)*.7,smoothstep(.74,.5,uSun.y)*smoothstep(.15,.5,uWet)*1.1)*smoothstep(.8,.6,uCover)*smoothstep(-.02,.05,uSun.y)*smoothstep(0.,.08,d.y); }
  if(d.y>.015){
    vec2 q=d.xz/(d.y+.12);
    float th=cloudT(), n=cloudN(q,detail), cl=smoothstep(th,th+.17,n)*smoothstep(.015,.16,d.y);
    // Look a little further towards the sun: thick cloud there means shade here
    vec2 sq=uSun.xz/(max(uSun.y,0.)+.35)*.55; float block=max(n-th,0.)*.9+max(cloudN(q+sq,0.)-th,0.)*1.5+(detail>.5?max(cloudN(q+sq*2.4,0.)-th,0.)*.8:0.);
    float lit=exp(-block*4.6);
    vec3 dark=mix(uCloud*.42+uZenith*.55,uHorizon*.55,.35)*(1.-.35*uRain), bright=uCloud*1.22+uSunCol*(pow(sd,5.)*.35+pow(sd,24.)*.9*exp(-block*7.))*uDay;
    c=mix(c,mix(dark,bright,lit),cl*(.93-.25*exp(-block*22.)));
    c=mix(c,uHorizon*1.02,exp(-d.y*16.)*.3);
    c+=(1.-cl)*uSunCol*smoothstep(.99955,.9998,dot(d,uSun))*14.*uDay;
    if(uNight>.01){
      float m=dot(d,uMoon);
      c+=uNight*(1.-cl*.8)*(vec3(.95,.97,1.)*smoothstep(.99935,.9995,m)*1.6+vec3(.12,.18,.3)*pow(max(m,0.),60.));
      vec3 g=floor(d*170.); float h=fract(sin(dot(g,vec3(12.99,78.23,37.72)))*43758.55);
      vec3 f=fract(d*170.)-.5;
      c+=uNight*(1.-cl)*step(.9965,h)*smoothstep(.45,.0,length(f))*(.6+.4*sin(uTime*2.+h*900.))*smoothstep(0.,.25,d.y)*vec3(1.3,1.35,1.6);
      float mw=exp(-pow(dot(d,normalize(vec3(.7,.25,-.55)))*3.2,2.));
      c+=uNight*mw*vec3(.030,.034,.06)*(.4+texture2D(uNoise,d.xz*.5).r*1.6)*(1.-cl);
    }
  }
  return c;
}`;

// Adds world-space tint, caustics, wind sway and custom snippets to a built-in material.
export function patch(mat, { vert = '', frag = '', normal = '', rough = '', key = '', bump, vhead = '', fhead = '', uniforms = {} } = {}) {
  // bump: [size, strength] of the surface grain
  if (bump) normal = `{ vec3 wn=normalize(normal*mat3(viewMatrix)); normal=normalize((viewMatrix*vec4(wn+rough3(${bump[2] ? 'vL' : 'vW'},wn,${bump[0].toFixed(3)},${bump[1].toFixed(3)})+rough3(${bump[2] ? 'vL' : 'vW'},wn,${(bump[0] * 4.3).toFixed(3)},${(bump[1] * .7).toFixed(3)}),0.)).xyz); }` + normal;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime,uBloom,uNight,uWind; attribute float aSway; varying vec3 vW,vL;\n${vhead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph=float(gl_InstanceID)*1.7; vec3 org=instanceMatrix[3].xyz;
        #else
          float ph=0.; vec3 org=vec3(0.);
        #endif
        vL=position; ${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        vW=(modelMatrix*wp).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW,vL;\n${GLSL}\n${fhead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.); ${frag}
        if(uUnder<.5) diffuseColor.rgb*=cloudShade(vW.xz)*(1.-.28*uWet*step(.1,vW.y));
        if(vW.y<.1){ float dp=max(-vW.y,0.);
          diffuseColor.rgb*=exp(-dp*vec3(.13,.022,.012));
          diffuseColor.rgb*=.86+caustic(vW.xz+vW.y*.35)*.8*smoothstep(0.,.7,dp)*exp(-dp*.09)*uDay; }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,8.); // one stray pixel must never become a spark`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`);
  };
  const id = key + vert + frag + normal; mat.customProgramCacheKey = () => id;
  return mat;
}
export const SWAY = `float sw=(.55+uWind*1.5)*(sin(uTime*1.1+org.x*.13+org.z*.09)+.45*sin(uTime*2.7+position.x*1.3+position.z+org.x));
  transformed.x+=aSway*sw*.5; transformed.z+=aSway*sw*.25; transformed.y+=aSway*sin(uTime*3.1+position.x*2.+position.z*2.4+org.z)*.12;`;

// Collects triangles with vertex colours into a single geometry.
const col = new THREE.Color(), nrm = new THREE.Matrix3();
export class Mesher {
  p = []; n = []; c = []; s = [];
  add(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, color = '#fff', sway = 0, matrix } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Q = g.attributes.normal;
    const m = matrix || new THREE.Matrix4().compose(V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      Array.isArray(scale) ? V3(...scale) : V3(scale, scale, scale));
    nrm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      const v = V3().fromBufferAttribute(P, i), o = v.clone(), n = V3().fromBufferAttribute(Q, i).applyMatrix3(nrm).normalize();
      v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      col.set(typeof color === 'function' ? color(o, v) : color); this.c.push(col.r, col.g, col.b);
      this.s.push(typeof sway === 'function' ? sway(v) : sway);
    }
    return this;
  }
  tri(a, b, c, color, sway = [0, 0, 0], normal) {
    const n = normal || V3().subVectors(b, a).cross(V3().subVectors(c, a)).normalize();
    [a, b, c].forEach((v, i) => {
      const m = Array.isArray(n) ? n[i] : n; this.p.push(v.x, v.y, v.z); this.n.push(m.x, m.y, m.z);
      col.set(Array.isArray(color) ? color[i] : color); this.c.push(col.r, col.g, col.b); this.s.push(sway[i]);
    });
  }
  quad(a, b, c, d, color, sway = [0, 0, 0, 0], normal) {
    const k = Array.isArray(color) ? color : [color, color, color, color];
    const N = Array.isArray(normal) ? normal : null;
    this.tri(a, b, c, [k[0], k[1], k[2]], [sway[0], sway[1], sway[2]], N ? [N[0], N[1], N[2]] : normal);
    this.tri(a, c, d, [k[0], k[2], k[3]], [sway[0], sway[2], sway[3]], N ? [N[0], N[2], N[3]] : normal);
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, i] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aSway', this.s, 1]])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, i));
    return g;
  }
}
export function smoothSphere(detail) { // indexed, so normals come out smooth
  const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4);
}
// Splits instances into map cells so whole cells can be skipped when far away or off screen.
const cells = [];
export function scatter(geo, mat, list, { cell = 34, far = 400, near = -1e9, ...o } = {}) {
  const by = new Map(), g = new THREE.Group();
  for (const e of list) { const k = Math.floor(e.p[0] / cell) + ',' + Math.floor(e.p[2] / cell); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
  for (const l of by.values()) { const m = instances(geo, mat, l, o); m.boundingSphere.userR = Math.max(...l.map((e) => Math.hypot(e.p[0] - m.boundingSphere.center.x, e.p[2] - m.boundingSphere.center.z))); g.add(m); cells.push({ m, far, near }); }
  return g;
}
export function cullCells(p) { for (const { m, far, near } of cells) { const b = m.boundingSphere, d = Math.hypot(b.center.x - p.x, b.center.z - p.z) - b.userR; m.visible = d < far && d >= near; } }
export function lumpy(detail, amt, freq, sd = 0) {
  const g = smoothSphere(detail), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const v = V3().fromBufferAttribute(P, i);
    const k = 1 + amt * (fbm(v.x * freq + sd + 5, v.y * freq + v.z * freq * .8 + sd, 3) - .5) * 2;
    P.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals(); return g;
}
export function instances(geo, mat, list, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((e, i) => {
    o.position.set(...e.p); o.rotation.set(e.rx || 0, e.ry || 0, e.rz || 0);
    Array.isArray(e.s) ? o.scale.set(...e.s) : o.scale.setScalar(e.s ?? 1);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (e.c) m.setColorAt(i, col.set(e.c));
  });
  m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return m;
}
// A round, tapering stalk along points P, with radii R, colours and sway per point
export function tube(M, P, R, cols, sw, sides = 5) {
  for (let i = 0; i < P.length - 1; i++) {
    const d = P[i + 1].clone().sub(P[i]).normalize(), e = V3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), f = d.clone().cross(e);
    const n = (j) => e.clone().multiplyScalar(Math.cos(j / sides * 6.2832)).addScaledVector(f, Math.sin(j / sides * 6.2832)), c = (k, j) => P[k].clone().addScaledVector(n(j), R[k]);
    for (let j = 0; j < sides; j++) M.quad(c(i, j), c(i, j + 1), c(i + 1, j + 1), c(i + 1, j), [cols[i], cols[i], cols[i + 1], cols[i + 1]], [sw[i], sw[i], sw[i + 1], sw[i + 1]], [n(j), n(j + 1), n(j + 1), n(j)]);
  }
}
// A wing with thickness: stations from the body to the tip, { z, f: front, b: back, y, h: half thickness, s: sway, c: colour }
export function wing(M, S, q) {
  const N = (x, y) => V3(x, y, 0).normalize(), up = [N(.55, 1), N(0, 1), N(-.35, 1)], dn = [N(.55, -1), N(0, -1), N(-.35, -1)];
  const pt = (e, k, t) => V3([e.f, e.f * .68 + e.b * .32, e.b][k], (e.y || 0) + (k === 1 ? e.h * (t ? 1 : -.45) : 0), q * e.z);
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 2; k++) for (const t of [1, 0]) { const a = S[i], b = S[i + 1], n = t ? up : dn; M.quad(pt(a, k, t), pt(a, k + 1, t), pt(b, k + 1, t), pt(b, k, t), [a.c, a.c, b.c, b.c], [a.s, a.s, b.s, b.s], [n[k], n[k + 1], n[k + 1], n[k]]); }
}
export { V3 };
