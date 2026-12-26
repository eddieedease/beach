// A sea grotto: a hollow rock with a mouth at the waterline. Daylight comes in under water and lights the cave blue
// from below; at night the water glows faintly and glowworms come out on the ceiling. Swim in, climb onto the ledge
// and listen to the drops.
import * as THREE from 'three';
import { U, GLSL, V3, GROTTO, ground, patch, lumpy, Mesher, fbm, rnd, clamp, lerp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const MOUTH = .46, ARCH = 2.1, YB = -5.6; // half the width of the mouth (radians), its height above the water, and the foot of the rock

export function buildGrotto(scene) {
  const { x: gx, z: gz, a } = GROTTO, NT = 120, NV = 92;
  // One wall, seen from outside (0) and from inside (1). The mouth narrows to an arch above the water
  const spot = (i, j, inn) => {
    const v = j / NV, dome = clamp((v - .42) / .58), low = clamp(v / .42), psi = dome * Math.PI / 2;
    const R = inn ? 5.9 : 7.7, top = inn ? 3.9 : 5.5, y0 = low < 1 ? lerp(YB, 0, low) : top * Math.sin(psi);
    const open = y0 < ARCH ? MOUTH * Math.sqrt(1 - Math.max(0, y0 / ARCH) ** 2) * (1 + .25 * clamp(-y0 / 3)) : 0, th = open + i / NT * (6.2832 - 2 * open);
    let r = R * (dome ? Math.cos(psi) ** (inn ? .75 : .62) : 1 + (inn ? .02 : .10) * (1 - low) - (inn ? 0 : .05 * Math.exp(-(((y0 + .1) / .5) ** 2)))); // undercut where the sea licks the rock
    const c = Math.cos(th + a), s = Math.sin(th + a), k = r / R, cx = c * Math.min(1, k), cz = s * Math.min(1, k); // measured across the rock, so nothing pinches at the top
    const n = fbm(cx * 2.6 + y0 * .23 + 9, cz * 2.6 + y0 * .42 + (inn ? 30 : 0), 4) - .5, n2 = fbm(cx * 7 - y0 * .5 + 3, cz * 7 + y0 * 1.3 + (inn ? 50 : 0), 3) - .5;
    r += (n * (inn ? 1.5 : 3.1) + n2 * (inn ? .6 : 1.0)) * Math.min(1, k * 1.6); return V3(gx + c * r, y0 + (n * 1.2 + n2 * .5) * dome * (inn ? .8 : 1.4), gz + s * r);
  };
  const shell = (inn) => {
    const pos = [], idx = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NT; i++) pos.push(...spot(i, j, inn));
    for (let j = 0; j < NV; j++) for (let i = 0; i < NT; i++) { const A = j * (NT + 1) + i, B = A + NT + 1; inn ? idx.push(A, A + 1, B, B, A + 1, B + 1) : idx.push(A, B, A + 1, B, B + 1, A + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // The thickness of the rock, seen in the mouth
  const rim = () => { const pos = [], idx = []; let o = 0; for (const i of [0, NT]) { for (let j = 0; j <= NV; j++) for (let k = 0; k <= 4; k++) { const p = spot(i, j, 0).lerp(spot(i, j, 1), k / 4), y = p.y; p.y = y; pos.push(...p); } for (let j = 0; j < NV; j++) for (let k = 0; k < 4; k++) { const A = o + j * 5 + k, B = A + 5; idx.push(A, A + 1, B, B, A + 1, B + 1); } o += (NV + 1) * 5; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const rock = `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k1=tri(vW,rn,.16), k2=tri(vW,rn,.9); float strata=texture2D(uNoise,vec2(vW.y*.55+k1.r*.5,.3)).r;
      diffuseColor.rgb*=(.45+.55*k1.r+.45*k2.g)*(.75+.5*strata); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.05,.035),smoothstep(.75,.1,vW.y+(k2.r-.5)*.9)*.8); /* dark, wet foot */`;
  const outer = new THREE.Mesh(shell(false), patch(new THREE.MeshLambertMaterial({ color: '#8d8574', side: THREE.DoubleSide }), { key: 'grottoOut', bump: [.35, 1.3], frag: rock + ` diffuseColor.rgb=mix(diffuseColor.rgb,grassCol(vW.xz*3.)*.9,smoothstep(.55,.85,rn.y+(k2.r-.5)*.7)*smoothstep(2.6,3.8,vW.y)); /* green where rain can rest */` }));
  const glow = `{ float up=max(vW.y,0.), c=caustic(vW.xz*.55+vW.y*vec2(.45,.3)); vec3 blue=vec3(.012,.23,.42)*(.35+1.1*c)*exp(-up*.42)*(.12+.88*uDay)+vec3(.0,.10,.13)*uNight*exp(-up*.9)*(.5+c); blue*=mix(1.,.30+.35*exp(vW.y*.5),smoothstep(.0,-.5,vW.y)); totalEmissiveRadiance+=blue*(.55+.7*k1.r); }`;
  const inMat = patch(new THREE.MeshLambertMaterial({ color: '#6f7378', side: THREE.DoubleSide }), { key: 'grottoIn', bump: [.5, 1.4], frag: rock + ' diffuseColor.rgb*=mix(1.3,.2,smoothstep(-.6,.1,vW.y));' + glow });
  const inner = new THREE.Mesh(shell(true), inMat), edge = new THREE.Mesh(rim(), patch(new THREE.MeshLambertMaterial({ color: '#7d776a', side: THREE.DoubleSide }), { key: 'grottoRim', bump: [.4, 1.3], frag: rock + ' diffuseColor.rgb*=mix(1.6,.7,smoothstep(-.6,.1,vW.y));' }));
  // The ledge at the back, and a few boulders at its foot and round the mouth
  const L = new Mesher(), W = (out, side, y) => [gx + Math.cos(a) * out - Math.sin(a) * side, y, gz + Math.sin(a) * out + Math.cos(a) * side];
  L.add(lumpy(4, .32, 1.7, 210), { pos: W(-4.6, .2, -.5), scale: [2.0, 1.0, 2.0], color: '#fff' }); L.add(lumpy(3, .4, 1.6, 211), { pos: W(-3.9, 2.4, -1.4), scale: [1.3, 1.5, 1.2], color: '#fff' }); L.add(lumpy(3, .4, 1.6, 212), { pos: W(-3.6, -2.6, -2), scale: [1.4, 1.7, 1.2], color: '#fff' });
  const ledge = new THREE.Mesh(L.build(), inMat); const O = new Mesher();
  for (const [o, s, y, r] of [[8.6, 5.6, -1.6, 1.7], [9.4, -5.2, -2.2, 1.9], [6.6, 7.4, -.6, 1.6], [-7.6, 4.5, -.9, 2.1], [-6, -7, -1, 1.9]]) O.add(lumpy(4, .4, 1.5, 220 + Math.round(o * 3)), { pos: W(o, s, y), scale: [r, r * .95, r], color: '#8d8574' });
  const round = new THREE.Mesh(O.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'grottoRock', bump: [.35, 1.3], frag: rock }));
  for (const m of [outer, inner, edge, ledge, round]) { m.receiveShadow = m !== inner && m !== ledge; scene.add(m); } outer.castShadow = round.castShadow = true;
  for (let i = 0; i < 26; i++) { const q = MOUTH * 1.28 + .13 + i / 25 * (6.2832 - 2 * (MOUTH * 1.28 + .13)), c = Math.cos(q + a), s = Math.sin(q + a); solid('c', { x: gx + c * 6.9, z: gz + s * 6.9, r: 1.0, y0: -7, y1: 4.5, step: 0 }); }
  for (const [o, s, y, r] of [[8.6, 5.6, -1.6, 1.7], [9.4, -5.2, -2.2, 1.9], [6.6, 7.4, -.6, 1.6], [-7.6, 4.5, -.9, 2.1], [-6, -7, -1, 1.9]]) { const p = W(o, s, y); solid('e', { x: p[0], y, z: p[2], a: r, b: r * .95, c: r, step: 0 }); }
  { const p = W(-4.6, .2, -.5); solid('e', { x: p[0], y: -.5, z: p[2], a: 1.9, b: .95, c: 1.9, step: .4 }); }

  // ---- The lit water: the sea's own waves, glowing blue from the light that comes in underneath ----
  const pg = new THREE.CircleGeometry(6.6, 72).rotateX(-Math.PI / 2), ring = new THREE.RingGeometry(0, 6.6, 72, 18).rotateX(-Math.PI / 2); pg.dispose();
  const water = new THREE.Mesh(ring, new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: V3(gx, 0, gz) }, uDir: { value: V3(Math.cos(a), 0, Math.sin(a)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; ${GLSL} void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; w.y=waveH(w.xz,hmap(w.xz))+.035; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform vec3 uC,uDir; varying vec3 vW; ${GLSL} void main(){ vec2 q=vW.xz-uC.xz; float r=length(q), o=dot(q,uDir.xz); vec3 v=normalize(cameraPosition-vW);
      vec2 n=(texture2D(uNoise,vW.xz*.16+uTime*vec2(.012,.008)).ba+texture2D(uNoise,vW.xz*.37-uTime*vec2(.01,.017)).ba-1.); float fr=pow(1.-abs(v.y),3.);
      float c=caustic(vW.xz*.5+n*.5), mouth=smoothstep(-5.,6.,o); vec3 deep=mix(vec3(.004,.12,.26),vec3(.02,.42,.62),mouth*.75+.25*c)*(.62+.5*c); vec3 night=vec3(.0,.09,.12)*(.5+.8*c);
      vec3 col=deep*(.08+.92*uDay)*(.75+.35*uLight.g)+night*uNight; col+=vec3(.5,.8,1.)*fr*mouth*.22*(.5+n.x*2.)*uDay;
      float al=(uUnder>.5?.35:.84)*smoothstep(6.6,5.2,o); gl_FragColor=vec4(col,al); }` }));
  water.position.set(gx, 0, gz); water.renderOrder = 5.6; water.frustumCulled = false; scene.add(water);

  // ---- Glowworms on the ceiling, only at night ----
  const n = 230, worms = new THREE.InstancedMesh(new THREE.SphereGeometry(.013, 6, 5), new THREE.MeshBasicMaterial({ color: '#000' }), n), m4 = new THREE.Matrix4(), mid = V3(gx, .5, gz);
  for (let i = 0; i < n; i++) { const p = spot(rnd(NT), NV * (.60 + .4 * Math.sqrt(rnd())), 1), s = rnd(.6, 1.5); p.lerp(mid, .018); m4.makeScale(s, s * 1.6, s).setPosition(p); worms.setMatrixAt(i, m4); }
  worms.computeBoundingSphere(); scene.add(worms); const wc = new THREE.Color('#5fe0ff');

  const seat = V3(...W(-3.7, .2, .5)), eye = V3(...W(-4.0, .2, 1.45)); spots.grotto = V3(gx, 0, gz);
  let drip = 3, inT = 0, met = false, nightT = 0, lit = false;
  const inside = (p) => Math.hypot(p.x - gx, p.z - gz) < 5.7 && p.y < 4.5;
  return {
    inside,
    things: [{ label: 'Climb onto the ledge', pos: seat, r: 2.6, wet: true, say: 'Sit with your feet in the blue. Nobody can find you here.', seat: { at: () => eye, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), pitch: -.1, exit: V3(...W(-1.4, .2, -1)), sway: 0 } }],
    update(dt, t, P, audio, find, say) {
      const d = Math.hypot(P.pos.x - gx, P.pos.z - gz); water.visible = d < 60; worms.visible = d < 45 && U.uNight.value > .05; if (d > 60) return;
      worms.material.color.copy(wc).multiplyScalar(U.uNight.value * (.75 + .1 * Math.sin(t * .6)));
      const here = inside(P.pos); inT = here ? inT + dt : 0;
      if (here && U.uUnder.value < .5 && (drip -= dt) < 0) { drip = 1.4 + Math.random() * 4; audio.drip(Math.floor(Math.random() * 6)); }
      if (inT > 1.5 && !met) { met = true; find('The sea grotto'); say('A hidden grotto. The light comes in under the water, and turns everything blue.', 6); }
      nightT = here && U.uNight.value > .8 && U.uUnder.value < .5 ? nightT + dt : 0; if (nightT > 4 && !lit) { lit = true; find('Glowworms'); say('Glowworms on the ceiling, like a small sky of their own.', 6); }
    },
  };
}
