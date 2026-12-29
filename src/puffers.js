// Pufferfish that bob about the reef like small worried balloons. Come at them too fast and they puff up into a ball of
// spines, then slowly let the water out again. And if you listen, you can hear the parrotfish crunching coral.
import * as THREE from 'three';
import { U, A0, V3, at, ground, patch, Mesher, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';
import { DEN } from './octopus.js';

function puffGeo() {
  const M = new Mesher(), sp = new THREE.SphereGeometry(1, 32, 22), hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
  // A box-headed little fish, nose at +x; the body itself is inflated in the shader
  M.add(sp, { scale: [.25, .125, .13], color: (o) => (o.y < -.28 ? '#f4efe2' : hash(Math.round(o.x * 7), Math.round(Math.atan2(o.z, o.y) * 4)) > .66 ? '#5b4a2e' : o.y < -.05 ? '#e2d3a8' : '#b99c5c') });
  M.add(sp, { pos: [.235, -.005, 0], scale: [.03, .024, .036], color: '#e9dcc0' }); // the beak
  for (const q of [1, -1]) { M.add(sp, { pos: [.135, .05, q * .098], scale: [.042, .042, .03], color: '#fdf6da' }); M.add(sp, { pos: [.142, .052, q * .117], scale: [.026, .028, .017], color: '#0a1016' }); M.add(sp, { pos: [.15, .064, q * .13], scale: .006, color: '#ffffff' }); }
  const fin = (a, b, c, d, s) => M.quad(V3(...a), V3(...b), V3(...c), V3(...d), '#d9bd74', s);
  for (const q of [1, -1]) fin([.03, .035, q * .125], [.03, -.04, q * .125], [-.06, -.055, q * .21], [-.06, .05, q * .21], [0, 0, 2, 2]);
  fin([-.13, .085, 0], [-.19, .06, 0], [-.235, .13, 0], [-.18, .145, 0], [0, 0, 3, 3]); fin([-.13, -.085, 0], [-.19, -.06, 0], [-.235, -.12, 0], [-.18, -.135, 0], [0, 0, 3, 3]);
  fin([-.23, .03, 0], [-.23, -.03, 0], [-.345, -.07, 0], [-.345, .07, 0], [0, 0, 4, 4]);
  for (let i = 0; i < 170; i++) { const y = 1 - 2 * (i + .5) / 170, r = Math.sqrt(1 - y * y), a = i * 2.39996, n = V3(Math.cos(a) * r, y, Math.sin(a) * r); if (n.x > .82 || (n.y > .15 && n.x > .35 && Math.abs(n.z) > .5) || n.x < -.9) continue; const p = V3(n.x * .25, n.y * .125, n.z * .13), u = V3(-n.z, 0, n.x).normalize().multiplyScalar(.0045), w = V3().crossVectors(n, u); for (const e of [u, w]) M.tri(p.clone().add(e), p.clone().sub(e), p.clone().addScaledVector(n, .004), '#f6efda', [0, 0, 1], n); } // spines, flat until she puffs
  return M.build();
}

export function buildPuffers(scene, reef) {
  const geo = puffGeo(), homes = [[DEN.x + 5, DEN.z - 3], ...[[-.38, 44], [.42, 52], [-.12, 62], [.95, 46], [-2.5, 60], [2.35, 52]].map(([a, s]) => at(A0 + a, s))];
  const list = homes.map(([x, z], i) => {
    const uP = { value: 0 }, m = new THREE.Mesh(geo, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
      key: 'puffer', uniforms: { uPuff: uP }, vhead: 'uniform float uPuff;',
      vert: `float sw=uTime*7.+modelMatrix[3].x; if(aSway>3.5) transformed.z+=sin(sw)*.035; else if(aSway>2.5) transformed.z+=sin(sw*1.6)*.03; else if(aSway>1.5) transformed.x+=sin(sw*2.2+position.y*30.)*.02;
        vec3 fat=vec3(1.08,2.05,1.95); float body=smoothstep(.34,.22,abs(position.x)); transformed*=mix(vec3(1.),fat,uPuff*body); if(aSway>.5&&aSway<1.5) transformed+=normalize(position*vec3(1.,2.,2.))*uPuff*.075;`,
    })); m.castShadow = true; m.scale.setScalar(rnd(.85, 1.2)); scene.add(m);
    return { m, uP, hx: x, hz: z, p: V3(x, ground(x, z) + 1.1, z), v: V3(), tx: x, tz: z, wait: rnd(4), puff: 0, hold: 0, yaw: rnd(6), ph: rnd(6), i };
  });
  spots.puffers = list.map((f) => f.p); let met = false, crunch = 2, heard = false; const tmp = V3();
  const parrots = reef.groups[2]?.schools || [];
  return {
    list,
    update(dt, t, P, under, audio, find, say) {
      const sp = P.vel.length();
      for (const f of list) {
        const d = f.p.distanceTo(P.pos); f.m.visible = d < 45; if (d > 45) continue;
        if (under && (d < 1.1 || (d < 3.4 && sp > 1.5))) { if (f.hold <= 0 && f.puff < .3) audio.bubbles(); f.hold = 4.5; }
        f.hold -= dt; f.puff = clamp(f.puff + (f.hold > 0 ? dt / .55 : -dt / 4)); f.uP.value = f.puff * f.puff * (3 - 2 * f.puff);
        if ((f.wait -= dt) < 0) { f.wait = rnd(4, 9); const a = rnd(6.283), r = rnd(.5, 3.2); f.tx = f.hx + Math.cos(a) * r; f.tz = f.hz + Math.sin(a) * r; }
        const slow = f.hold > 0 ? .06 : .32; tmp.set(f.tx - f.p.x, 0, f.tz - f.p.z); const l = tmp.length(); if (l > .3) tmp.multiplyScalar(slow / l); else tmp.set(0, 0, 0);
        if (d < 1.6 && d > .01) tmp.addScaledVector(V3().subVectors(f.p, P.pos).multiplyScalar(1 / d), (1.6 - d) * .7);
        tmp.y = (Math.min(-1, ground(f.p.x, f.p.z) + 1 + .25 * Math.sin(t * .5 + f.ph) + f.puff * .35) - f.p.y) * .8; f.v.lerp(tmp, 1 - Math.exp(-dt * 2)); f.p.addScaledVector(f.v, dt);
        const face = d < 4 && sp < 1.2 ? Math.atan2(-(P.pos.z - f.p.z), P.pos.x - f.p.x) : l > .3 ? Math.atan2(-f.v.z, f.v.x) : f.yaw; f.yaw += Math.atan2(Math.sin(face - f.yaw), Math.cos(face - f.yaw)) * Math.min(1, dt * 1.3); // curious, once you slow down
        f.m.position.copy(f.p); f.m.rotation.set(f.uP.value * .3 * Math.sin(t * 1.6 + f.ph), f.yaw, .06 * Math.sin(t * 1.1 + f.ph), 'YXZ');
        if (!met && f.puff > .9 && d < 4) { met = true; find('A pufferfish'); say('A pufferfish! You startled her. Wait a moment, and she will calm down again.', 5.5); }
      }
      if (under && U.uNight.value < .6 && (crunch -= dt) < 0) { /* they sleep at night */ let b = 99; for (const s of parrots) b = Math.min(b, s.c.distanceTo(P.pos)); crunch = 1.4 + Math.random() * 3.5; if (b < 13) { audio.crunch(clamp(1.15 - b / 13)); if (!heard) { heard = true; find('Parrotfish at breakfast'); say('That crunching is the parrotfish, nibbling the coral. They make sand of it.', 5.5); } } }
    },
  };
}
