// A colony of garden eels on a sandy slope in the warm current. Each one lives in its own burrow and leans into the flow,
// picking plankton out of the water. Rush, and they sink back into the sand. Stay still, and slowly they come out again:
// the far ones first, the ones right below you last.
import * as THREE from 'three';
import { A0, U, GLSL, V3, at, ground, patch, rnd, clamp, lerp } from './core.js';
import { spots } from './land.js';

export const EELS = (() => { const a = A0 + 2.15, [x, z] = at(a, 64); return { a, x, z, r: 9 }; })();
const L = .58; // how far an eel reaches out of the sand

export function buildEels(scene) {
  const n = 150, flow = V3(-Math.sin(EELS.a), 0, Math.cos(EELS.a)); // the current runs this way here
  // ---- One eel: a slim tube along +y, the head a little thicker ----
  const geo = (() => {
    const S = 7, K = 16, pos = [], idx = [];
    for (let k = 0; k <= K; k++) { const t = k / K, r = .0105 + .003 * Math.exp(-(((t - .96) / .05) ** 2)) - .004 * (t > .985 ? (t - .985) / .015 : 0); for (let j = 0; j < S; j++) { const a = j / S * 6.2832; pos.push(Math.cos(a) * r, t * L, Math.sin(a) * r); } }
    for (let k = 0; k < K; k++) for (let j = 0; j < S; j++) { const a = k * S + j, b = k * S + (j + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
    pos.push(0, L + .006, 0); const tip = pos.length / 3 - 1; for (let j = 0; j < S; j++) idx.push(K * S + j, tip, K * S + (j + 1) % S);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const E = new Float32Array(n), PH = new Float32Array(n);
  const ig = new THREE.InstancedBufferGeometry().copy(geo); ig.instanceCount = n;
  const aE = new THREE.InstancedBufferAttribute(E, 1); aE.setUsage(THREE.DynamicDrawUsage); ig.setAttribute('aE', aE); ig.setAttribute('aPh', new THREE.InstancedBufferAttribute(PH, 1));
  const mat = patch(new THREE.MeshLambertMaterial(), {
    key: 'eel', vhead: 'attribute float aE,aPh; varying float vPh,vT;',
    vert: `float t=position.y/${L}, e=aE; vPh=aPh; vT=t;
      float lean=.17*smoothstep(.5,1.,t)*t+.05*sin(t*2.6)*t; /* up out of the sand, then the head curls into the current */
      float sway=sin(uTime*1.3+aPh*6.28+t*2.4)*.05*t*t+sin(uTime*.6+aPh*3.)*.03*t, strike=pow(max(0.,sin(uTime*.8+aPh*40.)),60.)*.06*smoothstep(.7,1.,t);
      transformed.x+=(lean+sway+strike)*(.4+.6*e); transformed.z+=sin(uTime*1.05+aPh*9.)*.03*t*t; transformed.y-=(1.-e)*${(L + .06).toFixed(2)};`,
    fhead: 'varying float vPh,vT;',
    frag: `vec4 nz=texture2D(uNoise,vec2(vT*4.+vPh,atan(vL.z,vL.x)*.25+vPh)); bool orange=fract(vPh*7.)<.18;
      vec3 c=orange?mix(vec3(.95,.45,.12),vec3(1.,.92,.8),step(.5,fract(vT*9.))*.8):vec3(.86,.84,.76)*(1.-.85*smoothstep(.6,.66,nz.r)); /* spotted, or a few orange ones with pale bands */
      c=mix(c,vec3(.03),step(.94,vT)*step(.6,abs(vL.z)/.013)); /* eyes */ diffuseColor.rgb=c;`,
  });
  const eels = new THREE.Mesh(ig, mat); eels.frustumCulled = false; scene.add(eels);
  // Burrows: a little ring of sand round each hole
  const holes = new THREE.InstancedMesh(new THREE.TorusGeometry(.03, .016, 5, 10).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b9a98a' }), n);
  const o3 = new THREE.Object3D(), list = [];
  for (let i = 0, k = 0; i < 3000 && k < n; i++) {
    const r = Math.sqrt(rnd()) * EELS.r, a = rnd(6.283), x = EELS.x + Math.cos(a) * r, z = EELS.z + Math.sin(a) * r;
    if (list.some((e) => Math.hypot(e.x - x, e.z - z) < .38)) continue;
    const y = ground(x, z); list.push({ x, z, y, need: rnd(0, 4), wait: 0 }); PH[k] = rnd();
    o3.position.set(x, y + .004, z); o3.rotation.set(0, Math.atan2(flow.z, -flow.x), 0); o3.scale.setScalar(1); o3.updateMatrix(); ig.attributes.aPh.needsUpdate = true;
    holes.setMatrixAt(k, o3.matrix); k++;
  }
  // Each eel's own matrix lives in instance attributes: where its burrow is, facing into the current
  const off = new Float32Array(n * 4); list.forEach((e, i) => off.set([e.x, e.y - .02, e.z, rnd(-.4, .4)], i * 4)); ig.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4));
  mat.onBeforeCompile = ((old) => (sh) => { old(sh); sh.vertexShader = sh.vertexShader.replace('attribute float aE,aPh;', 'attribute float aE,aPh; attribute vec4 aO;')
    .replace('#include <project_vertex>', `{ float ca=cos(${Math.atan2(flow.z, -flow.x).toFixed(4)}+aO.w), sa=sin(${Math.atan2(flow.z, -flow.x).toFixed(4)}+aO.w); transformed=vec3(transformed.x*ca+transformed.z*sa,transformed.y,-transformed.x*sa+transformed.z*ca)+aO.xyz; objectNormal=vec3(objectNormal.x*ca+objectNormal.z*sa,objectNormal.y,-objectNormal.x*sa+objectNormal.z*ca); }
      #include <project_vertex>`); })(mat.onBeforeCompile);
  holes.count = list.length; ig.instanceCount = list.length; holes.receiveShadow = true; scene.add(holes);

  // ---- Plankton drifting through the colony, and the eels snapping at it ----
  const pn = 320, pp = new Float32Array(pn * 3); for (let i = 0; i < pn; i++) pp.set([rnd(-1, 1), rnd(), rnd(-1, 1)], i * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  const plank = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: V3(EELS.x, ground(EELS.x, EELS.z), EELS.z) }, uF: { value: flow } }, transparent: true, depthWrite: false,
    vertexShader: `uniform vec3 uC,uF; varying float vA; ${GLSL}
      void main(){ float R=${(EELS.r + 3).toFixed(1)}; vec3 s=vec3(uF.z,0.,-uF.x); float along=mod(position.x*R+uTime*.6+R,2.*R)-R, side=position.z*R;
        vec3 p=uC+uF*along+s*side+vec3(0.,.15+position.y*1.6+sin(uTime*.7+position.z*20.)*.05,0.); vec4 m=viewMatrix*vec4(p,1.);
        vA=step(.5,uUnder)*smoothstep(R,R-3.,abs(along))*smoothstep(9.,2.,-m.z); gl_PointSize=2.2*${devicePixelRatio.toFixed(1)}; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float vA; void main(){ vec2 q=gl_PointCoord-.5; if(dot(q,q)>.25||vA<.01) discard; gl_FragColor=vec4(.85,.95,.9,vA*.55); }` }));
  plank.frustumCulled = false; plank.renderOrder = 7; scene.add(plank);
  spots.eels = V3(EELS.x, ground(EELS.x, EELS.z) + .5, EELS.z);

  let calm = 0, lastYaw = 0, scared = false, wasNear = false;
  return {
    // How many of the eels near you are out (0..1)
    shown: 0,
    update(dt, t, P, say) {
      const p = P.pos, d0 = Math.hypot(p.x - EELS.x, p.z - EELS.z), near = d0 < EELS.r + 25;
      eels.visible = holes.visible = near; if (!near) { calm = 30; return; }
      const sp = P.vel.length(), look = Math.abs(Math.atan2(Math.sin(P.yaw - lastYaw), Math.cos(P.yaw - lastYaw))) / Math.max(dt, 1e-3); lastYaw = P.yaw;
      const rush = sp > .9 || look > 2.2; calm = rush ? Math.min(calm, 0) : sp < .45 ? calm + dt : calm + dt * .3;
      const fear = 1.2 + sp * 3.2; let out = 0, cnt = 0, hid = 0;
      list.forEach((e, i) => {
        const d = Math.hypot(p.x - e.x, (p.y - e.y) * .8, p.z - e.z);
        if (d < fear && sp > .5) { e.wait = d * .07; E[i] = Math.max(0, E[i] - dt * 4); hid++; } // they drop, in a ripple outwards from you
        else if ((e.wait -= dt) < 0 && calm > Math.max(0, 9 - d) * 1.1 + e.need) E[i] = Math.min(1, E[i] + dt * (.15 + .25 * Math.max(0, Math.sin(t * .9 + i)))); // out a little, a pause, a little more
        if (d < 6) { cnt++; out += E[i]; }
      });
      this.shown = cnt ? out / cnt : 0; aE.needsUpdate = true;
      if (hid > 12 && !scared && P.mode === 'swim') { scared = true; say('They hide when you rush. Stay very still, and they come back.', 6); }
      wasNear = d0 < 12;
    },
    get calm() { return calm; },
  };
}
