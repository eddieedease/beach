// Life along the water's edge: sanderlings that run up the beach ahead of every wave and chase it back down again, and
// hermit crabs out for a stroll in borrowed shells.
import * as THREE from 'three';
import { A0, U, V3, Mesher, patch, at, ground, waveH, coastR, wing, clamp, lerp, skirt } from './core.js';
import { floorAt } from './collide.js';
import { spots } from './land.js';
import { sculpt, limb, turbanGeo } from './models.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random, TAU = 6.2832;
const free = (x, z) => floorAt(x, z, 200) - ground(x, z) < .04;
const mat = (key, o = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), { key, bump: [1.5, .2, 1] });
const crowd = (scene, geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.castShadow = true; scene.add(o); return o; };

// ---- Sanderlings. Face +x, about 20 cm long, feet at 0 ----
const HIP = .078, E = { x: 0, z: 0 };
function birdGeos() {
  const B = new Mesher(), W = '#f7f5ef', G = '#86827a', D = '#45413b', K = '#1d1b19';
  B.add(sculpt(7, (v) => V3(v.x * (v.x < 0 ? .098 : .07), v.y * .044 * (1 - .4 * Math.max(0, -v.x)) + .012 * Math.max(0, -v.x), v.z * .041 * (1 - .45 * Math.max(0, -v.x)))), { pos: [0, .108, 0], rot: [0, 0, .1], color: (o) => (o.y > .009 ? (Math.sin(o.x * 300) * Math.sin(o.z * 260 + o.x * 90) > .2 ? D : G) : W) });
  limb(B, [[.05, .125, 0], [.07, .15, 0]], .027, .023, W, 9); B.add(sculpt(6, (v) => V3(v.x * .029, v.y * .025, v.z * .023)), { pos: [.08, .164, 0], color: (o) => (o.y > .008 ? G : W) }); limb(B, [[.102, .162, 0], [.143, .155, 0]], .0056, .0022, K, 6); for (const q of [-1, 1]) B.add(new THREE.SphereGeometry(.0046, 7, 5), { pos: [.092, .168, q * .0195], color: K });
  B.quad(V3(-.08, .118, -.014), V3(-.08, .118, .014), V3(-.128, .114, .01), V3(-.128, .114, -.01), D);
  const L = new Mesher(); limb(L, [[0, 0, 0], [-.012, -.035, 0], [.004, -HIP, 0]], .0042, .003, K, 5); for (const a of [-.5, 0, .5]) limb(L, [[.004, -HIP + .002, 0], [.004 + Math.cos(a) * .02, -HIP + .002, Math.sin(a) * .02]], .0026, .0014, K, 4);
  const w = new Mesher(); wing(w, [{ z: 0, f: .045, b: -.045, y: 0, h: .008, s: 0, c: G }, { z: .075, f: .05, b: -.045, y: .006, h: .006, s: 0, c: W }, { z: .13, f: .02, b: -.05, y: .004, h: .004, s: 0, c: D }, { z: .19, f: -.045, b: -.062, y: 0, h: .001, s: 0, c: K }], 1);
  return [B.build(), L.build(), w.build()];
}
function sanderlings(scene) {
  const n = 13, [bg, lg, wg] = birdGeos(), m = mat('sanderling'), body = crowd(scene, bg, m, n), legs = crowd(scene, lg, m, n * 2), wings = crowd(scene, wg, m, n * 2), O = new THREE.Object3D(), Q = new THREE.Object3D(), M4 = new THREE.Matrix4(); O.rotation.order = 'YZX';
  const f = { a: A0 - .62, dir: -1, wait: 20, fly: 0 }, birds = Array.from({ length: n }, (_, i) => ({ da: (i - n / 2) * .0052 + (R() - .5) * .006, gap: .25 + R() * .9, s: -3, a: f.a, x: 0, y: 0, z: 0, ry: 0, gait: R() * 6, v: 0, peck: R() * 3, bob: 0, fly: 0, a0: 0, s0: 0, late: R() * .5 }));
  // Where the water ends just now, in metres from the waterline (minus: up the beach)
  const edge = (a, t) => { let lo = -7.5; for (let s = 2.5; s > -7.5; s -= .5) { const [x, z] = at(a, s); if (waveH(x, z, t) < ground(x, z) + .012) { lo = s; break; } } return lo; };
  for (const b of birds) { b.a = f.a + b.da; b.s = -3 - b.gap; } const c = V3(); spots.sanderlings = c;
  const clearArc = (a) => { for (let k = -.05; k <= .05; k += .0125) for (const s of [1, -1, -3, -5]) if (!free(...at(a + k, s))) return false; return true; };
  { for (let i = 0; i < 80 && !clearArc(f.a); i++) f.a = A0 - .62 - i * .0125; for (const b of birds) b.a = f.a + b.da; }
  return { f, birds, c, update(dt, t, P, sp, audio, find, say) {
    c.set(...((p) => [p[0], .6, p[1]])(at(f.a, -2.5))); const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z), show = d < 95 && U.uUnder.value < .5; body.visible = legs.visible = wings.visible = show; if (!show) return;
    // A gentle ramble along the beach; rush them and the whole flock lifts and settles a little further on
    if (f.fly > 0) f.fly -= dt; else {
      if ((f.wait -= dt) < 0) { f.wait = 14 + R() * 20; if (R() < .3) f.dir *= -1; } const na = f.a + f.dir * dt * .0022; if (f.wait < 9) { if (clearArc(na + f.dir * .03)) f.a = na; else f.dir *= -1; }
      let nd = 99; for (const b of birds) nd = Math.min(nd, Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
      if (P.mode === 'walk' && (nd < 5 && sp > 3.6 || nd < 1.7 && sp > .6)) { const me = Math.atan2(P.pos.z, P.pos.x), away = wrap(f.a - me) >= 0 ? 1 : -1; let to = f.a + away * .24; for (let i = 0; i < 60 && !clearArc(to); i++) to += away * .0125; f.a = to; f.dir = away; f.fly = 5; f.wait = 25; for (const b of birds) { b.fly = 1e-4 - b.late; b.a0 = b.a; b.s0 = b.s; } audio.peep(5); }
      if (nd < 9 && sp < 1.2) { f.still = (f.still || 0) + dt; if (!f.met && f.still > 3) { f.met = true; find('Sanderlings'); say('Sanderlings, playing tag with the waves. They have never once been caught.', 5.5); } } else f.still = 0;
      if (R() < dt * .12 && d < 30) audio.peep(1);
    }
    birds.forEach((b, i) => {
      let x, z, y, want = b.ry, lift = 0, go = 0; const flying = b.fly !== 0;
      if (flying) { b.fly += dt / 4; const k = clamp(b.fly), e = k * k * (3 - 2 * k); b.a = lerp(b.a0, f.a + b.da, e); b.s = lerp(b.s0, -4 - b.gap, e) + Math.sin(Math.PI * e) * 7; lift = Math.sin(Math.PI * clamp(k * 1.02)) ** .7 * (1.3 + .25 * Math.sin(i * 2.1)); if (b.fly >= 1) { b.fly = 0; b.s = -4 - b.gap; } }
      else { // stay just out of the water: up the beach when it comes, down after it when it goes
        if (((i + Math.floor(t * 12)) % 3) === 0 || b.e === undefined) b.e = edge(b.a, t + .45); const ts = Math.max(-8.5, b.e - .35 - b.gap), ds = ts - b.s, ta = f.a + b.da, da = wrap(ta - b.a) * 95, v = Math.min(1.9, Math.abs(ds) * 3.2); if (Math.abs(ds) > .12) { b.s += Math.sign(ds) * Math.min(Math.abs(ds), v * dt); go = v; } if (Math.abs(da) > .15) { const w = Math.min(.8, Math.abs(da) * 1.5); b.a += Math.sign(da) * w * dt / 95; go = Math.max(go, w); }
      }
      [x, z] = at(b.a, b.s); if (lift < .7) { E.x = x; E.z = z; if (skirt(E, .12)) { x = E.x; z = E.z; } } y = ground(x, z) + lift; const mx = x - b.x, mz = z - b.z, l = Math.hypot(mx, mz); if (l > dt * .12 && l < 3) want = Math.atan2(-mz, mx); b.ry += wrap(want - b.ry) * (1 - Math.exp(-dt * 12)); b.x = x; b.z = z; b.y = y; b.v = lerp(b.v, go, 1 - Math.exp(-dt * 12)); b.gait += dt * (6 + b.v * 17) * (b.v > .08 ? 1 : 0);
      if ((b.peck -= dt) < 0) b.peck = .6 + R() * 2.5; const dip = !lift && b.v < .5 && b.peck < .45 ? Math.abs(Math.sin(b.peck * 21)) : 0; b.bob = lerp(b.bob, dip, 1 - Math.exp(-dt * 22));
      O.position.set(x, y + Math.abs(Math.sin(b.gait)) * .006 * Math.min(1, b.v), z); O.rotation.set(0, b.ry, lift > .05 ? .1 : -b.bob * .62); O.scale.setScalar(1.3); O.updateMatrix(); body.setMatrixAt(i, O.matrix); O.rotation.z = 0; O.updateMatrix();
      for (const q of [0, 1]) { const s = q ? 1 : -1; Q.position.set(-.004, HIP, s * .015); Q.rotation.set(0, 0, lift > .05 ? -1.35 : Math.sin(b.gait + q * Math.PI) * .75 * Math.min(1, b.v * 1.4)); Q.scale.setScalar(1); Q.updateMatrix(); legs.setMatrixAt(i * 2 + q, M4.multiplyMatrices(O.matrix, Q.matrix)); Q.position.set(.012, .128, s * .026); Q.rotation.set(s * Math.sin(t * 34 + i) * -.85, 0, 0); Q.scale.set(1, 1, s).multiplyScalar(lift > .02 ? 1 : 0); Q.updateMatrix(); wings.setMatrixAt(i * 2 + q, M4.multiplyMatrices(O.matrix, Q.matrix)); }
    }); body.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  } };
}

// ---- Hermit crabs. Face +x; the shell rides on their back ----
function hermits(scene) {
  const n = 22, C = new Mesher(), leg = '#c8623a', tip = '#f0c49a'; C.add(sculpt(4, (v) => V3(v.x * .3, v.y * .16, v.z * .2)), { pos: [.3, .2, 0], color: '#b9552f' });
  for (const q of [-1, 1]) { for (let i = 0; i < 3; i++) { const x = .4 - i * .17; limb(C, [[x, .2, q * .12], [x + .1 - i * .05, .3, q * .36], [x + .14 - i * .1, .01, q * .56]], .045, .016, (o, p) => (p.y < .1 ? tip : leg), 6); } const k = q > 0 ? 1.4 : 1; limb(C, [[.5, .2, q * .1], [.68, .2, q * .2], [.82, .13, q * .14]], .05 * k, .055 * k, leg, 7); C.add(sculpt(4, (v) => V3(v.x * .13 * k, v.y * .075 * k, v.z * .075 * k)), { pos: [.9, .13, q * .12], color: leg }); limb(C, [[.52, .3, q * .06], [.6, .45, q * .08]], .018, .015, leg, 5); C.add(new THREE.SphereGeometry(.03, 7, 6), { pos: [.605, .47, q * .08], color: '#17120f' }); limb(C, [[.55, .24, q * .03], [.95, .42, q * .16]], .007, .003, tip, 4); }
  const crabs = crowd(scene, C.build(), mat('hermit'), n), shells = crowd(scene, turbanGeo(), mat('hermitshell'), n), O = new THREE.Object3D(), col = new THREE.Color(), list = [];
  for (let i = 0; i < n; i++) { let a, s; do { a = R() * TAU; s = -2.2 - R() * 4.5; } while (!free(...at(a, s))); const [x, z] = at(a, s); list.push({ x, z, tx: x, tz: z, w: R() * 6, ry: R() * TAU, out: 1, k: .062 + R() * .045, g: 0, fear: 0 }); shells.setColorAt(i, col.set(['#ffffff', '#e8cfc0', '#cfd8d2', '#f3d9a8'][i % 4])); }
  spots.hermits = list; let met = false, calm = 0;
  return { list, update(dt, t, P, sp, find, say) {
    let close = false; list.forEach((h, i) => {
      const dx = h.x - P.pos.x, dz = h.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 45) { O.scale.setScalar(0); O.updateMatrix(); crabs.setMatrixAt(i, O.matrix); shells.setMatrixAt(i, O.matrix); return; }
      if (d < 3 && sp > 1.4 || d < 1 && sp > .5) h.fear = 2.5 + R() * 2; else h.fear -= dt; const hide = h.fear > 0; h.out += ((hide ? 0 : 1) - h.out) * (1 - Math.exp(-dt * (hide ? 14 : 1.6)));
      let v = 0; if (h.out > .9) { if ((h.w -= dt) < 0) { h.w = 5 + R() * 9; const x = h.x + (R() - .5) * 3, z = h.z + (R() - .5) * 3, s = Math.hypot(x, z) - coastR(Math.atan2(z, x)); if (s < -1.8 && s > -8 && free(x, z)) { h.tx = x; h.tz = z; } } const gx = h.tx - h.x, gz = h.tz - h.z, l = Math.hypot(gx, gz); skirt(h, .08); if (l > .03) { v = .075; h.ry += wrap(Math.atan2(-gz, gx) - h.ry) * Math.min(1, dt * 3); h.x += gx / l * v * dt; h.z += gz / l * v * dt; } }
      h.g += dt * v * 190; const y = ground(h.x, h.z), k = h.k; if (d < 2.4 && h.out > .9) close = true;
      O.position.set(h.x, y - .002, h.z); O.rotation.set(Math.sin(h.g) * .05, h.ry + Math.sin(h.g * .5) * .06, 0); O.scale.setScalar(k * 1.05 * (.05 + .95 * h.out)); O.updateMatrix(); crabs.setMatrixAt(i, O.matrix);
      O.position.set(h.x - Math.cos(h.ry) * k * .18, y + k * .13 * h.out + Math.abs(Math.sin(h.g)) * k * .05, h.z + Math.sin(h.ry) * k * .18); O.rotation.set(Math.sin(h.g) * .09, h.ry + Math.PI, .12 * h.out); O.scale.setScalar(k); O.updateMatrix(); shells.setMatrixAt(i, O.matrix);
    }); crabs.instanceMatrix.needsUpdate = shells.instanceMatrix.needsUpdate = true;
    calm = close ? calm + dt : 0; if (!met && calm > 1) { met = true; find('A hermit crab out walking'); say('A hermit crab, taking its house for a walk.', 4.5); }
  } };
}

export function buildTideline(scene) {
  const s = sanderlings(scene), h = hermits(scene);
  return { s, h, update(dt, t, P, audio, find, say) { const sp = P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z); s.update(dt, t, P, sp, audio, find, say); h.update(dt, t, P, sp, find, say); } };
}
