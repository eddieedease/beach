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
  const n = matchMedia('(pointer: coarse)').matches ? 200 : 280, g = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) ** 2 * 3), idx = [];
  const warp = (u) => Math.sign(u) * (Math.abs(u) * 34 + Math.pow(Math.abs(u), 5) * 330 + Math.pow(Math.abs(u), 24) * 3000);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = (j * (n + 1) + i) * 3; pos[k] = warp(i / n * 2 - 1); pos[k + 2] = warp(j / n * 2 - 1);
    if (i < n && j < n) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; idx.push(a, c, b, b, c, c + 1); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  // The grid slides towards each crest, so the curl of a wave gets most of the detail
  const seaVertex = `uniform vec3 uCam; varying vec3 vP; varying vec2 vQ; varying float vLod; invariant gl_Position; ${GLSL}
      void main(){ vec2 p=position.xz+uCam.xz, hm=hmap(p), dir=vec2(0.); float near=1.-smoothstep(34.,62.,length(p-cameraPosition.xz)); vLod=near;
        if(hm.y<60.&&hm.y>-14.){ dir=seaDir(p); Surf a=surfAt(p,hm); p-=dir*a.X*.78*exp(-a.X*a.X/7.)*a.steep; hm=hmap(p); }
        Surf w=surfAt(p,hm); vec2 pr=profile(w,w.X,near); float r=w.bore*smoothstep(-1.6,-.5,w.X)*smoothstep(2.4,.2,w.X);
        float ph=uTime*.7, k1=fract(ph), k2=fract(ph+.5); vec2 fl=dir*2.6/.7; float n=mix(texture2D(uNoise,(p+fl*k1)*.31+floor(ph)*.37).r,texture2D(uNoise,(p+fl*k2)*.31+floor(ph+.5)*.37+.19).r,abs(k1*2.-1.));
        vQ=p; vP=vec3(p.x+dir.x*pr.x,swell(p,hm.y)+pr.y+swash(p,hm.y)+r*(n-.42)*.55*w.A,p.y+dir.y*pr.x); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uCam: { value: V3() } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: seaVertex,
    fragmentShader: `varying vec3 vP; varying vec2 vQ; varying float vLod; uniform vec3 uPools[10]; ${GLSL}
      void main(){
        float rimF=0.; for(int i=0;i<10;i++){ float pd=length(vP.xz-uPools[i].xy)-uPools[i].z; if(pd<-.12) discard; rimF=max(rimF,smoothstep(.5,.0,pd)); } // waves break against the splash pools
        vec2 p=vQ, hq=hmap(p), hm=hmap(vP.xz), dir=seaDir(p); float s=hq.y, dist=length(vP-cameraPosition); vec3 V=(cameraPosition-vP)/dist;
        float e=.35, H=swell(p,s); Surf w=surfAt(p,hq); vec2 pr=profile(w,w.X,vLod), dp=(profile(w,w.X+.05,vLod)-profile(w,w.X-.05,vLod))*10.; float top=clamp(pr.y/max(w.A,.05),0.,1.)*smoothstep(.05,.3,w.A);
        vec2 g=vec2(swell(p+vec2(e,0.),s)-H,swell(p+vec2(0.,e),s)-H)/e;
        vec2 t1=texture2D(uNoise,p*.055+uTime*vec2(.011,.007)).ba-.5, t2=texture2D(uNoise,p.yx*.13-uTime*vec2(.013,.019)).ba-.5, t3=texture2D(uNoise,p*.37+uTime*vec2(-.03,.024)).ba-.5;
        float calm=smoothstep(-1.,14.,s);
        g+=(t1*.36+t2*.32+t3*(.22+.45*uRain)*exp(-dist*.02))*mix(.35,1.,calm)/(1.+dist*.0035);
        // Broken water: a tumbling white front with torn foam left behind it. Two overlapping samples travel along with the wave
        float ph=uTime*.7, k1=fract(ph), k2=fract(ph+.5), mixK=abs(k1*2.-1.); vec2 fl=dir*2.6/.7;
        vec4 w1=texture2D(uNoise,(p+fl*k1)*.31+floor(ph)*.37), w2=texture2D(uNoise,(p+fl*k2)*.31+floor(ph+.5)*.37+.19), tum=mix(w1,w2,mixK);
        vec4 fine=mix(texture2D(uNoise,(p+fl*k1)*1.15),texture2D(uNoise,(p+fl*k2)*1.15+.4),mixK);
        float bub=texture2D(uNoise,(p+fl*k1)*3.3).r*(1.-mixK)+texture2D(uNoise,(p+fl*k2)*3.3+.6).r*mixK, close=exp(-dist*.06);
        float lip=w.curl*w.plunge*smoothstep(.55,.0,abs(w.X+.45)), roll=w.bore*smoothstep(-1.75,-.7,w.X+(tum.r-.5)*.9)*smoothstep(2.8,.2,w.X+(tum.g-.5)*2.2);
        float white=clamp(max(lip*(.45+tum.r*1.1),roll*(.78+.5*fine.r)),0.,1.);
        g+=((tum.ba-.5)*1.7+(fine.ba-.5)*2.4)*white;
        vec3 N=normalize(vec3(-dir.x*dp.y-g.x*(.4+.6*abs(1.+dp.x)),1.+dp.x,-dir.y*dp.y-g.y*(.4+.6*abs(1.+dp.x)))); if(dot(N,V)<0.) N=normalize(N-2.*dot(N,V)*V);
        float depth=max(vP.y-hm.x,0.); vec3 col; float a;
        if(uUnder<.5){
          float nv=max(dot(N,V),.02), F=.02+.98*pow(1.-nv,5.);
          vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sky=skyColor(normalize(R),0.);
          float path=depth/max(V.y*.72+.28,.3)+top*w.steep*5.;
          float T=exp(-path*.17);
          vec3 light=uLight*.30*(.35+.65*uDay)+uZenith*.35+uHorizon*.16;
          vec3 body=mix(vec3(.03,.50,.50),vec3(.003,.10,.23),1.-exp(-depth*.16))*light;
          float crest=top*w.steep, thin=smoothstep(.35,1.,top)*w.steep;
          body+=vec3(.05,.46,.36)*light*thin*mix(.28,.50,smoothstep(.1,.5,uSun.y))+vec3(.16,.46,.24)*uLight*uDay*thin*pow(max(dot(-V,normalize(vec3(uSun.x,.12,uSun.z))),0.),2.)*.26; // light through the thin top of a wave
          vec3 hl=normalize(uSun+V); float sp=max(dot(R,uSun),0.);
          vec3 spec=uSunCol*(pow(sp,700.)*18.+pow(sp,60.)*.35)*uDay;
          spec=min(spec,vec3(5.)); vec3 md=uMoon; spec+=vec3(.7,.82,1.)*pow(max(dot(R,md),0.),260.)*2.2*uNight;
          float f1=texture2D(uNoise,p*.21+uTime*vec2(.012,-.01)).g, f2=texture2D(uNoise,p*.73-uTime*vec2(.02,.013)).r, fn=f1*.6+f2*.4;
          float lace=1.-smoothstep(.0,.16,abs(f1-.5)+abs(f2-.5)*.35);
          float edge=1.-smoothstep(.0,.045+.15*f1*f1,depth);
          float foam=smoothstep(.30,.75,edge*(.55+fn*.8));
          foam=max(foam,smoothstep(.30,.56,white+(bub-.5)*.35*close));
          float back=max(w.X,0.), trail=max(w.bore,w.plunge*.6)*exp(-back*.17)*smoothstep(-.6,.5,w.X);
          foam=max(foam,smoothstep(1.02-trail*.62,1.22-trail*.5,f1*.75+f2*.55)*smoothstep(.02,.2,trail)); foam=max(foam,lace*trail*.8);
          foam=max(foam,lace*smoothstep(17.,7.,s)*smoothstep(0.,3.,s)*.38);
          foam=max(foam,lace*(1.-smoothstep(.1,.7,depth))*.6);
          float fizz=mix(texture2D(uNoise,mat2(.81,.59,-.59,.81)*p*1.7+uTime*.01).r,texture2D(uNoise,mat2(.26,-.97,.97,.26)*p*2.3).r,smoothstep(.35,.65,f1))*.6+mix(texture2D(uNoise,mat2(.5,.87,-.87,.5)*p*5.3).g,texture2D(uNoise,mat2(.94,-.34,.34,.94)*p*3.9).g,smoothstep(.35,.65,f2))*.4; foam=mix(foam,smoothstep(.0,.55,foam-(1.-foam)*.0-(fizz-.32)*1.5*(1.-white)),close*.8*step(.001,foam)); // foam is made of bubbles
          foam=max(foam,rimF*smoothstep(.35,.7,f1*.7+f2*.6));
          foam*=smoothstep(.0,.012,depth);
          float lit=clamp(dot(N,uSun)*.6+.5,0.,1.); vec3 fc=(uLight*.30*mix(1.,lit*1.25,max(white,.25))+uHorizon*.24+uZenith*.30)*(.70+.30*f2+.24*fine.r*white+(mix(fizz,bub,white)-.5)*.55*close)*mix(1.,.62+.55*smoothstep(.0,.8,top),white);
          // Bioluminescence: breaking waves glow blue at night
          vec3 bio=vec3(.02,.55,1.)*uNight*uNight*(foam*(.13+.5*white)+crest*.14)*(.1+fizz*fizz*2.6);
          a=1.-T*(1.-F); col=body*(1.-T)*(1.-F)+sky*F+spec;
          col=mix(col,fc,foam)+bio; a=mix(a,1.,foam);
          float haze=1.-exp(-pow(dist*uHaze,2.)); vec3 hz=skyColor(normalize(vec3(-V.x,.004,-V.z)),0.);
          col=mix(col,hz*a,haze); 
          float soft=smoothstep(0.,.015,depth); col*=soft; a*=soft;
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
  // A wave hides what is behind it: write the depth of the surface first, then paint it
  const veil = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: water.material.uniforms, side: THREE.DoubleSide, transparent: true, colorWrite: false, vertexShader: seaVertex, fragmentShader: 'varying vec3 vP; uniform vec3 uPools[10]; void main(){ for(int i=0;i<10;i++) if(length(vP.xz-uPools[i].xy)<uPools[i].z-.12) discard; gl_FragColor=vec4(0.); }' }));
  veil.frustumCulled = false; veil.renderOrder = 4.9; scene.add(veil);

  // Spray, thrown up where the lip lands
  const sn = 1500, sg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); sg.index = sq.index; sg.attributes.position = sq.attributes.position; sg.attributes.uv = sq.attributes.uv; sg.instanceCount = sn;
  sg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(sn * 4).map(() => Math.random()), 4));
  const spray = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aS; varying vec2 vUv; varying float vA,vR; ${GLSL}
      void main(){ vec2 C=vec2(64.), p=mod(aS.xy*C-cameraPosition.xz,C)-C*.5; float edge=smoothstep(32.,22.,length(p)); p+=cameraPosition.xz; vec2 hm=hmap(p), dir=seaDir(p); Surf a=surfAt(p,hm); float ok=smoothstep(5.,3.5,abs(a.X));
        p-=dir*a.X; hm=hmap(p); Surf w=surfAt(p,hm); float l=fract(uTime*(.75+.5*aS.z)+aS.w*7.), pw=w.plunge*smoothstep(1.,.35,w.bore*.8)+w.bore*.35; pw=smoothstep(.12,.7,pw)*smoothstep(.3,.6,w.A)*ok*edge;
        vec3 P=vec3(p.x,swell(p,hm.y)+w.A*.75,p.y); P.xz-=dir*(1.05-1.5*l+(aS.z-.5)*.7); P.y+=(1.5*(.5+aS.x)*l-2.1*l*l)*(.5+w.A*.6);
        float fineD=step(.45,aS.y), z=mix(.22+.42*l,.022,fineD)*step(.02,pw); vR=aS.x*6.28; vUv=uv; vA=pw*(1.-l)*smoothstep(0.,.12,l)*mix(.16,.5,fineD)*smoothstep(1.5,4.,length(P-cameraPosition)); // never in your face
        vec4 m=viewMatrix*vec4(P,1.); m.xy+=position.xy*z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vUv; varying float vA,vR; ${GLSL} void main(){ if(uUnder>.5) discard; vec2 q=vUv*2.-1.; float a=smoothstep(1.,.15,length(q)+(texture2D(uNoise,vUv*.35+vR).r-.5)*.7)*vA; gl_FragColor=vec4(uLight*.28+uHorizon*.28+uZenith*.3+vec3(.01,.25,.5)*uNight,a); }` }));
  spray.frustumCulled = false; spray.renderOrder = 6; scene.add(spray);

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
      void main(){ float x=sin(vUv.x*3.1416); float n=texture2D(uNoise,vec2(vUv.x*.35+vI*.1,uTime*.012)).r; float a=x*x*pow(max(vUv.y,0.),1.4)*smoothstep(1.,.9,vUv.y)*vI*smoothstep(.25,.75,n)*smoothstep(1.,5.,vD);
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
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, vertexShader: `varying vec3 vN,vV; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vN=normal; vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vN,vV; uniform vec3 uFogCol; void main(){ float f=1.-abs(dot(normalize(vN),vV)); gl_FragColor=vec4(uFogCol*2.+vec3(.12)+step(.93,dot(normalize(vN),normalize(vec3(.3,.9,.3)))),.10+.75*f*f); }`,
  }), nb);
  bub.frustumCulled = false; bub.renderOrder = 7; scene.add(bub);

  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .16; sun.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2('#fff', .0006);

  const cur = structuredClone(NOON); let hour = 9.6, goal = null, pace = null; // pace: hours per second, when a break is steering the day
  const mixGrey = (c, g, l) => { const y = (c[0] * .25 + c[1] * .55 + c[2] * .2) * l; return c.map((v) => lerp(v, lerp(y, v * l, .2), g)); };
  const L = V3();
  return {
    water, dust, sun, get hour() { return hour; }, set hour(h) { hour = h; goal = null; }, get time() { return slotOf(hour); }, set pace(v) { pace = v; }, get pace() { return pace; }, usual: 24 / DAY,
    next() { const i = (slotOf(goal === null ? hour : goal % 24) + 1) % 5; goal = SLOTS[i][1]; if (goal < hour) goal += 24; return SLOTS[i][0]; }, jump(i) { hour = SLOTS[i][1]; goal = null; },
    bubbles(p, n = 6, spread = .15) { for (let i = 0; i < n; i++) { const b = B[bi]; bi = (bi + 1) % nb; b.life = 1; b.s = .008 + Math.random() ** 2 * .035; b.p.set(p.x + (Math.random() - .5) * spread, p.y + (Math.random() - .5) * spread, p.z + (Math.random() - .5) * spread); b.v.set((Math.random() - .5) * .4, .7 + Math.random() * .6, (Math.random() - .5) * .4); } },
    update(dt, t, cam, under, run) {
      // T sends the sun gliding to the next part of the day; otherwise time just passes
      if (goal !== null) { hour += dt * clamp((goal - hour) * 1.4, .25, 3.4); if (hour >= goal - .02) goal = null; } else if (run) hour += dt * (pace ?? 24 / DAY * (hour > 21 || hour < 5 ? 1.5 : 1));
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
