// Finds room on the sand: the free spot nearest to where you would like something, clear of palms, rocks and buildings.
import { V3, at, ground, seaward } from './core.js';
import { floorAt } from './collide.js';

const open = (x, z, r) => { for (let q = 0; q <= r; q += .5) for (let a = 0; a < 6.28; a += q ? .5 / q : 7) { const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (floorAt(X, Z, 200) - ground(X, Z) > .04) return false; } return true; };
// a, s: direction and metres from the waterline; r: how much room it needs; along: how far it may move along the beach
export function placeOnSand(a, s, r, along = .16) {
  let p = at(a, s), ang = a;
  search: for (let i = 0; i <= 40; i++) for (const q of [1, -1]) for (const d of [0, 1, -1]) { const b = a + q * i * along / 40, c = at(b, s + d); if (open(...c, r)) { p = c; ang = b; break search; } }
  const [x, z] = p, e = 2, gx = seaward(x + e, z) - seaward(x - e, z), gz = seaward(x, z + e) - seaward(x, z - e), l = Math.hypot(gx, gz), out = V3(gx / l, 0, gz / l), ry = Math.atan2(out.x, out.z), c = Math.cos(ry), n = Math.sin(ry);
  // Local frame: +z out to sea, x along the beach. yaw: which way you face when you look out to sea
  return { a: ang, x, z, y: ground(x, z), out, ry, yaw: Math.atan2(-out.x, -out.z), w: (lx, lz) => [x + lx * c + lz * n, z - lx * n + lz * c] };
}
