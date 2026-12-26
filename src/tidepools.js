// Tide pools on a shelf of dark rock at the waterline. Walk up and the pools go quiet: anemones fold in, the hermit crab
// pulls into its shell, the little fish dart under the rim. Kneel by the big pool and keep still, and it all comes back.
import * as THREE from 'three';
import { A0, U, GLSL, V3, at, ground, patch, lumpy, Mesher, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';
import { fishGeo } from './reef.js';
import { turbanGeo, crabGeo, starGeo } from './models.js';

export const POOLS = (() => { const a = A0 + 1.85, [x, z] = at(a, -1); return { a, x, z }; })();
const LIST = [[0, 0, 1.15], [2.4, -.9, .75], [-2.3, -.6, .85], [1, 2.1, .6], [-1.2, 2.3, .55]]; // along the shore, up the beach, radius

export function buildTidePools(scene) {
  const out = V3(Math.cos(POOLS.a), 0, Math.sin(POOLS.a)), side = V3(-out.z, 0, out.x);
  const W = (u, v) => V3(POOLS.x, 0, POOLS.z).addScaledVector(side, u).addScaledVector(out, -v);
  const rock = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'poolrock', bump: [.35, 1.4, 1],
    frag: `vec4 k=tri(vW*1.7,normalize(vNormal*mat3(viewMatrix)),.9); diffuseColor.rgb*=.7+.5*k.r;
      float wet=smoothstep(.55,.25,vW.y); diffuseColor.rgb*=1.-.35*wet; /* darker where the sea keeps it wet */
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.32,.12),smoothstep(.62,.7,k.g)*wet*.8); /* a little green weed low down */`,
  });
  // ---- The rock shelf: low, rounded volcanic boulders, thickest round the pools ----
  const R = new Mesher(), geos = [0, 1, 2, 3].map((k) => lumpy(3, .45, 1.8, 70 + k * 5)), cols = ['#3d3a37', '#4a4541', '#35322f', '#524b44'];
  const pools = LIST.map(([u, v, r], i) => { const c = W(u, v); let g = -9; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, d = (k % 3 + 1) / 3 * (r + .2); g = Math.max(g, ground(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d)); } /* level with the highest sand under it */ return { c, r, g, top: Math.max(g, -.1) + .38, i }; });
  for (const p of pools) {
    const n = Math.round(p.r * 17);
    for (let k = 0; k < n; k++) { const a = k / n * 6.283 + rnd(-.1, .1), d = p.r + rnd(.08, .22), s = rnd(.17, .3) * (.75 + p.r * .25);
      R.add(geos[k % 4], { pos: [p.c.x + Math.cos(a) * d, p.top - s * .55, p.c.z + Math.sin(a) * d], scale: [s * 1.3, s, s * 1.1], rot: [rnd(-.3, .3), rnd(6.3), rnd(-.3, .3)], color: cols[k % 4] });
      if (k % 2) { const a2 = a + rnd(-.2, .2), d2 = d + rnd(.25, .5), s2 = s * rnd(.6, .9); R.add(geos[(k + 1) % 4], { pos: [p.c.x + Math.cos(a2) * d2, p.top - s2 * .9, p.c.z + Math.sin(a2) * d2], scale: [s2 * 1.4, s2, s2 * 1.2], rot: [rnd(-.3, .3), rnd(6.3), 0], color: cols[(k + 2) % 4] }); } }
  }
  for (let k = 0; k < 130; k++) { const u = rnd(-5.5, 5.5), v = rnd(-2.5, 3.8), c = W(u, v); if (pools.some((p) => c.distanceTo(p.c) < p.r + .1)) continue;
    const g = ground(c.x, c.z), s = rnd(.12, .45); R.add(geos[k % 4], { pos: [c.x, g + s * .05, c.z], scale: [s * 1.4, s * .7, s * 1.2], rot: [0, rnd(6.3), 0], color: cols[k % 4] }); }
  const shelf = new THREE.Mesh(R.build(), rock); shelf.castShadow = shelf.receiveShadow = true; scene.add(shelf);

  // ---- Each pool: a rock basin with a sandy pink floor and clear still water ----
  const floorMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'poolfloor', frag: 'vec4 n=texture2D(uNoise,vW.xz*.9); diffuseColor.rgb*=.75+.4*n.r; diffuseColor.rgb*=.9+caustic(vW.xz*2.3)*.9*uDay; /* sunlight dancing on the floor */',
  });
  const wallMat = rock;
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `varying vec3 vW; ${GLSL}
      void main(){ vec3 v=normalize(cameraPosition-vW); vec4 n=texture2D(uNoise,vW.xz*.6+uTime*vec2(.012,.008)), m=texture2D(uNoise,vW.xz*.9-uTime*vec2(.01,.015));
        vec3 N=normalize(vec3((n.r+m.g-1.)*.08,1.,(n.g+m.r-1.)*.08)); float fr=.03+.97*pow(1.-max(dot(N,v),0.),5.);
        vec3 sky=mix(uHorizon,uZenith,clamp(reflect(-v,N).y*1.5,0.,1.)); float glint=pow(max(dot(reflect(-v,N),normalize(uSun)),0.),300.)*uDay*4.;
        gl_FragColor=vec4(mix(vec3(.08,.2,.2),sky,fr)+glint,clamp(.1+fr*.9+glint,0.,1.)); }`,
  });
  for (const p of pools) {
    const depth = p.top - .06 - (p.g + .02);
    const fl = new Mesher().add(new THREE.CircleGeometry(p.r + .15, 28).rotateX(-Math.PI / 2), { color: (o) => (Math.hypot(o.x, o.z) > p.r * .7 ? '#9a6a66' : '#b8a184') }).build();
    const floor = new THREE.Mesh(fl, floorMat); floor.position.set(p.c.x, p.g + .02, p.c.z); floor.receiveShadow = true;
    const wall = new THREE.Mesh(new Mesher().add(new THREE.CylinderGeometry(p.r + .12, p.r * .85, depth + .1, 24, 1, true), { color: '#3a3532' }).build(), wallMat); wall.material.side = THREE.DoubleSide;
    wall.position.set(p.c.x, p.g + .02 + depth / 2, p.c.z);
    const water = new THREE.Mesh(new THREE.CircleGeometry(p.r + .14, 32).rotateX(-Math.PI / 2), waterMat); water.position.set(p.c.x, p.top - .06, p.c.z); water.renderOrder = 5.6;
    scene.add(floor, wall, water); p.floor = p.g + .02; p.water = p.top - .06;
  }

  // ---- Who lives here ----
  const life = new THREE.Group(); scene.add(life);
  const starCols = [['#e8662c', '#ffd2a0'], ['#7a4fc0', '#d9c2ff'], ['#2f6fd0', '#bfe0ff'], ['#d84a5a', '#ffd0d0']], stars = starCols.map(([a, b]) => starGeo(a, b)), vc = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const fishMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'poolfish', vert: 'float tl=smoothstep(.35,-.75,position.x); transformed.z+=sin(uTime*11.+ph+position.x*4.5)*tl*.12;' });
  const goby = fishGeo({ S: 10, R: 8, H: .2, W: .16, nose: .7, dorsal: .45, fork: 0, tail: '#c9b48a', fin: '#d8c7a0', paint: (u, v) => (Math.sin(u * 30) > .5 && v > -.3 ? '#6e5a3c' : v < -.4 ? '#efe6d2' : '#b59a6e') }), blenny = fishGeo({ S: 10, R: 8, H: .16, W: .14, nose: .75, dorsal: .3, fork: 0, tail: '#8fb0b8', fin: '#7fa0a8', paint: (u, v) => (v < -.3 ? '#e8eef0' : Math.sin(u * 22 + v * 4) > .6 ? '#3e5a66' : '#8aa8b2') });
  const shellG = turbanGeo(), crabG = crabGeo(), hermitShell = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), hermitBody = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#ff9a7a' });
  const lam = (c, e = '#000') => new THREE.MeshLambertMaterial({ color: c, emissive: e });
  const anemones = [], crabs = [], fish = [];
  const tent = (() => { const M = new Mesher(), c = new THREE.CylinderGeometry(.0025, .0055, .08, 5).translate(0, .04, 0), tipG = new THREE.SphereGeometry(.004, 5, 4);
    for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283 * 2.618, r = .015 + (k / 44) * .038; M.add(c, { pos: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [Math.sin(a) * (.4 + r * 10), 0, -Math.cos(a) * (.4 + r * 10)], color: '#ffffff' }); }
    return M.build(); })();
  for (const p of pools) {
    const inside = (m = .15) => { const a = rnd(6.283), d = Math.sqrt(rnd()) * (p.r - m); return V3(p.c.x + Math.cos(a) * d, p.floor, p.c.z + Math.sin(a) * d); };
    for (let k = 0; k < (p.i ? 1 : 2); k++) { const m = new THREE.Mesh(stars[(p.i + k) % 4], vc); m.position.copy(inside(.25)); m.rotation.y = rnd(6.3); m.scale.setScalar(rnd(.08, .12)); life.add(m); }
    for (let k = 0; k < Math.round(p.r * 4); k++) { // anemones cling to the rim, where the rock meets the floor
      const a = rnd(6.283), d = p.r * rnd(.75, .92), g = new THREE.Group(), col = ['#4fb08a', '#d5577a', '#e8a04a', '#8fd06a'][k % 4];
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .05, 10).translate(0, .025, 0), lam(col)); const t = new THREE.Mesh(tent, lam(col, '#101010')); t.position.y = .05;
      g.add(stem, t); g.position.set(p.c.x + Math.cos(a) * d, p.floor, p.c.z + Math.sin(a) * d); g.scale.setScalar(rnd(.8, 1.4)); life.add(g); anemones.push({ g, t, open: 1, ph: rnd(6) });
    }
    if (p.i < 3) { // a hermit crab in a borrowed spiral shell, legs and claws out of the opening
      const g = new THREE.Group(), sh = new THREE.Mesh(shellG, hermitShell), body = new THREE.Mesh(crabG, hermitBody), legs = new THREE.Group();
      sh.scale.setScalar(.1); sh.rotation.y = Math.PI; sh.position.set(-.005, 0, 0); body.scale.setScalar(.36); body.rotation.y = Math.PI / 2; body.position.set(.03, -.012, 0);
      g.add(sh, body, legs); g.position.copy(inside(.3)); life.add(g); crabs.push({ g, body, legs, p, to: inside(.3), out: 1, ry: rnd(6.3) });
    }
    for (let k = 0; k < 3 + p.i % 3; k++) { const m = new THREE.Group(), fm = new THREE.Mesh(k % 2 ? blenny : goby, fishMat); fm.rotation.y = -Math.PI / 2; fm.scale.setScalar(rnd(.055, .075)); m.add(fm); const s = inside(.2); s.y = lerp(p.floor, p.water, rnd(.3, .7)); m.position.copy(s); life.add(m); fish.push({ m, p, to: s.clone(), wait: rnd(3), home: s.clone() }); }
  }
  // An urchin or two in the shady side of the big pool
  for (let k = 0; k < 2; k++) { const p = pools[0], u = new THREE.Mesh(new THREE.IcosahedronGeometry(.05, 1), lam('#2a1a2e')), M = new Mesher(), sp = new THREE.CylinderGeometry(.002, .004, .14, 3);
    for (let j = 0; j < 40; j++) { const d = V3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d), e = new THREE.Euler().setFromQuaternion(q); M.add(sp, { pos: [d.x * .05, d.y * .05, d.z * .05], rot: [e.x, e.y, e.z], color: '#1a1020' }); }
    const s = new THREE.Mesh(M.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); const a = 2 + k * .5; u.add(s); u.position.set(p.c.x + Math.cos(a) * p.r * .8, p.floor + .02, p.c.z + Math.sin(a) * p.r * .8); life.add(u); }

  const big = pools[0], eye = V3().copy(big.c).addScaledVector(out, -(big.r + .55)).setY(big.top + .75), look = big.c.clone().setY(big.floor);
  spots.tidepool = big.c.clone().setY(big.top);
  let calm = 0, lastYaw = 0, met = false;
  const things = [{
    label: 'Kneel and look into the pool', pos: spots.tidepool, r: 2.4,
    say: 'Keep still for a while. Things come back out when the pool feels quiet again.',
    seat: { at: () => eye, yaw: Math.atan2(-(look.x - eye.x), -(look.z - eye.z)), pitch: Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z)) + .1, exit: big.c.clone().addScaledVector(out, -(big.r + 1.2)).setY(big.g), sway: 0 },
  }];
  return {
    things, pools,
    get calm() { return calm; },
    update(dt, t, P, find, say) {
      const d0 = Math.hypot(P.pos.x - POOLS.x, P.pos.z - POOLS.z); life.visible = d0 < 40; if (!life.visible) { calm = 20; return; }
      const sp = P.seat ? 0 : P.vel.length(), look = Math.abs(Math.atan2(Math.sin(P.yaw - lastYaw), Math.cos(P.yaw - lastYaw))) / Math.max(dt, 1e-3); lastYaw = P.yaw;
      const close = d0 < 7, startle = close && (sp > 1.6 || look > 3);
      calm = startle ? 0 : close ? calm + dt * (sp < .3 ? 1 : .25) : Math.min(calm + dt, 20);
      for (const a of anemones) { a.open = clamp(a.open + (calm > 2 + a.ph * .5 ? dt * .3 : -dt * 3)); const o = a.open;
        a.t.scale.set(.35 + .75 * o + .04 * Math.sin(t * 1.4 + a.ph), .25 + .75 * o, .35 + .75 * o + .04 * Math.cos(t * 1.2 + a.ph)); a.t.rotation.y = Math.sin(t * .5 + a.ph) * .2; }
      for (const c of crabs) { // hidden in its shell until the pool has been quiet a while, then it potters across the floor
        c.out = clamp(c.out + (calm > 6 ? dt * .4 : -dt * 4)); c.body.visible = c.legs.visible = c.out > .3;
        if (c.out > .9) { const to = V3().subVectors(c.to, c.g.position).setY(0), l = to.length(); if (l < .03) c.to.set(c.p.c.x + (rnd() - .5) * c.p.r, c.p.floor, c.p.c.z + (rnd() - .5) * c.p.r).sub(c.p.c).clampLength(0, c.p.r - .3).add(c.p.c).setY(c.p.floor);
          else { c.ry = Math.atan2(-to.z, to.x); c.g.position.addScaledVector(to, dt * .03 / l); c.g.position.y = c.p.floor + Math.abs(Math.sin(t * 9)) * .004; c.legs.children.forEach((g, k) => (g.rotation.z = Math.sin(t * 12 + k) * .4)); } }
        c.g.rotation.set(0, c.ry, 0); }
      for (const f of fish) { // dart to a new spot, hover, dart again; under the rim when startled
        if (startle && f.wait > -1) { const a = Math.atan2(f.m.position.z - f.p.c.z, f.m.position.x - f.p.c.x); f.to.set(f.p.c.x + Math.cos(a) * f.p.r * .9, f.p.floor + .03, f.p.c.z + Math.sin(a) * f.p.r * .9); f.wait = -1; }
        if ((f.wait -= dt) < 0 && f.wait > -1 || (f.wait < -1 && calm > 4)) { const a = rnd(6.283), d = Math.sqrt(rnd()) * (f.p.r - .15); f.to.set(f.p.c.x + Math.cos(a) * d, lerp(f.p.floor + .03, f.p.water - .03, rnd()), f.p.c.z + Math.sin(a) * d); f.wait = rnd(1.5, 5); }
        const to = V3().subVectors(f.to, f.m.position), l = to.length(); if (l > .005) { f.m.position.addScaledVector(to, Math.min(1, dt * (f.wait < 0 ? 8 : 3.5))); f.m.lookAt(f.to); }
        f.m.position.y += Math.sin(t * 3 + f.home.x) * .0006; }
      if (!met && P.seat && P.seat.key === spots.tidepool && calm > 12) { met = true; find('Life in a tide pool'); say('Everything comes back out when you are still.', 5); }
    },
  };
}
