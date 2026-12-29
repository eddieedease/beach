// Up in the trees: a sloth on a low branch by the jungle pool, who has all the time in the world, and fruit bats that stream
// out over the island at dusk and come home again at first light.
import * as THREE from 'three';
import { FALLS, GROVE, U, V3, Mesher, patch, ground, clamp, lerp } from './core.js';
import { spots } from './land.js';
import { sculpt, limb } from './models.js';

const UP = V3(0, 1, 0), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function sloth(scene) {
  // The branch grows from the big tree beside the pool (see falls.js), towards the stone you can sit on
  const W = (u, v, y) => { const [x, z] = FALLS.w(u, v); return V3(x, y, z); }, G = ground(...FALLS.w(-4, 11.5)), H = 8.5, f = .4, NU = V3(FALLS.nx, 0, FALLS.nz), NV = V3(FALLS.tx, 0, FALLS.tz);
  const root = W(-4, 11.5, G - .2 + H * f).addScaledVector(NU, -.08 * H * f * f).addScaledVector(NV, -.12 * H * f * f), goal = W(-6.4, 4.8, 0), d = goal.sub(root).setY(0).normalize(), side = V3(-d.z, 0, d.x), LEN = 4.6;
  const at = (s) => root.clone().addScaledVector(d, s).addScaledVector(side, .16 * Math.sin(s * 1.4)).addScaledVector(UP, .34 * Math.sin(Math.min(s / LEN, 1) * 2.2) - .02 * s * s * .5);
  const B = new Mesher(), LV = new Mesher(), bark = '#6a6052'; limb(B, Array.from({ length: 15 }, (_, i) => at(i / 14 * LEN).toArray()), .125, .04, bark, 9);
  let sd = 9; const rnd = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * sd / 2147483647; };
  for (const [s, q, l] of [[1.5, 1, .9], [2.6, -1, 1.0], [3.7, 1, .8], [4.6, -1, .5], [4.6, 1, .4]]) { const p = at(s), e = p.clone().addScaledVector(side, q * l).addScaledVector(d, l * .6).addScaledVector(UP, .35); limb(B, [p.toArray(), p.clone().lerp(e, .5).add(V3(0, .1, 0)).toArray(), e.toArray()], .034, .012, bark, 6);
    for (let i = 0; i < 46; i++) { const c = p.clone().lerp(e, rnd(.35, 1.1)).add(V3(rnd(-.3, .3), rnd(-.12, .3), rnd(-.3, .3))), a = V3(rnd(-1, 1), rnd(-.4, .2), rnd(-1, 1)).normalize(), b = a.clone().cross(UP).normalize(), L = rnd(.15, .25), n = V3(rnd(-.3, .3), 1, rnd(-.3, .3)).normalize(), col = ['#2f6a1f', '#3c7a26', '#467f2a', '#5a8f35'][i % 4]; LV.quad(c, c.clone().addScaledVector(a, L * .5).addScaledVector(b, L * .2), c.clone().addScaledVector(a, L), c.clone().addScaledVector(a, L * .5).addScaledVector(b, -L * .2), col, [.05, .1, .12, .1], n); } }
  const bm = new THREE.Mesh(B.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'slothbranch', bump: [.25, 1.4] })), lm = new THREE.Mesh(LV.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'slothleaf', vert: 'transformed.y+=aSway*sin(uTime*1.7+position.x*3.)*.3;', frag: 'totalEmissiveRadiance+=through(diffuseColor.rgb,vW)*.9;' })); bm.castShadow = lm.castShadow = true; bm.receiveShadow = true; scene.add(bm, lm);

  // ---- The sloth: head to +x, hanging from y = 0 ----
  const fur = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'slothfur', bump: [7, 1.1, 1], frag: 'float hr=texture2D(uNoise,vec2(vL.x*2.2+vL.z*3.,vL.y*13.+vL.z*9.)).r; diffuseColor.rgb*=.5+.95*hr;' }), g = new THREE.Group(); scene.add(g);
  const shag = (M, c, r, n, col) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996, v = V3(Math.cos(a) * q, y, Math.sin(a) * q), p = V3(c[0] + v.x * r[0], c[1] + v.y * r[1], c[2] + v.z * r[2]), h = V3(-.35 * Math.sign(v.x || 1) * .3, -1, v.z * .6).normalize(), w = v.clone().cross(h).normalize().multiplyScalar(.011), L = rnd(.045, .085), k = col[i % col.length]; M.tri(p.clone().add(w).addScaledVector(v, -.008), p.clone().sub(w).addScaledVector(v, -.008), p.clone().addScaledVector(h, L).addScaledVector(v, .014), [k, k, col[(i + 1) % col.length]], [0, 0, 0], v); } };
  const C = ['#9b8767', '#87745a', '#a8946f', '#7c7352', '#8c8a5c'], b0 = new Mesher(); b0.add(sculpt(12, (v) => V3(v.x * .27, v.y * .155 * (1 + .12 * Math.cos(v.x * 2)), v.z * .165)), { pos: [0, -.4, 0], color: (o) => (o.y > .04 ? '#a8946f' : '#8a775a') }); shag(b0, [0, -.4, 0], [.27, .16, .165], 620, C);
  const body = new THREE.Mesh(b0.build(), fur); body.castShadow = true; g.add(body);
  const h0 = new Mesher(), cream = '#e2d3ae', dk = '#4d3b2a'; h0.add(sculpt(12, (v) => V3(v.x * .098, v.y * .1, v.z * .105)), { color: C[0] }); shag(h0, [-.02, .012, 0], [.095, .1, .104], 260, C);
  h0.add(sculpt(12, (v) => V3(v.x * .05, v.y * .074, v.z * .083)), { pos: [.066, -.006, 0], color: (o) => { const z = Math.abs(o.z), y = o.y; return z > .024 && Math.abs(y - .012 + (z - .03) * .55) < .0165 ? dk : cream; } });
  for (const q of [-1, 1]) { h0.add(new THREE.SphereGeometry(.0125, 16, 12), { pos: [.1035, .009, q * .036], color: '#17100b' }); h0.add(new THREE.SphereGeometry(.0034, 8, 6), { pos: [.1135, .0145, q * .034], color: '#ffffff' }); } h0.add(sculpt(8, (v) => V3(v.x * .015, v.y * .0125, v.z * .02)), { pos: [.117, -.018, 0], color: '#33241c' }); limb(h0, [-1, -.6, -.2, .2, .6, 1].map((k) => [.1135 - .022 * k * k, -.044 + .013 * k * k, k * .034]), .0028, .0028, '#3a281d', 5); // a permanent smile
  const head = new THREE.Mesh(h0.build(), fur); head.castShadow = true; head.position.set(.335, -.36, 0); g.add(head);
  // Arms and legs: one furry piece each, stretched from the shoulder to where the claws hold on
  const a0 = new Mesher(); a0.add(sculpt(9, (v) => V3(v.x * (.052 + .012 * Math.sin(v.y * 2.6)), v.y * .54 + .5, v.z * .05)), { color: '#8f7c5e' }); shag(a0, [0, .5, 0], [.052, .5, .05], 190, C); const ag = a0.build(), c0 = new Mesher(); c0.add(sculpt(7, (v) => V3(v.x * .042, v.y * .05, v.z * .045)), { color: '#87745a' }); for (const q of [-1, 0, 1]) limb(c0, [[0, .03, q * .024], [.012, .085, q * .025], [.0, .135, q * .025 + .02], [-.035, .15, q * .025 + .03]], .0095, .004, '#d8cba6', 6); const cg = c0.build();
  const limbs = [[.2, .12, .30], [.2, -.12, .16], [-.19, .11, -.12], [-.19, -.11, -.28]].map(([x, z, hx], i) => { const a = new THREE.Mesh(ag, fur), c = new THREE.Mesh(cg, fur); a.castShadow = true; g.add(a, c); return { a, c, s: V3(x, -.36, z), hx, i, w: 0 }; });
  g.scale.setScalar(1.18); let s = 2.1, dir = 1, rest = 6, wave = -1, still = 0, wait = 0, met = false, hy = 0, hp = 0, walk = 0; const X = V3(), Z = V3(), mm = new THREE.Matrix4(), T = V3(), q = V3(), pos = at(s); spots.sloth = g.position;
  return { g, at, get wave() { return wave; }, update(dt, t, P, audio, find, say) {
    const dist = g.position.distanceTo(P.pos), first = g.position.lengthSq() === 0; if (dist > 60 && !first) { g.visible = dist < 140; return; } g.visible = true;
    rest -= dt; if (rest < -26) { rest = 12 + Math.random() * 14; } const v = rest < 0 && wave < 0 ? .042 : 0; s += dir * v * dt; walk += v * dt; if (s > 3.5) dir = -1; if (s < 1.5) dir = 1;
    pos.copy(at(s)); X.subVectors(at(s + .3), at(s - .3)).normalize(); Z.crossVectors(X, UP).normalize(); mm.makeBasis(X, q.crossVectors(Z, X), Z); g.quaternion.setFromRotationMatrix(mm); g.position.copy(pos); g.updateMatrixWorld();
    const sp = P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z); still = dist < 7.5 && sp < .5 ? still + dt : 0; wait -= dt; if (still > 3 && wave < 0 && wait < 0) { wave = 0; wait = 40; } if (wave >= 0 && (wave += dt) > 13) wave = -1;
    // Hands: each lets go in turn, one slow reach at a time
    for (const l of limbs) { const c = ((walk * dir / .34 + [0, .5, .75, .25][l.i]) % 1 + 1) % 1, st = c < .75 ? lerp(.17, -.17, c / .75) : lerp(-.17, .17, (c - .75) / .25), lift = c > .75 ? Math.sin((c - .75) * 4 * Math.PI) * .07 : 0; T.set(l.hx + st * .9, .02 - lift, l.s.z * .25);
      const w = l.i === 0 && wave >= 0 ? clamp(wave / 3.2) * clamp((13 - wave) / 3.2) : 0, k = w * w * (3 - 2 * w); if (k > 0) { q.set(.5, -.13 + .05 * Math.sin(wave * 1.1), .4 + .16 * Math.sin(wave * 1.5)); T.lerp(q, k); }
      l.a.position.copy(l.s); q.subVectors(T, l.s); const L = q.length(); l.a.quaternion.setFromUnitVectors(UP, q.normalize()); l.a.scale.set(1, L, 1); l.c.position.copy(T); l.c.quaternion.copy(l.a.quaternion); }
    body.rotation.x = .05 * Math.sin(t * .5); body.scale.set(1, 1 + .018 * Math.sin(t * .8), 1);
    q.copy(P.pos); g.worldToLocal(q).sub(head.position); const see = dist < 13, ty = see ? clamp(Math.atan2(-q.z, q.x), -1.9, 1.9) : .5 * Math.sin(t * .11), tp = see ? clamp(Math.atan2(q.y, Math.hypot(q.x, q.z)), -.9, .4) : -.1, e = 1 - Math.exp(-dt * .7); hy += (ty - hy) * e; hp += (tp - hp) * e; head.rotation.set(.12 * Math.sin(t * .23), hy, hp, 'YZX');
    if (!met && dist < 9 && wave > 4.5) { met = true; find('The sloth'); say('A sloth. He saw you a while ago; he is waving now.', 5.5); }
  } };
}

// ---- Fruit bats ----
function batGeo() {
  const M = new Mesher(), fur = '#4a2f1f', sk = '#2a1f1b', sk2 = '#4b352b'; M.add(sculpt(6, (v) => V3(v.x * .13, v.y * .055, v.z * .055)), { color: (o) => (o.x > .06 ? '#a8693a' : fur) }); M.add(sculpt(6, (v) => V3(v.x * .05, v.y * .036, v.z * .034)), { pos: [.155, .012, 0], color: '#6b432b' }); for (const q of [-1, 1]) M.add(new THREE.ConeGeometry(.013, .04, 6), { pos: [.14, .055, q * .02], color: sk });
  for (const q of [-1, 1]) { // the wing: arm, wrist and long fingers with skin between them
    const tip = [[.13, .30], [.05, .62], [-.10, .53], [-.19, .36], [-.18, .17], [-.12, .03]], wr = [.13, .30], n = V3(0, 1, 0); const p = ([x, z]) => V3(x, .01, q * z); for (let i = 1; i < 4; i++) { const m = [(tip[i][0] + tip[i + 1][0]) / 2 + .035, (tip[i][1] + tip[i + 1][1]) / 2 - .02]; M.quad(p(wr), p(tip[i]), p(m), p(tip[i + 1]), [sk2, sk, sk, sk], [wr[1], tip[i][1], m[1], tip[i + 1][1]], n); } M.quad(p(wr), p(tip[4]), p([-.13, .1]), p(tip[5]), [sk2, sk, sk, sk], [wr[1], tip[4][1], .1, .03], n); M.quad(p(wr), p(tip[5]), p([.09, .03]), p([.12, .15]), [sk2, sk, sk, sk2], [wr[1], .03, .03, .15], n); limb(M, [[.08, .015, q * .03], [.1, .015, q * .16], [.13, .015, q * .3], [.05, .012, q * .62]], .009, .003, sk2, 5); }
  // sway follows z, so the limb gets it as well
  const g = M.build(), P = g.attributes.position, S = g.attributes.aSway; for (let i = 0; i < P.count; i++) S.setX(i, Math.abs(P.getZ(i)) > .056 ? Math.abs(P.getZ(i)) : 0); return g;
}
function bats(scene) {
  const N = 72, m = new THREE.InstancedMesh(batGeo(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'bat', vert: 'float bt=uTime*(8.+fract(ph*.37)*2.)+ph*2.3, fl=sin(bt)*.75+.12, f2=sin(bt-.9)*.6; if(aSway>0.){ float q=sign(position.z), a=aSway, i=min(a,.3), o=max(a-.3,0.); transformed.z=q*(i*cos(fl)+o*cos(fl+f2)); transformed.y+=i*sin(fl)+o*sin(fl+f2); }' }), N); m.frustumCulled = false; m.visible = false; scene.add(m);
  const [rx, rz] = FALLS.w(9, -11.2), y0 = ground(rx, rz) + 9.5, way = new THREE.CatmullRomCurve3([V3(rx, y0, rz), V3(rx + 8, y0 + 4, rz + 14), V3(62, 21, 46), V3(28, 24, 72), V3(-12, 25, 74), V3(-40, 22, 46), V3(GROVE.x - 6, 17, 14), V3(GROVE.x - 22, 18, -20), V3(-120, 30, -52), V3(-230, 48, -70)]), LEN = way.getLength(), SPEED = 7.5;
  const L = Array.from({ length: N }, (_, i) => ({ d: Math.pow(i / N, .85) * 26 + Math.random() * 2, x: (Math.random() - .5) * 11, y: (Math.random() - .5) * 5, h: Math.random() * 6.28, s: .85 + Math.random() * .5 })), p = V3(), q = V3(), X = V3(), Z = V3(), Y = V3(), S = V3(), mm = new THREE.Matrix4();
  let was = null, T = -1, back = false, met = false, seen = 0; spots.bats = [V3(0, -99, 0)];
  const place = (b, u, t, out) => { way.getPointAt(clamp(u), out); const k = clamp(u * 9) * clamp((1 - u) * 9 + .4); out.x += (b.x + 1.8 * Math.sin(t * .9 + b.h)) * k; out.z += (b.x * .4 + 1.8 * Math.cos(t * .8 + b.h * 2)) * k; out.y += (b.y + .9 * Math.sin(t * 1.3 + b.h * 3)) * k; return out; };
  return { mesh: m, go(b = false) { T = 0; back = b; }, get T() { return T; }, update(dt, t, P, cam, find, say) {
    const n = U.uNight.value; if (was !== null) { if (was < .1 && n >= .1) { T = 0; back = false; } if (was > .5 && n <= .5) { T = 0; back = true; } } was = n; if (T < 0) return; T += dt;
    let any = false, best = 0; for (let i = 0; i < N; i++) { const b = L[i], u0 = (T - b.d) * SPEED / LEN, on = u0 > 0 && u0 < 1, u = back ? 1 - u0 : u0; if (!on) { mm.makeScale(.0001, .0001, .0001).setPosition(0, -60, 0); m.setMatrixAt(i, mm); if (u0 < 1) any = true; continue; } any = true;
      place(b, u, t, p); place(b, u + (back ? -.004 : .004), t + .25, q); X.subVectors(q, p).normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); mm.makeBasis(X, Y, Z).scale(S.setScalar(b.s * 1.5)).setPosition(p); m.setMatrixAt(i, mm);
      if (!met && p.distanceTo(cam.position) < 95) { q.subVectors(p, cam.position).normalize(); S.set(0, 0, -1).applyQuaternion(cam.quaternion); if (q.dot(S) > .8) best++; } if (i === 8) spots.bats[0].copy(p); }
    m.visible = any && U.uUnder.value < .5; m.instanceMatrix.needsUpdate = true; if (!any) T = -1;
    seen = best > 3 && m.visible ? seen + dt : 0; if (!met && seen > 1.2) { met = true; find('Bats at dusk'); say(back ? 'The fruit bats, coming home to sleep. Their day is over; yours is just starting.' : 'Fruit bats, setting out for the evening. They carry the seeds of the whole forest.', 6); }
  } };
}

export function buildCanopy(scene) {
  const s = sloth(scene), b = bats(scene);
  return { sloth: s, bats: b, update(dt, t, P, cam, audio, find, say) { s.update(dt, t, P, audio, find, say); b.update(dt, t, P, cam, find, say); } };
}
