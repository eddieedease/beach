// The tube run: nothing like the slide tower. Take an inner tube from the rack by the spring, sit down in it, and the stream
// carries you down the north slope: slow bends, little rapids, three quiet pools, two arches of flowers, and the sea.
// You turn a little as you go. Paddle with W and S, steer with A and D, or do nothing at all.
import * as THREE from 'three';
import { RUN, U, V3, SWAY, Mesher, patch, lumpy, ground, waveH, clamp, lerp, sm, shore } from './core.js';
import { solid, floorAt } from './collide.js';
import { spots } from './land.js';
import { limb } from './models.js';

const STEP = RUN.len / (RUN.n - 1), RT = .4, rt = .165, SITS = .78, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const COL = [['#f2b632', '#fff6e2'], ['#2a9d9a', '#fff6e2'], ['#e8674f', '#fff6e2'], ['#7fb8dc', '#fff6e2']];
let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }; // its own dice, so nothing else on the island moves

export function buildTube(scene) {
  // A point on the stream: s metres along it, o metres to the right of its middle
  const F = { x: 0, z: 0, y: 0, dx: 0, dz: 0, hw: 0, slope: 0, a: 0 };
  const smooth = RUN.wl.map((_, i) => { let v = 0, n = 0; for (let k = -3; k <= 3; k++) { const j = clamp(i + k, 0, RUN.n - 1); v += RUN.wl[j]; n++; } return v / n; });
  const frame = (s, o = 0) => { const u = clamp(s / STEP, 0, RUN.n - 1.001), i = Math.floor(u), f = u - i, a = Math.max(0, i - 2), b = Math.min(RUN.n - 1, i + 3), dx = RUN.x[b] - RUN.x[a], dz = RUN.z[b] - RUN.z[a], l = Math.hypot(dx, dz); F.dx = dx / l; F.dz = dz / l; F.x = lerp(RUN.x[i], RUN.x[i + 1], f) - F.dz * o; F.z = lerp(RUN.z[i], RUN.z[i + 1], f) + F.dx * o; F.y = lerp(smooth[i], smooth[i + 1], f); F.hw = lerp(RUN.hw[i], RUN.hw[i + 1], f); F.slope = (smooth[a] - smooth[b]) / l; F.a = Math.atan2(-F.dx, -F.dz); return F; };

  // ---- Stones along the banks and in the rapids, ferns, and two arches of flowers ----
  const R = new Mesher(), G = new Mesher(), W = new Mesher(), grey = ['#8d867c', '#79746b', '#9c9488', '#6f6b63'], stones = [0, 1, 2].map((k) => lumpy(5, .22, 1.4, 900 + k * 7)); let n = 0;
  const clear = (x, z) => floorAt(x, z, 200) - ground(x, z) < .05;
  for (let s = .8; s < RUN.len - 14; s += rnd(.75, 1.7)) for (const q of [-1, 1]) {
    if (rnd(0, 1) < .22) continue; const f = frame(s), o = q * (f.hw + rnd(.05, .4)), { x, z } = frame(s, o), a = rnd(.2, .5), b = rnd(.16, .34), c = rnd(.22, .5), g = ground(x, z); if (f.y < .35 || !clear(x, z)) continue;
    R.add(stones[n++ % 3], { pos: [x, g + b * .2, z], rot: [rnd(-.2, .2), rnd(0, 6.28), rnd(-.2, .2)], scale: [a, b, c], color: grey[n % 4] });
  }
  for (let i = 4; i < RUN.n - 30; i++) { const f = frame(i * STEP); if (f.slope > .2 && rnd(0, 1) < .3) { const q = rnd(0, 1) < .5 ? -1 : 1, { x, z, y } = frame(i * STEP, q * rnd(.75, .95) * f.hw); R.add(stones[n++ % 3], { pos: [x, y - .05, z], rot: [0, rnd(0, 6.28), 0], scale: [rnd(.13, .24), rnd(.1, .17), rnd(.13, .24)], color: grey[n % 4] }); } }
  for (let k = 0; k < 7; k++) { const a = k / 7 * 5 + .7, f = frame(.2), x = f.x + Math.cos(a) * 1.9, z = f.z + Math.sin(a) * 1.9; if (Math.hypot(x - RUN.x[6], z - RUN.z[6]) > Math.hypot(RUN.x[0] - RUN.x[6], RUN.z[0] - RUN.z[6])) R.add(stones[k % 3], { pos: [x, ground(x, z) + .12, z], rot: [0, a, .1], scale: [rnd(.5, .75), rnd(.4, .6), rnd(.45, .7)], color: grey[k % 4] }); } // the spring comes up between boulders
  const fern = (x, z, h) => { const g = ground(x, z), m = 9; for (let k = 0; k < m; k++) { const a = k / m * 6.283 + rnd(-.2, .2), d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x), L = h * rnd(.8, 1.15), P = (u) => V3(x, g - .02, z).addScaledVector(d, L * u).add(V3(0, L * (1.15 * u - 1.05 * u * u), 0)); for (let i = 1; i < 11; i++) { const u = i / 11, w = L * .24 * Math.sin(Math.PI * Math.min(1, u * .85 + .15)) ** .8, A = P(u - .035), B = P(u + .045); for (const q of [-1, 1]) G.tri(A, B, P(u + .06).addScaledVector(e, q * w).add(V3(0, -w * .25, 0)), ['#3b7426', '#4b8a2f', '#86b54c'], [u * .05, u * .05, u * .08], V3(d.x * .2, 1, d.z * .2).normalize()); } } };
  for (let s = 3; s < RUN.len * .72; s += rnd(1.8, 4.2)) { const q = rnd(0, 1) < .5 ? -1 : 1, f = frame(s), { x, z } = frame(s, q * (f.hw + rnd(.65, 1.3))); if (clear(x, z)) fern(x, z, rnd(.45, .85)); }
  const arch = (s) => { const f = frame(s), hw = f.hw + .75, o = V3(f.x, 0, f.z), e = V3(-f.dz, 0, f.dx), d = V3(f.dx, 0, f.dz), gy = (q) => ground(o.x + e.x * hw * q, o.z + e.z * hw * q), top = f.y + 2.35;
    for (const k of [-.2, .2]) { const P = []; for (let i = 0; i <= 18; i++) { const u = i / 18 * 2 - 1, base = lerp(gy(-1), gy(1), (u + 1) / 2) - .3, p = o.clone().addScaledVector(e, hw * Math.sin(u * 1.5708)).addScaledVector(d, k); p.y = lerp(base, top, Math.max(0, Math.cos(u * 1.5708)) ** .8); P.push(p.toArray()); } limb(W, P, .035, .035, '#a8955c', 8); }
    for (let i = 0; i < 520; i++) { const u = rnd(-.93, .93), a = u * 1.5708, base = lerp(gy(-1), gy(1), (u + 1) / 2) - .3, c = o.clone().addScaledVector(e, hw * Math.sin(a) + rnd(-.13, .13)).addScaledVector(d, rnd(-.32, .32)); c.y = lerp(base, top, Math.cos(a) ** .8) + rnd(-.16, .12); const b = rnd(0, 6.28), t = rnd(-.6, .6), p = V3(Math.cos(b), t, Math.sin(b)).normalize(), r = V3(-p.z, 0, p.x).normalize(), up = V3(p.x * .5, 1, p.z * .5).normalize();
      if (i % 3) { const L = rnd(.16, .27); G.quad(c, c.clone().addScaledVector(p, L * .5).addScaledVector(r, L * .32), c.clone().addScaledVector(p, L), c.clone().addScaledVector(p, L * .5).addScaledVector(r, -L * .32), ['#3a6e28', '#4d8a34', '#7fae4a', '#4d8a34'], [.03, .04, .05, .04], up); }
      else { const col = i % 2 ? '#e0499a' : '#f07fbe', L = rnd(.085, .125); for (let k = 0; k < 3; k++) { const h = b + k * 2.094, v = V3(Math.cos(h), .35, Math.sin(h)), w = V3(-v.z, 0, v.x); G.quad(c, c.clone().addScaledVector(v, L * .6).addScaledVector(w, L * .5), c.clone().addScaledVector(v, L * 1.3), c.clone().addScaledVector(v, L * .6).addScaledVector(w, -L * .5), ['#fff1d0', col, col, col], [.03, .04, .05, .04], up); } } } // bougainvillea
    for (const q of [-1, 1]) solid('c', { x: o.x + e.x * hw * q, z: o.z + e.z * hw * q, r: .1, y1: top, step: 0 }); };
  arch(RUN.len * .29); arch(RUN.len * .56);

  // ---- The rack with tubes by the spring, and a sign on the beach ----
  const top = frame(4.2), HW = top.hw, side = 1, rk = { ...frame(4.2, side * (HW + 1.35)) }, ra = Math.atan2(rk.dx, rk.dz), gy = ground(rk.x, rk.z);
  const L = (x, y, z) => [rk.x + x * Math.cos(ra) + z * Math.sin(ra), gy + y, rk.z - x * Math.sin(ra) + z * Math.cos(ra)]; for (const q of [-1, 1]) { limb(W, [L(0, -.4, q * 1.0), L(0, 1.45, q * 1.0)], .055, .045, '#8a7357', 8); solid('c', { x: L(0, 0, q)[0], z: L(0, 0, q)[2], r: .08, y1: gy + 1.4, step: 0 }); } limb(W, [L(0, 1.36, -1.15), L(0, 1.36, 1.15)], .04, .04, '#a58a68', 8);
  function ring(M, c, m, pos, rot) { const g = new THREE.TorusGeometry(RT, rt, 18, 44); M.add(g, { pos, rot, matrix: m, color: (o) => COL[c][Math.floor((Math.atan2(o.y, o.x) + Math.PI) / (Math.PI / 4)) % 2] }); }
  const T = new Mesher(); for (let i = 0; i < 3; i++) { const p = L(.03, .86, (i - 1) * .62); ring(T, i + 1, null, p, [0, ra + Math.PI / 2 - .5, 0]); limb(W, [L(0, 1.36, (i - 1) * .62), L(.03, 1.18, (i - 1) * .62)], .012, .012, '#d9c9a4', 5); }
  const foot = (() => { for (let o = 3.2; o < 8; o += .4) { const f = { ...frame(RUN.len - 20, -o) }; if (clear(f.x, f.z)) return f; } return { ...frame(RUN.len - 20, -3.2) }; })(), fy = ground(foot.x, foot.z); limb(W, [[foot.x, fy - .4, foot.z], [foot.x, fy + 1.25, foot.z]], .05, .042, '#8a7357', 8); solid('c', { x: foot.x, z: foot.z, r: .08, y1: fy + 1.2, step: 0 }); { const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + .2).setPosition(foot.x, fy + 1.32, foot.z), g = new THREE.TorusGeometry(.26, .1, 14, 32); T.add(g, { matrix: m.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), color: (o) => COL[0][Math.floor((Math.atan2(o.y, o.x) + Math.PI) / (Math.PI / 4)) % 2] }); }

  const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), mk = (M, mat) => { const m = new THREE.Mesh(M.build(), mat); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const rubber = patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: '#4a4a4a' }), { key: 'innertube' });
  mk(R, patch(lam(), { key: 'runstone', bump: [.5, 1.1], frag: 'vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k=tri(vW,rn,.8); diffuseColor.rgb*=.5+.8*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.24,.08),smoothstep(.5,.72,k.g)*max(rn.y,0.)*.8);' }));
  mk(G, patch(lam(), { key: 'runleaf', vert: SWAY, frag: 'totalEmissiveRadiance+=through(diffuseColor.rgb,vW)*.8;' })); mk(W, patch(lam(), { key: 'runwood', bump: [1.1, .5] })); mk(T, rubber);

  // ---- Little lamps on sticks along the banks, for after dark ----
  const lamps = [], LM = new Mesher(); for (let s = 7; s < RUN.len - 16; s += 11) { const q = lamps.length % 2 ? 1 : -1, f = frame(s), p = { ...frame(s, q * (f.hw + .75)) }; if (!clear(p.x, p.z)) continue; const g = ground(p.x, p.z); LM.add(new THREE.CylinderGeometry(.018, .022, 1.2, 7), { pos: [p.x, g + .45, p.z], color: '#6b5236' }); LM.add(new THREE.CylinderGeometry(.075, .06, .03, 12), { pos: [p.x, g + 1.05, p.z], color: '#6b5236' }); LM.add(new THREE.ConeGeometry(.11, .07, 12), { pos: [p.x, g + 1.29, p.z], color: '#6b5236' }); lamps.push({ p: [p.x, g + 1.15, p.z] }); }
  mk(LM, patch(lam(), { key: 'runlamp' })); const glowMat = new THREE.MeshBasicMaterial({ color: '#fff' }), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.062, 14, 10), glowMat, lamps.length); lamps.forEach((l, i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...l.p))); bulbs.computeBoundingSphere(); scene.add(bulbs);
  const lamp = new THREE.PointLight('#ffb866', 0, 9, 1.6); lamp.position.set(rk.x, gy + 1.5, rk.z); scene.add(lamp); // one light, carried along to the nearest lamp

  // ---- Your own tube ----
  const own = new Mesher(); ring(own, 0, new THREE.Matrix4().makeRotationX(Math.PI / 2)); for (const q of [-1, 1]) own.add(new THREE.TorusGeometry(.07, .013, 7, 16, Math.PI), { pos: [q * RT, rt - .01, 0], rot: [0, Math.PI / 2, 0], color: '#5b6b70' }); const tube = new THREE.Mesh(own.build(), rubber); tube.rotation.order = 'YXZ'; tube.castShadow = tube.receiveShadow = true; scene.add(tube);
  const start = 3.2, s = { on: false, s: start, o: 0, vo: 0, v: 0, spin: 0, ang: 0, h: 0, t: 0, sea: false, gone: 0, y: 0, pt: 0, rl: 0, bump: 0 }, pos = V3(), from = V3(), sp = V3(), seat = V3(); let P, audio, met = false, done = false, stage = 0;
  const reset = () => { s.on = false; s.sea = false; s.s = start; s.o = 0; s.v = 0; s.gone = 0; s.rl = s.pt = 0; const f = frame(start); pos.set(f.x, f.y + .07, f.z); s.y = pos.y; };
  reset(); spots.tube = sp.copy(pos); const grab = V3(); { const q = frame(start, HW + .4); grab.set(q.x, ground(q.x, q.z) + 1, q.z); }
  const thing = {
    tube: true, get r() { return s.on ? 2 : 3; }, get pos() { return s.on ? P.pos : s.sea || s.s !== start ? null : grab; }, get wet() { return false; },
    get label() { return !s.on ? 'Take a tube down to the sea' : s.t < 1 ? '' : s.sea ? 'Slip into the water' : 'Climb out'; },
    act(o) {
      if (!s.on) { s.on = true; s.t = 0; s.h = 0; stage = 0; from.copy(P.pos); P.tube = s; P.mode = 'tube'; P.vel.set(0, 0, 0); const f = frame(s.s + 4); P.yaw += wrap(f.a - P.yaw); P.pitch = -.12; s.ha = f.a; o.audio.splash(.4); if (!met) { met = true; o.find('The tube run'); } o.say('Lean back. The stream knows the way.', 5); return; }
      P.tube = null; const f = frame(s.s, s.sea ? 0 : (s.o >= 0 ? 1 : -1) * (F.hw + .5)); s.on = false; s.gone = .01; P.vel.set(0, 0, 0);
      if (s.sea) { const d = -ground(pos.x + .8, pos.z); P.pos.set(pos.x + .8, d < 1.1 ? 1.65 - d : .12, pos.z); P.mode = d < 1.1 ? 'walk' : 'swim'; o.audio.splash(.5); }
      else { P.pos.set(f.x, floorAt(f.x, f.z, ground(f.x, f.z) + .5) + 1.65, f.z); P.mode = 'walk'; o.audio.splash(.25); }
    },
  };
  function float(dt, mx, mz, t, still) {
    s.t = Math.min(1, s.t + dt / 1.3); let x, z, y, a, f; const go = s.t > .6;
    if (!s.sea) {
      f = frame(s.s, s.o); const quiet = 1.5 / f.hw, want = (.95 + clamp(f.slope, 0, .6) * 9.5) * quiet + mz * .7; if (go) s.v += (Math.max(.25, want) - s.v) * (1 - Math.exp(-dt * 1.1)); s.s += s.v * dt;
      const a0 = f.a, k = wrap(frame(s.s + 1.5).a - a0) / 1.5, lim = f.hw - RT - rt - .02; f = frame(s.s, s.o); // bends push you outwards, the water brings you back
      s.vo += (k * s.v * s.v * .9 + mx * 1.3 - s.o * .5 + Math.sin(t * .6 + s.s * .2) * .22 - s.vo * 1.1) * dt; s.o += s.vo * dt; s.bump -= dt;
      if (Math.abs(s.o) > lim) { const q = Math.sign(s.o); s.o = q * lim; if (s.vo * q > 0) { if (s.bump < 0) { audio?.paddle(clamp(s.vo * q * 2, .3, 1)); s.bump = .8; } s.spin -= q * s.vo * q * .5; s.vo *= -.45; } }
      f = frame(s.s, s.o); x = f.x; z = f.z; a = f.a; y = Math.max(f.y, sm(16, 6, RUN.len - s.s) > 0 ? waveH(x, z, t) : -9);
      s.pt = lerp(s.pt, -Math.atan(f.slope) * .8, 1 - Math.exp(-dt * 3)); if (s.s >= RUN.len - .6) { s.sea = true; s.dx = f.dx; s.dz = f.dz; s.x = x; s.z = z; s.out = 0; }
    } else { // out on the sea, slower and slower
      s.v *= Math.exp(-dt * .12); s.out += s.v * dt; if (s.out < 24 || shore(s.x, s.z) < 14) { s.v = Math.max(s.v, .8); } else s.v = Math.max(0, s.v - dt * .2); s.x += (s.dx * s.v + s.dz * -mx * .5) * dt; s.z += (s.dz * s.v + s.dx * mx * .5) * dt; x = s.x; z = s.z; y = waveH(x, z, t); a = Math.atan2(-s.dx, -s.dz); s.pt = lerp(s.pt, 0, dt);
      if (!done && s.out > 9) { done = true; } if (stage < 9 && s.out > 9) { stage = 9; this_.find?.('All the way to the sea'); this_.say?.(['From the hill to the sea, without lifting a finger.', 'All the way down. The stream is still running, if you would like to go again.'][Math.floor(Math.random() * 2)], 5.5); }
    }
    // The tube turns slowly, and your view turns with the stream
    const drift = still ? 0 : .16 * Math.sin(t * .21 + 1) + .1 * Math.sin(t * .47); s.spin += (drift - s.spin) * (1 - Math.exp(-dt * .8)); s.ang += s.spin * dt; const dh = wrap(a - s.ha) * (1 - Math.exp(-dt * 2.2)); s.ha += dh; P.yaw += dh + s.spin * dt * .35;
    const rough = s.sea ? .3 : clamp(F.slope * 3, .15, 1); s.y = lerp(s.y, y, 1 - Math.exp(-dt * 8)); s.rl = lerp(s.rl, clamp(-s.vo * .12, -.12, .12) + Math.sin(t * 2.1) * .02 * rough, 1 - Math.exp(-dt * 4));
    pos.set(x, s.y + .07 + Math.sin(t * 2.7 + s.s) * .018 * rough, z); seat.set(x, pos.y + SITS, z); const e = s.t * s.t * (3 - 2 * s.t); P.pos.lerpVectors(from, seat, e); if (s.t < 1) P.pos.y += Math.sin(Math.PI * e) * .2; P.vel.set(0, 0, 0);
  }
  const this_ = {
    s, frame, len: RUN.len, things: [thing], float, get roll() { return s.rl * .6; }, get rush() { return s.on && !s.sea ? clamp(s.v / 5) * .3 : 0; },
    update(dt, t, p, au, find, say) {
      P = p; audio = au; this_.find = find; this_.say = say; const far = Math.hypot(P.pos.x - pos.x, P.pos.z - pos.z);
      if (s.on) { if (!s.sea && stage === 0 && s.s > RUN.len * .4) { stage = 1; say('A quiet pool. The water takes its time here, too.', 4.5); } }
      else if (s.gone > 0) { s.gone += dt; if (s.sea) { s.x += s.dx * .1 * dt; s.z += s.dz * .1 * dt; pos.set(s.x, waveH(s.x, s.z, t) + .07, s.z); } if (s.gone > 6 && far > 9 || s.gone > 45) reset(); } // it finds its own way back to the spring
      else { const f = frame(start, .3 * Math.sin(t * .31)); pos.set(f.x, f.y + .07 + Math.sin(t * 1.3) * .012, f.z); s.ang += dt * .05; }
      tube.position.copy(pos); tube.rotation.set(-s.pt * .0 + Math.sin(t * 1.6) * .02, s.ang, s.rl); tube.visible = far < 160;
      const n = U.uNight.value; glowMat.color.setRGB(1, .74, .42).multiplyScalar(.35 + .4 * U.uDay.value + 2 * n); let b = null, bd = 30; if (n > .02) for (const l of lamps) { const d = Math.hypot(l.p[0] - P.pos.x, l.p[2] - P.pos.z); if (d < bd) { bd = d; b = l; } }
      if (b !== this_.lit) { lamp.intensity = Math.max(0, lamp.intensity - dt * 20); if (lamp.intensity === 0) { this_.lit = b; if (b) lamp.position.set(...b.p); } } else lamp.intensity = lerp(lamp.intensity, b ? n * 5 : 0, 1 - Math.exp(-dt * 3));
    },
  };
  return this_;
}
