// An octopus in a den of stones off the end of the jetty. She watches you with golden eyes from the dark. Keep still and
// she flows out onto her flat rock, changing colour as she likes, and in the end reaches out one curious arm. Rush, and
// she turns pale and slips back inside.
import * as THREE from 'three';
import { A0, V3, at, ground, patch, lumpy, Mesher, clamp, lerp, rnd } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const COATS = [['#7a2f1c', '#c9794a'], ['#a8946a', '#e2d5ae'], ['#2f5a56', '#86b39c'], ['#5a2b4a', '#d08a6a'], ['#4a3a26', '#b08a52']].map((c) => c.map((q) => new THREE.Color(q))), PALE = [new THREE.Color('#cfc8bd'), new THREE.Color('#f2eee6')];
export const DEN = (() => { const a = A0 + .06, [x, z] = at(a, 45); return { a, x, z, y: ground(x, z) }; })();

export function buildOctopus(scene) {
  const out = V3(-Math.cos(DEN.a), 0, -Math.sin(DEN.a)), side = V3(-out.z, 0, out.x), W = (o, s, y = 0) => [DEN.x + out.x * o + side.x * s, DEN.y + y, DEN.z + out.z * o + side.z * s]; // out: towards the beach
  // ---- The den: big stones leaning together with a dark gap between them, a flat rock in front, and her shell garden ----
  const M = new Mesher(), S = [[-.75, 1.0, .35, .85, .8, .7], [-.8, -1.0, .3, .8, .75, .75], [-1.6, 0, .5, .9, 1.0, 1.2], [-.72, .05, 1.15, 1.0, .42, 1.35], [-1.3, 1.7, .1, .6, .5, .6], [-.2, -1.75, .05, .5, .4, .55]];
  S.forEach(([o, s, y, a, b, c], i) => { const p = W(o, s, y); M.add(lumpy(4, .3, 1.5, 300 + i * 5), { pos: p, scale: [a, b, c], rot: [0, -DEN.a + i, 0], color: ['#8a7f6c', '#7d7566', '#6f685b', '#94897a', '#857a68', '#776f60'][i] }); solid('e', { x: p[0], y: p[1], z: p[2], a: Math.max(a, c) * .92, b, c: Math.max(a, c) * .92, step: 0 }); });
  M.add(lumpy(4, .1, 1.2, 330), { pos: W(.75, 0, -.02), scale: [.95, .16, 1.05], color: '#9a8f7c' });
  M.add(new THREE.SphereGeometry(1, 12, 8), { pos: W(-.75, 0, .3), scale: [.5, .5, .5], color: '#050505' }); // nothing but dark behind her
  for (let i = 0; i < 26; i++) { const q = rnd(-1.5, 1.5), r = rnd(1.5, 2.3), p = W(.5 + Math.cos(q) * r * .8, Math.sin(q) * r); p[1] = ground(p[0], p[2]) + .015; M.add(new THREE.SphereGeometry(1, 9, 5, 0, 6.283, 0, 1.5), { pos: p, scale: [rnd(.05, .1), rnd(.02, .04), rnd(.05, .09)], rot: [rnd(-.4, .4), rnd(6), rnd(-.4, .4)], color: ['#f3e6d8', '#e9c9b4', '#fff7ec', '#d8b59a', '#f0d9c0'][i % 5] }); }
  const den = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'den', bump: [.5, 1.1, 0], frag: `if(diffuseColor.g>.02){ vec4 k=tri(vW,normalize(vNormal*mat3(viewMatrix)),.8); diffuseColor.rgb*=.6+.7*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.16,.24),smoothstep(.66,.74,k.g)*.55); } /* crusts of pink algae */` })); den.castShadow = den.receiveShadow = true; scene.add(den);

  // ---- Her skin: two colours that wash over her in patches ----
  const u = { uA: { value: COATS[0][0].clone() }, uB: { value: COATS[0][1].clone() }, uA2: { value: COATS[0][0].clone() }, uB2: { value: COATS[0][1].clone() }, uMix: { value: 0 }, uOut: { value: 0 }, uReach: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const skin = `vec4 k=tri(vL,normalize(vL+vec3(.001)),2.3), kf=tri(vL,normalize(vL+vec3(.001)),7.); float wash=smoothstep(uMix*1.4-.4,uMix*1.4,k.r*.7+.3*kf.g); wash=1.-wash; float mott=smoothstep(.35,.68,kf.r*.55+k.g*.5);
      vec3 a=mix(uA,uB,mott), b=mix(uA2,uB2,mott); diffuseColor.rgb=mix(a,b,wash);`, fh = 'uniform vec3 uA,uB,uA2,uB2; uniform float uMix;';
  // Eight arms, bent entirely on the graphics card
  const NU = 26, NR = 9, pos = [], arm = [], idx = [];
  for (let i = 0; i < 8; i++) { const o = pos.length / 3; for (let j = 0; j <= NU; j++) for (let k = 0; k <= NR; k++) { const b = k / NR * 6.2832; pos.push(Math.cos(b), Math.sin(b), j / NU); arm.push(i); } for (let j = 0; j < NU; j++) for (let k = 0; k < NR; k++) { const A = o + j * (NR + 1) + k, B = A + NR + 1; idx.push(A, B, A + 1, B, B + 1, A + 1); } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setAttribute('normal', new THREE.Float32BufferAttribute(pos.slice(), 3)); ag.setAttribute('aArm', new THREE.Float32BufferAttribute(arm, 1)); ag.setIndex(idx);
  const armMat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'octoarm', uniforms: u,
    vhead: `attribute float aArm; uniform float uOut; uniform vec4 uReach; varying vec3 vA;
      vec3 armAt(float i,float s){ float A=i*.7854+.39, t=uTime*.8, own=i*1.93, rch=uReach.w*step(abs(i-uReach.x),.1);
        float an=A+(.22*sin(t*.6+own)+ (.75*sin(s*3.6-t*.9+own)+.9*s*sin(own*3.))*s*s)*(1.-rch*.8), len=mix(.42,1.05+.12*sin(own*2.),uOut)*(1.+rch*.25), r=.07+len*(s-.16*s*s);
        float y=.13*(1.-s)*(1.-s)+.045+.05*max(0.,sin(s*7.-t*1.4+own))*s*uOut; y+=mix(0.,.35*s,1.-uOut); y+=rch*(.62*s*s+.05*sin(t*2.+s*5.)*s);
        return vec3(cos(an)*r,y,sin(an)*r); }`,
    vert: `float s=position.z; vec3 C=armAt(aArm,s), T=normalize(armAt(aArm,s+.02)-armAt(aArm,s-.02)), Sd=normalize(cross(vec3(0.,1.,0.),T)), Un=cross(T,Sd); float rr=.068*pow(1.-s,.85)+.006;
      vec3 nw=Sd*position.x+Un*position.y; transformed=C+nw*rr*vec3(1.); vNormal=normalize(normalMatrix*nw); vA=vec3(position.y,s,position.x); vL=C+nw*rr;`,
    fhead: fh + 'varying vec3 vA;',
    frag: skin + `float und=smoothstep(-.35,-.65,vA.x); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.78,.70),und*.75); vec2 sc=vec2(fract(vA.y*26.)-.5,abs(vA.z)-.38); diffuseColor.rgb*=1.-.5*und*smoothstep(.2,.12,abs(length(sc*vec2(1.,1.3))-.24)); /* two rows of suckers */`,
  });
  const g = new THREE.Group(), arms = new THREE.Mesh(ag, armMat); arms.frustumCulled = false; g.add(arms);
  // Head and mantle: a soft bag that fills and empties as she breathes
  const H = new Mesher(), sph = new THREE.SphereGeometry(1, 30, 22);
  H.add(sph, { pos: [0, .16, 0], scale: [.17, .13, .17] }); H.add(sph, { pos: [.04, .27, 0], scale: [.13, .13, .125] });
  for (const q of [1, -1]) H.add(sph, { pos: [.088, .352, q * .068], scale: [.047, .048, .044] });
  const bodyMat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { key: 'octobody', uniforms: u, bump: [2.6, .55, 1], fhead: fh, frag: skin }), headM = new THREE.Mesh(H.build(), bodyMat);
  const bag = new THREE.Mesh(lumpy(5, .1, 1.3, 340).scale(.27, .185, .2), bodyMat); bag.position.set(-.2, .40, 0); bag.rotation.z = -.55;
  const E = new Mesher(); for (const q of [1, -1]) { E.add(sph, { pos: [.112, .357, q * .087], scale: [.0265, .026, .0275], color: '#d9a83a' }); E.add(sph, { pos: [.124, .357, q * .1], scale: [.0195, .0055, .0165], color: '#050505' }); }
  const eyes = new THREE.Mesh(E.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a2a08' }), { key: 'octoeye' })), head = new THREE.Group(); head.add(headM, bag, eyes); g.add(head); g.scale.setScalar(1.15);
  g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); scene.add(g);

  const inP = V3(...W(-.28, 0, .10)), outP = V3(...W(.72, 0, .125)), base = Math.atan2(-out.z, out.x); g.position.copy(inP); spots.octopus = g.position;
  let k = 0, calm = 0, shy = 0, coat = 0, next = 6, ink = 0, met = false, held = false, yaw = base, reach = 0;
  const wear = (c, fast) => { u.uA.value.copy(u.uA2.value); u.uB.value.copy(u.uB2.value); u.uA2.value.copy(c[0]); u.uB2.value.copy(c[1]); u.uMix.value = 0; ink = fast ? 2.2 : .32; };
  return {
    get out() { return k; }, get calm() { return calm; }, get reach() { return reach; },
    update(dt, t, P, under, find, say) {
      const d = P.pos.distanceTo(g.position), sp = P.vel.length(); g.visible = den.visible = d < 70; if (d > 40) return;
      if (d < 5.5 && sp > 1.5) { if (shy <= 0 && k > .15) wear(PALE, true); shy = 5; calm = 0; }
      if (shy > 0 && (shy -= dt) <= 0) wear(COATS[coat], false);
      calm = d < 6 && under && sp < .7 ? calm + dt : Math.max(0, calm - dt * .5);
      const to = shy > 0 ? 0 : d > 7 ? .75 : clamp(calm / 7); k += clamp(to - k, -dt * (shy > 0 ? 1.4 : .25), dt * .13); // she takes her time to come out, not to go in
      const e = k * k * (3 - 2 * k); g.position.lerpVectors(inP, outP, e); g.position.y += Math.sin(Math.PI * e) * .06; u.uOut.value = e;
      u.uMix.value = Math.min(1, u.uMix.value + dt * ink); if (shy <= 0 && (next -= dt) < 0) { next = rnd(8, 15); coat = (coat + 1 + Math.floor(rnd(COATS.length - 1))) % COATS.length; wear(COATS[coat], false); }
      const want = d < 8 ? Math.atan2(-(P.pos.z - g.position.z), P.pos.x - g.position.x) : base, dy = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); yaw += dy * Math.min(1, dt * .9); head.rotation.y = yaw; // her eyes follow you
      const br = Math.sin(t * 1.5); bag.scale.set(1 + br * .035, 1 + br * .07, 1 + br * .06); head.position.y = .015 * Math.sin(t * .9);
      const ask = calm > 13 && d < 3.4 && k > .9; reach += clamp((ask ? 1 : 0) - reach, -dt * .8, dt * .3); if (reach < .02) { const an = Math.atan2(P.pos.z - g.position.z, P.pos.x - g.position.x); u.uReach.value.x = ((Math.round((an - .39) / .7854) % 8) + 8) % 8; } u.uReach.value.w = reach * reach * (3 - 2 * reach);
      if (!met && under && k > .8 && d < 5) { met = true; find('The octopus'); say('An octopus. She has been looking at you for a while already.', 6); }
      if (!held && reach > .8) { held = true; say('She reaches out one arm, just to see what you are.', 5); }
    },
  };
}
