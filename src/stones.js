// Stone stacking on the pebble bank where the waterfall's stream meets the sea. Kneel by a flat rock and balance river
// stones into a cairn, one slow breath for each: the stone rises as you breathe in and settles as you breathe out.
// If you look around, it waits. Nothing can fall. Your cairns stay.
import * as THREE from 'three';
import { V3, FALLS, Mesher, patch, lumpy, ground, rnd, pick, clamp, lerp, instances } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const SITES = [[-35.6, -5.4], [-37.3, -7.6], [-34.4, -8.8]], N = 9, IN = 4, OUT = 6; // stones per cairn; seconds to breathe in and out
const W = (u, v) => { const [x, z] = FALLS.w(u, v); return V3(x, ground(x, z), z); };
const COLS = ['#8a8478', '#a39b8c', '#6f6a62', '#b5ad9c', '#7d776c', '#948c7c', '#5f5d58', '#a8957c'];
// The same stones every time, so a cairn looks the same tomorrow
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

export function buildStones(scene, save, persist) {
  const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'riverstone', bump: [.12, .7, 1],
    frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k=tri(vL*3.,rn,.9); diffuseColor.rgb*=.8+.4*k.r;
      float band=smoothstep(.462,.488,abs(fract(vL.y*.9+vL.x*.35+k.g*.12)-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.86,.8),band*.75); /* a thin quartz vein */`,
  });
  save.cairns = SITES.map((_, i) => clamp(save.cairns?.[i] | 0, 0, N));
  const geos = Array.from({ length: 6 }, (_, k) => lumpy(3, .12, 1.4, 20 + k * 3));

  // ---- The pebble bank: rounded stones washed down by the stream ----
  const peb = [], R = seeded(7);
  for (let i = 0; i < 2600 && peb.length < 900; i++) {
    const u = -45 + R() * 13, v = -12 + R() * 12, [x, z] = FALLS.w(u, v), g = ground(x, z), q = FALLS.nearest(FALLS.low, x, z);
    if (g < -.15 || (q && q.w < q.hw + .15) || R() > .35 + .65 * Math.exp(-(((v + 5) / 5) ** 2))) continue;
    const s = .03 + R() ** 2 * .09; peb.push({ p: [x, g + s * .2, z], ry: R() * 6.3, rx: (R() - .5) * .3, s: [s * (1 + R() * .5), s * .55, s], c: pick(COLS) });
  }
  const bank = instances(geos[0], new THREE.MeshLambertMaterial(), peb, { cast: false }); scene.add(bank);

  // ---- The cairns ----
  const sites = SITES.map(([u, v], i) => {
    const base = W(u, v), r = seeded(101 + i * 37), out = V3().subVectors(W(u - 1, v), base).setY(0).normalize(); // towards the sea
    const slab = new THREE.Mesh(new Mesher().add(lumpy(3, .1, 1.1, 60 + i), { pos: [0, 0, 0], scale: [.4, .13, .36], color: '#6d6a63' }).build(), mat);
    slab.position.copy(base).setY(base.y + .02); slab.rotation.y = r() * 6.3; scene.add(slab);
    solid('c', { x: base.x, z: base.z, r: .5, y0: base.y - 1, y1: base.y + .14, step: .5 });
    // Each stone: smaller as the cairn grows, a little off centre, turned its own way
    let y = base.y + .14; const stones = [];
    for (let k = 0; k < N; k++) {
      const rad = .19 * .88 ** k * (.9 + r() * .2), flat = .36 + r() * .14, h = rad * flat, m = new THREE.Mesh(geos[k % 6], mat);
      m.geometry = m.geometry.clone(); const col = new THREE.Color(pick(COLS)); m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(m.geometry.attributes.position.count).fill(0).flatMap(() => [col.r, col.g, col.b]), 3));
      m.scale.set(rad * (1 + r() * .2), h, rad * (.85 + r() * .2)); m.castShadow = m.receiveShadow = true;
      const rest = V3(base.x + (r() - .5) * .05, y + h * .92, base.z + (r() - .5) * .05), ry = r() * 6.3, tilt = [(r() - .5) * .08, (r() - .5) * .08];
      stones.push({ m, rest, ry, tilt, h }); y += h * 1.8; m.visible = k < save.cairns[i]; m.position.copy(rest); m.rotation.set(tilt[0], ry, tilt[1]); scene.add(m);
    }
    // Where you kneel, a step back on the sea side, looking down at the top of the cairn
    const eye = base.clone().addScaledVector(out, 1.05).setY(base.y + 1.05), look = base.clone().setY(base.y + .5);
    const pos = base.clone().setY(base.y + .4);
    return { i, base, stones, eye, pos, look, out };
  });
  spots.cairn = sites[0].pos;

  let cur = null, breath = 0, wait = 0, lastYaw = 0, lastPitch = 0, calm = 0, first = !save.cairns.some((n) => n > 0);
  const tmp = V3();
  const things = sites.map((s) => ({
    get label() { return save.cairns[s.i] >= N ? 'Sit with your cairn' : save.cairns[s.i] ? 'Add a stone to your cairn' : 'Balance some stones'; },
    pos: s.pos, r: 1.6,
    get say() { return save.cairns[s.i] >= N ? 'Nine stones, still standing.' : 'Breathe in as it rises. Breathe out as it settles. There is no hurry.'; },
    seat: { at: () => s.eye, yaw: Math.atan2(-(s.look.x - s.eye.x), -(s.look.z - s.eye.z)), pitch: Math.atan2(s.look.y - s.eye.y, Math.hypot(s.look.x - s.eye.x, s.look.z - s.eye.z)) - .12, exit: s.base.clone().addScaledVector(s.out, 1.4), sway: 0 },
  }));

  return {
    things, sites,
    // Is a stone being stacked right now, and how far through its breath (0..1 in, 1..2 out)?
    get breath() { return cur ? breath : -1; },
    update(dt, t, P, audio, say, find) {
      const s = P.seat && sites.find((x) => x.pos === P.seat.key);
      const look = Math.abs(Math.atan2(Math.sin(P.yaw - lastYaw), Math.cos(P.yaw - lastYaw))) + Math.abs(P.pitch - lastPitch); lastYaw = P.yaw; lastPitch = P.pitch;
      calm = look / Math.max(dt, 1e-3) > .25 ? 0 : Math.min(calm + dt, 9);
      if (!s || P.sit < .95 || save.cairns[s.i] >= N) { if (cur) { cur.stone.m.visible = false; cur = null; } return; }
      if (!cur) { if ((wait -= dt) > 0) return; const st = s.stones[save.cairns[s.i]]; cur = { s, stone: st, t: 0 }; breath = 0; st.m.visible = true; }
      const st = cur.stone, from = s.base.clone().addScaledVector(s.out, .55).add(V3(.25, 0, 0)).setY(s.base.y + .05); cur.t += dt;
      const lift = clamp(cur.t / 1.4), e = lift * lift * (3 - 2 * lift);
      if (lift >= 1) breath += calm > .4 ? dt / (breath < 1 ? IN : OUT) : -dt * .15; // looking around: it waits, drifting gently back up
      breath = Math.max(0, breath);
      const hover = breath < 1 ? .12 + .08 * Math.sin(breath * Math.PI / 2) : .2 * (1 - (breath - 1)) ** 1.6, wob = calm > .4 ? .01 : .035;
      tmp.copy(st.rest).add(V3(Math.sin(t * 2.1) * wob * (1 - Math.min(breath, 1.8) / 2), hover, Math.cos(t * 1.7) * wob * (1 - Math.min(breath, 1.8) / 2)));
      st.m.position.lerpVectors(from, tmp, e);
      const turn = clamp(breath / 1.6); st.m.rotation.set(st.tilt[0] * turn + Math.sin(t * 1.3) * .05 * (1 - turn), st.ry + (1 - turn) * .8, st.tilt[1] * turn);
      if (breath >= 2) { // it found its place
        st.m.position.copy(st.rest); st.m.rotation.set(st.tilt[0], st.ry, st.tilt[1]); audio.clack(.8 + rnd(.3)); save.cairns[s.i]++; persist(); cur = null; wait = 1.6;
        if (first) { first = false; say('Like that. Take the next one when you are ready.', 4); }
        if (save.cairns[s.i] >= N) { audio.chime(); find('A cairn of your own'); say('Nine stones, balanced. It will still be here tomorrow.', 6); }
      }
    },
  };
}
