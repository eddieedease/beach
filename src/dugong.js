// A seagrass meadow on the quiet far side, and the dugong who grazes it. She drifts along the bottom, nose down in the
// grass, with a few little golden fish riding the water ahead of her. Every minute or so she rises slowly to breathe.
// Rush at her and she moves off; float quietly beside her and she lets you stay.
import * as THREE from 'three';
import { A0, V3, at, ground, patch, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';
import { fishGeo } from './reef.js';

export const MEADOW = (() => { const a = A0 + 2.7, [x, z] = at(a, 34); return { a, x, z, r: 15 }; })();
const SURF = 85; // seconds between breaths

export function buildDugong(scene) {
  const out = V3(Math.cos(MEADOW.a), 0, Math.sin(MEADOW.a)), side = V3(-out.z, 0, out.x);
  // ---- The meadow: long ribbons of seagrass, swaying together in the swell ----
  const blade = new THREE.PlaneGeometry(.018, 1, 1, 4).translate(0, .5, 0), N = 16000;
  const grass = new THREE.InstancedMesh(blade, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'meadow',
    vert: `float h=position.y*position.y, gp=org.x*.35+org.z*.27;
      transformed.x+=(sin(uTime*.9+gp)*.22+sin(uTime*2.1+gp*3.)*.04)*h; transformed.z+=cos(uTime*.7+gp*1.3)*.12*h;`,
    frag: 'diffuseColor.rgb*=.55+.6*clamp(vL.y,0.,1.);',
  }), N);
  const o3 = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
  for (let i = 0; i < N * 3 && k < N; i++) {
    const r = MEADOW.r * Math.sqrt(rnd()), a = rnd(6.283), x = MEADOW.x + Math.cos(a) * r * 1.25, z = MEADOW.z + Math.sin(a) * r, y = ground(x, z);
    if (rnd() > Math.min(1, 1.6 - r / MEADOW.r) || y > -1.4) continue; // thinning out at the edge
    o3.position.set(x, y - .02, z); o3.rotation.set(rnd(-.15, .15), rnd(6.28), rnd(-.15, .15)); o3.scale.set(rnd(.7, 1.4), rnd(.3, .75), 1); o3.updateMatrix();
    grass.setMatrixAt(k, o3.matrix); grass.setColorAt(k, col.setHSL(.22 + rnd(-.03, .04), .5, rnd(.22, .38))); k++;
  }
  grass.count = k; grass.receiveShadow = true; scene.add(grass);

  // ---- The dugong: a smooth tapering body along +z, a whale-like fluke, paddle flippers, the broad downturned muzzle ----
  const prof = [[0, -1.32], [.07, -1.3], [.13, -1.1], [.2, -.8], [.32, -.35], [.39, .1], [.4, .45], [.36, .8], [.29, 1.05], [.24, 1.18], [.2, 1.28], [.12, 1.36], [0, 1.38]];
  const body = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 22).rotateX(Math.PI / 2); // lathe runs along y; turn it to z
  { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); y *= y < 0 ? .82 : .95; x *= 1.08; if (z > 1.05) y -= (z - 1.05) * .55 * (1 - y); p.setXYZ(i, x, y, z); } body.computeVertexNormals(); } // flatter belly; muzzle turned down
  const fluke = new THREE.Shape(); fluke.moveTo(0, .05); fluke.quadraticCurveTo(.35, .1, .62, -.3); fluke.quadraticCurveTo(.35, -.2, 0, -.22); fluke.quadraticCurveTo(-.35, -.2, -.62, -.3); fluke.quadraticCurveTo(-.35, .1, 0, .05);
  const fg = new THREE.ExtrudeGeometry(fluke, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 8 }).rotateX(Math.PI / 2).translate(0, 0, -1.3);
  const fl = new THREE.SphereGeometry(.2, 10, 6).scale(1.6, .2, .7);
  const mat = patch(new THREE.MeshLambertMaterial({ color: '#8c8478' }), {
    key: 'dugong', bump: [.12, .8, .6],
    vert: 'float tz=max(0.,-position.z-.2); transformed.y+=sin(uTime*1.2-position.z*1.1)*.07*tz*tz; /* the slow up-and-down of the tail */',
    frag: `float belly=smoothstep(-.1,-.3,vL.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.72,.66),belly*.7); vec4 s=texture2D(uNoise,vL.xz*1.3+vL.y);
      diffuseColor.rgb*=.86+.24*s.r-.25*smoothstep(.72,.8,s.g); /* soft scars and blotches, like an old swimmer's */
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06),step(1.12,vL.z)*smoothstep(.05,.0,abs(abs(vL.x)-.17))*smoothstep(.06,.0,abs(vL.y-.12))); /* small eyes */`,
  });
  const dug = new THREE.Group();
  const m1 = new THREE.Mesh(body, mat), m2 = new THREE.Mesh(fg, mat); m1.castShadow = m2.castShadow = true; dug.add(m1, m2);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(fl, mat); f.position.set(s * .38, -.14, .72); f.rotation.set(0, s * .5, s * -.5); f.name = 'flip'; f.userData.s = s; dug.add(f); }
  dug.scale.setScalar(1.05); scene.add(dug);
  // Three little golden trevally that ride the water just ahead of her
  const tg = fishGeo({ S: 10, R: 8, H: .3, W: .1, nose: .55, dorsal: .3, fork: .8, tail: '#e8b830', fin: '#f0c840', paint: (u, v) => (u > .15 && u < .8 && Math.sin(u * 40) > .6 && v > 0 ? '#3a3a30' : v < -.3 ? '#fff3c8' : '#f2c94a') }).rotateY(-Math.PI / 2).scale(.2, .2, .2), tm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2a1e00' });
  const trev = [0, 1, 2].map((i) => { const m = new THREE.Mesh(tg, tm); scene.add(m); return { m, o: V3(rnd(-.3, .3), rnd(-.15, .1), rnd(1.6, 2.1)), p: rnd(6) }; });

  // ---- Where she goes: a slow wandering loop through the meadow ----
  const path = (u) => { const q = u * 6.2832; return V3(MEADOW.x, 0, MEADOW.z).addScaledVector(side, Math.sin(q) * 9 + Math.sin(q * 2 + 1) * 2.5).addScaledVector(out, Math.sin(q * 2) * 5 + Math.cos(q * 3) * 1.5); };
  let u = rnd(), shy = 0, calm = 0, met = false, nextBreath = 30, rise = 0; const pos = path(u), dir = V3(0, 0, 1), prev = V3(), tmp = V3();
  spots.dugong = pos;
  return {
    pos,
    update(dt, t, P, audio, find, say) {
      const near = P.pos.distanceTo(pos), sp = P.vel.length();
      if (near > 60) { dug.visible = false; trev.forEach((f) => (f.m.visible = false)); return; } dug.visible = true;
      if (near < 4 && sp > 1.3) shy = 6; // a rush: she moves off at a gentle pace
      shy = Math.max(0, shy - dt); calm = near < 6 && sp < .7 && P.mode === 'swim' ? calm + dt : Math.max(0, calm - dt * 2);
      u = (u + dt * (shy > 0 ? .006 : .0011)) % 1; // about 15 minutes round the meadow while grazing
      prev.copy(pos); const p = path(u), g = ground(p.x, p.z);
      // Rise to breathe now and then: up slowly, a moment at the top, then back down to the grass
      nextBreath -= dt; if (nextBreath < 0 && rise === 0) rise = .0001;
      if (rise > 0) { rise += dt / 24; if (rise >= 1) { rise = 0; nextBreath = SURF + rnd(-20, 20); } }
      const up = rise > 0 ? Math.sin(Math.min(rise, 1) * Math.PI) ** .7 : 0;
      const y = lerp(g + .42, -.32, up);
      pos.set(p.x, y, p.z); tmp.subVectors(pos, prev); if (tmp.lengthSq() > 1e-8) dir.lerp(tmp.normalize(), Math.min(1, dt * 1.5)).normalize();
      dug.position.copy(pos); dug.rotation.set(0, Math.atan2(dir.x, dir.z), 0); dug.rotateX(rise > 0 ? -Math.cos(rise * Math.PI) * .35 : .2 + Math.sin(t * .8) * .04); // head down to graze, nose up to rise
      dug.children.forEach((c) => { if (c.name === 'flip') c.rotation.x = Math.sin(t * .9 + c.userData.s) * .25; });
      if (rise > .46 && rise < .46 + dt / 24 * 1.5) audio.huff(clamp(1 - near / 30)); // the soft huff of her breath at the surface
      trev.forEach((f, i) => { f.m.visible = true; tmp.copy(f.o).add(V3(Math.sin(t * 1.3 + f.p) * .06, Math.sin(t * 2 + f.p) * .04, 0)).applyQuaternion(dug.quaternion).multiplyScalar(1.05); f.m.position.copy(pos).add(tmp); f.m.quaternion.copy(dug.quaternion); f.m.rotateY(Math.sin(t * 6 + i) * .2); });
      if (calm > 15 && !met) { met = true; find('A dugong grazing'); say('She does not mind you. Float alongside her as long as you like.', 6); }
    },
  };
}
