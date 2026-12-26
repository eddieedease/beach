// A meadow that follows you around: every tuft is placed, bent by the wind and pushed aside on the graphics card.
import * as THREE from 'three';
import { U, V3, SIZE, SPRING, ISLE, patch, rnd } from './core.js';

// Two layers: a dense near meadow, and a sparser one of broader tufts further out that fades in as the near one thins,
// so there is no line where the grass ends; past it the blades melt into the colour of the ground.
function layer(n, T, B, inner, wide, uPl) {
  const pos = [], nor = [], id = [];
  for (let b = 0; b < B; b++) { const w = 1; for (const [x, y] of [[-w, 0], [w, 0], [-w * .75, .45], [w * .75, .45], [0, 1]]) { pos.push(x, y, b / B); nor.push(0, 1, 0); } const o = b * 5; id.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id);
  const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = rnd(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: `meadow${T}`, uniforms: { uPl, uHole: { value: new THREE.Vector4(SPRING.x, SPRING.z, ISLE.x, ISLE.z) } },
    vhead: `attribute vec4 aSeed; uniform vec3 uPl; uniform vec4 uHole; uniform sampler2D uHeight,uNoise; varying vec2 vB; varying float vFar;
      float vMask(vec2 p,float inl){ return smoothstep(17.,27.,inl+(texture2D(uNoise,p*.021).r-.5)*16.+(texture2D(uNoise,p*.19).r-.5)*7.); }`,
    vert: `const float T=${T}.; vec2 q=mod(aSeed.xy*T-uPl.xz,T)-T*.5, c=uPl.xz+q; float b=position.z, a=6.2832*(b+aSeed.z), far=length(q)/(T*.5);
      vec2 dir=vec2(cos(a),sin(a)); c+=dir*.16*fract(b*7.3+aSeed.w); vec4 hx=texture2D(uHeight,c/${SIZE}.+.5); vec2 hm=hx.rg;
      float m=vMask(c,-hm.g), tall=texture2D(uNoise,c*.07).g; float keep=step(aSeed.w*.95+.02,m)*step(3.5,distance(c,uHole.xy))*step(.7,distance(c,uHole.zw))*step(hx.b,.2);
      float H=(.07+.34*tall*tall)*(.65+.7*fract(aSeed.z*9.+b*3.7))*keep*smoothstep(1.,.72,far)*${inner ? `smoothstep(${inner.toFixed(2)},${(inner * 1.45).toFixed(2)},far)` : '1.'}*(.55+.45*m), y=position.y;
      vec2 side=vec2(-dir.y,dir.x); vec3 P=vec3(c.x,hm.r-.015,c.y); P.xz+=side*position.x*(.0075+.026*far)*${wide.toFixed(1)}*(1.+.4*fract(aSeed.w*11.));
      float gust=sin(uTime*1.3+c.x*.22+c.y*.17)*.5+sin(uTime*2.9+c.x*.9-c.y*.6+aSeed.z*4.)*.22+.35;
      vec2 bend=dir*(.35+.4*fract(aSeed.w*5.+b))+vec2(.75,.45)*gust*(.35+uWind*.9); vec2 aw=c-uPl.xz; float near=length(aw); bend+=aw/(near+.05)*smoothstep(.75,.15,near)*2.2;
      P.xz+=bend*y*y*H; P.y+=y*H*(1.-.22*dot(bend,bend)*y*.5); transformed=P; vB=vec2(y,fract(aSeed.z*13.+b*5.)); vFar=distance(c,cameraPosition.xz);`,
    fhead: 'varying vec2 vB; varying float vFar; vec2 gB;',
    frag: `gB=clamp(vB,0.,1.); /* edge-on blades overshoot */ vec3 gc=grassCol(vW.xz); diffuseColor.rgb=mix(gc*.95,gc*2.0+vec3(.05,.05,.0),gB.x)*(.8+.45*gB.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.36,.17),step(.86,gB.y)*gB.x*.8);
      diffuseColor.rgb=mix(diffuseColor.rgb,gc*(1.05+.25*gB.x),smoothstep(14.,45.,vFar)); /* far away the blades become the colour of the meadow */
      totalEmissiveRadiance+=through(diffuseColor.rgb,vW)*gB.x*.7*(1.-smoothstep(14.,45.,vFar));`,
    normal: 'normal=normalize((viewMatrix*vec4(.25*sin(vB.y*40.),1.,.25*cos(vB.y*40.),0.)).xyz);',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m;
}

export function buildGrass(scene) {
  const uPl = { value: V3() }, near = layer(80000, 46, 5, 0, 1, uPl), far = layer(36000, 120, 2, .22, 2.6, uPl); scene.add(near, far);
  const gs = [near.geometry, far.geometry];
  return { mesh: near, thin() { gs.forEach((g) => (g.instanceCount = Math.floor(g.instanceCount * .5))); return near.geometry.instanceCount > 8000; }, update(p) { uPl.value.copy(p); near.visible = far.visible = U.uUnder.value < .5; } };
}
