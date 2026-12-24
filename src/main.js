import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { A0, U, V3, clamp, lerp, ground, shore, at, waveH, cullCells } from './core.js';
import { buildLand, colliders, spots, jetty } from './land.js';
import { buildSea } from './sea.js';
import { buildReef } from './reef.js';
import { makeAudio } from './audio.js';

const $ = (s) => document.querySelector(s), canvas = $('canvas'), body = document.body;


let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('#go').textContent = 'This browser has WebGL turned off, so the beach cannot be drawn'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .07, 6000); cam.rotation.order = 'YXZ';
const sea = buildSea(scene, renderer), land = buildLand(scene), reef = buildReef(scene), audio = makeAudio();

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .28, .7, 1.0);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: U.uTime, uU: U.uUnder }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT,uU; void main(){ vec2 u=vUv; u+=uU*.0022*vec2(sin(u.y*17.+uT*1.3),cos(u.x*15.+uT*1.1)); vec4 c=texture2D(tDiffuse,u);
    vec2 q=vUv-.5; c.rgb*=1.-dot(q,q)*(.38+.35*uU); c.rgb*=1.+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)*.018; gl_FragColor=c; }`,
});
composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(lens); composer.addPass(new OutputPass());
let quality = Math.min(devicePixelRatio, 2);
function resize() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = w < h ? 80 : 68; cam.updateProjectionMatrix(); renderer.setPixelRatio(quality); renderer.setSize(w, h, false); composer.setPixelRatio(quality); composer.setSize(w, h); }
addEventListener('resize', resize); resize();

// ---- Player ---------------------------------------------------------------
const [sx, sz] = at(A0, -8.5), P = { pos: V3(sx, ground(sx, sz) + 1.65, sz), vel: V3(), yaw: Math.PI + .12, pitch: -.03, mode: 'walk', bob: 0, lie: false };
const K = {}, joy = { x: 0, y: 0 }; let playing = false, started = false, t = 20, breath = 3, stepD = 0, left = false, wasUnder = false, tour = 0;
const EYE = 1.65, fwd = V3(), right = V3(), want = V3(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function floorAt(x, z, y) {
  let g = ground(x, z); const dx = x - jetty.x, dz = z - jetty.z, u = dx * jetty.ux + dz * jetty.uz, w = Math.abs(dx * jetty.uz - dz * jetty.ux);
  if (u > -.2 && u < jetty.len + .1 && w < jetty.half && y - EYE > jetty.y - .75) g = Math.max(g, jetty.y);
  return g;
}
function move(dt) {
  const mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, mz = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y, fast = K.ShiftLeft || K.ShiftRight;
  const p = P.pos, v = P.vel;
  if (P.lie) { if (Math.abs(mx) + Math.abs(mz) > .3 || K.Space) { P.lie = false; p.set(spots.lie.x, 0, spots.lie.z); p.x += .9; p.y = ground(p.x, p.z) + EYE; } else { p.lerp(want.copy(spots.lie).add(V3(Math.sin(t * .8) * .09, Math.abs(Math.cos(t * .8)) * .015, 0)), 1 - Math.exp(-dt * 3)); return; } }
  const W = waveH(p.x, p.z, t), fl = floorAt(p.x, p.z, p.y), dep = W - ground(p.x, p.z), under = p.y < W - .02;
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(-fwd.z, 0, fwd.x);
  const swim = P.mode === 'swim';
  if (swim) {
    // Looking down lets you dive; otherwise you float along the surface
    const pi = under || P.pitch < -.35 ? P.pitch : Math.min(0, 0); want.copy(fwd).multiplyScalar(Math.cos(pi)); want.y = Math.sin(pi); want.multiplyScalar(mz).addScaledVector(right, mx);
    want.y += (K.Space ? .9 : 0) - (K.KeyC ? .9 : 0); if (want.length() > 1) want.normalize(); want.multiplyScalar(fast ? 4.4 : 2.5);
    v.lerp(want, 1 - Math.exp(-dt * 2.1)); p.addScaledVector(v, dt);
    const top = waveH(p.x, p.z, t) + .17, gy = ground(p.x, p.z) + .45;
    if (p.y > top) { p.y = lerp(p.y, top, 1 - Math.exp(-dt * 9)); v.y = Math.min(v.y, 0); }
    else if (p.y > top - .38 && want.y > -.25) p.y = lerp(p.y, top, 1 - Math.exp(-dt * 2.6));
    if (p.y < gy) { p.y = gy; v.y = Math.max(0, v.y); }
    if (dep < 1.32 && (p.y > W - .25 || dep < .85)) { P.mode = 'walk'; v.y = 0; }
  } else {
    want.copy(fwd).multiplyScalar(mz).addScaledVector(right, mx); if (want.length() > 1) want.normalize();
    const wade = clamp(1 - Math.max(0, W - fl) * .42, .4, 1); want.multiplyScalar((fast ? 5.6 : 2.7) * wade);
    const k = 1 - Math.exp(-dt * (P.mode === 'air' ? 1.2 : 9)); v.x = lerp(v.x, want.x, k); v.z = lerp(v.z, want.z, k); p.x += v.x * dt; p.z += v.z * dt;
    const g = floorAt(p.x, p.z, p.y) + EYE;
    if (P.mode === 'walk') {
      if (K.Space) { v.y = 4.3; P.mode = 'air'; } else if (p.y - g > .5) { v.y = 0; P.mode = 'air'; } else p.y = lerp(p.y, g, 1 - Math.exp(-dt * 14));
    }
    if (P.mode === 'air') { v.y -= 10.5 * dt; p.y += v.y * dt; if (p.y <= g && v.y < 0) { p.y = Math.max(p.y, g - .3); if (dep < 1.45) { P.mode = 'walk'; if (dep > .1) audio.splash(.5); } } }
    if (dep > 1.45 && p.y < W + .2) { if (P.mode === 'air' && v.y < -2) { audio.splash(1); sea.bubbles(V3(p.x, p.y - .4, p.z).addScaledVector(fwd, .5), 40, 1.1); } P.mode = 'swim'; v.y *= .55; }
    const sp = Math.hypot(v.x, v.z); if (P.mode === 'walk' && sp > .4) { P.bob += sp * dt; stepD += sp * dt; if (stepD > (fast ? 1.05 : .74)) { stepD = 0; left = !left; const inW = W > fl + .02, onJ = fl > ground(p.x, p.z) + .1; audio.step(inW && !onJ); if (!inW && !onJ) land.feet.step(p.x, p.z, Math.atan2(-v.x, -v.z), left); } }
  }
  for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, r = c.r + .28; if (Math.abs(dx) < r && Math.abs(dz) < r && p.y - 1.3 < c.top) { const d = Math.hypot(dx, dz); if (d < r && d > .001) { p.x = c.x + dx / d * r; p.z = c.z + dz / d * r; } } }
  const R = Math.hypot(p.x, p.z), far = R - 245; if (far > 0) { p.x -= p.x / R * far * dt * 1.5; p.z -= p.z / R * far * dt * 1.5; } // a gentle current home
}

// ---- Little discoveries ----------------------------------------------------
const near = (a, r) => a && P.pos.distanceTo(a) < r, isU = () => U.uUnder.value > .5;
const FINDS = [
  ['The hammock', () => near(spots.lie, 4), 'A hammock between two palms. Press E to lie down.'],
  ['A crab', () => land.crabs.some((c) => Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 3), 'A small crab, very busy with something.'],
  ['A starfish', () => !isU() && spots.star.some((s) => Math.hypot(s[0] - P.pos.x, s[2] - P.pos.z) < 2.2), 'A starfish, waiting for the tide.'],
  ['The palm with lights', () => Math.hypot(P.pos.x - spots.xmas.x, P.pos.z - spots.xmas.z) < 5.5, 'Someone dressed a palm for Christmas.'],
  ['A message in a bottle', () => near(spots.bottle, 2.6), '“Nothing to do today. Again tomorrow, hopefully.”'],
  ['The lookout', () => Math.hypot(P.pos.x, P.pos.z - 3) < 4, 'The top of the island. Sit a while.'],
  ['Clownfish at home', () => isU() && spots.anemones.slice(0, 22).some((a) => near(a, 2.6)), 'Clownfish, tucked into their anemone.'],
  ['A sea turtle', () => isU() && spots.turtles.some((a) => near(a, 7)), 'A sea turtle, in no hurry at all.'],
  ['An eagle ray', () => isU() && near(spots.ray, 9), 'An eagle ray, flying.'],
  ['The stone arch', () => isU() && near(spots.arch, 4), 'An arch, just wide enough to swim through.'],
  ['The little wreck', () => isU() && near(spots.wreck, 7), 'An old boat. The fish live here now.'],
  ['The chest', () => isU() && near(spots.chest, 2.6), 'Gold. You can leave it; it is holiday.'],
  ['Dolphins', () => !isU() && spots.dolphins.some((d) => d.y > .3 && fwd.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(want.copy(d).sub(P.pos).normalize()) > .86 && d.distanceTo(P.pos) < 190), 'Dolphins, out past the reef.'],
  ['Glowing waves', () => U.uNight.value > .85 && !isU() && Math.abs(shore(P.pos.x, P.pos.z)) < 9, 'The waves glow where they break.'],
];
const found = new Set(); let capT = 0, checkT = 0;
const say = (s, d = 5.5) => { $('#cap').textContent = s; $('#cap').classList.add('on'); capT = d; };
function journal() { $('#journal').innerHTML = found.size ? `<p>Found so far: ${found.size} of ${FINDS.length}</p><ul>${[...found].map((n) => `<li class="got">${n}</li>`).join('')}</ul>` : ''; }
const canLie = () => !P.lie && P.mode === 'walk' && near(spots.lie, 2.6);

// ---- Input ------------------------------------------------------------------
const touch = matchMedia('(pointer: coarse)').matches; if (touch) body.classList.add('touch');
function play() { if (!started) { P.yaw = Math.PI + .12; setTimeout(() => playing && capT <= 0 && say(touch ? 'Left thumb to walk, right thumb to look. The sea is warm.' : 'The sea is straight ahead. It is warm.', 6), 1800); } started = playing = true; body.classList.add('playing'); audio.start(); lock(); }
const lock = () => { if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } };
function pause() { if (!playing) return; playing = false; for (const k in K) K[k] = false; joy.x = joy.y = 0; body.classList.remove('playing'); body.classList.remove('canlie'); $('#title').textContent = 'Take your time'; $('#go').textContent = 'Back to the beach'; journal(); if (document.pointerLockElement) document.exitPointerLock(); }
$('#go').textContent = 'Step onto the sand'; $('#go').disabled = false; $('#go').onclick = play; body.classList.add('ready');
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pause(); } });
const look = (dx, dy, s = .0021) => { P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.5, 1.5); };
const nextTime = () => { sea.time = sea.time + 1; say(sea.names[sea.time], 3); };
const act = () => { if (canLie()) { P.lie = true; P.vel.set(0, 0, 0); P.yaw = Math.PI - .1; P.pitch = .06; say('Nowhere to be.', 5); } };
addEventListener('mousemove', (e) => { if (playing && document.pointerLockElement) look(e.movementX, e.movementY); });
addEventListener('keydown', (e) => {
  if (!playing || e.ctrlKey || e.metaKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); K[e.code] = true; if (e.repeat) return;
  if (e.code === 'KeyT') nextTime(); if (e.code === 'KeyM') say(audio.toggle() ? 'Sound off' : 'Sound on', 2); if (e.code === 'KeyE') act(); if (e.code === 'Escape') pause();
});
addEventListener('keyup', (e) => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; });
const ptr = new Map();
canvas.addEventListener('pointerdown', (e) => { if (!playing) return; if (e.pointerType === 'mouse' && !document.pointerLockElement) lock(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, move: e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 }); });
addEventListener('pointermove', (e) => { const q = ptr.get(e.pointerId); if (!q || !playing || document.pointerLockElement) return; if (q.move) { joy.x = clamp((e.clientX - q.ox) / 55, -1, 1); joy.y = clamp((q.oy - e.clientY) / 55, -1, 1); } else look(e.clientX - q.x, e.clientY - q.y, .0045); q.x = e.clientX; q.y = e.clientY; });
const up = (e) => { if (ptr.get(e.pointerId)?.move) joy.x = joy.y = 0; ptr.delete(e.pointerId); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
$('#bt').onclick = nextTime; $('#bp').onclick = pause; $('#be').onclick = act;

// ---- Loop ---------------------------------------------------------------------
const shadows = true; let tick = 0;
let last = performance.now(), slow = 0, fastT = 0, avg = 16;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; const dt = Math.min(raw / 1000, .05); t += dt; step(dt);
  composer.render();
  // Keep it smooth on modest laptops: trade sharpness, then glow, for frame rate
  if (raw < 250 && !document.hidden) { avg = lerp(avg, raw, .04); if (avg > 24) slow += raw; else slow = 0; if (slow > 1800) { slow = 0; avg = 17; if (quality > .85) { quality *= .82; resize(); } else if (bloom.enabled) bloom.enabled = false;  } }
}
function step(dt) {
  if (playing) move(dt); else if (!started) { tour += dt; P.yaw = Math.PI + .12 + Math.sin(tour * .09) * .28; }
  const p = P.pos, W = waveH(p.x, p.z, t), under = p.y < W - .02;
  cam.position.copy(p); if (P.mode === 'walk' && !calm && !P.lie) cam.position.y += Math.sin(P.bob * 4.2) * .022;
  cam.rotation.set(P.pitch, P.yaw, P.mode === 'swim' && !calm ? Math.sin(t * .7) * .012 : P.lie ? Math.sin(t * .8) * .02 : 0);
  if (under !== wasUnder) { wasUnder = under; audio.splash(.35); if (under) sea.bubbles(V3(p.x, p.y - .2, p.z), 22, .8); body.classList.toggle('under', under); }
  if (under && (breath -= dt) < 0) { breath = 4.5 + Math.random() * 2; fwd.set(0, -.28, -.55).applyQuaternion(cam.quaternion).add(p); sea.bubbles(fwd, 8, .1); audio.bubbles(); }
  sea.update(dt, t, cam.position, under); land.update(dt, t, p); reef.update(dt, t, p); audio.update(dt, t, p, under, U.uNight.value, !playing);
  cullCells(p); renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = shadows && tick++ % 3 === 0;
  if (capT > 0 && (capT -= dt) <= 0) $('#cap').classList.remove('on');
  if (playing && (checkT -= dt) < 0) { checkT = .3; body.classList.toggle('canlie', canLie()); if (capT <= 0) for (const [n, f, s] of FINDS) if (!found.has(n) && f()) { found.add(n); say(s); audio.chime(); break; } }
}
// Time a few real frames behind the title and pick a sharpness this machine can hold at 60 fps
{ const gl = renderer.getContext(), px = new Uint8Array(4), one = () => { step(.016); composer.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  one(); one(); const s = performance.now(); for (let i = 0; i < 6; i++) one(); const ms = (performance.now() - s) / 6;
  quality = Math.max(Math.min(1, devicePixelRatio), quality * Math.min(1, Math.sqrt(13 / ms))); resize(); last = performance.now(); }
requestAnimationFrame(frame);
window.beach = { P, K, sea, spots, scene, renderer, cam, composer, step: (d) => { t += d; step(d); }, get stats() { return { avg, quality, bloom: bloom.enabled, under: U.uUnder.value, mode: P.mode, y: P.pos.y, found: [...found] }; } };
