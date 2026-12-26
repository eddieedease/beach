// Breathe with the waves: a bleached driftwood log on the quiet back beach, facing the sunrise. Sit on it, and the
// little waves at your feet slow to a calm breath: the water slides up the sand while you breathe in (4 s), rests while
// you hold (2 s), and slips back while you breathe out (6 s). Nothing on screen counts for you; the sea does.
import * as THREE from 'three';
import { A0, U, GLSL, V3, at, ground, patch, lumpy, Mesher, clamp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

export const BREATHE = (() => { const a = A0 + 3.1, [x, z] = at(a, -8); return { a, x, z }; })();
const IN = 4, HOLD = 2, OUT = 6, REST = 1, CYCLE = IN + HOLD + OUT + REST;
const LOW = -.12, HIGH = .36; // the water's edge, in metres of height up the sand
const ease = (k) => k * k * (3 - 2 * k);

export function buildBreathe(scene) {
  const { a } = BREATHE, out = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-out.z, 0, out.x); // out: towards the sea
  // ---- The log: one long silver-grey trunk with a stub of root at one end ----
  const M = new Mesher(), g0 = ground(BREATHE.x, BREATHE.z);
  const trunk = new THREE.CylinderGeometry(.21, .25, 3.4, 14, 10, false).rotateZ(Math.PI / 2), p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .06 * Math.sin(x * 3.1 + Math.atan2(z, y) * 3) + .04 * Math.sin(x * 7.3); p.setXYZ(i, x, y * k, z * k * 1.05); }
  trunk.computeVertexNormals(); M.add(trunk, { pos: [0, 0, 0], color: '#bdb6a8' });
  M.add(lumpy(3, .25, 1.6, 41), { pos: [1.75, .05, 0], scale: [.38, .42, .44], color: '#a9a293' });
  for (const [x, ry, l] of [[-.6, .7, .55], [.5, -2.3, .4]]) M.add(new THREE.CylinderGeometry(.04, .08, l, 7).translate(0, l / 2, 0).rotateZ(-1.15).rotateY(ry), { pos: [x, .05, 0], color: '#b3ab9c' });
  const log = new THREE.Mesh(M.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'driftwood', bump: [.25, 1.2, 1],
    frag: `vec4 k=tri(vL*vec3(.6,6.,6.),normalize(vNormal*mat3(viewMatrix)),.9); diffuseColor.rgb*=.78+.3*k.r-.18*smoothstep(.62,.7,k.g); /* weathered grain and cracks */`,
  }));
  log.position.set(BREATHE.x, g0 + .14, BREATHE.z); log.rotation.set(0, Math.atan2(side.x, side.z) - Math.PI / 2, .03);
  log.castShadow = log.receiveShadow = true; scene.add(log);
  solid('b', { x: BREATHE.x, z: BREATHE.z, y0: g0 - 1, y1: g0 + .36, hx: 1.75, hz: .22, ry: Math.atan2(-side.z, side.x), step: .5 });

  // ---- The breathing water: a thin sheet at the height of the water's edge. The sloping sand hides it where the
  // sand is higher, so it reads as a wash running up the beach; foam lace sits on its edge and wet sand stays behind ----
  const mid = V3(BREATHE.x, 0, BREATHE.z).addScaledVector(out, 7.5), uLv = { value: LOW }, uWl = { value: LOW }, uOn = { value: 0 };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(16, 13, 1, 1).rotateX(-Math.PI / 2).rotateY(Math.atan2(out.x, out.z)), new THREE.ShaderMaterial({
    uniforms: { ...U, uLv, uWl, uOn, uMid: { value: mid }, uOut: { value: out } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uLv,uWl; varying vec3 vW; void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; w.y=max(uLv,uWl)+.012; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uLv,uWl,uOn; uniform vec3 uMid,uOut; varying vec3 vW; ${GLSL}
      void main(){ vec2 hm=hmap(vW.xz); float g=hm.x, d=uLv-g; vec2 q=vW.xz-uMid.xz; float along=dot(q,vec2(-uOut.z,uOut.x)), sea=dot(q,uOut.xz);
        float fade=smoothstep(8.,4.5,abs(along))*smoothstep(6.5,3.,sea)*uOn; /* soft at the sides, gone where the real sea takes over */
        vec4 n=texture2D(uNoise,vW.xz*.13+vec2(uTime*.01,0.)), m=texture2D(uNoise,vW.xz*.41-vec2(0.,uTime*.02));
        vec3 lit=uLight*.32+uHorizon*.3+uZenith*.34; vec4 c=vec4(0.);
        if(d>0.){ float lace=smoothstep(.022+.03*n.r,.0,d)+smoothstep(.55,.75,m.g)*smoothstep(.09,.02,d)*.7; /* the frothy edge and bubbles just behind it */
          vec3 water=mix(vec3(.62,.82,.8)*lit*1.4,uZenith*1.1+uHorizon*.3,.35); c=vec4(mix(water,lit*1.9,clamp(lace,0.,1.)),clamp(smoothstep(0.,.08,d)*.32+lace*.8,0.,.9)); }
        else if(g<uWl) c=vec4(vec3(.16,.13,.09)*lit,.28*smoothstep(0.,.04,uWl-g)); /* dark wet sand where it just was */
        c.a*=fade; if(c.a<.005) discard; gl_FragColor=c; }`,
  }));
  sheet.position.copy(mid); sheet.frustumCulled = false; sheet.renderOrder = 5.4; scene.add(sheet);

  const eye = V3(BREATHE.x, g0 + 1.15, BREATHE.z).addScaledVector(out, .1), seatPos = V3(BREATHE.x, g0 + .5, BREATHE.z);
  spots.breathe = seatPos;
  let t0 = 0, sat = 0, breaths = 0, wet = LOW, told = false, last = -1;
  const things = [{
    label: 'Sit and breathe with the waves', pos: seatPos, r: 2.2,
    say: 'Breathe in as the water comes up the sand. Hold. Breathe out as it slips away.',
    seat: { at: () => eye, yaw: Math.atan2(-out.x, -out.z), pitch: -.14, exit: V3(BREATHE.x, g0, BREATHE.z).addScaledVector(out, -1.3), sway: 0 },
  }];
  return {
    things,
    // Where in the breath you are: 'in', 'hold', 'out', 'rest', or '' when nobody is sitting here
    phase: '',
    update(dt, t, P, audio, find, say) {
      const here = P.seat && P.seat.key === seatPos && P.sit > .9;
      sat = here ? sat + dt : 0; uOn.value = clamp(uOn.value + (here ? dt : -dt) * .5);
      if (!here && uOn.value <= 0) { this.phase = ''; audio.breath(0, 0); return; }
      if (here && sat < dt * 1.5) t0 = t + 2.5 - IN - HOLD - OUT; // sit down, and the first wash comes after a moment
      const c = ((t - t0) % CYCLE + CYCLE) % CYCLE, k = Math.floor((t - t0) / CYCLE);
      let f, ph, rumble = 0, fizz = 0;
      if (c < IN) { f = ease(c / IN); ph = 'in'; rumble = Math.sin(Math.PI * c / IN) * .9; fizz = c / IN * .3; }
      else if (c < IN + HOLD) { f = 1 + .01 * Math.sin((c - IN) * 5); ph = 'hold'; fizz = .5; }
      else if (c < IN + HOLD + OUT) { const o = (c - IN - HOLD) / OUT; f = 1 - ease(o); ph = 'out'; fizz = .55 * (1 - o) ** 1.2; rumble = .12 * (1 - o); }
      else { f = 0; ph = 'rest'; }
      this.phase = here ? ph : '';
      uLv.value = LOW + (HIGH - LOW) * f; wet = Math.max(uLv.value, wet - dt * .02); uWl.value = wet; // the wet line dries slowly
      audio.breath(rumble * uOn.value, fizz * uOn.value);
      if (here && k !== last) { if (last >= 0 && k > last) breaths++; last = k;
        if (breaths === 6) find('Breathing with the sea');
        if (breaths === 12 && !told) { told = true; say('However long you stay here is enough.', 5); } }
      if (!here) { breaths = 0; last = -1; }
    },
  };
}
