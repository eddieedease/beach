// The gratitude cairn, beside the bench on the hilltop. Write a word for something you are thankful for, and leave it
// there on a stone. The word stays on your own screen: nothing is sent or saved, and it is gone when you close the page.
import * as THREE from 'three';
import { V3, Mesher, patch, lumpy, ground, smoothSphere, clamp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const AT = { x: 3.5, z: 4.1 }, W = .165, H = .118, D = .046, COLS = ['#a9a192', '#8f897d', '#b9b1a0', '#9b9184', '#82807a', '#b3a58e'];

export function buildThanks(scene) {
  const { x, z } = AT, g = ground(x, z), M = new Mesher(), rock = ['#8b867b', '#79756c', '#9a9487', '#6f6c64'];
  // Three tiers of dry stone
  const TIER = [[.98, 14], [.69, 10], [.4, 6]], th = .27;
  TIER.forEach(([r, n], k) => { M.add(new THREE.CylinderGeometry(r - .1, r - .07, th, 24), { pos: [0, k * th + th / 2 - .02, 0], color: '#6b675e' });
    for (let i = 0; i < n; i++) { const a = (i + (k % 2) * .5) / n * 6.2832, s = r * 3.3 / n; M.add(lumpy(5, .16, 1.3, 800 + k * 20 + i), { pos: [Math.cos(a) * (r - .13), k * th + th * .47 - (k ? 0 : .04), Math.sin(a) * (r - .13)], scale: [.17, th * .56, s], rot: [0, -a, 0], color: rock[(i * 3 + k) % 4] }); } });
  M.add(lumpy(5, .1, 1.2, 860), { pos: [0, 3 * th - .02, 0], scale: [.3, .05, .3], color: '#8b867b' });
  const mesh = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'thanks', bump: [1.1, .9], frag: 'vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k=tri(vW,rn,1.1); diffuseColor.rgb*=.6+.65*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.25,.10),smoothstep(.52,.75,k.g)*max(rn.y,0.)*.7);' })); mesh.position.set(x, g, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  solid('c', { x, z, r: 1.02, y0: g - 1, y1: g + .85, step: 0 });

  // Where a stone can stand: on each tier, and round the foot, leaning back a little so you can read it
  const slots = []; for (const [k, n, r, pen] of [[1, 11, .8, .12], [2, 7, .51, 0], [3, 3, .17, .3], [0, 15, 1.12, .5]]) for (let i = 0; i < n; i++) { const a = (i + .5 * (k % 2)) / n * 6.2832; slots.push({ a, r, y: k * th, pen, n, used: false }); }
  const stone = smoothSphere(9), face = new THREE.PlaneGeometry(W * 1.62, W * .81, 14, 7); { const p = face.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / W, v = p.getY(i) / H; p.setZ(i, D * Math.sqrt(Math.max(.02, 1 - u * u - v * v)) + .0025); } face.computeVertexNormals(); }
  const mat = COLS.map((c) => patch(new THREE.MeshLambertMaterial({ color: c }), { key: 'thankstone', bump: [.5, 1], frag: 'diffuseColor.rgb*=.78+.4*texture2D(uNoise,vL.xy*1.1+vL.z).r;' }));
  function words(text) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'); q.textAlign = 'center'; q.textBaseline = 'middle';
    // One line, or two when that lets the letters be bigger
    const size = (ls) => { q.font = "italic 100px Georgia, 'Times New Roman', serif"; return Math.min(150 / ls.length ** .6, ...ls.map((l) => (ls.length > 1 ? 385 : 440) / q.measureText(l).width * 100)); };
    let lines = [text], s = size(lines); const w = text.split(' '); for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], z = size(l); if (z > s) { s = z; lines = l; } }
    q.font = `italic ${s}px Georgia, 'Times New Roman', serif`; lines.forEach((l, i) => { const y = 128 + (i - (lines.length - 1) / 2) * s * .98; q.fillStyle = 'rgba(255,250,235,.35)'; q.fillText(l, 257, y + 3); q.fillStyle = 'rgba(38,34,30,.92)'; q.fillText(l, 256, y); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const list = [], from = V3(), Q0 = new THREE.Quaternion(), E = new THREE.Euler();
  function place(text, angle, hand) { // the free spot nearest to where you stand
    let best = null, bd = 1e9; for (const s of slots) { if (s.used) continue; const d = Math.abs(Math.atan2(Math.sin(s.a - angle), Math.cos(s.a - angle))) + s.pen; if (d < bd) { bd = d; best = s; } } if (!best) return null; best.used = true;
    const o = new THREE.Group(), i = list.length, m = new THREE.Mesh(stone, mat[i * 5 % 6]); m.scale.set(W, H, D); m.castShadow = m.receiveShadow = true; o.add(m); if (text) { const f = new THREE.Mesh(face, new THREE.MeshLambertMaterial({ map: words(text), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); f.receiveShadow = true; o.add(f); }
    const px = x + Math.cos(best.a) * best.r, pz = z + Math.sin(best.a) * best.r, base = best.y ? g + best.y : ground(px, pz), rest = V3(px, base + H * .86, pz); const q = new THREE.Quaternion().setFromEuler(E.set(-.5, Math.PI / 2 - best.a, (i * 7 % 5 - 2) * .025, 'YXZ'));
    o.position.copy(hand || rest); o.quaternion.copy(q); scene.add(o); const e = { o, rest, q, text, k: hand ? 0 : 1, from: (hand || rest).clone(), qf: hand ? hand.q.clone() : q }; list.push(e); return e;
  }
  place('the sea', 1.2); place('my sister', 2.0); place('coffee', -.4); // others were here before you
  const pos = V3(x, g + .8, z); spots.thanks = pos; let met = false, n = 0;
  return {
    list, slots, at: AT,
    things: [{ get label() { return slots.some((s) => !s.used) ? 'Leave a word of thanks' : ''; }, pos, r: 2.5, act: (o) => o.ask((text) => {
      const P = o.player, a = Math.atan2(P.pos.z - z, P.pos.x - x), f = V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); from.copy(P.pos).addScaledVector(f, .55); from.y -= .3; from.q = Q0.setFromEuler(E.set(-.3, P.yaw, 0, 'YXZ')); const e = place(text, a, from); if (!e) return;
      e.done = () => { o.audio.clack(.9); o.audio.note(4); if (!met) { met = true; o.find('Something to be grateful for'); } o.say(text ? [`“${text}”. It has a good view from here.`, `“${text}”. Good to have.`, `“${text}”. The hill will hold on to that for you.`][n++ % 3] : 'A plain stone. Some things do not need a word.', 5); }; }) }],
    update(dt) { for (const e of list) if (e.k < 1) { e.k = Math.min(1, e.k + dt / 2.4); const k = e.k, s = k * k * (3 - 2 * k); e.o.position.lerpVectors(e.from, e.rest, s); e.o.position.y += Math.sin(Math.PI * s) * .16; e.o.quaternion.slerpQuaternions(e.qf, e.q, clamp(s * 1.2)); if (k === 1) e.done?.(); } },
  };
}
