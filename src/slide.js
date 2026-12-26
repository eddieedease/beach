// The water slide on the east beach: climb the spiral stairs, sit down at the top, and let go.
// A closed tunnel winds round the tower, then an open flume curves over the sand and out across the sea.
import * as THREE from 'three';
import { U, V3, SLIDE, Mesher, patch, tube, ground, pick, clamp } from './core.js';
import { solid } from './collide.js';

const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
const gloss = (o = {}) => new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 70, specular: '#5c5c5c', ...o });
const box = new THREE.BoxGeometry(1, 1, 1), rod = new THREE.CylinderGeometry(1, 1, 1, 10), UP = V3(0, 1, 0), DOWN = V3(0, -1, 0);
const WOOD = ['#a58a68', '#94795a', '#b39a78', '#8b7356'], POST = '#7b5c3c', STEEL = '#cfd8da';
const RAD = .58, RISE = .2, TURN = .2094, G = 9.8, DRAG = .016, ROLL = .12; // tube radius, stair rise, angle per stair; slide friction
export const pol = (r, a, y) => V3(Math.cos(a) * r, y, Math.sin(a) * r);

// A curved slab between two radii and two angles: stair treads and deck boards
export function wedge(M, r0, r1, a0, a1, y0, y1, color, seg = 2) {
  for (let k = 0; k < seg; k++) {
    const p = a0 + (a1 - a0) * k / seg, q = a0 + (a1 - a0) * (k + 1) / seg;
    M.quad(pol(r0, p, y1), pol(r1, p, y1), pol(r1, q, y1), pol(r0, q, y1), color, undefined, UP);
    M.quad(pol(r0, p, y0), pol(r0, q, y0), pol(r1, q, y0), pol(r1, p, y0), color, undefined, DOWN);
    M.quad(pol(r1, p, y0), pol(r1, q, y0), pol(r1, q, y1), pol(r1, p, y1), color);
    M.quad(pol(r0, p, y0), pol(r0, p, y1), pol(r0, q, y1), pol(r0, q, y0), color);
  }
  for (const a of [a0, a1]) M.quad(pol(r0, a, y0), pol(r1, a, y0), pol(r1, a, y1), pol(r0, a, y1), color);
}
// A round beam from A to B
export const beam = (M, A, B, w, color) => {
  const d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  M.add(rod, { matrix: new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, V3(w, d.length(), w)), color });
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildSlide(scene) {
  const g0 = ground(SLIDE.x, SLIDE.z), top = g0 + 10.4, n = 51; // 51 stairs climb to just below the deck
  const group = new THREE.Group(); group.position.set(SLIDE.x, 0, SLIDE.z); group.rotation.y = -SLIDE.a; scene.add(group); group.updateMatrixWorld();
  const toW = (v) => v.clone().applyMatrix4(group.matrixWorld), dirW = (v) => v.clone().applyQuaternion(group.quaternion);
  const put = (k, v, o) => { const w = toW(v); return solid(k, { ...o, x: w.x, z: w.z }); }, ry = (th) => -th - SLIDE.a;
  const gAt = (v) => { const w = toW(v); return ground(w.x, w.z); };

  // The tube leaves the deck at th0 and winds 1.15 times round, ending with its nose to the sea. The stairs arrive opposite.
  const PHI = .9 + Math.PI * 2 * 1.15, th0 = -Math.PI / 2 - PHI, thEnd = th0 + Math.PI, ths = thEnd - (n - 1) * TURN;
  const S = new Mesher();

  // ---- Spiral stairs round a timber mast ----
  const mastH = top + 4.7 - (g0 - .3);
  S.add(new THREE.CylinderGeometry(.86, .9, mastH, 24, 1), { pos: [0, g0 - .3 + mastH / 2, 0], color: (o) => (Math.sin(Math.atan2(o.z, o.x) * 12) > 0 ? '#9a7a55' : '#8d6d4a') });
  put('c', V3(), { r: .9, y1: top + 3.3 });
  const rail = [], stringer = [];
  for (let i = 0; i < n; i++) {
    const th = ths + i * TURN, y = g0 + RISE * (i + 1);
    wedge(S, .86, 2.22, th - TURN * .56, th + TURN * .56, y - .075, y, pick(WOOD));
    S.add(rod, { pos: pol(2.13, th, y + .48).toArray(), scale: [.022, .96, .022], color: POST });
    put('b', pol(1.55, th, 0), { hx: .7, hz: .23, y0: y - .35, y1: y, ry: ry(th) });
    put('c', pol(2.14, th, 0), { r: .05, y0: y, y1: y + 1.02 });
    rail.push(pol(2.13, th, y + .98)); stringer.push(pol(2.2, th, y - .13));
  }
  rail.push(pol(2.13, thEnd + TURN * .7, top + 1)); stringer.push(pol(2.2, thEnd + TURN * .5, top - .1));
  tube(S, rail, rail.map(() => .035), rail.map(() => '#8a6843'), rail.map(() => 0), 6);
  tube(S, stringer, stringer.map(() => .06), stringer.map(() => '#7b5c3c'), stringer.map(() => 0), 6);

  // ---- Round deck, open above the last steps so heads fit ----
  const hole0 = ths + 39.5 * TURN, hole1 = thEnd + TURN * .55, span = hole0 + Math.PI * 2 - hole1, nb = Math.round(span / .13);
  for (let i = 0; i < nb; i++) {
    const p = hole1 + span * i / nb, q = hole1 + span * (i + 1) / nb, m = (p + q) / 2;
    wedge(S, .86, 2.88, p + .004, q - .004, top - .08, top, pick(WOOD), 1);
    put('b', pol(1.87, m, 0), { hx: 1.01, hz: 2.88 * Math.sin((q - p) / 2) + .03, y0: top - .15, y1: top, ry: ry(m) });
    if (i % 4 === 2) beam(S, pol(.9, m, top - .16), pol(2.85, m, top - .16), .07, POST); // joists
  }
  const inDeck = (a) => { const d = ((a - hole1) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2); return d < span; };
  // Six posts from the sand to the roof, tied with ring beams and cross braces
  const posts = Array.from({ length: 6 }, (_, k) => th0 + Math.PI / 6 + k * Math.PI / 3);
  for (const a of posts) { S.add(rod, { pos: pol(2.8, a, (g0 - .3 + top + 2.3) / 2).toArray(), scale: [.12, top + 2.6 - g0, .12], color: POST }); put('c', pol(2.8, a, 0), { r: .14, y1: top + 2.3 }); }
  posts.forEach((a, k) => {
    const b = posts[(k + 1) % 6];
    for (const h of [3.4, 6.9, 10.35]) beam(S, pol(2.8, a, g0 + h), pol(2.8, b, g0 + h), .07, POST);
    for (const [h0, h1] of [[.5, 3.4], [3.4, 6.9], [6.9, 10.3]]) beam(S, pol(2.8, a, g0 + h0), pol(2.8, b, g0 + h1), .045, '#8a6843');
    beam(S, pol(2.8, a, top + 2.25), pol(2.8, b, top + 2.25), .06, POST);
  });
  // Railing round the deck, with a gap where you sit down, and a guard along the open stairwell
  const gate = (a) => Math.abs(wrap(a - th0)) < .27;
  let seg = [];
  const flush = () => { if (seg.length > 1) tube(S, seg, seg.map(() => .035), seg.map(() => '#8a6843'), seg.map(() => 0), 6); seg = []; };
  for (let i = 0; i <= 64; i++) {
    const a = hole1 + span * i / 64; if (gate(a)) { flush(); continue; }
    seg.push(pol(2.76, a, top + 1.02)); S.add(rod, { pos: pol(2.76, a, top + .5).toArray(), scale: [.022, 1, .022], color: POST }); put('c', pol(2.76, a, 0), { r: .05, y0: top, y1: top + 1.05 });
  }
  flush();
  for (let r = .95; r < 2.8; r += .3) { S.add(rod, { pos: pol(r, hole0, top + .5).toArray(), scale: [.022, 1, .022], color: POST }); put('c', pol(r, hole0, 0), { r: .06, y0: top, y1: top + 1.05 }); }
  beam(S, pol(.9, hole0, top + 1.02), pol(2.76, hole0, top + 1.02), .035, '#8a6843');
  // A grab bar over the start, then the thatched roof on the mast
  beam(S, pol(2.7, th0 - .24, top + 1.35), pol(2.7, th0 + .24, top + 1.35), .03, STEEL);
  for (const q of [-.24, .24]) S.add(rod, { pos: pol(2.7, th0 + q, top + .68).toArray(), scale: [.03, 1.36, .03], color: STEEL });
  const thatch = (o) => pick(['#c9a66b', '#b8925a', '#d4b57c', '#a88350']);
  S.add(new THREE.ConeGeometry(3.6, 2.5, 30, 6, true), { pos: [0, top + 3.5, 0], color: thatch });
  S.add(new THREE.ConeGeometry(3.9, .7, 30, 1, true), { pos: [0, top + 2.5, 0], color: thatch }); // a ragged fringe under the eaves
  S.add(new THREE.SphereGeometry(.16, 10, 8), { pos: [0, top + 4.78, 0], color: '#8a6843' });

  // ---- The path of the tube ----
  const yH = top + .45, drop = 6.1, cp = [pol(1.95, th0, top + .55), pol(2.9, th0 + .03, top + .42)], K = Math.ceil((PHI - .55) / .3);
  for (let k = 0; k <= K; k++) { const f = .55 + (PHI - .55) * k / K; cp.push(pol(5.2 - 1.7 * Math.exp(-(f - .55) * 1.9), th0 + f, yH - drop * (f - .55) / (PHI - .55))); }
  const yE = yH - drop, heights = [yE - .85, yE - 1.65, yE - 2.35, yE - 2.95, 1.95, 1.62, 1.42];
  SLIDE.run.slice(1).forEach(([x, z], i) => cp.push(V3(x, heights[i], z)));
  const curve = new THREE.CatmullRomCurve3(cp, false, 'centripetal'), len = curve.getLength(), N = Math.round(len / .2), ds = len / N, P = curve.getSpacedPoints(N);
  const T = P.map((_, i) => P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  const R = T.map((t) => t.clone().cross(UP).normalize()), Up = T.map((t, i) => R[i].clone().cross(t));
  const smooth = (a, w) => a.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(N, i + w); j++) { s += a[j]; c++; } return s / c; });
  const kap = smooth(T.map((_, i) => T[Math.min(N, i + 1)].clone().sub(T[Math.max(0, i - 1)]).dot(R[i]) / ((Math.min(N, i + 1) - Math.max(0, i - 1)) * ds)), 4);
  const v = [1.6]; for (let i = 0; i < N; i++) v.push(Math.sqrt(Math.max(1.44, v[i] ** 2 + 2 * ds * (G * -T[i].y - DRAG * v[i] ** 2 - ROLL))));
  const bank = smooth(kap.map((k, i) => clamp(.7 * Math.atan(v[i] ** 2 * k / G), -1, 1)), 6); // the flume leans into its bends
  const Rb = R.map((r, i) => r.clone().multiplyScalar(Math.cos(bank[i])).addScaledVector(Up[i], -Math.sin(bank[i])));
  const Ub = Up.map((u, i) => u.clone().multiplyScalar(Math.cos(bank[i])).addScaledVector(R[i], Math.sin(bank[i])));
  const open = P.map((p, i) => i * ds < 1.7 || p.x > 8.5);

  // ---- Tunnel (translucent fibreglass that glows in the sun) and open flume ----
  const Tm = new Mesher(), Fm = new Mesher(), ring = (i, b, r) => P[i].clone().addScaledVector(Rb[i], Math.sin(b) * r).addScaledVector(Ub[i], -Math.cos(b) * r);
  const nrm = (i, b) => Rb[i].clone().multiplyScalar(Math.sin(b)).addScaledVector(Ub[i], -Math.cos(b));
  for (let i = 0; i < N; i++) {
    const seam = i % 10 === 0, mid = open[i] && open[i + 1];
    if (!mid) {
      const k = 22, c = seam ? '#2f8f99' : '#45b8c3';
      for (let j = 0; j < k; j++) { const b0 = j / k * 6.2832, b1 = (j + 1) / k * 6.2832; Tm.quad(ring(i, b0, RAD), ring(i + 1, b0, RAD), ring(i + 1, b1, RAD), ring(i, b1, RAD), c, undefined, [nrm(i, b0), nrm(i + 1, b0), nrm(i + 1, b1), nrm(i, b1)]); }
      if (seam) for (let j = 0; j < k; j++) { const b0 = j / k * 6.2832, b1 = (j + 1) / k * 6.2832, e = Math.min(N, i + 1); Tm.quad(ring(i, b0, RAD + .045), ring(e, b0, RAD + .045), ring(e, b1, RAD + .045), ring(i, b1, RAD + .045), '#3aa3ad', undefined, [nrm(i, b0), nrm(e, b0), nrm(e, b1), nrm(i, b1)]); }
    } else {
      const k = 12, lip = 1.62, ci = seam ? '#f0c25a' : '#ffd977', co = seam ? '#d99b30' : '#eeb244';
      for (let j = 0; j < k; j++) {
        const b0 = -lip + 2 * lip * j / k, b1 = -lip + 2 * lip * (j + 1) / k;
        Fm.quad(ring(i, b0, RAD), ring(i + 1, b0, RAD), ring(i + 1, b1, RAD), ring(i, b1, RAD), ci, undefined, [nrm(i, b0), nrm(i + 1, b0), nrm(i + 1, b1), nrm(i, b1)]);
        Fm.quad(ring(i, b0, RAD + .05), ring(i, b1, RAD + .05), ring(i + 1, b1, RAD + .05), ring(i + 1, b0, RAD + .05), co, undefined, [nrm(i, b0), nrm(i, b1), nrm(i + 1, b1), nrm(i + 1, b0)]);
      }
      for (const b of [-lip, lip]) Fm.quad(ring(i, b, RAD), ring(i, b, RAD + .05), ring(i + 1, b, RAD + .05), ring(i + 1, b, RAD), co);
    }
  }
  const tunnel = new THREE.Mesh(Tm.build(), patch(gloss(), { key: 'slidetube', frag: 'vec3 wn=normalize(vNormal*mat3(viewMatrix)); float sun=max(dot(wn,uSun),0.); totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.06:.2+.55*sun)*(.1+.9*uDay)*(.82+.36*texture2D(uNoise,vW.xz*.3+vW.y*.17).r);' }));
  const flume = new THREE.Mesh(Fm.build(), patch(gloss(), { key: 'slideflume' }));
  // Water streaming down the bottom
  const pos = [], aS = [], aB = [], idx = [], cols = 5;
  for (let i = 0; i <= N; i++) for (let j = 0; j < cols; j++) { const b = -.55 + 1.1 * j / (cols - 1), p = ring(i, b, RAD - .014); pos.push(p.x, p.y, p.z); aS.push(i * ds); aB.push(b / .55); }
  for (let i = 0; i < N; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1)); wg.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 1)); wg.setIndex(idx);
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uDay: U.uDay },
    vertexShader: 'attribute float aS,aB; varying float vS,vB; void main(){ vS=aS; vB=aB; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uDay; uniform sampler2D uNoise; varying float vS,vB; void main(){
      float n=texture2D(uNoise,vec2(vS*.16-uTime*1.4,vB*.3)).r, m=texture2D(uNoise,vec2(vS*.47-uTime*2.6,vB*.8+.3)).g, f=smoothstep(.5,.9,n*.62+m*.62);
      gl_FragColor=vec4(mix(vec3(.6,.85,.95),vec3(1.),f)*(.2+.8*uDay),(1.-smoothstep(.55,1.,abs(vB)))*(.22+.5*f)); }` }));
  water.renderOrder = 2;

  // ---- Supports: steel legs under the tube, into the sand or the seabed ----
  for (let i = 12; i < N; i += 15) {
    const b = P[i].clone().addScaledVector(UP, -(RAD + .06)), gy = gAt(b), h = b.y - gy;
    if (h < .5) continue;
    S.add(rod, { pos: [b.x, (gy - .4 + b.y) / 2, b.z], scale: [.085, h + .4, .085], color: (o, w) => (w.y < .05 ? '#5f7d70' : STEEL) });
    S.add(box, { pos: [b.x, b.y - .02, b.z], rot: [0, Math.atan2(R[i].x, R[i].z), 0], scale: [.16, .07, .95], color: STEEL });
    put('c', b, { r: .12, y1: b.y });
  }

  const wood = new THREE.Mesh(S.build(), patch(lam(), { key: 'slidewood', bump: [2.2, .6] }));
  for (const m of [wood, tunnel, flume]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  group.add(water);

  // ---- For the rider, in world space ----
  const PW = P.map(toW), TW = T.map(dirW), RW = R.map(dirW), UW = Up.map(dirW), F = { c: V3(), T: V3(), R: V3(), U: V3(), k: 0, open: false };
  const frame = (s) => {
    const u = clamp(s / ds, 0, N - 1e-4), i = Math.floor(u), f = u - i;
    F.c.lerpVectors(PW[i], PW[i + 1], f); F.T.lerpVectors(TW[i], TW[i + 1], f).normalize(); F.R.lerpVectors(RW[i], RW[i + 1], f).normalize(); F.U.lerpVectors(UW[i], UW[i + 1], f).normalize();
    F.k = kap[i] * (1 - f) + kap[i + 1] * f; F.open = open[i]; return F;
  };
  const centre = toW(V3()), entry = toW(pol(1.75, th0, top + 1.1));
  return {
    len, top, entry, frame, G, DRAG, ROLL, RAD,
    onTop: (p) => Math.hypot(p.x - centre.x, p.z - centre.z) < 3 && p.y > top + 1,
  };
}
