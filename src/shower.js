// An outdoor shower under the palm by the jetty: a bamboo pipe, half a coconut full of holes, and warm water for as
// long as you stand there, to rinse the salt off after a swim.
import * as THREE from 'three';
import { U, GLSL, V3, ground, patch, Mesher, lumpy, clamp, rnd } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

export const SHOWER = { x: -15.9, z: 73.6 };
export function buildShower(scene) {
  const { x, z } = SHOWER, y = ground(x, z), M = new Mesher(), cy = new THREE.CylinderGeometry(1, 1, 1, 12), box = new THREE.BoxGeometry(1, 1, 1), wood = ['#a58a68', '#94795a', '#b39a78', '#8b7356'];
  for (let i = 0; i < 9; i++) M.add(box, { pos: [(i - 4) * .135, .07, 0], scale: [.115, .04, 1.2], color: wood[i % 4] }); for (const q of [-.45, .45]) M.add(box, { pos: [0, .02, q], scale: [1.2, .08, .08], color: '#7b5c3c' });
  M.add(cy, { pos: [0, 1.2, -.72], scale: [.05, 2.6, .05], color: '#a99a55' }); M.add(cy, { pos: [0, 2.34, -.34], rot: [Math.PI / 2 - .06, 0, 0], scale: [.034, .86, .034], color: '#b6a660' }); for (const k of [.35, .8, 1.25, 1.7, 2.15]) M.add(cy, { pos: [0, k, -.72], scale: [.056, .02, .056], color: '#857a40' });
  M.add(new THREE.SphereGeometry(.125, 18, 9, 0, 6.283, 0, 1.6), { pos: [0, 2.24, .05], color: '#5a3f26' }); M.add(cy, { pos: [0, 2.24, .05], scale: [.118, .012, .118], color: '#3a2a1a' });
  M.add(box, { pos: [.17, 1.45, -.72], scale: [.34, .03, .16], color: '#94795a' }); M.add(cy, { pos: [.24, 1.52, -.72], scale: [.035, .11, .035], color: '#e6d8bd' }); M.add(new THREE.SphereGeometry(.04, 10, 8), { pos: [.12, 1.49, -.7], scale: [1, .6, .8], color: '#f0b9a8' }); // a jar and a bit of soap
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rnd(.1), r = .86 + rnd(.12); M.add(lumpy(2, .2, 1.3, 500 + i % 5), { pos: [Math.cos(a) * r, ground(x + Math.cos(a) * r, z + Math.sin(a) * r) - y + .02, Math.sin(a) * r], scale: [rnd(.07, .11), .055, rnd(.07, .11)], color: ['#9a9284', '#847d70', '#b0a898'][i % 3] }); }
  const mesh = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'shower', bump: [.9, .4], frag: 'diffuseColor.rgb*=.62+.65*tri(vW,normalize(vNormal*mat3(viewMatrix)),1.1).r;' })); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  solid('c', { x, z: z - .72, r: .08, y0: y - 1, y1: y + 2.6, step: 0 }); solid('b', { x, z, hx: .6, hz: .6, y0: y - 1, y1: y + .09, step: .5 });

  // ---- The water: thin streams breaking into drops, and little crowns on the slats ----
  const N = 260, g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv; g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(() => Math.random()), 4)); g.instanceCount = N;
  const on = { value: 0 }, water = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uOn: on, uO: { value: V3(x, y, z + .05) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform float uOn; uniform vec3 uO; varying vec2 vUv; varying float vA; void main(){ float drop=step(.22,aS.w), l=fract(uTimeX*(1.5+.2*aS.z)+aS.x*7.); float a=aS.y*6.283, r=.1*sqrt(aS.z); vec2 o=vec2(cos(a),sin(a))*r; float fall=l*.35+l*l*.65; vec3 P=uO+vec3(o.x*(1.+1.3*fall),mix(2.23,.1,fall),o.y*(1.+1.3*fall)); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      vec3 dropP=P+R*position.x*.006+vec3(0.,position.y*(.05+.16*l),0.); float m=fract(uTimeX*3.+aS.x*5.); vec2 q=vec2(cos(a*3.),sin(a*3.))*(.06+.3*aS.z); vec3 crown=uO+vec3(q.x*(1.+m*.4),.1+.09*sin(m*3.14),q.y*(1.+m*.4))+R*position.x*.014+vec3(0.,position.y*.014,0.);
      vUv=uv; vA=uOn*mix((1.-m)*.7,.75,drop)*step(aS.x,uOn); gl_Position=projectionMatrix*viewMatrix*vec4(mix(crown,dropP,drop),1.); }`.replaceAll('uTimeX', 'uTime').replace('attribute vec4 aS;', 'attribute vec4 aS; uniform float uTime;'),
    fragmentShader: `varying vec2 vUv; varying float vA; ${GLSL} void main(){ float a=sin(vUv.x*3.1416)*sin(vUv.y*3.1416)*vA; gl_FragColor=vec4(uHorizon*.75+uZenith*.35+uLight*.16+.02,a*.62); }` }));
  water.frustumCulled = false; water.renderOrder = 11; water.visible = false; scene.add(water); spots.shower = V3(x, y + 1.1, z);
  let run = 0, met = false;
  return {
    things: [{ get label() { return run > 0 ? 'Turn off the shower' : 'Rinse off the salt'; }, pos: spots.shower, r: 1.5, act: (o) => { run = run > 0 ? 0 : 14; if (run) { o.say(['Warm from the sun, all the way down the pipe.', 'There goes the salt.', 'A little longer. Nobody is waiting.'][Math.floor(Math.random() * 3)], 4); if (!met) { met = true; o.find('A warm shower'); } } } }],
    update(dt, t, P, audio) { run = Math.max(0, run - dt); on.value = clamp(on.value + (run > 0 ? dt * 2 : -dt * 1.3)); water.visible = on.value > .01; audio.shower(on.value * clamp(1 - P.pos.distanceTo(spots.shower) / 14) ** 1.5); },
  };
}
