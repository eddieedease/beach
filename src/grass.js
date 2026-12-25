// A meadow that follows you around: every tuft is placed, bent by the wind and pushed aside on the graphics card.
import * as THREE from 'three';
import { U, V3, SIZE, SPRING, ISLE, patch, rnd } from './core.js';

export function buildGrass(scene) {
  const n = 80000, T = 46, pos = [], nor = [], id = [], B = 5;
  for (let b = 0; b < B; b++) { const w = 1; for (const [x, y] of [[-w, 0], [w, 0], [-w * .75, .45], [w * .75, .45], [0, 1]]) { pos.push(x, y, b / B); nor.push(0, 1, 0); } const o = b * 5; id.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id);
  const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = rnd(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const uPl = { value: V3() }, mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'meadow', uniforms: { uPl, uHole: { value: new THREE.Vector4(SPRING.x, SPRING.z, ISLE.x, ISLE.z) } },
    vhead: `attribute vec4 aSeed; uniform vec3 uPl; uniform vec4 uHole; uniform sampler2D uHeight,uNoise; varying vec2 vB;
      float vMask(vec2 p,float inl){ return smoothstep(17.,27.,inl+(texture2D(uNoise,p*.021).r-.5)*16.+(texture2D(uNoise,p*.19).r-.5)*7.); }`,
    vert: `const float T=${T}.; vec2 q=mod(aSeed.xy*T-uPl.xz,T)-T*.5, c=uPl.xz+q; float b=position.z, a=6.2832*(b+aSeed.z), far=length(q)/(T*.5);
      vec2 dir=vec2(cos(a),sin(a)); c+=dir*.16*fract(b*7.3+aSeed.w); vec4 hx=texture2D(uHeight,c/${SIZE}.+.5); vec2 hm=hx.rg;
      float m=vMask(c,-hm.g), tall=texture2D(uNoise,c*.07).g; float keep=step(aSeed.w*.95+.02,m)*step(3.5,distance(c,uHole.xy))*step(.7,distance(c,uHole.zw))*step(hx.b,.2);
      float H=(.07+.34*tall*tall)*(.65+.7*fract(aSeed.z*9.+b*3.7))*keep*smoothstep(1.,.72,far)*(.55+.45*m), y=position.y;
      vec2 side=vec2(-dir.y,dir.x); vec3 P=vec3(c.x,hm.r-.015,c.y); P.xz+=side*position.x*(.0075+.026*far)*(1.+.4*fract(aSeed.w*11.));
      float gust=sin(uTime*1.3+c.x*.22+c.y*.17)*.5+sin(uTime*2.9+c.x*.9-c.y*.6+aSeed.z*4.)*.22+.35;
      vec2 bend=dir*(.35+.4*fract(aSeed.w*5.+b))+vec2(.75,.45)*gust*(.35+uWind*.9); vec2 aw=c-uPl.xz; float near=length(aw); bend+=aw/(near+.05)*smoothstep(.75,.15,near)*2.2;
      P.xz+=bend*y*y*H; P.y+=y*H*(1.-.22*dot(bend,bend)*y*.5); transformed=P; vB=vec2(y,fract(aSeed.z*13.+b*5.));`,
    fhead: 'varying vec2 vB; vec2 gB;',
    frag: `gB=clamp(vB,0.,1.); /* edge-on blades overshoot */ vec3 gc=grassCol(vW.xz); diffuseColor.rgb=mix(gc*.95,gc*2.0+vec3(.05,.05,.0),gB.x)*(.8+.45*gB.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.36,.17),step(.86,gB.y)*gB.x*.8);
      totalEmissiveRadiance+=through(diffuseColor.rgb,vW)*gB.x*.7;`,
    normal: 'normal=normalize((viewMatrix*vec4(.25*sin(vB.y*40.),1.,.25*cos(vB.y*40.),0.)).xyz);',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  return { mesh: m, thin() { g.instanceCount = Math.floor(g.instanceCount * .5); return g.instanceCount > 8000; }, update(p) { uPl.value.copy(p); m.visible = U.uUnder.value < .5; } };
}
