// The sea after dark. A lamp hangs at the end of the jetty and shines down into the water; take it with you if you like.
// Parrotfish sleep beside the corals, each in a bubble it blew for the night, small shrimps' eyes shine back at the lamp,
// and the water itself lights up wherever you move. Hang still and the lamp dims, so your eyes can get used to the dark.
import * as THREE from 'three';
import { U, V3, Mesher, patch, ground, waveH, clamp, lerp } from './core.js';
import { solid } from './collide.js';
import { spots, jetty } from './land.js';
import { limb } from './models.js';
import { fishGeo } from './reef.js';

let seed = 77; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export function buildNightDive(scene, reef) {
  const { ux, uz, ex, ez } = jetty, J = (along, side) => [ex + ux * along + uz * side, ez + uz * along - ux * side];
  // ---- A crooked post with a hook, and the lamp ----
  const M = new Mesher(), [px, pz] = J(-.45, -1.05), [hx, hz] = J(.3, -1.3), top = jetty.y + 1.75; limb(M, [[px, ground(px, pz) - .3, pz], [px, jetty.y + 1.2, pz], [lerp(px, hx, .3), top, lerp(pz, hz, .3)], [hx, top - .02, hz], [hx, top - .12, hz]], .06, .03, '#7b664d', 8); solid('c', { x: px, z: pz, r: .08, y0: -6, y1: top, step: 0 });
  const post = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'lamppost', bump: [1, .8] })); post.castShadow = true; scene.add(post);
  const L = new Mesher(), cy = (r0, r1, h, y, color, n = 20) => L.add(new THREE.CylinderGeometry(r0, r1, h, n), { pos: [0, y, 0], color }), brass = '#b98a3e'; cy(.05, .06, .05, .15, brass); cy(.03, .05, .03, .19, brass); cy(.062, .066, .035, -.03, brass); L.add(new THREE.CylinderGeometry(.043, .043, .13, 18), { pos: [0, .06, 0], color: '#fff1cf', sway: 1 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4; limb(L, [[Math.cos(a) * .058, -.02, Math.sin(a) * .058], [Math.cos(a) * .058, .13, Math.sin(a) * .058]], .005, .005, brass, 6); } L.add(new THREE.TorusGeometry(.045, .006, 7, 20, Math.PI), { pos: [0, .2, 0], color: brass });
  const uOn = { value: 0 }, lamp = new THREE.Mesh(L.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'divelamp', uniforms: { uOn }, vhead: 'varying float vG;', vert: 'vG=aSway;', fhead: 'varying float vG; uniform float uOn;', frag: 'totalEmissiveRadiance+=vec3(1.7,1.2,.6)*vG*uOn*1.3;' })); const home = V3(hx, top - .36, hz); lamp.position.copy(home); scene.add(lamp);
  // One spotlight for both: under the hook, or in your hand
  const spot = new THREE.SpotLight('#ffe2b0', 0, 26, .62, .75, 1.35); scene.add(spot, spot.target); const aim = V3(...((q) => [q[0], -4, q[1]])(J(3.2, -2.2)));
  const bg = new THREE.CylinderGeometry(.05, 3.1, 9, 32, 12, true).translate(0, -4.5, 0), uB = { value: 0 }, beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uB, uTime: U.uTime, uNoise: U.uNoise }, vertexShader: 'varying float vD; varying vec3 vN,vV,vP; void main(){ vD=-position.y/9.; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vD; varying vec3 vN,vV,vP; uniform float uB,uTime; uniform sampler2D uNoise; void main(){ float e=pow(abs(dot(normalize(vN),vV)),2.2); float a=e*pow(1.-vD,1.7)*smoothstep(0.,.05,vD)*uB*step(vP.y,0.)*(.6+.7*texture2D(uNoise,vP.xz*.12+vP.y*.09+uTime*.01).r); gl_FragColor=vec4(vec3(.55,.8,.62)*a*.16,1.); }' })); beam.frustumCulled = false; beam.renderOrder = 8; scene.add(beam);

  // ---- Parrotfish asleep, each in its bubble, tucked in beside a coral not far from the jetty ----
  const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();
  const geo = fishGeo({ H: .21, W: .15, fork: .2, tail: '#ff7fb0', fin: '#ff9a5a', paint: (u, v) => (u < .16 ? '#ffb27a' : mix(mix('#1fc7b6', '#4f8cff', u), '#ff8fc0', (-v - .3) * 1.4)) }), fm = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'sleeper', frag: 'diffuseColor.rgb*=.75+.4*texture2D(uNoise,vL.xy*vec2(3.,4.)).g;' });
  const cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uL: { value: spot.position }, uI: uB }, vertexShader: 'varying vec3 vN,vV,vW; uniform float uTime; void main(){ vec3 p=position*(1.+.025*sin(uTime*.9+modelMatrix[3].x)+.03*sin(position.x*7.+position.y*5.)); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 vN,vV,vW; uniform vec3 uL; uniform float uI; void main(){ float f=1.-abs(dot(normalize(vN),vV)); float lit=.22+uI*1.1/(1.+.06*dot(uL-vW,uL-vW)); vec3 film=.6+.4*cos(6.283*(f*1.3+vN.y*.35+vec3(0.,.33,.67))); gl_FragColor=vec4(film*vec3(.7,.95,1.)*lit*(.35+f),.05+.42*pow(f,2.2)); }' });
  const [cx, cz] = J(2, 0), bed = (spots.brains || []).filter((e) => e.p[1] < -2.2 && e.p[1] > -8 && e.s > .45).map((e) => ({ e, d: Math.hypot(e.p[0] - cx, e.p[2] - cz) })).sort((a, b) => a.d - b.d), sleepers = [];
  for (const { e, d } of bed) {
    if (sleepers.length > 6) break; if (d < 4 || sleepers.some((s) => Math.hypot(s.p.x - e.p[0], s.p.z - e.p[2]) < 4.5)) continue;
    const a = Math.atan2(cz - e.p[2], cx - e.p[0]) + rnd(-.5, .5), r = e.s + .42, x = e.p[0] + Math.cos(a) * r, z = e.p[2] + Math.sin(a) * r, g = new THREE.Group(), k = rnd(.5, .66), f = new THREE.Mesh(geo, fm), b = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), cm); f.scale.setScalar(k); f.rotation.set(.16, 0, .04); b.scale.set(k * .86, k * .4, k * .42); b.position.x = -k * .1; b.renderOrder = 7; f.castShadow = true;
    g.add(f, b); g.position.set(x, ground(x, z) + k * .3, z); g.rotation.y = -a + 1.57 + rnd(-.4, .4); scene.add(g); sleepers.push({ g, p: g.position, ph: rnd(0, 6), y: g.position.y });
  } spots.sleepers = sleepers.map((s) => s.p);

  // ---- Shrimps' eyes: pairs of sparks that only answer when the lamp looks at them ----
  const EN = 150, ep = [], ea = []; for (let i = 0; i < EN && bed.length; i++) { const e = bed[Math.floor(rnd(0, Math.min(bed.length, 34)))].e, a = rnd(0, 6.28), r = e.s + rnd(.1, 2.6), x = e.p[0] + Math.cos(a) * r, z = e.p[2] + Math.sin(a) * r, y = ground(x, z) + rnd(.05, .16), b = rnd(0, 6.28), h = rnd(0, 1); for (const q of [-1, 1]) { ep.push(x + Math.cos(b) * q * .014, y, z + Math.sin(b) * q * .014); ea.push(h); } }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); eg.setAttribute('aR', new THREE.Float32BufferAttribute(ea, 1)); const uD = { value: V3(0, -1, 0) };
  const eyes = new THREE.Points(eg, new THREE.ShaderMaterial({ ...ADD, uniforms: { uTime: U.uTime, uL: { value: spot.position }, uD, uB }, vertexShader: 'attribute float aR; uniform float uTime,uB; uniform vec3 uL,uD; varying float vA; void main(){ vec3 d=position-uL; float l=length(d), c=dot(d/l,uD), blink=step(.04,fract(uTime*.13+aR)); vA=uB*smoothstep(.84,.93,c)*smoothstep(13.,5.,l)*blink; vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(16./max(-mv.z,.5),1.6,6.); }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(2.2,.75,.32)*smoothstep(.5,.05,r)*vA,1.); }' })); eyes.frustumCulled = false; eyes.renderOrder = 8; scene.add(eyes);

  // ---- Sparks: small plankton that flash when the water around them moves ----
  const N = 900, sp = new Float32Array(N * 3), sb = new Float32Array(N * 2).fill(-99), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('aB', new THREE.BufferAttribute(sb, 2).setUsage(THREE.DynamicDrawUsage)); const uV = { value: 1 };
  const sparks = new THREE.Points(pg, new THREE.ShaderMaterial({ ...ADD, uniforms: { uTime: U.uTime, uV }, vertexShader: 'attribute vec2 aB; uniform float uTime,uV; varying float vA; void main(){ float a=(uTime-aB.x)/(1.+1.7*aB.y); vec3 P=position+.09*a*vec3(sin(aB.y*60.),cos(aB.y*83.),sin(aB.y*37.)); vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; vA=a<0.||a>1.?0.:smoothstep(0.,.06,a)*pow(1.-a,2.)*uV*smoothstep(.12,.5,-mv.z); gl_PointSize=vA<=0.?0.:clamp((9.+20.*aB.y*aB.y)/max(-mv.z,.4),1.5,20.); }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4((vec3(.06,.55,1.)*smoothstep(.5,0.,r)*.75+vec3(.8,2.,2.3)*smoothstep(.17,0.,r))*vA,1.); }' })); sparks.frustumCulled = false; sparks.renderOrder = 9; scene.add(sparks);
  let si = 0, due = 0; const spark = (x, y, z, T) => { sp[si * 3] = x; sp[si * 3 + 1] = y; sp[si * 3 + 2] = z; sb[si * 2] = T; sb[si * 2 + 1] = Math.random(); si = (si + 1) % N; };

  let held = false, level = 1, still = 0, told = false, tale = 0, metP = false, metS = false, asleep = 0; const dir = V3(), side = V3(), up = V3(), v = V3(), last = V3(), dn = V3(0, -1, 0), hook = V3(px, jetty.y + 1.2, pz); last.set(0, 1e4, 0);
  return {
    sleepers, spot, get held() { return held; }, set held(b) { held = b; },
    things: [{ get label() { return held ? 'Hang the lamp back' : 'Take the dive lamp'; }, pos: hook, r: 1.9, act: (x) => { held = !held; x.audio.note(held ? 5 : 3); x.say(held ? (U.uNight.value > .5 ? 'It points where you look. The ladder is right here.' : 'It lights by itself when it gets dark. The reef is different at night.') : 'There. Somebody else might need it.', 4.5); } }],
    update(dt, t, P, cam, under, find, say, playing) {
      const dark = clamp((U.uNight.value - .3) / .4), swim = P.mode === 'swim'; v.subVectors(P.pos, last); const jump = v.length() > 3; last.copy(P.pos); const sp0 = jump || dt <= 0 ? 0 : v.length() / dt;
      if (reef.groups[2] && dark > .6) reef.groups[2].mesh.visible = false; // gone to bed
      const nearJ = Math.hypot(P.pos.x - cx, P.pos.z - cz); for (const s of sleepers) { s.g.visible = dark > .5 && nearJ < 90; if (s.g.visible) s.p.y = s.y + .012 * Math.sin(t * .9 + s.ph); }
      still = under && sp0 < .35 ? still + dt : 0; const want = held && still > 5 ? .1 : 1; level += (want - level) * (1 - Math.exp(-dt * (want < 1 ? .8 : 1.6)));
      if (held && dark > .5 && still > 6 && !told) { told = true; say('The lamp dims when you are still. Give your eyes a moment.', 5); }
      if (held) {
        dir.set(0, 0, -1).applyQuaternion(cam.quaternion); side.set(1, 0, 0).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        lamp.position.copy(cam.position).addScaledVector(dir, .52).addScaledVector(side, .29).addScaledVector(up, -.31 + .008 * Math.sin(t * 1.7)); lamp.quaternion.copy(cam.quaternion); lamp.visible = playing && !P.ride && !P.tube && !P.board && !P.seat; spot.position.copy(cam.position).addScaledVector(dir, .75).addScaledVector(side, .24).addScaledVector(up, -.2); /* just past the lamp, so it does not dazzle itself */ spot.target.position.copy(spot.position).addScaledVector(dir, 6);
      } else { lamp.visible = true; lamp.position.copy(home); lamp.rotation.set(.05 * Math.sin(t * .9), 0, .06 * Math.sin(t * .7)); spot.position.copy(home); spot.target.position.copy(aim); dir.subVectors(aim, home).normalize(); }
      uOn.value = dark * level * (held ? .3 : 1); lamp.scale.setScalar(held ? .55 : 1); const far = !held && nearJ > 110; spot.intensity = far ? 0 : dark * level * (held ? (under ? 26 : 9) : 36); spot.angle = held ? .52 : .7; uD.value.copy(dir); uB.value = dark * level * (held ? 1 : .8); eyes.visible = dark > .1 && nearJ < 70 && held; beam.visible = dark > .05 && !far && (!held || under); if (beam.visible) { beam.position.copy(spot.position); beam.quaternion.setFromUnitVectors(dn, dir); }
      // Every stroke leaves a trail
      uV.value = dark * (held ? lerp(1, .45, level) : 1); if (swim && dark > .3 && !jump) {
        due += dt * Math.min(170, sp0 * 62 + (still > 0 ? 2 : 6)); const f = Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw)), T = U.uTime.value;
        while (due > 1) { due--; const h = Math.random(); let x, y, z; if (h < .55) { const q = h < .275 ? 1 : -1, a = t * 2.6 + q, r = .16 * Math.random(); x = q * (.42 + .22 * Math.sin(a)) + (Math.random() - .5) * r; y = -.2 + .16 * Math.cos(a) + (Math.random() - .5) * r; z = .75 + .3 * Math.cos(a) + (Math.random() - .5) * .3; } else { const a = Math.random() * 6.283, r = .5 + Math.random() * 1.5; x = Math.cos(a) * r; y = Math.sin(a) * r * .7; z = .2 + Math.random() * 2.6; }
          const wx = P.pos.x + Math.sin(f) * z - Math.cos(f) * x, wz = P.pos.z + Math.cos(f) * z + Math.sin(f) * x; y = P.pos.y + y + Math.sin(P.pitch) * z; if (y < waveH(wx, wz, t) - .04 && y > ground(wx, wz)) spark(wx, y, wz, T); }
        pg.attributes.position.needsUpdate = pg.attributes.aB.needsUpdate = true;
      }
      tale = under && dark > .7 && sp0 > .8 ? tale + dt : tale; if (!metS && tale > 3.5) { metS = true; find('Sparks in the water'); say('The water lights up where you move. Tiny living things, each one saying: here.', 6); }
      let n = 99; if (under && dark > .5) for (const s of sleepers) n = Math.min(n, s.p.distanceTo(P.pos)); asleep = n < 2.8 ? asleep + dt : 0; if (!metP && asleep > .8) { metP = true; find('A parrotfish asleep'); say('A parrotfish, fast asleep. It blew that bubble itself, to feel safe until morning.', 6); }
    },
  };
}
