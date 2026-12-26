// Three more neighbours: day geckos on the sun-warmed rocks, hummingbirds at the trumpet flowers, and brown pelicans that
// glide along the bay and fold up to dive.
import * as THREE from 'three';
import { U, V3, A0, Mesher, patch, ground, at, waveH, wing, clamp, lerp } from './core.js';
import { spots, jetty } from './land.js';
import { sculpt, limb } from './models.js';

const R = Math.random, UP = V3(0, 1, 0), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), turn = (a, b, k) => a + wrap(b - a) * k;
const by = (a, b, c, f) => (o, p) => f({ x: o.x / a, y: o.y / b, z: o.z / c }, p); // colours by place on a sculpted shape, -1 to 1
const mat = (key, frag = '', o = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key, frag, ...o });

// ---- Day geckos. Head to +x, belly on y = 0, about 16 cm ----
function geckoGeo() {
  const M = new Mesher(), g = '#5a9f45', d = '#437f38', r = '#b5452f', b = '#cfe0a8', col = (o, p) => (p.y < .006 ? b : p.x < .03 && p.x > -.045 && Math.sin(p.x * 260) > .35 && Math.abs(p.z) < .007 ? r : Math.sin(p.x * 150 + p.z * 200) > .8 ? d : g);
  M.add(sculpt(8, (v) => V3(v.x * .042, v.y * .0095, v.z * .0145 * (1 - .2 * v.x * v.x))), { pos: [-.008, .012, 0], color: col });
  M.add(sculpt(7, (v) => V3(v.x * .0205, v.y * .0085 * (1 - .25 * v.x), v.z * .0125 * (1 - .38 * Math.max(0, v.x)))), { pos: [.046, .0155, 0], color: by(.0205, .0085, .0125, (o) => (o.y < -.3 ? b : Math.abs(o.z) > .6 && Math.abs(o.y) < .3 && o.x < -.1 ? r : g)) });
  limb(M, [[-.044, .011, 0], [-.066, .009, .006], [-.088, .006, .004], [-.108, .004, -.006]], .0095, .0015, (o, p) => (Math.sin(p.x * 300) > .6 ? d : g), 8);
  for (const q of [-1, 1]) { M.add(new THREE.SphereGeometry(.0042, 10, 8), { pos: [.052, .0195, q * .0092], color: '#171410' }); for (const [x, f] of [[.022, 1], [-.032, -1]]) { limb(M, [[x, .011, q * .010], [x + f * .008, .013, q * .024], [x + f * .017, .003, q * .031]], .0048, .003, g, 6); for (const a of [-.9, -.3, .3, .9]) { const c = Math.cos(a + q * f * .5), s = Math.sin(a + q * f * .5); limb(M, [[x + f * .017, .003, q * .031], [x + f * (.017 + c * .008), .002, q * (.031 + Math.abs(s) * .008 + .002)]], .0014, .0019, d, 4); } } }
  return M.build();
}
function geckos(scene) {
  scene.updateMatrixWorld(true); const rocks = []; scene.traverse((o) => { if (o.isInstancedMesh && o.material.customProgramCacheKey().startsWith('rockvec3')) rocks.push(o); });
  const ray = new THREE.Raycaster(), nm = V3(), mm = new THREE.Matrix4(), down = V3(0, -1, 0), hit = (x, z) => { ray.set(V3(x, 9, z), down); const h = ray.intersectObjects(rocks, false)[0]; if (!h) return null; h.object.getMatrixAt(h.instanceId, mm); nm.copy(h.face.normal).transformDirection(mm); return { p: h.point, n: nm.clone() }; };
  // A rock that is dry, high enough and close to the path round the beach; then a run of points across its top
  const list = [], geo = geckoGeo(), m = mat('gecko', 'diffuseColor.rgb*=.85+.3*texture2D(uNoise,vL.xz*30.).r;'), want = 8, m4 = new THREE.Matrix4(), rocksAt = []; const tmp = V3();
  for (const o of rocks) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); tmp.setFromMatrixPosition(m4); const s = m4.elements, h = Math.hypot(s[4], s[5], s[6]); if (tmp.y + h > 1.15 && ground(tmp.x, tmp.z) > .25 && h > .45) rocksAt.push([tmp.x, tmp.z, h]); }
  rocksAt.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  for (let i = 0; i < rocksAt.length && list.length < want; i += Math.max(1, Math.floor(rocksAt.length / want / 1.5))) {
    const [x, z] = rocksAt[i]; let best = null; for (let k = 0; k < 6; k++) { const a = k * .52 + i, path = []; let last = null; for (let j = -5; j <= 5; j++) { const h = hit(x + Math.cos(a) * j * .085, z + Math.sin(a) * j * .085); if (!h || h.n.y < .35 || h.p.y < ground(h.p.x, h.p.z) + .3 || (last && Math.abs(h.p.y - last.p.y) > .13)) { if (path.length > 4) break; path.length = 0; last = null; continue; } path.push(h); last = h; } if (path.length > (best?.length || 4)) best = path; } if (!best) continue;
    const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; o.scale.setScalar(1.15 + R() * .3); scene.add(o); list.push({ o, path: best, u: best.length / 2, to: best.length / 2, dir: 1, w: R() * 4, p: best[0].p.clone(), n: UP.clone(), f: V3(1, 0, 0), v: 0 });
  }
  const pt = (g, u, out, n) => { const i = clamp(Math.floor(u), 0, g.path.length - 2), k = clamp(u - i), a = g.path[i], b = g.path[i + 1]; out.lerpVectors(a.p, b.p, k); n.lerpVectors(a.n, b.n, k).normalize(); }, a = V3(), n = V3(), X = V3(), Z = V3(); let seen = 0, met = false; spots.geckos = list;
  return { list, update(dt, t, P, sp, find, say, audio) {
    const day = U.uDay.value > .25 && U.uRain.value < .4; let near = 9;
    for (const g of list) {
      const d = g.p.distanceTo(P.pos); g.o.visible = d < 24 && day; if (d > 24) continue; const L = g.path.length - 1; g.w -= dt;
      if (d < 3.2 && sp > 1.7) { const A = g.path[0].p.distanceTo(P.pos), B = g.path[L].p.distanceTo(P.pos); g.to = A > B ? .2 : L - .2; g.w = 2 + R() * 2; if (Math.abs(g.to - g.u) > 1 && !g.ran) audio.gecko(clamp(1 - d / 8)); g.ran = true; } else if (g.w < 0) { g.ran = false; g.w = 1.5 + R() * 6; if (R() < .6) g.to = clamp(g.u + (R() - .5) * 4, .2, L - .2); else g.look = (R() - .5) * 1.2; }
      const gap = g.to - g.u, go = Math.abs(gap) > .04; if (go) { g.dir = Math.sign(gap); g.look = 0; g.u += Math.sign(gap) * Math.min(Math.abs(gap), dt * (g.ran ? 11 : 4.5) * (Math.sin(t * 9 + L) > -.5 || g.ran ? 1 : 0)); }
      pt(g, g.u, g.p, n); g.n.lerp(n, Math.min(1, dt * 14)).normalize(); pt(g, clamp(g.u + g.dir * .3, 0, L), a, n); a.sub(g.p); if (a.lengthSq() < 1e-5) pt(g, clamp(g.u - g.dir * .3, 0, L), a, n), a.sub(g.p).negate(); a.applyAxisAngle(g.n, g.look || 0).normalize(); g.f.lerp(a, Math.min(1, dt * 9)).normalize();
      X.copy(g.f).addScaledVector(g.n, -g.f.dot(g.n)).normalize(); Z.crossVectors(X, g.n); if (go) X.addScaledVector(Z, .16 * Math.sin(t * 34)).normalize(); Z.crossVectors(X, g.n).normalize(); mm.makeBasis(X, g.n, Z); g.o.quaternion.setFromRotationMatrix(mm); g.o.position.copy(g.p).addScaledVector(g.n, .001 + (go ? 0 : .0016 * Math.max(0, Math.sin(t * 3 + L)))); if (day) near = Math.min(near, d);
    }
    seen = near < 2.6 && sp < 1.2 ? seen + dt : 0; if (!met && seen > 1.2) { met = true; find('A gecko in the sun'); say('A green gecko, soaking up the warmth of the rock. It keeps one eye on you.', 5.5); }
  } };
}

// ---- Hummingbirds. Bill to +x, about 10 cm ----
function hummers(scene, orchard, life) {
  const m = mat('hummer', '{ vec3 v=normalize(cameraPosition-vW), n=normalize(vNormal*mat3(viewMatrix)); float k=pow(clamp(dot(n,v),0.,1.),2.); if(diffuseColor.r>diffuseColor.g*1.6) diffuseColor.rgb*=.45+1.3*k; else if(diffuseColor.g>diffuseColor.r*1.4) diffuseColor.rgb=mix(diffuseColor.rgb*.7,vec3(.10,.62,.42),k*.5); }');
  const wm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform vec3 uLight; uniform float uDay,uTime; void main(){ float r=vU.x, e=abs(vU.y-.5)*2.; float a=smoothstep(0.,.18,r)*smoothstep(1.,.72,r)*(.24+.42*pow(e,3.))*smoothstep(1.,.93,e); a*=.8+.2*sin(uTime*47.+r*20.); gl_FragColor=vec4(vec3(.42,.44,.42)*(.25+.4*uLight),a); }' });
  const body = (() => { const M = new Mesher(), g = '#2f8f52', w = '#d9d6c8'; M.add(sculpt(8, (v) => V3(v.x * .026 * (v.x < 0 ? 1.15 : 1), v.y * .0125 * (1 - .3 * Math.max(0, -v.x)), v.z * .0115 * (1 - .35 * Math.max(0, -v.x)))), { rot: [0, 0, .6], color: by(.026, .0125, .0115, (o) => (o.y < -.05 + o.x * .1 ? (o.x > .5 ? '#c21f4a' : w) : g)) }); M.add(sculpt(7, (v) => V3(v.x * .0125, v.y * .0112, v.z * .0104)), { pos: [.0245, .0205, 0], color: by(.0125, .0112, .0104, (o) => (o.y < -.1 && o.x > -.6 ? '#c21f4a' : g)) }); M.add(sculpt(7, (v) => V3(v.x * .013, v.y * .0098, v.z * .0095)), { pos: [.0175, .0145, 0], rot: [0, 0, .7], color: by(.013, .0098, .0095, (o) => (o.y < -.05 ? '#c21f4a' : g)) }); limb(M, [[.033, .0205, 0], [.05, .0215, 0], [.067, .0205, 0]], .0015, .0006, '#1d1b1a', 5); for (const q of [-1, 1]) { M.add(new THREE.SphereGeometry(.0023, 8, 6), { pos: [.0285, .0225, q * .0092], color: '#0a0a0a' }); M.add(new THREE.SphereGeometry(.0011, 6, 5), { pos: [.0252, .0245, q * .0096], color: '#f2f0e6' }); } for (let i = -2; i <= 2; i++) M.tri(V3(-.017, -.014, i * .001), V3(-.043, -.047, i * .0065 - .003), V3(-.043, -.047, i * .0065 + .003), i % 2 ? '#22422f' : '#2f6b46', [0, 0, 0], V3(-.7, .6, 0)); return M.build(); })();
  const fan = (() => { const g = new THREE.BufferGeometry(), p = [], uv = [], ix = [], n = 14, k = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const a = (i / n - .5) * 2.35, r = j / k * .052; p.push(Math.sin(a) * r, .004 * Math.cos(a * 2.6) * j / k + .006 * j / k, Math.cos(a) * r); uv.push(j / k, i / n); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j; ix.push(a, a + 1, a + k + 1, a + 1, a + k + 2, a + k + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const B = [0, 1, 2].map((i) => { const g = new THREE.Group(); g.rotation.order = 'YZX'; const o = new THREE.Mesh(body, m); o.castShadow = true; g.add(o); const w = [1, -1].map((q) => { const h = new THREE.Mesh(fan, wm); h.position.set(.008, .015, q * .008); h.scale.z = q; h.renderOrder = 6; g.add(h); return h; }); g.scale.setScalar(1.35); scene.add(g); const b = orchard.blossoms[i * 7 % orchard.blossoms.length]; return { g, w, i, p: b.p.clone().add(V3(0, .3, 0)), v: V3(), at: b.p, d: b.d, wait: 1 + i, sip: 0, ry: 0, face: false }; });
  const T = V3(), look = V3(), q = V3(); let still = 0, near = 0, met = false, shy = 8; spots.hummers = B;
  return { list: B, update(dt, t, P, sp, find, say, audio) {
    const day = U.uDay.value > .3 && U.uRain.value < .5; let best = 99; still = sp < .4 && P.mode === 'walk' ? still + dt : 0; shy -= dt;
    for (const b of B) {
      const d = b.p.distanceTo(P.pos); b.g.visible = day && d < 40; if (!day || d > 90) { if (d > 90 && day && R() < dt * .2) { b.at = null; } if (b.at) continue; }
      if (!b.at || (b.wait -= dt) < 0) { b.wait = 1.8 + R() * 3.2; b.face = false; const wild = life.land.list; let f = null;
        if (still > 4 && d < 7 && shy < 0 && !P.board && !P.ride) { b.face = true; b.wait = 3.2; shy = 22 + R() * 20; } // it comes to see what you are
        else if (R() < .35 || P.pos.distanceTo(orchard.blossoms[0].p) > 26) { for (let k = 0; k < 24 && !f; k++) { const e = wild[Math.floor(R() * wild.length)]; if (e && e.age >= 1 && Math.hypot(e.x - P.pos.x, e.z - P.pos.z) < 13) f = { p: V3(e.x, e.y + .47 * e.s, e.z), d: V3(R() - .5, .9, R() - .5).normalize() }; } }
        f ||= orchard.blossoms[Math.floor(R() * orchard.blossoms.length)]; b.at = f.p; b.d = f.d; if (b.p.distanceTo(f.p) > 60) b.p.copy(f.p).add(V3(0, 1, 0)); }
      const sip = Math.sin(t * 1.9 + b.i * 2) > -.2 ? 1 : 0; b.sip += (sip - b.sip) * Math.min(1, dt * 6);
      if (b.face) { T.set(P.pos.x - Math.sin(P.yaw + .18) * .8, P.pos.y - .03, P.pos.z - Math.cos(P.yaw + .18) * .8); look.copy(P.pos); } else { T.copy(b.at).addScaledVector(b.d, .078 + (1 - b.sip) * .07); T.y -= .028; look.copy(b.at); }
      T.x += .012 * Math.sin(t * 2.7 + b.i); T.y += .014 * Math.sin(t * 3.3 + b.i * 2); if (d < 1 && !b.face && sp > .5) { q.subVectors(b.p, P.pos).normalize(); T.addScaledVector(q, 1.2); b.wait = 0; }
      q.subVectors(T, b.p); const l = q.length(); q.multiplyScalar(Math.min(7, l * 4.5) / (l + 1e-4)); if (l > 1) q.y += Math.min(.9, l * .2); b.v.lerp(q, 1 - Math.exp(-dt * 8)); b.p.addScaledVector(b.v, dt); b.p.y = Math.max(b.p.y, ground(b.p.x, b.p.z) + .2);
      const fast = Math.hypot(b.v.x, b.v.z), yaw = l > .8 ? Math.atan2(-b.v.z, b.v.x) : Math.atan2(-(look.z - b.p.z), look.x - b.p.x); b.ry = turn(b.ry, yaw, 1 - Math.exp(-dt * 10)); b.g.position.copy(b.p); b.g.rotation.set(0, b.ry, -clamp(fast * .12, 0, .75)); b.w.forEach((w, k) => { w.rotation.x = (k ? 1 : -1) * .12 * Math.sin(t * 11); w.rotation.z = .25; }); best = Math.min(best, d);
    }
    audio.hum(day ? clamp(1 - best / 3.2) ** 1.5 : 0); near = day && best < 2.6 ? near + dt : 0; if (!met && near > 1.4) { met = true; find('A hummingbird'); say('A hummingbird, standing still in the air. Its heart beats twelve hundred times a minute. Yours does not have to.', 6.5); }
  } };
}

// ---- Brown pelicans. Bill to +x, about 1.2 m long, wings 2.2 m ----
function pelican(scene, m) {
  const g = new THREE.Group(); g.rotation.order = 'YZX'; scene.add(g); const piv = (x, y, z, par) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; }, add = (M, par) => { const o = new THREE.Mesh(M.build(), m); o.castShadow = true; par.add(o); return o; }, br = '#6f6256', dk = '#4b423b', gy = '#978b7d', cr = '#efe6cf';
  const body = piv(0, 0, 0, g), B = new Mesher(); B.add(sculpt(10, (v) => V3(v.x * .33, v.y * .15 * (1 - .3 * Math.max(0, -v.x)), v.z * .145 * (1 - .4 * Math.max(0, -v.x)))), { color: by(.33, .15, .145, (o) => (o.y < -.35 ? dk : Math.sin(o.x * 24 + Math.abs(o.z) * 9) > .6 ? gy : br)) }); for (let i = -2; i <= 2; i++) B.quad(V3(-.27, .02, i * .022 - .018), V3(-.27, .02, i * .022 + .018), V3(-.45 + Math.abs(i) * .02, .015, i * .04 + .022), V3(-.45 + Math.abs(i) * .02, .015, i * .04 - .022), i % 2 ? br : dk, [0, 0, 0, 0], UP); add(B, body);
  const neck = piv(.25, .05, 0, body), N = new Mesher(); limb(N, [[-.02, 0, 0], [.07, .06, 0], [.085, .16, 0], [.05, .26, 0], [.075, .34, 0], [.12, .37, 0]], .072, .042, (o, p) => (p.x > .055 + .3 * Math.max(0, .1 - p.y) ? cr : '#7a4a2c'), 10); add(N, neck);
  const head = piv(.13, .375, 0, neck), H = new Mesher(); H.add(sculpt(8, (v) => V3(v.x * .075, v.y * .048, v.z * .043)), { color: by(.075, .048, .043, (o) => (o.y > .3 && o.x > -.5 ? '#e6cf8c' : cr)) }); limb(H, [[.05, .0, 0], [.2, -.012, 0], [.36, -.022, 0], [.385, -.04, 0]], .021, .009, '#b9a27c', 8); H.add(sculpt(8, (v) => V3(v.x * .165, v.y * .034 * (1 - .55 * v.x), v.z * .02 * (1 - .4 * v.x))), { pos: [.2, -.038, 0], color: '#7d6a50' }); for (const q of [-1, 1]) { H.add(new THREE.SphereGeometry(.0105, 10, 8), { pos: [.028, .013, q * .037], color: '#e9e2c0' }); H.add(new THREE.SphereGeometry(.0065, 8, 6), { pos: [.03, .013, q * .0425], color: '#14110f' }); } add(H, head);
  const wings = [-1, 1].map((q) => { const a = piv(.06, .085, q * .1, body), M = new Mesher(), L = new Mesher(); wing(M, [{ z: 0, f: .13, b: -.17, y: 0, h: .03, c: gy, s: 0 }, { z: .22, f: .17, b: -.17, y: .02, h: .024, c: gy, s: 0 }, { z: .46, f: .15, b: -.19, y: .02, h: .017, c: br, s: 0 }], q); add(M, a); const b = piv(0, .02, q * .455, a); wing(L, [{ z: 0, f: .15, b: -.19, y: 0, h: .017, c: br, s: 0 }, { z: .26, f: .09, b: -.2, y: 0, h: .011, c: br, s: 0 }, { z: .5, f: -.02, b: -.2, y: -.01, h: .006, c: dk, s: 0 }, { z: .64, f: -.13, b: -.2, y: -.02, h: .002, c: dk, s: 0 }], q); add(L, b); return { a, b, q }; });
  const fold = new Mesher(); for (const q of [-1, 1]) { fold.add(sculpt(8, (v) => V3(v.x * .29, v.y * .105 * (1 + .15 * v.x), v.z * .03)), { pos: [-.03, .045, q * .13], rot: [q * .12, q * .06, -.08], color: by(.29, .105, .03, (o) => (o.x < -.62 ? dk : Math.sin(o.x * 19 + o.y * 5) > .4 ? gy : br)) }); } const folded = add(fold, body);
  const F = new Mesher(); for (const q of [-1, 1]) { limb(F, [[-.02, -.1, q * .06], [0, -.24, q * .065]], .018, .014, '#4a4a48', 6); F.tri(V3(-.02, -.24, q * .065), V3(.09, -.245, q * .065 - .05), V3(.09, -.245, q * .065 + .05), '#4a4a48', [0, 0, 0], UP); } const feet = add(F, body);
  g.scale.setScalar(1.12); return { g, body, neck, head, wings, folded, feet };
}
function pelicans(scene, sea) {
  const m = mat('pelican', 'diffuseColor.rgb*=.78+.4*texture2D(uNoise,vL.xz*3.+vL.y*2.).r;'), C = at(A0 + .02, 38), H = (o) => 5.2 + 1.4 * Math.sin(o * 2 + 1), track = (o, out) => out.set(C[0] + Math.cos(o) * 62, H(o), C[1] + Math.sin(o) * 27);
  const list = [0, 1, 2].map((i) => ({ ...pelican(scene, m), i, s: 'glide', lag: i * .085, p: track(-i * .085, V3()), v: V3(), ry: 0, pitch: 0, roll: 0, spread: 1, k: 0, T: 0, flap: 0, next: 14 + i * 19, from: V3(), hit: V3() })); let o = 1.2, met = false, seen = 0;
  // One old bird prefers a post at the end of the jetty
  const n = Math.floor((jetty.len - 2) / 5.2) - 1, d = 2 + n * 5.2, sit = { ...pelican(scene, m), p: V3(jetty.x + jetty.ux * d - jetty.uz * 1.22, jetty.y + .75 + .275, jetty.z + jetty.uz * d + jetty.ux * 1.22), ry: Math.atan2(-jetty.uz, jetty.ux) + .5, hy: 0, w: 3, to: 0, preen: 0, pk: 0 }; sit.g.position.copy(sit.p); sit.wings.forEach((w) => { w.a.visible = false; });
  const q = V3(), a = V3(); spots.pelicans = list; spots.oldPelican = sit.p;
  return { list, sit, update(dt, t, P, sp, find, say, audio, life) {
    const day = U.uNight.value < .6; o += dt * .098 * (1 + .08 * Math.sin(t * .1)); let show = false;
    for (const b of list) {
      b.g.visible = day && b.p.distanceTo(P.pos) < 260; if (!day) continue; track(o - b.lag, q); q.x += (b.i % 2 ? 1 : -1) * b.i * .5; let spread = 1, flap = 0, tuck = 0, yaw = b.ry, pitch = 0, roll = 0; const px = b.p.x, py = b.p.y, pz = b.p.z; b.T += dt;
      if (b.s === 'glide' || b.s === 'join') {
        const k = b.s === 'join' ? 1 - Math.exp(-dt * .7) : 1 - Math.exp(-dt * 3); if (b.s === 'join') { a.subVectors(q, b.p); const l = a.length(); b.v.lerp(a.multiplyScalar(Math.min(8.5, l * 1.2) / (l + .01)), k * 1.6); b.p.addScaledVector(b.v, dt); if (l < 2) b.s = 'glide'; flap = 1; } else { b.p.lerp(q, k); flap = clamp(Math.sin(t * .55 + b.i * .5) * 3 - 1.4); }
        if (b.s === 'glide' && (b.next -= dt) < 0) { if (ground(b.p.x, b.p.z) < -2.6 && Math.hypot(b.p.x - P.pos.x, b.p.z - P.pos.z) > 9 && !list.some((e) => e.s === 'dive' || e.s === 'climb')) { b.s = 'climb'; b.T = 0; b.from.copy(b.p); b.v.set(Math.cos(b.ry) * 6, 0, -Math.sin(b.ry) * 6); } else b.next = 1; }
      } else if (b.s === 'climb') { flap = 1; b.v.x *= Math.exp(-dt * .35); b.v.z *= Math.exp(-dt * .35); b.v.y = lerp(b.v.y, 2.6 * (1 - clamp(b.T - 1.6)), 1 - Math.exp(-dt * 3)); b.p.addScaledVector(b.v, dt); if (b.T > 2.4) { b.s = 'dive'; b.T = 0; } }
      else if (b.s === 'dive') { b.v.y -= 9.5 * dt; b.v.x *= Math.exp(-dt * .5); b.v.z *= Math.exp(-dt * .5); b.p.addScaledVector(b.v, dt); spread = lerp(.55, .06, clamp(b.T * 1.3)); tuck = clamp(b.T * 1.5); pitch = -1.25 * clamp(b.T * 2.2); if (b.p.y < waveH(b.p.x, b.p.z, t) + .1) { b.s = 'under'; b.T = 0; life.spray(V3(b.p.x, .1, b.p.z), 16); audio.splash(.75 * clamp(1.1 - b.p.distanceTo(P.pos) / 95)); sea.bubbles(V3(b.p.x, -.5, b.p.z), 16, .8); } }
      else if (b.s === 'under') { b.p.y = lerp(b.p.y, -.55, 1 - Math.exp(-dt * 5)); spread = .06; tuck = 1; pitch = -1 * clamp(1 - b.T * 1.6); if (b.T > .65) { b.s = 'float'; b.T = 0; b.sit = 11 + R() * 9; } }
      else if (b.s === 'float') { b.p.y = lerp(b.p.y, waveH(b.p.x, b.p.z, t) + .055, 1 - Math.exp(-dt * 6)); spread = 0; roll = .05 * Math.sin(t * 1.3); yaw = b.ry + dt * .1; if (b.T > b.sit || Math.hypot(b.p.x - P.pos.x, b.p.z - P.pos.z) < 3.5) { b.s = 'take'; b.T = 0; b.v.set(Math.cos(b.ry) * 2, .4, -Math.sin(b.ry) * 2); audio.paddle(.6 * clamp(1 - b.p.distanceTo(P.pos) / 50)); } }
      else if (b.s === 'take') { flap = 1.35; const e = Math.min(7, 2 + b.T * 2); b.v.set(Math.cos(b.ry) * e, .35 + b.T * .5, -Math.sin(b.ry) * e); b.p.addScaledVector(b.v, dt); b.p.y = Math.max(b.p.y, waveH(b.p.x, b.p.z, t) + .16); if (b.T > 3.2) { b.s = 'join'; b.next = 30 + R() * 35; } }
      const vx = b.p.x - px, vy = b.p.y - py, vz = b.p.z - pz, hs = Math.hypot(vx, vz); if (hs > dt * .6 && b.s !== 'float' && b.s !== 'under' && b.s !== 'take') { yaw = Math.atan2(-vz, vx); if (b.s !== 'dive') { pitch = clamp(vy / hs * .8, -.5, .5); roll = clamp(wrap(yaw - b.ry) / Math.max(dt, .004) * .9, -.4, .4); } }
      b.ry = turn(b.ry, yaw, 1 - Math.exp(-dt * 4)); b.pitch = lerp(b.pitch, pitch, 1 - Math.exp(-dt * 6)); b.roll = lerp(b.roll, roll, 1 - Math.exp(-dt * 2)); b.spread = lerp(b.spread, spread, 1 - Math.exp(-dt * (b.s === 'take' ? 9 : 5))); b.flap = lerp(b.flap, flap, 1 - Math.exp(-dt * 3));
      const f = Math.sin(t * 6.2 + b.i * .8) * b.flap, open = b.spread > .03; b.g.position.copy(b.p); b.g.rotation.set(-b.roll, b.ry, b.pitch); b.folded.visible = b.spread < .25; b.feet.visible = b.s === 'take' && b.T < 1; b.wings.forEach((w) => { w.a.visible = open; w.a.rotation.set(-w.q * (.10 + f * .5 - tuck * .1), w.q * (1 - b.spread) * -1.25, 0); w.b.rotation.set(-w.q * (-.12 + Math.sin(t * 6.2 + b.i * .8 - .7) * b.flap * .55), w.q * (1 - b.spread) * -.95, 0); w.a.scale.setScalar(clamp(b.spread * 3, .05)); });
      const fl = b.s === 'float' ? 1 : 0, gulp = fl && b.T > 1 && b.T < 3.4 ? Math.sin((b.T - 1) / 2.4 * Math.PI) : 0; b.nk = lerp(b.nk ?? 0, fl, 1 - Math.exp(-dt * 4)); b.tk = lerp(b.tk ?? 0, tuck, 1 - Math.exp(-dt * 6)); b.neck.scale.set(1, lerp(.42, 1, Math.max(b.nk, b.tk)), 1); b.neck.rotation.z = lerp(.75, 0, b.nk) - b.tk * 1.75; b.head.scale.y = 1 / b.neck.scale.y; b.head.rotation.z = lerp(-.75, -.22, b.nk) + gulp * .95 + b.tk * 1.05;
      if (b.s === 'dive' || b.s === 'under') { a.subVectors(b.p, P.pos); const l = a.length(); a.multiplyScalar(1 / l); if (l < 85 && -Math.sin(P.yaw) * a.x - Math.cos(P.yaw) * a.z > .6 && U.uUnder.value < .5) show = true; }
    }
    seen = show ? seen + dt : Math.max(0, seen - dt * .1); if (!met && seen > .7) { met = true; find('A pelican diving'); say('A pelican folds up, falls out of the sky, and comes up with breakfast.', 5.5); }
    // The one on the post: looks at you, looks at the sea, and now and then tidies a feather
    const D = sit.p.distanceTo(P.pos); sit.g.visible = D < 200; if (D < 60) { if ((sit.w -= dt) < 0) { sit.w = 2.5 + R() * 5; sit.to = D < 7 && R() < .7 ? clamp(wrap(Math.atan2(-(P.pos.z - sit.p.z), P.pos.x - sit.p.x) - sit.ry), -1.5, 1.5) : (R() - .5) * 1.8; sit.pk = R() < .22 ? 1 : 0; } sit.hy = lerp(sit.hy, sit.pk ? 2.3 : sit.to, 1 - Math.exp(-dt * 3)); sit.preen = lerp(sit.preen, sit.pk, 1 - Math.exp(-dt * 2.5)); sit.g.rotation.y = sit.ry; sit.body.rotation.z = .28 + .012 * Math.sin(t * 1.4); sit.neck.scale.y = 1 - .3 * sit.preen; sit.neck.rotation.set(0, sit.hy * .45, -.1 + .12 * Math.sin(t * .3)); sit.head.rotation.set(0, sit.hy * .55, -.5 - .5 * sit.preen + sit.preen * .1 * Math.sin(t * 11)); }
  } };
}

export function buildWildlife(scene, orchard, life, sea) {
  const lizards = geckos(scene), hum = hummers(scene, orchard, life), pel = pelicans(scene, sea);
  return { lizards, hum, pel, update(dt, t, P, audio, find, say) { const sp = P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z); lizards.update(dt, t, P, sp, find, say, audio); hum.update(dt, t, P, sp, find, say, audio); pel.update(dt, t, P, sp, find, say, audio, life); } };
}
