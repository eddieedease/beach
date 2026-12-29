// The splash pools at the foot of the Sky River's slides: a striped rim, a mosaic floor, water that pours in from the slide
// and never sits still, and a proper splash when you land in it.
import * as THREE from 'three';
import { U, V3, patch, pools, clamp } from './core.js';
import { solid } from './collide.js';

export const DEEP = .42, RIM = 2.66, IN = 2.2, DROP = 1.55, REACH = 1.7; // DROP: how high the slide's path ends above the sand; REACH: from there to the middle
const TAU = Math.PI * 2, rng = (seed) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// Height of the water: rings spreading from where the slide pours in, from your legs, and from your own big splash
const WAVES = `uniform vec2 uD; uniform vec4 uMe; uniform vec4 uHit; uniform float uTime; uniform sampler2D uNoise;
  float wh(vec2 p){ float d=length(p-uD), n=texture2D(uNoise,p*.22+uTime*vec2(.05,.03)).r-.5, m=texture2D(uNoise,p*.5-uTime*vec2(.07,.11)).g-.5;
    float h=.05*sin(d*7.5-uTime*8.+n*5.)*exp(-d*.75)+.045*n+.05*m*exp(-d*.6);
    float e=length(p-uMe.xy); h+=uMe.z*.035*sin(e*11.-uTime*10.)*exp(-e*1.6);
    float b=length(p-uHit.xy), r=uHit.z*2.6; h+=uHit.w*.16*exp(-uHit.z*1.3)*(exp(-(b-r)*(b-r)*7.)-.7*exp(-b*b*2.)*exp(-uHit.z*3.)+.4*exp(-(b-abs(4.2-r))*(b-abs(4.2-r))*6.)*step(1.,uHit.z)); return h; }`;
const LIGHT = 'uniform vec3 uLight,uHorizon,uZenith; uniform float uNight; vec3 white(){ return uLight*.27+uHorizon*.3+uZenith*.3+vec3(.02,.05,.08)*uNight; }';
const lightU = { uLight: U.uLight, uHorizon: U.uHorizon, uZenith: U.uZenith, uNight: U.uNight, uTime: U.uTime, uNoise: U.uNoise, uDay: U.uDay };

export function buildSplash(group, list, streamMat, own) {
  const R = rng(7331), drops = { o: [], v: [], s: [] }, all = [], rimGeo = new Map();
  list.forEach((e, n) => {
    const { x, z, gm, gl, T, F } = e.basin, y = gm + DEEP, at = V3(x, gm, z);
    // Rim and floor
    const pr = [[RIM + .02, gl - gm - .5], [RIM, .06], ...Array.from({ length: 17 }, (_, i) => { const q = i / 16 * Math.PI; return [2.43 + .23 * Math.cos(q), .3 + .28 * Math.sin(q)]; }), ...Array.from({ length: 9 }, (_, i) => { const q = i / 8 * Math.PI / 2; return [IN - .24 + .24 * Math.cos(q), .27 - .24 * Math.sin(q)]; })].map((q) => new THREE.Vector2(...q));
    const rim = new THREE.Mesh(new THREE.LatheGeometry(pr, 84), patch(new THREE.MeshPhongMaterial({ shininess: 80, specular: '#585858', side: THREE.DoubleSide }), { key: 'poolrim', uniforms: { uCa: { value: new THREE.Color(e.c[0]) }, uCb: { value: new THREE.Color(e.c[1]) } }, vhead: 'varying vec3 vR;', vert: 'vR=position;', fhead: 'varying vec3 vR; uniform vec3 uCa,uCb;', frag: 'float st=atan(vR.z,vR.x)/6.28318*14., w=fwidth(st); if(w>.5) w=.02; diffuseColor.rgb=mix(uCa,uCb,smoothstep(.5-w,.5+w,abs(fract(st)-.5)*2.)); totalEmissiveRadiance+=diffuseColor.rgb*.06*uDay;' }));
    rim.position.copy(at); rim.castShadow = rim.receiveShadow = true; group.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(IN - .2, 48).rotateX(-Math.PI / 2), patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { key: 'poolfloor', uniforms: { uCa: { value: new THREE.Color(e.c[0]) } }, vhead: 'varying vec3 vR;', vert: 'vR=position;', fhead: 'varying vec3 vR; uniform vec3 uCa;', frag: `float r=length(vR.xz), rw=floor(r/.16), k=max(1.,floor(rw*6.28318+.5)), a=atan(vR.z,vR.x)/6.28318*k; vec2 c=vec2(fract(a),fract(r/.16)); float h=fract(sin(floor(a+k)*12.9+rw*78.2)*43758.5); float gr=smoothstep(.0,.09,min(min(c.x,1.-c.x),min(c.y,1.-c.y)));
      vec3 tile=mix(vec3(.42,.80,.82),vec3(.80,.95,.93),h); tile=mix(tile,uCa,step(.5,fract(rw*.25+.1))*step(.35,h)*.6); diffuseColor.rgb=mix(vec3(.85,.9,.86),tile,gr*.9);
      vec2 q=vR.xz*.42; float c1=texture2D(uNoise,q+uTime*vec2(.05,.03)).r, c2=texture2D(uNoise,q*1.3-uTime*vec2(.04,.055)).g; diffuseColor.rgb*=.80+.9*pow(1.-clamp(abs(c1-c2)*4.,0.,1.),5.)*uDay;` }));
    floor.position.set(x, gm + .03, z); floor.receiveShadow = true; group.add(floor);
    // The water itself, a round mesh fine enough to ripple
    const g = new THREE.RingGeometry(.001, IN + .03, 56, 26).rotateX(-Math.PI / 2), u = { ...lightU, uD: { value: new THREE.Vector2() }, uMe: { value: new THREE.Vector4() }, uHit: { value: new THREE.Vector4(0, 0, 9, 0) }, uSun: U.uSun, uSunCol: U.uSunCol };
    const water = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `varying vec3 vP,vW; ${WAVES} void main(){ vP=position; vP.y=wh(position.xz); vec4 w=modelMatrix*vec4(vP,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP,vW; uniform vec3 uSun,uSunCol; uniform float uDay; ${WAVES} ${LIGHT} void main(){ vec2 p=vP.xz; float e=.04, h=wh(p); vec3 N=normalize(vec3(h-wh(p+vec2(e,0.)),e,h-wh(p+vec2(0.,e)))), V=normalize(cameraPosition-vW);
        float F=.03+.97*pow(1.-max(dot(N,V),.03),5.); vec3 r=reflect(-V,N); vec3 sky=mix(uHorizon,uZenith,clamp(r.y*1.3,0.,1.)); float sp=pow(max(dot(r,uSun),0.),220.);
        float d=length(p-uD); vec2 out2=normalize(p-uD+vec2(1e-4)); float ph=uTime*.8, k1=fract(ph), k2=fract(ph+.5), mk=abs(k1*2.-1.);
        float a1=mix(texture2D(uNoise,(p-out2*k1*.7)*.9).r,texture2D(uNoise,(p-out2*k2*.7)*.9+.37).r,mk), a2=mix(texture2D(uNoise,(p-out2*k1*.7)*2.7).g,texture2D(uNoise,(p-out2*k2*.7)*2.7+.61).g,mk);
        float f=smoothstep(.55,.75,1.25-d*.72+(a1-.5)*1.3+(a2-.5)*.7); f=max(f,smoothstep(.62,.8,a1*.7+a2*.5+.22*exp(-d*.5))*.7); // boiling where it pours in, torn lace further out
        f=max(f,smoothstep(${(IN - .22).toFixed(2)},${IN.toFixed(2)},length(p)+(a2-.5)*.3)*.75); float b=length(p-uHit.xy); f=max(f,uHit.w*exp(-uHit.z*.9)*smoothstep(.35,.7,1.25-abs(b-min(uHit.z*2.,1.6))*.8+(a1-.5)*1.6-.25));
        vec3 body=vec3(.05,.50,.56)*(uLight*.3+uZenith*.4+uHorizon*.2)*1.5; vec3 c=mix(body,sky,F)+uSunCol*sp*3.*uDay; float a=mix(.46,1.,F); c=mix(c,white()*(.85+.25*a2),f); gl_FragColor=vec4(c,mix(a,.94,f)); }` }));
    water.position.set(x, y, z); water.renderOrder = 3; group.add(water);
    // The last bit of the stream falls off the end of the slide
    const E = F.P[F.N], B = F.Rb[F.N], top = E.clone().addScaledVector(F.Ub[F.N], -.444), v = 2.5, vy = T.y * v, h = top.y - y, tf = (vy + Math.sqrt(vy * vy + 19.6 * h)) / 9.8, pos = [], uv = [], idx = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12 * tf; for (let j = 0; j < 9; j++) { const q = j / 4 - 1, w = .374 * (1 + .25 * i / 12), sag = .10 * q * q * (1 - i / 12); pos.push(top.x + T.x * v * t + B.x * q * w, top.y + vy * t - 4.9 * t * t + sag * 0, top.z + T.z * v * t + B.z * q * w); uv.push(F.len + v * t * 1.6, Math.sign(q) * Math.max(Math.abs(q), Math.pow(i / 12, 5))); } }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; idx.push(a, a + 9, a + 1, a + 1, a + 9, a + 10); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); const pour = new THREE.Mesh(pg, streamMat); pour.renderOrder = 3.1; group.add(pour);
    const ix = top.x + T.x * v * tf, iz = top.z + T.z * v * tf; u.uD.value.set(ix - x, iz - z);
    // Drops that jump up where it lands, and a little mist
    for (let i = 0; i < 300; i++) { const mist = i > 262, q = (R() - .5) * .8, a = Math.atan2(T.z, T.x) + (R() - .5) * (mist ? 6 : 4.6), s = mist ? .25 + R() * .3 : .25 + R() * R() * 1.8, up = mist ? .5 : 1.5 + R() * R() * 2.7; drops.o.push(ix + B.x * q, y, iz + B.z * q); drops.v.push(Math.cos(a) * s, up, Math.sin(a) * s); drops.s.push(R() * 40, mist ? .4 + R() * .3 : .028 + R() * R() * .05, mist ? 1 : 0); }
    own('r', { x, z, r: RIM, r0: IN, y0: gl - 1, y1: gm + .57, step: .8 }); own('c', { x, z, r: IN + .05, y0: gl - 1, y1: gm + .03, step: 1 });
    const basin = { x, z, r: IN, R: RIM, y, gm, e, u, hitT: 9 }; pools.push(basin); all.push(basin); U.uPools.value[n].set(x, z, RIM);
  });
  const PV = `attribute vec3 aV,aS; uniform float uTime; varying float vA,vM; void main(){ float life=aS.z>.5?1.5:2.*aV.y/9.8, T=life*1.02, t=mod(uTime+aS.x,T), k=t/life; vec3 p=position+vec3(aV.x,0.,aV.z)*t; p.y+=aS.z>.5?aV.y*t*.6+.05:aV.y*t-4.9*t*t; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float d=-mv.z; vM=aS.z; vA=(aS.z>.5?.17*sin(3.1416*clamp(k,0.,1.))*smoothstep(.6,2.,d):.85)*smoothstep(70.,45.,d); gl_PointSize=d>70.?0.:clamp(aS.y*(aS.z>.5?1.+k:1.)*projectionMatrix[1][1]*450./max(d,.2),1.2,aS.z>.5?260.:22.); }`;
  const PF = `varying float vA,vM; ${LIGHT} void main(){ float r=length(gl_PointCoord-.5)*2.; float a=vM>.5?smoothstep(1.,0.,r):smoothstep(1.,.55,r); if(a*vA<.01) discard; gl_FragColor=vec4(white()*(vM>.5?1.:1.15-.35*gl_PointCoord.y),a*vA); }`;
  const geo = (o, v, s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); return g; };
  const spray = new THREE.Points(geo(drops.o, drops.v, drops.s), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: lightU, vertexShader: PV, fragmentShader: PF })); spray.frustumCulled = false; spray.renderOrder = 6; group.add(spray);
  // Your own splash: a crown of drops, thrown up once
  const co = [], cv = [], cs = []; for (let i = 0; i < 420; i++) { const a = R() * TAU, late = R(), s = .5 + R() * 2.2; co.push(Math.cos(a) * .3, 0, Math.sin(a) * .3); cv.push(Math.cos(a) * s, 1.6 + R() * 3.4 - s * .2, Math.sin(a) * s); cs.push(late * late * .22, i % 9 ? .025 + R() * .05 : .3 + R() * .3, i % 9 ? 0 : 1); }
  const uO = { value: V3() }, uT = { value: 9 }, crown = new THREE.Points(geo(co, cv, cs), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...lightU, uO, uT }, vertexShader: 'attribute vec3 aV,aS; uniform vec3 uO; uniform float uT; varying float vA,vM; void main(){ float t=uT-aS.x; vec3 p=uO+position+vec3(aV.x,0.,aV.z)*t; p.y+=aV.y*t-4.9*t*t; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vM=aS.z; float on=step(0.,t)*step(uO.y-.05,p.y); vA=on*(vM>.5?.22*(1.-clamp(t/1.1,0.,1.)):.9)*smoothstep(.25,.7,-mv.z); gl_PointSize=on*clamp(aS.y*projectionMatrix[1][1]*450./max(-mv.z,.2),1.5,vM>.5?300.:34.); }', fragmentShader: PF }));
  crown.frustumCulled = false; crown.visible = false; crown.renderOrder = 6; group.add(crown); let hit = null, px = 0, pz = 0;
  return { all, pour: 0,
    splash(b, x, z, power = 1) { hit = b; uO.value.set(x, b.y, z); uT.value = 0; crown.visible = true; b.hitT = 0; b.u.uHit.value.set(x - b.x, z - b.z, 0, power); },
    update(dt, P) {
      if (crown.visible && (uT.value += dt) > 2) crown.visible = false; const sp = Math.hypot(P.pos.x - px, P.pos.z - pz) / Math.max(dt, .001); px = P.pos.x; pz = P.pos.z; let near = 99;
      for (const b of all) { if (b.hitT < 9) { b.hitT += dt; b.u.uHit.value.z = b.hitT; if (b.hitT > 6) { b.hitT = 9; b.u.uHit.value.w = 0; } } const d = Math.hypot(P.pos.x - b.x, P.pos.z - b.z); near = Math.min(near, Math.hypot(d, P.pos.y - b.y - 1)); const m = b.u.uMe.value, inside = d < b.r + .2 && P.pos.y < b.y + 1.9; m.x = P.pos.x - b.x; m.y = P.pos.z - b.z; m.z += ((inside ? clamp(.15 + sp * .5) : 0) - m.z) * Math.min(1, dt * 4); }
      this.pour = clamp(1.15 - near / 15) * .8;
    } };
}
