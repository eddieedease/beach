// Places to be: the lounge hut, the hot spring, the blossom tree with its swing, and small things to do.
import * as THREE from 'three';
import { A0, U, GLSL, V3, ISLE, SPRING, HUT, Mesher, patch, SWAY, instances, lumpy, ground, at, rnd, pick, lerp, clamp, sm, waveH } from './core.js';
import { solid } from './collide.js';
import { jetty, spots } from './land.js';

const std = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 14, 10), rod = new THREE.CylinderGeometry(1, 1, 1, 10), cone = new THREE.ConeGeometry(1, 1, 10);
const NAP = [0, 0, 0, 0];
const local = (o, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (x, y, z) => V3(o.x + x * c + z * s, o.y + y, o.z - x * s + z * c); };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const glow = `totalEmissiveRadiance+=diffuseColor.rgb*(.06+uNight*`; // things that shine softly at night

export function catMesh(M, at0, color = '#e39a4e') { // a loaf of cat, facing +x
  const [x, y, z] = at0, dark = '#c4742f', st = (o) => (o.y > .1 && Math.sin(o.x * 13) > .45 ? dark : o.y < -.45 ? '#fff3e2' : color), p = (a, b, c) => [x + a, y + b, z + c];
  M.add(new THREE.SphereGeometry(1, 22, 16), { pos: p(0, .13, 0), scale: [.24, .14, .15], color: st });
  M.add(ball, { pos: p(.23, .24, 0), scale: [.1, .09, .1], color: (o) => (o.x > .55 && o.y < 0 ? '#fff3e2' : o.y > .5 && Math.sin(o.z * 14) > .3 ? dark : color) });
  for (const q of [-1, 1]) {
    M.add(cone, { pos: p(.215, .335, q * .055), rot: [q * .2, 0, 0], scale: [.034, .07, .034], color }); M.add(ball, { pos: p(.17, .03, q * .07), scale: [.07, .03, .03], color: '#fff3e2' });
    M.add(box, { pos: p(.322, .253, q * .038), scale: [.008, .007, .032], color: '#3a2417' });
  }
  M.add(ball, { pos: p(.332, .232, 0), scale: [.009, .008, .012], color: '#e07a7a' });
  for (let i = 0; i < 12; i++) { const a = 2.9 + i * .17; M.add(ball, { pos: p(Math.cos(a) * .27, .045, Math.sin(a) * .2 + .02), scale: .034 - i * .001, color: i % 4 > 1 ? dark : color }); }
}

function hut(scene) {
  const gy = ground(HUT.x, HUT.z), o = { x: HUT.x, y: gy + .62, z: HUT.z }, ry = Math.atan2(Math.cos(HUT.a), Math.sin(HUT.a)), w = local(o, ry), M = new Mesher(), S = new Mesher();
  const wood = ['#b08a5e', '#a37d53', '#bd9869', '#987349'], sBox = (x, z, hx, hz, y0, y1, step) => { const p = w(x, 0, z); solid('b', { x: p.x, z: p.z, hx, hz, y0: o.y + y0, y1: o.y + y1, ry, ...(step !== undefined && { step }) }); };
  // Deck, steps, stilts
  for (let z = -3.2; z < 4.3; z += .25) M.add(box, { pos: [0, -.05, z], scale: [7.4 + rnd(-.06, .06), .09, .225], color: pick(wood) });
  sBox(0, .55, 3.7, 3.88, -1.5, 0);
  const front = ground(w(0, 0, 4.9).x, w(0, 0, 4.9).z) - o.y; // steps follow the slope of the beach
  for (let i = 1; i <= 3; i++) { const y = front * i / 4; M.add(box, { pos: [0, y - .05, 4.3 + i * .34], scale: [2.6, .1, .36], color: pick(wood) }); for (const q of [-1.1, 1.1]) M.add(box, { pos: [q, y - .4, 4.3 + i * .34], scale: [.1, .6, .1], color: '#7b5c3c' }); sBox(0, 4.3 + i * .34, 1.3, .2, -2, y); }
  for (const x of [-3.4, 0, 3.4]) for (const z of [-2.9, .6, 4]) M.add(rod, { pos: [x, -.95, z], scale: [.13, 1.7, .13], color: '#7b5c3c' });
  const posts = [[-3.3, -3], [3.3, -3], [-3.3, 1.7], [3.3, 1.7], [-3.3, 4.1], [3.3, 4.1]];
  for (const [x, z] of posts) { M.add(rod, { pos: [x, 1.4, z], scale: [.1, 2.8, .1], color: '#8a6843' }); const p = w(x, 0, z); solid('c', { x: p.x, z: p.z, r: .11, y1: o.y + 3 }); }
  // Bamboo walls with a wide window to the garden
  for (let x = -3.3; x <= 3.31; x += .13) { const win = Math.abs(x) < 1.35; for (const [a, b] of win ? [[0, 1.15], [2.15, 2.8]] : [[0, 2.8]]) M.add(rod, { pos: [x, (a + b) / 2, -3.05], scale: [.066, b - a, .066], color: pick(['#d3b57a', '#c7a669', '#dcc18a']) }); }
  for (const q of [-1, 1]) for (let z = -3; z <= -.1; z += .13) M.add(rod, { pos: [q * 3.35, 1.4, z], scale: [.066, 2.8, .066], color: pick(['#d3b57a', '#c7a669', '#dcc18a']) });
  for (const y of [1.12, 2.18]) M.add(box, { pos: [0, y, -3.02], scale: [2.8, .08, .2], color: '#8a6843' });
  sBox(0, -3.05, 3.4, .1, 0, 3, 0); sBox(-3.35, -1.55, .1, 1.5, 0, 3, 0); sBox(3.35, -1.55, .1, 1.5, 0, 3, 0);
  // Thatched roof in layers
  const n = 8, eave = (i, k) => { const u = i / n; return V3(k[0] * lerp(4.4, 1.35, u), lerp(2.55, 5.1, Math.pow(u, .92)), .55 + k[1] * lerp(4.35, .06, u)); }, K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) {
    const a = eave(i, K[s]), b = eave(i, K[(s + 1) % 4]), c = eave(i + 1.25, K[(s + 1) % 4]), d = eave(i + 1.25, K[s]), t = pick(['#c9a45e', '#bd9650', '#d2b06e']); a.y -= .04; b.y -= .04;
    M.quad(a, b, c, d, [t, t, '#a07c42', '#a07c42']);
    const len = a.distanceTo(b), m = Math.ceil(len / .09); // loose straw along each edge
    for (let j = 0; j < m; j++) { const p = a.clone().lerp(b, j / m), q = a.clone().lerp(b, (j + 1.3) / m), e = p.clone().lerp(q, .5).add(V3(K[s][0] * .02, -rnd(.12, .3), 0)); M.tri(p.lerp(d, .05), q.lerp(c, .05), e, [t, t, pick(['#e3c784', '#a98445'])], [0, 0, 0], V3(0, .8, .5)); }
  }
  for (const z of [-3, 1.7, 4.1]) M.add(box, { pos: [0, 2.72, z], scale: [7, .12, .12], color: '#8a6843' });
  for (const x of [-3.3, 3.3]) M.add(box, { pos: [x, 2.72, .55], scale: [.12, .12, 7.4], color: '#8a6843' });
  // Daybed, deep in the shade, facing the sea
  M.add(box, { pos: [0, .2, -1.95], scale: [3, .3, 1.7], color: '#8f6b45' }); sBox(0, -1.95, 1.5, .85, 0, .6, .3);
  M.add(new THREE.CapsuleGeometry(.14, 2.6, 6, 12), { pos: [0, .45, -1.95], rot: [0, 0, Math.PI / 2], scale: [1, 1, 5.4], color: '#fbf3e4' });
  const cu = lumpy(3, .08, 1.2); [[-1.15, '#ef8a72', .2], [-.62, '#fff6e6', -.1], [.55, '#2f9c97', .15], [1.12, '#f0b84f', -.2]].forEach(([x, c, r]) => M.add(cu, { pos: [x, .83, -2.62], rot: [-.3, 0, r], scale: [.33, .27, .12], color: c }));
  for (let i = 0; i < 9; i++) M.add(box, { pos: [-1.25, .605 + Math.sin(i) * .006, -2.4 + i * .13], scale: [.55, .025, .132], color: ['#ef8a72', '#fbe3c4', '#2f9c97'][i % 3] });
  // Rug, low table with tea and fruit
  for (let i = 0; i < 6; i++) M.add(new THREE.CylinderGeometry(1, 1, .01, 40), { pos: [0, .012 + i * .004, .5], scale: [1.75 - i * .27, 1, 1.3 - i * .2], color: ['#c9604c', '#fbe9cc', '#2f8f8c', '#fbe9cc', '#e9a84a', '#c9604c'][i] });
  M.add(new THREE.CylinderGeometry(.52, .52, .05, 36), { pos: [0, .36, .5], color: '#a06f45' }); for (let i = 0; i < 3; i++) M.add(rod, { pos: [Math.cos(i * 2.1) * .3, .18, .5 + Math.sin(i * 2.1) * .3], scale: [.035, .34, .035], color: '#7a5434' }); { const p = w(0, 0, .5); solid('c', { x: p.x, z: p.z, r: .5, y1: o.y + .4, step: .2 }); }
  M.add(ball, { pos: [-.18, .47, .42], scale: [.12, .1, .12], color: '#3f7f8c' }); M.add(rod, { pos: [-.05, .49, .42], rot: [0, 0, -.9], scale: [.018, .12, .018], color: '#3f7f8c' }); M.add(ball, { pos: [-.18, .575, .42], scale: .022, color: '#f0d9a8' });
  for (const [x, z] of [[-.05, .75], [-.3, .7]]) { M.add(new THREE.CylinderGeometry(.045, .032, .07, 12), { pos: [x, .42, z], color: '#f7ead2' }); M.add(rod, { pos: [x, .452, z], scale: [.038, .006, .038], color: '#a8632a' }); }
  M.add(new THREE.CylinderGeometry(.2, .1, .09, 18), { pos: [.24, .43, .5], color: '#8a5f3a' }); [['#ff9a3a', 0, 0], ['#ffb03f', .1, .05], ['#e8504a', -.07, .08], ['#9fc24a', .02, -.09], ['#ff9a3a', .03, .04, .09]].forEach(([c, x, z, y = 0]) => M.add(ball, { pos: [.24 + x, .52 + y, .5 + z], scale: .062, color: c }));
  // Bookshelf, plants, record player
  M.add(box, { pos: [-3.05, .75, -2.1], scale: [.32, 1.5, 1.3], color: '#7a5837' }); sBox(-3.05, -2.1, .18, .68, 0, 1.5, 0);
  for (let s = 0; s < 3; s++) { M.add(box, { pos: [-2.98, .42 + s * .46, -2.1], scale: [.26, .4, 1.2], color: '#4d3622' }); let z = -2.66; while (z < -1.6) { const t = rnd(.03, .07), h = rnd(.24, .35); M.add(box, { pos: [-2.9, .23 + s * .46 + h / 2, z], scale: [.2, h, t], rot: [rnd(-.04, .04), 0, 0], color: pick(['#d2604a', '#f0c46a', '#3d8f8b', '#f4e4c6', '#5a6fa8', '#c98aa5']) }); z += t + .008; } }
  for (const [x, z, k] of [[2.85, 3.6, 1.1], [-2.85, 3.6, .9], [-2.95, -.9, .8], [2.9, -2.6, 1.2]]) {
    M.add(new THREE.CylinderGeometry(.24, .17, .4, 16), { pos: [x, .2, z], color: pick(['#d98d63', '#f0e2ca', '#4c8f92']) }); const p = w(x, 0, z); solid('c', { x: p.x, z: p.z, r: .24, y1: o.y + .8, step: 0 });
    for (let i = 0; i < 13; i++) { const a = i * 2.4, q = k * rnd(.5, .8), d = V3(Math.cos(a), 0, Math.sin(a)), e = V3(-d.z, 0, d.x).multiplyScalar(.09), b = V3(x, .38, z), c = b.clone().addScaledVector(d, q * .4).add(V3(0, q * .85, 0)), f = b.clone().addScaledVector(d, q * .8).add(V3(0, q * .7, 0)); S.tri(b, c.clone().add(e), c.clone().sub(e), pick(['#3f8a3a', '#52a048']), [0, .04, .04], V3(0, 1, 0)); S.tri(c.clone().sub(e), c.clone().add(e), f, ['#52a048', '#52a048', '#8cc55f'], [.04, .04, .07], V3(0, 1, 0)); }
  }
  M.add(box, { pos: [2.75, .32, -1.2], scale: [.7, .64, .6], color: '#8f6b45' }); M.add(box, { pos: [2.75, .71, -1.2], scale: [.56, .14, .5], color: '#b4553f' }); sBox(2.75, -1.2, .35, .3, 0, .8, 0);
  { const h = new THREE.LatheGeometry([[.02, 0], [.03, .14], [.06, .26], [.14, .36], [.25, .41]].map((p) => new THREE.Vector2(...p)), 18); M.add(h, { pos: [2.95, .84, -1.35], rot: [.5, 0, .75], color: '#e8b44e' }); }
  // Curtains, tied back
  for (const q of [-1, 1]) for (let i = 0; i < 10; i++) { const f = (u, v) => V3(q * (3.2 - u * lerp(1, .32, Math.sin(v * 2.4))), lerp(2.65, .1, v), 1.75 + Math.sin(u * 22) * .06); for (let j = 0; j < 8; j++) { const a = i / 10, b = (i + 1) / 10, c = j / 8, d = (j + 1) / 8; S.quad(f(a, c), f(b, c), f(b, d), f(a, d), i % 2 ? '#fff8ec' : '#f7ead6', [c * c * .1, c * c * .1, d * d * .1, d * d * .1], V3(0, .4, .9)); } }
  // Telescope on the veranda
  const tel = new Mesher(); for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5; tel.add(rod, { pos: [Math.cos(a) * .2, .6, Math.sin(a) * .2], rot: [-Math.sin(a) * .32, 0, Math.cos(a) * .32], scale: [.022, 1.25, .022], color: '#7a5434' }); }
  tel.add(rod, { pos: [0, 1.32, .05], rot: [1.42, 0, 0], scale: [.055, .75, .055], color: '#d9a441' }); tel.add(rod, { pos: [0, 1.38, .46], rot: [1.42, 0, 0], scale: [.072, .14, .072], color: '#8a5a2c' }); tel.add(rod, { pos: [0, 1.255, -.36], rot: [1.42, 0, 0], scale: [.034, .12, .034], color: '#3b2a1c' });
  const wm = patch(std(), { key: 'hut', bump: [1.1, .35], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix));
    // Long fibres: along the planks underfoot, downwards on posts, bamboo and thatch
    vec3 ln=normalize(cross(dFdx(vL),dFdy(vL))); vec2 gq=abs(ln.y)>.8?vec2(vL.x*.35,vL.z*5.):vec2(vL.y*(vL.y>2.9||abs(ln.y)>.25?1.2:.45),(abs(ln.x)>abs(ln.z)?vL.z:vL.x)*(abs(ln.y)>.25?9.:5.));
    vec4 k1=texture2D(uNoise,gq*.5),k2=texture2D(uNoise,gq*1.7+.4); float woody=smoothstep(.02,.12,diffuseColor.r-diffuseColor.b)*step(diffuseColor.b,diffuseColor.g*1.02);
    diffuseColor.rgb*=mix(1.,(.42+.75*k1.r)*(.62+.72*k2.g),woody*.9); diffuseColor.rgb*=.9; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.45,.15))),woody*.38);` }), G = new THREE.Group(); G.position.copy(o); G.rotation.y = ry; scene.add(G);
  const put = (g, m, shadow = true) => { const k = new THREE.Mesh(g, m); k.castShadow = shadow; k.receiveShadow = true; G.add(k); return k; };
  put(M.build(), wm); put(S.build(), patch(std(), { key: 'cloth', vert: SWAY })); put(tel.build(), wm).position.set(-2.2, 0, 3.2); { const p = w(-2.2, 0, 3.2); solid('c', { x: p.x, z: p.z, r: .25, y1: o.y + 1.4, step: 0 }); }
  const disc = new Mesher().add(rod, { scale: [.2, .012, .2], color: '#1d1a1c' }).add(rod, { scale: [.07, .015, .07], color: '#f0b84f' }).add(box, { pos: [.13, .008, 0], scale: [.05, .003, .012], color: '#6a6468' }), rec = put(disc.build(), wm, false); rec.position.set(2.7, .795, -1.13);
  const C = new Mesher(); catMesh(C, [0, 0, 0]); const cat = put(C.build(), patch(std(), { key: 'cat' })); cat.position.set(.95, .6, -1.45); cat.rotation.y = -1.9;
  // Lanterns and a string of warm bulbs
  const L = [], bulb = (x, y, z, s = .04, c = '#ffd08a') => L.push({ p: w(x, y, z).toArray(), s, c });
  for (let i = 0; i <= 22; i++) { const u = i / 22; bulb(lerp(-3.3, 3.3, u), 2.55 - .3 * Math.sin(Math.PI * ((u * 3) % 1)), 4.15); }
  for (const q of [-1, 1]) for (let i = 1; i < 8; i++) bulb(q * 3.3, 2.55 - .2 * Math.sin(Math.PI * ((i / 4) % 1)), 4.1 - i * .3);
  bulb(-1.7, 2.1, -.6, .14, '#ffb866'); bulb(1.7, 2.25, -.9, .14, '#ffc980'); bulb(0, 2.35, .5, .17, '#ffb866');
  const light = new THREE.PointLight('#ffb066', 0, 13, 1.6); light.position.copy(w(0, 2, .3)); scene.add(light);
  spots.hut = w(0, 1, .5); spots.cat = w(.95, .8, -1.45); spots.record = w(2.75, 1, -1.2);
  const sea = yawTo(Math.cos(HUT.a), Math.sin(HUT.a));
  return { w, o, sea, rec, cat, light, L };
}

function spring(scene) {
  const { x, z, y, a } = SPRING, inl = V3(-Math.cos(a), 0, -Math.sin(a)), M = new Mesher(), st = lumpy(4, .34, 1.4, 3), col = () => pick(['#8f877c', '#7e7870', '#a39a8c', '#6f7466']);
  for (let i = 0; i < 17; i++) { const q = i / 17 * 6.2832, r = rnd(.55, .75), px = x + Math.cos(q) * 3, pz = z + Math.sin(q) * 3; M.add(st, { pos: [px, y + .12, pz], rot: [0, rnd(6.28), 0], scale: [r, .55, r], color: col() }); solid('e', { x: px, y: y + .12, z: pz, a: r, b: .55, c: r }); }
  for (const [d, s, h, r] of [[3.7, 0, .7, 1.2], [4.1, 1.3, .5, 1.1], [4.1, -1.4, .55, 1.15], [4.4, 0, 1.5, 1], [4.8, .9, 1.2, .9]]) { const px = x + inl.x * d - inl.z * s, pz = z + inl.z * d + inl.x * s; M.add(st, { pos: [px, y + h * .5, pz], rot: [0, s * 3, 0], scale: [r, h * .5 + .55, r], color: col() }); solid('e', { x: px, y: y + h * .5, z: pz, a: r, b: h * .5 + .55, c: r }); }
  const m = new THREE.Mesh(M.build(), patch(std(), { key: 'springrock', bump: [.35, 1.7], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k1=tri(vW,rn,.33),k2=tri(vW,rn,1.3); diffuseColor.rgb*=(.40+k1.r*.65)*(.6+.75*k2.g)*(.7+.3*smoothstep(0.,.05,abs(k1.g-.5))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.28),smoothstep(.62,.74,k2.r)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.12,.03)*(.6+k2.g),smoothstep(.44,.62,k1.g*.7+k2.b*.3)*smoothstep(.25,.85,rn.y));` })); m.castShadow = m.receiveShadow = true; scene.add(m);
  const water = new THREE.Mesh(new THREE.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vP; varying vec2 vL; void main(){ vL=position.xz; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: `varying vec3 vP; varying vec2 vL; ${GLSL}
    void main(){ vec3 V=normalize(cameraPosition-vP); vec2 g=texture2D(uNoise,vP.xz*.22+uTime*.02).ba+texture2D(uNoise,vP.zx*.4-uTime*.03).ba-1.; vec3 N=normalize(vec3(-g.x*.5,1.,-g.y*.5));
      float F=.03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 li=uLight*.3+uZenith*.4+uHorizon*.2; float r=length(vL)/3.;
      vec3 c=mix(vec3(.06,.55,.58),vec3(.30,.85,.78),r*r)*li*(.75+.5*caustic(vP.xz*1.3))+vec3(.02,.30,.34)*uNight*(.5+caustic(vP.xz*1.1));
      gl_FragColor=vec4(mix(c,skyColor(normalize(R),0.),F),.86); }` })); water.position.set(x, y + .42, z); water.renderOrder = 4; scene.add(water);
  // Little waterfall and steam
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(.75, 1.25, 1, 6), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.z+=(1.-uv.y)*(1.-uv.y)*.12-pow(uv.y,6.)*.35; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: `varying vec2 vUv; ${GLSL} void main(){ float n=texture2D(uNoise,vec2(vUv.x*.9,vUv.y*.35+uTime*.55)).g, e=smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x); gl_FragColor=vec4((uLight*.28+uZenith*.4+uHorizon*.3+vec3(0.,.05,.07))*(.7+n),e*smoothstep(.25,.7,n+.18)); }` }));
  fall.position.set(x + inl.x * 2.55, y + .98, z + inl.z * 2.55); fall.rotation.y = Math.atan2(-inl.x, -inl.z); fall.renderOrder = 5; scene.add(fall);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(46 * 3).map(() => Math.random()), 3));
  const steam = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { ...U, uO: { value: V3(x, y + .45, z) } }, transparent: true, depthWrite: false, vertexShader: 'uniform vec3 uO; uniform float uTime; varying float vA; void main(){ float l=fract(position.y+uTime*.07), a=position.x*6.283; vec3 P=uO+vec3(cos(a),0.,sin(a))*sqrt(position.z)*2.6+vec3(sin(uTime*.4+a)*.3*l+l*.4,l*2.1,l*.2); vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min((260.+l*420.)/max(-mv.z,.6),420.); vA=sin(l*3.1416)*.13*smoothstep(.5,2.5,-mv.z); }', fragmentShader: `varying float vA; ${GLSL} void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(uLight*.22+uHorizon*.35+uZenith*.25,smoothstep(.5,0.,r)*vA); }` }));
  steam.frustumCulled = false; steam.renderOrder = 6; scene.add(steam); spots.spring = V3(x, y + 1, z);
  return { sit: V3(x + inl.x * 1.55, y + 1.02, z + inl.z * 1.55), exit: V3(x - inl.x * 4.4, 0, z - inl.z * 4.4), yaw: yawTo(-inl.x, -inl.z) };
}

function singingMushrooms(scene, H) {
  const M = new Mesher(), cap = new THREE.LatheGeometry([[0, .32], [.2, .29], [.36, .18], [.42, .03], [.36, .0], [.1, .06], [0, .06]].map((p) => new THREE.Vector2(...p)), 22);
  M.add(new THREE.CylinderGeometry(.07, .12, .55, 12), { pos: [0, .27, 0], color: '#fff2dd' }); M.add(cap, { pos: [0, .5, 0], color: '#ffffff' });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .1 + .03 * i; M.add(ball, { pos: [Math.cos(a) * r, .81 - r * r * 1.35, Math.sin(a) * r], scale: [.042, .02, .042], color: '#fff9e8' }); }
  const cols = ['#ff7f8a', '#ffb35a', '#ffe06a', '#8fe08a', '#6fd3e8', '#8f9bff', '#d58cff', '#ff8fd0'], n = 16, list = [], a = H.w(4.9, 0, 1), b = V3(SPRING.x, 0, SPRING.z);
  for (let i = 0; i < n; i++) { const u = i / (n - 1), p = a.clone().lerp(b, u * .84), side = i % 2 ? 1 : -1, d = b.clone().sub(a).normalize(), k = side * 1.05 + Math.sin(u * 5) * 1.6; p.x += -d.z * k; p.z += d.x * k; const s = rnd(.7, 1.25); list.push({ p: [p.x, ground(p.x, p.z) - .03, p.z], ry: rnd(6), s, c: cols[i % 8], glow: 0, i }); solid('c', { x: p.x, z: p.z, r: .1 * s, y1: ground(p.x, p.z) + .8 * s, step: 0 }); }
  const m = instances(M.build(), patch(std(), { key: 'mush', frag: `vec3 mc=diffuseColor.rgb; float cap=smoothstep(.49,.56,vL.y); diffuseColor.rgb=mix(vec3(.62,.54,.42),mix(vec3(dot(mc,vec3(.33))),mc,.62)*vec3(.62,.52,.48),cap)*(.65+.6*texture2D(uNoise,vL.xz*vec2(2.1)+vL.y).g); totalEmissiveRadiance+=mc*(.02+uNight*.62)*mix(.35,1.,cap);`, bump: [1.6, .35] }), list); m.frustumCulled = false; scene.add(m); const c = new THREE.Color(); spots.mushrooms = list;
  return (dt, p, audio) => { list.forEach((e, i) => { const d = Math.hypot(e.p[0] - p.x, e.p[2] - p.z); if (d < 1.7 && !e.on) { e.on = true; e.glow = 1; audio.note(i % 10); } else if (d > 2.2) e.on = false; if (e.glow > .001 || e.dirty) { e.glow *= Math.exp(-dt * .9); e.dirty = e.glow > .001; m.setColorAt(i, c.set(e.c).multiplyScalar(1 + e.glow * 3)); m.instanceColor.needsUpdate = true; } }); };
}

function blossomTree(scene, L) {
  const y = ground(ISLE.x, ISLE.z) - .15, o = V3(ISLE.x, y, ISLE.z), M = new Mesher(), cyl = new THREE.CylinderGeometry(.64, 1, 1, 9, 1, true).translate(0, .5, 0), tips = [], bark = (v) => (v.y > .5 ? '#8a6a55' : '#7a5b49');
  const branch = (p, d, l, r, n) => {
    M.add(cyl, { matrix: new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d), V3(r, l, r)), color: bark }); const e = p.clone().addScaledVector(d, l * .97); if (n < 3) tips.push([e, n]); if (!n) return;
    const a0 = rnd(6.28); for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1 + rnd(-.3, .3); branch(e, d.clone().multiplyScalar(.75).add(V3(Math.cos(a) * .85, rnd(.05, .45), Math.sin(a) * .85)).normalize(), l * rnd(.68, .84), r * .62, n - 1); }
  };
  branch(V3(0, 0, 0), V3(.1, 1, .02).normalize(), 3, .55, 4);
  for (let i = 0; i < 7; i++) { const a = i * .9; M.add(cyl, { matrix: new THREE.Matrix4().compose(V3(Math.cos(a) * 1.2, -.12, Math.sin(a) * 1.2), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(-Math.cos(a), .7, -Math.sin(a)).normalize()), V3(.2, 1.3, .2)), color: bark }); }
  M.add(cyl, { matrix: new THREE.Matrix4().compose(V3(.1, 3, 0), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(-1, .3, .12).normalize()), V3(.24, 3.9, .24)), color: bark }); tips.push([V3(-3.6, 4.2, .4), 0], [V3(-3.3, 4.3, .75), 0], [V3(-3.3, 4.15, .0), 0], [V3(-2.2, 4.15, .5), 0]); branch(V3(-3.5, 4.1, .4), V3(-.8, .7, .5).normalize(), .8, .13, 1); branch(V3(-3.4, 4.1, .4), V3(-.7, .6, -.6).normalize(), .7, .12, 1);
  const trunk = new THREE.Mesh(M.build(), patch(std(), { key: 'bark', bump: [.8, 1.3], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); float ba=atan(rn.z,rn.x); vec4 k1=texture2D(uNoise,vec2(ba*.8,vW.y*.22)),k2=tri(vW,rn,1.4); diffuseColor.rgb*=vec3(.72,.66,.62)*(.35+.9*k1.r)*(.6+.8*k2.g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.13,.045),smoothstep(.55,.7,k2.r)*smoothstep(3.,.2,vL.y)*.6);` })); trunk.position.copy(o); trunk.castShadow = trunk.receiveShadow = true; scene.add(trunk);
  solid('c', { x: o.x, z: o.z, r: .6, y1: 99 });
  const F = new Mesher(); // a cloud of petals; opens as the island gets happier
  for (let i = 0; i < 120; i++) { const u = 1 - 2 * (i + .5) / 120, a = i * 2.39996, r = Math.sqrt(1 - u * u), n = V3(Math.cos(a) * r, u, Math.sin(a) * r), c = n.clone().multiplyScalar(rnd(.3, .8)), s = V3(-n.z + rnd(-.6, .6), rnd(-.5, .7), n.x + rnd(-.6, .6)).normalize().multiplyScalar(.075), q = V3().crossVectors(n, s).normalize().multiplyScalar(.075), N = n.clone().add(V3(0, .6, 0)).normalize(), k = pick(['#ffffff', '#ffeef4', '#ffdce8']); const hub = c.clone().addScaledVector(n, -.03), P5 = (f) => c.clone().addScaledVector(s, Math.cos(f)).addScaledVector(q, Math.sin(f)); for (let f = 0; f < 5; f++) { const b = f * 1.2566; F.tri(hub, P5(b).lerp(c, .25), P5(b + 1.08).lerp(c, .02), ['#e2a5b6', k, '#ffffff'], [.05, .05, .05], N); } }
  const puffs = tips.map(([p, n]) => ({ p: [o.x + p.x + rnd(-.2, .2), o.y + p.y + rnd(.25), o.z + p.z + rnd(-.2, .2)], ry: rnd(6.28), rx: rnd(6.28), s: rnd(.95, 1.5) * (n ? .9 : 1.1), c: pick(['#f7b9cc', '#f9c9d6', '#fbdbe2', '#f2a6bf', '#fbe9e4']) }));
  scene.add(instances(F.build(), patch(std(), { key: 'blossom', vert: 'transformed*=.72+.4*uBloom;' + SWAY, frag: 'totalEmissiveRadiance+=through(diffuseColor.rgb,vW)*.8+diffuseColor.rgb*uNight*(.10+.30*uBloom);' }), puffs));
  tips.filter(([, n]) => n === 1).slice(0, 18).forEach(([p]) => L.push({ p: [o.x + p.x, o.y + p.y - .7, o.z + p.z], s: .11, c: pick(['#ffd08a', '#ffb7c8', '#bfe8ff']) }));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3).map(() => Math.random()), 3));
  const petals = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { ...U, uO: { value: o } }, transparent: true, depthWrite: false, vertexShader: 'uniform vec3 uO; uniform float uTime,uBloom; varying float vA; varying float vR; void main(){ float l=fract(position.y+uTime*(.035+.03*position.x)), a=position.x*40.; vec3 P=uO+vec3(cos(a)*sqrt(position.z)*5.+l*3.+sin(uTime*.9+a)*.5,7.4*(1.-l),sin(a)*sqrt(position.z)*5.+cos(uTime*.7+a)*.5); vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(55./max(-mv.z,.5),22.); vR=uTime*2.+a; vA=step(position.x,.25+uBloom)*smoothstep(0.,.1,l)*smoothstep(1.,.93,l); }', fragmentShader: `varying float vA,vR; ${GLSL} void main(){ vec2 q=gl_PointCoord-.5; float c=cos(vR),s=sin(vR); q=mat2(c,-s,s,c)*q; q.x*=1.9; if(length(q)>.42||vA<.5) discard; gl_FragColor=vec4(vec3(1.,.62,.75)*(uLight*.25+uZenith*.3+uHorizon*.3+.05),1.); }` })); petals.frustumCulled = false; scene.add(petals);
  // The swing
  const piv = V3(o.x - 2.7, o.y + 3.86, o.z + .32), g = new THREE.Group(), S = new Mesher(), len = 3.1; S.add(box, { pos: [0, -len, 0], scale: [.72, .05, .3], color: '#b08a5e' }); for (const q of [-.31, .31]) S.add(rod, { pos: [q, -len / 2, 0], scale: [.014, len, .014], color: '#dcc79a' });
  const sm0 = new THREE.Mesh(S.build(), patch(std(), { key: 'swing' })); sm0.castShadow = true; g.add(sm0); g.position.copy(piv); scene.add(g); spots.swing = V3(piv.x, piv.y - len + .9, piv.z); spots.tree = V3(o.x, o.y + 1.6, o.z);
  const light = new THREE.PointLight('#ffb3c8', 0, 16, 1.5); light.position.set(o.x, o.y + 3.4, o.z); scene.add(light);
  return { g, piv, len, light, o };
}

function skyLanterns(scene) {
  const n = 26, geo = new THREE.LatheGeometry([[.16, 0], [.24, .12], [.29, .34], [.26, .5], [.14, .6], [0, .62]].map((p) => new THREE.Vector2(...p)), 16), m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'varying float vY; varying vec3 vC; void main(){ vY=position.y; vC=instanceColor; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float vY; varying vec3 vC; uniform float uTime,uNight; void main(){ float f=.9+.1*sin(uTime*9.); gl_FragColor=vec4(vC*(mix(2.2,.75,smoothstep(0.,.6,vY))*f*(.65+uNight*.75)),1.); }' }), n);
  const P = Array.from({ length: n }, () => ({ life: 0, p: V3(), a: 0 })), o = new THREE.Object3D(); let k = 0; m.frustumCulled = false; scene.add(m); for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(pick(['#ffb45e', '#ff9a62', '#ffc877', '#ff9fae'])));
  return { release(p) { const e = P[k]; k = (k + 1) % n; e.life = 1; e.p.copy(p); e.a = rnd(6.28); }, update(dt, t) { P.forEach((e, i) => { if (e.life > 0) { e.life -= dt / 110; const v = Math.min(1, (1 - e.life) * 25); e.p.y += dt * .62 * v; e.p.x += dt * (Math.sin(t * .3 + e.a) * .25 + .12); e.p.z += dt * .42 * v; } o.position.copy(e.p); o.rotation.set(Math.sin(t * .8 + e.a) * .06, e.a, Math.cos(t * .7 + e.a) * .06); o.scale.setScalar(e.life > 0 ? Math.min(1, (1 - e.life) * 90 + .2) * Math.min(1, e.life * 12) : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
}

function sandcastle(scene, save) {
  const [x, z] = at(A0 - .065, -6.2), y = ground(x, z), g = new THREE.Group(), sand = ['#e3bd84', '#d9b177', '#ecc88f'], mat = patch(std(), { key: 'castle', bump: [2.2, .5], frag: 'diffuseColor.rgb*=.62+.5*texture2D(uNoise,vW.xz*5.+vW.y*4.).g;' }), parts = [];
  const part = (f) => { const M = new Mesher(); f(M); const m = new THREE.Mesh(M.build(), mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(.0001); g.add(m); parts.push(m); };
  const tower = (M, a, b, r, h) => { M.add(new THREE.CylinderGeometry(r * .85, r, h, 16), { pos: [a, h / 2 + .1, b], color: pick(sand) }); for (let i = 0; i < 7; i++) { const q = i / 7 * 6.283; M.add(box, { pos: [a + Math.cos(q) * r * .75, h + .13, b + Math.sin(q) * r * .75], rot: [0, -q, 0], scale: [r * .3, .07, r * .42], color: sand[2] }); } };
  part((M) => M.add(new THREE.CylinderGeometry(.72, .95, .16, 28), { pos: [0, .06, 0], color: sand[1] })); part((M) => tower(M, 0, 0, .25, .55));
  for (const [a, b] of [[-.48, -.48], [.48, -.48], [.48, .48], [-.48, .48]]) part((M) => tower(M, a, b, .15, .34));
  part((M) => { for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; M.add(box, { pos: [Math.sin(q) * .48, .22, Math.cos(q) * .48], rot: [0, q, 0], scale: [.75, .2, .09], color: sand[0] }); } M.add(box, { pos: [0, .2, .53], scale: [.17, .2, .03], color: '#6b4a30' }); });
  part((M) => { M.add(rod, { pos: [0, .9, 0], scale: [.009, .5, .009], color: '#8a6843' }); M.tri(V3(0, 1.14, 0), V3(0, .96, 0), V3(.27, 1.05, 0), '#ff6f7d'); for (let i = 0; i < 8; i++) { const q = i * .785 + .4; M.add(ball, { pos: [Math.cos(q) * .8, .15, Math.sin(q) * .8], scale: [.05, .03, .05], color: pick(['#fff', '#ffc9b5', '#ffe6cf']) }); } });
  const B = new Mesher(); B.add(new THREE.CylinderGeometry(.14, .1, .24, 16, 1, true), { pos: [1.25, .12, .3], color: '#ef6a5a' }); B.add(rod, { pos: [1.25, .02, .3], scale: [.1, .02, .1], color: '#ef6a5a' }); B.add(rod, { pos: [1.5, .1, .05], rot: [0, 0, 1.1], scale: [.014, .3, .014], color: '#2f9c97' }); B.add(box, { pos: [1.35, .04, .05], rot: [0, 0, .2], scale: [.14, .015, .1], color: '#2f9c97' }); const b = new THREE.Mesh(B.build(), mat); b.castShadow = true; g.add(b);
  g.position.set(x, y - .02, z); g.rotation.y = .3; scene.add(g); let n = clamp(save.castle | 0, 0, parts.length), wall = false; spots.castle = V3(x, y + .5, z);
  return { get done() { return n >= parts.length; }, add() { save.castle = ++n; return n; }, update(dt, p) { parts.forEach((m, i) => m.scale.setScalar(lerp(m.scale.x, i < n ? 1 : .0001, 1 - Math.exp(-dt * 7)))); if (!wall && n > 1 && Math.hypot(p.x - x, p.z - z) > 1.4) { wall = true; solid('c', { x, z, r: .78, y1: y + .6, step: 0 }); } } };
}

export function buildCozy(scene, save) {
  const H = hut(scene), S = spring(scene), mush = singingMushrooms(scene, H), T = blossomTree(scene, H.L), sky = skyLanterns(scene), castle = sandcastle(scene, save);
  const bulbMat = new THREE.MeshBasicMaterial(), bulbs = instances(new THREE.SphereGeometry(1, 12, 8), bulbMat, H.L, { cast: false, receive: false }); bulbs.frustumCulled = false; scene.add(bulbs);
  // A crate of paper lanterns at the end of the jetty
  const C = new Mesher(), jx = jetty.ex - jetty.ux * .9 + jetty.uz * .75, jz = jetty.ez - jetty.uz * .9 - jetty.ux * .75; C.add(box, { pos: [0, .2, 0], scale: [.55, .4, .55], color: '#a58a68' }); for (const [a, b, c] of [[-.12, -.1, '#ffb45e'], [.13, -.08, '#ffc877'], [0, .14, '#ff9fae']]) C.add(ball, { pos: [a, .45, b], scale: [.13, .15, .13], color: c });
  const crate = new THREE.Mesh(C.build(), patch(std(), { key: 'crate' })); crate.position.set(jx, jetty.y, jz); crate.castShadow = true; scene.add(crate); solid('b', { x: jx, z: jz, hx: .28, hz: .28, y0: jetty.y, y1: jetty.y + .5, step: 0 }); spots.crate = V3(jx, jetty.y + .8, jz);

  let ang = 0, music = false; const swingPos = V3(), lie = (x) => x;
  const seat = (label, pos, r, yaw, say, exit, o = {}) => ({ label, pos, r, seat: { at: o.at || (() => pos), yaw, pitch: o.pitch ?? -.02, exit, fov: o.fov, sway: o.sway || 0 }, say });
  const bed = H.w(-.3, 1.42, -2.1), tele = H.w(-2.2, 1.38, 2.75), hx = lie(spots.lie);
  const things = [
    seat('Lie in the hammock', hx, 2.6, Math.PI - .1, 'Nowhere to be.', V3(hx.x + .9, 0, hx.z), { pitch: .06, sway: .09 }),
    seat('Lounge on the daybed', bed, 2.5, H.sea, 'The tea is still warm. The cat has saved you a place.', H.w(-.6, 0, -.55), { pitch: -.06 }),
    seat('Look through the telescope', tele, 1.5, H.sea, 'Look around. Someone may be waving, out there.', H.w(-2.2, 0, 2.4), { fov: 13, pitch: .01 }),
    seat('Soak in the hot spring', S.sit, 4.2, S.yaw, 'Exactly the right temperature.', S.exit, { sway: .012 }),
    seat('Sit on the swing', spots.swing, 2.2, Math.PI, 'Higher, if you like.', V3(T.piv.x - .1, 0, T.piv.z + 1.2), { at: () => swingPos, pitch: 0 }),
    seat('Sit by the fire', spots.log, 1.6, yawTo(spots.fire.x - spots.log.x, spots.fire.z - spots.log.z), 'It crackles. You do not have to say anything.', spots.log.clone().add(V3(-.9, 0, -.6)), { pitch: -.12 }),
    seat('Sit on the lookout', spots.bench, 2, Math.PI, 'You can see the whole island breathe.', V3(0, 0, 4), { pitch: -.1 }),
    { label: 'Pet the cat', pos: spots.cat, r: 2, seated: true, act: (x) => { x.audio.purr(); x.life.hearts(spots.cat, 7); x.say(pick(['Prrrrrr.', 'The cat approves of you.', 'She leans into your hand.', 'One paw stretches, very slowly.']), 3.5); x.find('The cat'); H.cat.userData.pet = 1; } },
    { label: () => (music ? 'Stop the music' : 'Play some music'), pos: spots.record, r: 1.9, act: (x) => { music = !music; x.audio.music(music); if (music) { x.say('An old island tune.', 3.5); x.find('The record player'); } } },
    { label: () => (castle.done ? '' : 'Build the sandcastle'), pos: spots.castle, r: 2.4, act: (x) => { const n = castle.add(); x.audio.step(false); x.life.sparkle(spots.castle, 8); x.say(['A good, solid start.', 'A tower. Naturally.', 'Another tower.', 'And another.', 'You can never have too many towers.', 'That should keep the crabs safe.', 'Walls, and a little door.', 'A flag! It is officially a castle.'][n - 1], 3); if (castle.done) { x.find('The sandcastle'); x.audio.chime(); } } },
    { label: 'Release a lantern', pos: spots.crate, r: 1.9, act: (x) => { sky.release(spots.crate.clone().add(V3(0, .3, 0))); x.audio.lantern(); x.say(pick(['Make a wish.', 'Up it goes.', 'It carries something heavy away for you.', 'Someone far away will see this one.']), 3.5); x.find('A wish, sent up'); } },
  ];
  spots.music = H.w(2.7, 1, -1.1);
  return { things, castle, T, get music() { return music; }, update(dt, t, p, audio, sitting, calm) {
    const n = U.uNight.value, dusk = clamp(1 - U.uDay.value * .85 + (U.uSun.value.y < .3 ? .35 : 0)), fl = .94 + .06 * Math.sin(t * 5.3) * Math.sin(t * 3.1);
    H.light.intensity = 13 * dusk * fl; T.light.intensity = 12 * n * (.3 + U.uBloom.value); bulbMat.color.setScalar(.9 + 1.5 * dusk);
    if (music) H.rec.rotation.y -= dt * 3; const c = H.cat, pet = c.userData.pet = (c.userData.pet || 0) * Math.exp(-dt * .5); c.scale.set(1, 1 + Math.sin(t * (1.6 + pet)) * .025 + pet * .06, 1);
    ang = lerp(ang, sitting === spots.swing && !calm ? .42 : .05, 1 - Math.exp(-dt * .5)); const a = Math.sin(t * 1.72) * ang; T.g.rotation.x = a; swingPos.set(T.piv.x, T.piv.y - Math.cos(a) * (T.len - .85), T.piv.z - Math.sin(a) * (T.len - .85));
    mush(dt, p, audio); sky.update(dt, t); castle.update(dt, p);
  } };
}
