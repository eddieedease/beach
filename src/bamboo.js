// A bamboo grove in the meadow behind the waterfall side: a stone path winds between tall stems that sway, creak and
// rustle. Wind chimes hang where you walk in and out, and halfway there is a flat stone to sit on and look up.
import * as THREE from 'three';
import { U, V3, FALLS, ground, patch, lumpy, instances, Mesher, rnd, pick, clamp, lerp } from './core.js';
import { solid, floorAt } from './collide.js';
import { spots } from './land.js';

const PATH = [[17, -37], [23, -33], [27, -26], [34, -23], [38, -16], [46, -13]], TALL = 8.4;

export function buildBamboo(scene) {
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => V3(x, 0, z)), false, 'centripetal'), pts = curve.getSpacedPoints(120);
  const toPath = (x, z) => { let b = 1e9; for (const p of pts) b = Math.min(b, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(b); };
  // Every stem arches over a little more towards its top, and the wind moves through the whole grove in waves
  const bend = (y) => `{ float hh=clamp(${y}/${TALL.toFixed(1)},0.,1.2), h2=hh*hh, wv=sin(uTime*.75+org.x*.21+org.z*.17)+.4*sin(uTime*1.9+org.x*.6+ph); mat3 iv=transpose(mat3(instanceMatrix));
      transformed.x+=1.15*h2*hh; transformed.y-=.34*h2*h2; vec3 wd=normalize(iv*vec3(.8,0.,.5)); transformed+=wd*wv*(.10+.62*uWind)*h2; }`;
  const C = new Mesher(), rows = 26, sides = 8, node = TALL / rows;
  for (let i = 0; i < rows; i++) { const r = (k) => .052 * (1 - .72 * (k / rows) ** 1.4); C.add(new THREE.CylinderGeometry(r(i + 1), r(i), node, sides, 1, true).translate(0, node * (i + .5), 0), { color: '#fff' }); if (i) C.add(new THREE.CylinderGeometry(r(i) * 1.13, r(i) * 1.13, .022, sides, 1, true).translate(0, node * i, 0), { color: '#fff' }); }
  const culm = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'culm', vert: bend('position.y'), frag: `float nd=abs(fract(vL.y/${node.toFixed(4)}+.5)-.5)*${node.toFixed(4)}; vec4 n=texture2D(uNoise,vec2(vL.x*9.+vW.x,vL.y*.35)); diffuseColor.rgb*=.72+.5*n.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.56,.44),smoothstep(.05,.0,nd)*.55); diffuseColor.rgb*=1.-.45*smoothstep(.012,.0,nd); diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,1.6,vL.y));` });
  // Thin side branches with long drooping leaves
  const L = new Mesher(), green = ['#7f9a34', '#6f8f2c', '#93a845', '#5f8128', '#a3ad55'];
  for (let b = 0; b < 30; b++) {
    const y = lerp(2.9, TALL, (b + rnd(.6)) / 30), a = b * 2.4 + rnd(.5), l = rnd(.5, 1.05) * (1.15 - .45 * y / TALL), d = V3(Math.cos(a), .55, Math.sin(a)).normalize(), s = V3(-Math.sin(a), 0, Math.cos(a)), o = V3(0, y, 0);
    const at = (u) => o.clone().addScaledVector(d, l * u).add(V3(0, -.35 * l * u * u, 0));
    for (let k = 0; k < 2; k++) L.quad(at(k / 2), at((k + 1) / 2), at((k + 1) / 2).add(V3(0, .008, 0)), at(k / 2).add(V3(0, .012, 0)), '#8a8a45');
    for (let k = 0; k < 8; k++) { const p = at(.25 + k / 8 * .8), q = (k % 2 ? 1 : -1), ld = d.clone().multiplyScalar(rnd(.4, .9)).addScaledVector(s, q * rnd(.4, 1)).add(V3(0, rnd(-.9, -.25), 0)).normalize(), ll = rnd(.17, .3), w = V3().crossVectors(ld, V3(rnd(-.4, .4), 1, rnd(-.4, .4))).normalize().multiplyScalar(ll * .085), m = p.clone().addScaledVector(ld, ll * .4), t = p.clone().addScaledVector(ld, ll).add(V3(0, -.04, 0)), c = pick(green); L.quad(p, m.clone().add(w), t, m.clone().sub(w), c, [0, 0, 0, 0], V3(0, 1, 0).addScaledVector(ld, .4).normalize()); }
  }
  const leaf = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'bambooleaf', vert: bend('position.y') + 'transformed.y+=.02*sin(uTime*3.+position.x*9.+position.z*7.+ph)*(.4+uWind);', frag: 'diffuseColor.rgb*=.7+.5*texture2D(uNoise,vL.xz*.7+vL.y*.3).r; totalEmissiveRadiance+=through(diffuseColor.rgb*vec3(1.1,1.15,.6),vW);' });
  const list = [], cols = ['#8f9a45', '#7f9440', '#a3a152', '#6f8a3a', '#b0a45a', '#87983f'];
  for (let i = 0; i < 5200 && list.length < 330; i++) {
    const c = pick(pts), x = c.x + rnd(-7, 7), z = c.z + rnd(-7, 7), d = toPath(x, z), g = ground(x, z); if (d < 1.25 || d > 6.6 || rnd() > 1.25 - d / 6.6 || FALLS.near(x, z, 1)) continue;
    if (floorAt(x, z, 90) - g > .05 || list.some((e) => Math.hypot(e.p[0] - x, e.p[2] - z) < .34)) continue; // not inside a palm or a rock
    const lean = d < 2.6 ? .05 : .03; list.push({ p: [x, g - .05, z], ry: rnd(6.283), rx: rnd(-lean, lean), rz: rnd(-lean, lean), s: rnd(.72, 1.18), c: pick(cols) });
  }
  const stems = instances(C.build(), culm, list), leaves = instances(L.build(), leaf, list.map((e) => ({ ...e, c: undefined })));
  for (const m of [stems, leaves]) { m.boundingSphere.radius += 9; scene.add(m); }
  for (const e of list) solid('c', { x: e.p[0], z: e.p[2], r: .07, y0: e.p[1] - 1, y1: e.p[1] + 7, step: 0 });

  // Stepping stones, and the flat one halfway
  const S = new Mesher(), n = Math.round(curve.getLength() / .82), mid = Math.round(n * .52); let sit = V3();
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), q = (i % 2 ? .13 : -.13), x = p.x - t.z * q, z = p.z + t.x * q; S.add(lumpy(3, .16, 1.4, 400 + i % 9), { pos: [x, ground(x, z) + .015, z], scale: [rnd(.27, .36), .055, rnd(.25, .33)], rot: [0, i * 1.3, 0], color: pick(['#8b877c', '#7c796f', '#989285']) });
    if (i === mid) { const x2 = p.x + t.z * 1.05, z2 = p.z - t.x * 1.05, y = ground(x2, z2); sit = V3(x2, y + .42, z2); sit.t = t; S.add(lumpy(4, .14, 1.3, 412), { pos: [x2, y + .16, z2], scale: [.52, .27, .46], color: '#86827a' }); solid('e', { x: x2, y: y + .16, z: z2, a: .5, b: .26, c: .5, step: .5 }); } }
  const stones = new THREE.Mesh(S.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'bamboostone', bump: [.8, .8], frag: 'vec4 k=tri(vW,vec3(0.,1.,0.),.9); diffuseColor.rgb*=.6+.65*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.15,.04),smoothstep(.5,.75,k.g)*.5);' })); stones.receiveShadow = stones.castShadow = true; scene.add(stones);

  // ---- Wind chimes: six bamboo tubes under a wooden disc, hanging from a bent stem over each end of the path ----
  const chimes = [.035, .965].map((f, ci) => {
    const p = curve.getPointAt(f), t = curve.getTangentAt(f), g = ground(p.x, p.z), sd = V3(-t.z, 0, t.x), M = new Mesher(), top = g + 2.75, cy = new THREE.CylinderGeometry(1, 1, 1, 10);
    for (const q of [-1, 1]) { const x = p.x + sd.x * 1.15 * q, z = p.z + sd.z * 1.15 * q; const y0 = ground(x, z) - .2, y1 = top + .16; M.add(cy, { pos: [x, (y0 + y1) / 2, z], scale: [.055, y1 - y0, .055], color: '#a39550' }); solid('c', { x, z, r: .08, y0: g - 1, y1: g + 3, step: 0 }); }
    M.add(cy, { pos: [p.x, top, p.z], rot: [0, Math.atan2(-sd.z, sd.x), Math.PI / 2, 'YXZ'], scale: [.05, 2.9, .05], color: '#b0a05a' });
    const post = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'chimepost', bump: [1, .3], frag: 'diffuseColor.rgb*=.7+.5*tri(vW,normalize(vNormal*mat3(viewMatrix)),1.3).r;' })); post.castShadow = true; scene.add(post);
    const grp = new THREE.Group(); grp.position.set(p.x + sd.x * .55, top - .05, p.z + sd.z * .55); grp.scale.setScalar(1.4); scene.add(grp); const mat = new THREE.MeshLambertMaterial({ color: '#c0a35c' }), dark = new THREE.MeshLambertMaterial({ color: '#7a5a38' }), str = new THREE.MeshLambertMaterial({ color: '#d8ceb4' });
    const add = (geo, m, x, y, z, par = grp) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
    add(new THREE.CylinderGeometry(.002, .002, .2, 4), str, 0, -.1, 0); add(new THREE.CylinderGeometry(.085, .085, .016, 18), dark, 0, -.2, 0); add(new THREE.CylinderGeometry(.002, .002, .42, 4), str, 0, -.4, 0); add(new THREE.SphereGeometry(.03, 10, 8), dark, 0, -.44, 0); add(new THREE.BoxGeometry(.004, .13, .075), dark, 0, -.68, 0);
    const tubes = Array.from({ length: 6 }, (_, i) => { const h = new THREE.Group(), l = .2 + i * .034; h.position.set(Math.cos(i * 1.047) * .066, -.2, Math.sin(i * 1.047) * .066); add(new THREE.CylinderGeometry(.0015, .0015, .07, 4), str, 0, -.035, 0, h); add(new THREE.CylinderGeometry(.0145, .0145, l, 10), mat, 0, -.07 - l / 2, 0, h); grp.add(h); return h; });
    return { p: grp.position, grp, tubes, stir: 0, next: 2 + ci, hit: false };
  });
  spots.bamboo = V3(sit.x, sit.y, sit.z); spots.chime = chimes[0].p;

  const eye = V3(sit.x, sit.y + .78, sit.z), look = sit.t; let creak = 4, inT = 0, met = false, rung = false;
  return {
    count: list.length, chimes,
    things: [{ label: 'Sit in the bamboo', pos: V3(sit.x, sit.y, sit.z), r: 1.7, say: 'Look up. The whole grove is breathing.', seat: { at: () => eye, yaw: Math.atan2(-look.x, -look.z), pitch: .42, exit: V3(sit.x - look.z * 1.0, sit.y - .4, sit.z + look.x * 1.0), sway: 0 } }],
    update(dt, t, P, audio, find, say) {
      const d = toPath(P.pos.x, P.pos.z), near = clamp(1 - (d - 3) / 16), wind = U.uWind.value; audio.rustle(near * (.25 + .75 * wind) * (.7 + .3 * Math.sin(t * .75))); if (d > 45) return;
      if ((creak -= dt) < 0) { creak = 2.5 + Math.random() * 6 / (.4 + wind); if (near > .3) audio.creak(near * (.4 + wind * .6)); }
      inT = d < 1.6 && U.uUnder.value < .5 && P.pos.y < ground(P.pos.x, P.pos.z) + 4 ? inT + dt : 0; if (inT > 2.5 && !met) { met = true; find('The bamboo grove'); say('A bamboo grove. It creaks a little, the way an old house does.', 5.5); }
      for (const c of chimes) {
        const q = Math.hypot(P.pos.x - c.p.x, P.pos.z - c.p.z), v = clamp(1 - q / 22) ** 1.5;
        if (q < 1.05 && !c.hit) { c.hit = true; c.stir = 1; [0, 2, 4, 1, 3, 5].forEach((i, k) => audio.bamboo(i, .9, k * .13 + Math.random() * .05)); if (!rung) { rung = true; find('Wind chimes'); say('Bamboo chimes. You set them going just by walking past.', 5); } } else if (q > 2) c.hit = false;
        if ((c.next -= dt) < 0) { c.next = (1.2 + Math.random() * 5) / (.35 + wind * 1.4); c.stir = Math.max(c.stir, .25 + wind * .4); if (v > .02) for (let i = 0, m = 1 + Math.floor(Math.random() * 3); i < m; i++) audio.bamboo(Math.floor(Math.random() * 6), v * (.35 + wind * .4), i * (.14 + Math.random() * .2)); }
        c.stir *= Math.exp(-dt * .5); const s = .05 + wind * .06 + c.stir * .22; c.grp.rotation.set(Math.sin(t * 1.7) * s * .5, Math.sin(t * .6) * .4, Math.cos(t * 1.4) * s * .5); c.tubes.forEach((h, i) => h.rotation.set(Math.sin(t * 4.1 + i * 1.7) * s, 0, Math.cos(t * 3.7 + i * 2.3) * s));
      }
    },
  };
}
