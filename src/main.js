import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AOPass } from './ao.js';
import { buildGrass } from './grass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { A0, ISLE, U, V3, clamp, lerp, ground, shore, at, waveH, surge, cullCells , freshAt } from './core.js';
import { buildLand, spots, jetty } from './land.js';
import { floorAt as standAt, resolve } from './collide.js';
import { buildCozy } from './cozy.js';
import { buildWeather } from './weather.js';
import { buildLife } from './life.js';
import { buildSea } from './sea.js';
import { buildReef } from './reef.js';
import { buildSlide } from './slide.js';
import { buildCurrent } from './current.js';
import { buildFalls } from './falls.js';
import { buildStones } from './stones.js';
import { buildEels } from './eels.js';
import { buildBreathe } from './breathe.js';
import { buildDugong } from './dugong.js';
import { buildTidePools } from './tidepools.js';
import { buildMantas } from './mantas.js';
import { buildVisitors } from './visitors.js';
import { buildWhaleShark } from './whaleshark.js';
import { buildBaitBall } from './baitball.js';
import { buildZen } from './zen.js';
import { buildGrotto } from './grotto.js';
import { buildOctopus } from './octopus.js';
import { buildBamboo } from './bamboo.js';
import { buildDeck } from './deck.js';
import { buildHole } from './hole.js';
import { buildThanks } from './thanks.js';
import { buildShip } from './ship.js';
import { buildOrchard } from './orchard.js';
import { buildWildlife } from './wildlife.js';
import { buildKite } from './kite.js';
import { buildStarNet } from './starnet.js';
import { buildLanterns } from './lanterns.js';
import { buildOrgan } from './organ.js';
import { buildTideline } from './tideline.js';
import { buildTube } from './tube.js';
import { buildMangrove } from './mangrove.js';
import { buildNightDive } from './nightdive.js';
import { buildCanopy } from './canopy.js';
import { buildSkyRiver, SHAPE_NAMES } from './skyriver.js';
import { buildPaddle } from './paddle.js';
import { buildLighthouse } from './lighthouse.js';
import { buildAnimals } from './animals.js';
import { buildPuffers } from './puffers.js';
import { buildShower } from './shower.js';
import { buildLetters } from './letters.js';
import { buildBreak } from './break.js';
import { makeAudio } from './audio.js';

const $ = (s) => document.querySelector(s), canvas = $('canvas'), body = document.body;
// Nothing is kept between visits: every reload is a fresh island
const save = {}; try { localStorage.removeItem('somewhere-warm'); } catch { /* private window */ } // every visit is a fresh island: nothing is kept between visits


let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('#go').textContent = 'This browser has WebGL turned off, so the beach cannot be drawn'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .07, 6000); cam.rotation.order = 'YXZ';
const sea = buildSea(scene, renderer), land = buildLand(scene), current = buildCurrent(scene), falls = buildFalls(scene), stones = buildStones(scene, save, () => store()), eels = buildEels(scene), breathe = buildBreathe(scene), dugong = buildDugong(scene), pools = buildTidePools(scene), mantas = buildMantas(scene), visitors = buildVisitors(scene), reef = buildReef(scene, current), cozy = buildCozy(scene, save), life = buildLife(scene, save), grass = buildGrass(scene), sky = buildWeather(scene), audio = makeAudio(), slide = buildSlide(scene), rest = buildBreak(sea, sky), whaleshark = buildWhaleShark(scene), ball = buildBaitBall(scene), zen = buildZen(scene), letters = buildLetters(scene), grotto = buildGrotto(scene), octopus = buildOctopus(scene), bamboo = buildBamboo(scene), puffers = buildPuffers(scene, reef), shower = buildShower(scene), board = buildPaddle(scene), light = buildLighthouse(scene), animals = buildAnimals(scene), deck = buildDeck(scene), hole = buildHole(scene), thanks = buildThanks(scene), ship = buildShip(scene), orchard = buildOrchard(scene), wildlife = buildWildlife(scene, orchard, life, sea), kite = buildKite(scene), starnet = buildStarNet(scene), lanterns = buildLanterns(scene), organ = buildOrgan(scene), tideline = buildTideline(scene), tube = buildTube(scene), mangrove = buildMangrove(scene), night = buildNightDive(scene, reef), canopy = buildCanopy(scene);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }));
const ao = new AOPass(cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .8, 1.35);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: U.uTime, uU: U.uUnder, uM: { value: 0 }, uS: { value: 1 }, uA: { value: 1 } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT,uU,uM,uS,uA; void main(){
    /* Diving mask: one wide lens with a nose pocket, in screen-height units. uS slides it up onto the forehead (1 = off) */
    float off=uS*1.5, sc=1.+.18*uS; vec2 m=(vUv-.5)*vec2(uA,1.); m.y-=off; m/=sc;
    float hw=min(.44*uA,.8), x=m.x/hw, nose=.15*exp(-x*x*10.)*step(m.y,0.);
    float yy=m.y<0.?m.y/(.44-nose):m.y/.41, d=pow(pow(abs(x),4.)+pow(abs(yy),4.),.25);
    float dOut=pow(pow(abs(x),4.)+pow(abs(m.y/.44),4.),.25), body=uM*(1.-smoothstep(1.5,1.85,dOut)); /* the outer edge of the mask, seen as it slides */
    vec2 c0=vec2(.5,.5+off), u=c0+(vUv-c0)*(1.-uM*(1.-smoothstep(.95,1.,d))*(.06-.05*d*d)); /* the glass magnifies a little, and bends towards its rim */
    u+=uU*.0022*vec2(sin(u.y*17.+uT*1.3),cos(u.x*15.+uT*1.1)); vec4 c=texture2D(tDiffuse,u);
    c.rgb=.18*pow(max(c.rgb,0.)/.18,vec3(1.32)); c.rgb=max(mix(vec3(dot(c.rgb,vec3(.2126,.7152,.0722))),c.rgb,1.2),0.);
    vec2 q=vUv-.5; c.rgb*=1.-dot(q,q)*(.38+.35*uU*(1.-uM*(1.-uS)));
    if(body>.001){
      c.rgb*=1.-.4*uM*exp(-pow((d-.955)/.014,2.)); /* the lip where glass meets frame */
      c.rgb+=uM*.045*vec3(.8,.95,1.)*smoothstep(.78,.95,d)*smoothstep(1.,.95,d)*smoothstep(0.,.35,m.y-.25*m.x); /* a glint along the top */
      float e=smoothstep(.955,1.,d)*body;
      if(e>0.){ vec3 b=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)*.628; b+=texture2D(tDiffuse,vUv+vec2(cos(a)/uA,sin(a))*.05).rgb; } b*=.1;
        vec3 skirt=b*vec3(.3,.46,.52)*.13, frame=vec3(.004,.007,.01); /* clear silicone lets a little light through, far too close to focus on */
        c.rgb=mix(c.rgb,mix(skirt,frame,smoothstep(1.,1.12,d)*(1.-smoothstep(1.35,1.7,dOut))),e); }
    }
    c.rgb*=1.+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)*.018; gl_FragColor=c; }`,
});
Object.assign(lens.uniforms, { uT: U.uTime, uU: U.uUnder }); // ShaderPass copies its uniforms; share the live ones so the water shimmer moves
composer.addPass(new RenderPass(scene, cam)); composer.addPass(ao); composer.addPass(bloom); composer.addPass(lens); composer.addPass(new OutputPass());
let quality = Math.min(devicePixelRatio, 2), baseFov = 68;
function resize() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; lens.uniforms.uA.value = w / h; baseFov = w < h ? 80 : 68; cam.fov = P.seat?.fov || baseFov; cam.updateProjectionMatrix(); renderer.setPixelRatio(quality); renderer.setSize(w, h, false); composer.setPixelRatio(1); composer.setSize(Math.floor(w * quality), Math.floor(h * quality)); } // whole pixels only

// ---- Player ---------------------------------------------------------------
const [sx, sz] = at(A0, -8.5), P = { pos: V3(sx, ground(sx, sz) + 1.65, sz), vel: V3(), yaw: Math.PI + .12, pitch: -.03, mode: 'walk', bob: 0, seat: null, from: V3(), sit: 0 };
addEventListener('resize', resize); resize();
const K = {}, joy = { x: 0, y: 0 }; let playing = false, started = false, t = 20, breath = 3, stepD = 0, left = false, wasUnder = false, tour = 0, maskOn = false, maskT = 0, surfT = 0;
const flowV = V3(), flowB = V3(), EYE = 1.65, fwd = V3(), right = V3(), want = V3(), wash = V3(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function floorAt(x, z, y) {
  return standAt(x, z, y - EYE);
}
function move(dt) {
  const mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, mz = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y, fast = K.ShiftLeft || K.ShiftRight;
  const p = P.pos, v = P.vel;
  if (P.ride) return ride(dt);
  if (P.lift) return river.lift(dt);
  if (P.sky) return river.float(dt, mx, mz, t, calm);
  if (P.tube) return tube.float(dt, mx, mz, t, calm);
  if (P.board) return board.paddle(dt, mx, mz, fast, t);
  if (P.seat) {
    if (P.sit > .6 && (Math.abs(mx) + Math.abs(mz) > .3 || K.Space)) { const e = P.seat.exit; P.seat = null; K.Space = false; p.set(e.x, floorAt(e.x, e.z, e.y + EYE + .9) + EYE, e.z); P.mode = 'walk'; }
    else { P.sit = Math.min(1, P.sit + dt / 1.1); const k = P.sit * P.sit * (3 - 2 * P.sit); want.copy(P.seat.at()); want.x += Math.sin(t * .8) * P.seat.sway; want.y += Math.abs(Math.cos(t * .8)) * P.seat.sway * .17; p.lerpVectors(P.from, want, k); return; }
  }
  const W = Math.max(waveH(p.x, p.z, t), freshAt(p.x, p.z)), fl = floorAt(p.x, p.z, p.y), dep = W - ground(p.x, p.z), under = p.y < W - .02;
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(-fwd.z, 0, fwd.x);
  const swim = P.mode === 'swim', push = surge(p.x, p.z, t, wash); P.surf = swim && push > .35 ? (P.surf || 0) + dt : 0;
  if (push > .02 && p.y < W + 1.7 && fl < W - .1) p.addScaledVector(wash, push * dt * (under && dep > 1.6 ? .5 : swim ? 3 : .8)); // the wave takes you along
  if (swim) {
    // Looking down lets you dive; otherwise you float along the surface
    const pi = under || P.pitch < -.35 ? P.pitch : Math.min(0, 0); want.copy(fwd).multiplyScalar(Math.cos(pi)); want.y = Math.sin(pi); want.multiplyScalar(mz).addScaledVector(right, mx);
    want.y += (K.Space ? .9 : 0) - (K.KeyC ? .9 : 0); if (want.length() > 1) want.normalize(); want.multiplyScalar(fast ? 4.4 : 2.5);
    v.lerp(want, 1 - Math.exp(-dt * 2.1)); p.addScaledVector(v, dt);
    // The warm current takes you along; stop swimming and it keeps you in its middle
    P.current = current.flow(p, flowV, flowB); P.inCur = P.current > .45 ? (P.inCur || 0) + dt : 0;
    if (P.current > 0) { p.addScaledVector(flowV, dt); const still = Math.abs(mx) + Math.abs(mz) < .1 && !K.Space && !K.KeyC; if (still) p.addScaledVector(flowB, P.current * .25 * dt); P.drift = still && P.current > .4 ? (P.drift || 0) + dt : 0; } else P.drift = 0;
    const top = waveH(p.x, p.z, t) + .17, gy = ground(p.x, p.z) + .45;
    if (p.y > top) { p.y = lerp(p.y, top, 1 - Math.exp(-dt * 9)); v.y = Math.min(v.y, 0); }
    else if (p.y > top - (dep < 3.2 ? 1.2 : .38) && want.y > -.25) p.y = lerp(p.y, top, 1 - Math.exp(-dt * (dep < 3.2 ? 7 : 2.6)));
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
  resolve(p, v, P.mode === 'swim', EYE);
  const R = Math.hypot(p.x, p.z), far = R - 245; if (far > 0) { p.x -= p.x / R * far * dt * 1.5; p.z -= p.z / R * far * dt * 1.5; } // a gentle current home
}

// ---- The water slide: gravity and friction set your speed, the bends carry you up the outer wall
const tower = slide, rideP = V3(), rideD = V3(), rideL = V3();
function ride(dt) {
  const r = P.ride, p = P.pos, slide = r.on || tower; let f = slide.frame(r.s); // the slide tower, or one of the curly ones from the Sky River
  r.v = Math.max(1.2, r.v + dt * (slide.G * -f.T.y - slide.DRAG * r.v * r.v - slide.ROLL)); if (r.on) r.v -= Math.max(0, r.v - Math.sqrt(4.8 / Math.max(.03, Math.abs(f.k)))) * Math.min(1, dt * 1.8); /* the water eases off in the bends */ r.s += r.v * dt; r.t += dt;
  if (r.s >= slide.len && r.on) return river.land(r.on.exit);
  if (r.s >= slide.len) { // out of the end and into the sea
    f = slide.frame(slide.len); P.ride = null; P.mode = 'air'; P.vel.copy(f.T).multiplyScalar(r.v); P.vel.y += 1.4; audio.slide(0); find('The water slide');
    setTimeout(() => say(['Down, round and round, and into the warm sea. Again?', 'Whoosh. The stairs are waiting, if you like.', 'That was the fastest you have moved all day. Lovely.'][Math.floor(Math.random() * 3)], 4.5), 1200); return;
  }
  f = slide.frame(r.s);
  rideD.copy(f.U).multiplyScalar(-slide.G).addScaledVector(f.R, -r.v * r.v * f.k).normalize(); r.d.lerp(rideD, 1 - Math.exp(-dt * (r.on ? 2.4 : 5))).normalize();
  r.o += ((f.open ? 1 : 0) - r.o) * (1 - Math.exp(-dt * 3)); rideP.copy(f.c).addScaledVector(r.d, .16 - .55 * r.o); /* sit up to look over the open flume */ const k = Math.min(1, r.t / .7); p.lerpVectors(r.from, rideP, k * k * (3 - 2 * k));
  r.roll = -Math.atan2(-r.d.dot(f.R), -r.d.dot(f.U)) * (r.on ? .3 : .6); audio.slide(clamp(r.v / 8) * (f.open ? .75 : 1));
  const far = r.on ? 5.5 : 2.2; rideL.copy(slide.frame(r.s + far).c).addScaledVector(f.T, Math.max(0, r.s + far - slide.len)).sub(rideP).normalize(); // look ahead down the tube; the mouse can glance around, and it drifts back
  let yaw = Math.atan2(-rideL.x, -rideL.z), pitch = Math.asin(clamp(rideL.y, -1, 1)) - .04;
  if (r.on) { const e = 1 - Math.exp(-dt * 3); r.sy += Math.atan2(Math.sin(yaw - r.sy), Math.cos(yaw - r.sy)) * e; r.sp += (pitch + .06 - r.sp) * e; yaw = r.sy; pitch = r.sp; } // the curly slides: the view glides through the bends
  r.oy = clamp((r.oy + P.yaw - r.ly) * Math.exp(-dt * 1.2), -1.3, 1.3); r.op = clamp((r.op + P.pitch - r.lp) * Math.exp(-dt * 1.2), -.8, .8);
  P.yaw = r.ly = yaw + r.oy; P.pitch = r.lp = pitch + r.op;
}

// ---- Little discoveries ----------------------------------------------------
const seen = (a, k) => fwd.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(want.copy(a).sub(P.pos).normalize()) > k;
const near = (a, r) => a && P.pos.distanceTo(a) < r, isU = () => U.uUnder.value > .5;
const FINDS = [
  ['The hammock', () => near(spots.lie, 4), 'A hammock between two palms. Press E to lie down.'],
  ['A crab', () => land.crabs.some((c) => Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 3), 'A small crab, very busy with something.'],
  ['A starfish', () => !isU() && spots.star.some((s) => Math.hypot(s[0] - P.pos.x, s[2] - P.pos.z) < 2.2), 'A starfish, waiting for the tide.'],
  ['The hut', () => near(spots.hut, 4.2), 'A little hut, open to the sea. The door was never locked; there is no door.'],
  ['The cat', () => false], ['The record player', () => false], ['The sandcastle', () => false], ['A wish, sent up', () => false],
  ['The singing mushrooms', () => spots.mushrooms.some((m) => m.glow > .5), 'The mushrooms sing when you walk by. They lead somewhere warm.'],
  ['The hot spring', () => near(spots.spring, 5.5), 'A hot spring, hidden behind the palms.'],
  ['The sandbar', () => Math.abs(P.pos.x - (spots.bar ||= V3(...((a) => [a[0], 0, a[1]])(at(ISLE.a, 20)))).x) < 5 && Math.abs(P.pos.z - spots.bar.z) < 5 && P.mode === 'walk', 'A sandbar. You can walk across the sea here.'],
  ['The blossom tree', () => near(spots.tree, 7), 'The old blossom tree. It opens a little further every time something is happy.'],
  ['The swing', () => P.seat?.name === 'swing' && P.sit === 1, 'Nobody is ever too old for a swing.'],
  ['A curious bunny', () => spots.bunnies.some((b) => b.on > .8 && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 2.6), 'Stand still, and they come to say hello.'],
  ['Butterflies', () => spots.butterflies.some((b) => b.on > .7 && near(b.p, 2.4)), 'Butterflies. Where they go, new flowers follow.'],
  ['Parrots', () => !isU() && U.uNight.value < .5 && spots.parrots.slice(0, 3).some((q) => q.distanceTo(P.pos) < 16), 'Parrots! All talking at once.'],
  ['Baby turtles', () => spots.hatch && near(spots.hatch, 7), 'Baby turtles, on their very first walk.'],
  ['Fireflies', () => U.uNight.value > .85 && !isU() && (near(spots.tree, 15) || near(spots.spring, 15)), 'Fireflies, learning the shapes of the stars.'],
  ['Seahorses', () => isU() && spots.seahorses.some((b) => b.on > .6 && near(b.p, 3)), 'Seahorses. They came for the sea blooms.'],
  ['Jellyfish', () => isU() && spots.jellies.some((j) => near(j, 5)), 'Jellyfish, drifting like slow lanterns. These ones do not sting.'],
  ['The whale', () => near(spots.whale, isU() ? 24 : 60) && seen(spots.whale, .8), 'A whale. An entire whale.'],
  ['The whale of stars', () => spots.skyWhale && !isU() && seen(spots.skyWhale, .8), 'A whale, made of stars. It only comes when the island is happy.'],
  ['A rainbow', () => !isU() && (U.uBloom.value > .45 && U.uSun.value.y < .3 || U.uWet.value > .35 && U.uSun.value.y < .6) && U.uDay.value > .5 && U.uCover.value < .65 && fwd.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(want.copy(U.uSun.value).negate()) > .5, 'A rainbow, right over the island.'],
  ['Warm rain', () => U.uRain.value > .5 && !isU() && !sky.sheltered(P.pos), 'Warm rain. The flowers have been hoping for this.'],
  ['Rain on the thatch', () => U.uRain.value > .4 && !!P.seat && sky.sheltered(P.pos), 'Rain on the thatch, and nowhere you need to be.'],
  ['Morning mist', () => U.uMist.value > .6 && !isU() && U.uSun.value.y < .45, 'Mist, lying on the water like a blanket.'],
  ['Bodysurfing', () => P.surf > .5, 'The wave carried you all the way in. Again?'],
  ['A reef shark', () => false, 'A blacktip reef shark, shy and graceful. It keeps its distance.'],
  ['Dolphins came to play', () => false, 'A pod of dolphins swam circles round you, one rolling over to look.'],
  ['The whale shark', () => false], ['Inside the bait ball', () => false], ['Raked sand', () => false], ['A letter from the sea', () => false],
  ['The sea grotto', () => false], ['Glowworms', () => false], ['The octopus', () => false], ['The bamboo grove', () => false], ['Wind chimes', () => false], ['A pufferfish', () => false], ['Parrotfish at breakfast', () => false], ['A warm shower', () => false], ['The paddle board', () => false], ['All the way round', () => false], ['The lighthouse', () => false], ['The keeper’s log', () => false], ['The old tortoise', () => false], ['A heron fishing', () => false], ['Frog song', () => false], ['The sunrise deck', () => false], ['Sunrise', () => false], ['A morning stretch', () => false], ['The blue hole', () => false], ['The humphead wrasse', () => false], ['The bottom of the blue hole', () => false], ['Something to be grateful for', () => false], ['The old schooner', () => false], ['Through the hold', () => false], ['The old grouper', () => false], ['The ship’s bell', () => false], ['Fruit from the tree', () => false], ['Breakfast with macaws', () => false], ['A gecko in the sun', () => false], ['A hummingbird', () => false], ['A pelican diving', () => false], ['Flying a kite', () => false], ['The stargazing net', () => false], ['Shapes in the stars', () => false], ['A lantern on the water', () => false], ['The wave organ', () => false], ['The tube run', () => false], ['All the way to the sea', () => false], ['Sanderlings', () => false], ['A hermit crab out walking', () => false], ['The mangrove lagoon', () => false], ['Mudskippers', () => false], ['Fireflies in step', () => false], ['Sparks in the water', () => false], ['A parrotfish asleep', () => false], ['The sloth', () => false], ['Bats at dusk', () => false], ['The Sky River', () => false], ['Once round the sky', () => false], ...Object.values(SHAPE_NAMES).map((n) => [n, () => false]),
  ['Life in a tide pool', () => false, 'Anemones, a hermit crab, little fish: a whole world in a puddle of sea.'],
  ['Mantas at the cleaning station', () => false, 'Mantas circling the cleaning station. One came to look at you.'],
  ['Breathing with the sea', () => false, 'Six slow breaths with the waves. In as they come, out as they go.'],
  ['A dugong grazing', () => false, 'A dugong in the seagrass. She let you stay.'],
  ['A cairn of your own', () => false, 'Nine stones, balanced by you, one breath at a time.'],
  ['Garden eels', () => isU() && near(spots.eels, 9) && eels.shown > .7 && eels.calm > 5, 'Garden eels, swaying in the current. They only come out when you are still.'],
  ['The waterfall', () => falls.near(P.pos) < 15, 'Cold, clear water, falling from the hill. Listen to it for a while.'],
  ['Behind the waterfall', () => falls.behind(P.pos), 'Behind the water. The world goes quiet and silver.'],
  ['A rainbow in the spray', () => falls.rainbow(cam.position) > .5, 'A rainbow, in the spray of the waterfall.'],
  ['Dragonflies', () => falls.near(P.pos) < 14 && U.uDay.value > .4 && falls.flies.some((d) => d.p.distanceTo(P.pos) < 2.2), 'A dragonfly, hunting over the pool. It stops in the air, then it is gone.'],
  ['The warm current', () => P.inCur > 1.5, 'A warm current, all the way round the island. Stop swimming, and let it carry you.'],
  ['A turtle riding the current', () => isU() && near(spots.rider, 6), 'A turtle, riding the current. It goes all the way round, every day.'],
  ['The slide tower', () => slide.onTop(P.pos), 'The top of the slide tower. Sit down at the gap when you are ready.'],
  ['The water slide', () => false],
  ['A message in a bottle', () => near(spots.bottle, 2.6), '“Nothing to do today. Again tomorrow, hopefully.”'],
  ['The lookout', () => Math.hypot(P.pos.x, P.pos.z - 3) < 4, 'The top of the island. Sit a while.'],
  ['Clownfish at home', () => isU() && spots.anemones.slice(0, 22).some((a) => near(a, 2.6)), 'Clownfish, tucked into their anemone.'],
  ['A sea turtle', () => isU() && spots.turtles.some((a) => near(a, 7)), 'A sea turtle, in no hurry at all.'],
  ['An eagle ray', () => isU() && spots.rays.some((r) => near(r, 9)), 'An eagle ray, flying.'],
  ['The stone arch', () => isU() && near(spots.arch, 4), 'An arch, just wide enough to swim through.'],
  ['The little wreck', () => isU() && near(spots.wreck, 7), 'An old boat. The fish live here now.'],
  ['The chest', () => isU() && near(spots.chest, 2.6), 'Gold. You can leave it; it is holiday.'],
  ['Dolphins', () => !isU() && spots.dolphins.some((d) => d.y > .3 && fwd.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(want.copy(d).sub(P.pos).normalize()) > .86 && d.distanceTo(P.pos) < 190), 'Dolphins, out past the reef.'],
  ['Glowing waves', () => U.uNight.value > .85 && !isU() && Math.abs(shore(P.pos.x, P.pos.z)) < 9, 'The waves glow where they break.'],
];
const found = new Set(); let capT = 0, checkT = 0, saveT = 20;
const store = () => {}; // nothing is saved
const say = (s, d = 5.5) => { $('#cap').textContent = s; $('#cap').classList.add('on'); capT = d; };
function journal() { $('#journal').innerHTML = found.size ? `<p>${MOOD.find(([b]) => life.bloom >= b)[1]} Found so far: ${found.size} of ${FINDS.length}</p><ul>${[...found].map((n) => `<li class="got">${n}</li>`).join('')}</ul>` : ''; }
const MOOD = [[.95, 'The island is in full bloom.'], [.7, 'The island is very happy.'], [.45, 'The island is humming.'], [.25, 'The island is waking up.'], [0, 'The island is dozing. It would love some flowers.']];
// One thing at a time you can do with E, one gift with Q
let offer = null, offerText = null, giftT = 0;
const inDeep = () => P.mode === 'swim';
const things0 = [...cozy.things, ...falls.things, ...stones.things, ...breathe.things, ...pools.things, ...zen.things, ...letters.things, ...grotto.things, ...bamboo.things, ...shower.things, ...board.things, ...light.things, ...animals.things, ...deck.things, ...thanks.things, ...ship.things, ...orchard.things, ...kite.things, ...starnet.things, ...lanterns.things, ...organ.things, ...tube.things, ...mangrove.things, ...night.things,
  { label: 'Climb onto the jetty', get pos() { return ladder; }, r: 2.1, wet: true, act: () => { P.pos.set(jetty.ex - jetty.ux * .7, jetty.y + EYE, jetty.ez - jetty.uz * .7); P.vel.set(0, 0, 0); P.mode = 'walk'; audio.splash(.4); } },
  { label: 'Ride the water slide', get pos() { return slide.entry; }, r: 1.8, act: (x) => { P.ride = { s: 0, v: 2.4, t: 0, o: 1, from: P.pos.clone(), d: V3(0, -1, 0), oy: 0, op: 0, ly: P.yaw, lp: P.pitch, roll: 0 }; P.mode = 'ride'; P.vel.set(0, 0, 0); x.say('Sit down, hold the bar, and let go.', 3); } },
  { label: 'Pet the bunny', get pos() { return bunny(); }, r: 1.9, act: (x) => { const b = bunny(); life.hearts(b, 6); audio.note(6); x.say(['So soft.', 'Its nose goes very fast.', 'It has decided you are a friend.'][Math.floor(Math.random() * 3)], 3); } }];
const river = buildSkyRiver(scene, things0), things = [...things0, ...river.things]; river.bind(P);
const ladder = V3(jetty.ex + jetty.ux * .4, 0, jetty.ez + jetty.uz * .4), bunnyP = V3();
const bunny = () => { let d = 1.9, r = null; for (const b of spots.bunnies) { const q = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (b.on > .8 && q < d) { d = q; r = bunnyP.set(b.x, b.y + .3, b.z); } } return r; };
const label = (o) => (typeof o.label === 'function' ? o.label() : o.label);
function findOffer() {
  let best = null, bd = 1e9; const p = P.pos;
  if (!P.ride && !P.lift && !asking) for (const o of things) { const a = o.pos; if (!a || (P.board && !o.board) || (P.tube && !o.tube) || (P.sky && !o.sky) || (P.seat && !o.seated) || !!o.wet !== inDeep() || !label(o)) continue; const h = Math.hypot(a.x - p.x, a.z - p.z); if (h > o.r || Math.abs(a.y - p.y) > 2.6) continue; const d = h / o.r + (seen(a, .5) ? 0 : .6); if (d < bd) { bd = d; best = o; } }
  offer = best; const s = playing ? (best ? label(best) : P.seat && P.sit === 1 ? '-' : '') : ''; if (s === offerText) return; offerText = s;
  $('#hint').classList.toggle('on', !!s); body.classList.toggle('canact', !!best && !!s); if (s === '-') $('#hint').innerHTML = '<b>W A S D</b> to get up'; else if (s) { $('#hint').innerHTML = '<b>E</b> '; $('#hint').append(s); $('#be').textContent = s; }
}
const find = (n) => { if (!found.has(n)) { found.add(n); setTimeout(() => audio.chime(), 500); store(); } };
function gift() {
  if (giftT > 0 || P.seat || P.ride || P.tube || P.sky || P.lift) return; giftT = .9; fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  if (inDeep() || P.board && ground(P.pos.x, P.pos.z) < -1.2) { life.feed(want.copy(P.pos).addScaledVector(fwd, 2.2).clone()); audio.munch(); say('Crumbs for everyone. Something is growing on the seabed, too.', 3.5); }
  else if (life.seed(P.pos, P.yaw)) { audio.sow(); say('A handful of seeds.', 2); } else say('Try a drier patch for the seeds, or swim out and feed the fish.', 3);
}

// A letter to read: it stays until you walk on, or press E again
let noteT = -1;
const note = (s) => { $('#note p').textContent = s; $('#note').classList.add('on'); noteT = 0; }, unnote = () => { noteT = -1; $('#note').classList.remove('on'); };

// A word for a stone: a small field to type in. Enter leaves it, Escape puts it back
let asking = null;
const ask = (cb, title = 'What are you thankful for?', tip = 'Enter to leave it here. Empty is fine too.') => { asking = cb; $('#word label').textContent = title; $('#wordtip').textContent = tip; for (const k in K) K[k] = false; joy.x = joy.y = 0; stick(); $('#thanks').value = ''; $('#word').classList.add('on'); $('#thanks').focus(); };
const answer = (ok) => { if (!asking) return; const cb = asking, s = $('#thanks').value.trim().replace(/\s+/g, ' ').slice(0, 22); asking = null; $('#word').classList.remove('on'); $('#thanks').blur(); if (ok) cb(s); };
$('#word').onsubmit = (e) => { e.preventDefault(); answer(true); }; $('#nword').onclick = () => answer(false);

// ---- Input ------------------------------------------------------------------
const touch = matchMedia('(pointer: coarse)').matches; if (touch) body.classList.add('touch');
function play() { if (!started) { P.yaw = Math.PI + .12; setTimeout(() => playing && capT <= 0 && say(touch ? 'Left thumb to walk, right thumb to look. The sea is warm.' : 'The sea is straight ahead. It is warm.', 6), 1800); } started = playing = true; body.classList.add('playing'); audio.start(); lock(); }
const lock = () => { if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } };
function pause() { if (!playing) return; answer(false); playing = false; for (const k in K) K[k] = false; joy.x = joy.y = 0; stick(); body.classList.remove('playing'); store(); findOffer(); $('#title').textContent = rest.state === 'done' ? 'Go gently' : 'Take your time'; $('#go').textContent = 'Back to the beach'; breakMenu(); journal(); if (document.pointerLockElement) document.exitPointerLock(); }
// How long is your break? Choosing again on the pause screen starts a new one from now
function breakMenu() { $('#left').textContent = rest.status(); if (rest.state !== 'on') $('#break input').checked = true; }
$('#break').onchange = (e) => { rest.set(+e.target.value); if (started) $('#left').textContent = rest.status(); };
$('#go').textContent = 'Step onto the sand'; $('#go').disabled = false; $('#go').onclick = play; body.classList.add('ready');
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pause(); store(); } });
const look = (dx, dy, s = .0021) => { s *= cam.fov / baseFov; P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.5, 1.5); };
const nextTime = () => { rest.release(); say(sea.next(), 3); }, nextSky = () => say(sky.next(), 3);
const act = () => {
  if (asking) return;
  if (noteT >= 0) { if (noteT > .4) unnote(); return; }
  findOffer(); const o = offer; if (!o) return;
  if (!o.seat) o.act({ audio, life, say, find, note, ask, player: P }); else { P.seat = { ...o.seat, name: o.pos === spots.swing ? 'swing' : '', key: o.pos }; P.sit = 0; P.from.copy(P.pos); P.vel.set(0, 0, 0); P.yaw = P.yaw + Math.atan2(Math.sin(o.seat.yaw - P.yaw), Math.cos(o.seat.yaw - P.yaw)); P.pitch = o.seat.pitch; say(o.say, 5); }
  findOffer();
};
const canFull = document.fullscreenEnabled || document.webkitFullscreenEnabled; if (canFull) body.classList.add('canfull');
async function fullscreen() {
  const d = document, el = d.documentElement; if (!canFull) return;
  try { if (d.fullscreenElement || d.webkitFullscreenElement) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } } catch { /* the browser said no; carry on in the window */ }
} // with the Escape key held by the page, Esc pauses first instead of dropping out of full screen
const onFull = () => { const f = !!(document.fullscreenElement || document.webkitFullscreenElement); $('#full').textContent = f ? 'Leave full screen' : 'Full screen'; if (!f) navigator.keyboard?.unlock?.(); };
document.addEventListener('fullscreenchange', onFull); document.addEventListener('webkitfullscreenchange', onFull); $('#full').onclick = $('#bf').onclick = fullscreen;
addEventListener('mousemove', (e) => { if (playing && document.pointerLockElement) look(e.movementX, e.movementY); });
addEventListener('keydown', (e) => {
  if (asking) { if (e.code === 'Escape') { e.preventDefault(); answer(false); } return; }
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) fullscreen();
  if (!playing || e.ctrlKey || e.metaKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); K[e.code] = true; if (e.repeat) return;
  if (e.code === 'KeyT') nextTime(); if (e.code === 'KeyR') nextSky(); if (e.code === 'KeyM') say(audio.toggle() ? 'Sound off' : 'Sound on', 2); if (e.code === 'KeyE') act(); if (e.code === 'KeyQ') gift(); if (e.code === 'Escape') pause();
});
addEventListener('keyup', (e) => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; });
const ptr = new Map();
canvas.addEventListener('pointerdown', (e) => { if (!playing) return; if (asking) { setTimeout(() => asking && $('#thanks').focus()); return; } if (e.pointerType === 'mouse' && !document.pointerLockElement) lock(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, move: e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 }); if (ptr.get(e.pointerId).move) stick(e.clientX, e.clientY, 0, 0); });
addEventListener('pointermove', (e) => { const q = ptr.get(e.pointerId); if (!q || !playing || document.pointerLockElement) return; if (q.move) { joy.x = clamp((e.clientX - q.ox) / 55, -1, 1); joy.y = clamp((q.oy - e.clientY) / 55, -1, 1); stick(q.ox, q.oy, joy.x, joy.y); } else look(e.clientX - q.x, e.clientY - q.y, .0045); q.x = e.clientX; q.y = e.clientY; });
const up = (e) => { if (ptr.get(e.pointerId)?.move) { joy.x = joy.y = 0; stick(); } ptr.delete(e.pointerId); };
// Show the move stick under the thumb, with its knob where you push; back to the corner when you let go
function stick(x, y, jx = 0, jy = 0) {
  const s = $('#stick'), k = s.firstChild; s.classList.toggle('on', x !== undefined);
  if (x === undefined) { s.style.left = s.style.top = s.style.bottom = ''; k.style.transform = ''; return; }
  Object.assign(s.style, { left: x - 60 + 'px', top: y - 60 + 'px', bottom: 'auto' }); k.style.transform = `translate(${jx * 55}px, ${-jy * 55}px)`;
} addEventListener('pointerup', up); addEventListener('pointercancel', up);
$('#bt').onclick = nextTime; $('#br').onclick = nextSky; $('#bp').onclick = pause; $('#be').onclick = act; $('#bq').onclick = gift;

// ---- Loop ---------------------------------------------------------------------
const shadows = true; let tick = 0;
let last = performance.now(), slow = 0, fastT = 0, avg = 16;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, now - last); last = now; const dt = Math.min(raw / 1000, .05); t += dt; step(dt, Math.min(raw / 1000, 1));
  composer.render();
  // Keep it smooth on modest laptops: trade sharpness, then glow, for frame rate
  if (raw < 250 && !document.hidden) { avg = lerp(avg, raw, .04); if (avg > 24) slow += raw; else slow = 0; if (slow > 1800) { slow = 0; avg = 17; if (grass.mesh.geometry.instanceCount > 12000) grass.thin(); else if (quality > .85) { quality *= .82; resize(); } else if (ao.enabled) ao.enabled = false; else if (bloom.enabled) bloom.enabled = false;  } }
}
function step(dt, real = dt) {
  if (playing) rest.update(real, audio, say, capT <= 0, touch); // a break keeps real time, also on slow machines
  if (playing) move(dt); else if (!started) { tour += dt; P.yaw = Math.PI + .12 + Math.sin(tour * .09) * .28; }
  const p = P.pos, W = Math.max(waveH(p.x, p.z, t), freshAt(p.x, p.z)), under = p.y < W - .02;
  // The mask slides down as you dive under, and back up onto your forehead once your head has been above the water a moment
  if (under) { maskOn = true; surfT = 0; } else if ((surfT += dt) > .5) maskOn = false;
  maskT = clamp(maskT + (maskOn ? dt / .6 : -dt / .75)); lens.uniforms.uS.value = (1 - maskT) ** 3; lens.uniforms.uM.value = maskT > 0 ? 1 : 0;
  cam.position.copy(p); if (P.mode === 'walk' && !calm && !P.seat) cam.position.y += Math.sin(P.bob * 4.2) * .022;
  cam.rotation.set(P.pitch, P.yaw, P.ride ? P.ride.roll * (calm ? .3 : 1) : P.sky ? river.roll : P.tube && !calm ? tube.roll : P.board && !calm ? board.roll * .4 : P.mode === 'swim' && !calm ? Math.sin(t * .7) * .012 : P.seat ? (P.seat.tilt ? P.seat.tilt() : Math.sin(t * .8) * P.seat.sway * .2) : 0);
  const fov = P.seat?.fov || baseFov; if (Math.abs(cam.fov - fov) > .05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); }
  if (under !== wasUnder) { wasUnder = under; audio.splash(.35); if (under) sea.bubbles(V3(p.x, p.y - .2, p.z), 22, .8); body.classList.toggle('under', under); }
  if (under && (breath -= dt) < 0) { breath = 4.5 + Math.random() * 2; fwd.set(0, -.28, -.55).applyQuaternion(cam.quaternion).add(p); sea.bubbles(fwd, 8, .1); audio.bubbles(); }
  sky.update(dt, sea.hour, playing); sea.update(dt, t, cam.position, under, playing); land.update(dt, t, p); reef.update(dt, t, p); current.update(dt, t); { const f = falls.update(dt, t, cam.position); audio.falls(f.roar, Math.max(f.brook, river.pools.pour)); } stones.update(dt, t, P, audio, say, find); eels.update(dt, t, P, say); breathe.update(dt, t, P, audio, find, say); dugong.update(dt, t, P, audio, find, say); pools.update(dt, t, P, find, say); mantas.update(dt, t, P, find, say); visitors.update(dt, t, P, isU(), find, say); whaleshark.update(dt, t, P, isU(), find, say); ball.update(dt, t, P, isU(), find, say); zen.update(dt, t, P, audio, find, say); grotto.update(dt, t, P, audio, find, say); octopus.update(dt, t, P, isU(), find, say); bamboo.update(dt, t, P, audio, find, say); puffers.update(dt, t, P, isU(), audio, find, say); shower.update(dt, t, P, audio); board.update(dt, t, P, audio, find, say); light.update(dt, t, P, cam, find, say); animals.update(dt, t, P, audio, find, say); deck.update(dt, t, P, audio, find, say); hole.update(dt, t, P, isU(), find, say); thanks.update(dt); ship.update(dt, t, P, isU(), find, say); orchard.update(dt, t, P, cam, audio, find, say); wildlife.update(dt, t, P, audio, find, say); kite.update(dt, t, P, cam, audio, find, say); starnet.update(dt, t, P, cam, audio, find, say); lanterns.update(dt, t, P); organ.update(dt, t, P, audio, find, say); tideline.update(dt, t, P, audio, find, say); tube.update(dt, t, P, audio, find, say); mangrove.update(dt, t, P, audio, find, say); night.update(dt, t, P, cam, under, find, say, playing); canopy.update(dt, t, P, cam, audio, find, say); river.update(dt, t, P, audio, find, say); letters.update(dt, t, P, isU(), playing, say); if (noteT >= 0 && playing && (noteT += dt) > 1.5 && Math.hypot(P.vel.x, P.vel.z) > .8) unnote(); if (!P.ride) audio.slide(P.sky ? river.rush : P.tube ? tube.rush : P.mode === 'swim' ? (P.current || 0) * (under ? .3 : .14) : 0); giftT -= dt; cozy.update(dt, t, p, audio, P.seat?.key, calm);
  life.update(dt, t, p, P.seat ? 0 : Math.hypot(P.vel.x, P.vel.z), sea.time, audio, started ? say : () => {}); audio.update(dt, t, p, under, U.uNight.value, !playing, spots.music, U.uRain.value, sky.sheltered(p), U.uWind.value);
  grass.update(p); cullCells(p); renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = shadows && tick++ % 3 === 0;
  if (capT > 0 && (capT -= dt) <= 0) $('#cap').classList.remove('on');
  if (playing && (checkT -= dt) < 0) { checkT = .2; findOffer(); if ((saveT -= .2) < 0) { saveT = 20; store(); } if (capT <= 0) for (const [n, f, s] of FINDS) if (!found.has(n) && f()) { found.add(n); say(s); audio.chime(); break; } }
}
// Time a few real frames behind the title and pick a sharpness this machine can hold at 60 fps
{ const gl = renderer.getContext(), px = new Uint8Array(4), one = () => { step(.016); composer.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const time = () => { one(); one(); const s = performance.now(); for (let i = 0; i < 6; i++) one(); return (performance.now() - s) / 6; };
  for (let i = 0; i < 24; i++) one(); // let the graphics card wake up first
  let ms = time(); while (ms > 24 && grass.mesh.geometry.instanceCount > 12000) { grass.thin(); ms = time(); }
  quality = Math.max(Math.min(1, devicePixelRatio), quality * Math.min(1, Math.sqrt(13 / ms))); resize(); last = performance.now(); }
requestAnimationFrame(frame);
window.beach = { river, land: spots, mangrove, night, canopy, FINDS, tube, ground, floorAt: standAt, kite, starnet, lanterns, organ, tideline, ship, orchard, wildlife, deck, hole, thanks, answer, board, light, animals, rest, whaleshark, ball, zen, letters, grotto, octopus, bamboo, puffers, shower, slide, current, falls, stones, eels, breathe, dugong, pools, mantas, visitors, sky, U, grass, ao, reef, life, cozy, things, act, gift, jetty, P, K, sea, spots, scene, renderer, cam, composer, step: (d) => { t += d; step(d); }, get stats() { return { avg, quality, bloom: bloom.enabled, under: U.uUnder.value, mode: P.mode, y: P.pos.y, found: [...found] }; } };
