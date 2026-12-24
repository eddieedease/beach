// Sky dome, the water surface, light shafts, drifting particles, and time of day.
import * as THREE from 'three';
import { U, GLSL, V3, lerp, clamp, ground, waveH } from './core.js';

// The colours of the day, by the hour. Everything in between is blended.
const NIGHT = { zen: [.004, .009, .032], hor: [.022, .05, .10], sc: [.42, .60, 1], li: .75, hs: [.16, .26, .5], hg: [.07, .09, .14], hi: .85, cl: [.035, .05, .085], night: 1, day: 0, ex: 1.25 };
const NOON = { zen: [.045, .17, .50], hor: [.36, .60, .82], sc: [1, .93, .80], li: 3.3, hs: [.62, .82, 1], hg: [.78, .66, .46], hi: 1.5, cl: [1, 1, 1], night: 0, day: 1, ex: 1.12 };
const HOURS = [
  { h: 0, ...NIGHT }, { h: 4.7, ...NIGHT },
  { h: 5.9, zen: [.05, .07, .20], hor: [.72, .36, .30], sc: [1, .45, .25], li: .35, hs: [.45, .45, .65], hg: [.30, .25, .28], hi: .9, cl: [.55, .32, .36], night: .15, day: .5, ex: 1.1 },
  { h: 6.9, zen: [.10, .17, .42], hor: [1.0, .55, .36], sc: [1, .55, .28], li: 2.2, hs: [.68, .62, .76], hg: [.66, .46, .36], hi: 1, cl: [1.05, .66, .52], night: 0, day: .95, ex: 1 },
  { h: 8.8, zen: [.06, .19, .52], hor: [.48, .63, .77], sc: [1, .86, .66], li: 3.1, hs: [.62, .78, .96], hg: [.78, .64, .44], hi: 1.35, cl: [1.02, .98, .94], night: 0, day: 1, ex: 1.08 },
  { h: 11, ...NOON }, { h: 14.8, ...NOON },
  { h: 17.4, zen: [.11, .25, .52], hor: [1.0, .66, .36], sc: [1, .62, .30], li: 3.4, hs: [.72, .72, .86], hg: [.85, .58, .36], hi: 1.15, cl: [1.1, .80, .62], night: 0, day: 1, ex: .95 },
  { h: 18.95, zen: [.10, .10, .32], hor: [1.15, .40, .20], sc: [1, .36, .14], li: 2.0, hs: [.66, .50, .74], hg: [.62, .36, .32], hi: 1, cl: [1.0, .42, .36], night: .08, day: .92, ex: 1 },
  { h: 20, zen: [.045, .05, .17], hor: [.46, .19, .23], sc: [.9, .4, .3], li: .3, hs: [.36, .32, .56], hg: [.25, .20, .26], hi: .9, cl: [.38, .20, .28], night: .45, day: .35, ex: 1.1 },
  { h: 21.3, ...NIGHT }, { h: 24, ...NIGHT },
];
const SLOTS = [['Sunrise', 6.9], ['Midday', 12], ['Golden hour', 17.4], ['Sunset', 18.9], ['Starlight', 22.5]], slotOf = (h) => (h < 4.8 ? 4 : h < 8.6 ? 0 : h < 16.2 ? 1 : h < 18.3 ? 2 : h < 20.1 ? 3 : 4);
const RISE = 6.2, SET = 19.25, DAY = 480; // seconds for a whole day; nights go by a little faster

export function buildSea(scene, renderer) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 32), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: `varying vec3 vD; ${GLSL} void main(){ vec3 d=normalize(vD); gl_FragColor=vec4(uUnder>.5?uFogCol:skyColor(d,1.),1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  // Grid that is dense around the viewer and stretches out to the horizon
  const n = 210, g = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) ** 2 * 3), idx = [];
  const warp = (u) => Math.sign(u) * (Math.abs(u) * 34 + Math.pow(Math.abs(u), 5) * 330 + Math.pow(Math.abs(u), 24) * 3000);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = (j * (n + 1) + i) * 3; pos[k] = warp(i / n * 2 - 1); pos[k + 2] = warp(j / n * 2 - 1);
    if (i < n && j < n) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; idx.push(a, c, b, b, c, c + 1); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uCam: { value: V3() } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec3 uCam; varying vec3 vP; ${GLSL}
      void main(){ vec2 p=position.xz+uCam.xz; float s=hmap(p).y; vP=vec3(p.x,waveH(p,s),p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `varying vec3 vP; ${GLSL}
      void main(){
        vec2 p=vP.xz, hm=hmap(p); float s=hm.y, dist=length(vP-cameraPosition); vec3 V=(cameraPosition-vP)/dist;
        float e=.35, H=waveH(p,s);
        vec2 g=vec2(waveH(p+vec2(e,0.),hmap(p+vec2(e,0.)).y)-H, waveH(p+vec2(0.,e),hmap(p+vec2(0.,e)).y)-H)/e;
        vec2 t1=texture2D(uNoise,p*.055+uTime*vec2(.011,.007)).ba-.5, t2=texture2D(uNoise,p.yx*.13-uTime*vec2(.013,.019)).ba-.5, t3=texture2D(uNoise,p*.37+uTime*vec2(-.03,.024)).ba-.5;
        float calm=smoothstep(-1.,14.,s);
        g+=(t1*.36+t2*.32+t3*(.22+.45*uRain)*exp(-dist*.02))*mix(.35,1.,calm)/(1.+dist*.0035);
        vec3 N=normalize(vec3(-g.x,1.,-g.y));
        float depth=max(H-hm.x,0.); vec3 col; float a;
        if(cameraPosition.y>vP.y){
          float nv=max(dot(N,V),.02), F=.02+.98*pow(1.-nv,5.);
          vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sky=skyColor(normalize(R),0.);
          float path=depth/max(V.y*.72+.28,.3);
          float T=exp(-path*.17);
          vec3 light=uLight*.30*(.35+.65*uDay)+uZenith*.35+uHorizon*.16;
          vec3 body=mix(vec3(.03,.50,.50),vec3(.003,.10,.23),1.-exp(-depth*.16))*light;
          float crest=breaker(p,s)*smoothstep(1.,9.,s)*(1.-smoothstep(30.,60.,s));
          body+=vec3(.05,.40,.34)*light*crest*.5;
          vec3 hl=normalize(uSun+V); float sp=max(dot(R,uSun),0.);
          vec3 spec=uSunCol*(pow(sp,700.)*18.+pow(sp,60.)*.35)*uDay;
          vec3 md=uMoon; spec+=vec3(.7,.82,1.)*pow(max(dot(R,md),0.),260.)*2.2*uNight;
          float f1=texture2D(uNoise,p*.21+uTime*vec2(.012,-.01)).g, f2=texture2D(uNoise,p*.73-uTime*vec2(.02,.013)).r, fn=f1*.6+f2*.4;
          float lace=1.-smoothstep(.0,.16,abs(f1-.5)+abs(f2-.5)*.35);
          float edge=1.-smoothstep(.0,.16+.12*f1,depth);
          float foam=smoothstep(.30,.75,edge*(.55+fn*.8));
          foam=max(foam,smoothstep(.62,.95,crest+fn*.32)*.9);
          float trail=pow(.5+.5*sin(s*.22+uTime*.55+wob(p)-1.25),3.)*smoothstep(0.,5.,s)*(1.-smoothstep(16.,34.,s));
          foam=max(foam,lace*trail*.75);
          foam=max(foam,lace*(1.-smoothstep(.1,.7,depth))*.6);
          foam*=smoothstep(.0,.025,depth);
          vec3 fc=(uLight*.24+uHorizon*.26+uZenith*.3)*(.72+.45*f2);
          // Bioluminescence: breaking waves glow blue at night
          vec3 bio=vec3(.02,.55,1.)*uNight*(foam*1.1+crest*.22)*(.35+f2*1.1);
          a=1.-T*(1.-F); col=body*(1.-T)*(1.-F)+sky*F+spec;
          col=mix(col,fc,foam)+bio; a=mix(a,1.,foam);
          float haze=1.-exp(-pow(dist*uHaze,2.)); vec3 hz=skyColor(normalize(vec3(-V.x,.004,-V.z)),0.);
          col=mix(col,hz*a,haze); 
          float soft=smoothstep(0.,.03,depth); col*=soft; a*=soft;
        } else {
          vec3 I=-V, rf=refract(I,-N,1.33); float tir=step(dot(rf,rf),.001);
          float up=max(dot(I,N),0.), win=smoothstep(.62,.74,up)*(1.-tir);
          vec3 inside=uFogCol*(1.25+.9*t2.x+1.2*max(t1.y,0.));
          vec3 sky=tir>.5?inside:skyColor(normalize(rf),0.)*1.15;
          sky+=uSunCol*pow(max(dot(tir>.5?I:normalize(rf),uSun),0.),40.)*2.5*uDay;
          col=mix(inside,sky,win);
          float fg=1.-exp(-pow(dist*uFogD,2.)); a=mix(mix(1.,.72,win),1.,fg); col=mix(col,uFogCol,fg)*a;
        }
        gl_FragColor=vec4(col,a);
      }`,
  }));
  water.frustumCulled = false; water.renderOrder = 5; scene.add(water);

  // Light shafts
  const ns = 26, shaftG = new THREE.PlaneGeometry(1, 1), shaft = new THREE.InstancedMesh(shaftG, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying float vI; varying float vD; uniform float uTime; uniform vec3 uSun;
      void main(){ float id=float(gl_InstanceID); vec2 r=fract(sin(vec2(id*12.99,id*78.23))*43758.5); float C=44.;
        vec2 c=r*C; c=mod(c-cameraPosition.xz,C)-C*.5+cameraPosition.xz; vec3 top=vec3(c.x,.2,c.y);
        vec3 ax=normalize(vec3(uSun.x,max(uSun.y,.2)*1.8,uSun.z)), sd=normalize(cross(ax,cameraPosition-top+vec3(.01)));
        float w=1.+2.6*fract(id*.37), L=17.; vec3 P=top-ax*(1.-uv.y)*L+sd*(uv.x-.5)*w*(1.+(1.-uv.y)*.7);
        vUv=uv; vI=pow(.5+.5*sin(uTime*(.35+.3*r.x)+id*2.4),2.)*smoothstep(C*.5,C*.3,length(c-cameraPosition.xz)); vD=length(P-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vI; varying float vD; ${GLSL}
      void main(){ float x=sin(vUv.x*3.1416); float n=texture2D(uNoise,vec2(vUv.x*.35+vI*.1,uTime*.012)).r; float a=x*x*pow(vUv.y,1.4)*smoothstep(1.,.9,vUv.y)*vI*smoothstep(.25,.75,n)*smoothstep(1.,5.,vD);
        gl_FragColor=vec4(mix(vec3(.45,.95,.95),uSunCol,.35)*a*.30*uDay,1.); }`,
  }), ns);
  for (let i = 0; i < ns; i++) shaft.setMatrixAt(i, new THREE.Matrix4());
  shaft.frustumCulled = false; shaft.renderOrder = 8; scene.add(shaft);

  // Plankton: soft specks by day, glowing at night
  const np = 700, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(np * 3).map(() => Math.random()), 3));
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying float vA; uniform float uTime,uNight; void main(){ vec3 C=vec3(22.,14.,22.), q=position*C+vec3(sin(uTime*.12+position.y*30.),uTime*.05+sin(uTime*.2+position.x*40.)*.3,cos(uTime*.1+position.z*30.));
      q=mod(q-cameraPosition,C)-C*.5; vec3 P=q+cameraPosition; float d=length(q); vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv; float gl=step(.55,position.x);
      gl_PointSize=clamp((14.+uNight*gl*22.)/max(-mv.z,.4),1.,14.); vA=smoothstep(10.,3.,d)*smoothstep(.3,1.2,d)*step(P.y,-.05)*mix(.16,.05+gl*(.5+.5*sin(uTime*1.3+position.z*60.)),uNight); }`,
    fragmentShader: `varying float vA; uniform float uNight; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(.8,1.,.95),vec3(.15,.8,1.4),uNight)*smoothstep(.5,.0,r)*vA,1.); }`,
  }));
  dust.frustumCulled = false; dust.renderOrder = 9; scene.add(dust);

  // Bubbles
  const nb = 90, B = Array.from({ length: nb }, () => ({ life: 0, p: V3(), v: V3(), s: 0 })), o = new THREE.Object3D(); let bi = 0;
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, vertexShader: `varying vec3 vN,vV; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vN=normal; vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vN,vV; uniform vec3 uFogCol; void main(){ float f=1.-abs(dot(normalize(vN),vV)); gl_FragColor=vec4(uFogCol*2.+vec3(.12)+step(.93,dot(normalize(vN),normalize(vec3(.3,.9,.3)))),.10+.75*f*f); }`,
  }), nb);
  bub.frustumCulled = false; bub.renderOrder = 7; scene.add(bub);

  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .16; sun.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2('#fff', .0006);

  const cur = structuredClone(NOON); let hour = 9.6, goal = null;
  const mixGrey = (c, g, l) => { const y = (c[0] * .25 + c[1] * .55 + c[2] * .2) * l; return c.map((v) => lerp(v, lerp(y, v * l, .2), g)); };
  const L = V3();
  return {
    water, dust, sun, get hour() { return hour; }, set hour(h) { hour = h; goal = null; }, get time() { return slotOf(hour); },
    next() { const i = (slotOf(goal === null ? hour : goal % 24) + 1) % 5; goal = SLOTS[i][1]; if (goal < hour) goal += 24; return SLOTS[i][0]; }, jump(i) { hour = SLOTS[i][1]; goal = null; },
    bubbles(p, n = 6, spread = .15) { for (let i = 0; i < n; i++) { const b = B[bi]; bi = (bi + 1) % nb; b.life = 1; b.s = .008 + Math.random() ** 2 * .035; b.p.set(p.x + (Math.random() - .5) * spread, p.y + (Math.random() - .5) * spread, p.z + (Math.random() - .5) * spread); b.v.set((Math.random() - .5) * .4, .7 + Math.random() * .6, (Math.random() - .5) * .4); } },
    update(dt, t, cam, under, run) {
      // T sends the sun gliding to the next part of the day; otherwise time just passes
      if (goal !== null) { hour += dt * clamp((goal - hour) * 1.4, .25, 3.4); if (hour >= goal - .02) goal = null; } else if (run) hour += dt * 24 / DAY * (hour > 21 || hour < 5 ? 1.5 : 1);
      if (hour >= 24) { hour -= 24; if (goal !== null) goal -= 24; }
      const n = HOURS.findIndex((o) => o.h > hour), A = HOURS[n - 1], Z = HOURS[n], f = (hour - A.h) / (Z.h - A.h); for (const q in A) cur[q] = Array.isArray(A[q]) ? A[q].map((v, i) => lerp(v, Z[q][i], f)) : lerp(A[q], Z[q], f);
      const up = hour > RISE && hour < SET, H = up ? (hour - RISE) / (SET - RISE) * Math.PI : Math.PI + ((hour - SET + 24) % 24) / (24 - SET + RISE) * Math.PI; cur.sun = [.52 * Math.sin(H), .88 * Math.sin(H), -Math.cos(H)];
      const m = clamp(((hour - 19.5 + 24) % 24) / 10.5); U.uMoon.value.set(lerp(-.9, .6, m), .24 + .5 * Math.sin(Math.PI * m), .75).normalize();
      // Clouds soften and grey the light
      const g = clamp((U.uCover.value - .55) / .37), mi = U.uMist.value; cur.hor = mixGrey(cur.hor, Math.max(g * .85, mi * .4), 1 - .22 * g); cur.zen = mixGrey(cur.zen, g * .75, 1 + .5 * g * cur.day); cur.cl = mixGrey(cur.cl, g * .6, 1 - .3 * g); cur.li *= 1 - .8 * g; cur.hi *= 1 + .12 * g; cur.hs = mixGrey(cur.hs, g * .7, 1);
      U.uTime.value = t; U.uSun.value.set(...cur.sun).normalize(); U.uSunCol.value.set(...cur.sc).multiplyScalar(1 - .85 * g); U.uZenith.value.set(...cur.zen); U.uHorizon.value.set(...cur.hor); U.uCloud.value.set(...cur.cl);
      U.uNight.value = cur.night; U.uDay.value = cur.day; U.uLight.value.set(...cur.sc).multiplyScalar(cur.li); U.uUnder.value = under ? 1 : 0;
      // The lamp follows the sun, then hands over to the moon
      const sy = U.uSun.value.y, moon = cur.night > .5; L.copy(moon ? U.uMoon.value : U.uSun.value); L.y = Math.max(L.y, .09); L.normalize();
      const depth = Math.max(0, -cam.y), dim = under ? Math.exp(-depth * .035) : 1;
      sun.color.setRGB(...cur.sc); sun.intensity = cur.li * dim * (moon ? clamp((cur.night - .55) / .4) : clamp((sy + .03) / .09));
      const snap = 96 / 2048 * 8, sx = Math.round(cam.x / snap) * snap, sz = Math.round(cam.z / snap) * snap;
      sun.target.position.set(sx, under ? -4 : 2, sz); sun.position.copy(sun.target.position).addScaledVector(L, 120);
      hemi.color.setRGB(...cur.hs); hemi.groundColor.setRGB(...cur.hg); hemi.intensity = cur.hi * dim * (under ? .95 : 1);
      renderer.toneMappingExposure = cur.ex * (under ? .98 : 1);
      if (under) {
        const q = clamp(depth / 14), br = lerp(.10, 1, cur.day) * lerp(1, .8, clamp((cur.sc[2] < .5 ? 1 : 0)));
        U.uFogCol.value.set(lerp(.035, .006, q), lerp(.40, .14, q), lerp(.50, .28, q)).multiplyScalar(br); U.uFogD.value = .030 + .006 * (1 - cur.day);
        scene.fog.color.setRGB(...U.uFogCol.value.toArray()); scene.fog.density = U.uFogD.value;
      } else { scene.fog.color.setRGB(...cur.hor).multiplyScalar(1 - .22 * U.uRain.value); scene.fog.density = .00065 + mi * .0085 + U.uRain.value * .0022; } U.uHaze.value = .00065 + mi * .0085 + U.uRain.value * .0022;
      water.material.uniforms.uCam.value.set(Math.round(cam.x * 2) / 2, 0, Math.round(cam.z * 2) / 2);
      shaft.visible = under && cur.day > .05; dust.visible = under;
      B.forEach((b, i) => { if (b.life > 0) { b.life -= dt * .11; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(t * 6 + i) * dt * .12; b.v.x *= 1 - dt * 2; b.v.z *= 1 - dt * 2; if (b.p.y > waveH(b.p.x, b.p.z, t) - .02) b.life = 0; } o.position.copy(b.p); o.scale.setScalar(b.life > 0 ? b.s : 0); o.updateMatrix(); bub.setMatrixAt(i, o.matrix); });
      bub.instanceMatrix.needsUpdate = true;
    },
  };
}
