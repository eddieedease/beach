// The old schooner, on the sand off the lighthouse. She is big enough to swim through: in by the tear in her side, along
// the hold where the light falls in beams, and out past the old grouper in the stern. A cloud of sweepers lives inside.
import * as THREE from 'three';
import { U, GLSL, V3, SHIP, SWAY, Mesher, patch, tube, lumpy, ground, vnoise, rnd, pick, clamp, lerp } from './core.js';
import { solid, movers } from './collide.js';
import { spots } from './land.js';
import { fishGeo } from './reef.js';
import { beam as rod } from './slide.js';
import { seaFan } from './hole.js';

const HL = 13, DECK = 3.5, QD = 4.95, STEP = 28 / 58 - 1; // half length, main deck, quarterdeck, and where the one becomes the other
const beam = (M, A, B, w, c) => rod(M, A, B, w / 2, c);
const half = (u) => 3.4 * (u > 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 2.5)), .72) : 1 - .36 * Math.pow(-u, 2.2));
const keel = (u) => (u > .5 ? 2.7 * ((u - .5) / .5) ** 2.2 : u < -.65 ? 1.1 * ((-u - .65) / .35) ** 1.6 : 0);
const top = (u) => 4.15 + .75 * u * u + (u < STEP ? 1.2 : 0);
const skin = (u, v, q, inset = 0) => { const k = keel(u), w = half(u) * Math.pow(1 - Math.pow(1 - v, 2.7), .62) * (1 - .07 * v * v); return V3(u * HL, k + (top(u) - k) * Math.pow(v, 1.12) + inset * .3 * (1 - v), q * Math.max(0, w - inset)); };
const widthAt = (u, y) => { const k = keel(u), v = Math.pow(clamp((y - k) / (top(u) - k)), 1 / 1.12); return half(u) * Math.pow(1 - Math.pow(1 - v, 2.7), .62) * (1 - .07 * v * v); };
// The ways in: a long tear forward on one side, another aft on the other. Everything else is only missing planks
const TEARS = [[.24, .60, -1, .185, .30], [-.60, .52, 1, .135, .25]];
const tear = (u, v, q, g = 1) => TEARS.some(([a, b, s, du, dv]) => s === q && ((u - a) / du) ** 2 + ((v - b) / dv) ** 2 < g + .5 * (vnoise(u * 30 + 9, v * 9 + q * 7) - .5));
const hatch = (x, z, g = 0) => (x > -2.2 - g && x < 2.4 + g && Math.abs(z) < 1.35 + g) || ((x - 7.4) / (1.3 + g)) ** 2 + ((z - .5) / (.95 + g)) ** 2 < 1;

export function buildShip(scene) {
  const gy = ground(SHIP.x, SHIP.z), G = new THREE.Group(); G.position.set(SHIP.x, gy - 1.05, SHIP.z); G.rotation.set(.15, SHIP.ry, -.025, 'YXZ'); scene.add(G); G.updateMatrixWorld(); const inv = G.matrixWorld.clone().invert(), W = (v) => v.clone().applyMatrix4(G.matrixWorld);
  const block = (v, r = .45) => { const p = W(v); if (p.y > ground(p.x, p.z) - .3) solid('e', { x: p.x, y: p.y, z: p.z, a: r, b: r, c: r, step: 0 }); };
  const M = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12), out = ['#6d5f4b', '#5f5342', '#75674f', '#564b3d'], inn = ['#4a3f33', '#433930', '#51453a'], pale = ['#83755c', '#776a54', '#8c7d62'], holes = [];

  // ---- Planking: strakes along the hull, some sprung, some gone ----
  const S = 58, N = 15;
  for (const q of [-1, 1]) for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) {
    const u0 = i / S * 2 - 1 + 1e-4, u1 = (i + 1) / S * 2 - 1 - 1e-4, v0 = j / N, v1 = (j + 1) / N, u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    if (tear(u, v, q)) continue; const gone = v > .2 && v < .93 && vnoise(u * 16 + 40, j * 1.7 + q * 20) > .86; if (gone) { if (rnd() < .3) holes.push([skin(u, v, q), .3]); continue; }
    const o = vnoise(u * 7 + 3, j * 3.1 + q) * .05, g = .001 + .010 * Math.max(0, vnoise(u * 5 + 80, j * 2.3 + q * 9) - .55), a = skin(u0, v0 + g, q, -o), b = skin(u1, v0 + g, q, -o), c = skin(u1, v1 - g, q, -o), d = skin(u0, v1 - g, q, -o), col = out[(j * 5 + Math.floor(i / 7) * 3) % 4];
    const n = V3().subVectors(b, a).cross(V3().subVectors(d, a)).normalize(); if (n.z * q < 0) n.negate(); M.quad(a, b, c, d, col, [0, 0, 0, 0], n);
    const e = (p) => { const r = p.clone(); r.z -= q * .09; return r; }, k = inn[(j + Math.floor(i / 9)) % 3]; M.quad(e(a), e(d), e(c), e(b), k, [0, 0, 0, 0], n.clone().negate()); M.quad(d, c, e(c), e(d), col, [0, 0, 0, 0], V3(0, 1, 0));
  }
  for (const q of [-1, 1]) for (let i = 0; i <= 34; i++) for (let j = 0; j <= 9; j++) { const u = -1 + i / 34 * 1.97, v = .06 + j / 9 * .9; if (!tear(u, v, q, 1.12)) block(skin(u, v, q, .12)); }
  // Ribs, keel, stem and rail
  for (let i = 0; i < 27; i++) { const u = -.95 + i * .0705; for (const q of [-1, 1]) for (let j = 0; j < 9; j++) { const v0 = .03 + j * .105, v1 = v0 + .105; if (tear(u, (v0 + v1) / 2, q, .95) || (i % 6 === 4 && j > 5)) continue; beam(M, skin(u, v0, q, .2), skin(u, v1, q, .2), .13, inn[i % 3]); } }
  for (let i = 0; i < 30; i++) { const a = -1 + i / 15, b = a + 1 / 15; beam(M, V3(a * HL, keel(a) - .08, 0), V3(b * HL, keel(b) - .08, 0), .3, out[1]); for (const q of [-1, 1]) { if (tear(a + .033, .97, q) || (i === 21 && q < 0) || i === 7) continue; const A = skin(a, 1, q), B = skin(b, 1, q); beam(M, A, B, .2, pale[i % 3]); } }
  beam(M, V3(HL, keel(1), 0), V3(HL + .35, top(1) + .25, 0), .34, out[1]); beam(M, V3(HL - .4, top(1) - .1, 0), V3(HL + 4.6, top(1) + 1.5, 0), .26, pale[1]);

  // ---- Stern: a flat transom with three windows, and the cabin front with an open door ----
  { const u = -1, K = 9, R = 8; for (let j = 0; j < R; j++) for (let i = 0; i < K; i++) { const y0 = lerp(keel(u), top(u), j / R), y1 = lerp(keel(u), top(u), (j + 1) / R), w0 = widthAt(u, y0), w1 = widthAt(u, y1), f0 = i / K * 2 - 1, f1 = (i + 1) / K * 2 - 1; if ((j === 5) && (i === 1 || i === 4 || i === 7)) { holes.push([V3(-HL, (y0 + y1) / 2, (f0 + f1) / 2 * w1), .32]); continue; } const p = (f, w, y) => V3(-HL, y, f * w); M.quad(p(f0, w0, y0), p(f0, w1, y1), p(f1, w1, y1), p(f1, w0, y0), out[(i + j * 3) % 4], [0, 0, 0, 0], V3(-1, 0, 0)); const e = (q) => q.setX(-HL + .1); M.quad(e(p(f0, w0, y0)), e(p(f1, w0, y0)), e(p(f1, w1, y1)), e(p(f0, w1, y1)), inn[(i + j) % 3], [0, 0, 0, 0], V3(1, 0, 0)); }
    for (let j = 0; j <= 6; j++) for (let i = -3; i <= 3; i++) { const y = lerp(keel(u) + .2, top(u), j / 6); block(V3(-HL + .1, y, i / 3 * widthAt(u, y) * .92)); }
    const x = STEP * HL; for (let i = 0; i < 12; i++) { const z0 = -2.9 + i * .485, m = z0 + .24; if (Math.abs(m) < .75 || i === 9) continue; M.add(box, { pos: [x, (DECK + QD) / 2, m], scale: [.07, QD - DECK, .46], color: inn[i % 3] }); block(V3(x, DECK + .4, m), .4); block(V3(x, QD - .3, m), .4); } }

  // ---- Decks: planks fore and aft, with the big hatch and a rotten place forward ----
  const deck = (x0, x1, y, open) => { const n = 17; for (let k = 0; k < n; k++) for (let x = x0; x < x1 - .01; x += .55) { const xm = x + .275, u = xm / HL, hw = widthAt(u, y) - .08, z = (k + .5) / n * 7 - 3.5; if (Math.abs(z) + .12 > hw || (open && hatch(xm, z))) continue; if (vnoise(k * 2.3 + 60, xm * .8 + y * 9) > .87) { if (rnd() < .4) holes.push([V3(xm, y, z), .3]); continue; } const c = pale[(k * 5 + Math.floor(xm / 2.2 + 9)) % 3]; M.add(box, { pos: [xm, y + vnoise(k * 3, xm) * .04, z], scale: [.555, .07, 7 / n - .03], color: (o) => (o.y > 0 ? c : '#453a30') }); }
    for (let x = x0 + .4; x < x1; x += .8) for (let z = -3.2; z <= 3.21; z += .8) { const hw = widthAt(x / HL, y); if (Math.abs(z) < hw && !(open && hatch(x, z, .1))) block(V3(x, y, z), .42); }
    for (let x = x0 + .3; x < x1; x += 1.5) { const hw = widthAt(x / HL, y) - .1; if (hw < .5) continue; for (const q of [-1, 1]) { const g = open && (hatch(x, .6) || hatch(x, -.6)) ? 1.45 : 0; if (hw > g) beam(M, V3(x, y - .14, q * g), V3(x, y - .14, q * hw), .17, inn[1]); } } };
  deck(STEP * HL, HL * .9, DECK, true); deck(-HL + .1, STEP * HL + .1, QD, false);
  for (const q of [-1, 1]) { beam(M, V3(-2.25, DECK + .12, q * 1.45), V3(2.45, DECK + .12, q * 1.45), .2, pale[0]); beam(M, V3(q < 0 ? -2.3 : 2.5, DECK + .12, -1.45), V3(q < 0 ? -2.3 : 2.5, DECK + .12, 1.45), .2, pale[1]); }
  for (let i = 0; i < 3; i++) holes.push([V3(-1.3 + i * 1.4, DECK, rnd(-.6, .6)), 1]); holes.push([V3(7.4, DECK, .5), .8], [skin(.24, .6, -1), .9], [skin(-.6, .55, 1), .7]);

  // ---- Masts: the foremast still stands, broken off short; the main went over the side long ago ----
  M.add(cyl, { pos: [5.1, 3.6, 0], scale: [.21, 6.4, .21], color: pale[1] }); M.add(new THREE.ConeGeometry(1, 1, 7), { pos: [5.1, 7.05, .05], rot: [.1, 0, .2], scale: [.19, .8, .15], color: pale[2] }); for (let i = 0; i < 9; i++) block(V3(5.1, 1 + i * .75, 0), .24);
  M.add(cyl, { pos: [-3.6, 2.2, 0], scale: [.24, 3.9, .24], color: pale[1] }); for (let i = 0; i < 5; i++) block(V3(-3.6, 1 + i * .75, 0), .26);
  { const a = V3(-3.4, 4.75, 1.6), b = W(V3(-6.4, 0, 12)); b.y = ground(b.x, b.z) + .15; const e = b.applyMatrix4(inv), n = 15; tube(M, [a, a.clone().lerp(e, .5), e], [.23, .2, .14], [pale[0], pale[1], pale[0]], [0, 0, 0], 10); for (let i = 0; i <= n; i++) block(a.clone().lerp(e, i / n), .3); const m = a.clone().lerp(e, .62); beam(M, m.clone().add(V3(-1.9, .1, -.3)), m.clone().add(V3(2.1, .25, .4)), .15, pale[2]); }
  // The wheel, on the quarterdeck
  M.add(box, { pos: [-9.2, QD + .45, 0], scale: [.3, .9, .3], color: pale[0] }); M.add(new THREE.TorusGeometry(.46, .035, 8, 26), { pos: [-9.0, QD + .85, 0], rot: [0, Math.PI / 2, 0], color: pale[2] }); for (let i = 0; i < 4; i++) M.add(cyl, { pos: [-9.0, QD + .85, 0], rot: [i * Math.PI / 4, 0, 0], scale: [.02, 1.2, .02], color: pale[2] }); block(V3(-9.1, QD + .6, 0), .4);
  // Cargo, half in the sand
  const barrel = new THREE.CylinderGeometry(1, 1, 1, 16, 6); { const p = barrel.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .9 * p.getY(i) ** 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } barrel.computeVertexNormals(); }
  for (const [x, y, z, a, b] of [[-3.2, 1.3, 1.5, 1.5, .2], [-4.2, 1.25, 1.9, 1.45, 1.1], [-3.7, 1.35, -1.55, .15, 0], [8.2, 1.7, -.4, 1.4, .5], [2.9, 1.2, 1.9, .3, .1]]) { M.add(barrel, { pos: [x, y, z], rot: [a, b, .1], scale: [.36, .92, .36], color: (o) => (Math.abs(Math.abs(o.y) - .33) < .09 ? '#3d3935' : '#7a6146') }); block(V3(x, y, z), .42); }
  for (const [x, y, z, s, r] of [[-6.1, 1.3, -1.35, .78, .3], [-5.3, 1.15, -1.9, .6, .8], [6.2, 1.45, 1.1, .7, .4]]) { M.add(box, { pos: [x, y, z], rot: [.08, r, .05], scale: s, color: '#6d583f' }); for (const e of [-.42, .42]) M.add(box, { pos: [x, y + e * s, z], rot: [.08, r, .05], scale: [s * 1.04, s * .12, s * 1.04], color: '#54442f' }); block(V3(x, y, z), s * .6); }

  const wood = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'schooner', bump: [1.6, .7, 1], frag: `vec4 k=texture2D(uNoise,vec2(vL.x*.16,vL.y*1.6+vL.z*1.3)), m=tri(vL,normalize(abs(vL)+.3),.35); vec3 rn=normalize(vNormal*mat3(viewMatrix)); if(!gl_FrontFacing) rn=-rn;
    diffuseColor.rgb*=.5+.95*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.29,.15)*(.55+.9*m.r),smoothstep(.42,.68,m.g+max(rn.y,0.)*.22)*.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.25,.30)*(.6+.8*k.g),smoothstep(.60,.72,m.b)*.6); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.13,.16)*uDay;` });
  const hull = new THREE.Mesh(M.build(), wood); hull.castShadow = hull.receiveShadow = true; G.add(hull);

  // ---- What has grown on her ----
  const m4 = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(), Sc = V3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), col = new THREE.Color(), UP = V3(0, 1, 0);
  const grown = (n, up) => { const L = []; for (let i = 0; i < n * 9 && L.length < n; i++) { const q = rnd() < .5 ? -1 : 1, u = rnd(-.96, .92), v = up ? 1 : rnd(.35, 1); if (tear(u, v, q, 1.3)) continue; const p = skin(u, v, q); if (W(p).y < ground(W(p).x, W(p).z) + .1) continue; L.push([p, up ? V3(rnd(-.2, .2), 1, q * rnd(.1, .8)) : V3(0, rnd(.1, .5), q)]); } return L; };
  { const L = grown(120), me = new THREE.InstancedMesh(lumpy(4, .5, 1.7, 77), patch(new THREE.MeshLambertMaterial(), { key: 'shipsponge', bump: [2.4, 1], frag: 'diffuseColor.rgb*=.6+.7*texture2D(uNoise,vW.xz*1.3+vW.y).r; totalEmissiveRadiance+=diffuseColor.rgb*.07*uDay;' }), L.length); L.forEach(([p, n], i) => { const s = rnd(.05, .21); m4.compose(p, Q.setFromUnitVectors(UP, n.normalize()), Sc.set(s, s * rnd(.22, .5), s * rnd(.6, 1.3))); me.setMatrixAt(i, m4); me.setColorAt(i, col.set(pick(['#7d5a44', '#735463', '#85784f', '#645d70', '#7a5044', '#5f6a52', '#988b7a']))); }); me.castShadow = true; G.add(me); }
  { const L = grown(44, true), me = new THREE.InstancedMesh(seaFan(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'shipfan', vert: SWAY, frag: 'totalEmissiveRadiance+=diffuseColor.rgb*.14*uDay;' }), L.length); L.forEach(([p, n], i) => { Y.copy(n).normalize(); X.set(1, 0, rnd(-.6, .6)).addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); m4.makeBasis(X, Y, Z).scale(Sc.setScalar(rnd(.5, 1.15))).setPosition(p); me.setMatrixAt(i, m4); me.setColorAt(i, col.set(pick(['#d9486a', '#b45fd0', '#e88a3c', '#e2b84a']))); }); G.add(me); }

  // ---- Light through every gap ----
  const ns = Math.min(34, holes.length), at0 = new Float32Array(ns * 4); holes.sort((a, b) => b[1] - a[1]).slice(0, ns).forEach(([p, w], i) => { const q = W(p); at0.set([q.x, q.y, q.z, w], i * 4); });
  const sg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, 1, 6); sg.index = pl.index; sg.attributes.position = pl.attributes.position; sg.attributes.uv = pl.attributes.uv; sg.setAttribute('aT', new THREE.InstancedBufferAttribute(at0, 4)); sg.instanceCount = ns;
  const rays = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aT; varying vec2 vUv; varying float vI,vD,vP; uniform float uTime; uniform vec3 uSun; void main(){ vec3 ax=normalize(vec3(uSun.x*.6,1.,uSun.z*.6)), sd=normalize(cross(ax,cameraPosition-aT.xyz+vec3(.01))); vec3 P=aT.xyz-ax*(1.-uv.y)*4.4+sd*(uv.x-.5)*aT.w*1.7*(1.+(1.-uv.y)*.35); vUv=uv; vP=aT.x*3.1+aT.z*1.7; vI=.7+.3*sin(uTime*.4+vP); vD=length(P-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }',
    fragmentShader: `varying vec2 vUv; varying float vI,vD,vP; ${GLSL} void main(){ float x=max(sin(vUv.x*3.1416),0.), n=texture2D(uNoise,vec2(vUv.x*.5+vP,uTime*.014)).r; float a=x*x*smoothstep(0.,.45,vUv.y)*smoothstep(1.,.92,vUv.y)*vI*smoothstep(.15,.7,n)*smoothstep(.4,2.2,vD)*exp(-vD*.05); gl_FragColor=vec4(mix(vec3(.45,.92,.95),uSunCol,.35)*a*.32*uDay,1.); }` })); rays.frustumCulled = false; rays.renderOrder = 8; scene.add(rays);

  // ---- Sweepers: small copper fish that hang in the hold all day and part to let you through ----
  const NF = 210, fish = new THREE.InstancedMesh(fishGeo({ S: 9, R: 8, H: .155, W: .09, nose: .45, dorsal: .16, fork: .45, tail: '#b9794a', fin: '#a56a42', paint: (u, v) => '#' + col.set('#cf9468').lerp(new THREE.Color('#744632'), clamp(v * .8 + .2)).getHexString() }), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'sweeper', vert: 'float tl=smoothstep(.3,-.7,position.x); transformed.z+=sin(uTime*9.+ph)*tl*.12;', frag: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.17,.16)*uDay;' }), NF); fish.frustumCulled = false; G.add(fish);
  const F = Array.from({ length: NF }, () => ({ c: V3(rnd() < .7 ? rnd(-5, 1.5) : rnd(1.5, 7), rnd(1.6, 2.9), 0), z: rnd(-1, 1), h: rnd(6.28), w: rnd(.5, 1), s: rnd(.13, .19), p: V3(0, -99, 0), d: V3(1, 0, 0) }));

  // ---- The grouper ----
  const gm = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'grouper', vert: 'float tl=smoothstep(.2,-.75,position.x); transformed.z+=sin(uTime*1.5+position.x*3.)*tl*.06;', frag: 'vec4 k=texture2D(uNoise,vL.xy*1.7+.2); diffuseColor.rgb*=.62+.75*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.55,.42),smoothstep(.58,.66,texture2D(uNoise,vL.xy*4.3).g)*.45); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.09,.12,.12)*uDay;' });
  const gr = new THREE.Group(), gb = new Mesher(); gr.add(new THREE.Mesh(fishGeo({ S: 26, R: 18, H: .2, W: .15, nose: .52, dorsal: .26, fork: 0, tail: '#5d4c3a', fin: '#54442f', paint: (u, v) => (v < -.55 ? '#a08c6c' : u < .3 ? '#7a6448' : '#6c573e') }), gm)); gb.add(new THREE.SphereGeometry(1, 20, 12), { pos: [.475, -.03, 0], rot: [0, 0, .5], scale: [.06, .034, .062], color: '#8f7a5c' }); gb.add(new THREE.SphereGeometry(1, 20, 12), { pos: [.47, .02, 0], rot: [0, 0, -.35], scale: [.055, .045, .055], color: '#6c573e' }); gr.add(new THREE.Mesh(gb.build(), gm)); gr.scale.setScalar(1.55); gr.rotation.order = 'YZX'; G.add(gr);
  const home = V3(-9.4, 2.35, .1), gp = home.clone(), gw = { p: W(gp), r: .42 }; movers.push(gw); let gyaw = 0;

  // ---- Her bell, in a little frame behind the foremast ----
  const B = new Mesher(), bx = 3.75, prof = [[0, .3], [.07, .3], [.105, .26], [.12, .16], [.14, .06], [.185, 0], [.165, 0], [.12, .07]].map(([r, y]) => new THREE.Vector2(r, y)); B.add(new THREE.LatheGeometry(prof, 26), { pos: [0, -.36, 0], color: '#a88a4e' }); B.add(new THREE.SphereGeometry(.035, 10, 8), { pos: [0, -.37, 0], color: '#4a4038' }); B.add(cyl, { pos: [0, -.03, 0], scale: [.02, .08, .02], color: '#6b5a3c' });
  const bell = new THREE.Mesh(B.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'shipbell', bump: [3, .5, 1], frag: 'vec4 k=texture2D(uNoise,vL.xy*2.+vL.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.42,.36),smoothstep(.45,.65,k.r)*.75); totalEmissiveRadiance+=diffuseColor.rgb*.1*uDay;' })); bell.scale.setScalar(1.25); bell.position.set(bx, DECK + 1.15, 0); G.add(bell);
  const fr = new Mesher(); for (const q of [-1, 1]) beam(fr, V3(bx, DECK, q * .36), V3(bx, DECK + 1.22, q * .36), .1, pale[0]); beam(fr, V3(bx, DECK + 1.2, -.48), V3(bx, DECK + 1.2, .48), .12, pale[2]); const frame = new THREE.Mesh(fr.build(), wood); frame.castShadow = true; G.add(frame);
  const bellW = W(V3(bx, DECK + .9, 0)); let ring = 9, rung = false, met = false, through = false, gmet = false, lo = 99, hi = -99, look = 0;

  spots.ship = W(V3(0, DECK, 0)); const L = V3(), q = V3(), d3 = V3();
  return {
    G, inv, W, fish: F, grouper: gw, tears: TEARS.map(([u, v, s]) => W(skin(u, v, s))),
    things: [{ label: 'Ring the ship’s bell', pos: bellW, r: 2, wet: true, act: ({ audio, say, find }) => { ring = 0; audio.shipbell(); if (!rung) { rung = true; find('The ship’s bell'); say('It still sings. The whole ship listens.', 5); } } }],
    update(dt, t, P, under, find, say) {
      const D = P.pos.distanceTo(spots.ship); G.visible = D < 170; rays.visible = under && D < 45 && U.uDay.value > .05; if (D > 60) return;
      L.copy(P.pos).applyMatrix4(inv); const u = L.x / HL, inside = under && Math.abs(u) < .98 && L.y > keel(u) && L.y < (u < STEP ? QD : DECK) && Math.abs(L.z) < widthAt(u, L.y);
      if (!met && under && D < 13) { met = true; find('The old schooner'); say('An old schooner, asleep on the sand. There is a way in, through her side.', 6); }
      if (inside) { lo = Math.min(lo, L.x); hi = Math.max(hi, L.x); if (!through && hi - lo > 7) { through = true; find('Through the hold'); say('Light through the planks, and the sea where the cargo used to be.', 6); } } else if (D > 20) { lo = 99; hi = -99; }
      ring += dt; const sw = ring < 9 ? Math.exp(-ring * .5) * .5 : 0; bell.rotation.x = sw * Math.sin(ring * 4.6) + .02 * Math.sin(t * .9);
      F.forEach((f, i) => { const a = f.h + t * .16 * f.w; q.set(f.c.x + 1.5 * Math.sin(a) + .5 * Math.sin(t * .11 + f.h * 3), f.c.y + .28 * Math.sin(a * 1.7 + f.h), 0); const w = widthAt(q.x / HL, q.y) - .5; q.z = f.z * w * .85 + .35 * Math.cos(a);
        d3.subVectors(q, L); const l = d3.length() + .01; if (l < 3) { q.copy(L).addScaledVector(d3, Math.cbrt(l * l * l + 2.6) / l); } q.y = clamp(q.y, 1.35, DECK - .3); const m = Math.max(.1, widthAt(clamp(q.x / HL, -.9, .85), q.y) - .3); q.z = clamp(q.z, -m, m);
        if (f.p.y < -90) f.p.copy(q); d3.copy(f.p); f.p.lerp(q, 1 - Math.exp(-dt * 2.6)); d3.subVectors(f.p, d3); if (d3.lengthSq() > 1e-8 && dt > 0) { d3.y *= .5; f.d.lerp(d3.normalize(), 1 - Math.exp(-dt * 3)); } X.copy(f.d).normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); m4.makeBasis(X, Y, Z).scale(Sc.setScalar(f.s)).setPosition(f.p); fish.setMatrixAt(i, m4); }); fish.instanceMatrix.needsUpdate = true;
      // He keeps you in view, and backs off a little if you come very close
      const gd = L.distanceTo(gp); q.copy(home); q.x += .35 * Math.sin(t * .13); q.y += .07 * Math.sin(t * .5); q.z += .3 * Math.sin(t * .09); if (gd < 2) { d3.subVectors(home, L).setY(0).normalize(); q.addScaledVector(d3, (2 - gd) * .8); } q.x = clamp(q.x, -11.2, -8); q.z = clamp(q.z, -.9, .9); gp.lerp(q, 1 - Math.exp(-dt * .9));
      const face = gd < 9 ? Math.atan2(-(L.z - gp.z), L.x - gp.x) + .25 * Math.sin(t * .2) : .5 * Math.sin(t * .07); gyaw += Math.atan2(Math.sin(face - gyaw), Math.cos(face - gyaw)) * (1 - Math.exp(-dt * .9)); gr.position.copy(gp); gr.rotation.set(0, gyaw, .04 * Math.sin(t * .4)); gw.p.copy(gp).applyMatrix4(G.matrixWorld);
      look = inside && gd < 4 ? look + dt : 0; if (!gmet && look > 1.2) { gmet = true; find('The old grouper'); say('An old grouper. He has lived in the captain’s cabin longer than the captain did.', 6); }
    },
  };
}
