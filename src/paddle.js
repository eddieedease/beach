// A paddle board, moored beside the end of the jetty. Stand on it, and paddle round the island as slowly as you like.
// W paddles towards where you look, A and D turn. Stop, and it glides on for a while and rocks with the swell.
import * as THREE from 'three';
import { U, GLSL, V3, Mesher, patch, ground, waveH, clamp, lerp } from './core.js';
import { resolve } from './collide.js';
import { jetty, spots } from './land.js';

const LEN = 1.62, WID = .41, STAND = 1.62, UP = V3(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function boardGeo() { // long rounded shape along z, nose at -z and a little turned up
  const n = 48, m = 20, p = [], c = [], ix = [], col = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 - 1, w = WID * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 2.3 : 3.6)), .6), h = .062 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 7), .5), lift = .13 * Math.pow(Math.max(0, -t - .35) / .65, 2) + .02 * Math.max(0, t - .7);
    for (let j = 0; j <= m; j++) {
      const a = j / m * Math.PI * 2, cx = Math.cos(a), sy = Math.sin(a), x = w * Math.sign(cx) * Math.abs(cx) ** .7, y = h * Math.sign(sy) * Math.abs(sy) ** .6;
      p.push(x, y + lift, t * LEN); const top = sy > .25, ax = Math.abs(x);
      col.set(!top ? '#e9dcc0' : t > -.42 && t < .72 && ax < w * .8 ? (Math.abs(((t * 9) % 1 + 1) % 1 - .5) < .05 ? '#3f8f8a' : '#4fa39c') : ax < .018 ? '#8a5f3a' : ax < .1 ? '#c99a63' : '#efe3c8'); c.push(col.r, col.g, col.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function buildPaddle(scene) {
  const mat = (key) => patch(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 45, specular: '#3a3a3a' }), { key, frag: 'diffuseColor.rgb*=.8+.35*texture2D(uNoise,vL.xz*.9+vL.y).r;' });
  const g = new THREE.Group(), hull = new THREE.Mesh(boardGeo(), mat('supboard')); hull.castShadow = hull.receiveShadow = true; g.add(hull); g.rotation.order = 'YXZ'; scene.add(g);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.012, .2, .16), new THREE.MeshLambertMaterial({ color: '#35443f' })); fin.position.set(0, -.13, LEN * .74); g.add(fin);
  // The paddle: its middle at the origin, the handle up and the blade down
  const M = new Mesher(), cy = new THREE.CylinderGeometry(1, 1, 1, 10);
  M.add(cy, { pos: [0, .13, 0], scale: [.0145, 1.5, .0145], color: '#b98a55' }); M.add(cy, { pos: [0, .89, 0], rot: [0, 0, Math.PI / 2], scale: [.016, .11, .016], color: '#7b5230' });
  M.add(new THREE.SphereGeometry(1, 18, 14), { pos: [0, -.79, 0], scale: [.092, .225, .013], color: (o) => (o.y < -.45 ? '#efe3c8' : '#a9743f') });
  const oar = new THREE.Mesh(M.build(), mat('supoar')); oar.castShadow = true; g.add(oar);

  // Rings where the blade goes in and comes out
  const N = 16, rg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); rg.index = pl.index; rg.attributes.position = pl.attributes.position; rg.attributes.uv = pl.attributes.uv;
  const aR = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(9), 4); rg.setAttribute('aR', aR); rg.instanceCount = N;
  const rings = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'attribute vec4 aR; varying vec2 vQ; varying float vA; void main(){ vQ=position.xz; vA=aR.w; gl_Position=projectionMatrix*viewMatrix*vec4(aR.xyz+position*(.12+.62*sqrt(aR.w)),1.); }',
    fragmentShader: `varying vec2 vQ; varying float vA; ${GLSL} void main(){ if(vA>=1.) discard; float d=length(vQ), r=exp(-pow((d-.82)/.07,2.))+.5*exp(-pow((d-.52)/.06,2.)); gl_FragColor=vec4(uHorizon*.8+uLight*.25,r*(1.-vA)*(1.-vA)*.5); }` }));
  rings.frustumCulled = false; rings.renderOrder = 11; scene.add(rings); let ri = 0; const life = new Float32Array(N).fill(9), rp = Array.from({ length: N }, () => V3());
  const tmp = V3(), ring = () => { oar.localToWorld(tmp.set(0, -.75, 0)); rp[ri].copy(tmp); life[ri] = 0; ri = (ri + 1) % N; };

  const home = V3(jetty.ex - jetty.ux * 3.4 + jetty.uz * 2.0, 0, jetty.ez - jetty.uz * 3.4 - jetty.ux * 2.0), homeYaw = Math.atan2(-jetty.ux, -jetty.uz);
  const s = { p: home.clone(), yaw: homeYaw, v: 0, turn: 0, y: 0, pitch: 0, roll: 0, ph: 0, side: 1, n: 0, work: 0, on: false, t: 0, from: V3(), wet: false, sweep: 0, last: 0, still: 0, away: 0 };
  spots.paddle = s.p; let P = null, met = false, round = false, floated = false, clock = 0, audio = null;
  const fwd = V3(), side = V3(), A = V3(), B = V3(), dir = V3(), was = V3(), body = V3(), vel = V3();

  function float(dt, t) { // rest on the water under nose, tail and both edges
    fwd.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)); side.set(-fwd.z, 0, fwd.x); const { x, z } = s.p, h = (a, b) => waveH(x + fwd.x * a + side.x * b, z + fwd.z * a + side.z * b, t);
    const n = h(1.1, 0), b = h(-1.1, 0), l = h(0, -.5), r = h(0, .5), k = 1 - Math.exp(-dt * 6), breath = Math.sin(t * .9) * .012;
    s.y = lerp(s.y, (n + b + l + r) / 4 + .055, 1 - Math.exp(-dt * 9)); s.pitch = lerp(s.pitch, clamp(Math.atan2(n - b, 2.2), -.4, .4), k); s.roll = lerp(s.roll, clamp(Math.atan2(r - l, 1), -.22, .22) + breath + s.lean, k);
    g.position.set(x, s.y, z); g.rotation.set(s.pitch, s.yaw, s.roll); g.updateMatrixWorld();
  }
  s.lean = 0;
  // Where the paddle is in a stroke: it goes in ahead of you, comes past your feet, lifts and swings forward again
  function stroke(dt) {
    const w = s.work, q = s.side, c = s.ph, pull = c < .56, k = pull ? c / .56 : (c - .56) / .44, e = k * k * (3 - 2 * k), dirz = s.back ? -1 : 1;
    const z = (pull ? lerp(-1.0, .22, k) : lerp(.22, -1.0, e)) * dirz + (s.back ? -.35 : 0), y = pull ? -.36 + .1 * Math.abs(k - .5) : -.3 + .52 * Math.sin(k * Math.PI);
    A.set(q * .2, 1.24 - .1 * (pull ? k : 1 - e), -.42 + (pull ? .16 * k : .16 * (1 - e)) * dirz); B.set(q * (.56 + .1 * (pull ? 0 : Math.sin(k * Math.PI))), y, z);
    A.lerp(tmp.set(-.34, .93, -.62), 1 - w); B.lerp(tmp.set(.78, .62, -.86), 1 - w); // at rest it lies across, in front of you
    A.lerp(tmp.set(.2, .1, -.62), 1 - s.hold); B.lerp(tmp.set(.12, .1, 1.05), 1 - s.hold); // with nobody aboard it lies on the deck
    dir.subVectors(A, B).normalize(); oar.quaternion.setFromUnitVectors(UP, dir); oar.position.copy(B).addScaledVector(dir, .79);
  }
  s.hold = 0;

  function paddle(dt, mx, mz, fast, t) {
    s.t = Math.min(1, s.t + dt / .9); const want = Math.abs(mz) > .1 || Math.abs(mx) > .1; s.back = mz < -.1; s.hold = Math.min(1, s.hold + dt * 1.6);
    // Paddle to where you look; A and D turn board and view together
    let tr = 0; if (Math.abs(mx) > .1) tr = -mx * .75; else if (mz > .1) tr = clamp(wrap(P.yaw - s.yaw) * 1.1, -.7, .7);
    s.turn = lerp(s.turn, tr, 1 - Math.exp(-dt * 2.2)); s.yaw += s.turn * dt; if (Math.abs(mx) > .1) P.yaw += s.turn * dt;
    s.work = clamp(s.work + (want ? dt * 3 : -dt * 1.6)); let push = 0;
    if (want || (s.ph > .02 && s.work > .3)) {
      const o = s.ph; s.ph += dt / (fast ? 1.15 : 1.65); if (o < .06 && s.ph >= .06) { ring(); audio?.paddle(fast ? 1 : .7); } if (o < .56 && s.ph >= .56) { ring(); audio?.paddle(.3); }
      if (s.ph >= 1) { s.ph = want ? s.ph - 1 : 0; const turnSide = Math.abs(s.turn) > .3 ? (s.turn > 0 ? 1 : -1) : 0; if (turnSide) { s.side = turnSide; s.n = 0; } else if (++s.n >= 4) { s.n = 0; s.side *= -1; } }
      if (s.ph < .56) push = Math.sin(s.ph / .56 * Math.PI);
    }
    const f = Math.abs(mz) > .1 ? clamp(mz, -.6, 1) : Math.abs(mx) > .1 ? .25 : 0;
    s.v += (push * f * (fast ? 6.6 : 4.4) - s.v * (.42 + .05 * Math.abs(s.v))) * dt; s.lean = lerp(s.lean, -s.side * .03 * push - s.turn * .05, 1 - Math.exp(-dt * 4));
    was.copy(s.p); s.p.x -= Math.sin(s.yaw) * s.v * dt; s.p.z -= Math.cos(s.yaw) * s.v * dt;
    for (const o of [.95, 0, -.95]) { // rocks, posts and the jetty push it away
      body.set(s.p.x - Math.sin(s.yaw) * o, 1.62, s.p.z - Math.cos(s.yaw) * o); vel.set(0, 0, 0); const x = body.x, z = body.z; resolve(body, vel, false, 2.15, .45);
      if (body.x !== x || body.z !== z) { s.p.x += body.x - x; s.p.z += body.z - z; s.v *= Math.exp(-dt * 4); }
    }
    const dep = (q) => Math.max(ground(q.x, q.z), ground(q.x - Math.sin(s.yaw) * 1.1, q.z - Math.cos(s.yaw) * 1.1)); s.aground = dep(s.p) > -.24;
    if (s.aground && dep(s.p) >= dep(was)) { s.p.copy(was); s.v *= Math.exp(-dt * 8); }
    const R = Math.hypot(s.p.x, s.p.z), far = R - 235; if (far > 0) { s.p.x -= s.p.x / R * far * dt * 1.5; s.p.z -= s.p.z / R * far * dt * 1.5; }
    float(dt, t); stroke(dt);
    const e = s.t * s.t * (3 - 2 * s.t); tmp.set(0, STAND, .12); tmp.applyEuler(g.rotation).add(g.position); tmp.x = lerp(g.position.x, tmp.x, .5); tmp.z = lerp(g.position.z, tmp.z, .5); P.pos.lerpVectors(s.from, tmp, e); if (s.t < 1) P.pos.y += Math.sin(e * Math.PI) * .25;
    P.vel.set(-Math.sin(s.yaw) * s.v, 0, -Math.cos(s.yaw) * s.v); s.still = want ? 0 : s.still + dt;
  }

  const byJetty = () => { const dx = s.p.x - jetty.x, dz = s.p.z - jetty.z, along = clamp(dx * jetty.ux + dz * jetty.uz, 14, jetty.len - .7), qx = jetty.x + jetty.ux * along, qz = jetty.z + jetty.uz * along; return Math.hypot(s.p.x - qx, s.p.z - qz) < 3.4 ? [qx, qz] : null; };
  const depth = () => -ground(s.p.x, s.p.z);
  const at = V3();
  const thing = {
    board: true, r: 2.7, get wet() { return P?.mode === 'swim'; }, get pos() { return s.on ? P.pos : at.set(s.p.x, s.y + .9, s.p.z); },
    get label() { return !s.on ? 'Step onto the paddle board' : s.t < 1 ? '' : byJetty() ? 'Step onto the jetty' : depth() < 1.1 ? 'Step ashore' : 'Slip into the water'; },
    act(o) {
      if (!s.on) { s.on = true; s.t = 0; s.from.copy(P.pos); s.ph = 0; s.v = 0; s.turn = 0; s.angle = Math.atan2(s.p.z, s.p.x); s.gone = 0; P.board = s; P.mode = 'board'; P.vel.set(0, 0, 0); o.audio.paddle(1);
        if (!met) { met = true; o.find('The paddle board'); } o.say('Paddle towards where you look. The island is always on one side of you.', 5.5); return; }
      s.on = false; P.board = null; P.vel.set(0, 0, 0); const q = byJetty();
      if (q) { P.pos.set(q[0], jetty.y + 1.65, q[1]); P.mode = 'walk'; }
      else { const d = -ground(s.p.x + side.x * .95, s.p.z + side.z * .95); P.pos.set(s.p.x + side.x * .95, d < 1.1 ? 1.65 - d : .1, s.p.z + side.z * .95); P.mode = d < 1.1 ? 'walk' : 'swim'; o.audio.splash(d < 1.1 ? .3 : .6); }
    },
  };
  return {
    s, things: [thing], paddle: (dt, mx, mz, fast, t) => paddle(dt, mx, mz, fast, t), get roll() { return s.roll; },
    update(dt, t, pl, au, find, say) {
      P = pl; audio = au; clock = t;
      if (!s.on) {
        s.hold = Math.max(0, s.hold - dt * 2); s.work = Math.max(0, s.work - dt * 2); s.v *= Math.exp(-dt); s.lean *= Math.exp(-dt * 2); const d = Math.hypot(P.pos.x - s.p.x, P.pos.z - s.p.z);
        // Left behind somewhere far away? Somebody kindly brings it back to the jetty
        s.away = d > 75 && s.p.distanceTo(home) > 3 && Math.hypot(P.pos.x - home.x, P.pos.z - home.z) > 30 ? s.away + dt : 0; if (s.away > 25) { s.away = 0; s.p.copy(home); s.yaw = homeYaw; }
        if (d < 160) { float(dt, t); stroke(dt); }
      } else {
        const a = Math.atan2(s.p.z, s.p.x); s.gone += wrap(a - s.angle); s.angle = a;
        if (!round && Math.abs(s.gone) > Math.PI * 1.97) { round = true; find('All the way round'); say('All the way round the island, one stroke at a time.', 6); }
        if (!floated && s.still > 9 && s.t === 1 && depth() > 1.5) { floated = true; say('Paddle up. Just the water, tapping the board.', 5); }
      }
      let live = false; for (let i = 0; i < N; i++) { if (life[i] < 1) { life[i] += dt / 1.9; live = true; } aR.setXYZW(i, rp[i].x, live ? waveH(rp[i].x, rp[i].z, t) + .025 : 0, rp[i].z, life[i]); } rings.visible = live && U.uUnder.value < .5; aR.needsUpdate = live;
    },
  };
}
