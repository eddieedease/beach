// The waterfall on the west side: a stream on a terrace pours over a rock lip into a jungle pool, and a second stream
// winds from the pool down to the sea. You can swim in the pool, sit by it, and walk along the ledge behind the falling water.
import * as THREE from 'three';
import { RUN, U, GLSL, V3, FALLS, Mesher, patch, SWAY, instances, lumpy, tube, ground, freshAt, rnd, pick, lerp, clamp } from './core.js';
import { solid } from './collide.js';
import { spots } from './land.js';

const { pl: PL, top: TOP } = FALLS;
const W = (u, v, y = 0) => { const [x, z] = FALLS.w(u, v); return V3(x, y, z); };
const G = (u, v) => ground(...FALLS.w(u, v));
const NU = V3(FALLS.nx, 0, FALLS.nz), NV = V3(FALLS.tx, 0, FALLS.tz), UP = V3(0, 1, 0);
const RY = Math.atan2(-FALLS.nz, FALLS.nx); // turns a box so its x runs inland
// The falling water: it leaves the lip at V0 m/s and drops freely to the pool
const U0 = FALLS.lip + .15, V0 = 1.35, H0 = TOP + .08, TF = Math.sqrt((H0 - PL) / 4.9);
const IMP = W(U0 - V0 * TF, 0, PL); // where it lands
const halfW = (tau) => .85 + .55 * (tau / TF) ** 1.3;
const WHITE = 'uLight*.32+uHorizon*.3+uZenith*.34+vec3(.01,.2,.4)*uNight*.4';

// Is there water, or something solid, here? Plants keep clear of both, and of the paths round the pool
const wet = (x, z, pad) => { const f = freshAt(x, z); if (f > -1e8 && ground(x, z) < f + .2) return true; for (const S of [FALLS.low, FALLS.up]) { const q = FALLS.nearest(S, x, z); if (q && q.w < q.hw + pad) return true; } return false; };
const onPath = (u, v) => (u > -3.5 && u < 5.4 && Math.abs(v) > 4.6 && Math.abs(v) < 7.8) || (u > 3 && u < 5.2 && Math.abs(v) < 5.2);

export function buildFalls(scene) {
  const group = new THREE.Group(); scene.add(group);
  spots.falls = IMP.clone().setY(PL + 1.5);

  // ---- Rock: dark and wet near the water, mossy on top ----
  const rockMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'fallsrock', bump: [.35, 1.5], uniforms: { uImp: { value: IMP }, uPL: { value: PL } }, fhead: 'uniform vec3 uImp; uniform float uPL;',
    frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k1=tri(vW,rn,.21), k2=tri(vW,rn,1.1);
      float crack=smoothstep(.0,.05,abs(k1.g-.5)); diffuseColor.rgb*=(.42+.75*k1.r)*(.62+.7*k2.g)*(.72+.28*crack);
      float spray=exp(-pow(length(vW.xz-uImp.xz)/4.5,2.))*smoothstep(uPL+8.,uPL+2.,vW.y), wet=max(smoothstep(uPL+1.1,uPL+.15,vW.y),spray);
      float moss=smoothstep(.3,.75,rn.y+(k2.r-.5)*.9)*smoothstep(.3,.6,k1.b+.15*wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.09,.16,.035),vec3(.24,.32,.07),k2.g),moss*.92);
      diffuseColor.rgb*=mix(1.,.5,wet*(1.-moss*.5));
      if(vW.y<uPL&&length(vW.xz-uImp.xz)<9.){ float dp=uPL-vW.y; diffuseColor.rgb*=exp(-dp*vec3(.42,.16,.2))*(.85+caustic(vW.xz*1.3)*.9*uDay*exp(-dp*.25)); }
      vec3 v=normalize(cameraPosition-vW); float F=.04+.96*pow(1.-max(dot(v,rn),0.),5.);
      if(uUnder<.5) totalEmissiveRadiance+=skyColor(reflect(-v,rn),0.)*F*wet*.3;` });
  const R = [lumpy(3, .34, 1.3, 1), lumpy(3, .28, 1.9, 7), lumpy(2, .42, 1.1, 3)], FLAT = lumpy(3, .14, 1.2, 11), LEAVES = lumpy(3, .5, 2.6, 5), rk = new Mesher();
  const rcol = () => pick(['#5d5850', '#4f4b45', '#6b665c', '#57544a', '#625a4e']);
  const rock = (p, a, b, c, o = {}) => {
    const ry = o.ry ?? rnd(6.28); rk.add(o.geo || pick(R), { pos: [p.x, p.y, p.z], rot: [rnd(-.15, .15), ry, rnd(-.15, .15)], scale: [a, b, c], color: rcol() });
    if (o.solid !== false && Math.max(a, c) > .42) solid('e', { x: p.x, y: p.y, z: p.z, a: a * .9, b: b * .9, c: c * .9, ry, step: o.step ?? .5 });
  };
  // The cliff, in tiers that reach further out as they go up, so the top overhangs the ledge
  // Layers of dark rock, big slabs low down and smaller ones higher up, each reaching a little further out; lower at the ends
  const faceU = (y, v) => 5.8 - (y - PL) * .17 + v * v * .012, faceTop = (v) => Math.min(TOP - .2, G(8.5, v) - .2);
  for (let i = 0; i < 150; i++) {
    const v = rnd(-9, 9), top = faceTop(v), y = PL + .2 + Math.pow(rnd(), 1.15) * (top - PL - .2), f = (y - PL) / 6.6, a = lerp(1.7, .75, f) * rnd(.7, 1.25);
    if (Math.abs(v) < 1.6 && y > PL + 1 && rnd() < .5) continue; // fewer behind the water, so it shows through dark
    rock(W(faceU(y, v) + rnd(-.1, .3) + a * .25, v, y), a * rnd(.9, 1.3), a * rnd(.42, .7), a * rnd(1, 1.5));
  }
  for (let v = -8; v <= 8; v += rnd(1.4, 2)) for (let y = PL + .8; y < faceTop(v); y += rnd(1.1, 1.6)) rock(W(faceU(y, v) + 1.5, v, y), rnd(1, 1.4), rnd(.7, 1), rnd(1.1, 1.5), { solid: false }); // behind, so no earth shows through gaps
  rock(W(5.9, 0, TOP - .47), 1.65, .45, 1.9, { geo: FLAT, ry: RY }); // the lip
  for (const s of [-1, 1]) { rock(W(5.3, s * 1.45, TOP + .02), .62, .55, .7); rock(W(5.7, s * 2.6, TOP + .15), .9, .75, 1); rock(W(6.6, s * 3.9, TOP + .1), 1, .8, 1.2); }
  for (let u = 6.5; u < 18; u += rnd(1.4, 2.1)) for (const s of [-1, 1]) { const v = s * rnd(7.8, 10.5); rock(W(u, v, G(u, v) + .1), rnd(.7, 1.3), rnd(.5, .9), rnd(.8, 1.4)); }
  // The ledge behind the water: flat stones you can walk on
  for (const v of [-3.3, 0, 3.3]) rock(W(3.95, v, PL + .1), .9, .32, 1.75, { geo: FLAT, ry: RY, solid: false });
  { const c = W(3.95, 0); solid('b', { x: c.x, z: c.z, hx: .85, hz: 4.9, y0: PL - 1, y1: PL + .42, ry: RY }); }
  // Boulders round the pool, half in the water; paths and the outlet stay open
  for (let q = 0; q < 6.28; q += rnd(.32, .5)) {
    const du = Math.cos(q), dv = Math.sin(q), u = -.8 + du * 3.9 * 1.12, v = dv * 5.4 * 1.12;
    if ((du < -.9) || (u > 2.6 && Math.abs(v) < 5.3) || onPath(u, v)) continue;
    rock(W(u, v, PL - .05), rnd(.4, .85), rnd(.35, .6), rnd(.45, .9), { step: .7 });
  }
  // Along the streams: bank stones, stones in the rapids, stepping stones, and the spring where it all starts
  const S0 = FALLS.low, S1 = FALLS.up, at = (S, i, w) => { const j = Math.min(i + 1, S.n - 1), k = Math.max(i - 1, 0), dx = S.x[j] - S.x[k], dz = S.z[j] - S.z[k], l = Math.hypot(dx, dz); return V3(S.x[i] - dz / l * w, S.wl[i], S.z[i] + dx / l * w); };
  for (let i = 4; i < S0.n - 6; i += Math.floor(rnd(4, 8))) { const s = rnd() < .5 ? -1 : 1, p = at(S0, i, s * (S0.hw[i] + rnd(0, .4))); p.y = ground(p.x, p.z) + .05; rock(p, rnd(.3, .65), rnd(.25, .45), rnd(.3, .7), { step: .6 }); }
  for (let i = 2; i < S0.n - 3; i++) if (S0.wl[i] - S0.wl[i + 2] > .12) for (let k = 0; k < 2; k++) { const p = at(S0, i, rnd(-.7, .7) * S0.hw[i]); p.y -= .12; rock(p, rnd(.18, .34), rnd(.14, .24), rnd(.18, .34), { solid: false }); }
  const SS = 46; for (let k = -1; k <= 1; k++) { const p = at(S0, SS + k, k * .62 * S0.hw[SS]); p.y = S0.wl[SS] - .08; rock(p, .38, .2, .4, { geo: FLAT, solid: false }); solid('c', { x: p.x, z: p.z, r: .36, y0: p.y - 1, y1: p.y + .2, step: .7 }); }
  for (let i = 0; i < S1.n - 4; i += Math.floor(rnd(3, 6))) { const s = rnd() < .5 ? -1 : 1, p = at(S1, i, s * (S1.hw[i] + rnd(.05, .3))); p.y = ground(p.x, p.z) + .05; rock(p, rnd(.3, .6), rnd(.25, .45), rnd(.3, .6)); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, p = at(S1, 0, 0).add(V3(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1)); p.y = ground(p.x, p.z) + .15; rock(p, rnd(.4, .7), rnd(.35, .55), rnd(.4, .7)); }
  const rocksMesh = new THREE.Mesh(rk.build(), rockMat); rocksMesh.castShadow = rocksMesh.receiveShadow = true; group.add(rocksMesh);

  // ---- The falling water: a few sheets of streaks that move with the water ----
  const fall = (() => {
    const C = 28, Rr = 44, pos = [], aF = [], idx = []; let base = 0;
    for (const [layer, du, wk] of [[0, -.06, 1], [1, .1, .82], [2, -.2, .55]]) {
      for (let r = 0; r <= Rr; r++) for (let c = 0; c <= C; c++) {
        const tau = (r / Rr) * TF, s = c / C * 2 - 1, hw = halfW(tau) * wk, p = W(U0 - V0 * tau + du * (1 + tau), s * hw, H0 - 4.9 * tau * tau);
        pos.push(p.x, p.y, p.z); aF.push(s, tau, layer);
      }
      for (let r = 0; r < Rr; r++) for (let c = 0; c < C; c++) { const a = base + r * (C + 1) + c; idx.push(a, a + C + 1, a + 1, a + 1, a + C + 1, a + C + 2); }
      base += (Rr + 1) * (C + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 3)); g.setIndex(idx);
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uN: { value: NU } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `uniform vec3 uN; attribute vec3 aF; varying vec3 vF,vP; ${GLSL}
        void main(){ vF=aF; vec3 p=position+uN*sin(aF.y*11.-uTime*8.+aF.x*4.+aF.z*2.)*.04*aF.y/${TF.toFixed(3)}; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 uN; varying vec3 vF,vP; ${GLSL}
        void main(){ float s=vF.x, k=vF.y/${TF.toFixed(3)}, fl=vF.y-uTime;
          vec4 a=texture2D(uNoise,vec2(s*.55+vF.z*.37,fl*.55)), b=texture2D(uNoise,vec2(s*1.7+.3+vF.z*.5,fl*1.6)), c=texture2D(uNoise,vec2(s*4.3+.6,fl*4.1+vF.z));
          float st=a.r*.5+b.g*.35+c.b*.3, edge=smoothstep(1.02,.72,abs(s)+(b.r-.5)*.55*(.35+k));
          float al=smoothstep(.3,.74,st)*edge; al=mix(al*.75,min(1.,al*1.3+.22*edge),smoothstep(0.,1.,k))*(vF.z>1.5?.6:1.)*smoothstep(0.,.04,k+.02);
          vec3 white=${WHITE}, deep=vec3(.08,.2,.2)*(uDay*.8+.1);
          vec3 col=mix(deep+white*.3,white,clamp(smoothstep(.35,.8,st)*.7+k*.35,0.,1.));
          vec3 v=normalize(vP-cameraPosition); col+=uLight*uDay*pow(max(dot(v,uSun),0.),6.)*.35;
          float dist=length(vP-cameraPosition), back=smoothstep(-.1,.4,dot(cameraPosition-vP,uN)); /* thin when close, and seen from behind it is a silver veil */
          al*=mix(.38,1.,smoothstep(.8,7.,dist))*mix(1.,.45,back)*(vF.z>0.5?mix(1.,.25,back):1.); col*=mix(1.,.72,back);
          gl_FragColor=vec4(col,al*.93); }` }));
  })();
  fall.renderOrder = 6; fall.frustumCulled = false; group.add(fall);

  // ---- Mist and splashes where it lands, with a rainbow when the sun is behind you ----
  const mist = (() => {
    const n = 380, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([rnd(), i < 110 ? rnd(0, .44) : rnd(.75, 1), rnd(), rnd()], i * 4);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uImp: { value: IMP }, uN: { value: NU }, uV: { value: NV } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform vec3 uImp,uN,uV; attribute vec4 aP; varying vec2 vUv; varying float vA; varying vec3 vP; ${GLSL}
        void main(){ vUv=uv; vec3 P; float z;
          if(aP.y<.45){ float l=fract(uTime*(.14+.1*aP.z)+aP.w); P=uImp+uN*((aP.x-.5)*1.6-l*2.4*aP.z)+uV*((aP.z-.5)*2.8+(aP.x-.5)*l*2.)+vec3(0.,.1+l*(1.4+aP.x*1.6),0.);
            z=.9+l*2.6; vA=sin(3.1416*l)*.05; }
          else { float l=fract(uTime*(1.1+.6*aP.z)+aP.w), t=l*.75, an=aP.x*6.2832; vec3 v=(uN*cos(an)*.6+uV*sin(an))*(.8+2.2*aP.z)+vec3(0.,2.+3.*aP.x,0.);
            P=uImp+(uN*(aP.w-.5)*.6+uV*(aP.z-.5)*1.6)+v*t+vec3(0.,-4.9*t*t,0.); z=.035+.03*aP.z; vA=.55*(1.-l)*step(${PL.toFixed(2)},P.y); }
          vP=P; vec4 m=viewMatrix*vec4(P,1.); vA*=smoothstep(1.,4.5,-m.z)*mix(1.,.3,smoothstep(-.1,.4,dot(cameraPosition-uImp,uN)-1.)); m.xy+=position.xy*z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vUv; varying float vA; varying vec3 vP; ${GLSL}
        vec3 hue(float h){ return clamp(vec3(abs(h*6.-3.)-1.,2.-abs(h*6.-2.),2.-abs(h*6.-4.)),0.,1.); }
        void main(){ vec2 q=vUv*2.-1.; float a=smoothstep(1.,0.,length(q)+(texture2D(uNoise,vUv*.5+vP.xz*.07+uTime*.02).r-.5)*1.1); a*=a*vA; if(a<.002) discard;
          vec3 d=normalize(vP-cameraPosition); float ang=degrees(acos(clamp(dot(d,-uSun),-1.,1.)));
          float bow=smoothstep(39.6,40.8,ang)*smoothstep(43.,42.,ang)*smoothstep(.02,.15,uSun.y)*uDay*(1.-uCover*.8)*step(uUnder,.5);
          vec3 col=(${WHITE})*a+hue(clamp((42.6-ang)/2.5,0.,1.)*.78)*bow*sqrt(a)*.55;
          gl_FragColor=vec4(col,a); }` }));
  })();
  mist.renderOrder = 7; mist.frustumCulled = false; group.add(mist);

  // ---- Fresh water: the pool and both streams, see-through over the stones, mirroring the sky ----
  const waterFrag = (body) => `varying vec3 vP; varying vec4 vS; uniform vec3 uImp; ${GLSL}
    void main(){ vec2 p=vP.xz; float d=max(vS.w-hmap(p).x,0.); ${body}
      vec3 N=normalize(vec3(gr.x,1.,gr.y)), v=normalize(cameraPosition-vP);
      vec3 white=${WHITE};
      if(cameraPosition.y<vP.y){ float up=-v.y; /* from below: the sky only straight up, a dark mirror further out */
        vec3 c=mix(vec3(.03,.11,.09)*(uDay+.15),skyColor(normalize(vec3(-v.x*.6,1.,-v.z*.6)),0.)*1.15,smoothstep(.62,.74,up)); gl_FragColor=vec4(mix(c,white,foam*.35)*.92,.92); return; }
      float F=.02+.98*pow(1.-max(dot(v,N),0.),5.); vec3 R=reflect(-v,N), sky=skyColor(normalize(vec3(R.x,abs(R.y),R.z)),0.);
      sky=mix(vec3(.03,.07,.025)*(uDay+.1),sky,smoothstep(.1,.55,R.y)); /* the jungle round the edge */
      vec3 body=mix(vec3(.10,.27,.21),vec3(.012,.075,.06),smoothstep(.15,2.,d))*(uLight*.45+uZenith*.55+uHorizon*.2);
      float a=(1.-exp(-d*1.7))*edge; vec3 col=body*a*(1.-F)+sky*F*edge; a=a*(1.-F)+F*edge;
      vec3 h=normalize(v+uSun); col+=uLight*pow(max(dot(N,h),0.),260.)*1.6*uDay*edge;
      col=mix(col,white*max(a,foam),foam); a=max(a,foam);
      gl_FragColor=vec4(col,a); }`;
  const waterMat = (vert, body) => new THREE.ShaderMaterial({ uniforms: { ...U, uImp: { value: IMP } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aS; varying vec3 vP; varying vec4 vS; ${GLSL} void main(){ vS=aS; vP=position; ${vert} gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: waterFrag(body) });
  // The pool: rings of points in "pool space", so its edge follows the shore
  const pool = (() => {
    const RN = 22, QN = 80, pos = [], aS = [], idx = [];
    for (let r = 0; r <= RN; r++) for (let k = 0; k <= QN; k++) {
      const rr = r / RN * 1.24, q = k / QN * 6.2832, wob = 1 + .06 * Math.sin(3 * q + 1) + .04 * Math.sin(5 * q + 2), u = -.8 + Math.cos(q) * rr * wob * 3.9, v = Math.sin(q) * rr * wob * 5.4, p = W(u, v, PL);
      pos.push(p.x, PL, p.z); aS.push(0, 0, 0, PL);
    }
    for (let r = 0; r < RN; r++) for (let k = 0; k < QN; k++) { const a = r * (QN + 1) + k; idx.push(a, a + 1, a + QN + 1, a + 1, a + QN + 2, a + QN + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4)); g.setIndex(idx);
    return new THREE.Mesh(g, waterMat('', `vec2 q=p-uImp.xz; float r=length(q), edge=1.;
      vec4 n1=texture2D(uNoise,p*.31+vec2(uTime*.02,uTime*.013)), n2=texture2D(uNoise,p*1.05-vec2(uTime*.05,-uTime*.03));
      vec2 gr=(n1.ba-.5)*.22+(n2.ba-.5)*.16; gr+=q/(r+.01)*sin(r*6.5-uTime*5.)*exp(-r*.42)*.32*smoothstep(0.,1.2,r);
      float foam=smoothstep(.48,.8,texture2D(uNoise,vec2(atan(q.y,q.x)*.9,r*.55-uTime*.3)).r*1.05+texture2D(uNoise,p*.8+uTime*.05).g*.25-r*.1)*smoothstep(4.,.5,r);
      foam=max(foam,smoothstep(1.6,.4,r)*.75);`));
  })();
  pool.renderOrder = 5.3; pool.frustumCulled = false; group.add(pool);
  const ribbon = (S) => {
    const cols = [-1, -.5, 0, .5, 1], pos = [], aS = [], idx = []; let along = 0;
    for (let i = 0; i < S.n; i++) {
      const j = Math.min(i + 1, S.n - 1), k = Math.max(i - 1, 0), dx = S.x[j] - S.x[k], dz = S.z[j] - S.z[k], l = Math.hypot(dx, dz), slope = (S.wl[k] - S.wl[j]) / Math.max(l, .01);
      if (i) along += Math.hypot(S.x[i] - S.x[i - 1], S.z[i] - S.z[i - 1]);
      for (const c of cols) { const w = c * (S.hw[i] + .25); pos.push(S.x[i] - dz / l * w, S.wl[i] + .015, S.z[i] + dx / l * w); aS.push(along, c, Math.min(slope * (S === RUN ? .55 : 1), 1.5), S.wl[i]); }
    }
    for (let i = 0; i < S.n - 1; i++) for (let c = 0; c < 4; c++) { const a = i * 5 + c; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, waterMat('', `float sp=.9+vS.z*4., fl=vS.x-uTime*sp, edge=smoothstep(1.,.78,abs(vS.y))*smoothstep(-.05,.12,vS.w);
      vec4 n1=texture2D(uNoise,vec2(vS.y*.75,fl*.2)), n2=texture2D(uNoise,vec2(vS.y*1.9+.4,fl*.55));
      vec2 gr=vec2((n1.b-.5)*.18+(n2.a-.5)*.14,(n1.a-.5)*.24+(n2.b-.5)*.16)*(1.+vS.z*1.5);
      float foam=smoothstep(.62,.9,n1.r*.6+n2.g*.5+vS.z*1.6-.1)*edge*(.4+.6*smoothstep(.02,.25,vS.z));`));
    m.renderOrder = 5.2; m.frustumCulled = false; group.add(m); return m;
  };
  ribbon(S0); ribbon(S1); ribbon(RUN);

  // ---- Jungle: bananas, tree ferns, ground ferns, elephant ears, heliconias, vines and a few big trees ----
  const leafMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { vert: SWAY, key: 'jungleleaf',
    frag: `vec4 lk=texture2D(uNoise,vL.xz*1.7+vL.y*.3); diffuseColor.rgb*=.8+.42*lk.r; totalEmissiveRadiance+=through(diffuseColor.rgb*vec3(1.05,1.2,.6),vW)*.9;` });
  const barkMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'junglebark', bump: [.25, 1.4] });
  const jungle = new Mesher(), bark = new Mesher(), green = (k) => pick(k ? ['#3f7a26', '#4c8a2a', '#5a9632', '#3a6e22'] : ['#2f5e1c', '#386a20', '#2a5418']);
  const side = (d) => V3(-d.z, 0, d.x);
  // A fern frond: a stalk that rises and arches over, with leaflets along both sides
  const frond = (M, b, d, len, rise, droop, c0, c1, sw = .5, K = 14) => {
    const P = (f) => b.clone().addScaledVector(d, len * f).addScaledVector(UP, len * (rise * f - droop * f * f)), sd = side(d);
    for (let k = 1; k < K; k++) {
      const f = k / K, f2 = (k + .8) / K, pl = len * .2 * Math.pow(Math.sin(Math.PI * Math.min(f * 1.1, 1)), .7), a = P(f), c = P(f2);
      for (const s of [-1, 1]) { const tip = P((k + .45) / K).addScaledVector(sd, s * pl).addScaledVector(d, pl * .35).addScaledVector(UP, -pl * .2); M.tri(a, c, tip, [c0, c0, c1], [f * sw, f2 * sw, f * sw * 1.2]); }
    }
  };
  // A banana leaf: long, arching, a little torn into strips
  const bananaLeaf = (M, b, d, L, Wd) => {
    const sd = side(d), q = (f) => b.clone().addScaledVector(d, L * f).addScaledVector(UP, L * (.42 * f - .62 * f * f)), K = 12, c0 = pick(['#4f8f2c', '#5c9a33', '#477f28']), c1 = '#8dbb52';
    for (let k = 0; k < K; k++) {
      const f0 = k / K, f1 = (k + 1) / K, w0 = Wd * Math.pow(Math.sin(Math.PI * Math.min(.05 + f0, 1)), .55), w1 = Wd * Math.pow(Math.sin(Math.PI * Math.min(.05 + f1, 1)), .55);
      for (const s of [-1, 1]) {
        if (k > 2 && rnd() < .22) continue; // torn by the wind
        const a = q(f0), c = q(f1), e0 = a.clone().addScaledVector(sd, s * w0).addScaledVector(UP, -w0 * .25), e1 = c.clone().addScaledVector(sd, s * w1).addScaledVector(UP, -w1 * .25);
        M.quad(a, c, e1, e0, [c1, c1, c0, c0], [f0, f1, f1 * 1.2, f0 * 1.2]);
      }
    }
  };
  const placeOK = (u, v, pad, path = true) => { const p = W(u, v); return !wet(p.x, p.z, pad) && !(path && onPath(u, v)) && !(u > 4.4 && u < 8 && Math.abs(v) < 9) && !(u > -1 && u < 5.5 && Math.abs(v) < 4.8); };
  const spotsFor = (n, tries, gen, pad, path) => { const out = []; for (let i = 0; i < tries && out.length < n; i++) { const [u, v] = gen(); if (placeOK(u, v, pad, path) && !out.some((o) => Math.hypot(o[0] - u, o[1] - v) < 1.6)) out.push([u, v]); } return out; };
  // Bananas
  for (const [u, v] of spotsFor(11, 400, () => { const a = rnd(6.28), r = rnd(8, 15); return [-1 + Math.cos(a) * r / .85, Math.sin(a) * r]; }, 1.2)) {
    const b = W(u, v, G(u, v) - .1), H = rnd(2.2, 3.2), top = b.clone().add(V3(rnd(-.15, .15), H, rnd(-.15, .15)));
    tube(bark, [b, b.clone().lerp(top, .5), top], [.17, .14, .1], ['#6b6a3a', '#7c7d45', '#869048'], [0, .05, .12], 7);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + rnd(-.3, .3), d = V3(Math.cos(a), 0, Math.sin(a)); bananaLeaf(jungle, top.clone().addScaledVector(UP, rnd(-.25, .15)), d, rnd(1.5, 2.2), rnd(.26, .36)); }
    solid('c', { x: b.x, z: b.z, r: .2, y0: b.y, y1: top.y });
  }
  // Tree ferns
  for (const [u, v] of [...spotsFor(5, 300, () => [rnd(-14, 16), rnd(-12, 12)], 1.5), [9.5, 5.5], [12.5, -5]]) {
    const b = W(u, v, G(u, v) - .1), H = rnd(2.2, 3.6), top = b.clone().add(V3(rnd(-.3, .3), H, rnd(-.3, .3)));
    tube(bark, [b, b.clone().lerp(top, .5).add(V3(.1, 0, .05)), top], [.2, .16, .15], ['#3b2c20', '#4a3626', '#2c2219'], [0, .02, .06], 7);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28 + rnd(-.2, .2), d = V3(Math.cos(a), 0, Math.sin(a)); frond(jungle, top, d, rnd(1.8, 2.5), rnd(.35, .6), rnd(.8, 1.1), green(0), green(1), .6); }
    solid('c', { x: b.x, z: b.z, r: .22, y0: b.y, y1: top.y });
  }
  // Ground ferns, elephant ears and heliconias are each a few shapes used many times
  const variants = (n, make) => Array.from({ length: n }, (_, k) => { const M = new Mesher(); make(M, k); return M.build(); });
  const ferns = variants(3, (M, k) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + k, d = V3(Math.cos(a), 0, Math.sin(a)); frond(M, V3(0, .02, 0), d, .75 + .2 * k + rnd(-.1, .1), 1.3, 1.25, green(0), green(1), .35, 11); } });
  const ears = variants(2, (M, k) => {
    for (let i = 0; i < 5 + k; i++) {
      const a = i / (5 + k) * 6.28 + rnd(-.3, .3), d = V3(Math.cos(a), 0, Math.sin(a)), h = rnd(.55, 1.1), L = rnd(.55, .9), at0 = d.clone().multiplyScalar(h * .35).setY(h);
      tube(M, [V3(0, 0, 0), at0], [.025, .018], ['#4d7a2a', '#5f8f33'], [0, .3], 4);
      const ax = d.clone().multiplyScalar(.75).addScaledVector(UP, -.62).normalize(), cr = side(d), nn = ax.clone().cross(cr), c0 = pick(['#2f6a24', '#2a5e20', '#356f26']);
      const O = [[1, 0], [.78, .3], [.5, .44], [.2, .48], [-.1, .4], [-.27, .2], [-.2, .03], [-.2, -.03], [-.27, -.2], [-.1, -.4], [.2, -.48], [.5, -.44], [.78, -.3], [1, 0]];
      const pt = ([x, y]) => at0.clone().addScaledVector(ax, x * L).addScaledVector(cr, y * L).addScaledVector(nn, y * y * L * .35);
      for (let j = 0; j < O.length - 1; j++) M.tri(at0, pt(O[j]), pt(O[j + 1]), [c0, c0, c0], [.4, .6, .6]);
    }
  });
  const helis = variants(2, (M, k) => {
    for (let s = 0; s < 3; s++) { const a = s * 2.1 + k, d = V3(Math.cos(a), 0, Math.sin(a)); bananaLeaf(M, V3(0, .1, 0).addScaledVector(d, .05), d.clone().addScaledVector(UP, .9).normalize(), 1.2, .17); }
    const st = [V3(0, 0, 0), V3(.05, .7, 0), V3(.08, 1.35, .03)]; tube(M, st, [.025, .02, .015], ['#4f7a2a', '#5a8530', '#6a9035'], [0, .2, .35], 4);
    const cone = new THREE.ConeGeometry(.045, .24, 5).translate(0, .12, 0);
    for (let b = 0; b < 7; b++) { const y = .75 + b * .095, s = b % 2 ? 1 : -1; M.add(cone, { pos: [.06, y, 0], rot: [0, 0, s * 1.05], scale: [1, 1 - b * .07, 1], color: (o) => (o.y > .2 ? '#ffd23a' : '#e2352b'), sway: .3 }); }
  });
  const fernList = spotsFor(140, 1400, () => [rnd(-22, 20), rnd(-13, 13)], .35, false).map(([u, v]) => ({ p: [...W(u, v, G(u, v) - .03).toArray()], ry: rnd(6.28), s: rnd(.7, 1.3), k: Math.floor(rnd(3)) }));
  const earList = []; for (let i = 0; i < 700 && earList.length < 36; i++) {
    let p; if (i % 2) { const q = rnd(6.28), r = rnd(1.18, 1.45), wob = 1 + .06 * Math.sin(3 * q + 1) + .04 * Math.sin(5 * q + 2); p = [-.8 + Math.cos(q) * r * wob * 3.9, Math.sin(q) * r * wob * 5.4]; }
    else { const S = rnd() < .8 ? S0 : S1, j = Math.floor(rnd(S.n - 2)), w = (rnd() < .5 ? -1 : 1) * (S.hw[j] + rnd(.35, 1.4)), c = at(S, j, w); p = FALLS.uv(c.x, c.z); }
    if (placeOK(p[0], p[1], .3, false)) earList.push({ p: [...W(p[0], p[1], G(p[0], p[1]) - .02).toArray()], ry: rnd(6.28), s: rnd(.75, 1.25), k: i % 2 });
  }
  const heliList = spotsFor(7, 300, () => { const a = rnd(6.28), r = rnd(7.5, 12); return [-1 + Math.cos(a) * r / .85, Math.sin(a) * r]; }, .8).map(([u, v], i) => ({ p: [...W(u, v, G(u, v) - .02).toArray()], ry: rnd(6.28), s: rnd(.9, 1.2), k: i % 2 }));
  for (const [V, list] of [[ferns, fernList], [ears, earList], [helis, heliList]]) V.forEach((geo, k) => { const l = list.filter((e) => e.k === k); if (l.length) group.add(instances(geo, leafMat, l, { cast: false })); });
  // Vines hanging down the cliff beside the water
  for (let i = 0; i < 16; i++) {
    const v = (i % 2 ? 1 : -1) * rnd(1.9, 7.5), u0 = 3.75 + Math.abs(v) * .05, len = rnd(1.8, 5.2), P = [], Rr = [], C = [], S = [];
    for (let k = 0; k <= 10; k++) { const f = k / 10; P.push(W(u0 + f * len * .16 + Math.sin(f * 5 + i) * .08, v + Math.sin(f * 3 + i) * .15, TOP + .25 - f * len)); Rr.push(.018); C.push('#4a5a26'); S.push(f * .8); }
    tube(jungle, P, Rr, C, S, 3);
    for (let k = 1; k < 20; k++) { const f = k / 20, p = P[0].clone().lerp(P[10], f), dd = NU.clone().multiplyScalar(-1).addScaledVector(NV, k % 2 ? .6 : -.6).normalize(), c = green(k % 3 === 0), s = .07 + .05 * rnd();
      jungle.tri(p, p.clone().addScaledVector(dd, s * 2).addScaledVector(UP, s * .4), p.clone().addScaledVector(dd, s).addScaledVector(UP, -s * 1.1), [c, c, c], [f * .8, f * .9, f * .9]); }
  }
  // A tree crown: a dark core, covered in hundreds of single leaves facing outwards
  function crown(c, s) {
    jungle.add(LEAVES, { pos: c.toArray(), scale: [s * .62, s * .38, s * .62], rot: [0, rnd(6.28), 0], color: () => pick(['#1d3a12', '#24451a', '#1a3410']), sway: .2 });
    for (let i = 0, n = Math.round(150 * s * s); i < n; i++) {
      const d = V3(rnd(-1, 1), rnd(-.45, 1), rnd(-1, 1)).normalize(), p = c.clone().add(V3(d.x * s * rnd(.55, .85), d.y * s * .5 * rnd(.6, .95), d.z * s * rnd(.55, .85)));
      const a = V3(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).projectOnPlane(d).normalize(), b2 = d.clone().cross(a), L = rnd(.16, .26), Wd = L * .32, col = pick(['#2f6a1f', '#3c7a26', '#467f2a', '#355f1e', '#5a8f35']);
      const p0 = p.clone().addScaledVector(a, -L * .5), p1 = p.clone().addScaledVector(a, L * .5).addScaledVector(UP, -L * .15), e0 = p.clone().addScaledVector(b2, Wd), e1 = p.clone().addScaledVector(b2, -Wd);
      jungle.tri(p0, e0, p1, [col, col, col], [.25, .25, .3], d); jungle.tri(p0, p1, e1, [col, col, col], [.25, .3, .25], d);
    }
  }
  // Big trees that shade the pool
  for (const [u, v, H] of [[9, -11.2, 10], [12.5, 10.5, 11], [-9.5, -9.5, 9], [-4, 11.5, 8.5]]) {
    const b = W(u, v, G(u, v) - .2), lean = NU.clone().multiplyScalar(-.08 * H).addScaledVector(NV, -Math.sign(v) * .12 * H), P = [];
    for (let k = 0; k <= 6; k++) { const f = k / 6; P.push(b.clone().addScaledVector(lean, f * f).addScaledVector(UP, H * f)); }
    tube(bark, P, [.55, .42, .36, .3, .26, .22, .18], ['#5a5044', '#6a6052', '#615749', '#6c6254', '#6a6052', '#615749', '#5a5044'], [0, 0, .02, .04, .06, .08, .1], 8);
    const top = P[6];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 6.28, r = rnd(1.5, 3.6), c = top.clone().add(V3(Math.cos(a) * r, rnd(-1.4, .9), Math.sin(a) * r)), s = rnd(1.4, 2.3);
      if (k < 5) tube(bark, [P[4], P[4].clone().lerp(c, .5).add(V3(0, .4, 0)), c], [.16, .1, .06], ['#615749', '#6a6052', '#6a6052'], [.04, .1, .2], 5);
      crown(c, s);
    }
    solid('c', { x: b.x, z: b.z, r: .55, y0: b.y, y1: b.y + H });
  }
  const jm = new THREE.Mesh(jungle.build(), leafMat), bm = new THREE.Mesh(bark.build(), barkMat); jm.castShadow = bm.castShadow = true; jm.receiveShadow = bm.receiveShadow = true; group.add(jm, bm);

  // ---- Dragonflies hunting over the pool ----
  const dM = new Mesher();
  tube(dM, [V3(-.06, 0, 0), V3(.02, 0, 0)], [.006, .008], ['#1f8fb0', '#2cc0d8'], [0, 0], 4); dM.add(new THREE.SphereGeometry(.011, 6, 4), { pos: [.026, 0, 0], color: '#174d63' });
  for (const [x, s] of [[.012, 1], [.012, -1], [-.004, 1], [-.004, -1]]) dM.quad(V3(x - .005, .003, 0), V3(x + .005, .003, 0), V3(x + .004, .004, s * .05), V3(x - .008, .004, s * .048), '#dfefff', [0, 0, 1, 1]);
  const dMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .85 }), { key: 'dragonfly', vert: 'transformed.y+=aSway*sin(uTime*70.+ph)*.018;' });
  const flies = new THREE.InstancedMesh(dM.build(), dMat, 4), D = Array.from({ length: 4 }, (_, i) => ({ p: W(rnd(-4, 1), rnd(-3, 3), PL + .8), goal: V3(), t: 0, yaw: 0 }));
  flies.frustumCulled = false; group.add(flies);
  const o3 = new THREE.Object3D();

  // ---- Sitting by the pool ----
  const seatU = -6.8, seatV = 3.6, sp = W(seatU, seatV, G(seatU, seatV) + .05);
  const seatRock = new THREE.Mesh(new Mesher().add(FLAT, { pos: [sp.x, sp.y - .1, sp.z], scale: [.75, .42, .7], color: '#5f5a50' }).build(), rockMat); group.add(seatRock);
  solid('c', { x: sp.x, z: sp.z, r: .6, y0: sp.y - 1, y1: sp.y + .3, step: .7 });
  const look = IMP.clone().setY(PL + 2.2), eye = sp.clone().setY(sp.y + .3 + 1.05);
  const things = [{ label: 'Sit by the pool and listen', pos: sp.clone().setY(sp.y + .3), r: 1.8, say: 'Just the water. Nothing else needs you.',
    seat: { at: () => eye, yaw: Math.atan2(-(look.x - eye.x), -(look.z - eye.z)), pitch: Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z)), exit: W(seatU - 1, seatV + .4), fov: undefined, sway: 0 } }];

  const tmp = V3();
  return {
    things, imp: IMP,
    // On the ledge, behind the falling water
    behind(p) { const [u, v] = FALLS.uv(p.x, p.z); return u > 3.2 && u < 5 && Math.abs(v) < 1.8 && p.y < PL + 3; },
    // How well a rainbow shows from here, 0..1
    rainbow(c) {
      const s = U.uSun.value; if (s.y < .05 || U.uDay.value < .5 || U.uCover.value > .6 || U.uUnder.value > .5) return 0;
      tmp.copy(IMP).setY(PL + 1.4).sub(c); const d = tmp.length(); if (d > 32 || d < 2.5) return 0; tmp.divideScalar(d);
      const ang = Math.acos(clamp(-(tmp.x * s.x + tmp.y * s.y + tmp.z * s.z), -1, 1)) * 180 / Math.PI; return clamp(1 - Math.abs(ang - 41.6) / 3.5);
    },
    near(p) { return Math.hypot(p.x - IMP.x, p.z - IMP.z); },
    flies: D,
    update(dt, t, cam) {
      group.visible = Math.hypot(cam.x - IMP.x, cam.z - IMP.z) < 170;
      if (!group.visible) return { roar: 0, brook: 0 };
      D.forEach((d, i) => {
        if ((d.t -= dt) < 0) { d.t = rnd(.8, 3.5); const [u, v] = rnd() < .7 ? [rnd(-4.5, 2), rnd(-4, 4)] : FALLS.uv(...(() => { const j = Math.floor(rnd(30)); return [S0.x[j], S0.z[j]]; })()); d.goal.copy(W(u, v, 0)); d.goal.y = Math.max(freshAt(d.goal.x, d.goal.z), ground(d.goal.x, d.goal.z)) + rnd(.35, 1.2); }
        tmp.subVectors(d.goal, d.p); const l = tmp.length(); if (l > .02) { d.p.addScaledVector(tmp, Math.min(1, dt * (l > .6 ? 4.5 : 2))); d.yaw = lerp(d.yaw, Math.atan2(-tmp.z, tmp.x), 1 - Math.exp(-dt * 10)); }
        o3.position.copy(d.p).add(V3(0, Math.sin(t * 9 + i) * .015, 0)); o3.rotation.set(0, d.yaw, 0); o3.scale.setScalar(1.6); o3.updateMatrix(); flies.setMatrixAt(i, o3.matrix);
      });
      flies.instanceMatrix.needsUpdate = true;
      // Loud by the falls (louder behind them), a babble along the streams
      const df = Math.hypot(cam.x - IMP.x, (cam.y - PL - 2) * .7, cam.z - IMP.z), roar = clamp(1 - df / 55) ** 2 * (this.behind(cam) ? 1.35 : 1);
      let brook = 0; for (const S of [S0, S1, RUN]) { const q = FALLS.nearest(S, cam.x, cam.z); if (q) brook = Math.max(brook, clamp(1 - q.w / 14) ** 2 * clamp((S.wl[Math.min(q.i + 3, S.n - 1)] > -.05) ? 1 : 0)); }
      return { roar, brook };
    },
  };
}
