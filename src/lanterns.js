// Lanterns on the water: a low table by the sea with folded paper lanterns. Write down something you would like to let go
// of, and the tide carries it out, glowing after dark. Like the gratitude stones, the words never leave your own screen.
import * as THREE from 'three';
import { A0, U, V3, Mesher, patch, at, ground, waveH, clamp, lerp, sm } from './core.js';
import { floorAt, solid } from './collide.js';
import { spots } from './land.js';
import { limb } from './models.js';
import { placeOnSand } from './place.js';

const W = .3, H = .36, MAX = 14, LIFE = 420;
export function buildLanterns(scene) {
  const S = placeOnSand(A0 + .7, -6.5, 2.4), M = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), wood = ['#a58a68', '#94795a', '#b39a78'];
  // ---- The table: planks on two logs, a stack of folded lanterns, a brush in a jar, and one lantern standing ----
  for (let i = 0; i < 4; i++) M.add(box, { pos: [0, .4, (i - 1.5) * .17], scale: [1.35 - (i % 2) * .05, .045, .155], color: wood[i % 3] }); for (const q of [-.45, .45]) limb(M, [[q, .19, -.36], [q, .2, .36]], .17, .155, '#8a7357', 12);
  for (let i = 0; i < 7; i++) M.add(box, { pos: [-.36 + (i % 2) * .008, .428 + i * .012, .02], rot: [0, (i * 5 % 3 - 1) * .05, 0], scale: [.31, .009, .31], color: i % 2 ? '#f6ead0' : '#ecdcb9' }); M.add(new THREE.LatheGeometry([[0, 0], [.045, 0], [.05, .03], [.042, .1], [.046, .11]].map((p) => new THREE.Vector2(...p)), 16), { pos: [.02, .423, -.12], color: '#4a6d74' }); limb(M, [[.02, .45, -.12], [.055, .66, -.1]], .006, .005, '#8b6a45', 6);
  const table = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'lanterntable', bump: [.9, .5], frag: 'diffuseColor.rgb*=.7+.5*tri(vL*vec3(.6,3.,3.),normalize(vNormal*mat3(viewMatrix)),1.).r;' })); table.position.set(S.x, S.y, S.z); table.rotation.y = S.ry; table.castShadow = table.receiveShadow = true; scene.add(table); solid('b', { x: S.x, z: S.z, hx: .68, hz: .36, y0: S.y - 1, y1: S.y + .43, ry: S.ry, step: .1 });

  // ---- A lantern: a paper box, a little rounded, on a wooden float ----
  const F = new Mesher(); F.add(box, { pos: [0, .0, 0], scale: [W + .1, .035, W + .1], color: '#a07c52' }); for (const a of [-1, 1]) for (const b of [-1, 1]) F.add(box, { pos: [a * W / 2, H / 2, b * W / 2], scale: [.012, H + .02, .012], color: '#7b5c3a' }); for (const [x, z, sx, sz] of [[0, 1, W, .012], [0, -1, W, .012], [1, 0, .012, W], [-1, 0, .012, W]]) F.add(box, { pos: [x * W / 2, H + .005, z * W / 2], scale: [sx, .014, sz], color: '#7b5c3a' }); F.add(new THREE.CylinderGeometry(.03, .032, .08, 12), { pos: [0, .055, 0], color: '#fff3dc' });
  const frame = F.build(), frameMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'lanternframe' }), paper = new THREE.CylinderGeometry(W * .7, W * .7, H, 4, 1, true).rotateY(Math.PI / 4).translate(0, H / 2 + .01, 0); { const uv = paper.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); }
  function words(text) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), g = q.createRadialGradient(128, 205, 8, 128, 170, 190); g.addColorStop(0, '#fff0c4'); g.addColorStop(.35, '#ffd58a'); g.addColorStop(1, '#e8963f'); q.fillStyle = g; q.fillRect(0, 0, 256, 256);
    q.globalAlpha = .09; for (let i = 0; i < 46; i++) { q.strokeStyle = i % 2 ? '#fff' : '#8a4a18'; q.beginPath(); const x = i * 67 % 256, y = i * 101 % 256; q.moveTo(x, y); q.quadraticCurveTo(x + 20, y + (i % 5 - 2) * 14, x + 34 + i % 17, y + (i % 7 - 3) * 9); q.stroke(); } q.globalAlpha = 1; // fibres in the paper
    if (text) { const size = (l) => { q.font = "italic 100px Georgia, 'Times New Roman', serif"; return Math.min(l.length > 1 ? 74 : 88, ...l.map((x) => 214 / q.measureText(x).width * 100)); }; let L = [text], s = size(L); const w = text.split(' '); for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], z = size(l); if (z > s) { s = z; L = l; } } q.font = `italic ${s}px Georgia, 'Times New Roman', serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = 'rgba(70,34,12,.85)'; L.forEach((l, i) => q.fillText(l, 128, 124 + (i - (L.length - 1) / 2) * s)); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const haloGeo = new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2);
  function lantern(text) {
    const o = new THREE.Group(), map = words(text), mat = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: .2, side: THREE.DoubleSide }), body = new THREE.Group(), p = new THREE.Mesh(paper, mat), f = new THREE.Mesh(frame, frameMat); p.castShadow = f.castShadow = true; body.add(p, f); o.add(body);
    const hm = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float r=length(vUv); gl_FragColor=vec4(vec3(1.,.5,.16)*pow(max(1.-r,0.),2.4)*uA,1.); }' }), halo = new THREE.Mesh(haloGeo, hm); halo.position.y = .06; halo.renderOrder = 12; o.add(halo); scene.add(o); return { o, body, map, mat, hm, halo, T: 0 };
  }
  const show = lantern(''); { const [x, z] = S.w(.42, .02); show.o.position.set(x, S.y + .44, z); show.o.rotation.y = S.ry + .3; show.halo.visible = false; }

  // A stretch of water without rocks to send them out over
  let lane = S.a; const clear = (a) => { for (let s = -2; s < 34; s += .8) for (const d of [-.012, 0, .012]) { const [x, z] = at(a + d, s); if (floorAt(x, z, 200) - ground(x, z) > .04) return false; } return true; };
  for (let i = 0; i < 30; i++) { const a = S.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .012; if (clear(a)) { lane = a; break; } }
  const list = [], pos = V3(S.x, S.y + 1, S.z), from = V3(...((p) => [p[0], S.y + .5, p[1]])(S.w(0, .2))); spots.lanterns = pos; let n = 0;
  const drop = (e) => { scene.remove(e.o); e.map.dispose(); e.mat.dispose(); e.hm.dispose(); };
  return {
    at: S, list, lane,
    things: [{ label: 'Set a lantern on the water', pos, r: 2.3, act: (o) => o.ask((text) => {
      if (list.length >= MAX) drop(list.shift()); const e = lantern(text); Object.assign(e, { a: lane + (Math.random() - .5) * .03, s: 0, spin: Math.random() * 6, turn: (Math.random() - .5) * .08, w: (Math.random() - .5) * .00012 }); e.o.position.copy(from); list.push(e); o.audio.lantern(); o.find('A lantern on the water');
      o.say(text ? [`“${text}”. The tide has it now.`, `“${text}”. You carried it this far. That is enough.`, `“${text}”. Watch it get smaller.`][n++ % 3] : 'No words needed. The sea knows.', 5.5);
    }, 'What would you like to let go of?', 'Enter to let it float away. Empty is fine too.') }],
    update(dt, t, P) {
      const dusk = clamp(1.05 - U.uDay.value), fl = (i) => .93 + .07 * Math.sin(t * 7.1 + i * 2) * Math.sin(t * 4.3 + i); show.mat.emissiveIntensity = .1 + dusk * .8 * fl(9);
      for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; e.T += dt; if (e.T > LIFE) { drop(e); list.splice(i, 1); continue; }
        const go = Math.max(0, e.T - 2.6); e.s = -1.5 + Math.min(go, 34) * .55 + Math.max(0, go - 34) * .17; e.a += e.w * dt; const [x, z] = at(e.a, e.s), g = ground(x, z), w = waveH(x, z, t), y = Math.max(w - .01, g + .02), k = sm(0, 2.6, e.T), q = .6;
        const tx = clamp((waveH(x + q, z, t) - waveH(x - q, z, t)) / q / 2, -.3, .3), tz = clamp((waveH(x, z + q, t) - waveH(x, z - q, t)) / q / 2, -.3, .3), f = k < 1 ? 0 : 1 - Math.exp(-dt * 5);
        if (k < 1) { e.o.position.lerpVectors(from, V3(x, y, z), k); e.o.position.y += Math.sin(Math.PI * k) * .25; } else e.o.position.set(x, lerp(e.o.position.y, y, 1 - Math.exp(-dt * 9)), z);
        e.body.rotation.x = lerp(e.body.rotation.x, tz, f); e.body.rotation.z = lerp(e.body.rotation.z, -tx, f); e.body.rotation.y = e.spin + t * e.turn;
        const life = clamp((LIFE - e.T) / 25), sc = lerp(.8, 1.25, k) * (.2 + .8 * life); e.body.scale.setScalar(sc); e.mat.emissiveIntensity = (.12 + dusk * 1.15) * fl(i) * life; e.hm.uniforms.uA.value = dusk * .3 * fl(i) * life * sm(1.6, 3, e.T); }
    },
  };
}
