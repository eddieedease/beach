// Gentle weather that drifts by itself. It only ever does the island good: rain makes flowers grow.
import * as THREE from 'three';
import { U, GLSL, V3, HUT, GROTTO, ground, lerp, clamp, SIZE } from './core.js';

const KINDS = {
  fair: { name: 'Fair weather', cover: .36, rain: 0, wind: .3, mist: 0 },
  breezy: { name: 'A warm breeze', cover: .46, rain: 0, wind: .95, mist: 0 },
  cloudy: { name: 'Clouds drifting in', cover: .72, rain: 0, wind: .45, mist: .05 },
  shower: { name: 'A warm rain', cover: .92, rain: 1, wind: .55, mist: .35 },
  sunshower: { name: 'Rain and sunshine together', cover: .5, rain: .45, wind: .3, mist: .1 },
  mist: { name: 'Mist over the water', cover: .4, rain: 0, wind: .1, mist: 1 },
};
const ORDER = Object.keys(KINDS), NEXT = { fair: ['breezy', 'cloudy', 'cloudy', 'fair'], breezy: ['fair', 'cloudy'], cloudy: ['shower', 'shower', 'shower', 'sunshower'], shower: ['sunshower'], sunshower: ['fair'], mist: ['fair'] };

export function buildWeather(scene) {
  let kind = 'fair', left = 70, seen = 0; const cur = { ...KINDS.fair };
  const ry = Math.atan2(Math.cos(HUT.a), Math.sin(HUT.a)), hut = { value: new THREE.Vector4(HUT.x, HUT.z, Math.cos(ry), Math.sin(ry)) };
  const roof = `uniform vec4 uHut; float open(vec2 p){ vec2 d=p-uHut.xy, l=vec2(d.x*uHut.z-d.y*uHut.w,d.x*uHut.w+d.y*uHut.z); return 1.-step(abs(l.x),4.4)*step(abs(l.y-.55),4.4)-step(distance(p,vec2(${GROTTO.x.toFixed(2)},${GROTTO.z.toFixed(2)})),7.4); }`; // dry under the thatch, and inside the grotto
  const inst = (geo, n, mat) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; g.attributes.uv = geo.attributes.uv; g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).map(() => Math.random()), 3)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m); return m; };
  const drops = inst(new THREE.PlaneGeometry(1, 1), 5200, new THREE.ShaderMaterial({ uniforms: { ...U, uHut: hut }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 aS; varying vec2 vUv; varying float vA; ${GLSL} ${roof}
    void main(){ vec3 C=vec3(28.,17.,28.), v=vec3(1.6*uWind,-11.5-3.*aS.x,.9*uWind); vec3 q=mod(aS*C+v*uTime*vec3(1.)-cameraPosition,C)-C*.5, P=q+cameraPosition;
      float fl=max(hmap(P.xz).r,0.), far=length(q.xz); vec3 ax=normalize(v), sd=normalize(cross(ax,q+vec3(.001))); float keep=step(aS.z,uRain)*step(fl,P.y)*max(open(P.xz),step(7.5,P.y));
      P+=ax*position.y*(.26+.2*aS.y)*keep+sd*position.x*(.0028+.0011*far)*keep; vUv=uv; vA=keep*smoothstep(.5,1.6,length(q))*smoothstep(14.,9.,far); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vA; ${GLSL} void main(){ float a=sin(vUv.x*3.1416)*sin(vUv.y*3.1416)*vA*.34; gl_FragColor=vec4(uHorizon*.8+uZenith*.4+uLight*.08+.03,a); }` }));
  // Rings on the water, tiny crowns on the ground
  const rings = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 1500, new THREE.ShaderMaterial({ uniforms: { ...U, uHut: hut }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 aS; varying vec2 vUv; varying float vA,vL,vW; ${GLSL} ${roof}
    void main(){ float cyc=uTime*(1.1+aS.z*.7)+aS.x*9., k=floor(cyc), l=fract(cyc); vec2 r=fract(sin(vec2(k*12.99+aS.x*311.7,k*78.23+aS.y*183.3))*43758.5), C=vec2(26.); vec2 q=mod(r*C-cameraPosition.xz,C)-C*.5, p=q+cameraPosition.xz;
      vec2 hm=hmap(p); float w=waveH(p,hm); vW=step(hm.x,w); float y=max(hm.x,w)+.02, s=mix(.05,.30,vW)*(.35+l); vUv=uv; vL=l; vA=step(aS.y,uRain)*open(p)*smoothstep(13.,8.,length(q));
      vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vec3 P=vW>.5?vec3(p.x,y,p.y)+position*s:vec3(p.x,y,p.y)+R*position.x*.07+vec3(0.,(.5-position.z)*.05,0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vA,vL,vW; ${GLSL} void main(){ vec2 q=vUv*2.-1.; float a; if(vW>.5){ float r=length(q); a=smoothstep(.16,.0,abs(r-.8))*(1.-vL)*.55; } else { vec2 d=vec2(q.x,q.y+1.); a=smoothstep(.22,.0,abs(length(d)-vL*1.7))*step(-.9,q.y)*(1.-vL)*.28; } gl_FragColor=vec4(uHorizon*.8+uLight*.14+uZenith*.4+.03,a*vA); }` }));
  return {
    get kind() { return kind; }, get name() { return KINDS[kind].name; }, set(k) { kind = k; left = 75; }, next() { kind = ORDER[(ORDER.indexOf(kind) + 1) % ORDER.length]; left = 85; return KINDS[kind].name; },
    update(dt, hour, run) {
      if (run && (left -= dt) < 0) { const o = NEXT[kind]; kind = hour > 4.5 && hour < 7.5 && kind !== 'mist' && Math.random() < .5 ? 'mist' : o[Math.floor(Math.random() * o.length)]; left = 45 + Math.random() * 55; }
      const to = KINDS[kind], k = 1 - Math.exp(-dt * .28); for (const q of ['cover', 'rain', 'wind', 'mist']) cur[q] = lerp(cur[q], to[q], k);
      const wet = U.uWet.value; U.uWet.value = clamp(wet + (cur.rain > .12 ? dt * cur.rain / 14 : -dt / 70));
      U.uCover.value = cur.cover; U.uRain.value = cur.rain < .02 ? 0 : cur.rain; U.uWind.value = cur.wind; U.uMist.value = cur.mist; drops.visible = rings.visible = U.uRain.value > 0 && U.uUnder.value < .5; rings.visible = U.uRain.value > 0 && U.uUnder.value < .5;
    },
    sheltered(p) { if (Math.hypot(p.x - GROTTO.x, p.z - GROTTO.z) < 6.5) return true; const dx = p.x - HUT.x, dz = p.z - HUT.z, c = Math.cos(ry), s = Math.sin(ry); return Math.abs(dx * c - dz * s) < 4.4 && Math.abs(dx * s + dz * c - .55) < 4.4; },
  };
}
