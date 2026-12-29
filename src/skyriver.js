// The Sky River: a ring of flowing water high above the island, held up by four beams with a lift inside each. Float round
// it for as long as you like. Press E and it hurries you to the next gate, where a curly slide takes you down to that part
// of the island. Every slide has a shape and a surprise of its own: a plunge, a tunnel, three hops, a swing back, leaps over the sea...
import * as THREE from 'three';
import { A0, ISLE, U, V3, Mesher, patch, at, ground, seaward, freshAt, clamp, lerp, sm, pools } from './core.js';
import { buildSplash, DEEP, RIM, IN, DROP, REACH } from './splash.js';
import { solid, floorAt } from './collide.js';
import { limb } from './models.js';
import { spots } from './land.js';

const UP = V3(0, 1, 0), TAU = Math.PI * 2, Y = 27, WIDE = 1.15, LIP = 1.18, RAD = .58, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ringR = (a) => 67 + 10 * Math.sin(2 * a + .6) + 6 * Math.sin(3 * a + 2);

// ---- The shapes, seen from above: x along the ring, z out to sea, starting near (8, 3). dir: which way they leave along the beach ----
const turnShape = (cx, cz, r, turns, n = 26) => Array.from({ length: Math.round(n * turns) + 1 }, (_, i) => { const f = i / Math.round(n * turns), a = -Math.PI / 2 + f * turns * TAU, q = typeof r === 'function' ? r(f, a) : r; return [cx + Math.cos(a) * q, cz + Math.sin(a) * q]; });
const curve = (t1, f, n = 80) => Array.from({ length: n + 1 }, (_, i) => f(i / n * t1));
// Like walking it: [metres] is straight on, [degrees, radius] a bend (plus turns towards the sea at first)
const walk = (...steps) => { let x = 8, z = 4, h = 0; const O = [[x, z]]; for (const [a, r] of steps) { const n = Math.max(1, Math.round((r ? Math.abs(a) * Math.PI / 180 * r : a) / 1.2)); for (let i = 0; i < n; i++) { const d = r ? a * Math.PI / 180 / n : 0, l = r ? Math.abs(d) * r : a / n; h += d / 2; x += Math.cos(h) * l; z += Math.sin(h) * l; h += d / 2; O.push([x, z]); } } return O; };
// Wide and round on purpose: no bend is much tighter than six metres, so every one of them is a glide. The surprises, placed
// along the way (0 = top, 1 = pool): hops [where, metres long, metres high], drops [where, long, deep], tunnel [from, to]
const SHAPES = {
  heart: { dir: -1, drops: [[.34, 13, 3]], p: () => curve(3 * Math.PI, (t) => [15 + 11 * Math.sin(t) ** 3, 13 - 1.3 * (6.5 * Math.cos(t) - 2.5 * Math.cos(2 * t) - Math.cos(3 * t) - .5 * Math.cos(4 * t))], 110) },
  ribbon: { dir: 1, drops: [[.7, 13, 2.6]], p: () => curve(5 * Math.PI, (t) => [12 + 3.7 * t - 2.6 * Math.sin(2 * t), 12.5 - 8 * Math.cos(t)], 130) },
  // Out over the sea, slow and level, and then the bottom drops out of the ladle
  dipper: { dir: -1, drops: [[.47, 19, 6]], p: () => walk([80, 8], [14], [100, 8], [16], [-65, 9], [65, 9]) },
  corkscrew: { dir: -1, tunnel: [.24, .74], p: () => turnShape(14, 11.8, 7.2, 2.5) },
  // One way, back the other way, and one way again, with a hump in every swing
  pendulum: { dir: 1, hops: [[.4, 12, 1.1], [.7, 12, 1.1]], p: () => walk([4], [180, 7], [16], [-180, 6.5], [18]) },
  // Dive, climb, hang there for a moment, and turn round to look at where you came from
  swoop: { dir: -1, drops: [[.3, 18, 5.6]], hops: [[.49, 20, 2.3]], p: () => walk([40, 11], [20], [50, 10], [6], [150, 6.5], [-60, 8]) },
  frog: { dir: 1, hops: [[.33, 13, 1.05], [.5, 13, 1.05], [.67, 13, 1.05]], p: () => walk([70, 9], [8], [-95, 9], [12], [60, 10], [10], [-35, 10], [8]) },
  eight: { dir: -1, p: () => curve(3 * Math.PI, (t) => [27 + 18 * Math.sin(t - .25), 12.5 + 6 * Math.sin(2 * t - .5)], 110) },
  // A half turn into a tunnel, and you come out turning the other way
  double: { dir: -1, tunnel: [.24, .46], p: () => walk([5], [180, 7.5], [14], [-360, 7.5], [4]) },
  dolphin: { dir: 0, hops: [[.56, 14, 1.2], [.69, 14, 1.2], [.82, 14, 1.1]], p: () => walk([60, 9], [6], [-75, 9], [6], [110, 9]) },
};
// fit: how far it is moved along the ring, its size, and how long it runs out along the beach (see tune())
const EXITS = [
  { a: -.3, to: 'the beach and the jetty', kind: 'heart', fit: [0.16, 1, 21], c: ['#ff6f7d', '#ffd9d4'] },
  { a: .72, to: 'the stargazing net', kind: 'ribbon', fit: [0.08, 1, 28], c: ['#ff9f43', '#fff0cf'] },
  { a: 1.62, to: 'the lantern beach', kind: 'dipper', fit: [0, 1, 21], c: ['#6b7fd7', '#dfe5ff'] },
  { a: 2.4, to: 'the wave organ', kind: 'corkscrew', fit: [-0.1, 1, 15], c: ['#35b8a6', '#dcfff4'] },
  { a: 3.05, to: 'the sunrise side', kind: 'pendulum', fit: [-0.3, 1, 15], c: ['#ffc531', '#fff6d5'] },
  { a: -2.5, to: 'the kite beach', kind: 'swoop', fit: [0, 1, 21], c: ['#f77fb0', '#ffe3ef'] },
  { a: -2.02, to: 'the waterfall stream', kind: 'frog', fit: [0.04, 1, 21], c: ['#6dbb4c', '#efffd8'] },
  { a: -1.5, to: 'the mangrove lagoon', kind: 'eight', fit: [-0.24, 1.08, 35], c: ['#3fa9e0', '#dff5ff'] },
  { a: -1.2, to: 'the lighthouse', kind: 'double', fit: [0, 1.08, 15], c: ['#e8503f', '#fff3ea'] },
  { a: -.66, to: 'the blossom island', kind: 'dolphin', fit: [-0.02, 0.93, 0], c: ['#b57bdc', '#ffe4f4'], isle: true },
];

// Frames along a line of points: direction, right, up, how sharply it bends, and leaning into the bends
function frames(P, ds, closed, lean, w = 3, tun = null) {
  const N = P.length - 1, I = (i) => (closed ? ((i % N) + N) % N : clamp(i, 0, N)), T = P.map((_, i) => P[I(i + 1)].clone().sub(P[I(i - 1)]).normalize()), R = T.map((t) => t.clone().cross(UP).normalize()), Q = T.map((t, i) => R[i].clone().cross(t));
  const soft = (a, w) => a.map((_, i) => { let s = 0; for (let j = -w; j <= w; j++) s += a[I(i + j)]; return s / (2 * w + 1); });
  const k = soft(T.map((_, i) => T[I(i + 1)].clone().sub(T[I(i - 1)]).dot(R[i]) / (2 * ds)), w), b = soft(k.map((q) => clamp(lean * Math.atan(38 * q / 9.8), -.8, .8)), w + 1);
  const Rb = R.map((r, i) => r.clone().multiplyScalar(Math.cos(b[i])).addScaledVector(Q[i], -Math.sin(b[i]))), Ub = Q.map((u, i) => u.clone().multiplyScalar(Math.cos(b[i])).addScaledVector(R[i], Math.sin(b[i])));
  const F = { c: V3(), T: V3(), R: V3(), U: V3(), k: 0, open: true, tun: null }, len = N * ds;
  const at = (s) => { const u = closed ? (((s % len) + len) % len) / ds : clamp(s / ds, 0, N - 1e-4), i = Math.min(N - 1, Math.floor(u)), f = u - i; F.c.lerpVectors(P[i], P[i + 1], f); F.T.lerpVectors(T[i], T[i + 1], f).normalize(); F.R.lerpVectors(R[i], R[i + 1], f).normalize(); F.U.lerpVectors(Q[i], Q[i + 1], f).normalize(); F.k = lerp(k[i], k[i + 1], f); F.open = !tun || s < tun[0] * len + 1 || s > tun[1] * len - 1; return F; };
  return { P, T, R, Q, Rb, Ub, N, ds, len, at };
}
// Sweep a half pipe with thick, rounded rims along the frames; lip(i, side) gives how far up each wall reaches. aU: metres along, angle
function flume(F, rad, lip, i0, mat, i1 = F.N) {
  const pos = [], nor = [], uv = [], idx = [], J = 14, prof = (i, r) => { const L = lip(i, -1), H = Math.max(lip(i, 1), -L), O = []; for (let j = 0; j <= J; j++) { const b = lerp(-L, H, j / J); O.push([b, r, -1]); } for (let j = 0; j <= 4; j++) { const q = j / 4 * Math.PI; O.push([H, r + .045 - .045 * Math.cos(q), 0, q, 1]); } for (let j = 0; j <= J; j++) O.push([lerp(H, -L, j / J), r + .09, 1]); for (let j = 0; j <= 4; j++) { const q = j / 4 * Math.PI; O.push([-L, r + .045 + .045 * Math.cos(q), 0, q, -1]); } return O; };
  let K = 0; const rows = [], skip = new Set(); for (let i = i0; i <= i1; i++) { if (i > i0 && lip(i - 1, -1) - lip(i, -1) > .4) { rows.push([i, i - 1]); skip.add(rows.length - 1); } rows.push([i, i]); }
  for (const [i, l] of rows) { const r = rad(i), S = prof(l, r), cap = [sm(.35, .9, lip(l, -1)), sm(.35, .9, lip(l, 1))]; K = S.length; for (const [b, q, side, e, w] of S) { const o = F.Rb[i].clone().multiplyScalar(Math.sin(b)).addScaledVector(F.Ub[i], -Math.cos(b)), up = F.Rb[i].clone().multiplyScalar(Math.cos(b)).addScaledVector(F.Ub[i], Math.sin(b)).multiplyScalar(w || 0), h = side ? 0 : .06 * Math.sin(e) * cap[w > 0 ? 1 : 0], p = F.P[i].clone().addScaledVector(F.Ub[i], r - rad(F.N)).addScaledVector(o, q).addScaledVector(up, h), n = side ? o.clone().multiplyScalar(side) : o.clone().multiplyScalar((q - r - .045) / .045).addScaledVector(up, Math.sin(e)).normalize(); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(i * F.ds, side === 0 ? 9 : b); } }
  for (let i = 0; i < rows.length - 1; i++) if (!skip.has(i)) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
const RING = ['#28b3bd', '#f6fffb', .125], paint = (a, b, wide, s0 = -1, tun = [0, 0]) => patch(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 80, specular: '#585858' }), { key: 'skyflume', uniforms: { uCa: { value: new THREE.Color(a) }, uCb: { value: new THREE.Color(b) }, uTw: { value: wide }, uS0: { value: s0 }, uTun: { value: new THREE.Vector2(...tun) }, uRa: { value: new THREE.Color(RING[0]) }, uRb: { value: new THREE.Color(RING[1]) } }, vhead: 'attribute vec2 aU; varying vec2 vU;', vert: 'vU=aU;', fhead: 'varying vec2 vU; uniform vec3 uCa,uCb,uRa,uRb; uniform float uTw,uS0; uniform vec2 uTun;',
  frag: `float st=vU.x*uTw+vU.y*.28, w=fwidth(st)+.02, q=abs(fract(st)-.5)*2.; float s=smoothstep(.5-w,.5+w,q); if(vU.y>5.) s=0.; diffuseColor.rgb=mix(uCa,uCb,s); if(uS0>=0.){ float s2=(uS0+vU.x)*.125+vU.y*.28, w2=fwidth(s2)+.02, q2=abs(fract(s2)-.5)*2.; vec3 o=mix(uRa,uRb,vU.y>5.?0.:smoothstep(.5-w2,.5+w2,q2)); diffuseColor.rgb=mix(o,diffuseColor.rgb,smoothstep(5.,12.,vU.x)); } totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(uTun.x,uTun.x+3.,vU.x)*smoothstep(uTun.y,uTun.y-3.,vU.x)*(.34*uDay+.16*uNight)*step(vU.y,5.); /* the sun shines through the walls of a tunnel, and at night it glows a little */ totalEmissiveRadiance+=diffuseColor.rgb*(.05+.17*max(dot(normalize(vNormal*mat3(viewMatrix)),uSun),0.))*uDay;` });
// The water in it: a flat ribbon, streaming
const streamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uDay: U.uDay, uHorizon: U.uHorizon }, vertexShader: 'attribute vec2 aU; varying vec2 vU; varying vec3 vW; void main(){ vU=aU; vW=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uTime,uDay; uniform vec3 uHorizon; uniform sampler2D uNoise; varying vec2 vU; varying vec3 vW; void main(){ float e=abs(vU.y); vec2 p=vec2(vU.x*.13-uTime*.62,vU.y*.33);
    float n=texture2D(uNoise,p).r, m=texture2D(uNoise,vec2(vU.x*.37-uTime*1.5,vU.y*.7+.3)).g, f=smoothstep(.56,.86,n*.6+m*.6+.16*e*e); vec3 v=normalize(cameraPosition-vW); float fr=pow(1.-abs(v.y),3.);
    float gl=smoothstep(.62,.72,texture2D(uNoise,vec2(vU.x*.9-uTime*1.1,vU.y*1.7)).r)*.35; vec3 c=mix(vec3(.10,.60,.70),vec3(.45,.88,.90),n)*(.12+.88*uDay)+vec3(0.,.05,.08); c=mix(c,uHorizon*1.1,fr*.55); c+=(f*.75+gl)*(.18+.82*uDay);
    gl_FragColor=vec4(c,(.62+.3*f)*smoothstep(1.,.93,e)); }` });
function stream(F, shape, i0) { // shape(i): half width, how far below the path, and where the ring's own water takes over
  const pos = [], uv = [], idx = [], C = 9; for (let i = i0; i <= F.N; i++) { const [half, down, q1 = 1] = shape(i); for (let j = 0; j < C; j++) { const q = lerp(-1, q1, j / (C - 1)), p = F.P[i].clone().addScaledVector(F.Rb[i], q * half).addScaledVector(F.Ub[i], -down); pos.push(p.x, p.y, p.z); uv.push(i * F.ds, q); } }
  for (let i = 0; i < F.N - i0; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j; idx.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, streamMat); m.renderOrder = 3; return m;
}

export function buildSkyRiver(scene, things0) {
  const group = new THREE.Group(); scene.add(group); const stops = things0.map((o) => { try { return o.pos; } catch { return null; } }).filter(Boolean).map((p) => [p.x, p.z]);
  // ---- The ring ----
  const rp = Array.from({ length: 90 }, (_, i) => { const a = i / 90 * TAU, r = ringR(a); return V3(Math.cos(a) * r, Y + .8 * Math.sin(3 * a + 1) + .45 * Math.sin(5 * a), Math.sin(a) * r); }), rc = new THREE.CatmullRomCurve3(rp, true, 'centripetal'); rc.arcLengthDivisions = 1800;
  const L = rc.getLength(), RN = Math.round(L / .5), ring = frames(rc.getSpacedPoints(RN), L / RN, true, .5), sAt = (a) => { let b = 0, bd = 9; for (let i = 0; i < RN; i++) { const d = Math.abs(wrap(Math.atan2(ring.P[i].z, ring.P[i].x) - a)); if (d < bd) { bd = d; b = i; } } return b * ring.ds; };

  // ---- Find a way down for every exit: clear of palms, buildings, other slides, and the things you do on the beach ----
  const mine = [], own = (k, o) => { const q = solid(k, o); mine.push(q); return q; }, done = [], look = (x, z, r) => { let top = -9; for (let q = 0; q <= r; q += r / 2) for (let a = 0; a < 6.28; a += q ? 1.05 : 7) { const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, g = ground(X, Z), f = floorAt(X, Z, 200); if (f - g > .3) top = Math.max(top, f > 90 ? g + 12.5 : f + 1.5); } return top; };
  // Crowns hang to one side of the trunk: keep a rider's height away from the leaves, and clear of the trunk below them
  const leaves = (p) => { let b = 0; for (const o of spots.palms) { const f = clamp((p.y - o.g) / o.h, 0, 1), y = p.y - o.g - o.h, r = Math.hypot(o.x + o.lx - p.x, o.z + o.lz - p.z), tr = Math.hypot(o.x + o.lx * f * f - p.x, o.z + o.lz * f * f - p.z); if (y < 1.9 && tr < 1.7) b += 4; else if (y > -3.4 && y < 2 && r < 3.6 * o.s + .7) b += 1 + (3.6 * o.s + .7 - r); } return b; };
  function plan(e, shift, big = 1, run = 21) {
    const S = SHAPES[e.kind], ae = A0 + e.a + shift, s = sAt(ae), f = ring.at(s), E = f.c.clone(), X = f.T.clone().setY(0).normalize(), Z = f.R.clone().negate().setY(0).normalize(), w = ([x, z]) => V3(E.x + X.x * x + Z.x * z, 0, E.z + X.z * x + Z.z * z), loc = (p) => [(p[0] - E.x) * X.x + (p[1] - E.z) * X.z, (p[0] - E.x) * Z.x + (p[1] - E.z) * Z.z];
    const sh = S.p().map(([x, z]) => [8 + (x - 8) * big, 4 + (z - 4) * big]), end = sh[sh.length - 1], pts = [[-3, -.05], [0, 0], [4, .65], ...sh]; let land;
    if (e.isle) { const q = Math.atan2(E.z - ISLE.z, E.x - ISLE.x); land = loc([ISLE.x + Math.cos(q + .25 + run * .02) * 13, ISLE.z + Math.sin(q + .25 + run * .02) * 13]); pts.push([lerp(end[0], land[0], .5), lerp(end[1], land[1], .6)], land); }
    else { const far = w([end[0] + S.dir * run, end[1]]); land = loc(at(Math.atan2(far.z, far.x), -8)); pts.push([end[0] + S.dir * run * .4, lerp(end[1], land[1], .3)], land); }
    const lay = (q, n) => { const c = new THREE.CatmullRomCurve3(q, false, 'centripetal'); c.arcLengthDivisions = 900; const N = n || Math.round(c.getLength() / .45); return c.getSpacedPoints(N); };
    let P = lay(pts.map(w)), N = P.length - 1;
    // Round off every bend that is tighter than 5 m, again and again until none is left
    for (let k = 0; k < 160; k++) {
      let tight = 0; const W = P.map((p, i) => { if (i < 5 || i > N - 5) return 0; const a = P[i - 4] || P[0], b = P[Math.min(N, i + 4)], ux = p.x - a.x, uz = p.z - a.z, vx = b.x - p.x, vz = b.z - p.z, q = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / (.5 * (Math.hypot(ux, uz) + Math.hypot(vx, vz))) * 5; if (q > 1) tight++; return clamp((q - .9) * 4); });
      if (!tight && k > 6) break; const wide = W.map((_, i) => { let m = k < 6 ? .5 : 0; for (let j = -9; j <= 9; j++) m = Math.max(m, (W[i + j] || 0) * (1 - Math.abs(j) / 10)); return m * clamp((i - 6) / 8) * clamp((N - 3 - i) / 6); });
      P = P.map((p, i) => { if (!wide[i]) return p; const j = Math.min(6, i, N - i); return p.clone().lerp(P[i - j].clone().add(P[i + j]).multiplyScalar(.5), wide[i] * .5); }); if (k % 12 === 11) { P = lay(P); N = P.length - 1; }
    }
    P = lay(P); N = P.length - 1; let len = 0; for (let i = 1; i <= N; i++) len += P[i].distanceTo(P[i - 1]); const ds = len / N;
    const W = P.map((_, i) => (.004 + .996 * sm(5, 18, i * ds)) * (.1 + .9 * sm(1, 13, len - i * ds))), sum = W.reduce((a, b) => a + b, 0), Lp = P[N], y1 = Math.max(...[0, 1, 2, 3, 4, 5].map((k) => ground(Lp.x + Math.cos(k * 1.05) * 2, Lp.z + Math.sin(k * 1.05) * 2))) + DROP, y0 = E.y - WIDE + RAD, dr = S.drops || [], deep = dr.reduce((a, d) => a + d[2], 0); let cum = 0; P.forEach((p, i) => { const l = i * ds, off = (S.hops || []).reduce((a, [c, w, h]) => { const q = (l - c * len) / w + .5; return a + (q > 0 && q < 1 ? h * (.5 - .5 * Math.cos(q * TAU)) : 0); }, 0) - dr.reduce((a, [c, w, h]) => a + h * sm(-.5, .5, (l - c * len) / w), 0); p.y = lerp(y0, y1 + deep, cum / sum) + off + (i * ds < 16 ? (ring.at(s - 3 + i * ds).c.y - E.y) * (1 - sm(6, 16, i * ds)) : 0); cum += W[i]; });
    return { s, P, ds, shift, big, run, len };
  }
  // How good is a way down? 0 is perfect. Only used by tune(), which looks for the best places; the answers are kept in EXITS
  function rate({ P, ds, len }, others) {
    let bad = 0; const N = P.length - 1, Lp = P[N], g1 = ground(Lp.x, Lp.z); if (g1 < .35 || g1 > 3.2 || freshAt(Lp.x, Lp.z) > -1e8) bad += 30; for (const q of stops) { const h = Math.hypot(q[0] - Lp.x, q[1] - Lp.z); if (h < 5) bad += 6 * (5 - h); }
    { const q = Math.hypot(Lp.x - P[N - 2].x, Lp.z - P[N - 2].z), x = Lp.x + (Lp.x - P[N - 2].x) / q * REACH, z = Lp.z + (Lp.z - P[N - 2].z) / q * REACH; if (look(x, z, 2) > 0 || look(x, z, RIM + .5) > 0) bad += 15; for (const o of spots.palms) if (Math.hypot(o.x - x, o.z - z) < RIM + .9) bad += 15; for (const o of stops) { const h = Math.hypot(o[0] - x, o[1] - z); if (h < 5) bad += 5 * (5 - h); } let lo = 99, hi = -99; for (let k = 0; k < 12; k++) { const g = ground(x + Math.cos(k * .5236) * RIM, z + Math.sin(k * .5236) * RIM); lo = Math.min(lo, g); hi = Math.max(hi, g); } if (hi - lo > .6) bad += (hi - lo - .6) * 20; } if (len > 190) bad += (len - 190) * .3; if (len < 105) bad += (105 - len) * .5;
    for (let i = 8; i <= N; i += 2) {
      const p = P[i], g = ground(p.x, p.z); if (p.y < g + 15) { bad += leaves(p); const t = look(p.x, p.z, 1.5); if (t > p.y - 1.1 && t < g + 12) bad += 3; } if (p.y < g + 1) bad += 3;
      if (p.y < g + 3 && i < N - 6) for (const q of stops) if (Math.hypot(q[0] - p.x, q[1] - p.z) < 2.6) bad += 3;
      if (i + 6 < N) { const a = P[i - 6], b = P[i + 6], ux = p.x - a.x, uz = p.z - a.z, vx = b.x - p.x, vz = b.z - p.z, q = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / (6 * ds) * 5; if (q > 1) bad += (q - 1) * 6; }
      for (let j = i + 14; j <= N; j += 2) if (Math.hypot(p.x - P[j].x, p.z - P[j].z) < 1.9 && Math.abs(p.y - P[j].y) < 2.3) bad += 4;
      for (const o of others) { for (let j = 0; j < o.length; j += 3) if (Math.hypot(p.x - o[j].x, p.z - o[j].z) < 2.2 && Math.abs(p.y - o[j].y) < 2.4) bad += 4; }
      if (i * ds > 14 && p.y > Y - 3.4) for (let j = 0; j < RN; j += 3) if (Math.hypot(p.x - ring.P[j].x, p.z - ring.P[j].z) < 2.3) bad += 2;
    }
    for (const o of others) { const q = o[o.length - 1], h = Math.hypot(q.x - Lp.x, q.z - Lp.z); if (h < 9) bad += 20; for (let i = 0; i < N; i += 3) if (P[i].y < Lp.y + 2.5 && Math.hypot(P[i].x - q.x, P[i].z - q.z) < 4) bad += 3; for (let i = 0; i < o.length; i += 3) if (o[i].y < Lp.y + 2.5 && Math.hypot(o[i].x - Lp.x, o[i].z - Lp.z) < 4) bad += 3; }
    for (let i = 0; i < N; i++) { const q = (P[i + 1].y - P[i].y) / ds; if (q < -.95) bad += (-.95 - q) * 4; } // not too steep
    return bad;
  }
  const tune = (order = EXITS.map((e) => e.kind)) => { const placed = [], out = [], kept = pools.splice(0), tops = mine.map((q) => [q.y1, q.top]); for (const q of mine) q.y1 = q.top = -99; for (const e of [...EXITS].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) { let best = null; for (const big of [1, .93, 1.08, 1.15]) for (const run of e.isle ? [0, -20, 15, 30, -35, 45] : [21, 15, 28, 35]) for (let k = 0; k <= 30; k++) { if (best && best.bad === 0) break; const p = plan(e, (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .02, big, run); p.bad = rate(p, placed); p.score = p.bad + Math.abs(p.shift); if (!best || p.score < best.score) best = p; } placed.push(best.P); out.push([e.kind, [+best.shift.toFixed(3), best.big, best.run], +best.bad.toFixed(1), Math.round(best.len)]); } pools.push(...kept); mine.forEach((q, i) => { [q.y1, q.top] = tops[i]; }); return out; };
  for (const e of EXITS) { const p = plan(e, ...(e.fit || [0])); done.push({ ...e, s: (p.s - 3 + L) % L, F: frames(p.P, p.ds, false, .6, 8, SHAPES[e.kind].tunnel) }); }
  done.sort((a, b) => a.s - b.s);

  // ---- The forks. A slide starts as the ring's own outer wall, then narrows and drifts off; where the two half pipes cross,
  // both stop, so a ridge rises slowly between the two streams ----
  const FORK = 24, WET = .285, tmpR = V3(), arc = (F, i, r, b, lift, o) => o.copy(F.P[i]).addScaledVector(F.Ub[i], lift - Math.cos(b) * r).addScaledVector(F.Rb[i], Math.sin(b) * r);
  const inRing = (e, p) => { const n = e.s / ring.ds; let bi = 0, bd = 1e9; for (let k = -4; k < FORK / ring.ds + 6; k++) { const i = (Math.floor(n) + k + RN) % RN, d = ring.P[i].distanceToSquared(p); if (d < bd) { bd = d; bi = i; } } tmpR.copy(p).sub(ring.P[bi]); tmpR.addScaledVector(ring.T[bi], -tmpR.dot(ring.T[bi])); return [tmpR.dot(ring.Rb[bi]), tmpR.dot(ring.Ub[bi])]; };
  const within = ([x, y], r) => (y > 0 ? Math.abs(x) < r : x * x + y * y < r * r), edge = (a, b, f) => { for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (f(m)) b = m; else a = m; } return a; }, q3 = V3();
  for (const e of done) {
    const F = e.F, n = Math.ceil(FORK / F.ds); e.sec = [];
    { const D = Array.from({ length: n + 1 }, (_, i) => -inRing(e, F.P[i])[0]), j = D.findIndex((d) => d > .05); D.forEach((d, i) => F.P[i].addScaledVector(F.R[i], i < j ? Math.max(0, d - .03) : (D[j] - .035) * (1 - sm(0, 14, i - j)))); } // take over exactly on the ring's wall, so its rim runs on without a notch
    for (let i = 0; i <= n; i++) {
      const d = Math.max(0, -inRing(e, F.P[i])[0]), r = lerp(WIDE, RAD, Math.pow(clamp(d / .95), 1.25)), out = lerp(LIP, 1.5, sm(.3, 1.4, d)), hid = (b) => within(inRing(e, arc(F, i, r + .09 * sm(.35, .9, b), b, r - RAD, q3)), WIDE);
      let lip = -out; if (d > .03 && !hid(-out)) { lip = 1.5; for (let b = -out; b < 1.5; b += .04) if (hid(b)) { lip = edge(b - .04, b, hid); break; } }
      const h = lerp(WET, RAD * (1 - Math.cos(.7)), sm(1.1, 2.1, d)), half = Math.sqrt(r * r - (r - h) ** 2), down = RAD - h; let q1 = 1; for (let q = -1; q <= 1; q += .05) { const x = inRing(e, q3.copy(F.P[i]).addScaledVector(F.Rb[i], q * half).addScaledVector(F.Ub[i], -down)); if (x[0] > -.735 && d < 1.9) { q1 = Math.max(-1, q); break; } }
      e.sec.push({ d, r, out, lip, half, down, q1 }); }
    e.i0 = 0; for (let i = 0; i < 24; i++) if (e.sec[i].lip <= -e.sec[i].out + .001) e.i0 = i + 1; for (let i = e.i0 + 1; i < e.sec.length; i++) if (e.sec[i].d > .9) e.sec[i].lip = Math.min(e.sec[i].lip, e.sec[i - 1].lip + .055); // a rounded nose
  }
  const lipR = (() => { const T = new Float32Array(RN + 1).fill(LIP); for (const e of done) for (let k = 0; k < FORK / ring.ds; k++) { const i = (Math.round(e.s / ring.ds) + k) % RN, F = e.F, hit = (b) => { arc(ring, i, WIDE + .09 * sm(.35, .9, b), -b, 0, q3); let bj = 0, bd = 1e9; for (let j = 0; j < e.sec.length; j++) { const d = Math.abs(tmpR.copy(q3).sub(F.P[j]).dot(F.T[j])); if (d < bd) { bd = d; bj = j; } } const c = e.sec[bj]; if (bj < e.i0 + 1 || bd > .5) return false; tmpR.copy(q3).sub(F.P[bj]).addScaledVector(F.Ub[bj], RAD - c.r); return within([tmpR.dot(F.Rb[bj]), tmpR.dot(F.Ub[bj])], c.r + .002); };
    for (let b = 0; b <= LIP; b += .03) if (hit(b)) { T[i] = Math.min(T[i], b ? edge(b - .03, b, hit) : 0); break; } }
    for (const e of done) for (let k = 1, on = false; k < 90; k++) { const i = (Math.round(e.s / ring.ds) + k) % RN, h = (i + RN - 1) % RN; if (T[i] < LIP - .3) on = true; if (on) T[i] = Math.min(T[i], T[h] + .06); } T[RN] = T[0]; return (i, side) => (side > 0 ? LIP : T[i]); })();
  group.add(flume(ring, () => WIDE, lipR, 0, paint(...RING)), stream(ring, () => [Math.sqrt(WIDE * WIDE - (WIDE - WET) ** 2), WIDE - WET], 0));
  const M = new Mesher(), white = '#f3f1ea';
  for (const e of done) { const p = e.F.P[e.F.N], T = e.F.T[e.F.N]; T.y = Math.min(T.y, -.02); const q = Math.hypot(T.x, T.z); e.mid = [p.x + T.x / q * REACH, p.z + T.z / q * REACH]; }
  for (const e of done) {
    const i0 = e.i0, sec = (i) => e.sec[Math.min(i, e.sec.length - 1)], tun = (SHAPES[e.kind].tunnel || [9, 10]).map((q) => q * e.F.len), shut = (i) => sm(tun[0], tun[0] + 5, i * e.F.ds) * sm(tun[1], tun[1] - 5, i * e.F.ds); e.shut = shut; e.mat = paint(...e.c, .32, e.s, tun);
    group.add(flume(e.F, (i) => lerp(sec(i).r, .92, shut(i)), (i, q) => lerp(q < 0 ? sec(i).out : i < e.sec.length ? sec(i).lip : 1.5, 3.1, shut(i)) - .62 * sm(e.F.len - 3.2, e.F.len, i * e.F.ds), i0, e.mat), stream(e.F, (i) => [sec(i).half, sec(i).down, i < e.sec.length ? sec(i).q1 : 1], i0));
    // Slim legs, wherever there is a clear drop to the ground
    let last = 0; for (let i = 36; i < e.F.N - 14; i += 3) { if ((i - last) * e.F.ds < 13) continue; const p = e.F.P[i], g = ground(p.x, p.z), y = p.y - RAD - .08; if (look(p.x, p.z, .8) > 0 || freshAt(p.x, p.z) > -1e8 || stops.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 1.8) || done.some((o) => Math.hypot(o.mid[0] - p.x, o.mid[1] - p.z) < 3.6)) continue; if (done.some((o) => o.F.P.some((q, j) => (o !== e || Math.abs(i - j) > 8) && q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < 1.1))) continue; last = i; limb(M, [[p.x, g - .4, p.z], [p.x, y - .5, p.z], [p.x, y, p.z]], .075, .06, white, 9); for (const q of [-1, 1]) limb(M, [[p.x, y - .45, p.z], [p.x + e.F.Rb[i].x * q * .42, y + .13, p.z + e.F.Rb[i].z * q * .42]], .04, .035, white, 7); own('c', { x: p.x, z: p.z, r: .11, y0: g - 1, y1: y, step: 0 }); }
    // Where the splash pool goes
    { const T = e.F.T[e.F.N].clone().setY(0).normalize(), [x, z] = e.mid; let gm = -9, gl = 99; for (let k = 0; k < 16; k++) for (const q of [RIM, IN * .5]) { const g = ground(x + Math.cos(k * .3927) * q, z + Math.sin(k * .3927) * q); gm = Math.max(gm, g); gl = Math.min(gl, g); } e.basin = { x, z, gm, gl, T: T.setY(e.F.T[e.F.N].y), F: e.F }; e.pool = V3(x, gm + DEEP, z); }
  }
  const splash = buildSplash(group, done, streamMat, own);

  // ---- Four beams with a lift inside ----
  const lifts = [], glass = new THREE.MeshPhongMaterial({ color: '#bfeaf0', transparent: true, opacity: .2, shininess: 120, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
  for (const a0 of [.02, 1.6, 3.1, -1.4]) {
    let best = null; for (let k = 0; k <= 60; k++) { const a = A0 + a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .012, s = sAt(a), f = ring.at(s), x = f.c.x + f.R.x * 4.05, z = f.c.z + f.R.z * 4.05; let bad = 0; if (look(x, z, 3.3) > 0) bad += 5; if (freshAt(x, z) > -1e8 || freshAt(x + 2, z) > -1e8 || freshAt(x - 2, z) > -1e8) bad += 20; for (const e of done) { const d = Math.abs(((s - e.s + L * 1.5) % L) - L / 2 - 3); if (d < 9) bad += (9 - d) * .7; for (let j = 0; j < e.F.N; j += 2) { const q = e.F.P[j], h = Math.hypot(q.x - x, q.z - z); if (h < (q.y > f.c.y - 5 ? 4.6 : 2.6)) bad += 4; } } for (const q of stops) if (Math.hypot(q[0] - x, q[1] - z) < 4.5) bad += 6; if (!best || bad < best.bad) best = { bad, s, x, z, R: f.R.clone().setY(0).normalize(), y: f.c.y }; if (!bad) break; }
    const { x, z, R } = best, g = ground(x, z), top = best.y - WIDE + .42, h = top - g, face = Math.atan2(-R.z, -R.x), pl = (r, a, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; // face: towards the ring
    M.add(new THREE.CylinderGeometry(1.75, 1.95, .5, 40), { pos: [x, g - .1, z], color: '#e7dfcf' }); M.add(new THREE.CylinderGeometry(1.42, 1.42, .16, 40), { pos: [x, top + 2.75, z], color: white });
    for (let k = 0; k < 3; k++) { const P = []; for (let i = 0; i <= 64; i++) P.push(pl(1.36, face + .55 + k * TAU / 3 + i / 64 * h / 7.5, g + .1 + (h + 2.6) * i / 64)); limb(M, P, .075, .075, ['#28b3bd', white, '#ff8f7a'][k], 7); } // ribbons winding up the beam
    for (let y = g + 5; y < top - 2; y += 5) M.add(new THREE.TorusGeometry(1.3, .04, 6, 40), { pos: [x, y, z], rot: [Math.PI / 2, 0, 0], color: white });
    M.add(new THREE.LatheGeometry([[2.95, -.22], [3, -.1], [2.95, 0], [1.3, 0], [1.3, -.22], [2.95, -.22]].map((q) => new THREE.Vector2(...q)), 48), { pos: [x, top, z], color: (o) => (o.y > -.05 && Math.sin(Math.hypot(o.x, o.z) * 24) > .93 ? '#a88d68' : '#d3b88d') });
    for (let k = 0; k < 5; k++) { const a = face + (k - 2) * .62; limb(M, [pl(1.35, a, top - 2.8), pl(2, a, top - 1.5), pl(2.8, a, top - .2)], .09, .06, white, 8); } // the arms that carry deck and ring
    for (const q of [-1, 1]) limb(M, [pl(1.35, face, top - 3.6), pl(3, face + q * .12, top - 2.1), pl(4.1, face + q * .32, top - .56)], .13, .1, white, 9);
    const gap = .47, rl = []; for (let i = 0; i <= 40; i++) { const a = face + gap + (TAU - 2 * gap) * i / 40; rl.push(pl(2.84, a, top + 1.02)); if (i % 2 === 0) limb(M, [pl(2.84, a, top), pl(2.84, a, top + 1.02)], .022, .022, white, 6); own('c', { x: pl(2.84, a, 0)[0], z: pl(2.84, a, 0)[2], r: .1, y0: top - .1, y1: top + 1.2, step: 0 }); } limb(M, rl, .042, .042, '#28b3bd', 7);
    // A roof like a seashell
    { const G = new THREE.SphereGeometry(1, 72, 14, 0, TAU, 0, 1.45), Q = G.attributes.position; for (let i = 0; i < Q.count; i++) { const a = Math.atan2(Q.getZ(i), Q.getX(i)), r = Math.hypot(Q.getX(i), Q.getZ(i)), k = 1 + .07 * Math.abs(Math.sin(a * 6)) * r; Q.setXYZ(i, Q.getX(i) * 3.1 * k, Q.getY(i) * 1.25, Q.getZ(i) * 3.1 * k); } G.computeVertexNormals(); M.add(G, { pos: [x, top + 2.75, z], color: (o) => (Math.floor((Math.atan2(o.z, o.x) + Math.PI) / TAU * 12 + .01) % 2 ? '#ff9d86' : '#fff4e6') }); M.add(new THREE.SphereGeometry(.17, 14, 10), { pos: [x, top + 4.1, z], color: '#ffd25a' }); }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, h + 2.7, 40, 1, true), glass); tube.position.set(x, g + (h + 2.7) / 2, z); tube.renderOrder = 5; group.add(tube);
    const C = new Mesher(); C.add(new THREE.CylinderGeometry(1.14, 1.14, .1, 36), { pos: [0, -.05, 0], color: '#d3b88d' }); C.add(new THREE.CylinderGeometry(1.14, 1.0, .1, 36), { pos: [0, 2.35, 0], color: '#ff9d86' }); for (const q of [.9, 2.24, 4.04, 5.38]) limb(C, [[Math.cos(q) * 1.1, 0, Math.sin(q) * 1.1], [Math.cos(q) * 1.1, 2.32, Math.sin(q) * 1.1]], .025, .025, white, 6); C.add(new THREE.TorusGeometry(1.08, .025, 6, 40), { pos: [0, 1, 0], rot: [Math.PI / 2, 0, 0], color: '#28b3bd' });
    const cab = new THREE.Mesh(C.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'skycabin' })); cab.position.set(x, g + .2, z); cab.castShadow = true; group.add(cab);
    own('c', { x, z, r: 1.42, y0: g - 1, y1: top + 2.6, step: 0 }); own('c', { x, z, r: 2.95, y0: top - .25, y1: top, step: .5 });
    const df = V3(-R.x, 0, -R.z), l = { x, z, g, top, s: best.s, bad: best.bad, cab, df, low: V3(x, g + 1.2, z), high: V3(x - df.x * .3, top + 1.2, z - df.z * .3), gate: V3(x + df.x * 3.4, top + .6, z + df.z * 3.4), up: 0 }; lifts.push(l);
  }
  const frame = new THREE.Mesh(M.build(), patch(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 40, specular: '#333333' }), { key: 'skyframe' })); frame.castShadow = frame.receiveShadow = true; group.add(frame);

  // Little lamps along every rim, for the night
  { const pos = [], col = [], c = new THREE.Color(), add = (F, r, lip, i0, step, cs, shut) => { for (let i = i0, n = 0; i < F.N; i += Math.round(step / F.ds), n++) if (!shut || shut(i) < .05) for (const q of [-1, 1]) { if (lip(i, q) < 1) continue; const b = lip(i, q) * q, p = F.P[i].clone().addScaledVector(F.Rb[i], Math.sin(b) * (r + .1)).addScaledVector(F.Ub[i], -Math.cos(b) * (r + .1) + .06); pos.push(p.x, p.y, p.z); c.set(cs[n % cs.length]); col.push(c.r, c.g, c.b); } }; add(ring, WIDE, lipR, 0, 2.5, ['#ffd58a', '#8ff0f0']); for (const e of done) add(e.F, RAD, () => 1.5, Math.round(16 / e.F.ds), 2.2, [e.c[0], '#ffd9a0'], e.shut);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uTime: U.uTime }, vertexShader: 'attribute vec3 aC; varying vec3 vC; uniform float uNight,uTime; void main(){ vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(110./max(-mv.z,.6),1.8,15.); vC=aC*uNight*(.8+.2*sin(uTime*1.3+position.x+position.z))*smoothstep(.5,2.,-mv.z); }', fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*(smoothstep(.5,0.,r)*.55+2.2*smoothstep(.16,0.,r)),1.); }' })); m.frustumCulled = false; m.renderOrder = 9; group.add(m); this_lamps = m; }

  // ---- Riding ----
  const SL = done.map((e) => ({ len: e.F.len, frame: e.F.at, G: 9.8, DRAG: .032, ROLL: .03, exit: e })), eye = V3(), tmp = V3(); let P = null, audio = null, say = () => {}, find = () => {}, roll = 0, laps = 0;
  const ahead = (s, d) => ((d - s) % L + L) % L;
  const next = () => { let b = null, bd = 1e9; for (const x of SL) { const d = ahead(P.sky.s, x.exit.s); if (d > 1 && d < bd) { bd = d; b = x; } } return b; };
  const enter = (s, x) => { const f = ring.at(s); P.sky = { s, v: 1, o: 0, vo: 0, t: 0, from: P.pos.clone(), ha: Math.atan2(-f.T.x, -f.T.z), want: null, gone: 0, half: false }; P.seat = null; P.mode = 'ride'; P.vel.set(0, 0, 0); P.yaw = P.sky.ha + wrap(P.yaw - P.sky.ha); P.sky.turn = -wrap(P.yaw - P.sky.ha); audio?.splash(.5); find('The Sky River'); say(x || 'Lie back. It goes round and round, for as long as you like.', 5.5); };
  const go = (l, up, x) => { P.lift = { l, up, t: 0, from: P.pos.clone() }; P.mode = 'ride'; P.vel.set(0, 0, 0); x.audio.note(up ? 2 : 5); if (up) x.say('Hold on to your hat.', 2.5); };
  const things = [...lifts.flatMap((l) => [
    { label: 'Take the lift to the Sky River', pos: l.low, r: 3.4, act: (x) => go(l, true, x) },
    { label: 'Take the lift down', pos: l.high, r: 2.9, act: (x) => go(l, false, x) },
    { label: 'Slip into the Sky River', pos: l.gate, r: 2.6, act: () => enter(l.s) }]),
  { sky: true, r: 3, get pos() { return P?.sky ? P.pos : null; }, get label() { return P?.sky && !P.sky.want && P.sky.t >= 1 ? 'Slide down to ' + next().exit.to : ''; }, act: (x) => { P.sky.want = next(); x.audio.note(6); x.say('Next gate: ' + P.sky.want.exit.to + '.', 3); } }];
  return {
    tune, pools: splash, ring, exits: done, lifts, things, group, enter, get roll() { return roll; }, get rush() { return P?.sky ? .1 + clamp(P.sky.v / 12) * .3 : 0; },
    bind(p) { P = p; },
    // Up or down in the lift: quick, but soft at both ends
    lift(dt) {
      if (P.lift.b) return this.dip(dt); const q = P.lift, l = q.l; q.t += dt; const a = clamp(q.t / .7), dur = 4.6, k = clamp((q.t - .7) / dur), e = k * k * k * (k * (k * 6 - 15) + 10), y0 = l.g + .2, u = q.up ? e : 1 - e, y = lerp(y0, l.top, u); l.up = u; l.cab.position.y = y; tmp.set(l.x, y + 1.65, l.z); P.pos.lerpVectors(q.from, tmp, a * a * (3 - 2 * a));
      if (k >= 1) { const o = clamp((q.t - .7 - dur) / .6), s = q.up ? 2.15 : 2.35; tmp.set(l.x + l.df.x * s * o, (q.up ? l.top : lerp(l.g + .2, ground(l.x + l.df.x * s, l.z + l.df.z * s), o)) + 1.65, l.z + l.df.z * s * o); P.pos.copy(tmp); if (o >= 1) { P.lift = null; P.mode = 'walk'; if (q.up) say('Everything looks smaller from here. Step into the water when you are ready.', 5); } }
    },
    // The endless ring: the stream carries you, W and S hurry or slow you a little, A and D drift you from side to side
    float(dt, mx, mz, t, still) {
      const s = P.sky; s.t = Math.min(1, s.t + dt / 1.2); const want = s.want ? 8.5 : 4.6 + mz * 2.6; s.v += (want - s.v) * (1 - Math.exp(-dt * (s.want ? 1.6 : .9))); const s0 = s.s, step = s.v * dt; s.gone += step;
      if (s.want && ahead(s0, s.want.exit.s) <= step + .01) { const on = s.want, f = on.frame(0); P.sky = null; P.ride = { on, s: 0, v: Math.min(s.v, 6), t: 0, o: 1, from: P.pos.clone(), d: V3(0, -1, 0), oy: 0, op: 0, ly: Math.atan2(-f.T.x, -f.T.z), lp: 0, roll: 0 }; P.ride.oy = wrap(P.yaw - P.ride.ly); P.yaw = P.ride.ly = P.ride.ly + P.ride.oy; P.ride.sy = P.ride.ly - P.ride.oy; P.ride.sp = -.1; P.ride.lp = P.pitch; P.ride.op = P.pitch; return; }
      s.s = (s0 + step) % L; if (!s.half && s.gone > L) { s.half = true; find('Once round the sky'); say('Once round the whole island. The water does not mind if you go again.', 5.5); }
      let f = ring.at(s.s); s.vo += (mx * 2.2 + f.k * -s.v * s.v * .5 - s.o * 2.2 + Math.sin(t * .5) * .16 - s.vo * 1.6) * dt; s.o = clamp(s.o + s.vo * dt, -.5, .5);
      const h = Math.atan2(-f.T.x, -f.T.z), dh = wrap(h - s.ha); s.ha = h; const turn = s.turn * (1 - Math.exp(-dt * 1.6)); s.turn -= turn; P.yaw += dh + turn;
      eye.copy(f.c).addScaledVector(f.R, s.o).addScaledVector(UP, -.12 + .1 * s.o * s.o + (still ? 0 : .025 * Math.sin(t * 1.9) + .015 * Math.sin(t * 3.1))); const k = s.t * s.t * (3 - 2 * s.t); P.pos.lerpVectors(s.from, eye, k); if (s.t < 1) P.pos.y += Math.sin(Math.PI * k) * .25; roll = lerp(roll, still ? 0 : s.o * -.08 + .012 * Math.sin(t * .8), 1 - Math.exp(-dt * 3)); P.vel.set(0, 0, 0);
    },
    // The end of a slide: into the splash pool
    land(e) { const T = e.F.T[e.F.N], b = splash.all.find((q) => q.e === e), v = Math.min(5, P.ride.v); P.ride = null; P.mode = 'ride'; P.vel.set(0, 0, 0); P.lift = { b, e, t: 0, y: P.pos.y, vy: T.y * v, v, tx: T.x, tz: T.z, hit: false }; audio.slide(0); },
    dip(dt) {
      const q = P.lift, b = q.b, p = P.pos; q.t += dt; p.x += q.tx * q.v * dt; p.z += q.tz * q.v * dt; const d = Math.hypot(p.x - b.x, p.z - b.z), m = b.r - .75; if (d > m) { p.x = b.x + (p.x - b.x) / d * m; p.z = b.z + (p.z - b.z) / d * m; }
      if (!q.hit) { q.vy -= 9.8 * dt; p.y += q.vy * dt; if (p.y < b.y + .72) { q.hit = true; q.t = 0; q.y = p.y; splash.splash(b, p.x + q.tx * .3, p.z + q.tz * .3); audio.splash(1); setTimeout(() => audio.splash(.35), 420); find(SHAPE_NAMES[q.e.kind]); say(HELLO[q.e.kind], 5); } return; }
      q.v *= Math.exp(-dt * 3.2); const up = sm(.75, 1.9, q.t), stand = b.gm + .03 + 1.65; p.y = lerp(b.y + .42 + (q.y - b.y - .42) * Math.exp(-q.t * 7) + .05 * Math.sin(q.t * 7) * Math.exp(-q.t * 2), stand, up); if (q.t > 1.95) { P.lift = null; P.mode = 'walk'; }
    },
    update(dt, t, p, au, f, sy) {
      P = p; audio = au; find = f; say = sy; splash.update(dt, P); for (const l of lifts) { if (P.lift?.l === l) continue; const near = Math.hypot(P.pos.x - l.x, P.pos.z - l.z) < 6 && P.pos.y > l.top, y = near ? 1 : 0; if (!near && Math.hypot(P.pos.x - l.x, P.pos.z - l.z) < 3 || near) l.up = y; else l.up += (y - l.up) * (1 - Math.exp(-dt * .6)); l.cab.position.y = lerp(l.g + .2, l.top, l.up);
        if ((P.mode === 'walk' || P.mode === 'air') && !P.ride && !P.sky && P.pos.y > l.top + .8 && (P.pos.x - l.x) * l.df.x + (P.pos.z - l.z) * l.df.z > 3.05) enter(l.s); } // just walk in
      this_lamps.visible = U.uNight.value > .02;
    },
  };
}
let this_lamps = null;
export const SHAPE_NAMES = { heart: 'Down the heart', ribbon: 'Down the ribbon', dipper: 'Down the big dipper', corkscrew: 'Down the corkscrew tunnel', pendulum: 'Down the pendulum', swoop: 'Down the kite’s swoop', frog: 'Down the frog hops', eight: 'Down the figure of eight', double: 'Down the change of mind', dolphin: 'Down the dolphin leaps' };
const HELLO = {
  heart: 'You just slid down a heart. The jetty is a little way along the beach.', ribbon: 'Left, right, left, right. The stargazing net is close by; bring the night with T.', dipper: 'Out of the Big Dipper. A little further along you can set lanterns on the water.', corkscrew: 'Round and round in the glow, and out. Listen: that is the wave organ.', pendulum: 'There and back and there again. This is the side where the sun comes up.',
  swoop: 'Down, up, and round, like a kite. There is one on this beach.', frog: 'Hop, hop, hop, like the frogs up at the waterfall. Follow the stream.', eight: 'A whole figure of eight. The plank walk leads into the mangroves.', double: 'One way, a tunnel, and then the other way. The lighthouse has the other good view.', dolphin: 'Three leaps across the sea, to the blossom tree.',
};
