// A manta cleaning station: a coral bommie in the current where tiny cleaner wrasse wait, and great mantas come to be
// cleaned. They circle slowly over it, wings rolling. Hang still near the bommie and they grow curious: their loops drift
// over you, close enough to see the spots on their bellies.
import * as THREE from 'three';
import { A0, V3, at, ground, patch, lumpy, Mesher, rnd, clamp, lerp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

export const STATION = (() => { const a = A0 - 2.3, [x, z] = at(a, 78); return { a, x, z, y: ground(x, z) }; })();

function mantaGeo() {
  const NX = 28, NZ = 10, pos = [], idx = [], side = [];
  for (const top of [1, -1]) {
    const o = pos.length / 3;
    for (let i = 0; i <= NX; i++) { const s = -1 + 2 * i / NX, a = Math.abs(s), zf = .62 - .78 * a ** 1.25, zb = -.55 + .4 * a ** .7, th = .16 * (1 - a) ** 1.3 + .004;
      for (let j = 0; j <= NZ; j++) { const k = j / NZ, z = lerp(zb, zf, k); pos.push(s * 1.9, top * th * Math.sin(Math.PI * k) ** .8 * (top > 0 ? 1 : .55) - a * a * .12, z * 1.5); side.push(top); } }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const A = o + i * (NZ + 1) + j, B = A + NZ + 1; if (top > 0) idx.push(A, A + 1, B, B, A + 1, B + 1); else idx.push(A, B, A + 1, B, B + 1, A + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildMantas(scene) {
  const { x: cx, z: cz, y: cy } = STATION;
  // ---- The bommie: a tall knuckle of old coral, crusted with colour ----
  const B = new Mesher();
  B.add(lumpy(4, .55, 1.6, 91), { pos: [0, 1.3, 0], scale: [2.5, 2.1, 2.2], color: (o) => (o.y > .5 ? '#7d6e5a' : '#5e5446') });
  for (let k = 0; k < 90; k++) { const a = rnd(6.283), e = rnd(-.2, 1.25), r = 2.3 * Math.cos(e) * rnd(.9, 1.05), s = rnd(.18, .45); B.add(lumpy(3, .6, 2.5, 92 + k % 30), { pos: [Math.cos(a) * r, 1.3 + 2.1 * Math.sin(e) * .95, Math.sin(a) * r * .9], scale: [s, s * .38, s], rot: [Math.sin(a) * (1.3 - e), 0, -Math.cos(a) * (1.3 - e)], color: ['#b47a84', '#b89a5a', '#7f9a66', '#8e78a8', '#b06a52', '#6a94a8', '#6f6a58'][k % 7] }); } /* crusts of coral and sponge following the rock */
  const bom = new THREE.Mesh(B.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'bommie', bump: [.5, 1.2, 1], frag: 'vec4 k=tri(vW*2.,normalize(vNormal*mat3(viewMatrix)),.9); diffuseColor.rgb*=.65+.6*k.r;' }));
  bom.position.set(cx, cy - .3, cz); bom.castShadow = bom.receiveShadow = true; scene.add(bom);
  solid('e', { x: cx, y: cy + 1.2, z: cz, a: 2.4, b: 2.2, c: 2.1 });
  const top = V3(cx, cy + 3.1, cz); spots.station = top;

  // ---- Cleaner wrasse: a busy little cloud of blue-and-black fish over the top ----
  const wn = 40, wr = new THREE.InstancedMesh(new THREE.ConeGeometry(.012, .08, 5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4fa8ff', emissive: '#0a2a50' }), wn);
  const wd = Array.from({ length: wn }, () => ({ a: rnd(6.283), r: rnd(.3, 1.6), h: rnd(-.2, .8), s: rnd(.4, 1.2) * (rnd() < .5 ? 1 : -1) })); scene.add(wr);

  // ---- The mantas ----
  const mk = (i, ph) => patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: '#2c2f36' }), {
    key: 'manta' + i, vhead: 'attribute float side; varying float vSide;',
    vert: `vSide=side; float s=abs(position.x)/1.9, fl=uTime*.8+${ph.toFixed(2)}; /* each manta beats its wings in its own time */
      transformed.y+=sin(fl-s*1.4)*.32*pow(s,1.5); transformed.z+=-.08*pow(s,2.)*cos(fl-s*1.6);`,
    fhead: 'varying float vSide;',
    frag: `vec4 n=texture2D(uNoise,vL.xz*.35); float belly=step(0.,-vSide);
      vec3 back=vec3(.13,.14,.16)*(1.+.25*n.r); back=mix(back,vec3(.75,.74,.7),smoothstep(.62,.7,n.g)*step(.2,vL.z)*.6); /* pale shoulder patches */
      vec3 under=mix(vec3(.9,.9,.88),vec3(.15),smoothstep(.7,.74,texture2D(uNoise,vL.xz*.9+3.).r)); /* each one has its own belly spots */
      under=mix(under,vec3(.25,.26,.3),smoothstep(1.2,1.85,abs(vL.x))); diffuseColor.rgb=mix(back,under,belly);`,
  });
  const geo = mantaGeo(), mantas = [];
  for (let i = 0; i < 3; i++) {
    const ph = rnd(6.3), m = mk(i, ph);
    const g = new THREE.Group(), body = new THREE.Mesh(geo, m); body.castShadow = true; g.add(body);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6).scale(.35, .12, 1), new THREE.MeshLambertMaterial({ color: '#2a2c33' })); f.position.set(s * .27, -.01, .78); f.rotation.set(.3, s * .1, s * .5); g.add(f); } // the rolled cephalic fins
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.006, .03, 1.1, 5).rotateX(Math.PI / 2).translate(0, 0, -1.3), new THREE.MeshLambertMaterial({ color: '#25272c' })); g.add(tail);
    const sc = rnd(.85, 1.2); g.scale.setScalar(sc); scene.add(g);
    mantas.push({ g, ph, r: rnd(4.5, 7), h: rnd(1.5, 3.5), w: (i % 2 ? -1 : 1) * rnd(.09, .12), q: i * 2.1, pull: 0, prev: V3(), tilt: 0 });
  }
  const o3 = new THREE.Object3D(), tmp = V3(), dir = V3();
  let calm = 0, met = false, close = 99;
  return {
    get calm() { return calm; }, get close() { return close; },
    update(dt, t, P, find, say) {
      const d0 = Math.hypot(P.pos.x - cx, P.pos.z - cz), on = d0 < 70; bom.visible = true; wr.visible = on; mantas.forEach((m) => (m.g.visible = on)); if (!on) return;
      const sp = P.vel.length(); calm = d0 < 14 && P.mode === 'swim' && sp < .6 ? calm + dt : sp > 1.6 ? 0 : Math.max(0, calm - dt);
      wd.forEach((w, i) => { w.a += dt * w.s; const y = top.y + w.h + Math.sin(t * 2 + i) * .1; o3.position.set(cx + Math.cos(w.a) * w.r, y, cz + Math.sin(w.a) * w.r); o3.lookAt(cx + Math.cos(w.a + Math.sign(w.s) * .2) * w.r, y, cz + Math.sin(w.a + Math.sign(w.s) * .2) * w.r); o3.updateMatrix(); wr.setMatrixAt(i, o3.matrix); }); wr.instanceMatrix.needsUpdate = true;
      close = 99;
      for (const m of mantas) {
        m.pull = clamp(m.pull + (calm > 5 ? dt * .08 : -dt * .2)); m.q += dt * m.w; // loop round the bommie; when you are still the loop leans out over you
        const c = V3(cx, 0, cz).lerp(V3(P.pos.x, 0, P.pos.z), m.pull * .5), r = lerp(m.r, Math.max(2.5, d0 * .5), m.pull), y = lerp(top.y + m.h, P.pos.y + 1.4, m.pull * .9);
        const p = V3(c.x + Math.cos(m.q) * r, Math.min(y + Math.sin(t * .3 + m.ph) * .4, -1.2), c.z + Math.sin(m.q) * r * .85);
        m.prev.copy(m.g.position); m.g.position.lerp(p, m.prev.lengthSq() ? Math.min(1, dt * 1.5) : 1); dir.subVectors(m.g.position, m.prev);
        if (dir.lengthSq() > 1e-8) { const yaw = Math.atan2(dir.x, dir.z), turn = Math.sign(m.w); m.tilt = lerp(m.tilt, -turn * .22, dt); m.g.rotation.set(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), yaw, m.tilt, 'YXZ'); }
        close = Math.min(close, m.g.position.distanceTo(P.pos));
      }
      if (!met && calm > 6 && close < 3.2) { met = true; find('Mantas at the cleaning station'); say('A manta glides over you, close enough to see the spots on its belly.', 6); }
    },
  };
}
