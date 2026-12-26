// Visitors in the blue: blacktip reef sharks that patrol the reefs, shy and graceful, keeping their distance; and a pod
// of bottlenose dolphins that now and then finds you under water and swims a few slow circles round you before going.
import * as THREE from 'three';
import { A0, V3, at, ground, patch, Mesher, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';

const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();
// A body lofted along +x (nose at +L/2): r(u) is the radius from nose (0) to tail (1); paint(u, s) gets s = -1 belly .. 1 back
export function loft(M, L, r, { tall = 1.1, belly = .8, paint, S = 30, R = 14 }) {
  const P = (i, j) => { const u = i / S, a = j / R * 6.2832, k = r(u), s = Math.sin(a); return V3(L * (.5 - u), s * k * (s < 0 ? belly : tall), Math.cos(a) * k); };
  const C = (i, j) => paint(i / S, Math.sin(j / R * 6.2832));
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) M.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [C(i, j), C(i + 1, j), C(i + 1, j + 1), C(i, j + 1)]);
}
// A curved fin in a plane: base from a to b, tip at t, bowed back a little
export function fin(M, a, b, t, color, tipColor = color, n = 6) {
  const q = (u, v) => { const base = V3().lerpVectors(a, b, u); return base.lerp(t, v * (1 - u * .35)).add(V3().subVectors(b, a).multiplyScalar(v * v * .25)); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = (v) => (v > .75 ? tipColor : color); M.quad(q(i / n, j / n), q((i + 1) / n, j / n), q((i + 1) / n, (j + 1) / n), q(i / n, (j + 1) / n), [c(j / n), c(j / n), c((j + 1) / n), c((j + 1) / n)]); }
}

function sharkGeo() {
  const M = new Mesher(), L = 1.6, back = '#7f8b90', tip = '#16191b';
  const r = (u) => .135 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * .95 + .02), .62)), .9) + .012;
  loft(M, L, r, { tall: 1.15, belly: .75, paint: (u, s) => (u < .04 ? '#8b979c' : s < -.25 ? mix('#f2f2ee', '#dfe4e2', u) : s < .05 ? mix('#c6ced0', back, (s + .25) * 4) : mix(back, '#6e7a80', s)) });
  for (const q of [1, -1]) { M.add(new THREE.SphereGeometry(.012, 6, 4), { pos: [L * .5 - .17, .03, q * .062], color: '#0b0c0e' }); for (let g = 0; g < 4; g++) M.add(new THREE.BoxGeometry(.004, .05, .004), { pos: [L * .5 - .33 - g * .03, 0, q * .105], color: '#5a666b' }); } // eyes and gill slits
  fin(M, V3(.12, .14, 0), V3(-.12, .12, 0), V3(-.12, .4, 0), back, tip); // dorsal with its black tip
  fin(M, V3(-.43, .07, 0), V3(-.52, .055, 0), V3(-.54, .14, 0), back, tip); // second dorsal
  for (const q of [1, -1]) fin(M, V3(.28, -.06, q * .09), V3(.14, -.07, q * .09), V3(.02, -.17, q * .38), back, tip); // pectorals
  fin(M, V3(-.7, .02, 0), V3(-.8, .01, 0), V3(-1.08, .38, 0), back, tip); fin(M, V3(-.72, -.01, 0), V3(-.8, -.01, 0), V3(-.94, -.2, 0), back, tip); // tail: the upper lobe long
  return M.build();
}
function dolphinGeo() {
  const M = new Mesher(), L = 2.3, back = '#56687a', side = '#8a9aa8';
  const r = (u) => (u < .07 ? .04 + .03 * u / .07 : .07 + .14 * Math.pow(Math.sin(Math.PI * clamp((u - .07) / .93 * .92 + .04) ** .75), .85)) * (1 - .55 * clamp((u - .8) * 5)) + .01;
  loft(M, L, r, { tall: 1.05, belly: .92, paint: (u, s) => (s < -.35 ? mix('#e6ebee', '#d9e0e4', u) : s < .1 ? mix('#dfe5e9', side, (s + .35) * 2.2) : mix(side, back, (s - .1) * 2.5 + (u > .3 && u < .7 ? .25 : 0))) });
  for (const q of [1, -1]) M.add(new THREE.SphereGeometry(.014, 6, 4), { pos: [L * .5 - .3, .02, q * .095], color: '#0b0c0e' });
  M.add(new THREE.SphereGeometry(.02, 6, 4), { pos: [L * .5 - .5, .21, 0], color: '#3a4652' }); // the blowhole
  fin(M, V3(-.05, .2, 0), V3(-.38, .17, 0), V3(-.42, .5, 0), back); // a hooked dorsal fin
  for (const q of [1, -1]) { fin(M, V3(.62, -.1, q * .11), V3(.5, -.12, q * .11), V3(.36, -.24, q * .38), back); fin(M, V3(-1.03, 0, q * .02), V3(-1.12, 0, q * .02), V3(-1.3, .01, q * .34), back); } // flippers and flukes
  return M.build();
}

export function buildVisitors(scene) {
  // ---- Blacktip reef sharks ----
  const smat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'shark', vert: 'float tl=smoothstep(.3,-.95,position.x), w=uTime*2.3+modelMatrix[3].x*.7; transformed.z+=sin(w-position.x*2.6)*.16*tl*tl+sin(w)*.02;',
  });
  const sg = sharkGeo(), sharks = [[A0 + .55, 60, 16], [A0 - .45, 85, 18], [A0 + 2.5, 70, 14], [A0 - 1.9, 66, 15]].map(([a, s, r], i) => {
    const m = new THREE.Mesh(sg, smat); m.castShadow = true; m.scale.setScalar(rnd(.9, 1.15)); scene.add(m);
    return { m, a, s, r, q: rnd(6.3), w: (i % 2 ? -1 : 1) * .75 / r, off: V3(), prev: V3(), h: rnd(1.3, 2.4) };
  });
  spots.sharks = sharks.map((s) => s.m.position);

  // ---- The dolphin pod ----
  const dmat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'podDolphin', vert: 'float tl=smoothstep(.2,-1.2,position.x), w=uTime*2.+modelMatrix[3].z*.5; transformed.y+=sin(w-position.x*1.6)*.17*tl*tl;',
  });
  const dg = dolphinGeo(), pod = [0, 1, 2].map((i) => { const m = new THREE.Mesh(dg, dmat); m.visible = false; m.scale.setScalar(i === 2 ? .7 : rnd(.95, 1.05)); scene.add(m); return { m, prev: V3(), roll: 0 }; }); // a young one swims with them
  spots.pod = pod.map((d) => d.m.position);
  let visit = -1, wait = 45, anchor = V3(), from = 0, met = false, seen = false, close = 99;
  const look = V3(), tmp = V3(), face = (m, p, prev, roll = 0) => { look.subVectors(p, prev); if (look.lengthSq() > 1e-8) m.rotation.set(roll, Math.atan2(-look.z, look.x), Math.atan2(look.y, Math.hypot(look.x, look.z)), 'YZX'); };

  return {
    get close() { return close; },
    update(dt, t, P, under, find, say) {
      // Sharks: slow loops over their own patch of reef; if you come near they bend their path away
      let ns = 99;
      for (const s of sharks) {
        s.q += dt * s.w; const [cx, cz] = at(s.a, s.s), x = cx + Math.cos(s.q) * s.r + Math.sin(s.q * 2.3) * 2.5, z = cz + Math.sin(s.q) * s.r * .8, g = ground(x, z);
        const p = V3(x, Math.min(-1.2, g + s.h + Math.sin(s.q * 3) * .4), z).add(s.off), d = p.distanceTo(P.pos);
        tmp.subVectors(p, P.pos).setY(0); s.off.lerp(d < 6 && under ? tmp.normalize().multiplyScalar(6 - d + s.off.length()) : V3(), dt * (d < 6 ? .8 : .1)); s.off.clampLength(0, 8);
        s.prev.copy(s.m.position); s.m.position.lerp(p, s.prev.lengthSq() ? Math.min(1, dt * 2) : 1); face(s.m, s.m.position, s.prev); ns = Math.min(ns, d);
      }
      if (under && ns < 9 && !seen) { seen = true; find('A reef shark'); say('A blacktip reef shark: shy, graceful, and keeping its distance.', 5); }

      // Dolphins: after a while in the water they come looking for you
      const g0 = ground(P.pos.x, P.pos.z);
      if (visit < 0) { if (P.mode === 'swim' && g0 < -3 && g0 > -20) wait -= dt; if (wait < 0) { visit = 0; anchor.copy(P.pos); from = rnd(6.3); } }
      close = 99;
      if (visit >= 0) {
        visit += dt; anchor.lerp(P.pos, dt * .25); const T = visit, IN = 9, STAY = 24, OUT = 10;
        pod.forEach((d, i) => {
          const ease = (k) => k * k * (3 - 2 * k), Rr = T < IN ? lerp(40, 4.2 + i * .7, ease(T / IN)) : T < IN + STAY ? 4.2 + i * .7 + Math.sin(T * .7 + i) * .6 : lerp(4.5, 45, ease(clamp((T - IN - STAY) / OUT)));
          const a = from + T * (T < IN ? .12 : .32) + i * .75, y = clamp(anchor.y + Math.sin(T * .9 + i * 1.7) * .7 + (i === 2 ? -.3 : 0), Math.max(-8, ground(anchor.x, anchor.z)) + 1, -.7);
          const p = V3(anchor.x + Math.cos(a) * Rr, y, anchor.z + Math.sin(a) * Rr);
          d.m.visible = true; d.prev.copy(d.m.position); d.m.position.copy(p); d.roll = i === 0 && T > IN + 6 && T < IN + 12 ? (T - IN - 6) / 6 * 6.283 : 0; // one rolls over to look at you
          face(d.m, p, d.prev.lengthSq() ? d.prev : p.clone().sub(V3(1, 0, 0)), d.roll); close = Math.min(close, p.distanceTo(P.pos));
        });
        if (!met && T > IN && close < 7 && under) { met = true; find('Dolphins came to play'); say('Dolphins. They circle you slowly, watching with a bright eye.', 6); }
        if (T > IN + STAY + OUT || (P.mode !== 'swim' && T < IN)) { visit = -1; wait = rnd(120, 200); pod.forEach((d) => (d.m.visible = false)); }
      }
    },
  };
}
