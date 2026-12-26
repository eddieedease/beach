// The sunrise deck: a low wooden platform on the north beach, looking straight at the place where the sun comes up.
// Sit on the cushion, or stand on the mat for a slow stretch, one breath for each movement.
import * as THREE from 'three';
import { U, V3, Mesher, patch, ground, rnd, clamp, lerp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const AT = { x: 21.4, z: -71.4 }, HX = 2.6, HZ = 2.15;
// Each movement: how long, what to do, and where your head goes: up, forward, to the right, looking up, and tilting
const MOVES = [
  [6, 'Stand easy. Feel the wood under your feet.', 0, 0, 0, 0, 0], [6, 'Breathe in, and reach up as high as you like.', .1, 0, 0, .72, 0], [8, 'Breathe out, and fold forward. Let your head hang.', -.72, .3, 0, -1.05, 0],
  [7, 'Breathe in, and roll up slowly. Your head comes last.', 0, 0, 0, .05, 0], [7, 'One arm over. Lean gently to the left.', -.05, 0, -.2, .08, .2], [7, 'And to the right.', -.05, 0, .2, .08, -.2],
  [5, 'Breathe in, shoulders up to your ears.', .04, 0, 0, 0, 0], [6, 'And let them drop. All the way.', -.03, 0, 0, -.06, 0], [6, 'Breathe in, and open your arms to the light.', .05, .05, 0, .25, 0], [7, 'Breathe out. That was all. Stay as long as you like.', 0, 0, 0, 0, 0],
];

export function buildDeck(scene) {
  const { x, z } = AT, M = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), cy = new THREE.CylinderGeometry(1, 1, 1, 12), wood = ['#b0926c', '#a08360', '#bb9f7a', '#967a58'], y = ground(x, z + HZ) + .52, put = (o) => solid('b', { step: .55, ...o });
  for (let i = 0; i < 33; i++) M.add(box, { pos: [rnd(-.02, .02), -.03, -HZ + .065 + i * .1303], scale: [HX * 2 + rnd(-.05, .05), .055, .118], color: wood[i * 7 % 4] });
  for (const q of [-1, 0, 1]) M.add(box, { pos: [q * 2.2, -.13, 0], scale: [.12, .16, HZ * 2 - .1], color: '#7b5f42' });
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const g = ground(x + a * 2.35, z + b * 1.95) - .6 - y, t = b && a ? (b < 0 ? .75 : -.05) : -.05; M.add(cy, { pos: [a * 2.35, (g + t) / 2, b * 1.95], scale: [.075, t - g, .075], color: '#7b5f42' }); if (t > 0) { M.add(new THREE.SphereGeometry(.085, 12, 8), { pos: [a * 2.35, t, b * 1.95], scale: [1, .5, 1], color: '#8d6f4e' }); solid('c', { x: x + a * 2.35, z: z + b * 1.95, r: .09, y0: y, y1: y + t, step: 0 }); } }
  put({ x, z, hx: HX, hz: HZ, y0: y - .28, y1: y });
  for (let i = 0; i < 1; i++) { M.add(box, { pos: [0, -.27, HZ + .2], scale: [1.5, .06, .38], color: wood[1] }); for (const q of [-.6, .6]) M.add(box, { pos: [q, -.42, HZ + .2], scale: [.08, .3, .3], color: '#7b5f42' }); put({ x, z: z + HZ + .2, hx: .75, hz: .2, y0: y - 1, y1: y - .24 }); }
  // A mat to stand on, a cushion to sit on, and a small tray with tea
  M.add(box, { pos: [-1.0, .008, -.35], scale: [.72, .014, 1.85], color: '#5f9a93' }); for (const q of [-1.2, .5]) M.add(box, { pos: [-1.0, .017, q], scale: [.72, .003, .04], color: '#cfe0d2' });
  M.add(new THREE.SphereGeometry(1, 28, 14), { pos: [1.0, .085, -.35], scale: [.34, .095, .34], color: (o) => (Math.abs(o.y) < .1 ? '#a8603a' : '#d08a52') }); M.add(new THREE.SphereGeometry(.03, 10, 8), { pos: [1.0, .178, -.35], scale: [1, .5, 1], color: '#a8603a' });
  M.add(box, { pos: [1.75, .035, -.5], scale: [.44, .02, .3], color: '#7a5535' }); M.add(new THREE.SphereGeometry(1, 20, 14), { pos: [1.67, .115, -.52], scale: [.082, .072, .082], color: '#33474c' }); M.add(new THREE.SphereGeometry(.014, 8, 6), { pos: [1.67, .195, -.52], color: '#22343a' }); M.add(cy, { pos: [1.765, .125, -.52], rot: [0, 0, -.95], scale: [.011, .075, .011], color: '#33474c' }); M.add(new THREE.TorusGeometry(.055, .006, 6, 18, Math.PI), { pos: [1.67, .165, -.52], color: '#5b4632' });
  M.add(new THREE.CylinderGeometry(.034, .026, .055, 16, 1, true), { pos: [1.88, .072, -.44], color: '#e9e2d0' }); M.add(cy, { pos: [1.88, .088, -.44], scale: [.031, .002, .031], color: '#8a5a26' });
  const mesh = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'deck', bump: [.7, .5], frag: 'vec4 k=texture2D(uNoise,vL.xz*vec2(.35,3.)+vL.y); diffuseColor.rgb*=.72+.5*k.r; diffuseColor.rgb*=mix(1.,.6,smoothstep(-.1,-.7,vL.y));' })); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);

  const sit = V3(x + 1, y + .35, z - .35), mat = V3(x - 1, y + .9, z - .35), eyeSit = V3(x + 1, y + .98, z - .45), eyeMat = V3(), still = matchMedia('(prefers-reduced-motion: reduce)').matches; spots.deck = V3(x, y + 1.6, z);
  let T = 0, on = false, pitch = 0, roll = 0, k = -1, did = false, met = false, dawn = 0, sun = false; const c = [0, 0, 0, 0, 0], total = MOVES.reduce((s, m) => s + m[0], 0);
  const low = () => U.uSun.value.y > -.12 && U.uSun.value.y < .3 && U.uSun.value.z < 0; eyeMat.set(mat.x, y + 1.62, mat.z);
  return {
    y, at: AT, total, get move() { return on ? k : -1; },
    things: [
      { label: 'Sit and look east', pos: sit, r: 1.15, get say() { return low() ? 'Here it comes. Nothing to do but look.' : 'The sun comes up right in front of you. T moves the day along, if you would like to see it.'; }, seat: { at: () => eyeSit, yaw: 0, pitch: .04, exit: V3(x + 1, y, z + .6), sway: 0 } },
      { label: 'Stretch, slowly', pos: mat, r: 1.15, say: 'A slow stretch. Do as much or as little of it as you like.', seat: { at: () => eyeMat, yaw: 0, pitch: 0, exit: V3(x - 1, y, z + .7), sway: 0, tilt: () => roll } }],
    update(dt, t, P, audio, find, say) {
      const d = Math.hypot(P.pos.x - x, P.pos.z - z); if (d > 60 && !on) return; const up = P.seat?.key === mat && P.sit === 1;
      if (!met && d < 2.6 && P.pos.y > y + .8) { met = true; find('The sunrise deck'); if (!P.seat) say('A wooden deck, facing the morning.', 4); }
      dawn = d < 9 && low() && U.uCover.value < .85 && U.uUnder.value < .5 ? dawn + dt : 0; if (!sun && dawn > 4 && P.seat) { sun = true; find('Sunrise'); say('A new one. They make them every day.', 5.5); }
      if (up && !on) { on = true; T = -3.5; k = -1; pitch = 0; c.fill(0); } else if (!up && on) { on = false; roll = 0; c.fill(0); eyeMat.set(mat.x, y + 1.62, mat.z); }
      if (!on) return; T += dt; if (T < 0) return;
      let s = 0, i = 0; for (; i < MOVES.length - 1 && T >= s + MOVES[i][0]; i++) s += MOVES[i][0]; const m = MOVES[i];
      if (i !== k) { k = i; say(m[1], m[0] - .6); if (i === 0) audio.bowl(.35); }
      if (T > total && !did) { did = true; find('A morning stretch'); audio.bowl(.35); }
      const e = 1 - Math.exp(-dt * 1.15), f = still ? .3 : 1, v = Math.sin(t * .9) * .008; for (let q = 0; q < 5; q++) c[q] = lerp(c[q], T > total ? 0 : m[q + 2] * f, e);
      eyeMat.set(mat.x + c[2], y + 1.62 + c[0] + v, mat.z - c[1]); roll = still ? 0 : c[4]; P.pitch = clamp(P.pitch + c[3] - pitch, -1.5, 1.5); pitch = c[3]; // added to where you look yourself
    },
  };
}
