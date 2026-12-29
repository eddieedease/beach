// The wave organ: bamboo pipes on the north-west beach with their mouths in the surf. Every wave that comes in pushes air
// up through them, and they sigh a chord. Nobody plays it; the sea does.
import * as THREE from 'three';
import { A0, U, V3, Mesher, patch, lumpy, ground, breaker, clamp, tube } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';
import { placeOnSand } from './place.js';

const N = 9;
export function buildOrgan(scene) {
  const S = placeOnSand(A0 + 2.42, -6, 3.6), M = new Mesher(), R = new Mesher(), tops = [], g = (x, z) => ground(...S.w(x, z)) - S.y;
  // Four pipes on the left and five on the right, low by the seat and taller outwards, so they frame the sea
  const PIPES = Array.from({ length: N }, (_, i) => { const q = i < 4 ? -1 : 1, k = i < 4 ? 3 - i : i - 4; return { x: q * (1.15 + k * .4), z: 1.95 - k * .14, h: 1.05 + k * .36 + (q > 0 ? .1 : 0), r: .062 + k * .011, note: i < 4 ? k * 2 : k * 2 + 1 }; }); // longer pipes sing lower
  for (const p of PIPES) {
    const y0 = g(p.x, p.z), P = [V3(p.x, y0 + p.h, p.z)], rr = [p.r], cc = ['#c9b777']; for (let i = 1; i <= 4; i++) { P.push(V3(p.x, y0 + p.h * (1 - i / 4.6), p.z)); rr.push(p.r); cc.push(i % 2 ? '#b4a262' : '#c2b06e'); }
    for (let i = 0; i <= 9; i++) { const u = i / 9, z = p.z + .16 + u * 8.2, x = p.x * (1 + u * .22); P.push(V3(x, g(x, z) + .02 - (i === 0 ? .03 : 0), z)); rr.push(p.r); cc.push(['#a89a66', '#98906a'][i % 2]); } // down, and out under the wash
    tube(M, P, rr, cc, P.map(() => 0), 12); for (let i = 0; i < 4; i++) M.add(new THREE.TorusGeometry(p.r * 1.04, .009, 6, 18), { pos: [p.x, y0 + p.h * (1 - (i + .02) / 4.2), p.z], rot: [Math.PI / 2, 0, 0], color: '#8d7d45' });
    M.add(new THREE.CylinderGeometry(p.r * .84, p.r * .84, .2, 14, 1, true), { pos: [p.x, y0 + p.h - .1, p.z], color: '#4a3d22' }); M.add(new THREE.RingGeometry(p.r * .84, p.r, 18).rotateX(-Math.PI / 2), { pos: [p.x, y0 + p.h, p.z], color: '#e2d49a' }); M.add(new THREE.CircleGeometry(p.r * .84, 14).rotateX(-Math.PI / 2), { pos: [p.x, y0 + p.h - .19, p.z], color: '#15110a' });
    const [wx, wz] = S.w(p.x, p.z); tops.push(V3(wx, S.y + y0 + p.h, wz)); solid('c', { x: wx, z: wz, r: p.r + .05, y0: S.y - 1, y1: S.y + y0 + p.h, step: 0 });
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + p.x * 3, d = p.r + .1 + (i % 2) * .05; R.add(lumpy(4, .25, 1.4, 300 + i + Math.round(p.x * 7)), { pos: [p.x + Math.cos(a) * d, y0 + .06, p.z + Math.sin(a) * d], rot: [0, a, 0], scale: [.17, .12 + (i % 3) * .035, .14], color: ['#8d867c', '#7c776f', '#a0968a'][i % 3] }); }
  }
  // Rope along each row, and a flat stone to sit on
  for (const row of [PIPES.slice(0, 4), PIPES.slice(4)]) for (let i = 0; i < row.length - 1; i++) { const a = row[i], b = row[i + 1], P = []; for (let k = 0; k <= 6; k++) { const u = k / 6; P.push(V3(a.x + (b.x - a.x) * u, .74 - Math.sin(Math.PI * u) * .04, a.z + (b.z - a.z) * u - .07)); } tube(M, P, P.map(() => .012), P.map(() => '#d9c9a4'), P.map(() => 0), 6); }
  R.add(lumpy(7, .1, 1.2, 77), { pos: [0, .13, -.15], scale: [.74, .3, .44], color: '#928b80' });
  const put = (m, mat) => { const o = new THREE.Mesh(m.build(), mat); o.position.set(S.x, S.y, S.z); o.rotation.y = S.ry; o.castShadow = o.receiveShadow = true; scene.add(o); };
  put(M, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'organ', bump: [1.2, .3], frag: 'diffuseColor.rgb*=.72+.5*tri(vL*vec3(3.,.5,3.),normalize(vNormal*mat3(viewMatrix)),.9).r; diffuseColor.rgb*=1.-.45*smoothstep(.45,.05,vW.y);' }));
  put(R, patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'organrock', bump: [.7, 1.1], frag: 'vec4 k=tri(vW,normalize(vNormal*mat3(viewMatrix)),.9); diffuseColor.rgb*=.5+.8*k.r;' }));
  solid('b', { x: S.w(0, -.15)[0], z: S.w(0, -.15)[1], hx: .62, hz: .34, y0: S.y - 1, y1: S.y + .4, ry: S.ry, step: .5 });

  // ---- A breath of mist from each pipe as it sounds ----
  const PUFFS = 3, geo = new THREE.BufferGeometry(), age = new Float32Array(N * PUFFS).fill(9), pos = new Float32Array(N * PUFFS * 3), id = new Float32Array(N * PUFFS); for (let i = 0; i < N * PUFFS; i++) { const p = tops[Math.floor(i / PUFFS)]; pos.set([p.x, p.y, p.z], i * 3); id[i] = i; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1)); geo.setAttribute('aId', new THREE.BufferAttribute(id, 1));
  const mist = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute float aAge,aId; varying float vA; void main(){ float k=clamp(aAge/2.4,0.,1.); vec3 p=position+vec3(k*.22+.05*sin(aId*2.4),k*.62,-k*.1+.05*cos(aId*3.1)); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vA=step(0.,aAge)*smoothstep(0.,.12,k)*pow(1.-k,1.6)*smoothstep(.5,1.6,-mv.z); gl_PointSize=min((.10+.42*k)*1100./max(-mv.z,.5),160.); }', fragmentShader: 'uniform vec3 uHorizon,uLight; uniform float uDay; varying float vA; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(uHorizon*.75+uLight*.2+.02,smoothstep(1.,0.,r)*vA*.32); }' })); mist.frustumCulled = false; mist.renderOrder = 10; scene.add(mist);

  const seat = V3(S.w(0, -.15)[0], S.y + .9, S.w(0, -.15)[1]), eye = V3(seat.x, S.y + 1.22, seat.z), ex = S.w(0, .75), mouth = S.w(0, 9); spots.organ = seat;
  const CHORDS = [[0, 4, 6, 8], [1, 3, 5, 7], [0, 2, 5, 7], [1, 4, 6, 8], [0, 3, 5, 8]], ring = new Float32Array(N); let up = false, c = 0, met = false, heard = 0, cool = 0; const queue = [];
  return {
    at: S, ring,
    things: [{ label: 'Sit and listen to the pipes', pos: seat, r: 2.1, say: 'Wait for a wave. It will not be long.', seat: { at: () => eye, yaw: S.yaw, pitch: -.02, exit: V3(ex[0], S.y, ex[1]), sway: 0 } }],
    update(dt, t, P, audio, find, say) {
      const d = P.pos.distanceTo(seat); mist.visible = d < 60 && U.uUnder.value < .5; if (d > 60) { queue.length = 0; return; } cool -= dt;
      const b = breaker(mouth[0], mouth[1], 3, t); if (!up && b > .42 && cool < 0) { up = true; cool = 4; const ch = CHORDS[c++ % CHORDS.length]; ch.forEach((n, i) => queue.push([i * .32 + Math.random() * .18, n])); } else if (b < .25) up = false;
      for (let i = queue.length - 1; i >= 0; i--) if ((queue[i][0] -= dt) < 0) { const n = queue[i][1], k = PIPES.findIndex((p) => p.note === n); queue.splice(i, 1); if (k < 0) continue; audio.pipe(8 - n, clamp(1 - d / 48) ** 1.7 * (U.uUnder.value > .5 ? .4 : 1), .85 + .3 * Math.random()); for (let q = 0; q < PUFFS; q++) age[k * PUFFS + q] = -q * .28; if (d < 7) heard++; }
      for (let i = 0; i < age.length; i++) age[i] += dt; geo.attributes.aAge.needsUpdate = true;
      if (!met && heard > 3) { met = true; find('The wave organ'); say('The sea breathes in, and the pipes breathe out.', 5); }
    },
  };
}
