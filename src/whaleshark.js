// A whale shark, nine metres long and in no hurry at all. Swim out into the open blue and after a while a pale shape
// comes out of the haze, passes close by, and keeps you company in wide slow circles before she goes on her way.
import * as THREE from 'three';
import { V3, ground, patch, Mesher, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';
import { fin } from './visitors.js';
import { movers } from './collide.js';
import { fishGeo } from './reef.js';

const L = 9, R = 6.5; // her length, and how wide she circles you
// Half width, height above and height below the middle, from the blunt mouth (0) to the root of the tail (1)
const FORM = [[0, .80, .17, .17], [.012, .9, .24, .23], [.05, 1.0, .38, .33], [.13, 1.08, .58, .48], [.25, 1.1, .78, .62], [.38, 1.0, .86, .66], [.52, .8, .76, .58], [.66, .54, .56, .42], [.8, .31, .36, .26], [.92, .17, .21, .15], [1, .09, .15, .11]];
const form = (u) => { let i = 0; while (i < FORM.length - 2 && FORM[i + 1][0] < u) i++; const a = FORM[i], b = FORM[i + 1], k = clamp((u - a[0]) / (b[0] - a[0])); return [1, 2, 3].map((q) => lerp(a[q], b[q], k)); };

function geo() {
  const S = 60, N = 48, pos = [], fl = [], idx = [];
  for (let i = 0; i <= S; i++) {
    const u = (i / S) ** 1.25, [w, up, dn] = form(u);
    for (let j = 0; j <= N; j++) {
      const a = j / N * 6.2832, s = Math.sin(a), c = Math.cos(a), sq = (v, p) => Math.sign(v) * Math.abs(v) ** p;
      // three long ridges down each flank, which every whale shark has
      const el = Math.atan2(s, Math.abs(c)), ridge = [.35, .72, 1.08].reduce((k, q) => k + Math.exp(-(((el - q) / .06) ** 2)), 0) * .028 * clamp((u - .12) * 6) * clamp((1 - u) * 3);
      pos.push(L * (.5 - u), sq(s, s < 0 ? .8 : .92) * (s < 0 ? dn : up) * (1 + ridge), sq(c, .9) * w * (1 + ridge)); fl.push(0);
    }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const A = i * (N + 1) + j, B = A + N + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('aSway', new THREE.Float32BufferAttribute(fl, 1)); body.setIndex(idx); body.computeVertexNormals();
  { const n = body.attributes.normal; for (let i = 0; i <= S; i++) { const A = i * (N + 1), B = A + N; const v = V3().fromBufferAttribute(n, A).add(V3().fromBufferAttribute(n, B)).normalize(); n.setXYZ(A, v.x, v.y, v.z); n.setXYZ(B, v.x, v.y, v.z); } } // no seam along her side
  // Fins, tail, the wide dark mouth and small eyes
  const M = new Mesher(), g = '#46586a', e = '#5a6d7e';
  fin(M, V3(-.35, .78, 0), V3(-1.35, .6, 0), V3(-1.45, 1.6, 0), g, e, 9); fin(M, V3(-2.3, .42, 0), V3(-2.75, .32, 0), V3(-2.85, .72, 0), g, e);
  for (const q of [1, -1]) { fin(M, V3(2.2, -.28, q * .95), V3(1.15, -.36, q * .85), V3(.55, -.75, q * 2.5), g, e, 9); fin(M, V3(-1.5, -.35, q * .3), V3(-1.95, -.3, q * .24), V3(-2.15, -.55, q * .68), g, e); }
  fin(M, V3(-4.15, .1, 0), V3(-4.52, .02, 0), V3(-5.75, 1.75, 0), g, e, 9); fin(M, V3(-4.2, -.06, 0), V3(-4.52, -.02, 0), V3(-5.15, -.95, 0), g, e, 9);
  const lip = new THREE.SphereGeometry(1, 28, 10);
  M.add(lip, { pos: [L * .5 - .005, 0, 0], scale: [.05, .165, .79], color: '#8f9da6' }); M.add(lip, { pos: [L * .5 + .02, -.015, 0], scale: [.045, .1, .7], color: '#0d1318' });
  for (const q of [1, -1]) { M.add(lip, { pos: [L * .5 - .42, .0, q * .985], scale: .05, color: '#0a0c0f' }); for (let k = 0; k < 5; k++) M.add(new THREE.BoxGeometry(.012, .42 - k * .03, .02), { pos: [L * .5 - 1.35 - k * .17, .06, q * (1.085 - k * .001)], rot: [q * -.08, 0, .12], color: '#33434f' }); }
  return [body, M.build()];
}

export function buildWhaleShark(scene) {
  const [body, fins] = geo();
  const swim = `float tl=smoothstep(1.6,-5.2,position.x), wv=uTime*.95; transformed.z+=sin(wv+position.x*.55)*.95*tl*tl; `; // the slow sweep of her tail
  const spot = (p) => `{ vec2 c=${p}, id=floor(c), f=fract(c)-.5; float h=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5), h2=fract(h*57.3); f+=vec2(h-.5,h2-.5)*.34;
      float dots=smoothstep(.30,.20,length(f)/(.75+.45*h2)); pale=max(pale,dots); }`;
  const bmat = patch(new THREE.MeshLambertMaterial({ color: '#40525f' }), {
    key: 'whaleshark', vert: swim, bump: [.35, .25, 1],
    frag: `float el=atan(vL.y+.06,abs(vL.z)), pale=0., n=texture2D(uNoise,vL.xz*.22).r, head=smoothstep(2.2,3.2,vL.x);
      ${spot('vec2(vL.x*mix(2.9,5.6,head),(vL.y-abs(vL.z))*mix(3.1,5.4,head)+sign(vL.z)*9.)')}
      float bar=smoothstep(.09,.03,abs(fract(vL.x*1.45+n*.25)-.5))*.42*(1.-head); pale=max(pale,bar); /* pale bars between the rows of spots: her own checkerboard */
      vec3 back=diffuseColor.rgb*(.75+.5*n); back=mix(back,vec3(.70,.76,.76),pale*.8);
      float belly=smoothstep(-.12,-.42,el+(n-.5)*.15); diffuseColor.rgb=mix(back,vec3(.80,.83,.82),belly);`,
  });
  const fmat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'whalesharkfin', vert: swim, frag: `if(vL.x<4.1&&diffuseColor.b>.04){ float pale=0.; ${spot('vec2(vL.x*4.4,(vL.y+abs(vL.z))*4.4)')} diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.66,.72,.73),pale*.7); }`,
  });
  const g = new THREE.Group(), m1 = new THREE.Mesh(body, bmat), m2 = new THREE.Mesh(fins, fmat); m1.castShadow = m2.castShadow = true; m1.frustumCulled = m2.frustumCulled = false; g.add(m1, m2); g.visible = false; scene.add(g);
  // Golden pilot fish at her nose, and three remoras holding on underneath
  const pg = fishGeo({ S: 10, R: 8, H: .16, W: .12, nose: .55, dorsal: .3, fork: .7, tail: '#3a4048', fin: '#c9b46a', paint: (u, v) => (Math.sin(u * 34) > .3 ? '#2b3138' : v < -.3 ? '#f4efd8' : '#dcc878') });
  const pm = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'pilot', vert: 'transformed.z+=sin(uTime*9.+modelMatrix[3].x*3.+position.x*4.5)*smoothstep(.35,-.75,position.x)*.12;' });
  const pilots = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(pg, pm); m.scale.setScalar(rnd(.22, .34)); g.add(m); return { m, o: i < 5 ? V3(rnd(4.7, 5.5), rnd(-.5, .35), rnd(-1, 1)) : V3(rnd(.5, 2.5), -1, rnd(-.8, .8)), p: rnd(6) }; });
  const rg = fishGeo({ S: 10, R: 8, H: .07, W: .08, nose: .4, dorsal: .3, fork: .2, tail: '#59636a', fin: '#59636a', paint: (u, v) => (Math.abs(v) < .3 ? '#d8dcda' : '#59636a') });
  for (const [x, z] of [[1.6, .25], [.7, -.3], [2.3, -.1]]) { const u = .5 - x / L, m = new THREE.Mesh(rg, pm); m.position.set(x, -form(u)[2] - .03, z); m.scale.setScalar(.55); g.add(m); }

  // ---- How she swims: she turns slowly and never stops. Far away she heads for you; close by she circles ----
  const pos = V3(0, -99, 0), dir = V3(1, 0, 0), to = V3(), want = V3(), tmp = V3();
  const solids = [3.4, 1.9, .3, -1.3].map((x, i) => { const o = { p: V3(0, -99, 0), r: [.75, .95, .9, .65][i], x }; movers.push(o); return o; });
  spots.whaleshark = pos;
  let state = 'away', wait = 22, T = 0, side = 1, vy = 0, met = false, bank = 0;
  const hide = () => { state = 'away'; g.visible = false; pos.y = -99; solids.forEach((s) => s.p.set(0, -99, 0)); };
  return {
    pos, get state() { return state; }, come() { wait = 0; },
    update(dt, t, P, under, find, say) {
      const px = P.pos.x, pz = P.pos.z, deep = P.mode === 'swim' && ground(px, pz) < -4.6 && ground(px, pz) > -20; // not down the blue hole
      if (state === 'away') {
        if (deep) wait -= dt; if (wait > 0 || !deep) return;
        const a = Math.atan2(pz, px) + (rnd() < .5 ? -1 : 1) * rnd(.7, 1.3), x = px + Math.cos(a) * 62, z = pz + Math.sin(a) * 62; // out of the haze, from along the deep side
        if (ground(x, z) > -4.6) { wait = 2; return; }
        pos.set(x, ground(x, z) + 2.6, z); dir.set(px - x, 0, pz - z).normalize(); side = rnd() < .5 ? -1 : 1; state = 'here'; T = 0; vy = 0; g.visible = true;
      }
      T += dt; to.set(px - pos.x, 0, pz - pos.z); const d = to.length() || 1; to.multiplyScalar(1 / d);
      const leave = T > 130 || !deep;
      want.set(-to.z * side, 0, to.x * side).multiplyScalar(clamp(1.4 - Math.abs(d - R) / 14, .12, 1)).addScaledVector(to, leave ? -1.4 : clamp((d - R) / 6, -1.2, 1.2));
      // Keep to deep water: feel ahead and lean away from the shallows
      tmp.copy(pos).addScaledVector(dir, 9); const shoal = clamp((ground(tmp.x, tmp.z) + 5.4) / 1.2); if (shoal > 0) { const r = Math.hypot(pos.x, pos.z); want.x += pos.x / r * shoal * 2.2; want.z += pos.z / r * shoal * 2.2; }
      want.normalize(); const turn = Math.atan2(dir.x * want.z - dir.z * want.x, dir.x * want.x + dir.z * want.z), rate = clamp(turn * .8, -.2, .2), c = Math.cos(rate * dt), s = Math.sin(rate * dt);
      dir.set(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c).normalize(); bank = lerp(bank, rate * 1.1, dt * .8);
      const sp = 1.45 + clamp((d - 16) / 30) * 1.3; pos.addScaledVector(dir, sp * dt);
      const gy = Math.max(-8, ground(pos.x, pos.z), ground(tmp.x, tmp.z)) + 1.15, y = Math.max(gy, Math.min(-1.75, clamp(P.pos.y - .3, gy, -1.75))); // never through the sand, and only just under the surface
      vy = lerp(vy, clamp((y - pos.y) * .25, -.35, .35), dt); pos.y += vy * dt;
      g.position.copy(pos); g.rotation.set(bank, Math.atan2(-dir.z, dir.x), Math.atan2(vy, sp), 'YZX'); g.updateMatrixWorld();
      for (const o of solids) o.p.set(o.x, 0, 0).applyMatrix4(g.matrixWorld);
      pilots.forEach((f, i) => f.m.position.set(f.o.x + Math.sin(t * .7 + f.p) * .25, f.o.y + Math.sin(t * 1.1 + f.p * 2) * .1, f.o.z + Math.cos(t * .9 + f.p + i) * .2));
      if (!met && under && d < 13) { met = true; find('The whale shark'); say('A whale shark, as long as a bus and as gentle as the sea. She only eats plankton.', 7); }
      if (leave && d > 64) { hide(); wait = rnd(80, 140); }
    },
  };
}
