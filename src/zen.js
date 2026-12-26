// A zen sand garden beside the hut. Sit down and the wooden rake follows your gaze: look slowly along the sand and it
// draws its lines behind it. Nothing is ever finished or wrong; the wind smooths the sand again, and rain does it faster.
import * as THREE from 'three';
import { A0, U, V3, at, ground, patch, lumpy, Mesher, clamp, lerp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const W = 4.8, D = 3.2, TW = 480, TH = 320, TINE = .09, HALF = .27, PX = TW / W; // the bed in metres, its height map, and the rake
const STONES = [[-1.35, .42, .36], [-.72, .9, .2], [1.5, -.3, .27]];
export const ZEN = (() => { const a = A0 + .47, [x, z] = at(a, -10.5); return { a, x, z }; })();

export function buildZen(scene) {
  const out = V3(Math.cos(ZEN.a), 0, Math.sin(ZEN.a)), side = V3(out.z, 0, -out.x), ry = Math.atan2(out.x, out.z);
  const w = (x, z, y = 0) => V3(ZEN.x, y, ZEN.z).addScaledVector(side, x).addScaledVector(out, z);
  let by = -9; for (let x = -W / 2; x <= W / 2; x += .4) for (let z = -D / 2; z <= D / 2; z += .4) { const p = w(x, z); by = Math.max(by, ground(p.x, p.z)); } by += .05;
  const grp = new THREE.Group(); grp.position.set(ZEN.x, by, ZEN.z); grp.rotation.y = ry; scene.add(grp);

  // ---- The sand: a height map that the rake writes into ----
  const H = new Float32Array(TW * TH).fill(.5), px = new Uint8Array(TW * TH), tex = new THREE.DataTexture(px, TW, TH, THREE.RedFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.unpackAlignment = 1;
  const comb = (off) => .5 + .5 * Math.cos(off / TINE * 6.2832), show = () => { for (let i = 0; i < H.length; i++) px[i] = H[i] * 255; tex.needsUpdate = true; };
  // Straight lines along the bed and rings round the stones, as somebody left it this morning
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
    const x = (i + .5) / PX - W / 2, z = (j + .5) / PX - D / 2; let h = comb(z), best = 9;
    for (const [sx, sz, r] of STONES) { const d = Math.hypot(x - sx, z - sz) - r; if (d < best) { best = d; if (d < TINE * 4.5) h = comb(d - TINE / 2); } }
    H[j * TW + i] = h;
  }
  show();
  // Draw the comb from a to b; what was there before is raked over
  const rake = (ax, az, bx, bz, dx, dz) => {
    const len = (bx - ax) * dx + (bz - az) * dz, m = HALF + .03, f = (v, s, n) => clamp(Math.floor((v + s / 2) * PX), 0, n - 1);
    for (let j = f(Math.min(az, bz) - m, D, TH); j <= f(Math.max(az, bz) + m, D, TH); j++) for (let i = f(Math.min(ax, bx) - m, W, TW); i <= f(Math.max(ax, bx) + m, W, TW); i++) {
      const x = (i + .5) / PX - W / 2 - ax, z = (j + .5) / PX - D / 2 - az, u = x * dx + z * dz, v = x * dz - z * dx; if (u < -.012 || u > len + .012 || Math.abs(v) > HALF) continue;
      const k = clamp((HALF - Math.abs(v)) / .03), q = j * TW + i; H[q] = lerp(H[q], comb(v), k); px[q] = H[q] * 255;
    }
    tex.needsUpdate = true;
  };
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), patch(new THREE.MeshLambertMaterial({ color: '#d8cbb0' }), {
    key: 'zensand', uniforms: { uRake: { value: tex }, uSide: { value: side }, uOut: { value: out } }, fhead: 'uniform sampler2D uRake; uniform vec3 uSide,uOut;',
    frag: `vec2 ruv=vL.xz/vec2(${W.toFixed(1)},${D.toFixed(1)})+.5; float rh=texture2D(uRake,ruv).r; diffuseColor.rgb*=(.80+.26*rh)*(.93+.14*texture2D(uNoise,vL.xz*5.).g);`,
    normal: `{ vec2 e=vec2(${(1 / TW).toFixed(6)},${(1 / TH).toFixed(6)}); float gx=texture2D(uRake,ruv+vec2(e.x,0.)).r-texture2D(uRake,ruv-vec2(e.x,0.)).r, gz=texture2D(uRake,ruv+vec2(0.,e.y)).r-texture2D(uRake,ruv-vec2(0.,e.y)).r;
      vec2 gr=(texture2D(uNoise,vL.xz*9.).ba-.5)*.25; normal=normalize((viewMatrix*vec4(vec3(0.,1.,0.)-uSide*(gx*.8+gr.x)-uOut*(gz*.8+gr.y),0.)).xyz); }`,
  }));
  sand.receiveShadow = true; grp.add(sand);

  // ---- Weathered beams round it, and three mossy stones ----
  const M = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), wood = ['#8d7a62', '#99866c', '#857259', '#917e66'];
  for (const q of [-1, 1]) { M.add(box, { pos: [0, -.25, q * (D / 2 + .07)], scale: [W + .32, .64, .14], color: wood[q + 1] }); M.add(box, { pos: [q * (W / 2 + .07), -.26, 0], scale: [.14, .64, D], color: wood[q + 2] }); }
  const frame = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'zenwood', bump: [.5, .5, 1], frag: 'vec4 k=tri(vL*vec3(1.,7.,1.),normalize(vNormal*mat3(viewMatrix)),.6); diffuseColor.rgb*=.62+.6*k.r;' }));
  const S = new Mesher(); STONES.forEach(([x, z, r], i) => S.add(lumpy(4, .3, 1.5, 140 + i * 7), { pos: [x, r * [.35, .2, .3][i], z], scale: [r * 1.02, r * [1.25, .75, .9][i], r * .98], rot: [0, i * 2, 0], color: ['#77746c', '#85817a', '#6c6a66'][i] }));
  const rocks = new THREE.Mesh(S.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'zenstone', bump: [.7, .9, 1], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k=tri(vL,rn,1.2); diffuseColor.rgb*=.6+.7*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.15,.04)*(.7+.8*k.g),smoothstep(.45,.75,rn.y*.6+k.g*.55)*.75); /* moss on top */` }));
  for (const m of [frame, rocks]) { m.castShadow = m.receiveShadow = true; grp.add(m); }
  solid('b', { x: ZEN.x, z: ZEN.z, hx: W / 2 + .14, hz: D / 2 + .14, y0: by - 1, y1: by, ry, step: 1 });
  STONES.forEach(([x, z, r], i) => { const p = w(x, z); solid('e', { x: p.x, y: by + r * .3, z: p.z, a: r, b: r, c: r, step: .2 }); });

  // ---- The rake: a head with six wooden teeth on a long bamboo handle ----
  const R = new Mesher(); R.add(box, { pos: [0, .1, 0], scale: [HALF * 2 + .06, .05, .05], color: '#a5834f' });
  for (let i = 0; i < 6; i++) R.add(new THREE.ConeGeometry(.014, .1, 6).rotateX(Math.PI), { pos: [(i - 2.5) * TINE, .035, 0], color: '#8d6c3e' });
  const wm = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'zenrake', bump: [1.2, .3, 1] }), head = new THREE.Mesh(R.build(), wm), C = new Mesher(), LEN = 3.2;
  C.add(new THREE.CylinderGeometry(.014, .017, LEN, 9).translate(0, LEN / 2, 0), { color: '#c2a567' }); for (let y = .2; y < LEN; y += .27) C.add(new THREE.CylinderGeometry(.018, .018, .012, 9), { pos: [0, y, 0], color: '#9a7f48' });
  const pole = new THREE.Mesh(C.build(), wm); head.castShadow = pole.castShadow = true; scene.add(head, pole);

  const eye = w(0, -D / 2 - .5, by + 1.28), seatPos = w(0, -D / 2 - .4, by + .5), UP = V3(0, 1, 0), hand = V3(), hd = V3(), v = V3(), q = new THREE.Quaternion(), rest = { x: 1.75, z: -D / 2 - .42 };
  const restY = (() => { const p = w(rest.x, rest.z); return ground(p.x, p.z) - by + .02; })(); spots.zen = seatPos;
  let hx = rest.x, hz = rest.z, hy = restY, dx = 1, dz = 0, lx = 0, lz = 0, down = false, raked = 0, met = false, fade = 0, drawn = 0, pull = 0, hold = 0;
  const things = [{ label: 'Rake the sand', pos: seatPos, r: 2.1, say: 'Look slowly along the sand, and the rake follows.', seat: { at: () => eye, yaw: Math.atan2(-out.x, -out.z), pitch: -.62, exit: w(0, -D / 2 - .9, by), sway: 0 } }];
  return {
    things, by, H, get raked() { return raked; }, get down() { return down; },
    update(dt, t, P, audio, find, say) {
      const near = Math.hypot(P.pos.x - ZEN.x, P.pos.z - ZEN.z); grp.visible = head.visible = pole.visible = near < 130 && U.uUnder.value < .5;
      // The wind takes the lines away in about ten minutes, rain in two or three
      if ((fade += dt) > 3) { const k = 1 - Math.exp(-fade * (.0045 + .016 * U.uRain.value)); fade = 0; for (let i = 0; i < H.length; i++) H[i] += (.5 - H[i]) * k; if (near < 60) show(); }
      const here = P.seat && P.seat.key === seatPos && P.sit > .9; let sp = 0;
      if (here) {
        const c = Math.cos(P.pitch), ry0 = Math.sin(P.pitch); v.set(-Math.sin(P.yaw) * c, ry0, -Math.cos(P.yaw) * c); const k = ry0 < -.1 ? (eye.y - by) / -ry0 : 99, gx = eye.x + v.x * k - ZEN.x, gz = eye.z + v.z * k - ZEN.z;
        let tx = gx * side.x + gz * side.z, tz = gx * out.x + gz * out.z; const on = Math.abs(tx) < W / 2 + .7 && Math.abs(tz) < D / 2 + .7;
        tx = clamp(tx, -W / 2 + .31, W / 2 - .31); tz = clamp(tz, -D / 2 + .31, D / 2 - .31);
        for (const [sx, sz, r] of STONES) { const d = Math.hypot(tx - sx, tz - sz), m = r + HALF + .03; if (d < m) { tx = sx + (tx - sx) / (d || 1) * m; tz = sz + (tz - sz) / (d || 1) * m; } }
        hold = Math.min(1, hold + dt / 1.2); down = on && hold === 1;
        if (on) { // follow the gaze, unhurried
          const ex = tx - hx, ez = tz - hz, l = Math.hypot(ex, ez), st = Math.min(l * (1 - Math.exp(-dt * 5)), (down ? 1.15 : 3) * dt); if (l > 1e-4) { hx += ex / l * st; hz += ez / l * st; }
          for (const [sx, sz, r] of STONES) { const d = Math.hypot(hx - sx, hz - sz), m = r + HALF * .8; if (d < m) { hx = sx + (hx - sx) / (d || 1) * m; hz = sz + (hz - sz) / (d || 1) * m; } }
          sp = l > .015 ? st / Math.max(dt, 1e-3) : 0;
        }
        hy = lerp(hy, down ? 0 : .22, 1 - Math.exp(-dt * 7));
        const mx = hx - lx, mz = hz - lz, ml = Math.hypot(mx, mz);
        if (!down || hy > .05) { lx = hx; lz = hz; } else if (ml > .018) {
          const nx = mx / ml, nz = mz / ml, turn = Math.min(1, ml / .09), s = dx * nx + dz * nz < -.3 ? -1 : 1; // pushing back does not flip the rake round
          dx = lerp(dx * s, nx, turn); dz = lerp(dz * s, nz, turn); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          rake(lx, lz, hx, hz, dx, dz); lx = hx; lz = hz; raked += ml; drawn += ml;
          if (raked > 7 && !met) { met = true; find('Raked sand'); say('Line after line. The wind will smooth them again, and that is fine.', 6); }
        }
      } else { hold = 0; down = false; const k = 1 - Math.exp(-dt * 2.5); hx = lerp(hx, rest.x, k); hz = lerp(hz, rest.z, k); hy = lerp(hy, restY, k); dx = lerp(dx, 0, k); dz = lerp(dz, 1, k); lx = hx; lz = hz; }
      pull = lerp(pull, down && hy < .06 ? clamp(sp / .9) : 0, 1 - Math.exp(-dt * 8)); audio.rake(pull);
      hd.copy(w(hx, hz, by + hy)); head.position.copy(hd); head.rotation.set(0, Math.atan2(side.x * dx + out.x * dz, side.z * dx + out.z * dz), 0);
      if (here) hand.copy(eye).addScaledVector(side, .3 * Math.sign(side.x * -Math.cos(P.yaw) + side.z * Math.sin(P.yaw)) * -1).setY(eye.y - .42); else hand.copy(w(rest.x - 2, rest.z, by + restY + .02));
      hd.y += .1; v.subVectors(hand, hd).normalize(); pole.position.copy(hd); pole.quaternion.slerp(q.setFromUnitVectors(UP, v), here ? 1 - Math.exp(-dt * 10) : 1 - Math.exp(-dt * 4));
    },
  };
}
