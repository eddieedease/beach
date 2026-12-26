// A bait ball in the open water: thousands of small silver fish turning together as if they were one animal. Swim into
// it and the wall opens round you, wide if you rush and close if you drift. Every fish is moved on the graphics card.
import * as THREE from 'three';
import { A0, V3, at, ground, patch, clamp, lerp } from './core.js';
import { spots } from './land.js';

const N = 5600, SIZE = 3.3;
export const BALL = (() => { const a = A0 + 1.62, [x, z] = at(a, 112); return { a, x, z }; })();

// A slim little fish, nose at +z: six sides, five rings and a forked tail
function sprat() {
  const ring = [[.5, .004], [.36, .052], [.12, .085], [-.14, .07], [-.36, .026]], pos = [], nor = [], idx = [];
  for (const [z, r] of ring) for (let j = 0; j < 6; j++) { const a = j / 6 * 6.2832; pos.push(Math.cos(a) * r * .5, Math.sin(a) * r, z); nor.push(Math.cos(a) * 1.5, Math.sin(a), .15); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const a = i * 6 + j, b = i * 6 + (j + 1) % 6; idx.push(a, a + 6, b, b, a + 6, b + 6); }
  for (const q of [1, -1]) { const o = pos.length / 3; pos.push(0, 0, -.34, 0, q * .1, -.56, 0, q * .02, -.45); nor.push(1, .3, 0, 1, .3, 0, 1, .3, 0); idx.push(o, o + 1, o + 2); }
  return [pos, nor, idx];
}

export function buildBaitBall(scene) {
  const [pos, nor, idx] = sprat(), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const u = { uC: { value: V3(BALL.x, -4, BALL.z) }, uP: { value: V3(0, 50, 0) }, uGap: { value: 1.6 }, uTight: { value: 1 } };
  const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'baitball', uniforms: u,
    vhead: `attribute vec4 aSeed; uniform vec3 uC,uP; uniform float uGap,uTight; varying float vGl;
      vec3 swimAt(vec4 s,float t){ float lat=asin(s.y*1.96-.98), r=${SIZE.toFixed(1)}*pow(.06+.94*s.z,.36), w=.30+.16*(1.-s.z), a=s.x*6.2832+t*w+.5*sin(lat*2.+t*.21);
        float puls=1.+.16*sin(a*2.+lat*1.5-t*.35)+.10*sin(a*3.-lat*3.+t*.5); r*=puls*uTight;
        vec3 p=vec3(cos(lat)*cos(a),sin(lat)*.62,cos(lat)*sin(a))*r; p.y+=.22*sin(a*2.+t*.6)+.09*sin(t*1.7+s.w*40.); p.xz+=.10*vec2(sin(t*1.3+s.w*70.),cos(t*1.1+s.w*50.));
        p+=uC; vec3 d=p-uP; float l=length(d)+1e-3; p=uP+d/l*pow(l*l*l+uGap*uGap*uGap,1./3.); /* the wall opens round you */
        p.y=min(p.y,-.45-.25*s.w); return p; }`,
    vert: `vec3 A=swimAt(aSeed,uTime), F=normalize(swimAt(aSeed,uTime+.12)-A); F.y*=.6; F=normalize(F); vec3 Rr=normalize(cross(vec3(0.,1.,0.),F)); float roll=.45*sin(uTime*.8+aSeed.x*12.+aSeed.w*2.); vec3 Up=cross(F,Rr); vec3 R2=Rr*cos(roll)+Up*sin(roll), U2=cross(F,R2);
      float sz=.175*(.8+.45*aSeed.w); vec3 q=position; q.x+=sin(uTime*11.+aSeed.w*60.+position.z*5.)*smoothstep(.3,-.6,position.z)*.09;
      transformed=A+(R2*q.x+U2*q.y+F*q.z)*sz; vec3 nw=normalize(R2*normal.x+U2*normal.y+F*normal.z); vNormal=normalize((viewMatrix*vec4(nw,0.)).xyz);
      vec3 rel=A-uC; vGl=pow(max(0.,sin(atan(rel.z,rel.x)*2.+rel.y*1.1-uTime*1.15)),10.); /* a band of light runs through them as they turn */`,
    fhead: 'varying float vGl;',
    frag: `vec3 fn=normalize(vNormal*mat3(viewMatrix)); float back=smoothstep(.01,.06,vL.y); vec3 silver=mix(vec3(.62,.72,.76),vec3(.10,.20,.27),back); silver=mix(silver,vec3(.02),step(length(vL.yz-vec2(.012,.4)),.018)); diffuseColor.rgb=silver;
      totalEmissiveRadiance+=uLight*uDay*(1.-back)*(.05+.42*vGl*(.35+.65*abs(fn.x)))*vec3(.55,.8,.9)*exp(min(vW.y,0.)*.09)+uNight*vGl*vec3(.0,.05,.06);`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const c = u.uC.value, p = u.uP.value; let gap = 1.6, still = 0, met = false; spots.ball = c;
  return {
    c, u, mesh,
    update(dt, t, P, under, find, say) {
      const x = BALL.x + Math.sin(t * .021) * 13, z = BALL.z + Math.sin(t * .034 + 1) * 9, d = Math.hypot(P.pos.x - x, P.pos.z - z);
      mesh.visible = d < 70; if (!mesh.visible) return;
      c.set(x, ground(x, z) * .53 + Math.sin(t * .13) * .5, z); const sp = P.vel.length(), dd = P.pos.distanceTo(c);
      gap = lerp(gap, 1.15 + sp * .62, 1 - Math.exp(-dt * (sp * .62 + 1.15 > gap ? 2.6 : .5))); u.uGap.value = gap; u.uTight.value = 1 + .06 * Math.sin(t * .19); p.lerp(P.pos, 1 - Math.exp(-dt * 7)); if (p.distanceTo(P.pos) > 12) p.copy(P.pos);
      still = under && dd < SIZE * .8 && sp < 1 ? still + dt : 0;
      if (!met && still > 3) { met = true; find('Inside the bait ball'); say('Thousands of small silver fish, turning as one, and you in the middle.', 6); }
    },
  };
}
