// Solid things. Static shapes live in a grid so only the few around you are ever checked.
//  r: a round rim {x,z,r,r0,y0,y1}
//  e: ellipsoid {x,y,z,a,b,c,ry}   c: upright cylinder {x,z,r,y0,y1}   b: turned box {x,z,hx,hz,y0,y1,ry}
import { ground, clamp } from './core.js';

const CELL = 4, grid = new Map(), key = (i, j) => i * 4096 + j, NONE = [];
export const movers = []; // creatures: {p, r}
export function solid(k, o) {
  const s = { k, ry: 0, step: .5, y0: -99, ...o }; s.cos = Math.cos(s.ry); s.sin = Math.sin(s.ry);
  s.top = k === 'e' ? s.y + s.b : s.y1;
  const reach = (k === 'e' ? Math.max(s.a, s.c) : k === 'c' || k === 'r' ? s.r : Math.hypot(s.hx, s.hz)) + .6, f = (v) => Math.floor(v / CELL);
  for (let i = f(s.x - reach); i <= f(s.x + reach); i++) for (let j = f(s.z - reach); j <= f(s.z + reach); j++) { const q = key(i, j); grid.has(q) ? grid.get(q).push(s) : grid.set(q, [s]); }
  return s;
}
const around = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;

// Height to stand on, given where the feet are now: ground, or the top of something low enough to step onto
export function floorAt(x, z, feet) {
  let g = ground(x, z);
  for (const s of around(x, z)) {
    if (feet < s.top - s.step) continue;
    const dx = x - s.x, dz = z - s.z, lx = dx * s.cos - dz * s.sin, lz = dx * s.sin + dz * s.cos; let y = -99;
    if (s.k === 'e') { const q = (lx / s.a) ** 2 + (lz / s.c) ** 2; if (q < 1) y = s.y + s.b * Math.sqrt(1 - q); }
    else if (s.k === 'r') { const q = lx * lx + lz * lz; if (q < s.r * s.r && q > s.r0 * s.r0) y = s.y1; }
    else if (s.k === 'c') { if (lx * lx + lz * lz < s.r * s.r) y = s.y1; }
    else if (Math.abs(lx) < s.hx && Math.abs(lz) < s.hz) y = s.y1;
    if (y > g) g = y;
  }
  return g;
}

function shove(p, v, x, y, z) {
  p.x += x; p.y += y; p.z += z; if (!v) return;
  const l = Math.hypot(x, y, z); if (l < 1e-6) return; const d = (v.x * x + v.y * y + v.z * z) / l; // slide along, do not stick
  if (d < 0) { v.x -= x / l * d; v.y -= y / l * d; v.z -= z / l * d; }
}
export function resolve(p, v, swim, eye = 1.65, rad = swim ? .38 : .3) {
  const feet = p.y - eye, lo = swim ? p.y - .3 : feet + .5, hi = swim ? p.y + .25 : p.y + .15;
  for (let it = 0; it < 2; it++) for (const s of around(p.x, p.z)) {
    if (!swim && feet >= s.top - s.step) continue;
    const dx = p.x - s.x, dz = p.z - s.z, lx = dx * s.cos - dz * s.sin, lz = dx * s.sin + dz * s.cos; let ox = 0, oy = 0, oz = 0;
    if (s.k === 'e') {
      if (swim) {
        const d = Math.hypot(lx / (s.a + rad), (p.y - s.y) / (s.b + rad), lz / (s.c + rad)); if (d >= 1 || d < 1e-4) continue;
        const m = 1 / d - 1; ox = lx * m; oy = (p.y - s.y) * m; oz = lz * m;
      } else {
        const dy = (clamp(s.y, lo, hi) - s.y) / s.b; if (Math.abs(dy) >= 1) continue;
        const w = Math.sqrt(1 - dy * dy), d = Math.hypot(lx / (s.a * w + rad), lz / (s.c * w + rad)); if (d >= 1 || d < 1e-4) continue;
        ox = lx * (1 / d - 1); oz = lz * (1 / d - 1);
      }
    } else {
      if (s.y0 > hi || s.y1 < lo) continue;
      if (s.k === 'r') { const d = Math.hypot(lx, lz), out = d > (s.r + s.r0) / 2, m = out ? s.r + rad - d : d - s.r0 + rad; if (m <= 0 || d < 1e-4) continue; const q = out ? m : -m; ox = lx / d * q; oz = lz / d * q; }
      else if (s.k === 'c') { const d = Math.hypot(lx, lz), m = s.r + rad - d; if (m <= 0 || d < 1e-4) continue; ox = lx / d * m; oz = lz / d * m; }
      else { const px = s.hx + rad - Math.abs(lx), pz = s.hz + rad - Math.abs(lz); if (px <= 0 || pz <= 0) continue; if (px < pz) ox = Math.sign(lx) * px; else oz = Math.sign(lz) * pz; }
    }
    shove(p, v, ox * s.cos + oz * s.sin, oy, -ox * s.sin + oz * s.cos);
  }
  if (swim) for (const m of movers) { const dx = p.x - m.p.x, dy = p.y - m.p.y, dz = p.z - m.p.z, d = Math.hypot(dx, dy, dz), o = m.r + rad - d; if (o > 0 && d > 1e-4) shove(p, v, dx / d * o, dy / d * o, dz / d * o); }
}
