// A small lighthouse on the south-east shore. Spiral stairs climb inside, past little windows, to an open gallery with
// a view of the whole island. At night its beam goes slowly round over the sea.
import * as THREE from 'three';
import { U, GLSL, V3, Mesher, patch, tube, ground, lumpy, clamp, lerp, sm } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';
import { wedge, beam, pol } from './slide.js';

const AT = { x: 86, z: 41.5 }, TAU = Math.PI * 2, RISE = .2, TURN = .2094, RI = 2.3;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildLighthouse(scene) {
  let g0 = 0; for (let i = 0; i < 16; i++) g0 = Math.max(g0, ground(AT.x + Math.cos(i * TAU / 16) * 3.6, AT.z + Math.sin(i * TAU / 16) * 3.6)); g0 += .06;
  const n = 51, H = n * RISE, top = g0 + H, out = Math.atan2(AT.z, AT.x), nc = 48, da = TAU / nc, door = (Math.round((out + Math.PI) / da) + .5) * da; // the door faces inland
  const ths = door + .75, thEnd = ths + (n - 1) * TURN, ro = (y) => lerp(3.05, 2.6, clamp((y - g0) / H));
  const group = new THREE.Group(); group.position.set(AT.x, 0, AT.z); scene.add(group);
  const put = (k, v, o) => solid(k, { ...o, x: AT.x + v.x, z: AT.z + v.z }), S = new Mesher(), cy = new THREE.CylinderGeometry(1, 1, 1, 40, 1), rod = new THREE.CylinderGeometry(1, 1, 1, 8);

  // ---- The wall: a grid of white cells with a door and windows left out, and stone in the thickness of the openings ----
  const nr = 24, rh = (H - .1) / nr, open = new Set(), id = (i, j) => ((i % nc + nc) % nc) + j * nc, col = (a) => Math.floor(((a % TAU) + TAU) % TAU / da);
  { const d = col(door); for (let i = -1; i <= 1; i++) for (let j = 0; j < 5; j++) open.add(id(d + i, j)); }
  const wins = []; for (const s of [9, 17, 25, 33, 41]) { const a = ths + s * TURN, c = col(a), j = Math.round((RISE * (s + 1) + 1.05) / rh); for (const i of [0, 1]) for (const k of [0, 1]) open.add(id(c + i, j + k)); wins.push([(c + 1) * da, g0 + (j + 1) * rh]); }
  const white = '#f3ede0', red = '#bf6a4c', cream = '#e8dcc4', jamb = '#cfc3ab';
  for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
    if (open.has(id(i, j))) continue; const a = i * da, b = a + da, y0 = g0 + j * rh, y1 = y0 + rh, c = j >= 9 && j < 13 || j >= 21 ? red : white, N = (q, s) => V3(Math.cos(q) * s, 0, Math.sin(q) * s);
    S.quad(pol(ro(y0), a, y0), pol(ro(y0), b, y0), pol(ro(y1), b, y1), pol(ro(y1), a, y1), c, undefined, [N(a, 1), N(b, 1), N(b, 1), N(a, 1)]);
    S.quad(pol(RI, a, y0), pol(RI, a, y1), pol(RI, b, y1), pol(RI, b, y0), cream, undefined, [N(a, -1), N(a, -1), N(b, -1), N(b, -1)]);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (j + dj < 0 || j + dj >= nr || !open.has(id(i + di, j + dj))) continue;
      if (di) { const e = di > 0 ? b : a; S.quad(pol(RI, e, y0), pol(ro(y0), e, y0), pol(ro(y1), e, y1), pol(RI, e, y1), jamb, undefined, V3(-Math.sin(e) * di, 0, Math.cos(e) * di)); }
      else { const y = dj > 0 ? y1 : y0; S.quad(pol(RI, a, y), pol(ro(y), a, y), pol(ro(y), b, y), pol(RI, b, y), jamb, undefined, V3(0, dj, 0)); } }
  }
  for (let k = 0; k < nc; k++) { // what you bump into, with a gap at the door
    const a = door + da * k, o = { hx: .34, hz: 2.65 * Math.tan(da / 2) + .01, ry: -a, y1: top - .16, step: 0 }, gap = Math.abs(wrap(a - door)) < da * 1.2; put('b', pol(2.64, a, 0), { ...o, y0: gap ? g0 + rh * 5 : g0 - 2 });
  }
  // The wooden door, standing open against the outside wall, and a lintel
  { const a = door + da * 1.5, h = pol(ro(g0) + .02, a, 0), d = V3(Math.cos(a + .75), 0, Math.sin(a + .75)); for (let k = 0; k < 6; k++) { const p = h.clone().addScaledVector(d, .09 + k * .172); S.add(new THREE.BoxGeometry(.165, rh * 5 - .1, .05), { pos: [p.x, g0 + rh * 2.5, p.z], rot: [0, -(a + .75), 0], color: k % 2 ? '#3f7f86' : '#488c93' }); } const e = h.clone().addScaledVector(d, .52); put('b', e, { hx: .5, hz: .05, y0: g0 - 1, y1: g0 + 2.1, ry: -(a + .75), step: 0 }); }
  wedge(S, 2.9, 3.16, door - .27, door + .27, g0 + rh * 5, g0 + rh * 5 + .16, '#8a8274', 4);

  // ---- Stone foot, core and stairs ----
  S.add(cy, { pos: [0, g0 - 1, 0], scale: [3.75, 2, 3.75], color: '#9d9585' }); put('c', V3(), { r: 3.72, y1: g0, step: .9 });
  S.add(new THREE.CylinderGeometry(.86, .86, H + 2.3, 28, 1), { pos: [0, g0 + (H + 2.3) / 2, 0], color: (o) => (o.y > 0 ? white : cream) }); put('c', V3(), { r: .9, y1: top + 5, step: 0 });
  const rope = [];
  for (let i = 0; i < n; i++) { const th = ths + i * TURN, y = g0 + RISE * (i + 1); wedge(S, .84, RI + .01, th - TURN * .54, th + TURN * .54, y - .11, y, i % 2 ? '#b5a88f' : '#ab9e86', 2); put('b', pol(1.55, th, 0), { hx: .72, hz: .23, y0: y - .35, y1: y, ry: -th }); if (i > 1 && i < 47) rope.push(pol(RI - .07, th, y + .95 - (i % 4 === 2 ? 0 : .035))); }
  tube(S, rope, rope.map(() => .018), rope.map(() => '#b99b6b'), rope.map(() => 0), 6);

  // ---- The gallery: a full outer ring, and an inner floor that leaves the stairwell open, long enough to keep your head clear on the way down ----
  const R1 = 3.45, hole0 = ths + 37 * TURN, hole1 = thEnd + TURN * .55, span = hole0 + TAU - hole1, slab = (r0, r1, p, q) => { const m = (p + q) / 2; wedge(S, r0, r1, p, q, top - .12, top, '#b8ae9b', 1); put('b', pol((r0 + r1) / 2, m, 0), { hx: (r1 - r0) / 2 + .02, hz: r1 * Math.sin((q - p) / 2) + .03, y0: top - .15, y1: top, ry: -m }); };
  for (let i = 0; i < 48; i++) slab(RI, R1, i * da, i * da + da); { const m = Math.round(span / da); for (let i = 0; i < m; i++) slab(.84, RI, hole1 + span * i / m, hole1 + span * (i + 1) / m); }
  S.add(new THREE.CylinderGeometry(R1 - .03, 2.62, .42, 48, 1, true), { pos: [0, top - .33, 0], color: white });
  const iron = '#3c4a4c', rail = (r, a, b, k) => { const h = [], m = []; for (let i = 0; i <= k; i++) { const q = a + (b - a) * i / k; h.push(pol(r, q, top + 1.02)); m.push(pol(r, q, top + .52)); S.add(rod, { pos: pol(r, q, top + .51).toArray(), scale: [.016, 1.02, .016], color: iron }); put('c', pol(r, q, 0), { r: .12, y0: top, y1: top + 1.05, step: 0 }); } for (const l of [h, m]) tube(S, l, l.map(() => .02), l.map(() => iron), l.map(() => 0), 6); };
  rail(R1 - .1, 0, TAU, 60); rail(RI + .05, hole0, thEnd - .55, 12);
  for (let r = 1.0; r < 2.3; r += .26) { S.add(rod, { pos: pol(r, hole0, top + .51).toArray(), scale: [.016, 1.02, .016], color: iron }); put('c', pol(r, hole0, 0), { r: .12, y0: top, y1: top + 1.05, step: 0 }); } beam(S, pol(.86, hole0, top + 1.02), pol(RI + .05, hole0, top + 1.02), .02, iron);

  // ---- The lantern, above head height so the view stays open ----
  const L = top + 2.3; S.add(cy, { pos: [0, L, 0], scale: [1.3, .1, 1.3], color: iron }); S.add(cy, { pos: [0, L + 1.55, 0], scale: [1.18, .08, 1.18], color: iron });
  for (let i = 0; i < 10; i++) S.add(rod, { pos: pol(1.04, i * TAU / 10, L + .8).toArray(), scale: [.022, 1.5, .022], color: iron });
  S.add(new THREE.SphereGeometry(1.2, 32, 10, 0, TAU, 0, Math.PI / 2), { pos: [0, L + 1.58, 0], scale: [1, .62, 1], color: red }); S.add(new THREE.SphereGeometry(.13, 14, 10), { pos: [0, L + 2.42, 0], color: iron }); S.add(rod, { pos: [0, L + 2.75, 0], scale: [.014, .7, .014], color: iron });
  const stone = `{ vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k=tri(vW,rn,.55), f=tri(vW,rn,2.3); diffuseColor.rgb*=.78+.22*k.r+.12*f.g; float st=texture2D(uNoise,vec2(atan(vL.z,vL.x)*1.7,vL.y*.05)).r; float ins=step(length(vL.xz),RIN)*step(vL.y,TOPY); diffuseColor.rgb*=mix(1.,.86,smoothstep(.5,.75,st)*step(.3,1.-abs(rn.y))*(1.-ins));
    diffuseColor.rgb*=mix(.72,1.,smoothstep(${(g0 - .1).toFixed(2)},${(g0 + 1.1).toFixed(2)},vW.y)); totalEmissiveRadiance+=ins*diffuseColor.rgb*(vec3(1.,.93,.8)*.34*uDay+vec3(1.,.72,.42)*(.05+.2*uNight)*(.6+.4*sin(vL.y*2.1))); }`.replace('RIN', (RI + .02).toFixed(2)).replace('TOPY', (top - .1).toFixed(2)); // small warm lamps on the stairs
  const tower = new THREE.Mesh(S.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'lighthouse', bump: [.5, .5], frag: stone })); tower.castShadow = tower.receiveShadow = true; group.add(tower);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.45, 40, 1, true), new THREE.MeshPhongMaterial({ color: '#bfe0e2', transparent: true, opacity: .16, shininess: 120, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false })); glass.position.y = L + .8; group.add(glass);
  // Rocks round the foot on the sea side
  const Q = new Mesher(); for (let i = 0; i < 17; i++) { const a = out + (i / 16 - .5) * 3.5, r = 4.5 + (i * 7 % 5) * .55, s = .5 + (i * 5 % 7) * .13, x = AT.x + Math.cos(a) * r, z = AT.z + Math.sin(a) * r, y = ground(x, z) + s * .12; Q.add(lumpy(5, .3, 1.2, 700 + i), { pos: [x, y, z], scale: [s * 1.15, s * .72, s], rot: [0, i * 1.9, 0], color: ['#837c70', '#776f64', '#918a7d'][i % 3] }); solid('e', { x, y, z, a: s * 1.08, b: s * .68, c: s * .95, ry: i * 1.9 }); }
  const rocks = new THREE.Mesh(Q.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'lightrock', bump: [.5, 1.2], frag: 'vec4 k=tri(vW,normalize(vNormal*mat3(viewMatrix)),.7); diffuseColor.rgb*=.55+.75*k.r; diffuseColor.rgb*=mix(.55,1.,smoothstep(.1,.7,vW.y));' })); rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

  // ---- A little table with the keeper's log, under the stairs ----
  const ta = ths - 2.0, tp = pol(1.78, ta, 0), T = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), ry = -ta;
  T.add(box, { pos: [0, .72, 0], scale: [.5, .04, .8], color: '#8f7049' }); for (const a of [-.2, .2]) for (const b of [-.34, .34]) T.add(box, { pos: [a, .35, b], scale: [.045, .7, .045], color: '#76592f' });
  for (const q of [-1, 1]) T.add(box, { pos: [-.02, .757, q * .105], rot: [q * .09, 0, 0], scale: [.29, .016, .2], color: '#f1e7cf' }); T.add(box, { pos: [-.02, .745, 0], scale: [.31, .012, .43], color: '#4a5d6b' });
  for (let i = 0; i < 8; i++) for (const q of [-1, 1]) T.add(box, { pos: [-.12 + i * .029, .768, q * .105], rot: [q * .09, 0, 0], scale: [.004, .003, .14 - (i * 3 % 4) * .02], color: '#6f7782' });
  T.add(rod, { pos: [.12, .8, .3], scale: [.05, .12, .05], color: '#c9b48c' }); T.add(rod, { pos: [.12, .91, .3], scale: [.012, .12, .012], color: '#f4efe2' });
  const table = new THREE.Mesh(T.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'keeper', frag: 'diffuseColor.rgb*=.75+.4*texture2D(uNoise,vL.xz*vec2(3.,.6)).r; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.45)*(.1+.3*uNight);' })); table.position.set(tp.x, g0, tp.z); table.rotation.y = ry; table.castShadow = table.receiveShadow = true; group.add(table); put('b', tp, { hx: .25, hz: .4, y0: g0 - 1, y1: g0 + .74, ry, step: 0 });

  // ---- Light: a lens that turns, two soft beams, and a glow that swells as a beam passes over you ----
  const lamp = V3(AT.x, L + .8, AT.z), on = { value: 0 }, turn = new THREE.Group(); turn.position.copy(lamp); scene.add(turn);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.ShaderMaterial({ uniforms: { ...U, uOn: on }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position*vec3(1.,1.35,1.),1.); }', fragmentShader: `varying vec3 vP; uniform float uOn; ${GLSL} void main(){ float r=length(vP.yz)/.42, k=.55+.45*sin(r*34.); vec3 day=(uHorizon*.5+uZenith*.4+uLight*.12)*(.45+.6*k); gl_FragColor=vec4(mix(day,vec3(1.5,1.22,.8)*(.8+.9*(1.-r)+.3*k),uOn),1.); }` })); turn.add(lens);
  const LEN = 170, cone = new THREE.CylinderGeometry(8.5, .34, LEN, 40, 24, true).translate(0, LEN / 2, 0).rotateZ(-Math.PI / 2);
  const bm = new THREE.ShaderMaterial({ uniforms: { ...U, uOn: on }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vD; varying vec3 vN,vV; void main(){ vD=position.x/' + LEN + '.; vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying float vD; varying vec3 vN,vV; uniform float uOn; ${GLSL} void main(){ vec3 v=normalize(vV); float f=abs(dot(normalize(vN),v)); float l=pow(max(1.-vD,0.),1.7)*(.35+.65*exp(-vD*7.))*smoothstep(0.,.006,vD); gl_FragColor=vec4(vec3(1.,.86,.6)*f*f*l*uOn*(.13+.12*uMistX),1.); }`.replace('uMistX', 'clamp(uRain+uCover*.4,0.,1.)') });
  for (const q of [0, 1]) { const b = new THREE.Mesh(cone, bm); b.rotation.set(0, q * Math.PI, -.022, 'YXZ'); b.renderOrder = 12; b.frustumCulled = false; turn.add(b); }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(.12, 'rgba(255,225,165,.5)'); gr.addColorStop(.4, 'rgba(255,205,130,.12)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); glow.position.copy(lamp); glow.renderOrder = 13; scene.add(glow);

  spots.lighthouse = V3(AT.x, top, AT.z); const seatA = out - .25, sp = pol(2.95, seatA, top), ep = pol(3.44, seatA, top), W = V3(AT.x + sp.x, top, AT.z + sp.z), log = V3(AT.x + tp.x, g0 + 1.2, AT.z + tp.z); let met = false, read = 0, ang = 0;
  const LOG = ['Lit the lamp at dusk. Sea calm. A turtle came by to look at me, and I looked at her. We both thought that was fine.', 'Fog this morning. Could not see the sea, so I listened to it instead. It was all there.', 'No ships today. Lit the lamp anyway. It is not only for ships.', 'Counted the stairs again. Still fifty-one. I keep hoping to be wrong; it is such a nice walk.'];
  return {
    door: [AT.x + Math.cos(door) * 4.6, AT.z + Math.sin(door) * 4.6], ths, g0, top, at: AT, get on() { return on.value; },
    things: [{ label: 'Read the keeper’s log', pos: log, r: 1.3, act: (o) => { o.note(LOG[read++ % LOG.length]); o.find('The keeper’s log'); } },
      { label: 'Sit on the edge of the gallery', pos: V3(W.x, top + .9, W.z), r: 1.1, say: 'Feet over the edge, and the whole sea in front of you.', seat: { at: () => V3(AT.x + ep.x, top + .8, AT.z + ep.z), yaw: Math.atan2(-Math.cos(seatA), -Math.sin(seatA)), pitch: -.1, exit: V3(AT.x + Math.cos(seatA) * 2.6, top, AT.z + Math.sin(seatA) * 2.6), sway: 0 } }],
    update(dt, t, P, cam, find, say) {
      const want = Math.max(sm(.25, .7, U.uNight.value), sm(.75, 1, U.uMist.value) * .4), dry = U.uUnder.value < .5; on.value += (want - on.value) * (1 - Math.exp(-dt * .6));
      ang += dt * TAU / 26; turn.rotation.y = ang; // two beams: one passes every thirteen seconds
      for (const b of turn.children) if (b !== lens) b.visible = on.value > .01 && dry;
      const dx = cam.position.x - lamp.x, dz = cam.position.z - lamp.z, d = Math.hypot(dx, dz), face = Math.abs(Math.cos(Math.atan2(-dz, dx) - ang)) ** 40; glow.visible = on.value > .01 && dry; glow.material.opacity = on.value * (.5 + .4 * face) * clamp((d - 1) / 8, .12); glow.scale.setScalar((2.4 + d * .045) * (1 + .9 * face * clamp(d / 40)));
      if (!met && Math.hypot(P.pos.x - AT.x, P.pos.z - AT.z) < 3.4 && P.pos.y > top + 1.4) { met = true; find('The lighthouse'); say('The top of the lighthouse. From here you can see all of it.', 5.5); }
    },
  };
}
