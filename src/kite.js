// A kite on the wide north-east beach. Take the spool and it climbs on the sea breeze; it goes where you look, a little
// later. You can walk about with it, and it never crashes: when you have had enough it comes back down to its post.
import * as THREE from 'three';
import { A0, U, V3, Mesher, patch, ground, clamp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';
import { limb } from './models.js';
import { placeOnSand } from './place.js';

const LINE = 17, TAIL = 22, GAP = .2, NL = 26, WIND = V3(.87, 0, -.5).normalize(), WAZ = Math.atan2(WIND.z, WIND.x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TOP = .72, LOW = -1.05, WIDE = .74, SHOULDER = .16; // the diamond, in metres

export function buildKite(scene) {
  const S = placeOnSand(A0 - 2.36, -9, 4), M = new Mesher(), wood = '#a99a86', dbl = { vertexColors: true, side: THREE.DoubleSide };
  // ---- The post: driftwood, with a peg for the spool ----
  limb(M, [[0, -.5, 0], [.02, .6, .01], [-.01, 1.3, 0]], .06, .045, wood, 9); limb(M, [[0, 1.02, 0], [.2, 1.06, 0]], .014, .012, '#8b7a64', 6); for (let i = 0; i < 5; i++) M.add(new THREE.TorusGeometry(.056, .008, 5, 14), { pos: [.012, .8 + i * .016, .005], rot: [Math.PI / 2, 0, 0], color: '#d9c9a4' });
  const post = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial(dbl), { key: 'kitepost', bump: [1.1, .7], frag: 'diffuseColor.rgb*=.65+.6*tri(vL*vec3(4.,.7,4.),normalize(vNormal*mat3(viewMatrix)),.8).r;' })); post.position.set(S.x, S.y, S.z); post.rotation.y = S.ry; post.castShadow = post.receiveShadow = true; scene.add(post);
  solid('c', { x: S.x, z: S.z, r: .1, y0: S.y - 1, y1: S.y + 1.3, step: 0 });

  // ---- The kite: four panels of ripstop bellied by the wind, two spars and a hem. Nose +y, front +z ----
  const K = new Mesher(), n = 9, cols = ['#e8553f', '#f6c445', '#2a9d9a', '#f4ead8'];
  const P = (qx, qy, i, j) => { const u = i / n, v = j / n, y1 = qy > 0 ? TOP : LOW, x = u * (1 - v) * WIDE, y = SHOULDER + v * (y1 - SHOULDER); return V3(qx * x, y, -.13 * (x / WIDE) ** 1.4 - .05 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)); };
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([qx, qy], k) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K.quad(P(qx, qy, i, j), P(qx, qy, i + 1, j), P(qx, qy, i + 1, j + 1), P(qx, qy, i, j + 1), i === n - 1 ? '#f4ead8' : cols[k]); });
  limb(K, [[0, TOP, -.012], [0, LOW, -.012]], .009, .009, '#6b5236', 6); limb(K, [-1, -.5, 0, .5, 1].map((x) => [x * WIDE, SHOULDER, -.13 * Math.abs(x) ** 1.4 - .012]), .008, .008, '#6b5236', 6);
  const kite = new THREE.Mesh(K.build(), patch(new THREE.MeshLambertMaterial(dbl), { key: 'kite', frag: 'totalEmissiveRadiance+=diffuseColor.rgb*(uLight*uDay*.16+uHorizon*.12);' })); kite.castShadow = true; kite.frustumCulled = false; scene.add(kite);

  // ---- The tail: a ribbon that follows the kite, with little bows ----
  const tail = Array.from({ length: TAIL }, () => V3()), rib = new THREE.BufferGeometry(), rp = new Float32Array(TAIL * 6), idx = []; for (let i = 0; i < TAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  rib.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rib.setIndex(idx); const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: true }), ribbon = new THREE.Mesh(rib, flat); ribbon.frustumCulled = false; scene.add(ribbon);
  const B = new Mesher(); for (const q of [-1, 1]) B.quad(V3(0, .012, 0), V3(q * .13, .06, .02), V3(q * .13, -.06, -.02), V3(0, -.012, 0), '#ffffff'); const bows = new THREE.InstancedMesh(B.build(), patch(new THREE.MeshLambertMaterial(dbl), { key: 'kitebow' }), 6); bows.frustumCulled = false; for (let i = 0; i < 6; i++) bows.setColorAt(i, new THREE.Color(cols[i % 3])); scene.add(bows);

  // ---- The spool and the line ----
  const R = new Mesher(), rod = new THREE.CylinderGeometry(1, 1, 1, 14); R.add(rod, { rot: [0, 0, Math.PI / 2], scale: [.013, .25, .013], color: '#8a6a46' }); R.add(rod, { rot: [0, 0, Math.PI / 2], scale: [.03, .085, .03], color: '#f1ead9' }); for (const q of [-1, 1]) R.add(rod, { pos: [q * .047, 0, 0], rot: [0, 0, Math.PI / 2], scale: [.043, .009, .043], color: '#b58c5c' });
  const spool = new THREE.Mesh(R.build(), patch(new THREE.MeshLambertMaterial(dbl), { key: 'spool' })); scene.add(spool);
  const lg = new THREE.BufferGeometry(), lp = new Float32Array(NL * 3); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); const string = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#efe9da', transparent: true, opacity: .6 })); string.frustumCulled = false; string.visible = false; scene.add(string);

  const home = V3(...((p) => [p[0], S.y + 1.0, p[1]])(S.w(-.1, -.2))), peg = V3(...((p) => [p[0], S.y + 1.075, p[1]])(S.w(.15, 0))), lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, S.ry + Math.PI, .06, 'YXZ'));
  const grab = V3(S.x, S.y + 1.1, S.z), hand = V3(), pos = home.clone(), prev = V3(), X = V3(), Y = V3(), Z = V3(), m4 = new THREE.Matrix4(), want = new THREE.Quaternion(), O = new THREE.Object3D(), here = V3(); spots.kite = grab;
  let state = 'rest', L = 0, az = WAZ, el = .3, va = 0, ve = 0, back = 0, T = 0, flap = 1, told = false; const from = V3(), fq = new THREE.Quaternion(); kite.position.copy(home); kite.quaternion.copy(lie); tail.forEach((p, i) => p.copy(home).add(V3(0, LOW - i * GAP, 0)));
  const land = () => { state = 'back'; back = 0; from.copy(pos); fq.copy(kite.quaternion); };
  return {
    pos, at: S, get state() { return state; },
    things: [
      { label: 'Fly the kite', get pos() { return state === 'rest' ? grab : null; }, r: 2.3, act: (o) => { state = 'fly'; L = 1.5; az = WAZ; el = .45; va = ve = 0; T = 0; const P = o.player; P.yaw += wrap(Math.atan2(-WIND.x, -WIND.z) - P.yaw); P.pitch = .4; o.audio.sow(); o.say('Up it goes. It follows where you look, in its own time.', 5); } },
      { label: 'Bring the kite down', get pos() { return state === 'fly' && T > 3 ? here : null; }, r: 2, act: (o) => { land(); o.say('Down it comes. Same wind again tomorrow.', 3.5); } }],
    update(dt, t, P, cam, audio, find, say) {
      here.copy(P.pos); const near = P.pos.distanceTo(pos) < 130; kite.visible = ribbon.visible = bows.visible = near; if (!near && state === 'rest') return; prev.copy(pos); const gust = U.uWind.value;
      if (state === 'fly') {
        if (P.mode === 'swim' || P.ride || P.board || P.tube) { land(); say('The kite drifts back to its post by itself.', 4); }
        T += dt; L += (LINE - L) * (1 - Math.exp(-dt * .55)); hand.set(.2, -.33, -.62).applyQuaternion(cam.quaternion).add(cam.position);
        const look = Math.atan2(-Math.cos(P.yaw), -Math.sin(P.yaw)), ta = WAZ + clamp(wrap(look - WAZ), -1.15, 1.15), te = P.pitch > .28 ? clamp(P.pitch, .4, 1.2) : .62; // it stays downwind of you
        va += ((ta - az) * 1.5 - va * 1.25 + (Math.sin(t * .9) * .1 + Math.sin(t * 2.3 + 1) * .12) * (.4 + gust)) * dt; ve += ((te - el) * 1.7 - ve * 1.4 + Math.sin(t * 1.3 + 2) * .1 * (.4 + gust)) * dt; az += va * dt; el = clamp(el + ve * dt, .25, 1.3);
        pos.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); Z.copy(pos).negate(); pos.multiplyScalar(L).add(hand); pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 1.6);
        X.set(0, 1, 0).cross(Z).normalize(); Y.copy(Z).cross(X); const a = clamp(-va * 1.5 + Math.sin(t * 3.1) * .05, -1.1, 1.1); X.multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); Z.addScaledVector(V3(0, -1, 0), .35).normalize(); X.addScaledVector(Z, -X.dot(Z)).normalize(); Y.copy(Z).cross(X); // nose up, leaning into its turns
        want.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); kite.quaternion.slerp(want, 1 - Math.exp(-dt * 5));
        spool.position.copy(hand); spool.scale.setScalar(.6); spool.quaternion.copy(cam.quaternion);
        if ((flap -= dt * (.4 + gust + Math.abs(va) * 3)) < 0) { flap = .25 + Math.random() * .7; audio.flap(.5 + Math.min(1, Math.abs(va) * 2)); }
        if (!told && T > 5) { told = true; find('Flying a kite'); }
      } else {
        if (state === 'back') { back = Math.min(1, back + dt / 4.5); const k = back * back * (3 - 2 * back); pos.lerpVectors(from, home, k); pos.y += Math.sin(Math.PI * k) * 1.5; kite.quaternion.slerpQuaternions(fq, lie, k); if (back === 1) state = 'rest'; }
        else pos.copy(home); spool.position.copy(peg); spool.scale.setScalar(1); spool.rotation.set(0, S.ry, 0); hand.copy(peg);
      }
      const size = 1 + .4 * clamp((pos.distanceTo(home) - 1) / 6); kite.scale.setScalar(size); kite.position.copy(pos);
      // Each bit of tail trails the one before it, down and away on the wind
      const fly = state === 'rest' ? .12 : 1; tail[0].set(0, LOW * size, 0).applyQuaternion(kite.quaternion).add(pos);
      for (let i = 1; i < TAIL; i++) { const p = tail[i], q = tail[i - 1]; p.addScaledVector(WIND, dt * 2.2 * fly * (.5 + gust)); p.y -= dt * 2.6; p.x += Math.sin(t * 5 - i * .55) * dt * .9 * fly; p.z += Math.cos(t * 4.3 - i * .5) * dt * .9 * fly; X.copy(p).sub(q); const l = X.length() || 1; p.copy(q).addScaledVector(X, GAP / l); p.y = Math.max(p.y, ground(p.x, p.z) + .02); }
      Y.set(1, 0, 0).applyQuaternion(kite.quaternion); for (let i = 0; i < TAIL; i++) { const w = .028 * (1 - i / TAIL * .5), a = Math.sin(t * 3 - i * .6) * .8, c = Math.cos(a) * w, s = Math.sin(a) * w, p = tail[i]; rp.set([p.x + Y.x * c, p.y + s, p.z + Y.z * c, p.x - Y.x * c, p.y - s, p.z - Y.z * c], i * 6); } rib.attributes.position.needsUpdate = true;
      flat.color.setRGB(.78, .7, .56).multiplyScalar(.12 + .75 * U.uDay.value);
      for (let i = 0; i < 6; i++) { const p = tail[3 + i * 3]; O.position.copy(p); O.quaternion.copy(kite.quaternion); O.rotateZ(Math.sin(t * 4 - i) * .4); O.scale.setScalar(1); O.updateMatrix(); bows.setMatrixAt(i, O.matrix); } bows.instanceMatrix.needsUpdate = true;
      string.visible = state !== 'rest'; if (string.visible) { X.set(0, SHOULDER, .02).applyQuaternion(kite.quaternion).add(pos); const sag = hand.distanceTo(X) * .02; for (let i = 0; i < NL; i++) { const u = i / (NL - 1); lp[i * 3] = hand.x + (X.x - hand.x) * u; lp[i * 3 + 1] = hand.y + (X.y - hand.y) * u - 4 * u * (1 - u) * sag; lp[i * 3 + 2] = hand.z + (X.z - hand.z) * u; } lg.attributes.position.needsUpdate = true; string.material.color.setRGB(.9, .87, .8).multiplyScalar(.2 + .8 * U.uDay.value); }
    },
  };
}
