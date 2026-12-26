// More island life: an old tortoise in the meadow, herons fishing along the quiet water, and frogs that sing round the
// jungle pool at night. All of them like you better when you are slow.
import * as THREE from 'three';
import { U, V3, A0, FALLS, Mesher, patch, ground, at, freshAt, waveH, smoothSphere, wing, clamp, lerp } from './core.js';
import { floorAt } from './collide.js';
import { spots } from './land.js';
import { sculpt, limb } from './models.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random;
const free = (x, z, r = .5) => { for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i ? r : 0, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (floorAt(X, Z, ground(X, Z) + 9) - ground(X, Z) > .04) return false; } return true; };
const mat = (key, frag = '', o = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), { key, bump: [1.2, .3], frag });
const turnTo = (o, want, k) => { o.ry += wrap(want - o.ry) * k; };

// ---- The old tortoise. Faces +x, about a metre long ----
function tortoise(scene) {
  const g = new THREE.Group(); g.rotation.order = 'YZX'; scene.add(g); const m = mat('tortoise', 'vec4 k=texture2D(uNoise,vL.xz*2.3+vL.y*1.7); diffuseColor.rgb*=.66+.6*k.r;');
  const add = (geo, par = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  // Horny plates: a row over the back, four on each side, and a rim of small ones
  const C = []; for (let i = 0; i < 5; i++) C.push(V3(-.74 + i * .37, .85, 0).normalize()); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) C.push(V3(-.57 + i * .38, .52, q * .72).normalize()); for (let i = 0; i < 22; i++) C.push(V3(Math.cos(i * .2856), .02, Math.sin(i * .2856)).normalize());
  const plate = (v) => { let a = 9, b = 9; for (const c of C) { const d = v.distanceTo(c); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b - a]; };
  const sg = smoothSphere(26), P = sg.attributes.position, cl = []; const c0 = new THREE.Color('#6b5a3e'), c1 = new THREE.Color('#b09a68'), c2 = new THREE.Color('#40362a'), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), [a, e] = plate(v), up = v.y > -.12, k = up ? 1 + .02 * clamp(e / .12) - .004 * Math.sin(a * 60) : 1; let y = v.y > 0 ? Math.pow(v.y, .92) * .37 * k : v.y * .1; const rim = Math.max(0, 1 - Math.abs(v.y) * 5) * .035;
    P.setXYZ(i, v.x * (.52 * k + rim), y + .205, v.z * (.4 * k + rim)); c.copy(c1).lerp(c0, clamp(a * 2.6 + .15 * Math.sin(a * 60))).lerp(c2, 1 - clamp(e / .045)); if (!up) c.set('#8d7d5a'); cl.push(c.r, c.g, c.b); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); sg.computeVertexNormals(); add(sg);
  const skin = '#8d8066', dark = '#74684f';
  const legs = [[.33, .27, 1], [.33, -.27, 1], [-.34, .25, -1], [-.34, -.25, -1]].map(([x, z, f], i) => { const M = new Mesher(), h = new THREE.Group(); limb(M, [[0, 0, 0], [f * .06, -.1, Math.sign(z) * .06], [f * .07, -.2, Math.sign(z) * .07]], .088, .074, (o, p) => (Math.sin(p.y * 90 + p.x * 40) > .3 ? dark : skin), 10); for (let k = -1; k <= 1; k++) M.add(new THREE.SphereGeometry(.02, 7, 5), { pos: [f * .07 + .06, -.225, Math.sign(z) * .07 + k * .035], scale: [1.3, .8, .8], color: '#c0b08c' }); h.position.set(x, .235, z); g.add(h); add(M.build(), h); h.ph = i === 0 || i === 3 ? 0 : Math.PI; return h; });
  { const M = new Mesher(); limb(M, [[-.48, .2, 0], [-.6, .14, .02]], .035, .012, skin, 7); add(M.build()); }
  const neck = new THREE.Group(), head = new THREE.Group(); neck.position.set(.41, .225, 0); g.add(neck); { const M = new Mesher(); limb(M, [[0, 0, 0], [.13, .02, 0], [.27, .03, 0]], .07, .052, (o, p) => (Math.sin(p.x * 130) > .35 ? dark : skin), 12); add(M.build(), neck); }
  head.position.set(.29, .035, 0); neck.add(head); { const M = new Mesher(); M.add(sculpt(9, (v) => V3(v.x * .092 + (v.x > 0 ? .01 : 0), v.y * (.058 - .012 * v.x) + (v.y > 0 ? .006 : 0), v.z * (.057 - .014 * Math.max(0, v.x)))), { pos: [.04, .005, 0], color: (o) => (o.x > .6 && o.y < .2 ? '#a39372' : Math.sin(o.x * 21) * Math.sin(o.z * 19 + 1) > .45 ? dark : '#968a6e') }); limb(M, [[.118, -.012, -.028], [.14, -.014, 0], [.118, -.012, .028]], .0035, .0035, '#3a3226', 5); for (const q of [-1, 1]) M.add(new THREE.SphereGeometry(.0125, 10, 8), { pos: [.066, .026, q * .046], color: '#15110d' }); add(M.build(), head); }
  const lids = [-1, 1].map((q) => { const M = new Mesher(); M.add(new THREE.SphereGeometry(.0155, 10, 8), { pos: [.066, .026, q * .0455], color: '#85795f' }); return add(M.build(), head); });
  // Home is open meadow, not far behind the main beach
  let hx = 6, hz = 52; for (let i = 0; i < 400; i++) { const x = 6 + Math.cos(i * 2.4) * i * .06, z = 52 + Math.sin(i * 2.4) * i * .06; if (free(x, z, 1.6)) { hx = x; hz = z; break; } }
  const s = { x: hx, z: hz, ry: 2.4, tx: hx, tz: hz, state: 'graze', w: 6, gait: 0, up: 0, down: 1, pet: 0, blink: 3, lid: 0, calm: 0, yaw: 0 }, pos = V3(), chin = V3(); let met = false; spots.tortoise = pos;
  const next = () => { for (let i = 0; i < 30; i++) { const a = R() * 6.283, r = R() * 9, x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r; let ok = Math.hypot(x - s.x, z - s.z) > 2; for (let k = 1; k <= 10 && ok; k++) ok = free(lerp(s.x, x, k / 10), lerp(s.z, z, k / 10), 1); if (ok) { s.tx = x; s.tz = z; s.state = 'walk'; return; } } s.state = 'graze'; s.w = 8; };
  return {
    s, pos, things: [{ get label() { return s.calm > 1 && s.pet <= 0 ? 'Scratch the tortoise under the chin' : ''; }, pos: chin, r: 2.1, act: (o) => { s.pet = 5; o.life.hearts(chin, 5); o.audio.note(2); o.say(['He stretches his neck as far as it goes. A little further. There.', 'He is about a hundred and thirty. He has time.', 'His eyes close. So could yours.'][Math.floor(R() * 3)], 4.5); } }],
    update(dt, t, P, sp, find, say) {
      const dx = P.pos.x - s.x, dz = P.pos.z - s.z, d = Math.hypot(dx, dz); g.visible = d < 130; if (d > 130) return; const close = d < 3.4 && P.mode !== 'swim';
      s.calm = close && sp < .5 ? s.calm + dt : close ? Math.max(0, s.calm - dt) : 0; s.pet -= dt; const greet = close && s.calm > .8; let go = 0;
      if (!greet) { if (s.state === 'graze') { if ((s.w -= dt) < 0) next(); } else { const gx = s.tx - s.x, gz = s.tz - s.z, l = Math.hypot(gx, gz); if (l < .15) { s.state = 'graze'; s.w = 7 + R() * 10; } else { turnTo(s, Math.atan2(-gz, gx), dt * .5); go = Math.max(0, Math.cos(wrap(Math.atan2(-gz, gx) - s.ry))); s.x += Math.cos(s.ry) * go * .15 * dt; s.z -= Math.sin(s.ry) * go * .15 * dt; } } }
      s.gait += dt * 2.3 * go; const y = ground(s.x, s.z), cx = Math.cos(s.ry), sz = -Math.sin(s.ry), pt = Math.atan2(ground(s.x + cx * .35, s.z + sz * .35) - ground(s.x - cx * .35, s.z - sz * .35), .7), rl = Math.atan2(ground(s.x - sz * .3, s.z + cx * .3) - ground(s.x + sz * .3, s.z - cx * .3), .6);
      pos.set(s.x, y, s.z); g.position.set(s.x, y + .005 + .012 * Math.abs(Math.sin(s.gait)), s.z); g.rotation.set(-rl + .018 * Math.sin(s.gait), s.ry, pt);
      for (const l of legs) { l.rotation.z = Math.sin(s.gait + l.ph) * .34 * (go > 0 ? 1 : .15); l.position.y = .235 + .025 * Math.max(0, Math.cos(s.gait + l.ph)) * go; }
      const k = 1 - Math.exp(-dt * 1.6); s.up += ((greet ? (s.pet > 0 ? 1.25 : .8) : 0) - s.up) * k; s.down += ((s.state === 'graze' && !greet ? 1 : 0) - s.down) * k; const look = greet ? clamp(wrap(Math.atan2(-dz, dx) - s.ry), -.8, .8) : .15 * Math.sin(t * .23); s.yaw += (look - s.yaw) * k;
      neck.rotation.set(0, s.yaw, .1 + s.up * .55 - s.down * .62 + .05 * Math.sin(s.gait)); neck.scale.x = .8 + .28 * clamp(s.up) + .15 * s.down; head.rotation.set(0, s.yaw * .3, -s.up * .28 + s.down * (.25 + .12 * Math.max(0, Math.sin(t * 2.2)) * Math.max(0, Math.sin(t * .4)))); head.scale.x = 1 / neck.scale.x;
      if ((s.blink -= dt) < -.35) s.blink = 3 + R() * 5; s.lid += (((s.blink < 0 || s.pet > 0) ? 1 : 0) - s.lid) * Math.min(1, dt * 7); for (const l of lids) l.visible = s.lid > .5;
      g.updateMatrixWorld(); head.localToWorld(chin.set(.05, .1, 0)); if (d < .8 && d > .01 && P.mode === 'walk' && !P.seat) { P.pos.x += dx / d * (.8 - d); P.pos.z += dz / d * (.8 - d); } // he is solid
      if (!met && greet && s.up > .55) { met = true; find('The old tortoise'); say('An old tortoise. He has seen a great many days like this one.', 5.5); }
    },
  };
}

// ---- Herons. Face +x, about a metre tall ----
const GREY = '#8d9aa6', PALE = '#e9ebea', INK = '#2b3138';
function heron(scene, m) {
  const g = new THREE.Group(); g.rotation.order = 'YZX'; scene.add(g); const add = (M, par) => { const o = new THREE.Mesh(M.build(), m); o.castShadow = true; par.add(o); return o; }, piv = (x, y, z, par) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const body = piv(0, .62, 0, g), B = new Mesher(); B.add(sculpt(9, (v) => V3(v.x * (v.x < 0 ? .3 : .2), v.y * .098 * (1 - .35 * Math.max(0, -v.x)) - .05 * Math.max(0, -v.x) ** 2, v.z * .088 * (1 - .45 * Math.max(0, -v.x)))), { rot: [0, 0, .32], color: (o) => (o.x < -.72 ? INK : o.y < -.25 || o.x > .75 ? PALE : Math.sin(o.x * 16 + Math.abs(o.z) * 7) > .7 ? '#77848f' : GREY) }); for (let i = 0; i < 5; i++) limb(B, [[.15, .03 - i * .008, (i - 2) * .016], [.13, -.09 - (i % 3) * .02, (i - 2) * .02]], .005, .0015, PALE, 4); add(B, body);
  const legs = [-1, 1].map((q) => { const h = piv(-.02, .56, q * .038, g), M = new Mesher(); limb(M, [[0, 0, 0], [.012, -.27, 0]], .012, .0075, '#8a7a4e', 7); limb(M, [[.012, -.27, 0], [-.012, -.55, 0]], .0085, .006, '#7a6c45', 7); for (const a of [-.5, 0, .5, 3.14]) limb(M, [[-.012, -.55, 0], [-.012 + Math.cos(a) * .085, -.556, Math.sin(a) * .085]], .005, .003, '#7a6c45', 4); add(M, h); return h; });
  const neck = piv(.16, .075, 0, body), N = new Mesher(), crv = new THREE.CatmullRomCurve3([V3(0, -.02, 0), V3(.085, .055, 0), V3(.055, .16, 0), V3(-.012, .25, 0), V3(.012, .345, 0), V3(.06, .38, 0)]), pts = crv.getPoints(16); limb(N, pts.map((p) => [p.x, p.y, p.z]), .042, .02, (o, p) => (p.x > crv.getPoint(clamp(p.y / .38)).x + .012 && Math.sin(p.y * 90) > .2 ? '#5b636b' : '#d9dcdc'), 9); add(N, neck);
  const head = piv(.062, .385, 0, neck), H = new Mesher(); H.add(sculpt(6, (v) => V3(v.x * .056, v.y * .03, v.z * .027)), { pos: [.02, 0, 0], color: (o) => (o.y > .3 && o.x < .5 ? INK : PALE) }); H.add(new THREE.ConeGeometry(.0145, .155, 8), { pos: [.142, -.008, 0], rot: [0, 0, -Math.PI / 2 - .04], color: '#d9a03c' }); for (const q of [-1, 1]) { H.add(new THREE.SphereGeometry(.0072, 8, 6), { pos: [.045, .007, q * .0225], color: '#f0c33c' }); H.add(new THREE.SphereGeometry(.004, 6, 5), { pos: [.049, .0075, q * .0275], color: '#111' }); limb(H, [[-.02, .014, q * .008], [-.1, -.005, q * .012], [-.15, -.04, q * .012]], .005, .0012, INK, 4); } add(H, head);
  const wings = [-1, 1].map((q) => { const h = piv(.03, .05, q * .05, body), M = new Mesher(); wing(M, [{ z: 0, f: .13, b: -.17, y: 0, h: .022, c: GREY, s: 0 }, { z: .24, f: .17, b: -.17, y: .02, h: .018, c: GREY, s: 0 }, { z: .5, f: .13, b: -.2, y: .01, h: .012, c: '#6e7a85', s: 0 }, { z: .74, f: .02, b: -.22, y: -.02, h: .007, c: INK, s: 0 }, { z: .88, f: -.12, b: -.22, y: -.03, h: .003, c: INK, s: 0 }], q); add(M, h); h.visible = false; return h; });
  return { g, body, neck, head, legs, wings };
}
function herons(scene) {
  const m = mat('heron', 'diffuseColor.rgb*=.8+.35*texture2D(uNoise,vL.xy*4.+vL.z*3.).r;', { side: THREE.DoubleSide });
  const near = ([x, z], lo, hi) => { for (let i = 0; i < 300; i++) { const X = x + Math.cos(i * 2.4) * i * .02, Z = z + Math.sin(i * 2.4) * i * .02, g = ground(X, Z); if (g > lo && g < hi && free(X, Z, .45)) return V3(X, g, Z); } return V3(x, ground(x, z), z); };
  const wade = (a) => near(at(a, 1), -.2, .03), brook = (u, v) => { const [x, z] = FALLS.w(u, v); return near([x, z], freshAt(x, z) - .3, 9); };
  const list = [[wade(A0 - .52), wade(A0 - .72), wade(A0 - .95)], [wade(A0 + .74), wade(A0 + .9), wade(A0 + 1.02)], [brook(-31, -.6), brook(-22, -1), brook(-40, 2.4)]].map((perch, i) => ({ ...heron(scene, m), perch, k: 0, p: perch[0].clone(), ry: i * 2, home: perch[0].clone(), tx: perch[0].clone(), wait: 3 + i * 2, hunt: 5 + i * 4, hit: -1, gait: 0, fly: -1, from: V3(), to: V3(), dur: 1, watch: 0 })); let met = false; spots.herons = list;
  const go = V3();
  return { list, update(dt, t, P, sp, find, say, audio) {
    for (const h of list) {
      const d = h.p.distanceTo(P.pos); h.g.visible = d < 190; let walk = 0, leg = 0;
      if (h.fly < 0 && d < 4 + sp * 1.3) { let b = 0, bd = -1; h.perch.forEach((q, i) => { const e = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (i !== h.k && e > bd) { bd = e; b = i; } }); h.k = b; h.fly = 0; h.from.copy(h.p); h.to.copy(h.perch[b]); h.dur = Math.max(3, h.from.distanceTo(h.to) / 6.5); h.hit = -1; }
      if (h.fly >= 0) {
        h.fly += dt / h.dur; const f = clamp(h.fly), e = f * f * (3 - 2 * f), arc = Math.sin(f * Math.PI), px = h.p.x, pz = h.p.z; h.p.lerpVectors(h.from, h.to, e); const vx = h.to.x - h.from.x, vz = h.to.z - h.from.z, l = Math.hypot(vx, vz) || 1; h.p.x += -vz / l * arc * 5; h.p.z += vx / l * arc * 5; h.p.y = Math.max(h.p.y, 0) + arc * Math.min(9, 3 + l * .08);
        if (Math.hypot(h.p.x - px, h.p.z - pz) > 1e-4) turnTo(h, Math.atan2(-(h.p.z - pz), h.p.x - px), Math.min(1, dt * 4)); leg = clamp(Math.min(f * 8, (1 - f) * 8)); if (h.fly >= 1) { h.fly = -1; h.home.copy(h.to); h.tx.copy(h.to); h.p.copy(h.to); h.wait = 5; h.hunt = 9; }
      } else {
        const l = Math.hypot(h.tx.x - h.p.x, h.tx.z - h.p.z);
        if (l > .06 && h.hit < 0) { const w = Math.atan2(-(h.tx.z - h.p.z), h.tx.x - h.p.x); turnTo(h, w, Math.min(1, dt * 1.5)); walk = Math.max(0, Math.cos(wrap(w - h.ry))); h.p.x += Math.cos(h.ry) * .2 * walk * dt; h.p.z -= Math.sin(h.ry) * .2 * walk * dt; }
        else if ((h.wait -= dt) < 0) { h.wait = 5 + R() * 9; for (let i = 0; i < 8; i++) { go.set(h.home.x + (R() - .5) * 2.6, 0, h.home.z + (R() - .5) * 2.6); const y = ground(go.x, go.z); if (Math.abs(y - h.home.y) < .14 && free(go.x, go.z, .35)) { h.tx.copy(go); break; } } }
        h.p.y += (ground(h.p.x, h.p.z) - h.p.y) * Math.min(1, dt * 8);
        if (walk < .1 && (h.hunt -= dt) < 0) { h.hunt = 7 + R() * 12; h.hit = 0; } if (h.hit >= 0 && (h.hit += dt) > 2.6) h.hit = -1;
      }
      h.gait += dt * 3.2 * walk; const s = h.hit, stab = s < 0 ? 0 : s < .9 ? .32 * clamp(s / .8) : s < 1.02 ? lerp(.32, 1, (s - .9) / .12) : s < 1.3 ? 1 : 1 - clamp((s - 1.3) / 1.1) ** .8; if (s >= 1 && s - dt < 1 && d < 22) audio.paddle(.35 * clamp(1 - d / 22));
      h.g.position.copy(h.p); h.g.rotation.set(0, h.ry, 0); h.body.rotation.z = -stab * .5 - leg * .3; h.neck.rotation.z = -stab * 1.35 + leg * .95 + .05 * Math.sin(h.gait * 2) * walk; h.neck.scale.set(1 + stab * .15, 1 + stab * .45 - leg * .45, 1); h.head.rotation.set(0, (1 - leg) * (1 - stab) * .35 * Math.sin(t * .31 + h.dur), -stab * .15 - leg * .75);
      h.legs.forEach((q, i) => { const a = h.gait + i * Math.PI; q.rotation.z = lerp(Math.sin(a) * .42 * walk, -1.75, leg); q.position.y = .56 + (1 - leg) * .05 * Math.max(0, Math.cos(a)) * walk + leg * .03; }); const flap = Math.sin(t * 7.5 + h.dur) * (h.fly > .75 ? .35 : .75) + .12; h.wings.forEach((w, i) => { w.visible = leg > .04; w.rotation.x = (i ? -1 : 1) * flap; w.scale.setScalar(clamp(leg * 1.4, .01)); });
      h.watch = h.fly < 0 && d < 15 && U.uUnder.value < .5 ? h.watch + dt : 0; if (!met && h.watch > 2.5) { met = true; find('A heron fishing'); say('A heron, fishing. Mostly it is just standing very still.', 5.5); }
    }
  } };
}

// ---- Frogs round the jungle pool ----
function frogGeo() {
  const M = new Mesher(), g = '#5f8f3a', d = '#3f6a2a', b = '#dcd8a6';
  M.add(sculpt(7, (v) => V3(v.x * .042 + v.y * .008, v.y * .024 * (1 + .35 * v.x) + .012 * v.x, v.z * .031)), { pos: [0, .03, 0], color: (o) => (o.y < -.25 ? b : Math.sin(o.x * 7 + 1) * Math.sin(o.z * 8) > .35 ? d : g) });
  for (const q of [-1, 1]) { M.add(new THREE.SphereGeometry(.0082, 10, 8), { pos: [.027, .053, q * .017], color: '#c9a83c' }); M.add(new THREE.SphereGeometry(.0056, 8, 6), { pos: [.0305, .0545, q * .0205], color: '#0d0d0a' }); limb(M, [[-.022, .026, q * .024], [.008, .034, q * .046], [-.034, .01, q * .046], [.004, .004, q * .054]], .0115, .005, g, 7); limb(M, [[.024, .026, q * .02], [.034, .014, q * .032], [.042, .003, q * .03]], .0065, .004, g, 6); }
  return M.build();
}
function frogs(scene) {
  const n = 9, m = mat('frog', 'totalEmissiveRadiance+=diffuseColor.rgb*.05*uNight;'), geo = frogGeo(), tg = new THREE.SphereGeometry(1, 12, 9), tm = new THREE.MeshLambertMaterial({ color: '#e6e0ae' });
  const list = Array.from({ length: n }, (_, i) => { const a = 1.75 + i / (n - 1) * 2.8; let q = 1; for (; q < 1.6; q += .02) { const [x, z] = FALLS.w(Math.cos(a) * 3.9 * q - .8, Math.sin(a) * 5.4 * q); if (ground(x, z) > FALLS.pl + .02) break; } const [x, z] = FALLS.w(Math.cos(a) * 3.9 * q - .8, Math.sin(a) * 5.4 * q), [wx, wz] = FALLS.w(Math.cos(a) * 2.3 - .8, Math.sin(a) * 3.2), g = ground(x, z), y = floorAt(x, z, g + .55);
    const o = new THREE.Mesh(geo, m), th = new THREE.Mesh(tg, tm); o.add(th); th.position.set(.036, .024, 0); o.castShadow = true; o.rotation.order = 'YZX'; scene.add(o); return { o, th, home: V3(x, y, z), in: V3(wx, FALLS.pl - .12, wz), ry: Math.atan2(-(wz - z), wx - x) + (R() - .5), s: 'sit', k: 0, call: 2 + R() * 6, puff: 0, i, sc: 1.5 + (i % 3) * .3 }; });
  let calm = 0, heard = 0, met = false, hush = 0; spots.frogs = list; const mid = V3(FALLS.x, FALLS.pl, FALLS.z);
  return { list, update(dt, t, P, sp, find, say, audio) {
    const D = Math.hypot(P.pos.x - mid.x, P.pos.z - mid.z), night = clamp((U.uNight.value - .35) * 3), awake = night > .02 && D < 70; for (const f of list) f.o.visible = awake; if (!awake) { heard = 0; return; }
    calm = sp < .5 ? calm + dt : 0; if (sp > 1.2 && D < 13) hush = 3.5; else hush -= dt; const v = night * clamp(1 - (D - 6) / 40) ** 1.5; heard = D < 14 && hush < 0 && calm > 1 ? heard + dt : 0;
    if (!met && heard > 5) { met = true; find('Frog song'); say('You sat still long enough, and they forgot about you. Listen.', 5.5); }
    for (const f of list) {
      const d = f.home.distanceTo(P.pos) - 1.2;
      if (f.s === 'sit') { if (d < 2 && sp > .6) { f.s = 'in'; f.k = 0; } if (hush < 0 && (f.call -= dt) < 0) { f.call = 1.6 + R() * 5.5; f.puff = 1; if (v > .02) audio.frog(f.i, v * clamp(1.3 - d / 22, .3)); list[(f.i + 1) % n].call = Math.min(list[(f.i + 1) % n].call, .5 + R() * .5); } } // one calls, and its neighbour answers
      else if (f.s === 'in') { f.k += dt / .55; if (f.k >= 1) { f.s = 'under'; f.k = 0; audio.paddle(.5 * clamp(1 - d / 15)); } } else if (f.s === 'under') { if ((f.k += dt) > 9 && (d > 4.5 || calm > 5)) { f.s = 'out'; f.k = 0; } } else if ((f.k += dt / .6) >= 1) { f.s = 'sit'; f.k = 0; f.call = 3 + R() * 3; }
      const j = f.s === 'in' ? f.k : f.s === 'out' ? 1 - f.k : 0; f.o.position.lerpVectors(f.home, f.in, clamp(j)); if (j > 0) f.o.position.y += Math.sin(clamp(j) * Math.PI) * .45; if (f.s === 'under') f.o.visible = false; f.puff = Math.max(0, f.puff - dt * 1.5);
      f.o.scale.setScalar(f.sc); f.o.rotation.set(0, f.ry + (f.s === 'out' ? Math.PI : 0), Math.cos(clamp(j) * Math.PI) * (j > 0 ? .6 : 0)); const q = .009 + .02 * Math.sin(f.puff * Math.PI) + .0012 * Math.sin(t * 9 + f.i); f.th.scale.set(q, q * .85, q);
    }
  } };
}

export function buildAnimals(scene) {
  const old = tortoise(scene), birds = herons(scene), pool = frogs(scene);
  return { old, birds, pool, things: old.things, update(dt, t, P, audio, find, say) { const sp = P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z); old.update(dt, t, P, sp, find, say); birds.update(dt, t, P, sp, find, say, audio); pool.update(dt, t, P, sp, find, say, audio); } };
}
