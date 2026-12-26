// Small creatures and beach finds, sculpted from smooth deformed spheres and jointed limbs rather than stacked balls.
import * as THREE from 'three';
import { V3, Mesher, smoothSphere, clamp } from './core.js';

// A smooth sphere pushed into shape: fn(v) gets each unit-sphere point and returns where it goes
export function sculpt(detail, fn) {
  const g = smoothSphere(detail), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const v = fn(V3().fromBufferAttribute(P, i)); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const UP = V3(0, 1, 0);
// A tapering tube through a list of points, with round joints
export function limb(M, pts, r0, r1, color, sides = 6) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = V3(...pts[i]), b = V3(...pts[i + 1]), d = V3().subVectors(b, a), L = d.length(), t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
    const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1, g = new THREE.CylinderGeometry(rb, ra, L, sides, 1, true);
    M.add(g, { matrix: new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(1, 1, 1)), color });
    M.add(new THREE.SphereGeometry(rb * 1.05, sides, 4), { pos: pts[i + 1], color });
  }
  M.add(new THREE.SphereGeometry(r0 * 1.05, sides, 4), { pos: pts[0], color });
}
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();

// ---- Ghost crab: a pale sandy crab with a squarish shell, eyes on stalks and one big claw. Faces +z, walks sideways ----
export function crabGeo() {
  const M = new Mesher(), shell = '#dcc59c', leg = '#d2b98e', tip = '#b89b70';
  M.add(sculpt(3, (v) => V3(v.x * .1 * (1 + .12 * (1 - v.z * v.z)), (v.y > 0 ? v.y * .052 : v.y * .03) + .085, v.z * .082 * (1 - .18 * v.x * v.x) + (v.z > 0 ? .006 : 0))),
    { color: (o, p) => mix(shell, '#efe1c2', (p.y - .07) * 18 + .25 * Math.sin(p.x * 160) * Math.sin(p.z * 140)) });
  for (const q of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const z = -.045 + i * .028, s = 1 - Math.abs(i - 1.5) * .08; limb(M, [[q * .085, .08, z], [q * .16 * s, .115, z - .01 + i * .006], [q * .225 * s, .045, z - .02 + i * .014], [q * .245 * s, 0, z - .025 + i * .018]], .012, .005, leg); }
    const k = q > 0 ? 1.35 : 1; // ghost crabs carry one claw bigger than the other
    limb(M, [[q * .06, .08, .065], [q * .1, .085, .1], [q * .085, .075, .135]], .013 * k, .016 * k, leg);
    M.add(sculpt(2, (v) => V3(v.x * .026 * k, v.y * .022 * k, v.z * .036 * k)), { pos: [q * .085, .075, .15], color: shell });
    for (const f of [-1, 1]) limb(M, [[q * .085 + f * .008 * k, .075 + f * .006, .175], [q * .085 + f * .006 * k, .07 + f * .004, .205 + .01 * k]], .007 * k, .002, tip, 4);
    limb(M, [[q * .028, .11, .07], [q * .034, .165, .078]], .006, .005, leg, 5);
    M.add(sculpt(1, (v) => V3(v.x * .008, v.y * .013, v.z * .008)), { pos: [q * .035, .17, .079], color: '#1d1a17' });
  }
  return M.build();
}

// ---- A cat curled in a loaf, eyes closed, tail wrapped round its paws. Faces +x ----
export function catMesh(M, at0, color = '#e39a4e') {
  const [x, y, z] = at0, dark = '#a85e22', white = '#fff3e2', p = (a, b, c) => [x + a, y + b, z + c];
  const tabby = (pt, base) => (Math.sin(pt.x * 55 + Math.sin(pt.z * 30) * 1.5) > .35 && pt.y > y + .1 ? dark : base);
  M.add(sculpt(4, (v) => { const b = V3(v.x * .25, v.y * .14, v.z * .155 * (1 - .12 * Math.max(0, v.x))); if (b.y < -.09) b.y = -.09 + (b.y + .09) * .25; b.y += .03 * Math.max(0, -v.x) * Math.max(0, v.y); return b.add(V3(0, .14, 0)); }),
    { pos: p(0, 0, 0), color: (o, pt) => (o.y < -.08 && o.x > .1 ? white : tabby(pt, color)) });
  M.add(sculpt(3, (v) => { const h = V3(v.x * .092, v.y * .082, v.z * .102 * (1 + .1 * Math.max(0, -v.y))); if (v.x > .45) h.x += .022 * (v.x - .45) * (1 - Math.abs(v.y)); return h; }),
    { pos: p(.255, .3, 0), color: (o, pt) => (o.x > .38 && o.y < .12 && Math.abs(o.z) < .75 ? white : o.y > .45 && Math.sin(o.z * 14) > .2 ? dark : color) });
  for (const q of [-1, 1]) {
    M.add(new THREE.ConeGeometry(1, 1, 4), { pos: p(.235, .385, q * .056), rot: [q * .32, .78, 0], scale: [.036, .072, .03], color });
    M.add(new THREE.ConeGeometry(1, 1, 4), { pos: p(.242, .38, q * .054), rot: [q * .32, .78, 0], scale: [.02, .05, .012], color: '#e8a3a0' });
    M.add(new THREE.TorusGeometry(.018, .0055, 4, 10, Math.PI * .8).rotateY(Math.PI / 2).rotateX(Math.PI * 1.1), { pos: p(.338, .325, q * .042), rot: [q * .25, 0, 0], color: '#1a0f08' }); // eyes closed, content
    M.add(sculpt(2, (v) => V3(v.x * .06, v.y * .028, v.z * .033)), { pos: p(.215, .03, q * .055), color: white }); // front paws tucked in
    for (let w = 0; w < 3; w++) limb(M, [[x + .34, y + .282, z + q * .03], [x + .36, y + .277 - w * .01, z + q * (.09 + w * .005)]], .0012, .0008, '#f4efe6', 3); // whiskers
  }
  M.add(sculpt(1, (v) => V3(v.x * .008, v.y * .007, v.z * .011)), { pos: p(.36, .29, 0), color: '#d77b7b' });
  const tail = new THREE.CatmullRomCurve3([V3(-.24, .07, 0), V3(-.2, .045, .12), V3(-.02, .035, .17), V3(.14, .035, .14), V3(.22, .04, .09)].map((v) => v.add(V3(x, y, z))));
  M.add(new THREE.TubeGeometry(tail, 24, .028, 8), { color: (o) => (Math.sin(o.x * 60 + o.z * 40) > .3 ? dark : color) });
  M.add(new THREE.SphereGeometry(.028, 8, 6), { pos: [tail.points[4].x, tail.points[4].y, tail.points[4].z], color: dark });
}

// ---- A crouched rabbit, ears up, faces +x. Mostly white so instance colours tint the fur ----
export function bunnyGeo() {
  const M = new Mesher(), W = '#ffffff', K = '#f2c4c0';
  M.add(sculpt(4, (v) => { const b = V3(v.x * .19, v.y * .135, v.z * .12); if (v.x < 0) { b.z *= 1 + .28 * -v.x * (1 - Math.abs(v.y)); b.y += .035 * -v.x * Math.max(0, v.y); } if (b.y < -.1) b.y = -.1 + (b.y + .1) * .3; return b.add(V3(-.02, .14, 0)); }), { color: (o) => (o.y < -.4 ? '#f7f2ec' : W) });
  M.add(sculpt(3, (v) => { const h = V3(v.x * .088, v.y * .078, v.z * .074); if (v.x > 0) h.z *= 1 - .22 * v.x * Math.max(0, -v.y + .3); h.y -= .012 * Math.max(0, v.x) * Math.max(0, -v.y); return h; }), { pos: [.155, .255, 0], color: W });
  for (const q of [-1, 1]) {
    M.add(sculpt(2, (v) => V3(v.x * .02, v.y * .118, v.z * .036 * (1 - .3 * Math.max(0, v.y)))), { pos: [.11, .4, q * .036], rot: [q * .16, 0, .32], color: W });
    M.add(sculpt(2, (v) => V3(v.x * .008, v.y * .095, v.z * .022 * (1 - .3 * Math.max(0, v.y)))), { pos: [.126, .395, q * .036], rot: [q * .16, 0, .32], color: K });
    M.add(new THREE.SphereGeometry(.017, 10, 8), { pos: [.198, .282, q * .05], color: '#16100e' });
    M.add(new THREE.SphereGeometry(.0045, 5, 4), { pos: [.211, .29, q * .057], color: '#ffffff' });
    M.add(sculpt(2, (v) => V3(v.x * .045, v.y * .022, v.z * .022)), { pos: [.14, .022, q * .042], color: '#f7f2ec' }); // front paws
    M.add(sculpt(2, (v) => V3(v.x * .085, v.y * .024, v.z * .03)), { pos: [-.06, .022, q * .088], color: '#f7f2ec' }); // long hind feet
  }
  M.add(sculpt(1, (v) => V3(v.x * .009, v.y * .008, v.z * .012)), { pos: [.24, .252, 0], color: '#e08a92' });
  M.add(sculpt(2, (v) => V3(v.x * .045, v.y * .045, v.z * .048)), { pos: [-.215, .17, 0], color: '#fffaf4' });
  return M.build();
}

// ---- Shells: a turban shell lying on its side, a ribbed scallop, a starfish. All about 1 unit across ----
export function turbanGeo() {
  const M = new Mesher(), N = 70, R = 12, turns = 3.4;
  const P = (i, j) => { const u = i / N, th = u * turns * 6.2832, g = Math.pow(.14, 1 - u), ax = V3(Math.cos(th), 0, Math.sin(th)), ph = j / R * 6.2832, r = .36 * g;
    return V3(0, (1 - g) * .95, 0).addScaledVector(ax, .42 * g).addScaledVector(ax, Math.cos(ph) * r).add(V3(0, Math.sin(ph) * r * .9, 0)); };
  const C = (i, j) => { const u = i / N, th = u * turns * 6.2832; return Math.sin(th * 3.5) > .55 ? '#b8743f' : mix('#f4e2c8', '#e0b48a', .5 + .5 * Math.sin(j / R * 6.2832 * 3)); };
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) M.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), [C(i, j), C(i, j + 1), C(i + 1, j + 1), C(i + 1, j)]);
  const g = M.build(); g.rotateZ(Math.PI / 2 - .25); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - .05, 0); return g;
}
export function scallopGeo() {
  const M = new Mesher(), NR = 9, NA = 30, A = 1.15;
  const P = (i, j, top) => { const r = i / NR, a = (j / NA * 2 - 1) * A, rib = .5 + .5 * Math.cos(a * 17); return V3(Math.sin(a) * r, top ? .24 * Math.pow(1 - r * r, .7) * r + .035 * r * rib + .02 : .01, Math.cos(a) * r - .45); };
  const C = (i, j) => { const a = (j / NA * 2 - 1) * A, rib = Math.cos(a * 17); return mix(rib > 0 ? '#f7c6b0' : '#fbe6da', '#d9846a', (Math.sin(i * 2.6) > .7 ? .5 : 0) + i / NR * .25); };
  for (const top of [1, 0]) for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const q = [P(i, j, top), P(i, j + 1, top), P(i + 1, j + 1, top), P(i + 1, j, top)]; if (!top) q.reverse(); M.quad(...q, [C(i, j), C(i, j + 1), C(i + 1, j + 1), C(i + 1, j)]); }
  for (const q of [-1, 1]) M.tri(V3(0, .02, -.45), V3(q * .22, .02, -.47), V3(q * .16, .03, -.32), '#f2b8a0', [0, 0, 0], V3(0, 1, 0)); // the little ears at the hinge
  return M.build();
}
export function starGeo(base = '#e8703a', bump = '#ffd6a8') {
  const M = new Mesher(), NT = 100, NR = 8, f = (th) => Math.pow(.5 + .5 * Math.cos(5 * th), 2.2), L = (th) => .24 + .76 * f(th);
  const P = (i, j, top) => { const th = i / NT * 6.2832, r = j / NR, l = L(th) * r; return V3(Math.cos(th) * l, top ? .02 + .15 * Math.sqrt(1 - r * r) * (.35 + .65 * Math.sqrt(f(th))) : .004, Math.sin(th) * l); };
  const C = (i, j) => { const th = i / NT * 6.2832, r = j / NR; return Math.sin(th * 45) * Math.sin(r * 26) > .55 ? bump : mix(base, '#ffb070', r * .6 * f(th)); };
  for (let i = 0; i < NT; i++) for (let j = 0; j < NR; j++) {
    M.quad(P(i, j, 1), P(i + 1, j, 1), P(i + 1, j + 1, 1), P(i, j + 1, 1), [C(i, j), C(i + 1, j), C(i + 1, j + 1), C(i, j + 1)]);
    M.quad(P(i, j, 0), P(i, j + 1, 0), P(i + 1, j + 1, 0), P(i + 1, j, 0), mix(base, '#f3c39a', .5));
  }
  for (let i = 0; i < NT; i++) M.quad(P(i, NR, 1), P(i + 1, NR, 1), P(i + 1, NR, 0), P(i, NR, 0), base); // the rim
  return M.build();
}
