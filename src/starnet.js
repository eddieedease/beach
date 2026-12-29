// The stargazing net: ropes knotted between four driftwood posts on the west beach, under open sky. Lie down at night and
// the stars slowly join up into shapes, one at a time. By day there are clouds to watch instead.
import * as THREE from 'three';
import { A0, U, V3, Mesher, patch, clamp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';
import { limb, sculpt } from './models.js';
import { placeOnSand } from './place.js';

// Island constellations: points (x right, y up), and which to join, in the order they are drawn
const SHAPES = [
  { name: 'The Turtle. She swims round the sky once a year.', p: [[0, .55], [.42, .3], [.45, -.2], [0, -.5], [-.42, -.2], [-.4, .3], [.05, .95], [.95, .55], [.8, -.62], [-.78, -.6], [-.95, .6]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [1, 7], [2, 8], [4, 9], [5, 10]] },
  { name: 'The Little Boat. Always on its way home.', p: [[-.9, -.3], [-.55, -.7], [.5, -.72], [.95, -.25], [0, -.28], [.02, .95], [.72, -.08], [-.5, -.05]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 4], [5, 7], [7, 4]] },
  { name: 'The Whale. Those bright ones are her tail.', p: [[-1, -.1], [-.75, .32], [-.2, .45], [.35, .2], [.75, -.05], [1.05, .45], [1.2, .02], [.3, -.3], [-.4, -.42], [-.65, -.02]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [4, 7], [7, 8], [8, 0], [0, 9]] },
  { name: 'The Palm. It points to where the breeze comes from.', p: [[-.2, -1], [-.1, -.4], [.1, .2], [.75, .55], [1, .1], [.3, .85], [-.3, .8], [-.6, .5], [-.8, .05]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [2, 6], [2, 7], [7, 8]] },
  { name: 'The Heron. She has been standing there for ages.', p: [[-.75, .1], [-.2, .2], [.25, -.05], [.2, .45], [.42, .75], [.3, .98], [.85, .9], [0, -.5], [.05, -1], [-.15, -.98]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 2], [2, 7], [7, 8], [7, 9]] },
  { name: 'The Sleeping Cat. Do not wake her.', p: [[-.85, -.4], [-.75, .15], [-.2, .4], [.3, .2], [.42, .55], [.6, .3], [.8, .52], [.88, .08], [.6, -.3], [.1, -.5], [-.4, -.62], [.35, -.68]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [0, 10], [10, 11]] },
];
const DRAW = 11, HOLD = 9, FADE = 3.5, FAR = 900, SIZE = .27;

export function buildStarNet(scene) {
  const S = placeOnSand(A0 + 1.47, -12, 5), M = new Mesher(), H = 1.5, rope = '#d8c8a2';
  const y = (x, z) => { const u = Math.max(Math.abs(x), Math.abs(z)) / H, c = (Math.abs(x) * Math.abs(z)) / H / H; return .5 + .36 * u * u + .2 * c; };
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = a * (H + .22), pz = b * (H + .22); limb(M, [[px - a * .06, -.6, pz - b * .06], [px, .5, pz], [px + a * .07, 1.32, pz + b * .07]], .075, .052, '#b5aa98', 10); limb(M, [[a * H, y(H, H), b * H], [px, 1.09, pz]], .016, .016, rope, 6); for (let i = 0; i < 4; i++) M.add(new THREE.TorusGeometry(.068, .012, 5, 14), { pos: [px + a * .045, 1.05 + i * .024, pz + b * .045], rot: [Math.PI / 2, 0, 0], color: rope }); solid('c', { x: S.w(px, pz)[0], z: S.w(px, pz)[1], r: .09, y0: S.y - 1, y1: S.y + 1.3, step: 0 }); }
  // The net: ropes both ways, thicker round the edge, a knot where they cross
  const n = 15; for (let i = 0; i < n; i++) { const q = (i / (n - 1) * 2 - 1) * H, r = i === 0 || i === n - 1 ? .017 : .0075, A = [], B = []; for (let k = 0; k <= 14; k++) { const u = (k / 14 * 2 - 1) * H; A.push([q, y(q, u), u]); B.push([u, y(u, q), q]); } limb(M, A, r, r, rope, 5); limb(M, B, r, r, rope, 5); }
  M.add(sculpt(8, (v) => V3(Math.sign(v.x) * Math.abs(v.x) ** .6 * .3, v.y * .085, Math.sign(v.z) * Math.abs(v.z) ** .6 * .17)), { pos: [0, .64, -.78], rot: [.22, 0, 0], color: (o) => (Math.sin(o.x * 16) > .35 ? '#e9dfc8' : '#3f7f8f') }); // a cushion for your head
  const mesh = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'starnet', bump: [1.3, .5], frag: 'diffuseColor.rgb*=.7+.5*tri(vL,normalize(vNormal*mat3(viewMatrix)),1.3).r;' })); mesh.position.set(S.x, S.y, S.z); mesh.rotation.y = S.ry; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  solid('b', { x: S.x, z: S.z, hx: H, hz: H, y0: S.y - 1, y1: S.y + .85, ry: S.ry, step: 0 });

  // ---- The shapes, far out on the sky: a soft star at every point, thin lines that grow from one to the next ----
  const uP = { value: 0 }, uA = { value: 0 }, sky = new THREE.Group(); sky.visible = false; scene.add(sky);
  const lineMat = new THREE.ShaderMaterial({ uniforms: { uP, uA }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aT; varying vec2 vT; void main(){ vT=aT; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uP,uA; varying vec2 vT; void main(){ float a=smoothstep(uP,uP-.02,vT.x)*(1.-vT.y*vT.y)*uA; gl_FragColor=vec4(vec3(.42,.55,.8)*a*.55,1.); }' });
  const starMat = new THREE.ShaderMaterial({ uniforms: { uP, uA, uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 aT; uniform float uP,uA,uTime; varying float vA; void main(){ float on=smoothstep(aT.x-.03,aT.x+.03,uP); vA=uA*(.25+.75*on)*(.88+.12*sin(uTime*1.7+aT.y*40.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(9.+7.*aT.y)*(.7+.3*on)*projectionMatrix[1][1]/1.48; }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord*2.-1.); float m=smoothstep(.42,.0,r)+.22*smoothstep(1.,0.,r); gl_FragColor=vec4(vec3(.95,1.,1.15)*m*vA,1.); }' });
  const figs = SHAPES.map((s, i) => {
    const az = S.yaw + [0, .3, -.28, .12, -.12, .22][i], el = [1.0, .92, 1.05, .95, 1.08, .9][i], c = V3(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), r = c.clone().cross(V3(0, 1, 0)).normalize(), u = r.clone().cross(c), Q = s.p.map(([x, v]) => c.clone().addScaledVector(r, x * SIZE).addScaledVector(u, v * SIZE).normalize().multiplyScalar(FAR));
    const pos = [], aT = [], first = s.p.map(() => 1), E = s.e.length; s.e.forEach(([a, b], k) => { const t0 = k / E, t1 = (k + 1) / E; first[a] = Math.min(first[a], t0); first[b] = Math.min(first[b], t1); const d = Q[b].clone().sub(Q[a]).normalize(), A = Q[a].clone().addScaledVector(d, 11), B = Q[b].clone().addScaledVector(d, -11), w = d.clone().cross(A).normalize().multiplyScalar(1.6); for (const [p, q, tt] of [[A, -1, t0], [B, -1, t1], [B, 1, t1], [A, -1, t0], [B, 1, t1], [A, 1, t0]]) { pos.push(p.x + w.x * q, p.y + w.y * q, p.z + w.z * q); aT.push(tt, q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2)); const h = new THREE.BufferGeometry().setFromPoints(Q); h.setAttribute('aT', new THREE.Float32BufferAttribute(first.flatMap((f, k) => [f, (k * .618) % 1]), 2));
    const o = new THREE.Group(); for (const m of [new THREE.Mesh(g, lineMat), new THREE.Points(h, starMat)]) { m.frustumCulled = false; m.renderOrder = 1; o.add(m); } o.visible = false; sky.add(o); return o;
  });

  const spot = V3(S.x, S.y + 1.1, S.z), head = S.w(0, -.7), eye = V3(head[0], S.y + .84, head[1]), at = V3(), ex = S.w(0, H + .75), exit = V3(ex[0], S.y, ex[1]); spots.starnet = spot;
  let T = -2, k = 0, on = 0, named = false, met = false, wait = 0;
  return {
    at: S, figs, get shape() { return k; }, set T(v) { T = v; },
    things: [{ label: 'Lie down and look up', pos: spot, r: 2.7, get say() { return U.uNight.value > .6 ? 'Give your eyes a moment.' : 'Clouds, for now. At night this is where you see the stars; T moves the day along.'; }, seat: { at: () => at.copy(eye), yaw: S.yaw, pitch: .98, exit, sway: .02 } }],
    update(dt, t, P, cam, audio, find, say) {
      const lying = P.seat?.key === spot && P.sit > .9, dark = clamp((U.uNight.value - .6) / .3); on = clamp(on + (lying && dark > .3 ? dt / 2.5 : -dt / 1.5)); if (!met && lying) { met = true; find('The stargazing net'); }
      sky.visible = on > 0 && dark > 0 && U.uUnder.value < .5; if (!sky.visible) { T = -2; return; }
      sky.position.copy(cam.position); if (U.uCover.value > .8) { if ((wait -= dt) < 0) { wait = 40; say('The stars are behind the clouds tonight. R changes the weather.', 5); } }
      T += dt; if (T > DRAW + HOLD + FADE) { T = -1; k = (k + 1) % SHAPES.length; named = false; }
      figs.forEach((f, i) => { f.visible = i === k; }); uP.value = clamp(T / DRAW) * 1.04; uA.value = on * dark * clamp((T + 1) / 2) * clamp((DRAW + HOLD + FADE - T) / FADE) * clamp(1.25 - U.uCover.value);
      if (!named && T > DRAW) { named = true; say(SHAPES[k].name, 6.5); audio.note(k + 2); find('Shapes in the stars'); }
    },
  };
}
