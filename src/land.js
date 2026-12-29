// Terrain, palms, plants, rocks, jetty, camp and the small things to find on land.
import * as THREE from 'three';
import { crabGeo, turbanGeo, scallopGeo, starGeo } from './models.js';
import { solid } from './collide.js';
import { LAGOON, RUN, GROVE, tube, wing, N, texel, ISLE, SPRING, HUT, SLIDE, FALLS, SIZE, A0, U, GLSL, V3, reseed, Mesher, patch, SWAY, instances, scatter, lumpy, ground, shore, at, rnd, pick, sm, lerp, waveH, fbm, skirt } from './core.js';

export const spots = {};
const std = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });

const groundTiles = [];
// After reshape(): bring the visible ground in line again
export function regrade([x0, x1, z0, z1]) {
  const e = 1.25; for (const g of groundTiles) { const p = g.attributes.position, n = g.attributes.normal; let hit = false; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x < x0 - 2 || x > x1 + 2 || z < z0 - 2 || z > z1 + 2) continue; hit = true; const a = ground(x - e, z) - ground(x + e, z), b = ground(x, z - e) - ground(x, z + e), l = Math.hypot(a, 2 * e, b); p.setY(i, ground(x, z)); n.setXYZ(i, a / l, 2 * e / l, b / l); } if (hit) { p.needsUpdate = n.needsUpdate = true; g.computeBoundingSphere(); } }
}
function terrain() {
  // One vertex per height sample, in tiles: what you see is exactly what you bump into
  const T = 73, tiles = [], idx = [];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const a = j * (T + 1) + i, b = a + 1, c = a + T + 1; idx.push(a, c, b, b, c, c + 1); }
  for (let tj = 0; tj < N - 1; tj += T) for (let ti = 0; ti < N - 1; ti += T) {
    const pos = [], nor = [], g = new THREE.BufferGeometry(), e = 1.25;
    for (let j = 0; j <= T; j++) for (let i = 0; i <= T; i++) {
      const x = texel(ti + i), z = texel(tj + j), a = ground(x - e, z) - ground(x + e, z), b = ground(x, z - e) - ground(x, z + e), l = Math.hypot(a, 2 * e, b);
      pos.push(x, ground(x, z), z); nor.push(a / l, 2 * e / l, b / l);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); tiles.push(g); groundTiles.push(g);
  }
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'terrain',
    frag: `
      vec2 hm=hmap(vW.xz); float inl=-hm.y, dist=length(vW-cameraPosition);
      vec4 n1=texture2D(uNoise,vW.xz*.021), n2=texture2D(uNoise,vW.xz*.19), n3=mix(texture2D(uNoise,mat2(.81,.59,-.59,.81)*vW.xz*1.27),texture2D(uNoise,mat2(.34,-.94,.94,.34)*vW.xz*1.93+.37),smoothstep(.35,.65,n2.g)); // turned and mixed, so no pattern repeats
      float near=exp(-dist*.07);
      vec4 n4=mix(texture2D(uNoise,mat2(.91,.41,-.41,.91)*vW.zx*7.3),texture2D(uNoise,mat2(.17,-.98,.98,.17)*vW.xz*4.9),smoothstep(.35,.65,n2.r));
      vec3 sand=mix(vec3(.74,.56,.355),vec3(.93,.77,.535),n1.r*.6+n2.g*.4);
      sand*=1.+(n3.g-.5)*.35*exp(-dist*.05)+(n4.r-.5)*.75*exp(-dist*.28); // grain up close
      float line=vW.y+(n1.g-.5)*.5+(n2.r-.5)*.14, drift=smoothstep(.09,.0,abs(line-.72))*smoothstep(.42,.62,n2.g)+smoothstep(.05,.0,abs(line-.55))*smoothstep(.5,.68,n2.b)*.7; // what the last high tide left
      sand=mix(sand,vec3(.20,.15,.095),drift*smoothstep(.44,.66,n3.r*.6+n4.g*.4)*.75);
      sand*=1.-.10*smoothstep(.45,.7,n2.r)*smoothstep(.4,.9,vW.y);
      float wet=(1.-smoothstep(.10,.42,vW.y+(n2.r-.5)*.12))*smoothstep(-1.2,-.1,vW.y);
      wet=max(wet,uWet*.75); sand*=mix(vec3(1.),vec3(.47,.43,.40),wet);
      float g=smoothstep(17.,27.,inl+(n1.r-.5)*16.+(n2.r-.5)*7.);
      vec3 grass=grassCol(vW.xz)*(.55+.9*n3.r); grass=mix(grass,vec3(.17,.115,.065)*(.6+.8*n3.g),smoothstep(.60,.74,n2.g*.6+n3.r*.4)*.55*exp(-dist*.012));
      float mud=smoothstep(22.,13.,distance(vW.xz,vec2(${LAGOON.x.toFixed(2)},${LAGOON.z.toFixed(2)}))+(n2.r-.5)*7.)*smoothstep(.34,.05,vW.y); sand=mix(sand,vec3(.23,.175,.115)*(.6+.8*n3.g),mud*.78); // silt between the mangrove roots
      vec3 col=mix(sand,grass,smoothstep(.15,.75,g+(n3.r-.5)*.5));
      vec4 hx=texture2D(uHeight,vW.xz/${SIZE}.+.5); float ny=normalize(vNormal*mat3(viewMatrix)).y; /* round the waterfall: leaf litter, moss, wet stone */
      vec3 litter=mix(vec3(.16,.12,.07),vec3(.30,.27,.12),n3.g)*(.7+.6*n2.r); col=mix(col,mix(col*vec3(.62,.78,.5),litter,smoothstep(.45,.7,n2.g*.6+n3.r*.4)*.6),hx.a);
      vec3 stone=mix(vec3(.30,.28,.24),vec3(.52,.47,.38),n4.r)*(.55+.7*n3.g); stone=mix(stone,vec3(.16,.24,.09),smoothstep(.55,.75,n2.b)*.6); stone*=mix(1.,.55,smoothstep(.15,.6,hx.b));
      col=mix(col,stone,smoothstep(.1,.5,hx.b)); col=mix(col,mix(vec3(.16,.15,.13),vec3(.09,.14,.05),smoothstep(.35,.65,n2.g))*(.6+.6*n3.r),smoothstep(.75,.5,ny)*hx.a);
      float reef=smoothstep(.985,.90,normalize(vNormal*mat3(viewMatrix)).y)*step(vW.y,-1.);
      col=mix(col,(vec3(.42,.31,.24)+vec3(.30,.02,.16)*smoothstep(.5,.7,n2.r))*(.35+1.1*n2.g*(.6+.8*n3.r)),reef);
      col*=mix(1.,.72,smoothstep(-.5,-3.,vW.y)); col=mix(col,vec3(.50,.42,.28),smoothstep(.55,.72,n1.g*.6+n2.r*.4)*smoothstep(-2.,-3.5,vW.y)*.6);
      if(vW.y<${FALLS.pl.toFixed(2)}&&length(vW.xz-vec2(${FALLS.x.toFixed(2)},${FALLS.z.toFixed(2)}))<8.){ float dp=${FALLS.pl.toFixed(2)}-vW.y; col*=exp(-dp*vec3(.42,.16,.2))*(.85+caustic(vW.xz*1.3)*.9*uDay*exp(-dp*.25)); }
      col*=mix(vec3(1.),vec3(.30,.16,.34),smoothstep(-13.,-27.,vW.y)); // little light reaches the bottom of the blue hole
      diffuseColor.rgb=col;
      if(uUnder<.5&&wet>.01&&vW.y>-.1){ // a film of water mirrors the sky
        vec3 v=normalize(cameraPosition-vW); float F=.02+.98*pow(1.-max(v.y,0.),5.); vec3 r=reflect(-v,normalize(vec3((n2.b-.5)*.10,1.,(n2.a-.5)*.10)));
        totalEmissiveRadiance+=skyColor(normalize(vec3(r.x,abs(r.y),r.z)),0.)*F*wet*wet*(1.-g)*.85; }`,
    rough: `roughnessFactor=mix(1.,.34,wet);`,
    normal: `
      vec2 rp=((n3.ba-.5)*.42*near+(n4.ba-.5)*.5*exp(-dist*.3))*(1.-wet*.8)+(n2.ba-.5)*mix(.34,.75,smoothstep(.5,1.1,vW.y))*(1.-wet*.7)*(1.-g*.7)+(texture2D(uNoise,vW.xz*.71+.3).ba-.5)*.5*exp(-dist*.05)*(1.-wet)*(1.-g); // trodden, dimpled dry sand
      rp+=vec2(.8,.35)*cos(dot(vW.xz,vec2(17.,7.))+3.*sin(vW.x*.37+1.6*sin(vW.z*.29))+2.*sin(vW.z*.83-vW.x*.52))*.10*exp(-dist*.09)*smoothstep(.45,.62,n1.g)*(1.-wet)*(1.-g)*smoothstep(.5,.9,vW.y); // wind ripples
      float under=smoothstep(-.4,-1.4,vW.y)*(1.-reef);
      rp+=vec2(.45,.9)*cos(vW.x*2.2+vW.z*4.6+2.4*sin(vW.x*.31+1.7*sin(vW.z*.23))+1.5*sin(vW.z*.57-vW.x*.41))*.22*under*exp(-dist*.045);
      normal=normalize(normal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz);`,
  });
  const all = new THREE.Group(); for (const g of tiles) { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; all.add(m); } return all;
}

// ---- Palms ----
function palmVariant(k, low) {
  reseed(400 + k);
  const H = 6.2 + k * 1.5, lean = [1.9, 1.1, 3.1][k], pt = (v) => V3(lean * v * v, H * v - .15, .25 * Math.sin(v * 4 + k));
  const M = new Mesher(), seg = low ? 6 : 22, rs = low ? 5 : 8;
  const ring = (v, j, bulge) => {
    const r = (lerp(.23, .12, v) + .16 * Math.exp(-v * 14)) * bulge, a = j / rs * 6.2832, p = pt(v);
    return V3(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
  };
  for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) {
    const v0 = i / seg, v1 = (i + 1) / seg, a = (j + .5) / rs * 6.2832;
    M.quad(ring(v0, j, 1.1), ring(v1, j, .95), ring(v1, j + 1, .95), ring(v0, j + 1, 1.1),
      ['#7f7468', '#a89d8f', '#a89d8f', '#7f7468'], [v0 * v0 * .12, v1 * v1 * .12, v1 * v1 * .12, v0 * v0 * .12], [j, j, j + 1, j + 1].map((q) => V3(Math.cos(q / rs * 6.2832), .1, Math.sin(q / rs * 6.2832))));
  }
  const top = pt(1), fr = 19;
  for (let f = 0; f < fr; f++) {
    const dead = f >= 16, az = f * 2.39996 + rnd(-.2, .2), up = dead ? -.5 : lerp(1.9, .15, f / 16) + rnd(-.15, .15), L = dead ? 2.2 : rnd(3.3, 4.1), droop = dead ? 1.7 : rnd(2.1, 2.9);
    const dir = V3(Math.cos(az), 0, Math.sin(az)), side = V3(-dir.z, 0, dir.x);
    const sp = (u) => top.clone().addScaledVector(dir, L * u * (1 - .18 * u * u) * (1 - up * .09)).add(V3(0, up * u * 1.15 - droop * u * u, 0));
    const base = dead ? '#8a6a3d' : pick(['#3f7a2b', '#4c8a30', '#37702c']), tip = dead ? '#a98652' : '#93b54a';
    const sw = (u) => .12 + u * u * .34;
    for (let i = 0; i < 9; i++) { // spine
      const u = i / 9, v = (i + 1) / 9, w = .035 * (1 - u) + .008, a = sp(u), b = sp(v);
      M.quad(a.clone().addScaledVector(side, -w), b.clone().addScaledVector(side, -w), b.clone().addScaledVector(side, w), a.clone().addScaledVector(side, w), dead ? '#8a6a3d' : '#a8a653', [sw(u), sw(v), sw(v), sw(u)], V3(0, 1, 0));
    }
    const nl = low ? 11 : 27, wd = low ? .075 : .03;
    for (let i = low ? 1 : 2; i < nl; i++) for (const q of [-1, 1]) {
      const u = i / nl, len = (.95 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .86 + .1)), .7) + .12) * (dead ? .6 : 1), a = sp(u), b = sp(Math.min(1, u + wd));
      const t = a.clone().addScaledVector(side, q * len * .86).addScaledVector(dir, len * .5).add(V3(0, -len * (.32 + .3 * u), 0));
      const n = V3(0, .9, 0).addScaledVector(side, q * .35).addScaledVector(dir, .3).normalize();
      const mid = a.clone().lerp(t, .5).addScaledVector(dir, wd * 1.5).add(V3(0, .05, 0));
      M.tri(a, b, mid, [base, base, base], [sw(u), sw(u), sw(u) + .02], n);
      M.tri(a, mid, t, [base, base, tip], [sw(u), sw(u) + .02, sw(u) + .06], n);
    }
  }
  const nut = new THREE.SphereGeometry(.14, 8, 6);
  if (!low) for (let i = 0; i < 5; i++) M.add(nut, { pos: [top.x + Math.cos(i * 1.3) * .22, top.y - .2, top.z + Math.sin(i * 1.3) * .22], color: i % 2 ? '#5a3f26' : '#6f7a35', sway: .12 });
  return { geo: M.build(), pt };
}

// Places that should stay open: beach, camp, jetty, hut, spring and its view, turtle nest
const CLEAR = [[...at(A0, -10), 6], [...at(A0 + .07, -13), 6], [...at(A0 + .22, 0), 6], [HUT.x, HUT.z, 6.5], [...at(HUT.a, -5), 5], [SPRING.x, SPRING.z, 6.5], [...at(SPRING.a, -24), 5], [...at(SPRING.a, -16), 5], [...at(A0 - .5, -7), 4], [...at(A0 + 3.1, -8), 4.5], [...at(A0 + 1.85, -2), 7],
  [SLIDE.x, SLIDE.z, 8.5], ...SLIDE.run.map(([x, z]) => [...SLIDE.w(x, z), 3.5]), ...FALLS.clear]; // the slide tower and the ground under its flume
export const crowded = (x, z, pad = 0) => CLEAR.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + pad);
function plants(scene) {
  const LEAF = `float leaf=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r); vec4 lk=texture2D(uNoise,vec2(vL.x+vL.z,vL.y*2.4)*1.3);
    diffuseColor.rgb*=mix(vec3(.66,.67,.70)*(.50+.6*lk.r+.5*lk.g),vec3(.74,.74,.58)*(.75+.5*texture2D(uNoise,vL.xz*.8+vW.xz*.05).r),leaf); totalEmissiveRadiance+=leaf*through(diffuseColor.rgb*vec3(1.1,1.15,.6),vW); { vec3 v=normalize(cameraPosition-vW), h=normalize(v+uSun); totalEmissiveRadiance+=leaf*uLight*uDay*.045*pow(max(h.y,0.),18.); }`;
  const leafMat = patch(std({ side: THREE.DoubleSide }), { vert: SWAY, key: 'leaf', frag: LEAF });
  // Plants that only draw nearby shrink into the ground over their last stretch, so there is no line where they start
  const fadeLeaf = (key, far) => patch(std({ side: THREE.DoubleSide }), { vert: SWAY + `{ transformed*=smoothstep(${far.toFixed(1)},${(far * .72).toFixed(1)},distance(cameraPosition.xz,org.xz)); }`, key, frag: LEAF });
  const V = [0, 1, 2].map((k) => palmVariant(k)), lists = [[], [], []], taken = [];
  spots.palms = [];
  const put = (x, z, k, ry, s) => { if (spots.palms.length === 31 || spots.palms.length === 65) s *= .7; // two young ones, so the slides of the Sky River pass over them
    lists[k].push({ p: [x, ground(x, z), z], ry, s, rx: rnd(-.05, .05) }); taken.push([x, z]);
    spots.palms.push({ x, z, g: ground(x, z), s, lx: [1.9, 1.1, 3.1][k] * s * Math.cos(ry), lz: -[1.9, 1.1, 3.1][k] * s * Math.sin(ry), h: (6.05 + k * 1.5) * s }); // where each trunk stands and where its crown hangs
    solid('c', { x, z, r: .32 * s, y1: 99 });
  };
  // Hand-placed: two for the hammock, a few on the islet
  const h1 = at(A0 - .17, -13), h2 = at(A0 - .215, -14.2);
  put(...h1, 1, 2.2, 1); put(...h2, 1, .4, 1.05);
  spots.hammock = [h1, h2];
  put(...at(A0 + .13, -17), 0, 1.1, 1);
  for (const [a, r, k] of [[2.6, 13, 0], [3.3, 14.5, 2], [5.6, 13.5, 0], [.3, 14, 2]]) put(ISLE.x + Math.cos(a) * r, ISLE.z + Math.sin(a) * r, k, -a, rnd(.85, 1.05));
  for (let i = 0, n = 0; i < 4000 && n < 150; i++) {
    const a = rnd(Math.PI * 2), s = n < 65 ? -rnd(9, 24) : -rnd(22, 80), [x, z] = at(a, s);
    if (Math.hypot(x, z) < 15 || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3.4) || crowded(x, z, 1)) continue;
    // Beach palms lean out to sea; the trunk bends along local +x
    put(x, z, s > -24 ? pick([0, 2, 2]) : pick([0, 1, 1]), s > -24 ? -a + rnd(-.6, .6) : rnd(6.28), rnd(.8, 1.2)); n++;
  }
  V.forEach((v, k) => { scene.add(scatter(v.geo, leafMat, lists[k], { cell: 20, far: 42 }), scatter(palmVariant(k, true).geo, leafMat, lists[k], { cell: 20, near: 42 })); });

  // Broad-leaf bushes
  const bush = (cols, n, L, flower) => {
    const M = new Mesher();
    for (let i = 0; i < n; i++) {
      const az = i * 2.4, el = lerp(1.25, .25, i / n), l = L * rnd(.8, 1.2), d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), s = V3(-Math.sin(az), 0, Math.cos(az));
      const P = (u, w) => d.clone().multiplyScalar(l * u).addScaledVector(s, w).add(V3(0, -.55 * l * u * u, 0)), nn = V3(d.x * .4, 1, d.z * .4).normalize(), c = pick(cols);
      const w = [.02, .13 * L, .1 * L, 0];
      for (let j = 0; j < 3; j++) { const u = j / 3, v = (j + 1) / 3; const lift = (p, k) => p.add(V3(0, k * .42, 0)), rib = '#7fa653', side = (q) => nn.clone().addScaledVector(s, -q * .55).normalize(); for (const q of [-1, 1]) M.quad(P(u, 0), P(v, 0), lift(P(v, q * w[j + 1]), w[j + 1]), lift(P(u, q * w[j]), w[j]), [rib, rib, c, c], [u * .06, v * .06, v * .06, u * .06], side(q)); } // two halves, folded along the rib
      if (flower && i % 4 === 0) { // cupped blossoms on a short stalk, each leaning its own way
        const base = P(.62, 0), up = V3(d.x * .55 + rnd(-.2, .2), 1, d.z * .55 + rnd(-.2, .2)).normalize(), e = V3(1, 0, 0).cross(up).normalize(), f = up.clone().cross(e), o = base.clone().addScaledVector(up, .17);
        const at3 = (a, r, h) => o.clone().addScaledVector(e, Math.cos(a) * r).addScaledVector(f, Math.sin(a) * r).addScaledVector(up, h);
        tube(M, [base, o], [.009, .007], ['#4f7f3a', '#5f8f45'], [.03, .05], 4); tube(M, [o, at3(0, 0, .075)], [.012, .005], ['#ffc94a', '#ffe79a'], [.05, .05], 5);
        for (let q = 0; q < 5; q++) { const a = q * 1.2566, n = (k) => up.clone().multiplyScalar(.9).addScaledVector(e, Math.cos(a + k) * -.45).addScaledVector(f, Math.sin(a + k) * -.45).normalize(), m = at3(a, .062, .030), t = at3(a, .118, .034), l = at3(a - .56, .085, .052), r = at3(a + .56, .085, .052), w = [.05, .05, .05];
          M.tri(o, m, l, ['#ffcf6a', flower, flower], w, n(-.5)); M.tri(o, r, m, ['#ffcf6a', flower, flower], w, n(.5)); M.tri(l, m, t, flower, w, n(-.3)); M.tri(m, r, t, flower, w, n(.3)); }
      }
    }
    return M.build();
  };
  const kinds = [bush(['#2f6b2a', '#3d7c30', '#4a8a38'], 30, 1.1), bush(['#28602c', '#356f33'], 34, 1, '#ff4f79'), bush(['#5b8f3a', '#6f9f45'], 26, 1.4), bush(['#28602c', '#3a7434'], 34, .9, '#fff3e0')];
  const L = kinds.map(() => []);
  for (let i = 0; i < 3000 && L.flat().length < 620; i++) {
    const [x, z] = at(rnd(6.283), -rnd(17, 82)), n = fbm(x * .06 + 3, z * .06, 3);
    if (Math.hypot(x, z) < 9 || n < .47 || crowded(x, z)) continue;
    const e = { p: [x, ground(x, z) - .05, z], ry: rnd(6.28), s: rnd(.6, 1.35) }, k = Math.floor(rnd(4)); if (Math.hypot(x - GROVE.x, z - GROVE.z) > 9.5 && !RUN.near(x, z, 1.3)) L[k].push(e); else L[k].push({ ...e, s: .001 }); // the grove has its own plants
  }
  const bushMat = fadeLeaf('bush', 120); kinds.forEach((g, i) => scene.add(scatter(g, bushMat, L[i], { far: 122, cell: 24 })));

  // Beach grass
  const G = new Mesher();
  for (let i = 0; i < 16; i++) {
    const a = rnd(6.28), r = rnd(.16), h = rnd(.35, .75), o = V3(Math.cos(a) * r, -.03, Math.sin(a) * r), s = V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.012), t = o.clone().add(V3(Math.cos(a) * h * .5, h, Math.sin(a) * h * .5));
    G.tri(o.clone().sub(s), o.clone().add(s), t, ['#5f7a35', '#5f7a35', '#c3c67c'], [0, 0, .12], V3(0, 1, 0));
  }
  const gl = [];
  for (let i = 0; i < 9000 && gl.length < 2600; i++) {
    const [x, z] = at(rnd(6.283), -rnd(13, 70)); if (fbm(x * .12, z * .12, 3) < .48 || crowded(x, z, -1)) continue;
    gl.push({ p: [x, ground(x, z), z], ry: rnd(6.28), s: rnd(.7, 1.4) * (RUN.near(x, z, .3) ? .001 : 1) });
  }
  for (let i = 0; i < 260; i++) { const a = rnd(6.283), r = 2 + Math.sqrt(rnd()) * 11, x = ISLE.x + Math.cos(a) * r, z = ISLE.z + Math.sin(a) * r; gl.push({ p: [x, ground(x, z), z], ry: rnd(6.28), s: rnd(.6, 1.2) }); }
  scene.add(scatter(G.build(), fadeLeaf('tuft', 85), gl, { cast: false, far: 87, cell: 20 }));
  return { V };
}

function rocks(scene) {
  const mat = patch(new THREE.MeshLambertMaterial(), {
    key: 'rock', bump: [.35, 1.5], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k1=tri(vW,rn,.21), k2=tri(vW,rn,1.1);
    float crack=smoothstep(.0,.05,abs(k1.g-.5)); diffuseColor.rgb*=(.42+.75*k1.r)*(.62+.7*k2.g)*(.72+.28*crack); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.42,.30),smoothstep(.60,.72,k2.r)*smoothstep(.5,.8,k1.g)*.5);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.055,.03)*(.6+k2.r),smoothstep(.45,-.05,vW.y+(k1.r-.5)*.5)*.8);` });
  [0, 1].forEach((k) => {
    const list = [];
    for (let i = 0; i < 55; i++) {
      const cl = i % 11, a = cl * .571 + k * .3 + .25 + rnd(-.07, .07), s = rnd(-9, 14), [x, z] = at(a, s);
      if (Math.abs(a - A0) < .36 || crowded(x, z, 2) || Math.abs(a - ISLE.a) < .09) continue;
      const r = rnd(.4, 2.1), ry = rnd(6.28), s3 = [r * rnd(.8, 1.3), r * rnd(.6, 1), r], y = ground(x, z) + r * .15;
      solid('e', { x, y, z, a: s3[0], b: s3[1], c: s3[2], ry });
      list.push({ p: [x, y, z], ry, rz: rnd(-.3, .3), s: s3, c: pick(['#8d867c', '#7c776f', '#a0968a']) });
    }
    scene.add(scatter(lumpy(5, .38, 1.5, k * 9), mat, list));
  });
}

// ---- Things people left behind ----
export const jetty = { y: 1.15, half: 1.25 };
function builtThings(scene) {
  const M = new Mesher(), wood = ['#a58a68', '#94795a', '#b39a78', '#8b7356'], box = new THREE.BoxGeometry(1, 1, 1);
  const a = A0 + .22, p0 = at(a, -9), p1 = at(a, 44), dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, yaw = Math.atan2(ux, uz);
  Object.assign(jetty, { x: p0[0], z: p0[1], ux, uz, len });
  for (let d = 0; d < len; d += .3) M.add(box, { pos: [p0[0] + ux * d, jetty.y - .05 + rnd(-.012, .012), p0[1] + uz * d], rot: [0, yaw + rnd(-.012, .012), 0], scale: [2.5 + rnd(-.08, .08), .07, .265], color: pick(wood) });
  const cyl = new THREE.CylinderGeometry(.11, .12, 1, 8);
  for (let d = 2; d <= len; d += 5.2) for (const q of [-1, 1]) {
    const x = p0[0] + ux * d + uz * q * 1.22, z = p0[1] + uz * d - ux * q * 1.22, g = ground(x, z) - .5, t = jetty.y + (d > 12 ? .75 : .1);
    M.add(cyl, { pos: [x, (g + t) / 2, z], scale: [1, t - g, 1], color: '#7b664d' }); solid('c', { x, z, r: .13, y0: g, y1: t, step: 0 });
  }
  for (const q of [-.85, .85]) M.add(box, { pos: [p0[0] + ux * len / 2 + uz * q, jetty.y - .18, p0[1] + uz * len / 2 - ux * q], rot: [0, yaw, 0], scale: [.12, .18, len], color: '#7b664d' });

  solid('b', { x: p0[0] + ux * len / 2, z: p0[1] + uz * len / 2, hx: 1.25, hz: len / 2 + .1, y0: jetty.y - .25, y1: jetty.y, ry: yaw, step: .75 });
  // Ladder, so a swimmer can climb out
  for (const q of [-.3, .3]) M.add(box, { pos: [p1[0] + ux * .12 + uz * q, .35, p1[1] + uz * .12 - ux * q], rot: [0, yaw, 0], scale: [.07, 3.2, .07], color: '#b39a78' });
  for (let i = 0; i < 9; i++) M.add(box, { pos: [p1[0] + ux * .12, -1.1 + i * .3, p1[1] + uz * .12], rot: [0, yaw, 0], scale: [.6, .05, .07], color: '#a58a68' });
  Object.assign(jetty, { ex: p1[0], ez: p1[1] });

  // Lookout bench on the hilltop
  const by = ground(0, 3);
  M.add(box, { pos: [0, by + .45, 3], scale: [2, .08, .45], color: '#a58a68' });
  M.add(box, { pos: [0, by + .85, 2.76], rot: [-.15, 0, 0], scale: [2, .3, .06], color: '#b39a78' });
  solid('b', { x: 0, z: 2.95, hx: 1, hz: .27, y0: by - 1, y1: by + .5, step: .3 }); spots.bench = V3(0, by + 1.25, 2.95);
  for (const q of [-.8, .8]) {
    const g = Math.min(ground(q, 2.82), ground(q, 3.18)) - .2, top = by + .41; // legs reach into the slope beneath them
    M.add(box, { pos: [q, (g + top) / 2, 3], scale: [.1, top - g, .4], color: '#7b664d' });
    M.add(box, { pos: [q, by + .75, 2.715], rot: [-.15, 0, 0], scale: [.08, .62, .07], color: '#7b664d' }); // back posts carry the backrest
  }

  // Camp: log seats and a ring of stones
  const c = at(A0 + .1, -9.5), cy = ground(...c); spots.fire = V3(c[0], cy, c[1]);
  const stone = lumpy(2, .3, 1.3);
  for (let i = 0; i < 11; i++) { const t = i / 11 * 6.283; M.add(stone, { pos: [c[0] + Math.cos(t) * .6, cy + .06, c[1] + Math.sin(t) * .6], rot: [i, i, 0], scale: .14, color: '#7d766d' }); }
  const log = new THREE.CylinderGeometry(.5, .5, 1, 10);
  for (let i = 0; i < 5; i++) M.add(log, { pos: [c[0], cy + .16, c[1]], rot: [1.15, i * 1.257, 0, 'YXZ'], scale: [.13, .85, .13], color: '#4b3a2b' });
  solid('c', { x: c[0], z: c[1], r: .75, y1: cy + .5, step: 0 });
  for (const t of [.5, 2.5, 4.4]) { const x = c[0] + Math.cos(t) * 2.1, z = c[1] + Math.sin(t) * 2.1; solid('b', { x, z, hx: .25, hz: .8, y1: ground(x, z) + .45, ry: -t, step: .3 }); spots.log = V3(x, ground(x, z) + 1.15, z); M.add(log, { pos: [x, ground(x, z) + .2, z], rot: [Math.PI / 2, 0, t], scale: [.5, 1.6, .5], color: '#8a7357' }); }

  // Hammock
  const [h1, h2] = spots.hammock, y1 = ground(...h1) + 1.75, y2 = ground(...h2) + 1.75;
  const hp = (u, w) => {
    const sag = 4 * u * (1 - u), wd = Math.pow(Math.sin(Math.PI * clampU(u)), .6) * .55, dx = h2[0] - h1[0], dz = h2[1] - h1[1], l = Math.hypot(dx, dz);
    return V3(lerp(h1[0], h2[0], u) - dz / l * w * wd, lerp(y1, y2, u) - sag * .95 + w * w * wd * .5, lerp(h1[1], h2[1], u) + dx / l * w * wd);
  };
  const clampU = (u) => Math.min(1, Math.max(0, (u - .13) / .74));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) {
    const u = i / 24, v = (i + 1) / 24, w = j / 4 - 1, x = w + .25, c = ['#f4ead8', '#e8674f', '#f4ead8', '#2a9d9a', '#2a9d9a', '#f4ead8', '#e8674f', '#f4ead8'][j];
    M.quad(hp(u, w), hp(v, w), hp(v, x), hp(u, x), c, [0, 0, 0, 0], V3(0, 1, 0));
  }
  const m = hp(.5, 0); spots.lie = V3(m.x, m.y + .72, m.z);

  // Rowing boat pulled up on the sand
  const bt = at(A0 - .33, -4), hull = hullMesh('#f3ece0', '#2f8f9b'); hull.position.set(bt[0], ground(...bt) + .12, bt[1]); hull.rotation.set(.0, 1.05, .16, 'YXZ'); hull.scale.setScalar(1);
  hull.traverse((o) => { o.castShadow = o.receiveShadow = true; }); scene.add(hull); spots.boat = hull.position; solid('e', { x: bt[0], y: ground(...bt) + .35, z: bt[1], a: 2.1, b: .6, c: .8, ry: 1.05, step: .2 });

  const mesh = new THREE.Mesh(M.build(), patch(std({ side: THREE.DoubleSide }), { key: 'wood', bump: [.9, .5], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 k1=tri(vW,rn,.6),k2=tri(vW,rn,3.1); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35))),.35)*(.45+.6*k1.r+.45*k2.g); diffuseColor.rgb*=1.-.55*smoothstep(.35,-.1,vW.y+(k1.g-.5)*.4);` }));
  mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
}

export function hullMesh(cIn, cOut, broken = false) {
  const M = new Mesher(), L = 2.1, S = 18, R = 10, planks = [];
  const P = (i, j, k = 1) => { const u = i / S * 2 - 1, t = j / R * Math.PI, w = .72 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), .6) * k + .01, y = .62 + .22 * u * u; return V3(u * L, y - Math.sin(t) * (y - .08 * u * u) * k, Math.cos(t) * w); };
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
    if (broken && (vn(i, j) > .72 || (i > 12 && j < 4))) continue;
    planks.push(P(i + .5, j + .5)); const c = j === 0 || j === R - 1 ? '#7a5638' : cOut;
    M.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), c); M.quad(P(i, j, .95), P(i + 1, j, .95), P(i + 1, j + 1, .95), P(i, j + 1, .95), cIn);
  }
  const b = new THREE.BoxGeometry(1, 1, 1);
  for (const x of [-.8, .1, .9]) M.add(b, { pos: [x, .45, 0], scale: [.24, .04, 1.2], color: '#a07b52', rot: [0, 0, broken ? .2 * x : 0] });
  if (broken) for (let i = 2; i < S - 1; i += 2) for (let j = 0; j < R; j++) { const a = P(i, j, .97), c = P(i, j + 1, .97), m = a.clone().add(c).multiplyScalar(.5); M.add(b, { pos: [m.x, m.y, m.z], rot: [Math.atan2(-(c.y - a.y), c.z - a.z), 0, 0], scale: [.07, .06, a.distanceTo(c)], color: '#4a3b2c' }); }
  const m = new THREE.Mesh(M.build(), patch(std({ side: THREE.DoubleSide }), { key: 'hull' })); m.userData.planks = planks; return m;
}
const vn = (i, j) => { const s = Math.sin(i * 12.9 + j * 78.2) * 43758.5; return s - Math.floor(s); };

function fire(scene) {
  const g = new THREE.PlaneGeometry(1.1, 1.5).translate(0, .75, 0), mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); gl_Position=projectionMatrix*viewMatrix*vec4(o.xyz+r*position.x+vec3(0.,position.y,0.),1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform sampler2D uNoise; void main(){ vec2 p=vec2(vUv.x-.5,vUv.y); float n=texture2D(uNoise,vec2(p.x*.5,p.y*.35-uTime*.42)).g;
      p.x+=(n-.5)*.5*p.y; float f=1.-length(vec2(p.x*(2.6+p.y*3.),(p.y-.22)*1.35)); f=smoothstep(.1,.9,f+(n-.5)*.9*vUv.y); f*=smoothstep(0.,.08,vUv.y);
      gl_FragColor=vec4(mix(vec3(1.6,.28,.04),vec3(2.6,1.5,.45),f)*f*1.5,1.); }` });
  const m = new THREE.Mesh(g, mat); m.position.copy(spots.fire); m.frustumCulled = false; scene.add(m);
  const l = new THREE.PointLight('#ff8a3c', 0, 22, 1.7); l.position.copy(spots.fire).y += .9; scene.add(l);
  return { m, l };
}

// A green glass bottle with a rolled letter and a cork
export function bottleMesh() {
  const bottle = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.1, 0], [.11, .03], [.11, .3], [.04, .4], [.035, .5], [.045, .51]].map((p) => new THREE.Vector2(...p)), 16), new THREE.MeshStandardMaterial({ color: '#7fd0b0', transparent: true, opacity: .45, roughness: .08, side: THREE.DoubleSide }));
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .24, 10), new THREE.MeshLambertMaterial({ color: '#f3e3bd' })); paper.position.y = .17;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(.036, .03, .08, 8), new THREE.MeshLambertMaterial({ color: '#a4774a' })); cork.position.y = .52;
  bottle.add(glass, paper, cork); return bottle;
}
function treasuresOnSand(scene) {
  // Shells, starfish and a message in a bottle along the tide line
  const mat = patch(std({ side: THREE.DoubleSide }), { key: 'shell' });
  const mk = (n, s0, s1, a0, a1) => Array.from({ length: n }, () => { const [x, z] = at(rnd(6.283), rnd(a0, a1)); return { p: [x, ground(x, z) + .005, z], ry: rnd(6.28), s: rnd(s0, s1), c: pick(['#ffffff', '#ffe9dc', '#f3dccf']) }; });
  scene.add(scatter(turbanGeo(), mat, mk(60, .06, .11, -7, 3), { far: 30 }), scatter(scallopGeo(), mat, mk(170, .06, .12, -8, 4), { far: 30 }));
  const st = mk(26, .13, .2, -4, 5), sb = mk(40, .16, .3, 25, 110); scene.add(scatter(starGeo(), mat, [...st, ...sb], { far: 40 }));
  spots.star = st.map((e) => e.p);
  const [bx, bz] = at(A0 + .62, -3), bottle = bottleMesh();
  bottle.position.set(bx, ground(bx, bz) + .08, bz); bottle.rotation.set(0, .7, 1.35); scene.add(bottle); spots.bottle = bottle.position;
}

// ---- Crabs and gulls ----
function crabs(scene) {
  const n = 16, list = Array.from({ length: n }, () => { const [x, z] = at(rnd(6.283), rnd(-9, -1)); return { x, z, tx: x, tz: z, wait: rnd(6), ry: rnd(6.28), v: 0 }; });
  const [cx, cz] = at(A0 - .08, -4); Object.assign(list[0], { x: cx, z: cz, tx: cx, tz: cz });
  const mesh = new THREE.InstancedMesh(crabGeo(), patch(std(), { key: 'crab', bump: [.6, .5, 1] }), n); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const o = new THREE.Object3D();
  return { list, update(dt, t, pl) {
    list.forEach((c, i) => {
      const dx = c.x - pl.x, dz = c.z - pl.z, d = Math.hypot(dx, dz), s = shore(c.x, c.z);
      if (d < 3.2) { c.tx = c.x + dx / d * 3 - dz / d * 2; c.tz = c.z + dz / d * 3 + dx / d * 2; c.fast = 2.6; }
      else if ((c.wait -= dt) < 0) { c.wait = rnd(3, 9); c.tx = c.x + rnd(-2, 2); c.tz = c.z + rnd(-2, 2); c.fast = .5; }
      if (s > .5 || s < -11) { const [hx, hz] = at(Math.atan2(c.z, c.x), -5); c.tx = hx; c.tz = hz; }
      const gx = c.tx - c.x, gz = c.tz - c.z, g = Math.hypot(gx, gz);
      if (g > .08) { const v = Math.min(g, c.fast * dt); c.x += gx / g * v; c.z += gz / g * v; const want = Math.atan2(-gz, gx); c.ry += Math.atan2(Math.sin(want - c.ry), Math.cos(want - c.ry)) * Math.min(1, dt * 8); }
      skirt(c, .22);
      o.position.set(c.x, ground(c.x, c.z) + (g > .08 ? Math.abs(Math.sin(t * 22 + i)) * .012 : 0), c.z); o.rotation.set(0, c.ry, g > .08 ? Math.sin(t * 26 + i) * .05 : 0); o.scale.setScalar(1 + (i % 3) * .2); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  } };
}
function gulls(scene) {
  const M = new Mesher(), W = '#fbfbf8', G = '#aab4bd', K = '#33373b';
  M.add(new THREE.SphereGeometry(1, 10, 8), { scale: [.3, .085, .085], color: W }); M.add(new THREE.ConeGeometry(.025, .1, 6), { pos: [.34, 0, 0], rot: [0, 0, -1.57], color: '#f0a63a' });
  M.tri(V3(-.22, .02, 0), V3(-.45, .02, -.1), V3(-.45, .02, .1), W, [0, 0, 0], V3(0, 1, 0));
  for (const q of [-1, 1]) wing(M, [{ z: 0, f: .13, b: -.12, y: .03, h: .035, s: 0, c: G }, { z: .2, f: .17, b: -.10, y: .045, h: .03, s: .07, c: G }, { z: .42, f: .17, b: -.08, y: .05, h: .022, s: .2, c: G }, { z: .7, f: .06, b: -.13, y: .045, h: .014, s: .52, c: G }, { z: .88, f: -.05, b: -.18, y: .04, h: .008, s: .8, c: K }, { z: 1.0, f: -.16, b: -.21, y: .04, h: .003, s: 1, c: K }], q);
  const n = 11, mesh = new THREE.InstancedMesh(M.build(), patch(std({ side: THREE.DoubleSide }), { key: 'gull', vert: `float fl=sin(uTime*5.+ph*3.)*(.35+.65*smoothstep(-.1,.7,sin(uTime*.35+ph))); transformed.y+=aSway*fl*.34;` }), n); mesh.frustumCulled = false; scene.add(mesh);
  const B = Array.from({ length: n }, () => ({ r: rnd(18, 55), h: rnd(9, 22), w: rnd(.07, .16) * pick([-1, 1]), p: rnd(6.28), a: A0 + rnd(-.8, .8), s: rnd(-5, 60) })), o = new THREE.Object3D(); o.rotation.order = 'YZX';
  return { update(t) { B.forEach((b, i) => { const [cx, cz] = at(b.a, b.s), a = b.p + t * b.w, sg = Math.sign(b.w); o.position.set(cx + Math.cos(a) * b.r, b.h + Math.sin(t * .4 + i) * 1.4, cz + Math.sin(a) * b.r); o.rotation.set(-sg * .32, -a - sg * Math.PI / 2, 0); o.scale.setScalar(1.25); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; mesh.visible = U.uUnder.value < .5; } };
}

function distantIslands(scene) {
  const mat = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { key: 'far', bump: [.018, 2.2], frag: `vec3 rn=normalize(vNormal*mat3(viewMatrix)); vec4 f1=texture2D(uNoise,vW.xz*.006),f2=texture2D(uNoise,vW.xz*.031); diffuseColor.rgb=mix(vec3(.035,.075,.025),vec3(.10,.15,.05),f2.r*.7+f1.g*.4)*(.55+.8*f2.g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.23,.19)*(.5+f2.r),smoothstep(.80,.62,rn.y+(f1.r-.5)*.3)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.52,.36),smoothstep(4.,1.,vW.y));` });
  for (const [a, d, w, h] of [[A0 - .75, 1250, 260, 75], [A0 - .57, 1500, 150, 45], [A0 + .95, 1400, 330, 95], [A0 + 2.6, 1300, 300, 60]]) {
    const g = new THREE.PlaneGeometry(2, 2, 120, 90).rotateX(-Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); P.setY(i, sm(1, .1, r) * (.3 + Math.pow(fbm(x * 3.1 + a * 9, z * 3.1, 6), 1.5) * 1.7) - .04); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.scale.set(w, h, w * .6); m.rotation.y = -a + Math.PI / 2; scene.add(m);
  }
}

// ---- Footprints, washed out by the tide ----
function footprints(scene) {
  const n = 160, c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d');
  x.filter = 'blur(2px)'; x.fillStyle = '#000'; x.beginPath(); x.ellipse(16, 24, 8, 13, 0, 0, 7); x.ellipse(15, 48, 6.5, 8, 0, 0, 7); x.fill();
  [[8, 8, 2.2], [13, 6, 2.4], [18, 6, 2.6], [24, 8, 3.4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .29).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a2a18', map: new THREE.CanvasTexture(c), transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), n);
  m.frustumCulled = false; scene.add(m); const o = new THREE.Object3D(), P = Array(n).fill(null); let k = 0;
  const hide = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, hide);
  return {
    step(px, pz, yaw, left) {
      const q = left ? -.11 : .11, fx = px + Math.cos(yaw) * q, fz = pz - Math.sin(yaw) * q, e = .15; if (shore(fx, fz) < -21) return;
      const up = V3(ground(fx - e, fz) - ground(fx + e, fz), 2 * e, ground(fx, fz - e) - ground(fx, fz + e)).normalize();
      o.position.set(fx, ground(fx, fz) + .012, fz); o.quaternion.setFromUnitVectors(V3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw)); o.scale.set(left ? -1 : 1, 1, 1); o.updateMatrix(); // mirrored foot
      m.setMatrixAt(k, o.matrix); P[k] = [fx, fz]; k = (k + 1) % n; m.instanceMatrix.needsUpdate = true;
    },
    update(t) { for (let j = 0; j < 8; j++) { const i = Math.floor(Math.random() * n), p = P[i]; if (p && waveH(p[0], p[1], t) > ground(p[0], p[1])) { P[i] = null; m.setMatrixAt(i, hide); m.instanceMatrix.needsUpdate = true; } } },
  };
}

export function buildLand(scene) {
  scene.add(terrain()); plants(scene); rocks(scene); builtThings(scene); treasuresOnSand(scene); distantIslands(scene);
  const f = fire(scene), cr = crabs(scene), gu = gulls(scene), feet = footprints(scene);
  return { feet, crabs: cr.list, update(dt, t, pl) {
    cr.update(dt, t, pl); gu.update(t); feet.update(t);
    const n = U.uNight.value, dusk = 1 - U.uDay.value * .8; f.m.scale.setScalar(.55 + .45 * dusk);
    f.l.intensity = (6 + 26 * Math.max(n, dusk * .6)) * (.85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3));
  } };
}
