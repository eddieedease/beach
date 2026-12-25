// A warm current that circles the island like a lazy river. Stop swimming and it carries you past the islet, the arch,
// the reef, the end of the jetty, the wreck and the slide. You can see it as a line of foam with flowers drifting along it.
import * as THREE from 'three';
import { A0, U, GLSL, V3, Mesher, at, ground, waveH, rnd, clamp } from './core.js';

// Where it runs: [angle from the main beach, metres out from the waterline], in the direction it flows
const ROUTE = [[-.85, 92], [-.5, 74], [-.3, 63], [0, 54], [.22, 49], [.45, 82], [.8, 58], [1.25, 37], [1.8, 50], [2.5, 56], [3.2, 50], [3.9, 56], [4.6, 66], [5.05, 84]];
export const FLOW = 1.5, WIDTH = 5; // metres a second in the middle; how quickly it fades towards the sides
const ball = new THREE.SphereGeometry(1, 10, 7);

export function buildCurrent(scene) {
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([a, s]) => { const [x, z] = at(A0 + a, s); return V3(x, 0, z); }), true, 'centripetal');
  const len = curve.getLength(), N = Math.round(len), sp = len / N, pts = curve.getSpacedPoints(N).slice(0, N);
  const X = new Float32Array(N), Z = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), G = new Float32Array(N);
  pts.forEach((p, i) => { X[i] = p.x; Z[i] = p.z; G[i] = ground(p.x, p.z); });
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, k = (i + N - 1) % N, dx = X[j] - X[k], dz = Z[j] - Z[k], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  const speed = (lat) => FLOW * Math.exp(-((lat / WIDTH) ** 2));
  const point = (s, out) => { const u = ((s / sp) % N + N) % N, i = Math.floor(u), j = (i + 1) % N, f = u - i; out.x = X[i] + (X[j] - X[i]) * f; out.z = Z[i] + (Z[j] - Z[i]) * f; out.tx = TX[i] + (TX[j] - TX[i]) * f; out.tz = TZ[i] + (TZ[j] - TZ[i]) * f; out.g = G[i] + (G[j] - G[i]) * f; return out; };

  // ---- Foam: broken streaks drifting along the surface, riding the same waves as the sea ----
  const cols = 9, pos = [], aF = [], idx = [];
  for (let i = 0; i <= N; i++) { const k = i % N; for (let c = 0; c < cols; c++) { const lat = -7 + 14 * c / (cols - 1); pos.push(X[k] - TZ[k] * lat, 0, Z[k] + TX[k] * lat); aF.push(i * sp, lat); } }
  for (let i = 0; i < N; i++) for (let c = 0; c < cols - 1; c++) { const a = i * cols + c; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 2)); fg.setIndex(idx);
  const foam = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aF; varying vec2 vF; varying float vD; ${GLSL}
      void main(){ vF=aF; vec3 p=position; p.y=waveH(p.xz,hmap(p.xz))+.05; vec4 mv=viewMatrix*vec4(p,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vF; varying float vD; ${GLSL}
      void main(){ if(uUnder>.5) discard; float k=exp(-pow(vF.y/${WIDTH}.,2.)), s=vF.x-uTime*${FLOW}*k;
        float n1=texture2D(uNoise,vec2(s*.022,vF.y*.034)).r, n2=texture2D(uNoise,vec2(s*.075+.3,vF.y*.11)).g, n3=texture2D(uNoise,vec2(s*.21+.7,vF.y*.3)).b;
        float m=vF.y-1.4*sin(s*.021+1.)-.6*sin(s*.057); /* the line where the water meets, wandering a little */
        float line=exp(-m*m/.4)*smoothstep(.5,.72,n2*.7+n3*.45)*(.6+.4*smoothstep(.3,.6,n1));
        float patches=smoothstep(.66,.86,n1*.55+n2*.35+n3*.25)*k;
        float a=max(line*.62,patches*.36)*smoothstep(.15,.6,k)*smoothstep(260.,60.,vD);
        gl_FragColor=vec4(vec3(1.)*(.22+.78*uDay)*(.9+.1*uSunCol),a); }` }));
  foam.renderOrder = 5.5; /* after the sea surface (5), or the water hides it */ foam.frustumCulled = false; scene.add(foam);

  // ---- Specks streaming past under water; worked out entirely on the graphics card ----
  const tex = new Float32Array(N * 4); for (let i = 0; i < N; i++) tex.set([X[i], Z[i], G[i], 0], i * 4);
  const path = new THREE.DataTexture(tex, N, 1, THREE.RGBAFormat, THREE.FloatType); path.needsUpdate = true;
  const n = 1800, quad = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), aP = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const g = (rnd() + rnd() + rnd() - 1.5) * 1.6; aP.set([rnd(), g * WIDTH * .9, rnd(), rnd()], i * 4); }
  quad.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); quad.instanceCount = n;
  const specks = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { ...U, uPath: { value: path } }, transparent: true, depthWrite: false,
    vertexShader: `uniform sampler2D uPath; attribute vec4 aP; varying vec2 vUv; varying float vA; ${GLSL}
      vec3 along(float s){ float u=mod(s,${N}.); int i=int(u); vec4 a=texelFetch(uPath,ivec2(i,0),0), b=texelFetch(uPath,ivec2((i+1)%${N},0),0); return mix(a.xyz,b.xyz,fract(u)); }
      void main(){ vUv=uv; float k=exp(-pow(aP.y/${WIDTH}.,2.)), s=aP.x*${N}.+uTime*${FLOW}*k*(.85+.3*aP.w)/${sp.toFixed(5)};
        vec3 c=along(s), c2=along(s+1.); vec2 t=normalize(c2.xy-c.xy), nn=vec2(-t.y,t.x); float lat=aP.y+sin(uTime*.6+aP.x*80.)*.5;
        vec3 w=vec3(c.x+nn.x*lat, mix(-.4,c.z+.4,aP.z)+sin(uTime*.9+aP.w*30.)*.15, c.y+nn.y*lat);
        vec4 mv=viewMatrix*vec4(w,1.); vec2 d=(viewMatrix*vec4(t.x,0.,t.y,0.)).xy; d=length(d)>.05?normalize(d):vec2(1.,0.);
        float L=.05+.2*k, W=.018+.022*aP.w; mv.xy+=d*position.x*L+vec2(-d.y,d.x)*position.y*W;
        vA=k*smoothstep(28.,6.,-mv.z)*step(.5,uUnder); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vA; ${GLSL}
      void main(){ float r=length(vUv-.5); float a=(1.-smoothstep(.15,.5,r))*vA*.6; if(a<.01) discard; gl_FragColor=vec4(vec3(.85,.95,1.)*(.3+.7*uDay),a); }` }));
  specks.frustumCulled = false; specks.renderOrder = 7; scene.add(specks);

  // ---- Frangipani flowers and leaves, drifting along in little rafts ----
  const F = new Mesher(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; F.add(ball, { pos: [Math.cos(a) * .045, .008, Math.sin(a) * .045], rot: [0, -a, .12], scale: [.05, .009, .026], color: (o) => (o.x < -.35 ? '#ffd23f' : '#fffaf0') }); } F.add(ball, { pos: [0, .012, 0], scale: [.012, .01, .012], color: '#ffc21a' });
  const Lf = new Mesher(); Lf.add(ball, { scale: [.13, .006, .035], color: (o) => (Math.abs(o.z) < .12 ? '#8fae4a' : '#5f8a35') });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const flowers = new THREE.InstancedMesh(F.build(), mat, 170), leaves = new THREE.InstancedMesh(Lf.build(), mat, 70); flowers.frustumCulled = leaves.frustumCulled = false; scene.add(flowers, leaves);
  const items = [], rafts = 32; for (let r = 0; r < rafts; r++) { const s0 = (r + rnd(.8)) / rafts * len, l0 = rnd(-2.5, 2.5); for (let k = 0; k < 7; k++) items.push({ s: s0 + rnd(-1.5, 1.5), lat: l0 + rnd(-1, 1), ry: rnd(6.28), spin: rnd(-.3, .3), leaf: k > 4 }); }
  const o = new THREE.Object3D(), q = {};
  return {
    len, point, speed,
    // How strongly the current takes you here, 0..1, with its push in `out` and the way back to its middle in `back`
    flow(p, out, back) {
      let best = 1e9, bi = 0; for (let i = 0; i < N; i += 4) { const d = (X[i] - p.x) ** 2 + (Z[i] - p.z) ** 2; if (d < best) { best = d; bi = i; } }
      if (best > 400) { out.set(0, 0, 0); return 0; }
      for (let j = -4; j <= 4; j++) { const i = (bi + j + N) % N, d = (X[i] - p.x) ** 2 + (Z[i] - p.z) ** 2; if (d < best) { best = d; bi = i; } }
      const lat = Math.sqrt(best), v = speed(lat) * clamp((-ground(p.x, p.z) - .8) / 1.2); // a little slower over shallow reef
      out.set(TX[bi] * v, 0, TZ[bi] * v); back?.set(X[bi] - p.x, 0, Z[bi] - p.z); return v / FLOW;
    },
    rider(s, h, out) { point(s, q); return out.set(q.x, Math.min(-1, Math.max(q.g + 1.1, q.g * (1 - h))), q.z); },
    update(dt, t) {
      let fi = 0, li = 0;
      for (const e of items) {
        e.s += speed(e.lat) * dt; e.ry += e.spin * dt; point(e.s, q); const x = q.x - q.tz * e.lat, z = q.z + q.tx * e.lat;
        o.position.set(x, waveH(x, z, t) + .025, z); o.rotation.set(Math.sin(t * .8 + e.s) * .06, e.ry, Math.cos(t * .7 + e.s) * .06); o.scale.setScalar(e.leaf ? 1.2 : 1.45); o.updateMatrix();
        if (e.leaf) leaves.setMatrixAt(li++, o.matrix); else flowers.setMatrixAt(fi++, o.matrix);
      }
      flowers.count = fi; leaves.count = li; flowers.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
    },
  };
}
