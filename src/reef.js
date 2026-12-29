// Corals, seagrass, a little wreck, and everything that swims.
import * as THREE from 'three';
import { EELS } from './eels.js';
import { MEADOW } from './dugong.js';
import { STATION } from './mantas.js';
import { LAGOON, SHIP, tube, A0, U, V3, Mesher, patch, SWAY, scatter, smoothSphere, lumpy, ground, shore, at, rnd, pick, lerp, clamp, sm, waveH } from './core.js';
import { hullMesh, spots } from './land.js';
import { solid, movers } from './collide.js';

const HUBS = []; // centres of the reef patches, so fish can live over them
const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });

function corals(scene) {
  const mat = patch(lam(), { key: 'coral', bump: [2.4, .9], frag: `diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.8)*(.55+.75*texture2D(uNoise,vW.xz*2.3+vW.y*1.7).r);` });
  const soft = patch(lam({ side: THREE.DoubleSide }), { key: 'soft', vert: SWAY });
  // Staghorn: recursive branches
  const stag = new Mesher(), cyl = new THREE.CylinderGeometry(.5, 1, 1, 5, 1, true).translate(0, .5, 0), ball = new THREE.SphereGeometry(1, 7, 5);
  const branch = (p, d, l, r, n) => {
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d); stag.add(cyl, { matrix: new THREE.Matrix4().compose(p, q, V3(r, l, r)), color: n ? '#c9c2bd' : '#ffffff' });
    const e = p.clone().addScaledVector(d, l);
    if (!n) return;
    for (let i = 0; i < 3; i++) branch(e, d.clone().add(V3(rnd(-.8, .8), rnd(.05, .6), rnd(-.8, .8))).normalize(), l * rnd(.65, .9), r * .7, n - 1);
  };
  for (let i = 0; i < 5; i++) branch(V3(rnd(-.1, .1), -.05, rnd(-.1, .1)), V3(Math.cos(i * 1.26) * .8, .8, Math.sin(i * 1.26) * .8).normalize(), .3, .055, 3);
  // Table
  const table = new Mesher().add(cyl, { scale: [.16, .5, .16], color: '#a89a90' });
  { const g = new THREE.CylinderGeometry(1, .25, .16, 26, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + .1 * Math.sin(a * 5) + .06 * Math.sin(a * 11); P.setXYZ(i, P.getX(i) * k, P.getY(i) + .05 * Math.sin(a * 3), P.getZ(i) * k); } g.computeVertexNormals(); table.add(g, { pos: [0, .52, 0], color: (o) => Math.hypot(o.x, o.z) > .8 ? '#ffffff' : '#cfc6c0' }); }
  for (let i = 0; i < 130; i++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * .95; table.add(cyl, { pos: [Math.cos(a) * r, .57, Math.sin(a) * r], scale: [.022, rnd(.06, .13), .022], color: '#ffffff' }); }
  // Brain: rounded with winding grooves
  const brain = smoothSphere(11);
  { const P = brain.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), w = Math.sin(v.x * 13 + 2.6 * Math.sin(v.y * 6 + v.z * 3)) * Math.cos(v.z * 11 + 2.4 * Math.sin(v.x * 6)), k = 1 + .035 * w; P.setXYZ(i, v.x * k, v.y * k * .8, v.z * k); const s = .72 + .28 * w; c.push(s, s, s); } brain.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); brain.computeVertexNormals(); }
  // Tubes
  const tubes = new Mesher(), tb = new THREE.LatheGeometry([[.09, 0], [.13, .5], [.16, 1], [.12, 1.02], [.09, .6]].map((p) => new THREE.Vector2(...p)), 10);
  for (let i = 0; i < 8; i++) tubes.add(tb, { pos: [rnd(-.25, .25), -.05, rnd(-.25, .25)], rot: [rnd(-.35, .35), 0, rnd(-.35, .35)], scale: [1, rnd(.5, 1.3), 1], color: (o) => o.y > .95 ? '#ffffff' : o.y < .7 && Math.hypot(o.x, o.z) < .1 ? '#554a55' : '#d5cbd2' });
  // Sea fan
  const fan = new Mesher(), grow = (p, a, l, n) => { const e = p.clone().add(V3(Math.cos(a) * l, Math.sin(a) * l, 0)), w = .004 + n * .0032, cup = (o) => V3(o.x, o.y, .34 * o.x * o.x + .09 * Math.sin(o.x * 4 + o.y * 3) + .05 * Math.sin(o.y * 7 - o.x * 5)), c = n > 2 ? '#c9b9c4' : '#ffffff'; tube(fan, [cup(p), cup(e)], [w * 1.5 + .002, w * 1.25], [c, c], [p.y * .16, e.y * .16], n > 2 ? 6 : 4); if (n) for (const q of n > 1 ? [-1, 0, 1] : [-1, 1]) grow(e, a + q * rnd(.3, .5) + rnd(-.1, .1), l * rnd(.74, .92), n - 1); };
  grow(V3(0, -.05, 0), 1.57, .34, 5);
  // Anemone
  const anem = new Mesher().add(ball, { scale: [.3, .12, .3], color: '#8d6f8f' });
  for (let i = 0; i < 90; i++) { const a = i * 2.4, r = .03 * Math.sqrt(i), o = V3(Math.cos(a) * r, .08, Math.sin(a) * r), t = o.clone().add(V3(Math.cos(a) * r * .9, rnd(.22, .34), Math.sin(a) * r * .9)), m = o.clone().lerp(t, .55).add(V3(0, .035, 0)); tube(anem, [o, m, t], [.016, .014, .019], ['#a58aab', '#cdb8d0', '#ffffff'], [0, .05, .12], 5); }
  // Seagrass
  const sg = new Mesher(), mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  for (let i = 0; i < 12; i++) { const x = rnd(-.3, .3), z = rnd(-.3, .3), h = rnd(.4, 1), a = rnd(6.28), s = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.018); for (let j = 0; j < 5; j++) { const u = j / 5, v = (j + 1) / 5, A = V3(x + u * u * .1, u * h, z), B = V3(x + v * v * .1, v * h, z), k = 1 - v * .7, l = 1 - u * .7; const f = V3(-s.z, 0, s.x).multiplyScalar(.7); for (const q of [-1, 1]) sg.quad(A.clone().addScaledVector(f, l), A.clone().addScaledVector(s, q * l), B.clone().addScaledVector(s, q * k), B.clone().addScaledVector(f, k), [mixc('#33592a', '#7fa64c', u), mixc('#47763a', '#a0c266', u), mixc('#47763a', '#a0c266', v), mixc('#33592a', '#7fa64c', v)], [u * u * .3, u * u * .3, v * v * .3, v * v * .3], V3(s.x * q * 30, 1, s.z * q * 30).normalize()); /* folded, so it never vanishes edge-on */ } }

  const place = (n, s0, s1, sc, cols, o = {}) => {
    n = Math.round(n * 3.2); // reef patches all the way round the island; the bay in front of the beach stays the richest
    const out = [], hubs = Array.from({ length: Math.ceil(n / 9) }, () => [rnd() < .35 ? A0 + rnd(-.62, .62) : rnd(6.283), rnd(s0, Math.min(s1, 105))]); HUBS.push(...hubs);
    for (let i = 0; i < n * 14 && out.length < n; i++) {
      const h = pick(hubs), c = at(...h), r = Math.sqrt(rnd()) * 9, a = rnd(6.283), x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r, y = ground(x, z);
      if (y > (o.top ?? -1.6) || shore(x, z) < s0 - 8 || Math.hypot(x - EELS.x, z - EELS.z) < EELS.r + 3 || Math.hypot(x - MEADOW.x, z - MEADOW.z) < MEADOW.r * 1.3 || Math.hypot(x - STATION.x, z - STATION.z) < 4) continue; // the garden eels need open sand
      const s = Math.min(rnd(...sc), (-y - .5) / 1.25); if (s < .25) continue; out.push({ p: [x, y - .04 * s, z], ry: rnd(6.28), rx: rnd(-.12, .12), rz: rnd(-.12, .12), s, c: pick(cols) });
    } return out.filter((e) => Math.hypot((e.p[0] - SHIP.x) / 9, (e.p[2] - SHIP.z) / 19) > 1 && Math.hypot(e.p[0] - LAGOON.x, e.p[2] - LAGOON.z) > 25); // no coral through the schooner, nor among the mangroves
  };
  const hot = ['#ff6f91', '#ff9a5a', '#c06ff0', '#ffd05a', '#ff5f6d', '#6fa8ff'];
  const an = place(46, 42, 95, [.8, 1.7], ['#ff9ec4', '#b8ffb0', '#e6c8ff', '#ffe0a0'], { top: -1.8 });
  spots.anemones = an.map((e) => V3(...e.p));
  const R = { far: 52, cell: 26 };
  // Hard corals are solid; fans, anemones and seagrass are soft, so you brush through them
  const hard = (list, up, w, h) => { for (const e of list) solid('e', { x: e.p[0], y: e.p[1] + up * e.s, z: e.p[2], a: w * e.s, b: h * e.s, c: w * e.s }); return list; };
  scene.add(
    scatter(stag.build(), mat, hard(place(420, 36, 135, [.8, 2.3], ['#ff8fa8', '#ffb36b', '#9f86ff', '#ffe08a', '#7fc4ff', '#ff7f6b']), .4, .6, .55), R),
    scatter(table.build(), mat, hard(place(120, 45, 130, [.8, 2.2], ['#d99a6c', '#8fb58a', '#b98ad0', '#e0b070'], { top: -2.6 }), .5, 1, .2), R),
    scatter(brain, patch(lam(), { key: 'brain', bump: [2., .7] }), spots.brains = hard(place(150, 36, 135, [.3, 1.1], ['#d8b04a', '#8fbf5a', '#e08a5a', '#c78fb0', '#6fb59a']), 0, 1, .82), R),
    scatter(tubes.build(), mat, hard(place(230, 45, 130, [.8, 1.8], hot), .45, .4, .65), R),
    scatter(fan.build(), soft, place(260, 45, 130, [.8, 1.9], ['#ff5fa0', '#b45fe0', '#ff8a4a', '#ffd24a'], { top: -2.6 }), R),
    scatter(anem.build(), soft, an, { ...R, cast: false }),
    scatter(sg.build(), soft, place(1100, 14, 60, [.6, 1.3], ['#ffffff', '#e0f0c0'], { top: -.9 }), { cast: false, far: 50 }),
    scatter(lumpy(6, .45, 1.6, 4), mat2(), hard(place(90, 50, 130, [.6, 2.4], ['#7d7480', '#8a7a78', '#6f7a78']), 0, 1, 1), R));

  // Swim-through arch
  const [ax, az] = at(A0 - .3, 72), ag = new THREE.TorusGeometry(3.1, 1.05, 18, 40), P = ag.attributes.position;
  for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), k = 1 + .1 * Math.sin(v.x * 2.3 + v.y * 1.7) + .08 * Math.sin(v.z * 4 + v.y * 3); P.setXYZ(i, v.x * k, v.y * k, v.z * (1 + .5 * Math.sin(v.x * 1.4))); }
  ag.computeVertexNormals(); const arch = new THREE.Mesh(ag, mat2('#8a7d80')); arch.position.set(ax, ground(ax, az) + .8, az); arch.rotation.y = .3; arch.castShadow = arch.receiveShadow = true; scene.add(arch); spots.arch = arch.position;
  for (let i = 0; i < 22; i++) { const q = i / 22 * 6.2832, x = Math.cos(q) * 3.1, y = Math.sin(q) * 3.1, k = 1 + .1 * Math.sin(x * 2.3 + y * 1.7) + .08 * Math.sin(y * 3), w = V3(x * k, y * k, 0).applyEuler(arch.rotation).add(arch.position); solid('e', { x: w.x, y: w.y, z: w.z, a: 1.1, b: 1.1, c: 1.1 }); }

  // Wreck and chest
  const [wx, wz] = at(A0 + .42, 92), y = ground(wx, wz), hull = hullMesh('#5f5342', '#57604f', true); hull.scale.setScalar(2.6); hull.position.set(wx, y - .35, wz); hull.rotation.set(.35, .8, .12, 'YXZ'); hull.castShadow = hull.receiveShadow = true; scene.add(hull); spots.wreck = hull.position;
  hull.updateMatrixWorld(); for (const p of hull.userData.planks) { const w = p.clone().applyMatrix4(hull.matrixWorld); solid('e', { x: w.x, y: w.y, z: w.z, a: .27, b: .27, c: .27 }); }
  const ch = new Mesher(), bx = new THREE.BoxGeometry(1, 1, 1); ch.add(bx, { pos: [0, .2, 0], scale: [.8, .4, .5], color: '#6b4a2e' }); for (const q of [-.3, 0, .3]) ch.add(bx, { pos: [q, .2, 0], scale: [.05, .43, .54], color: '#b08a3c' });
  ch.add(new THREE.CylinderGeometry(.25, .25, .8, 14, 1, false, 0, Math.PI), { pos: [0, .5, -.27], rot: [-.9, 0, 1.5708, 'XYZ'], color: '#7a5535' });
  for (let i = 0; i < 70; i++) ch.add(new THREE.CylinderGeometry(.035, .035, .01, 8), { pos: [rnd(-.33, .33), .4 + rnd(.07), rnd(-.18, .18)], rot: [rnd(-.8, .8), 0, rnd(-.8, .8)], color: '#ffcf4a' });
  const cx = wx + 3.4, cz = wz - 2.6, chest = new THREE.Mesh(ch.build(), patch(lam({ side: THREE.DoubleSide }), { key: 'chest' })); chest.position.set(cx, ground(cx, cz) - .06, cz); chest.rotation.y = 2.6; chest.castShadow = true; scene.add(chest); spots.chest = chest.position; solid('b', { x: cx, z: cz, hx: .42, hz: .28, y1: chest.position.y + .75, ry: 2.6 });
}
const mat2 = (c = '#fff') => patch(new THREE.MeshLambertMaterial({ color: c }), { key: 'reefrock', bump: [.4, 1.6], frag: `vec4 q1=texture2D(uNoise,vW.xz*.3+vW.y*.21),q2=texture2D(uNoise,vW.xy*.7); diffuseColor.rgb*=.55+q1.r*.9; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.17,.28),smoothstep(.45,.85,q2.g)*.55);` });

// ---- Fish ----
// Body is lofted along +x; `paint(u,v)` gets length (0 nose..1 tail) and height (-1..1).
export function fishGeo({ H, W = .3, paint, tail = '#fff', fin = '#fff', dorsal = .35, fork = .5, nose = .55, S = 14, R = 12 }) {
  const M = new Mesher(), prof = (u) => H * (Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * .97 + .015), nose + .12)), .75) * .94 + .05 + .05 * u);
  const P = (i, j) => { const u = i / S, a = j / R * 6.2832, h = prof(u); return V3(.5 - u, Math.sin(a) * h, Math.cos(a) * h * W / H * (1 - u * .6)); };
  const N = (i, j) => { const a = j / R * 6.2832, sl = (prof(clamp((i + .5) / S)) - prof(clamp((i - .5) / S))) * S; return V3(sl * .8, Math.sin(a), Math.cos(a) * 1.6).normalize(); };
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const c = (ii, jj) => paint(ii / S, Math.sin(jj / R * 6.2832)); M.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), [c(i, j), c(i, j + 1), c(i + 1, j + 1), c(i + 1, j)], [0, 0, 0, 0], [N(i, j), N(i, j + 1), N(i + 1, j + 1), N(i + 1, j)]); }
  const n = V3(0, .5, .86), th = Math.max(H * 1.05, .14); // fins
  for (const q of [1, -1]) M.quad(V3(-.47, 0, 0), V3(-.6, q * th * .55, 0), V3(-.74, q * th, 0), V3(-.74 + fork * .2, 0, 0), tail, [0, 0, 0, 0], n);
  for (let i = Math.round(S * .25); i < S * .84; i++) for (const q of [1, -.75]) { if (q < 0 && i < S / 2) continue; const u = i / S, v = (i + 1) / S, h = (x) => prof(x) + H * dorsal * Math.sin(Math.PI * clamp((x - .18) / .74)) ** .6; M.quad(V3(.5 - u, prof(u) * q * .9, 0), V3(.5 - v, prof(v) * q * .9, 0), V3(.46 - v, h(v) * q, 0), V3(.46 - u, h(u) * q, 0), fin, [0, 0, 0, 0], n); }
  for (const q of [1, -1]) { const z = prof(.33) * W / H * .8; M.tri(V3(.17, -.03, q * z), V3(.0, .03, q * (z + .12)), V3(-.02, -.09, q * (z + .07)), fin, [0, 0, 0], n); const e = .13, ez = prof(e) * W / H * .72; M.add(new THREE.SphereGeometry(.032, 5, 4), { pos: [.5 - e, prof(e) * .3, q * ez], color: '#f7f3e6' }); M.add(new THREE.SphereGeometry(.021, 5, 4), { pos: [.505 - e, prof(e) * .3, q * (ez + .017)], color: '#0b0b10' }); }
  return M.build();
}
const mixc = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();
const SPECIES = [
  { n: 24, L: .3, sp: .8, spread: 1.9, k: 5, fish: { H: .34, W: .1, nose: .6, dorsal: .3, tail: '#ffe95a', fin: '#ffd21f', paint: (u, v) => mixc('#ffd814', '#ffef7a', -v) } }, // yellow tang
  { n: 60, L: .13, sp: .9, spread: 1.6, k: 4, fish: { S: 9, R: 8, H: .2, W: .12, tail: '#8fd8ff', fin: '#3f8cff', paint: (u, v) => mixc('#2468ff', '#7fe0ff', -v * .8 + .2) } }, // blue chromis
  { n: 16, L: .5, sp: .9, spread: 3.2, k: 3, fish: { H: .21, W: .15, fork: .2, tail: '#ff7fb0', fin: '#ff9a5a', paint: (u, v) => u < .16 ? '#ffb27a' : mixc(mixc('#1fc7b6', '#4f8cff', u), '#ff8fc0', (-v - .3) * 1.4) } }, // parrotfish
  { n: 18, L: .32, sp: .7, spread: 1.7, k: 2, fish: { H: .36, W: .09, nose: .55, dorsal: .5, fork: 0, tail: '#ffd21f', fin: '#ffcf30', paint: (u) => u < .1 ? '#fff' : u < .22 ? '#1b1b22' : u < .5 ? '#fffbe8' : u < .64 ? '#1b1b22' : u < .9 ? '#fff6d0' : '#ffd21f' } }, // butterflyfish
  { n: 20, L: .28, sp: .9, spread: 1.8, k: 2, fish: { H: .28, W: .1, tail: '#ffd21f', fin: '#1a2e9a', paint: (u, v) => (u > .3 && u < .85 && v > .15 && v < .75) || u > .92 ? '#0c1030' : '#2455ff' } }, // regal tang
  { n: 230, L: .17, sp: 1.5, spread: 3.4, k: 1, ball: true, fish: { S: 9, R: 8, H: .13, W: .09, dorsal: .25, tail: '#b8ccd8', fin: '#a8c0cf', paint: (u, v) => mixc('#e8f4fa', '#4a7f9f', v * 1.3) } }, // silversides
  { n: 34, L: .24, sp: .8, spread: 2.2, k: 3, fish: { H: .22, W: .12, fork: .8, tail: '#ffb0d0', fin: '#ff7fb0', paint: (u, v) => mixc('#ff8a3c', '#ff5f8f', u) } }, // anthias
];
function fish(scene) {
  const groups = [], vert = `float tl=smoothstep(.35,-.75,position.x); transformed.z+=sin(uTime*9.+ph+position.x*4.5)*tl*.13;`;
  const mk = (sp, n) => { const m = new THREE.InstancedMesh(fishGeo(sp.fish), patch(lam({ side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: .0 }), { key: 'fish', vert, frag: `diffuseColor.rgb*=1.15*(.82+.3*texture2D(uNoise,vL.xy*vec2(3.,4.)).g); { vec3 v=normalize(cameraPosition-vW),fn=normalize(vNormal*mat3(viewMatrix)); totalEmissiveRadiance+=uLight*.12*uDay*pow(max(dot(fn,normalize(v+uSun)),0.),24.)*exp(min(vW.y,0.)*.08); }` }), n); m.frustumCulled = false; scene.add(m); return m; };
  for (const sp of SPECIES) {
    const schools = [];
    const far = HUBS.filter((h) => Math.abs(Math.atan2(Math.sin(h[0] - A0), Math.cos(h[0] - A0))) > .7 && h[1] > 40);
    for (let q = 0; q < sp.k + (sp.ball ? 2 : 5); q++) { // and more schools over the reef patches all round the island
      const h = q >= sp.k && pick(far), a = q === 0 ? A0 + rnd(-.3, .36) : h ? h[0] : A0 + rnd(-.6, .6), s = q === 0 ? rnd(38, 60) : h ? h[1] : rnd(38, 100), [x, z] = at(a, s);
      schools.push({ hx: x, hz: z, c: V3(x, ground(x, z) + 1.4, z), p: rnd(100), f: Array.from({ length: sp.n }, () => { const o = V3(rnd(-1, 1), rnd(-.5, .5), rnd(-1, 1)); if (sp.ball) o.normalize().multiplyScalar(rnd(.55, 1)); o.multiplyScalar(sp.spread); return { o, p: V3(x, ground(x, z) + 1.4, z).add(o), v: V3(rnd(-1, 1), 0, rnd(-1, 1)), s: sp.L * rnd(.75, 1.25), w: rnd(6.28) }; }) });
    }
    groups.push({ sp, schools, mesh: mk(sp, sp.n * schools.length) });
  }
  // Clownfish stay close to their anemone
  const homes = spots.anemones.slice(0, 22), cs = { L: .13, fish: { H: .22, W: .14, fork: 0, tail: '#ff8a1f', fin: '#ff7a14', paint: (u) => (u > .2 && u < .33) || (u > .5 && u < .63) || (u > .88 && u < .97) ? '#fff' : '#ff6a10' } };
  const clown = mk(cs, homes.length * 3), CF = homes.flatMap((h) => [0, 1, 2].map(() => ({ h, p: rnd(100), r: rnd(.18, .5), w: rnd(.5, 1.1) * pick([-1, 1]), s: rnd(.1, .17) })));

  const M = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(), T = V3(), S = V3(), UP = V3(0, 1, 0);
  const set = (mesh, i, p, d, s) => { X.copy(d).normalize(); X.y *= .6; X.normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z).scale(S.setScalar(s)).setPosition(p); mesh.setMatrixAt(i, M); };
  return { groups, update(dt, t, pl) {
    const fd = spots.feed; fd.t -= dt;
    for (const g of groups) {
      const { sp } = g; let i = 0; const far = shore(pl.x, pl.z) < -12; g.mesh.visible = !far; if (far) continue;
      for (const sc of g.schools) {
        const q = t * .055 + sc.p, tx = sc.hx + Math.sin(q * 1.3) * 11 + Math.sin(q * 2.9) * 4, tz = sc.hz + Math.cos(q) * 11, fl = Math.max(-9, ground(tx, tz));
        sc.c.set(tx, Math.min(-1.3, fl + (sp.ball ? 2.6 : 1.3) + Math.sin(q * 3) * .5), tz);
        const vis = Math.hypot(tx - pl.x, tz - pl.z) < 75, rot = sp.ball ? t * .32 : Math.sin(t * .1 + sc.p) * .8, cr = Math.cos(rot), sr = Math.sin(rot);
        const eat = fd.t > 0 && sc.c.distanceTo(fd.p) < 30, shy = eat ? .8 : 2.6;
        for (const f of sc.f) {
          if (vis) {
            T.set(f.o.x * cr - f.o.z * sr, f.o.y + Math.sin(t * .5 + f.w) * .25, f.o.x * sr + f.o.z * cr); if (eat) T.multiplyScalar(.5); T.add(eat ? fd.p : sc.c).sub(f.p);
            const dl = T.length(), sp0 = sp.sp * (eat ? 1.9 : 1) * (.55 + Math.min(1.6, dl * .5)); T.multiplyScalar(sp0 / (dl + .2)); T.x += Math.sin(t * .9 + f.w * 3) * .22; T.z += Math.cos(t * .8 + f.w * 5) * .22;
            S.copy(f.p).sub(pl); const d = S.length(); let rate = 1.7; if (d < shy && d > .01) { T.addScaledVector(S.multiplyScalar(1 / d), (shy - d) * 2.1); rate = 4.5; }
            const gy = ground(f.p.x, f.p.z) + .35 + f.s * .5; if (f.p.y < gy) T.y += (gy - f.p.y) * 3 + .3; if (f.p.y > -.7) T.y -= (f.p.y + .7) * 4 + .3;
            f.v.lerp(T, 1 - Math.exp(-dt * rate)); f.p.addScaledVector(f.v, dt);
          }
          set(g.mesh, i++, f.p, f.v, f.s);
        }
      }
      g.mesh.instanceMatrix.needsUpdate = true;
    }
    CF.forEach((c, i) => { const a = t * c.w + c.p, r = c.r * (1 + .3 * Math.sin(t * .7 + c.p)); T.set(c.h.x + Math.cos(a) * r, c.h.y + .42 + .14 * Math.sin(t * 1.3 + c.p), c.h.z + Math.sin(a) * r); X.set(-Math.sin(a) * c.w, .15 * Math.cos(t * 1.3 + c.p), Math.cos(a) * c.w); S.copy(X); set(clown, i, T, X.clone(), c.s); }); clown.instanceMatrix.needsUpdate = true;
  } };
}

function bigOnes(scene, current) {
  // Sea turtles
  const mk = () => {
    const g = new THREE.Group(), M = new Mesher(), sph = new THREE.SphereGeometry(1, 28, 18), mat = patch(lam({ side: THREE.DoubleSide }), { key: 'turtle' });
    M.add(sph, { scale: [.55, .2, .44], color: (o) => { const a = Math.atan2(o.z, o.x), r = Math.hypot(o.x, o.z), e = Math.abs(Math.sin(a * 3 + (r > .5 ? .5 : 0))) < .16 || Math.abs(r - .5) < .06; return o.y < -.1 ? '#e6d9a8' : e ? '#d2b368' : r > .9 ? '#8a7a45' : '#5d6b35'; } });
    M.add(sph, { pos: [.66, .02, 0], scale: [.16, .095, .1], color: (o) => o.y < -.3 ? '#e6d9a8' : '#7f8a52' }); M.add(sph, { pos: [.52, -.01, 0], scale: [.14, .07, .08], color: '#8d9560' });
    for (const q of [-1, 1]) M.add(sph, { pos: [.73, .05, q * .078], scale: .018, color: '#0a0a0a' });
    g.add(new THREE.Mesh(M.build(), mat)); const fl = [];
    for (const [x, z, l, w, q] of [[.34, .3, .62, .17, 1], [.34, -.3, .62, .17, -1], [-.42, .24, .28, .13, 1], [-.42, -.24, .28, .13, -1]]) { const m = new Mesher(); m.add(sph, { pos: [-l * .28, 0, q * l * .42], rot: [0, q * .6, 0], scale: [w * .8, .025, l * .55], color: (o) => Math.sin(o.x * 9) * Math.sin(o.z * 11) > .3 ? '#5d6b35' : '#a3a56c' }); const f = new THREE.Mesh(m.build(), mat); f.position.set(x, -.03, z); f.userData = { q, front: l > .5 }; g.add(f); fl.push(f); }
    g.scale.setScalar(1.15); scene.add(g); return { g, fl };
  };
  const T = [{ ...mk(), a: A0 + .02, s: 52, r: 15, w: .05, p: 0 }, { ...mk(), a: A0 - .5, s: 74, r: 20, w: -.04, p: 2 }, { ...mk(), a: A0 + 2.1, s: 64, r: 18, w: .045, p: 4 }, { ...mk(), a: A0 - 2.4, s: 70, r: 16, w: -.05, p: 5 }, { ...mk(), a: A0 + 3.3, s: 58, r: 14, w: .04, p: 6 }, { ...mk(), ride: true, p: 40 }]; spots.rider = T[T.length - 1].g.position; /* the last one rides the current round the island */ spots.turtles = T.map((t) => t.g.position); for (const p of spots.turtles) movers.push({ p, r: .62 });
  // Eagle ray
  const R = new Mesher(), n = 26, w = (z) => .75 * Math.pow(1 - Math.abs(z), .75) + .02, hh = (x, z) => .13 * Math.pow(Math.max(0, 1 - Math.abs(z) * 1.6), 1.4) * Math.sqrt(Math.max(0, 1 - x * x));
  const P = (i, j, q) => { const z = i / n * 2 - 1, x = j / 8 * 2 - 1; return V3(x * w(z) * .62 - Math.abs(z) * .28, hh(x, z) * q + .004 * q, z * 1.15); };
  for (const q of [1, -.6]) for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const c = q < 0 ? '#e9f0f2' : (Math.sin(i * 5.3 + j * 3.1) * Math.sin(j * 4.7 + i) > .62 ? '#cfe3ea' : '#2b4152'), a = P(i, j, q), z2 = (v) => Math.pow(Math.abs(v.z) / 1.15, 1.6); const Q = [a, P(i, j + 1, q), P(i + 1, j + 1, q), P(i + 1, j, q)]; R.quad(...Q, c, Q.map(z2), V3(0, q, 0).normalize()); }
  R.add(new THREE.SphereGeometry(1, 14, 10), { pos: [.5, .03, 0], scale: [.2, .09, .13], color: '#34495a' }); R.add(new THREE.CylinderGeometry(.006, .022, 1.9, 6), { pos: [-1.35, .02, 0], rot: [0, 0, 1.5708], color: '#22323f' });
  const ray = new THREE.Mesh(R.build(), patch(lam({ side: THREE.DoubleSide }), { key: 'ray', vert: `transformed.y+=aSway*sin(uTime*1.7-abs(position.z)*1.1)*.5; transformed.x-=aSway*cos(uTime*1.7)*.08;` })); ray.scale.setScalar(1.35); const ray2 = ray.clone(); ray2.scale.setScalar(1.15); scene.add(ray, ray2); spots.rays = [ray.position, ray2.position];
  // Dolphins, passing by now and then
  const D = new Mesher(), S = 18, prof = (u) => .17 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * .96 + .02), .72)), .8) + .012, sp = new THREE.SphereGeometry(1, 10, 8);
  const DP = (i, j) => { const u = i / S, a = j / 12 * 6.283, r = prof(u); return V3(1 - u * 2, Math.sin(a) * r, Math.cos(a) * r * .9); };
  for (let i = 0; i < S; i++) for (let j = 0; j < 12; j++) { const a = (j + .5) / 12 * 6.283; const nn = (j) => V3(0, Math.sin(j / 12 * 6.283), Math.cos(j / 12 * 6.283)), dc = (j) => (Math.sin(j / 12 * 6.283) < -.4 ? '#cdd8de' : '#566b7c'); D.quad(DP(i, j), DP(i, j + 1), DP(i + 1, j + 1), DP(i + 1, j), [dc(j), dc(j + 1), dc(j + 1), dc(j)], [0, 0, 0, 0], [nn(j), nn(j + 1), nn(j + 1), nn(j)]); }
  D.add(sp, { pos: [1.02, -.03, 0], scale: [.16, .035, .045], color: '#6f8595' }); D.tri(V3(.1, .15, 0), V3(-.28, .13, 0), V3(-.26, .38, 0), '#556a7b'); for (const q of [-1, 1]) { D.tri(V3(.42, -.08, q * .1), V3(.22, -.1, q * .1), V3(.14, -.2, q * .4), '#556a7b', [0, 0, 0], V3(0, 1, 0)); D.tri(V3(-.9, 0, 0), V3(-1.05, 0, 0), V3(-1.2, 0, q * .3), '#556a7b', [0, 0, 0], V3(0, 1, 0)); }
  const dg = D.build(), dm = patch(lam({ side: THREE.DoubleSide }), { key: 'dolphin' }), dol = [0, 1, 2].map(() => { const m = new THREE.Mesh(dg, dm); scene.add(m); return m; }); spots.dolphins = dol.map((d) => d.position);
  const look = V3(), prev = V3();
  const head = (o, p, dt, roll = 0) => { look.copy(p).sub(prev); if (look.lengthSq() > 1e-9) { o.rotation.set(roll, Math.atan2(-look.z, look.x), Math.atan2(look.y, Math.hypot(look.x, look.z)), 'YZX'); } };
  const path = (o, t, h) => o.ride ? current.rider(t * 1.3 + o.p, h, V3()) : orbit(o, t, h);
  const orbit = (o, t, h) => { const [cx, cz] = at(o.a, o.s), q = t * o.w + o.p, x = cx + Math.cos(q) * o.r, z = cz + Math.sin(q * 1) * o.r * .75; return V3(x, Math.min(-1, Math.max(ground(x, z) + .9, lerp(ground(x, z), 0, h + .16 * Math.sin(q * 2.3)))), z); };
  return { update(dt, t) {
    for (const u of T) { prev.copy(path(u, t - .3, .5)); const p = path(u, t, .5); u.g.position.copy(p); head(u.g, p); const k = Math.sin(t * 1.5 + u.p); u.fl.forEach((f) => { const { q, front } = f.userData; f.rotation.set(-q * (front ? k * .62 : Math.sin(t * 1.5 + 1) * .2), front ? q * Math.cos(t * 1.5 + u.p) * .28 : 0, 0); }); }
    for (const [m, o] of [[ray, { a: A0 + .3, s: 78, r: 27, w: -.075, p: 1 }], [ray2, { a: A0 + 2.9, s: 72, r: 24, w: .07, p: 3 }]]) { prev.copy(path(o, t - .3, .42)); const p = path(o, t, .42); m.position.copy(p); head(m, p, dt, -.18); }
    const cyc = 75, c = (t + 45) % cyc, on = c < 30 && U.uUnder.value < .5; // travel across the bay, leaping
    dol.forEach((d, i) => { d.visible = on; if (!on) { d.position.y = -50; return; } const pos = (c) => { const [bx, bz] = at(A0, 118 + i * 5), u = c * 4.2 - 62 - i * 3.2; const q = ((c + i * .55) % 3.6) / 3.6, y = Math.sin(q * 6.283); return V3(bx + u, y * (y > 0 ? 1.5 : 1.2) - .15, bz); }; prev.copy(pos(c - .05)); const p = pos(c); d.position.copy(p); head(d, p); d.scale.setScalar(1.15); });
  } };
}

spots.feed = { p: V3(), t: 0 }; // crumbs in the water
export function buildReef(scene, current) {
  corals(scene); const f = fish(scene), b = bigOnes(scene, current);
  return { groups: f.groups, update(dt, t, pl) { f.update(dt, t, pl); b.update(dt, t); } };
}
