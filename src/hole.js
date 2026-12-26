// The blue hole: straight out from the water slide the reef stops at a round edge, and the wall drops thirty metres into
// deep blue. Light falls in shafts, jacks turn in a slow ring, and an old humphead wrasse comes to see who you are.
import * as THREE from 'three';
import { U, GLSL, V3, HOLE, SWAY, Mesher, patch, tube, ground, fbm, lumpy, rnd, pick, clamp, lerp } from './core.js';
import { solid, movers } from './collide.js';
import { spots } from './land.js';
import { fishGeo } from './reef.js';

const { x: CX, z: CZ, r: R, depth: BED } = HOLE, TAU = Math.PI * 2, OUTER = R + 5.6;
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();

// A sea fan, branching in one plane
export const seaFan = () => { const M = new Mesher(), grow = (o, a, l, n) => { const e = o.clone().add(V3(Math.cos(a) * l, Math.sin(a) * l, 0)), cup = (v) => V3(v.x, v.y, .3 * v.x * v.x + .05 * Math.sin(v.y * 6 + v.x * 4)), w = .004 + n * .0035; tube(M, [cup(o), cup(e)], [w * 1.4, w], ['#ffffff', '#ffffff'], [o.y * .12, e.y * .12], 4); if (n) for (const q of n > 3 ? [-.5, 0, .5] : [-.36, .34]) grow(e, a + q + rnd(-.12, .12), l * rnd(.72, .92), n - 1); }; grow(V3(0, -.05, 0), 1.57, .3, 5); return M.build(); };

export function buildHole(scene) {
  const edge = (a) => ground(CX + Math.cos(a) * OUTER, CZ + Math.sin(a) * OUTER);
  const lip = (a) => (edge(a - .12) + edge(a) + edge(a + .12)) / 3 + .12;
  // How far the wall is from the middle: ledges and hollows, and a rounded edge at the top
  const wall = (a, y, top) => { const c = Math.cos(a), s = Math.sin(a), n = fbm(c * 5 + 20, s * 5 + y * .3 + 20, 4) - .5, l = fbm(c * 2 + 50, y * .55 + s * 2 + 50, 3) - .5; return R + .1 - Math.max(0, .55 + n * 1.5 + l * 1.7) + Math.max(0, 1 - (top - y) / 1.6) ** 2 * 1.3; };

  // ---- The wall, from the lip outside down to the sand ----
  const NT = 150, NY = 74, OUT = 5, p = [], ix = [];
  for (let j = 0; j <= NY + OUT; j++) for (let i = 0; i < NT; i++) {
    const a = i / NT * TAU, top = lip(a); let r, y;
    if (j < OUT) { const f = 1 - j / OUT, r0 = wall(a, top, top); r = lerp(r0, OUTER + .9, f); y = top + (fbm(Math.cos(a) * r * .6 + 9, Math.sin(a) * r * .6 + 9, 3) - .5) * .5 * Math.sin(f * Math.PI) - f * f * .65; }
    else { y = lerp(top, BED - 1.4, ((j - OUT) / NY) ** 1.12); r = wall(a, y, top); }
    p.push(CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r);
  }
  for (let j = 0; j < NY + OUT; j++) for (let i = 0; i < NT; i++) { const a = j * NT + i, b = j * NT + (i + 1) % NT, c = a + NT, d = b + NT; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const rock = new THREE.Mesh(g, patch(new THREE.MeshLambertMaterial({ color: '#8d8783', side: THREE.DoubleSide }), { key: 'bluehole', bump: [.45, 1.5], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 a1=tri(vW,rn,.16), a2=tri(vW,rn,.62); float dp=smoothstep(-4.,-24.,vW.y);
    diffuseColor.rgb*=.5+.95*a1.r*(.6+.8*a2.g); vec3 crust=mix(vec3(.50,.20,.32),vec3(.62,.40,.16),smoothstep(.4,.6,a1.b)); diffuseColor.rgb=mix(diffuseColor.rgb,crust*(.5+.9*a2.r),smoothstep(.48,.66,a1.g*.6+a2.g*.4)*mix(.75,.2,dp)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.30,.15)*(.6+.8*a2.r),smoothstep(.55,.95,rn.y)*(1.-dp)*.55);
    diffuseColor.rgb*=mix(vec3(.85),vec3(.24,.42,.58),dp); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.17,.22)*uDay*(.12+.88*exp(min(0.,vW.y+5.)*.13)); if(uUnder>.5) totalEmissiveRadiance+=diffuseColor.rgb*uLight*caustic(vW.xz*.6+vW.y*.35)*uDay*.24*smoothstep(-10.,-4.,vW.y);` }));
  rock.receiveShadow = true; scene.add(rock);
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, q = R + 1.45; solid('b', { x: CX + Math.cos(a) * q, z: CZ + Math.sin(a) * q, hx: 2.0, hz: (R + 3.4) * Math.tan(Math.PI / 44) + .05, y0: BED - 3, y1: lip(a) - .35, ry: -a, step: 0 }); }

  // ---- Sea fans and sponges on the wall ----
  const m4 = new THREE.Matrix4(), T = V3(), Y = V3(), Z = V3(), S = V3(), col = new THREE.Color(), soft = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'holefan', vert: SWAY, frag: 'totalEmissiveRadiance+=diffuseColor.rgb*.16*uDay;' });
  for (let k = 0; k < 2; k++) { const n = 34, mesh = new THREE.InstancedMesh(seaFan(), soft, n); for (let i = 0; i < n; i++) { const a = rnd(TAU), top = lip(a), y = top - 1.2 - rnd() ** 1.4 * 19, r = wall(a, y, top) + .06, s = rnd(.8, 2.1); T.set(-Math.sin(a), 0, Math.cos(a)); Y.set(-Math.cos(a), rnd(.5, 1.2), -Math.sin(a)).normalize(); Z.crossVectors(T, Y); m4.makeBasis(T, Y, Z).scale(S.setScalar(s)).setPosition(CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, col.set(pick(['#d9486a', '#c25fd0', '#f08a3c', '#f2c14a', '#b03a5a']))); } mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 2; scene.add(mesh); }
  { const n = 210, mesh = new THREE.InstancedMesh(lumpy(5, .5, 1.7, 940), patch(new THREE.MeshLambertMaterial(), { key: 'holesponge', bump: [2, 1], frag: 'diffuseColor.rgb*=.6+.7*texture2D(uNoise,vW.xz*1.3+vW.y).r; totalEmissiveRadiance+=diffuseColor.rgb*.1*uDay;' }), n), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const a = rnd(TAU), top = lip(a), y = top - .6 - rnd() ** 1.3 * 24, r = wall(a, y, top) + .02, s = rnd(.1, .46); m4.compose(T.set(CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r), q.setFromEuler(e.set(0, -a, 0)), S.set(s * .3, s * rnd(.6, 1.5), s)); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, col.set(pick(['#a8653a', '#8a4a68', '#a08a45', '#64557f', '#9a4f3e', '#5f7350']))); } mesh.computeBoundingSphere(); scene.add(mesh); }

  // ---- Shafts of light, leaning with the sun ----
  const ns = 15, sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 10), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying float vI,vD; uniform float uTime; uniform vec3 uSun; void main(){ float id=float(gl_InstanceID); vec2 r=fract(sin(vec2(id*12.99+3.,id*78.23+1.))*43758.5); float a=r.x*6.283, q=sqrt(r.y)*9.; vec3 ax=normalize(vec3(uSun.x*.35,1.,uSun.z*.35)), top=vec3(${CX.toFixed(2)}+cos(a)*q,-.3,${CZ.toFixed(2)}+sin(a)*q)+ax*0.; vec3 sd=normalize(cross(ax,cameraPosition-top+vec3(.01))); float w=.9+2.2*fract(id*.37); vec3 P=top-ax*(1.-uv.y)*27.+sd*(uv.x-.5)*w*(1.+(1.-uv.y)*.5); vUv=uv; vI=pow(max(.5+.5*sin(uTime*(.16+.16*r.x)+id*2.4),0.),1.5); vD=length(P-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vI,vD; ${GLSL} void main(){ float x=max(sin(vUv.x*3.1416),0.), n=texture2D(uNoise,vec2(vUv.x*.3+vI*.1,uTime*.01)).r; float a=x*x*pow(max(vUv.y,0.),1.15)*smoothstep(1.,.93,vUv.y)*vI*smoothstep(.2,.7,n)*smoothstep(1.,6.,vD)*exp(-vD*.022); gl_FragColor=vec4(mix(vec3(.35,.85,1.),uSunCol,.3)*a*.34*uDay,1.); }` }), ns);
  sh.frustumCulled = false; sh.renderOrder = 8; scene.add(sh);

  // ---- Big silver jacks, turning in a slow ring that opens for you ----
  const wag = 'float tl=smoothstep(.35,-.75,position.x); transformed.z+=sin(uTime*6.+ph+position.x*4.)*tl*.10;', shine = 'diffuseColor.rgb*=1.1*(.8+.35*texture2D(uNoise,vL.xy*vec2(2.,5.)).g); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.22,.28)*uDay;', NJ = 130;
  const jacks = new THREE.InstancedMesh(fishGeo({ S: 16, R: 12, H: .19, W: .11, nose: .5, dorsal: .32, fork: .95, tail: '#5d6f78', fin: '#6f828b', paint: (u, v) => mix('#eef4f5', '#54707e', v * 1.25 + .05) }), patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'jack', vert: wag, frag: shine }), NJ); jacks.frustumCulled = false; scene.add(jacks);
  const J = Array.from({ length: NJ }, (_, i) => ({ a: rnd(TAU), r: rnd(4.2, 7.6), y: rnd(-1, 1), w: rnd(.9, 1.1), s: rnd(.5, .78), h: rnd(TAU), p: V3(0, -99, 0) }));

  // ---- The humphead wrasse ----
  const wm = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'humphead', vert: 'float tl=smoothstep(.3,-.75,position.x); transformed.z+=sin(uTime*2.2+position.x*3.2)*tl*.09;', frag: `vec2 q=vL.xy*vec2(15.,17.)+.25*sin(vL.yx*31.); float sc=smoothstep(.18,.42,length(fract(q)-.5)); diffuseColor.rgb*=.78+.35*sc; float mz=smoothstep(.2,.34,vL.x); float ln=smoothstep(.55,.9,sin(vL.x*70.+sin(vL.y*46.)*2.2+vL.y*30.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.42,.10),mz*ln*.6); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.08,.18,.2)*uDay;` });
  const w = new THREE.Group(), wg = new Mesher(); { const f = fishGeo({ S: 26, R: 20, H: .245, W: .125, nose: .66, dorsal: .22, fork: .05, tail: '#3f9a8a', fin: '#2f8f94', paint: (u, v) => mix(mix('#2f8c86', '#4fae8e', u), '#1d5f78', v * .7 + (u < .2 ? .25 : 0)) }); w.add(new THREE.Mesh(f, wm)); wg.add(new THREE.SphereGeometry(1, 26, 18), { pos: [.285, .16, 0], rot: [0, 0, -.55], scale: [.15, .085, .068], color: '#2a7884' }); wg.add(new THREE.SphereGeometry(1, 20, 14), { pos: [.472, 0, 0], scale: [.045, .072, .042], color: '#2c7f86' }); for (const q of [-1, 1]) wg.add(new THREE.SphereGeometry(1, 14, 8), { pos: [.505, -.012 + q * .014, 0], scale: [.028, .013, .026], color: '#7fb8a2' }); w.add(new THREE.Mesh(wg.build(), wm)); } w.scale.setScalar(1.75); w.rotation.order = 'YZX'; scene.add(w);
  const W = { p: V3(CX + 7, -11, CZ), v: V3(), yaw: 0, a: 0, calm: 0, near: 0 }, body = { p: W.p, r: .45 }; movers.push(body);

  // ---- Fine dust on the bottom and one old anchor, lying half in the sand ----
  const A = new Mesher(), cyl = new THREE.CylinderGeometry(1, 1, 1, 12); A.add(cyl, { pos: [0, .95, 0], scale: [.07, 2.1, .07], color: '#5d4a40' }); A.add(new THREE.TorusGeometry(.17, .04, 8, 20), { pos: [0, 2.15, 0], color: '#5d4a40' }); A.add(cyl, { pos: [0, 1.75, 0], rot: [Math.PI / 2, 0, 0], scale: [.05, 1.3, .05], color: '#54443b' }); A.add(new THREE.TorusGeometry(.85, .075, 10, 26, Math.PI * .8), { pos: [0, .78, 0], rot: [0, 0, Math.PI * 1.1], color: '#5d4a40' }); for (const q of [-1, 1]) A.add(new THREE.ConeGeometry(.15, .36, 5), { pos: [q * .82, .66, 0], rot: [0, 0, -q * .35], color: '#54443b' });
  const ax = CX + 3.2, az = CZ - 2.4, anchor = new THREE.Mesh(A.build(), patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'anchor', bump: [2, 1.2], frag: 'vec4 k=texture2D(uNoise,vW.xz*.8+vW.y*.9); diffuseColor.rgb*=.6+.8*k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.22,.24),smoothstep(.5,.7,k.g)*.6); totalEmissiveRadiance+=diffuseColor.rgb*.1*uDay;' })); anchor.position.set(ax, ground(ax, az) + .3, az); anchor.rotation.set(.5, .9, 1.32, 'YZX'); scene.add(anchor); solid('c', { x: ax, z: az, r: .5, y0: BED - 2, y1: ground(ax, az) + .5, step: 0 });

  spots.hole = V3(CX, -6, CZ); spots.humphead = W.p; const q = V3(), d3 = V3(), to = V3(), UP = V3(0, 1, 0), X = V3(); let met = false, deep = false, wm2 = false, low = 0;
  return {
    wrasse: W, jacks: J, lip, wall, at: HOLE,
    update(dt, t, P, under, find, say) {
      const dx = P.pos.x - CX, dz = P.pos.z - CZ, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), on = d < 62; jacks.visible = w.visible = anchor.visible = on && (under || d < 40); sh.visible = under && on && U.uDay.value > .05; if (!on) return;
      // Coming over the rounded edge: the rock carries you, so you never sink behind the wall
      if (P.mode === 'swim' && d > R - .1 && d < OUTER) { const y = lip(a); if (P.pos.y > y - 1 && P.pos.y < y + .5) { P.pos.y = lerp(P.pos.y, y + .5, 1 - Math.exp(-dt * 10)); P.vel.y = Math.max(0, P.vel.y); } }
      const inside = d < R && under; if (!met && inside && P.pos.y < lip(a) + 1.5) { met = true; find('The blue hole'); say('The reef stops here, and the blue goes on down.', 5.5); }
      low = inside && P.pos.y < BED + 4.5 ? low + dt : 0; if (!deep && low > 1.5) { deep = true; find('The bottom of the blue hole'); say('Thirty metres down. Look up. The whole sky fits in a circle.', 6.5); }
      const sp = P.vel.length();
      J.forEach((f, i) => { // the ring rises and sinks as it turns
        const A1 = f.a + t * .115 * f.w * (6 / f.r) ** .4, pos = (h) => { const b = A1 + h; return q.set(CX + Math.cos(b) * f.r, -12.5 + f.y * 3.2 + 1.7 * Math.sin(b * 2 + t * .07) + .2 * Math.sin(t * .8 + f.h), CZ + Math.sin(b) * f.r); };
        X.copy(pos(.03)); pos(0); X.sub(q).normalize(); d3.subVectors(q, P.pos); const l = d3.length(); if (l < 2.6 && l > .01) { q.addScaledVector(d3, (2.6 - l) / l * .85); const e = Math.hypot(q.x - CX, q.z - CZ); if (e > R - 1.4) { q.x = CX + (q.x - CX) / e * (R - 1.4); q.z = CZ + (q.z - CZ) / e * (R - 1.4); } }
        if (f.p.y < -90) f.p.copy(q); else f.p.lerp(q, 1 - Math.exp(-dt * 3)); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); m4.makeBasis(X, Y, Z).scale(S.setScalar(f.s)).setPosition(f.p); jacks.setMatrixAt(i, m4); }); jacks.instanceMatrix.needsUpdate = true;
      // He keeps to his wall, until somebody hangs still long enough to be interesting
      W.calm = inside && sp < 1.1 ? W.calm + dt : Math.max(0, W.calm - dt * 2); const curious = W.calm > 3 && P.pos.y > BED + 1.5, l = W.p.distanceTo(P.pos);
      if (curious) { W.a += dt * .13; to.set(P.pos.x + Math.cos(W.a) * 2.7, clamp(P.pos.y - .1 + .3 * Math.sin(t * .4), BED + 1.6, -3.6), P.pos.z + Math.sin(W.a) * 2.7); } else { W.a = Math.atan2(W.p.z - CZ, W.p.x - CX) + .3; to.set(CX + Math.cos(W.a) * 8.2, -10 + 3.5 * Math.sin(t * .06), CZ + Math.sin(W.a) * 8.2); }
      { const e = Math.hypot(to.x - CX, to.z - CZ); if (e > R - 2.6) { to.x = CX + (to.x - CX) / e * (R - 2.6); to.z = CZ + (to.z - CZ) / e * (R - 2.6); } }
      d3.subVectors(to, W.p); const dd = d3.length(); d3.multiplyScalar(Math.min(1.15, dd * .55) / (dd || 1)); if (l < 1.7) d3.addScaledVector(q.subVectors(W.p, P.pos).normalize(), (1.7 - l) * 1.6); W.v.lerp(d3, 1 - Math.exp(-dt * 1.1)); W.p.addScaledVector(W.v, dt);
      const hs = Math.hypot(W.v.x, W.v.z), face = curious && l < 4.2 && hs < .55 ? Math.atan2(-(P.pos.z - W.p.z), P.pos.x - W.p.x) + .9 * Math.sin(t * .17) : Math.atan2(-W.v.z, W.v.x); W.yaw += Math.atan2(Math.sin(face - W.yaw), Math.cos(face - W.yaw)) * (1 - Math.exp(-dt * 1.3));
      w.position.copy(W.p); w.rotation.set(.05 * Math.sin(t * .7), W.yaw, clamp(W.v.y * .5, -.35, .35)); W.near = curious && l < 3.6 ? W.near + dt : 0; if (!wm2 && W.near > 1.5) { wm2 = true; find('The humphead wrasse'); say('A humphead wrasse, as big as you are. He turns one eye, then the other.', 6); }
    },
  };
}
