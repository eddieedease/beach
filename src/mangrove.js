// The mangrove lagoon, on the quiet shore between the waterfall stream and the kite beach. Still, knee-deep water between
// arching roots, a nursery for baby fish, mudskippers on their bank, and a low plank walk to a place to sit. After dark the
// fireflies blink all at random, until you have been still for a while: then, one by one, they fall into step.
import * as THREE from 'three';
import { LAGOON, U, V3, SWAY, Mesher, patch, scatter, at, ground, reshape, clamp, lerp, sm } from './core.js';
import { solid } from './collide.js';
import { spots, regrade } from './land.js';
import { limb, sculpt } from './models.js';
import { fishGeo } from './reef.js';

let seed = 41; const rnd = (a = 1, b) => { if (b === undefined) { b = a; a = 0; } seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = (l) => l[Math.floor(rnd(l.length))]; // its own dice
const R0 = Math.hypot(LAGOON.x, LAGOON.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const W = (l, s) => at(LAGOON.a + l / R0, s), LS = (x, z) => { const a = Math.atan2(z, x); return [wrap(a - LAGOON.a) * R0, Math.hypot(x, z) - Math.hypot(...at(a, 0))]; }; // l: metres along the shore, s: metres out
const TREES = [[-6, 8.5, 1], [6, 4.5, .85], [-4.4, 3.6, .8], [7.6, 11, 1.05], [4, 16.6, .95], [-7.6, 13.6, .9], [2.4, 22.5, 1.1], [-5.6, 23.4, .95], [9.4, 18.6, 1], [-11.5, 18.4, 1.1], [-12, 9, .95], [13.5, 14.5, .9], [7, 25.6, .9], [-1.6, 28, 1], [-10.6, 26, .9], [12.6, 23, 1.05], [-15.6, 14.5, .85], [16.6, 19, .8], [-15.5, 22.6, .9]];
const BANK = [-7.2, 18.2, 2.5], DECK = [-1.9, 18], Y = .4;

function bed(x, z, h) {
  const [l, s] = LS(x, z), m = sm(23, 15, Math.abs(l)) * sm(36, 27, s) * sm(1.5, 6, s); if (m <= 0) return h;
  let b = -.66 + .1 * Math.sin(x * .7 + 1) * Math.sin(z * .6) + .07 * Math.sin(x * 1.3 - z * 1.1) - .35 * sm(20, 30, s);
  for (const [tl, ts, k] of TREES) b = lerp(b, -.3, sm(2.3 * k, .7, Math.hypot(l - tl, s - ts)));
  b = lerp(b, .17, sm(BANK[2] + .9, BANK[2] - 1.1, Math.hypot((l - BANK[0]) * .85, s - BANK[1])));
  return lerp(h, b, m);
}

// ---- A red mangrove: a trunk that stands on a cage of arching roots, and a crown of small glossy leaves ----
function treeGeo() {
  const T = new Mesher(), L = new Mesher(), bark = (o, p) => (p.y < .1 ? '#3a3127' : p.y < .42 ? '#6b5c4a' : Math.sin(p.y * 9 + p.x * 7) > .3 ? '#8d7c69' : '#7c6c5a'), ax = rnd(-.35, .35), az = rnd(-.35, .35), H = rnd(2.9, 3.5), c = (y) => V3(ax * (y / 3) ** 1.4 + .06 * Math.sin(y * 2.2), y, az * (y / 3) ** 1.4 + .06 * Math.cos(y * 1.7));
  limb(T, [.95, 1.5, 2.1, 2.6, H].map((y) => c(y).toArray()), .15, .085, bark, 9);
  const n = 13; for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + rnd(-.2, .2), y0 = rnd(.95, 1.9), r = lerp(.75, 2.1, (y0 - .95)) * rnd(.8, 1.15), o = c(y0), P = []; for (let k = 0; k <= 7; k++) { const f = k / 7, d = r * Math.pow(f, .72); P.push([o.x * (1 - f) + Math.cos(a + f * .16) * d, y0 * (1 - Math.pow(f, 2.3)) + .16 * Math.sin(f * 3.14) - .35 * f, o.z * (1 - f) + Math.sin(a + f * .16) * d]); }
    limb(T, P, .052, .03, bark, 7);
    if (rnd() < .75) { const k = 3 + Math.floor(rnd(2)), q = P[k], b = a + rnd(.5, .95) * (rnd() < .5 ? 1 : -1), d = rnd(.35, .65); limb(T, [q, [q[0] + Math.cos(b) * d * .6, q[1] * .75, q[2] + Math.sin(b) * d * .6], [q[0] + Math.cos(b) * d * .95, q[1] * .3, q[2] + Math.sin(b) * d * .95], [q[0] + Math.cos(b) * d, -.35, q[2] + Math.sin(b) * d]], .032, .022, bark, 6); }
  }
  const crown = (p, s) => {
    L.add(sculpt(3, (v) => v.multiplyScalar(1)), { pos: p.toArray(), scale: [s * .4, s * .2, s * .4], color: () => pick(['#1c3a14', '#23461a', '#19330f']), sway: .1 });
    for (let i = 0, k = Math.round(380 * s * s); i < k; i++) { // leaves stand up in small bunches, lighter below
      const d = V3(rnd(-1, 1), rnd(-.9, 1), rnd(-1, 1)).normalize(), q = p.clone().add(V3(d.x * s * rnd(.42, 1), d.y * s * rnd(.24, .62), d.z * s * rnd(.42, 1))), a = d.clone().add(V3(rnd(-.7, .7), rnd(.1, .8), rnd(-.7, .7))).normalize(), b = a.clone().cross(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))).normalize(), l = rnd(.17, .27), w = l * .25, col = pick(['#3c7a28', '#4a8a2e', '#2f6a22', '#5d9a38', '#437f2a', '#8fae3c']), N = d.clone().lerp(V3(0, 1, 0), .35).normalize();
      const e = q.clone().addScaledVector(a, l * .6), t = q.clone().addScaledVector(a, l); L.quad(q, e.clone().addScaledVector(b, w), t, e.clone().addScaledVector(b, -w), col, [.1, .16, .2, .16], N);
    }
  };
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + rnd(.5), y = lerp(1.9, H - .1, i / 6), r = rnd(1, 1.7) * (i > 5 ? .4 : 1), o = c(y), e = V3(o.x + Math.cos(a) * r, y + rnd(.75, 1.3), o.z + Math.sin(a) * r); limb(T, [o.toArray(), o.clone().lerp(e, .55).add(V3(0, -.08, 0)).toArray(), e.toArray()], .062, .028, bark, 6); crown(e.add(V3(0, .15, 0)), rnd(.95, 1.3)); }
  for (let i = 0; i < 9; i++) { const a = rnd(6.28), r = rnd(.5, 1.6), y = rnd(2.2, 2.9); limb(L, [[Math.cos(a) * r, y + .25, Math.sin(a) * r], [Math.cos(a) * r, y, Math.sin(a) * r]], .012, .005, '#7d9a3a', 5); } // seedlings, hanging ready to drop
  return [T.build(), L.build()];
}

// ---- A mudskipper: head to +x, eyes on top, standing on its front fins. aSway 1 marks the sail on its back ----
function skipperGeo() {
  const M = new Mesher(), top = '#75654a', dk = '#4c402e', pale = '#c9b98f', col = (o, p) => (p.y < .012 ? pale : Math.sin(p.x * 95 + p.y * 40) > .55 ? dk : Math.sin(p.x * 170 + p.z * 210) > .93 ? '#8fc4d8' : top);
  M.add(sculpt(9, (v) => { const x = v.x, k = x > 0 ? 1 : 1 - .62 * Math.pow(-x, 1.3); return V3(x * .078, v.y * .021 * k, v.z * .019 * k); }), { pos: [0, .024, 0], color: col });
  M.add(sculpt(8, (v) => V3(v.x * .026, v.y * .019, v.z * .0205)), { pos: [.062, .029, 0], color: col });
  for (const q of [-1, 1]) {
    M.add(new THREE.SphereGeometry(.0088, 12, 9), { pos: [.062, .049, q * .0085], color: '#8a7852' }); M.add(new THREE.SphereGeometry(.0062, 10, 8), { pos: [.0655, .0505, q * .0122], color: '#14100c' }); M.add(new THREE.SphereGeometry(.0017, 6, 5), { pos: [.0685, .0535, q * .0165], color: '#ffffff' });
    limb(M, [[.032, .02, q * .015], [.028, .016, q * .031], [.036, .004, q * .039]], .0075, .0045, dk, 7); for (let i = -2; i <= 2; i++) M.tri(V3(.034, .005, q * .037), V3(.036 + i * .009 - .004, .002, q * .056), V3(.036 + i * .009 + .004, .002, q * .056), i % 2 ? dk : top, [0, 0, 0], V3(0, 1, 0));
  }
  for (let i = 0; i < 9; i++) { const x = .026 - i * .0085, h = (i) => .034 * Math.sin((i + .6) / 10 * 3.14) + .006; M.quad(V3(x, .04, 0), V3(x - .0085, .04, 0), V3(x - .012, .04 + h(i + 1), 0), V3(x - .0035, .04 + h(i), 0), ['#b0563a', '#b0563a', '#7fc3dc', '#7fc3dc'], [0, 0, 1, 1], V3(0, .5, .86)); }
  M.quad(V3(-.066, .031, 0), V3(-.066, .015, 0), V3(-.105, .006, 0), V3(-.1, .042, 0), [top, top, dk, dk], [0, 0, 0, 0], V3(0, .5, .86));
  return M.build();
}

export function buildMangrove(scene) {
  const box = [LAGOON.x - 45, LAGOON.x + 45, LAGOON.z - 45, LAGOON.z + 45]; reshape(box, bed); regrade(box);
  const barkM = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'mangrovebark', bump: [.9, 1.1], frag: 'diffuseColor.rgb*=.65+.7*tri(vW,normalize(vNormal*mat3(viewMatrix)),.9).r;' });
  const leafM = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'mangroveleaf', vert: SWAY, frag: 'diffuseColor.rgb*=.85+.4*texture2D(uNoise,vL.xz*1.9+vL.y).r; totalEmissiveRadiance+=through(diffuseColor.rgb*vec3(1.05,1.2,.6),vW)*.9;' });
  const V = [0, 1, 2].map(treeGeo), list = TREES.map(([l, s, k], i) => { const [x, z] = W(l, s); solid('c', { x, z, r: .42 * k, y0: -2, y1: 2.4, step: 0 }); return { p: [x, ground(x, z), z], ry: i * 2.1, s: k * 1.12, k: i % 3 }; });
  V.forEach(([a, b], k) => { const l = list.filter((e) => e.k === k); scene.add(scatter(a, barkM, l, { far: 260 }), scatter(b, leafM, l, { far: 260 })); });
  // Pencil roots that come up for air
  { const g = new Mesher(); limb(g, [[0, -.12, 0], [.006, .12, 0], [0, .24, .004]], .013, .006, '#6d5d49', 6); const L = []; for (let i = 0; i < 430; i++) { const t = pick(TREES), a = rnd(6.28), r = rnd(1.2, 3.6), [x, z] = W(t[0] + Math.cos(a) * r, t[1] + Math.sin(a) * r); if (Math.hypot(...LS(x, z).map((v, j) => v - DECK[j])) < 2.4) continue; L.push({ p: [x, ground(x, z), z], ry: rnd(6), rx: rnd(-.12, .12), rz: rnd(-.12, .12), s: [1, rnd(.7, 1.9), 1] }); } scene.add(scatter(g.build(), barkM, L, { far: 45, cast: false })); }

  // ---- The plank walk, low over the water, and a small deck at its end ----
  const M = new Mesher(), cube = new THREE.BoxGeometry(1, 1, 1), wood = ['#a08a6c', '#8f785b', '#af9977', '#86705a'], way = new THREE.CatmullRomCurve3([[0, -5.5], [.2, 0], [2.2, 5.5], [1.6, 11], [-.7, 15], [-1.8, 17]].map(([l, s]) => { const [x, z] = W(l, s); return V3(x, Y, z); })), len = way.getLength(), n = Math.round(len / .27);
  for (let i = 0; i <= n; i++) { const p = way.getPointAt(i / n), d = way.getTangentAt(i / n), ry = Math.atan2(d.x, d.z), y = Math.max(Y, ground(p.x, p.z) + .05); M.add(cube, { pos: [p.x, y - .03 + rnd(-.008, .008), p.z], rot: [0, ry + rnd(-.03, .03), 0], scale: [1.15 + rnd(-.05, .05), .055, .24], color: pick(wood) }); if (i % 6 === 3) { for (const q of [-.5, .5]) { const x = p.x + d.z * q, z = p.z - d.x * q, g = ground(x, z) - .3; if (g < Y - .1) limb(M, [[x, g, z], [x, y - .05, z]], .045, .045, '#6b5a47', 7); } } }
  for (let i = 0, k = Math.ceil(len / 1); i < k; i++) { const p = way.getPointAt((i + .5) / k), d = way.getTangentAt((i + .5) / k); solid('b', { x: p.x, z: p.z, hx: .58, hz: len / k / 2 + .12, y0: Y - .1, y1: Math.max(Y, ground(p.x, p.z) + .05), ry: Math.atan2(d.x, d.z), step: 1.2 }); }
  const [dx, dz] = W(...DECK), [bx, bz] = W(...BANK), ry = Math.atan2(bx - dx, bz - dz), c = Math.cos(ry), sn = Math.sin(ry), D = (lx, lz) => [dx + lx * c + lz * sn, dz - lx * sn + lz * c]; // the deck looks at the mudskippers' bank
  for (let i = 0; i < 12; i++) { const lz = -1.5 + i * .272, [x, z] = D(0, lz); M.add(cube, { pos: [x, Y - .02 + rnd(-.006, .006), z], rot: [0, ry, 0], scale: [3.1 + rnd(-.1, .1), .055, .25], color: pick(wood) }); }
  for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) { const [x, z] = D(a, b); limb(M, [[x, ground(x, z) - .3, z], [x, b < 0 ? Y + .75 : Y - .04, z]], .06, .055, '#6b5a47', 8); }
  { const a = D(-1.3, -1.3); M.add(new THREE.CylinderGeometry(.09, .075, .16, 14, 1, true), { pos: [a[0], Y + .84, a[1]], color: '#d8c8a0' }); } // a shell of a lantern
  const wm = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'plankwalk', bump: [.8, .8], frag: 'diffuseColor.rgb*=.6+.75*texture2D(uNoise,vW.xz*vec2(1.1,.9)).r;' })); wm.castShadow = wm.receiveShadow = true; scene.add(wm);
  solid('b', { x: dx, z: dz, hx: 1.6, hz: 1.62, y0: Y - .1, y1: Y, ry, step: 1.2 });

  // ---- Baby fish, safe between the roots ----
  const small = fishGeo({ S: 8, R: 7, H: .17, W: .1, dorsal: .25, tail: '#c9cfb0', fin: '#b9c09a', paint: (u, v) => (v > .35 ? '#7d8a5a' : Math.abs(v) < .25 && u > .15 ? '#4b5a3a' : '#e9ecd6') });
  const FN = 150, fm = new THREE.InstancedMesh(small, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'babyfish', vert: 'float tl=smoothstep(.35,-.75,position.x); transformed.z+=sin(uTime*12.+ph+position.x*4.5)*tl*.13;' }), FN); fm.frustumCulled = false; scene.add(fm);
  const HOMES = [[-3.8, 19.8], [.6, 16], [3.6, 13], [-5, 11], [5.5, 20], [-2, 24.5]], fry = Array.from({ length: FN }, (_, i) => { const h = HOMES[i % 6], [x, z] = W(...h); return { h: i % 6, ox: rnd(-1, 1), oz: rnd(-1, 1), oy: rnd(), p: V3(x + rnd(-1, 1), -.35, z + rnd(-1, 1)), v: V3(), s: rnd(.05, .1), w: rnd(6.28) }; }), HC = HOMES.map((h) => W(...h));

  // ---- Mudskippers ----
  const sg = skipperGeo(), skips = Array.from({ length: 6 }, (_, i) => {
    const uF = { value: 0 }, a = i * 1.05, r = .5 + (i % 3) * .55, m = new THREE.Mesh(sg, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'skipper', uniforms: { uFin: uF }, vhead: 'uniform float uFin;', vert: 'if(aSway>.5){ transformed.y=mix(.04,position.y,uFin); transformed.x-=.02*(1.-uFin); }' })); m.castShadow = true; m.scale.setScalar(rnd(1.5, 2.1)); scene.add(m);
    const p = W(BANK[0] + Math.cos(a) * r, BANK[1] + Math.sin(a) * r); return { m, uF, a: V3(p[0], 0, p[1]), b: V3(p[0], 0, p[1]), p: V3(p[0], ground(...p), p[1]), k: 1, wait: rnd(1, 5), ry: rnd(6), to: 0, hide: 0, fin: 0 };
  }); skips.forEach((s) => { s.to = s.ry; }); spots.skippers = skips;

  // ---- Fireflies in the crowns. uSync pulls their rhythms together ----
  const uS = { value: 0 }, FF = 320, pos = [], ar = []; for (let i = 0; i < FF; i++) { const t = pick(TREES.slice(0, 15)), a = rnd(6.28), r = Math.sqrt(rnd()) * 2.3, [x, z] = W(t[0] + Math.cos(a) * r, t[1] + Math.sin(a) * r); pos.push(x, rnd(1.5, 4.6), z); ar.push(rnd()); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('aR', new THREE.Float32BufferAttribute(ar, 1));
  const glow = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight, uS }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aR; uniform float uTime,uNight,uS; varying float vA; void main(){ float h=aR*97.; vec3 P=position+vec3(sin(uTime*.31+h),.5*sin(uTime*.4+h*2.),cos(uTime*.27+h*1.7))*.35; vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(95./max(-mv.z,.6),2.4,17.); float loose=pow(.5+.5*sin(uTime*(1.2+.9*fract(h))+h*3.),5.), me=smoothstep(aR*.75,aR*.75+.25,uS), q=fract(uTime/2.1-.03*aR), beat=smoothstep(0.,.07,q)*exp(-max(q-.07,0.)*5.5); vA=smoothstep(.3,.7,uNight)*mix(loose*.8,beat*1.15,me)*1.35*smoothstep(.6,2.,-mv.z); }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4((vec3(.7,1.,.22)*smoothstep(.5,0.,r)*.6+vec3(2.,2.5,.9)*smoothstep(.15,0.,r))*vA,1.); }' })); glow.frustumCulled = false; glow.renderOrder = 9; scene.add(glow);

  const sit = V3(dx, Y + .5, dz), e0 = D(0, 1.28), eye = V3(e0[0], Y + .86, e0[1]), ex = D(0, -.4), T = V3(), Q = V3(), o = new THREE.Object3D(), X = V3(), Z = V3(), YY = V3(), UP = V3(0, 1, 0), mm = new THREE.Matrix4();
  let still = 0, met = false, skip = 0, metS = false, metF = false;
  return {
    skips, fry, sync: uS, deck: sit, bank: V3(bx, .2, bz),
    things: [{ label: 'Sit with your feet in the water', pos: sit, r: 2.1, get say() { return U.uNight.value > .5 ? 'Warm, dark water. Stay a while, and watch the lights.' : 'Little fish come to look at your toes. Nothing here is in a hurry.'; }, seat: { at: () => eye, yaw: Math.atan2(-(bx - dx), -(bz - dz)), pitch: -.17, exit: V3(ex[0], Y, ex[1]), sway: 0 } }],
    update(dt, t, P, audio, find, say) {
      const d0 = Math.hypot(P.pos.x - LAGOON.x, P.pos.z - LAGOON.z), sp = P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z), far = d0 > 70; glow.visible = U.uNight.value > .3 && d0 < 220; fm.visible = !far; for (const s of skips) s.m.visible = d0 < 45;
      still = d0 < 24 && sp < .3 ? still + dt : 0; const dark = U.uNight.value > .5; uS.value = clamp(uS.value + (dark && still > 5 ? dt / 16 : d0 > 24 || sp > 2 ? -dt / 6 : 0)); if (far) return;
      if (!met && d0 < 19) { met = true; find('The mangrove lagoon'); say('Mangroves, standing on tiptoe in the sea. The whole reef grew up between these roots.', 6); }
      if (!metF && uS.value > .97) { metF = true; find('Fireflies in step'); say('All of them together now. Nobody leads; they only watch each other, and wait.', 6.5); audio.note(4); }
      // Fish: each keeps to its own bit of a small shoal, and darts off when you splash about
      fry.forEach((f, i) => {
        const h = HC[f.h], a = t * .13 + f.h * 2, hx = h[0] + Math.sin(a) * 1.3, hz = h[1] + Math.cos(a * .8) * 1.3; T.set(hx + f.ox * .8 + Math.sin(t * .7 + f.w) * .16, 0, hz + f.oz * .8 + Math.cos(t * .6 + f.w * 2) * .16).sub(f.p); T.y = 0; const l = T.length(); T.multiplyScalar(Math.min(.5, l * .5 + .05) / (l + .01));
        Q.set(f.p.x - P.pos.x, 0, f.p.z - P.pos.z); const d = Q.length(), shy = sp > 1 ? 2.4 : .75; if (d < shy && P.pos.y < 2.3 && !P.seat) T.addScaledVector(Q, (sp > 1 ? 2.4 : .8) * (shy - d) / (d + .05));
        for (const e of list) { const qx = f.p.x - e.p[0], qz = f.p.z - e.p[2], r = Math.hypot(qx, qz); if (r < .45) { T.x += qx / r * .6; T.z += qz / r * .6; } }
        f.v.lerp(T, 1 - Math.exp(-dt * (sp > 1 ? 6 : 2.2))); f.p.addScaledVector(f.v, dt); const g = ground(f.p.x, f.p.z), y = lerp(Math.min(g + .1, -.12), -.13, f.oy); f.p.y += (y - f.p.y) * Math.min(1, dt * 2);
        X.copy(f.v); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, UP).normalize(); YY.crossVectors(Z, X); mm.makeBasis(X, YY, Z).scale(Q.setScalar(g > -.1 ? .0001 : f.s * 1.25)).setPosition(f.p); fm.setMatrixAt(i, mm);
      }); fm.instanceMatrix.needsUpdate = true;
      // Mudskippers: a hop, a rest, a sail put up to impress the neighbours. Rush at them and they plop into the water
      let nearS = 99; for (const s of skips) {
        const d = Math.hypot(s.p.x - P.pos.x, s.p.z - P.pos.z); if (d0 > 45) break; s.wait -= dt; s.hide -= dt;
        const hop = (l, r2, quick) => { const [x, z] = W(l, r2); s.a.copy(s.p); s.b.set(x, ground(x, z), z); s.k = 0; s.len = s.a.distanceTo(s.b); s.quick = quick; s.to = Math.atan2(-(z - s.p.z), x - s.p.x); }, [l, r] = LS(s.p.x, s.p.z);
        if (s.k >= 1 && s.hide <= 0 && !P.seat && d < 2.6 && sp > 1.2) { const a = Math.atan2(r - BANK[1], l - BANK[0]) + (Math.random() - .5); hop(BANK[0] + Math.cos(a) * 3.7, BANK[1] + Math.sin(a) * 3.5, true); s.hide = 7 + Math.random() * 6; s.plop = true; }
        else if (s.k >= 1 && s.hide <= 0 && s.wait < 0) { s.wait = 2 + Math.random() * 6; const a = Math.random() * 6.283, h = Math.sqrt(Math.random()) * 2.3; if (Math.random() < .6 || s.under) { s.under = false; let gl = BANK[0] + Math.cos(a) * h - l, gr = BANK[1] + Math.sin(a) * h - r; const q = Math.min(1, .55 / Math.hypot(gl, gr)), out = Math.hypot(l - BANK[0], r - BANK[1]) > 2.7; hop(l + gl * (out ? 1 : q), r + gr * (out ? 1 : q)); } else s.fin = 1.8 + Math.random() * 1.5; }
        if (s.k < 1) { s.k = Math.min(1, s.k + dt / (s.quick ? .42 : .3)); s.p.lerpVectors(s.a, s.b, s.k); s.p.y += Math.sin(s.k * Math.PI) * Math.min(.35, .1 + s.len * .14); if (s.k === 1 && s.plop) { s.plop = false; s.under = true; if (d < 12) audio.splash(.12); } } else s.p.y = ground(s.p.x, s.p.z);
        s.ry += wrap(s.to - s.ry) * Math.min(1, dt * 14); s.fin -= dt; s.uF.value += ((s.fin > 0 ? 1 : 0) - s.uF.value) * Math.min(1, dt * 9); s.m.position.copy(s.p); s.m.visible = !(s.under && s.k === 1); s.m.rotation.set(0, s.ry, s.k < 1 ? .5 * Math.cos(s.k * Math.PI) : .1 + .02 * Math.sin(t * 5 + s.ry), 'YXZ'); if (s.m.visible) nearS = Math.min(nearS, d);
      }
      skip = nearS < 6.5 && sp < .8 ? skip + dt : 0; if (!metS && skip > 3 && met && U.uNight.value < .75) { metS = true; find('Mudskippers'); say('Mudskippers: fish that decided the shore looked interesting, and went for a walk.', 6); }
    },
  };
}
