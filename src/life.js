// The happy ecosystem. Flowers bring butterflies, butterflies sow flowers, flowers bring bunnies and fireflies.
// Under water: crumbs grow sea blooms, and sea blooms bring seahorses. All of it together is `bloom`, 0..1.
import * as THREE from 'three';
import { tube, wing, A0, U, GLSL, V3, ISLE, SPRING, HUT, FALLS, Mesher, patch, SWAY, instances, ground, shore, at, rnd, pick, lerp, clamp, sm, waveH } from './core.js';
import { resolve, movers } from './collide.js';
import { spots, crowded } from './land.js';

const std = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
const ball = new THREE.SphereGeometry(1, 12, 9), UP = V3(0, 1, 0), O = new THREE.Object3D(), C = new THREE.Color();
const NAPS = [0, 0, 0, 0];
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const crowd = (scene, geo, mat, n, cast = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); scene.add(m); return m; };

// ---- Hearts, sparkles, crumbs and spray ----
function motes(scene) {
  const n = 220, P = Array.from({ length: n }, () => ({ life: 0, p: V3(0, -99, 0), v: V3(), d: 1, s: 0, k: 0, g: 0 })), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n * 4); let i0 = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aM', new THREE.BufferAttribute(a, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aM; varying vec4 vM; void main(){ vM=aM; vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(aM.y*900./max(-mv.z,.3),aM.z>2.5?90.:44.); if(-mv.z<1.) gl_PointSize=0.; }', fragmentShader: `varying vec4 vM; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float a=smoothstep(0.,.25,vM.x),m; vec3 c;
    if(vM.z<.5){ q*=1.25; q.y+=.18; float h=q.x*q.x+pow(q.y*1.12-sqrt(abs(q.x))*.72,2.); m=smoothstep(1.,.86,h); c=mix(vec3(1.3,.25,.42),vec3(1.5,.62,.72),smoothstep(-.6,.8,q.y)); }
    else if(vM.z<1.5){ float r=length(q); m=clamp(smoothstep(.35,0.,r)+smoothstep(.09,0.,abs(q.x*q.y)*2.5)*smoothstep(1.,.1,r),0.,1.); c=vec3(1.7,1.35,.7); }
    else if(vM.z<2.5){ m=smoothstep(.8,.5,length(q)); c=vec3(1.,.74,.36); }
    else { m=smoothstep(1.,0.,length(q))*.55; c=vec3(1.); }
    gl_FragColor=vec4(c,m*a*.95); }` })); m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
  const add = (k, p, v, d, s, g) => { const e = P[i0]; i0 = (i0 + 1) % n; e.life = 1; e.p.copy(p); e.v.copy(v); e.d = d; e.s = s; e.k = k; e.g = g; };
  const R = (a) => (Math.random() - .5) * a;
  return {
    hearts(p, c = 5) { for (let i = 0; i < c; i++) add(0, V3(p.x + R(.5), p.y + .15 + R(.3), p.z + R(.5)), V3(R(.25), .35 + Math.random() * .3, R(.25)), 2 + Math.random(), .055 + Math.random() * .035, 0); },
    sparkle(p, c = 6, w = .6) { for (let i = 0; i < c; i++) add(1, V3(p.x + R(w), p.y + Math.random() * .4, p.z + R(w)), V3(R(.3), .25 + Math.random() * .4, R(.3)), 1 + Math.random(), .05 + Math.random() * .04, 0); },
    crumbs(p, c = 26) { for (let i = 0; i < c; i++) add(2, V3(p.x + R(1), p.y + R(.7), p.z + R(1)), V3(R(.2), -.05, R(.2)), 7 + Math.random() * 5, .008 + Math.random() * .008, -.012); },
    spray(p, c = 40) { for (let i = 0; i < c; i++) add(3, V3(p.x + R(.6), p.y, p.z + R(.6)), V3(R(1.6), 4 + Math.random() * 4.5, R(1.6)), 2 + Math.random(), .28 + Math.random() * .3, -4.5); },
    update(dt) { P.forEach((e, i) => { if (e.life > 0) { e.life -= dt / e.d; e.v.y += e.g * dt; e.p.addScaledVector(e.v, dt); } pos.set([e.p.x, e.life > 0 ? e.p.y : -999, e.p.z], i * 3); a.set([Math.max(0, e.life), e.s, e.k, 0], i * 4); }); g.attributes.position.needsUpdate = g.attributes.aM.needsUpdate = true; },
  };
}

// ---- Things that grow ----
function garden(scene, max, stemG, headGs, cols, mat) {
  const list = [], stem = stemG && crowd(scene, stemG, mat, max), heads = headGs.map((g) => crowd(scene, g, mat, max)), zero = new THREE.Matrix4().makeScale(0, 0, 0); let next = 0;
  for (const h of heads) for (let i = 0; i < max; i++) h.setColorAt(i, C.set('#fff'));
  const all = [...heads, ...(stem ? [stem] : [])];
  return { list, max, add(x, z, kind = Math.floor(rnd(headGs.length)), c = Math.floor(rnd(cols.length)), age = 0) {
    let i = list.length; if (i >= max) { i = next; next = (next + 1) % max; } const e = { x, z, y: ground(x, z), kind: kind % headGs.length, c: c % cols.length, age, s: rnd(.75, 1.25), ry: rnd(6.28), dirty: true }; list[i] = e;
    heads.forEach((h, k) => { h.setMatrixAt(i, zero); if (k === e.kind) h.setColorAt(i, C.set(cols[e.c])); h.instanceColor.needsUpdate = true; }); return e;
  }, update(dt) { let ch = false; list.forEach((e, i) => { if (!e.dirty) return; ch = true; e.age = Math.min(1, e.age + dt / 3.5); const k = e.age, s = k < 1 ? k * (1 + Math.sin(k * 9.4) * .18 * (1 - k)) : 1; O.position.set(e.x, e.y - .02, e.z); O.rotation.set(0, e.ry + (1 - k) * 2, 0); O.scale.setScalar(e.s * s); O.updateMatrix(); heads[e.kind].setMatrixAt(i, O.matrix); stem?.setMatrixAt(i, O.matrix); if (k >= 1) e.dirty = false; }); if (ch) for (const m of all) m.instanceMatrix.needsUpdate = true; } };
}
function flowerGeos() {
  const stem = new Mesher(), daisy = new Mesher(), bell = new Mesher(), rose = new Mesher(), sw = [0, 0, .1, .1];
  stem.quad(V3(-.008, 0, 0), V3(.008, 0, 0), V3(.006, .42, 0), V3(-.006, .42, 0), '#5c8f3c', sw, UP); stem.quad(V3(0, 0, -.008), V3(0, 0, .008), V3(0, .42, .006), V3(0, .42, -.006), '#5c8f3c', sw, UP);
  for (const a of [.4, 2.6, 4.6]) { const d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x).multiplyScalar(.035), b = V3(0, .04, 0), m = V3(d.x * .1, .15, d.z * .1), t = V3(d.x * .21, .16, d.z * .21); stem.tri(b, m.clone().add(e), m.clone().sub(e), '#4f8a38', [0, .02, .02], UP); stem.tri(m.clone().sub(e), m.clone().add(e), t, ['#4f8a38', '#4f8a38', '#86bb58'], [.02, .02, .04], UP); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x).multiplyScalar(.038), b = V3(0, .42, 0), m = V3(d.x * .09, .45, d.z * .09), t = V3(d.x * .145, .44, d.z * .145); daisy.tri(b, m.clone().add(e), m.clone().sub(e), ['#d8d0d4', '#fff', '#fff'], [.1, .1, .1], UP); daisy.tri(m.clone().sub(e), m.clone().add(e), t, '#fff', [.1, .1, .1], UP); }
  daisy.add(ball, { pos: [0, .435, 0], scale: [.036, .022, .036], color: '#ffd23f', sway: .1 });
  for (let k = 0; k < 34; k++) { const u = k / 34, a = k * 2.4, r = .012 + .026 * (1 - u), y = .27 + u * .24; bell.add(new THREE.SphereGeometry(1, 5, 4), { pos: [Math.cos(a) * r, y, Math.sin(a) * r], scale: .017 * (1.15 - u * .75), color: k % 3 ? '#ffffff' : '#d9ccd8', sway: .1 }); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const a = i * 1.2566 + k * .6, d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x), r = .05 + k * .035, y = .47 - k * .018; rose.quad(V3(0, .41, 0), V3(d.x * r - e.x * r * .7, y, d.z * r - e.z * r * .7), V3(d.x * r * 1.35, y + .012, d.z * r * 1.35), V3(d.x * r + e.x * r * .7, y, d.z * r + e.z * r * .7), ['#c9b0b8', '#fff', '#fff', '#fff'], [.1, .1, .1, .1], V3(d.x * .4, 1, d.z * .4).normalize()); }
  const sea = new Mesher(), sea2 = new Mesher();
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .02 * Math.sqrt(i) + .01, d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x).multiplyScalar(.022), o = V3(d.x * r, 0, d.z * r), m = V3(d.x * r * 3, .3 - r * .5, d.z * r * 3), t = V3(d.x * r * 4.4, .36 - r * 1.4, d.z * r * 4.4); sea.quad(o.clone().sub(e), o.clone().add(e), m.clone().add(e), m.clone().sub(e), ['#8a7c90', '#8a7c90', '#fff', '#fff'], [0, 0, .06, .06], UP); sea.tri(m.clone().sub(e), m.clone().add(e), t, ['#fff', '#fff', '#fffbe0'], [.06, .06, .1], UP); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .05 * Math.sqrt(i), h = .16 + .05 * ((i * 3) % 4); sea2.add(new THREE.CylinderGeometry(.035, .022, h, 8, 1, true), { pos: [Math.cos(a) * r * 1.6, h / 2, Math.sin(a) * r * 1.6], color: (o) => (o.y > 0 ? '#ffffff' : '#a08ca0') }); for (let k = 0; k < 6; k++) { const b = k * 1.047, x = Math.cos(a) * r * 1.6, z = Math.sin(a) * r * 1.6; sea2.tri(V3(x, h, z), V3(x + Math.cos(b) * .075, h + .03, z + Math.sin(b) * .075), V3(x + Math.cos(b + .7) * .075, h + .03, z + Math.sin(b + .7) * .075), ['#ffe89a', '#fff', '#fff'], [0, .02, .02], UP); } }
  return { stem: stem.build(), heads: [daisy.build(), bell.build(), rose.build()], sea: [sea.build(), sea2.build()] };
}

// ---- Fluttering things: butterflies above, seahorses below, both loyal to their flowers ----
function flutter(scene, geo, mat, n, cols, G, { h = .55, r = .5, speed = 1.5, size = 1, upright = false }) {
  const m = crowd(scene, geo, mat, n), B = Array.from({ length: n }, (_, i) => ({ p: V3(0, -50, 0), v: V3(), f: null, wait: 0, w: rnd(6.28), k: rnd(.7, 1.3), ry: 0, on: 0, i })); B.forEach((b, i) => m.setColorAt(i, C.set(pick(cols)))); const T = V3();
  return { B, m, update(dt, t, count, awake) { B.forEach((b, i) => {
    const want = i < count && awake && G.list.length ? 1 : 0; b.on = lerp(b.on, want, 1 - Math.exp(-dt * .8));
    if (b.on > .01 && G.list.length) {
      if (!b.f || (b.wait -= dt) < 0) { const first = !b.f; let best = null, bd = 1e9; for (let q = 0; q < 5; q++) { const e = pick(G.list), d = first ? 0 : Math.hypot(e.x - b.p.x, e.z - b.p.z); if (d < bd) { bd = d; best = e; } } b.f = best; b.wait = rnd(4, 11); if (first) b.p.set(best.x, best.y + h, best.z); }
      const q = t * b.k + b.w; T.set(b.f.x + Math.sin(q * 1.3) * r, b.f.y + h + Math.sin(q * 2.1) * h * .45, b.f.z + Math.cos(q) * r).sub(b.p); const l = T.length(); T.multiplyScalar(Math.min(speed, l * 1.8) / (l + .01)); if (!upright) T.y += Math.sin(t * 7 + b.w * 5) * .35;
      b.v.lerp(T, 1 - Math.exp(-dt * 2.5)); b.p.addScaledVector(b.v, dt); b.p.y = Math.max(b.p.y, ground(b.p.x, b.p.z) + .15); if (Math.hypot(b.v.x, b.v.z) > .05) b.ry = turn(b.ry, Math.atan2(-b.v.z, b.v.x), Math.min(1, dt * 4));
    }
    O.position.copy(b.p); O.rotation.set(0, b.ry, upright ? 0 : .25); O.scale.setScalar(b.on * size * b.k); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
  }); m.instanceMatrix.needsUpdate = true; m.visible = count > 0; } };
}
function butterflyGeo() { const M = new Mesher(); M.add(ball, { scale: [.045, .008, .008], color: '#3a2a2a' }); for (const q of [-1, 1]) { const w = (x, z) => V3(x, 0, z * q), k = '#4a3340'; M.quad(w(.02, 0), w(.075, .09), w(.03, .12), w(-.01, 0), ['#fff', k, '#fff', '#fff'], [0, .75, 1, 0], UP); M.quad(w(-.005, 0), w(.025, .105), w(-.05, .1), w(-.03, 0), ['#fff', '#fff', k, '#fff'], [0, .9, .8, 0], UP); } return M.build(); }
function seahorseGeo() { const M = new Mesher(); for (let i = 0; i < 26; i++) { const u = i / 25, a = u > .62 ? (u - .62) * 14 : 0, r = .055 * Math.max(0, 1 - (u - .62) / .5), y = .2 - Math.min(u, .62) * .42, x = Math.sin(u * 5) * .035; M.add(ball, { pos: u > .62 ? [x + .045 - Math.cos(a) * r, y - Math.sin(a) * r, 0] : [x, y, 0], scale: lerp(.034, .008, u) * (1 + .5 * Math.sin(Math.PI * clamp(u * 2.2))), color: i % 2 ? '#fff' : '#e6d6d0' }); } M.add(ball, { pos: [.03, .235, 0], scale: [.04, .032, .026], color: '#fff' }); M.add(ball, { pos: [.085, .22, 0], scale: [.04, .011, .011], color: '#ffe9d8' }); for (const q of [-1, 1]) M.add(ball, { pos: [.04, .245, q * .022], scale: .009, color: '#111' }); M.tri(V3(-.03, .15, 0), V3(-.09, .12, 0), V3(-.02, .05, 0), '#fff3d8', [0, .3, 0]); return M.build(); }

// ---- Bunnies ----
function bunnies(scene, G, fx) {
  const M = new Mesher(), n = 12, W = '#ffffff', K = '#f6d9d6';
  M.add(ball, { pos: [-.03, .14, 0], scale: [.17, .13, .115], color: W }); M.add(ball, { pos: [-.12, .12, 0], scale: [.11, .115, .12], color: W }); M.add(ball, { pos: [.16, .25, 0], scale: [.085, .078, .072], color: W }); M.add(ball, { pos: [-.23, .16, 0], scale: .048, color: '#fffaf4' });
  for (const q of [-1, 1]) { M.add(ball, { pos: [.115, .4, q * .035], rot: [q * .12, 0, .22], scale: [.02, .115, .034], color: W }); M.add(ball, { pos: [.129, .4, q * .035], rot: [q * .12, 0, .22], scale: [.012, .09, .02], color: K }); M.add(ball, { pos: [.2, .27, q * .056], scale: .014, color: '#1c1414' }); M.add(ball, { pos: [.08, .03, q * .06], scale: [.06, .03, .03], color: '#fffaf4' }); M.add(ball, { pos: [-.09, .03, q * .09], scale: [.1, .03, .035], color: '#fffaf4' }); }
  M.add(ball, { pos: [.243, .245, 0], scale: [.01, .009, .013], color: '#e88a92' });
  const m = crowd(scene, M.build(), patch(std(), { key: 'bunny' }), n, true), cols = ['#fff6ea', '#c9a37c', '#a9a29c', '#e8cfae', '#8f7461'], tmp = V3();
  const B = Array.from({ length: n }, (_, i) => { const [x, z] = i < 5 ? [SPRING.x + rnd(-9, 9), SPRING.z + rnd(-9, 9)] : at(rnd(6.28), -rnd(19, 38)); m.setColorAt(i, C.set(cols[i % 5])); return { x, z, tx: x, tz: z, ry: rnd(6.28), hop: 0, wait: rnd(4), s: i % 4 === 3 ? .75 : rnd(.95, 1.2), on: 0, love: rnd(6, 14), y: ground(x, z) }; });
  return { B, update(dt, t, p, count, pace) { B.forEach((b, i) => {
    b.on = lerp(b.on, i < count ? 1 : 0, 1 - Math.exp(-dt)); const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
    if (b.hop <= 0 && (b.wait -= dt) < 0) {
      // Stand still and they come to look; run and they skip aside
      if (d < 3 && pace > 3.5) { b.tx = b.x - dx / d * 4; b.tz = b.z - dz / d * 4; } else if (d < 11 && pace < .6) { const k = 1.3 + (i % 4) * .35, a = Math.atan2(-dz, -dx) + (i % 3 - 1) * .5; b.tx = p.x + Math.cos(a) * k; b.tz = p.z + Math.sin(a) * k; }
      else if (Math.hypot(b.tx - b.x, b.tz - b.z) < .6) { const near = G.list.filter((f) => Math.hypot(f.x - b.x, f.z - b.z) < 14); if (near.length && Math.random() < .7) { const f = pick(near); b.tx = f.x + rnd(-.5, .5); b.tz = f.z + rnd(-.5, .5); } else { b.tx = b.x + rnd(-5, 5); b.tz = b.z + rnd(-5, 5); } b.wait = rnd(.8, 5); }
      if (shore(b.tx, b.tz) > -6) { const [x, z] = at(Math.atan2(b.z, b.x), -20); b.tx = x; b.tz = z; }
      if (Math.hypot(b.tx - b.x, b.tz - b.z) > .35 && b.wait < 0) { b.hop = 1; b.wait = rnd(.02, .22); } else if (b.wait < 0) b.wait = rnd(.3, 1.5);
    }
    if (b.hop > 0) { b.hop -= dt * 3.1; const gx = b.tx - b.x, gz = b.tz - b.z, g = Math.hypot(gx, gz), v = Math.min(g, 2.3 * dt); if (g > .01) { b.x += gx / g * v; b.z += gz / g * v; b.ry = turn(b.ry, Math.atan2(-gz, gx), Math.min(1, dt * 12)); }
      tmp.set(b.x, ground(b.x, b.z) + 1.65, b.z); resolve(tmp, null, false, 1.65, .16); if (Math.hypot(tmp.x - b.x, tmp.z - b.z) > .001) { b.x = tmp.x; b.z = tmp.z; b.tx += rnd(-1, 1); b.tz += rnd(-1, 1); } }
    else if (d < 3) { b.ry = turn(b.ry, Math.atan2(-dz, dx), Math.min(1, dt * 3)); if ((b.love -= dt) < 0 && b.on > .8) { b.love = rnd(9, 20); fx.hearts(V3(b.x, b.y + .4, b.z), 2); } }
    b.y = ground(b.x, b.z); const h = Math.sin(Math.PI * clamp(b.hop)), sq = b.hop > 0 ? 0 : Math.max(0, Math.sin(t * 1.1 + i * 2)) * .04; O.position.set(b.x, b.y + h * .24, b.z); O.rotation.set(0, b.ry, b.hop > 0 ? Math.cos(Math.PI * clamp(b.hop)) * -.35 : 0, 'YZX'); O.scale.set(b.s * b.on, b.s * b.on * (1 + sq), b.s * b.on); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
  }); O.rotation.order = 'XYZ'; m.instanceMatrix.needsUpdate = true; } };
}

// ---- Parrots, looping between the hut, the bay and the blossom tree ----
function parrots(scene) {
  const M = new Mesher(), n = 9; M.add(ball, { scale: [.17, .065, .06], color: '#fff' }); M.add(ball, { pos: [.17, .035, 0], scale: [.065, .058, .052], color: '#fff' }); M.add(new THREE.ConeGeometry(.026, .07, 8), { pos: [.24, .02, 0], rot: [0, 0, -2], color: '#2a2422' }); for (const q of [-1, 1]) M.add(ball, { pos: [.195, .05, q * .045], scale: .011, color: '#111' });
  for (const [z, l] of [[-.018, .15], [.018, .15], [0, .2]]) M.add(ball, { pos: [-.12 - l, -.012, z], scale: [l, .008, .02], color: (o) => (o.x < -.36 ? '#ffe680' : '#fff') });
  for (const q of [-1, 1]) wing(M, [{ z: 0, f: .09, b: -.09, y: .03, h: .026, s: 0, c: '#fff' }, { z: .12, f: .11, b: -.09, y: .035, h: .022, s: .12, c: '#fff' }, { z: .22, f: .10, b: -.09, y: .035, h: .016, s: .27, c: '#ffe27a' }, { z: .34, f: .04, b: -.12, y: .03, h: .010, s: .6, c: '#e8c9a0' }, { z: .43, f: -.05, b: -.14, y: .03, h: .003, s: 1, c: '#a8a4b8' }], q);
  const m = crowd(scene, M.build(), patch(std(), { key: 'parrot', vert: 'transformed.y+=aSway*sin(uTime*13.+ph*2.)*.26;' }), n); const cs = ['#ff4a3d', '#ff8a2a', '#2fc06a', '#ff5f8a', '#33a9ff']; for (let i = 0; i < n; i++) m.setColorAt(i, C.set(cs[i % 5]));
  const w = (a, s, y) => { const [x, z] = at(a, s); return V3(x, y, z); }, path = new THREE.CatmullRomCurve3([V3(ISLE.x - 7, 12, ISLE.z), V3(ISLE.x, 13, ISLE.z + 8), w(A0 - .35, 40, 8), w(A0, 8, 6.5), w(A0 + .2, 2, 7.5), w(HUT.a, -2, 9.5), w(A0 + .62, 6, 9), w(A0 + .4, 45, 7), w(A0 - .1, 60, 9), w(A0 - .5, 20, 9)], true), len = path.getLength(), q = V3(), a = V3(); spots.parrots = Array.from({ length: n }, () => V3());
  return { update(dt, t, count) { for (let i = 0; i < n; i++) { const u = ((t * 5.2 - i * 1.1 - (i % 2) * .5) / len) % 1, off = (i % 3 - 1) * 1.1; path.getPointAt((u + 1) % 1, q); path.getPointAt((u + 1.004) % 1, a); const dx = a.x - q.x, dz = a.z - q.z, l = Math.hypot(dx, dz) || 1; q.x += -dz / l * off + Math.sin(t * .9 + i) * .3; q.z += dx / l * off; q.y += Math.sin(t * 1.3 + i * 2) * .4; spots.parrots[i].copy(q); O.position.copy(q); O.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(a.y - q.y, l) * .3); O.scale.setScalar(i < count ? 1.35 : 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; m.visible = U.uUnder.value < .5 && U.uNight.value < .6; } };
}


// ---- Baby turtles, crawling to the sea ----
function hatchlings(scene, fx) {
  const M = new Mesher(), n = 9, a0 = A0 - .5, [nx, nz] = at(a0, -7); M.add(ball, { pos: [0, .05, 0], scale: [.085, .04, .068], color: (o) => (o.y < -.1 ? '#e6d9a8' : Math.sin(o.x * 9) * Math.sin(o.z * 9) > .25 ? '#8a9a5a' : '#5d6b35') }); M.add(ball, { pos: [.1, .055, 0], scale: [.032, .025, .025], color: '#7f8a52' }); for (const q of [-1, 1]) { M.add(ball, { pos: [.115, .064, q * .018], scale: .007, color: '#0a0a0a' }); M.add(ball, { pos: [.045, .03, q * .085], rot: [0, q * .6, 0], scale: [.022, .007, .05], color: '#7f8a52', sway: q }); M.add(ball, { pos: [-.07, .03, q * .06], scale: [.02, .007, .028], color: '#7f8a52', sway: -q * .4 }); }
  const m = crowd(scene, M.build(), patch(std(), { key: 'hatch', vert: 'transformed.x+=aSway*sin(uTime*7.+ph)*.03;' }), n, true), T = Array.from({ length: n }, () => ({ s: 99, a: 0, d: 0, w: 0 })); let last = -1, cool = 0;
  const N = new Mesher(); N.add(new THREE.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.5), { pos: [0, -.1, 0], scale: [.75, .28, .75], color: '#e6c48c' }); for (let i = 0; i < 9; i++) { const q = i * 2.4, r = .07 * Math.sqrt(i); N.add(ball, { pos: [Math.cos(q) * r, .185, Math.sin(q) * r], scale: .055, color: '#fff7ea' }); } const nest = new THREE.Mesh(N.build(), patch(std(), { key: 'nest' })); nest.position.set(nx, ground(nx, nz), nz); nest.receiveShadow = true; scene.add(nest); spots.nest = nest.position; spots.hatch = null;
  return { get busy() { return T.some((e) => e.s < 40); }, update(dt, t, p, time) {
    cool -= dt; if (time !== last && cool < 0 && !this.busy && Math.hypot(p.x - nx, p.z - nz) < 10) { last = time; cool = 45; T.forEach((e, i) => { e.s = -7; e.d = i * 1.3; e.a = a0 + rnd(-.004, .004); e.w = rnd(-.0016, .0016); }); fx.sparkle(V3(nx, nest.position.y + .3, nz), 14, 1); }
    let out = 0; spots.hatch = null; T.forEach((e, i) => { let s = 0; if (e.s < 40) { if ((e.d -= dt) < 0) { const wet = e.s > 1; e.s += dt * (wet ? .95 : .42 * (.7 + .5 * Math.sin(t * 3 + i))); e.a += e.w * dt * 6; s = sm(-7, -6.8, e.s) * sm(40, 34, e.s) + .01; if (e.s >= 40) { e.s = 99; out++; } } }
      const [x, z] = at(e.a, Math.min(e.s, 60)), g = ground(x, z), h = waveH(x, z, t), y = h - g > .12 ? Math.max(g + .05, Math.min(h - .1, lerp(h - .1, g + 1, sm(4, 30, e.s)))) : g; if (s > .5) spots.hatch = V3(x, y, z); const yaw = Math.atan2(-Math.sin(e.a), Math.cos(e.a)); O.position.set(x, y, z); O.rotation.set(0, yaw + Math.sin(t * 3.5 + i) * .12, 0); O.scale.setScalar(s * 1.25); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; return out;
  } };
}

// ---- Jellyfish: little lamps after dark ----
function jellies(scene) {
  const M = new Mesher(); M.add(new THREE.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.75), { scale: [.3, .26, .3], color: (o) => (o.y < .1 ? '#ffffff' : '#d9d0e8') }); M.add(new THREE.SphereGeometry(1, 12, 8), { pos: [0, .06, 0], scale: [.13, .1, .13], color: '#ffffff' });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = i % 2 ? .24 : .09, L = i % 2 ? .75 : .95, x = Math.cos(a) * r, z = Math.sin(a) * r, w = i % 2 ? .008 : .028; const K = [0, 1, 2, 3, 4, 5].map((j) => j / 5); tube(M, K.map((u) => V3(x * (1 + (i % 2 ? .12 : .5) * Math.sin(u * 7 + i)), -u * L, z * (1 + (i % 2 ? .12 : .5) * Math.sin(u * 7 + i)))), K.map((u) => w * (i % 2 ? .8 : 1) * (1 - u * .75)), K.map(() => '#fff'), K, i % 2 ? 3 : 5); }
  const list = [], cols = ['#ff9fd0', '#a8a0ff', '#7fe0ff', '#ffd0a0', '#b0ffd8']; for (let i = 0; i < 1800 && list.length < 64; i++) { const [x, z] = at(rnd(6.283), rnd(26, 125)), g = ground(x, z); if (g < -3.3) list.push({ p: [x, rnd(g + 1.7, -1.4), z], ry: rnd(6.28), s: rnd(.7, 1.7), c: pick(cols) }); }
  const vert = `float pu=sin(uTime*1.7+ph); transformed.xz*=1.+.13*pu*step(-.05,position.y); transformed.y*=1.-.1*pu; transformed.x+=aSway*sin(uTime*1.1+ph+position.y*5.)*.12; transformed.z+=aSway*cos(uTime*.9+ph+position.y*4.)*.12; transformed.y+=pu*.05+sin(uTime*.23+ph)*.45; transformed.x+=sin(uTime*.11+ph)*1.4;`;
  // Clear in the middle, milky at the rim, with fine ribs. The veil fills in the depth first, so the inside never shows through in patches
  const mat = patch(std({ transparent: true, depthWrite: false, side: THREE.FrontSide }), { key: 'jelly', vert, frag: 'float bell=smoothstep(-.03,.03,vL.y), rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6), rib=.5+.5*cos(atan(vL.z,vL.x)*16.); diffuseColor.rgb*=mix(1.,.82+.3*rib,bell); diffuseColor.a=mix(.62,.50+.45*rim+.08*rib,bell); totalEmissiveRadiance+=diffuseColor.rgb*(.16+.22*rim*bell+uNight*1.05);' });
  const deep = patch(std({ transparent: true, colorWrite: false, side: THREE.FrontSide }), { key: 'jellyveil', vert });
  const m = instances(M.build(), mat, list, { cast: false }); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); const veil = m.clone(); veil.material = deep; veil.renderOrder = 2.9; veil.frustumCulled = false; scene.add(veil); spots.jellies = list.map((e) => V3(...e.p));
}

// ---- The whale, and what it becomes on a clear night ----
function whale(scene, fx) {
  // Sculpted from a sphere so the skin is smooth: broad head, pleated throat, slim tail
  const M = new Mesher(), body = new THREE.SphereGeometry(1, 72, 56).rotateZ(-Math.PI / 2), Q = body.attributes.position;
  for (let i = 0; i < Q.count; i++) {
    const x = Q.getX(i), l = Math.hypot(Q.getY(i), Q.getZ(i)) || 1, cy = Q.getY(i) / l, cz = Q.getZ(i) / l, u = (1 - x) / 2;
    let r = .215 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u), .6)), .62) * (1 - .3 * u) + .016 * sm(0, .06, u) * (1 - sm(.97, 1, u)); if (l < 1e-4) r = 0;
    const jaw = cy < 0 ? 1 + .22 * sm(.62, .2, u) * -cy : 1 - .24 * sm(.3, .02, u) * cy, pleat = cy < -.15 ? 1 - .035 * sm(.62, .4, u) * Math.pow(.5 + .5 * Math.sin(Math.atan2(cz, -cy) * 26), 2) : 1;
    Q.setXYZ(i, x + .03 * cy * sm(.2, 0, u), cy * r * jaw * pleat + .03 * u * u, cz * r * pleat * (1 - .25 * sm(.6, 1, u)));
  }
  body.computeVertexNormals(); const deep = new THREE.Color('#34506a'), pale = new THREE.Color('#e8f0f2'), tint = new THREE.Color();
  M.add(body, { color: (o) => { const r = Math.hypot(o.y, o.z) || 1, n = Math.sin(o.x * 17) * Math.sin(o.z * 40 + o.x * 9) * .06; return '#' + tint.copy(pale).lerp(deep, sm(-.5, -.12, o.y / r + n - .15 * sm(.2, .9, o.x))).getHexString(); } });
  const flip = (o) => (o.y < 0 ? '#dfe9ec' : '#3b5770');
  for (const q of [-1, 1]) {
    M.add(ball, { pos: [.6, -.03, q * .168], scale: [.016, .014, .012], color: '#0c1014' });
    M.add(new THREE.SphereGeometry(1, 20, 12), { pos: [.2, -.14, q * .32], rot: [q * .32, q * .62, 0], scale: [.075, .016, .27], color: flip, sway: (v) => Math.pow(clamp((Math.abs(v.z) - .14) / .4), 1.4) * .6 });
    M.add(new THREE.SphereGeometry(1, 20, 12), { pos: [-1.05, .03, q * .14], rot: [0, q * .5, 0], scale: [.085, .013, .2], color: flip });
  }
  M.add(ball, { pos: [-.36, .15, 0], rot: [0, 0, .5], scale: [.075, .035, .014], color: '#34506a' });
  const bend = 'float k=smoothstep(.35,-1.1,position.x); transformed.y+=sin(uTime*1.05+position.x*1.7)*.11*k+aSway*sin(uTime*.8)*.12;', g = M.build(), m = new THREE.Mesh(g, patch(std(), { key: 'whale', vert: bend, frag: 'diffuseColor.rgb*=.85+.3*texture2D(uNoise,vW.xz*.4+vW.y*.3).r;' })); m.scale.setScalar(5.8); m.castShadow = true; m.frustumCulled = false; scene.add(m); spots.whale = m.position;
  const star = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `attribute float aSway; uniform float uTime; varying vec3 vL,vN,vV; void main(){ vL=position; vec3 transformed=position; ${bend} vec4 w=modelMatrix*vec4(transformed,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: 'varying vec3 vL,vN,vV; uniform float uTime,uA; void main(){ float f=pow(1.-abs(dot(normalize(vN),vV)),2.); vec3 q=vL*46.; vec3 c=floor(q); float h=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*43758.5); float s=step(.93,h)*smoothstep(.5,.05,length(fract(q)-.5))*(.55+.45*sin(uTime*2.+h*300.)); gl_FragColor=vec4((vec3(.10,.26,.5)*(.12+f*.95)+vec3(1.3,1.45,1.8)*s)*uA,1.); }' })); star.scale.setScalar(62); star.frustumCulled = false; star.renderOrder = -5; scene.add(star); spots.skyWhale = null;
  const [cx, cz] = at(A0 - .08, 152), bodies = [.55, .1, -.35].map((k) => { const b = { p: V3(), r: k === .55 ? 1.15 : k === .1 ? 1.2 : .8, k }; movers.push(b); return b; }), pos = (q) => V3(cx + Math.cos(q) * 62, Math.min(-.75, -4.4 + 3.6 * Math.pow(.5 + .5 * Math.sin(q * 9), 3)), cz + Math.sin(q) * 22), face = (o, d) => o.rotation.set(0, Math.atan2(-d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z)), 'YZX'); let blow = 3, sing = 8;
  return { update(dt, t, p, bloom, audio) {
    const q = t * .02 + 1.1, a = pos(q), d = pos(q + .012).sub(a); d.y *= .45; m.position.copy(a); face(m, d); d.normalize(); for (const b of bodies) b.p.copy(a).addScaledVector(d, b.k * 5.8);
    if ((blow -= dt) < 0 && a.y > -1.25) { blow = 11; fx.spray(a.clone().addScaledVector(d, 3.4).setY(.2)); if (a.distanceTo(p) < 170) audio.blow(); }
    if ((sing -= dt) < 0) { sing = 14 + Math.random() * 12; if (U.uUnder.value > .5) audio.whale(clamp(1.15 - a.distanceTo(p) / 190, .15)); }
    const k = star.material.uniforms.uA; k.value = lerp(k.value, U.uNight.value > .8 && bloom > .45 && U.uUnder.value < .5 ? .75 : 0, 1 - Math.exp(-dt * .5)); star.visible = k.value > .01; if (star.visible) { const e = t * .018, sx = Math.sin(e) * 250; star.position.set(sx, 185 + Math.sin(t * .11) * 14, 380 - Math.abs(sx) * .2); star.rotation.set(-.35 * Math.sign(Math.cos(e)), Math.cos(e) > 0 ? 0 : Math.PI, Math.sin(t * .11) * .08, 'YZX'); } spots.skyWhale = k.value > .4 ? star.position : null;
  } };
}

function fireflies(scene) {
  const n = 72, pos = [], rs = []; for (let i = 0; i < n; i++) { let x, z; if (i % 2 === 0) { const a = rnd(6.28), r = Math.sqrt(rnd()) * 8.5; x = ISLE.x + Math.cos(a) * r; z = ISLE.z + Math.sin(a) * r; } else { const a = rnd(6.28), r = 3 + Math.sqrt(rnd()) * 8; x = SPRING.x + Math.cos(a) * r; z = SPRING.z + Math.sin(a) * r; } pos.push(x, ground(x, z) + rnd(.3, 1.7), z); /* only by the blossom tree and the spring, never over the sea */ rs.push(i / n); }
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [rs[i], rs[j]] = [rs[j], rs[i]]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(rs, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aR; uniform float uTime,uNight,uBloom; varying float vA; void main(){ float h=aR*97.; vec3 P=position+vec3(sin(uTime*.5+h)*1.1,sin(uTime*.8+h*2.)*.4,cos(uTime*.43+h*1.7)*1.1); vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(46./max(-mv.z,.6),1.5,9.); vA=.75*smoothstep(1.2,3.,-mv.z)*uNight*step(aR,.3+uBloom*.7)*pow(.5+.5*sin(uTime*(1.1+fract(h)*.8)+h*3.),2.); }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4((vec3(1.1,1.,.25)*smoothstep(.5,0.,r)*.6+vec3(2.6,2.4,1.)*smoothstep(.14,0.,r))*vA,1.); }' })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); return m;
}

export function buildLife(scene, save) {
  const fx = motes(scene), g = flowerGeos(), mat = patch(std(), { key: 'flower', vert: SWAY, frag: 'diffuseColor.rgb*=1.15;' }), seaMat = patch(std(), { key: 'seaflower', vert: SWAY, frag: 'totalEmissiveRadiance+=diffuseColor.rgb*(.05+uNight*.55);' });
  const land = garden(scene, 420, g.stem, g.heads, ['#e0607f', '#eda64a', '#f4ecdf', '#a583d6', '#ecce52', '#e27f60', '#7f9fdc'], mat), sea = garden(scene, 160, null, g.sea, ['#ff8fc7', '#ffc06a', '#9fa8ff', '#7fffd4', '#ffe98a', '#ff7f7f'], seaMat);
  const okLand = (x, z) => ground(x, z) > .45 && !FALLS.near(x, z) && Math.hypot(x - HUT.x, z - HUT.z) > 5.8 && Math.hypot(x - SPRING.x, z - SPRING.z) > 3.9 && Math.hypot(x - spots.fire.x, z - spots.fire.z) > 1.2;
  const wild = (n) => { for (let i = 0, k = 0; i < 900 && k < n; i++) { let x, z; if (k % 3 === 0) { const a = rnd(6.28), r = rnd(2, 12); x = ISLE.x + Math.cos(a) * r; z = ISLE.z + Math.sin(a) * r; } else if (k % 3 === 1) { const a = rnd(6.28), r = rnd(4.5, 12); x = SPRING.x + Math.cos(a) * r; z = SPRING.z + Math.sin(a) * r; } else [x, z] = at(A0 + rnd(-.5, .8), -rnd(15, 30)); if (okLand(x, z)) { land.add(x, z, undefined, undefined, .99); k++; } } };
  const old = (a, G) => { if (Array.isArray(a)) for (const e of a.slice(0, G.max)) if (Array.isArray(e) && e.every(Number.isFinite)) G.add(e[0], e[1], e[2] | 0, e[3] | 0, .99); };
  old(save.land, land); old(save.sea, sea); if (!land.list.length) wild(48); let babies = save.babies | 0;
  const bf = flutter(scene, butterflyGeo(), patch(std(), { key: 'butterfly', vert: 'float fw=sin(uTime*15.+ph*5.); transformed.y+=aSway*(.045+fw*.075); transformed.z*=1.-abs(fw)*.35*aSway;', frag: 'diffuseColor.rgb*=1.25;' }), 80, ['#ff9a3c', '#ffd84f', '#7fc8ff', '#ff8fc0', '#ffffff', '#b99bff'], land, { size: 1.15 });
  const sh = flutter(scene, seahorseGeo(), patch(std(), { key: 'seahorse', vert: 'transformed.z+=aSway*sin(uTime*18.+ph)*.08;', frag: 'diffuseColor.rgb*=1.2;' }), 40, ['#ffb03f', '#ff7f6b', '#ffe07a', '#d58cff', '#7fe0c0'], sea, { h: .6, r: .45, speed: .5, size: 1.1, upright: true });
  const bun = bunnies(scene, land, fx), par = parrots(scene), hat = hatchlings(scene, fx), wh = whale(scene, fx); jellies(scene); fireflies(scene); spots.bunnies = bun.B; spots.butterflies = bf.B; spots.seahorses = sh.B;
  let bloom = 0, first = true, sow = 5, stage = 0, seeds = [];
  const MILES = [[.3, 'The butterflies have told their friends. The island feels lighter.'], [.5, 'Something has shifted. Even the night sky seems happier.'], [.75, 'The blossom tree is wide awake.'], [.97, 'The whole island is in bloom. You did that, a little at a time.']];
  return { ...fx, land, sea, hat, get bloom() { return bloom; }, get babies() { return babies; },
    seed(p, yaw) { let k = 0; for (let i = 0; i < 22 && k < 5; i++) { const d = rnd(1.3, 3.3), a = yaw + rnd(-.55, .55), x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (!okLand(x, z)) continue; seeds.push([x, z, .15 + k * .13]); k++; } return k; },
    feed(p) { const y = Math.max(ground(p.x, p.z) + .9, Math.min(-.9, p.y)); spots.feed.p.set(p.x, y, p.z); spots.feed.t = 13; fx.crumbs(spots.feed.p); let k = 0; for (let i = 0; i < 12 && k < 3; i++) { const x = p.x + rnd(-1.8, 1.8), z = p.z + rnd(-1.8, 1.8); if (ground(x, z) < -1) { sea.add(x, z); k++; } } },
    dump() { const f = (G) => G.list.map((e) => [+e.x.toFixed(2), +e.z.toFixed(2), e.kind, e.c]); return { land: f(land), sea: f(sea), babies }; },
    update(dt, t, p, pace, time, audio, say) {
      seeds = seeds.filter((s) => { if ((s[2] -= dt) > 0) return true; const e = land.add(s[0], s[1]); fx.sparkle(V3(e.x, e.y + .1, e.z), 3, .3); return false; });
      const N = land.list.length, rain = U.uRain.value, day = U.uNight.value < .5; // butterflies carry seeds; it settles once the meadow is lush
      if ((sow -= dt * (1 + rain * 5)) < 0) { sow = rnd(5, 9); const b = pick(bf.B.slice(0, Math.min(80, 12 + Math.floor(N * .3)))); const from = rain > .25 ? pick(land.list) : b.on > .5 ? b.f : null; if ((day || rain > .25) && N < 260 && from) { const x = from.x + rnd(-2.6, 2.6), z = from.z + rnd(-2.6, 2.6); if (okLand(x, z) && !(crowded(x, z) && shore(x, z) > -14)) { land.add(x, z, from.kind, Math.random() < .75 ? from.c : undefined); } } }
      const to = clamp(.1 + clamp((N - 48) / 170) * .5 + clamp(sea.list.length / 45) * .28 + clamp(babies / 18) * .14); bloom = first ? to : lerp(bloom, to, 1 - Math.exp(-dt * .5)); U.uBloom.value = bloom;
      if (first) { stage = MILES.filter(([b]) => to >= b).length; first = false; } else if (MILES[stage] && bloom >= MILES[stage][0]) { say(MILES[stage++][1], 7); audio.chime(); fx.sparkle(p.clone().setY(p.y - .6), 26, 4); }
      land.update(dt); sea.update(dt); const near = shore(p.x, p.z) > -16; bf.update(dt, t, Math.min(80, 12 + N * .3), day && rain < .3); if (near) sh.update(dt, t, Math.min(40, Math.ceil(sea.list.length * .5)), true);
      bun.update(dt, t, p, Math.min(12, 4 + Math.floor(bloom * 9)), pace); par.update(dt, t, Math.min(9, 3 + Math.floor(bloom * 7))); babies += hat.update(dt, t, p, time); wh.update(dt, t, p, bloom, audio); fx.update(dt);
    } };
}
