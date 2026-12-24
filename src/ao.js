// Contact shadows: darkens creases and the places where things touch, from the depth buffer at half size.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, SIZE } from './core.js';

const vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class AOPass extends Pass {
  constructor(cam) {
    super(); this.cam = cam; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.ao = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader, uniforms: { tD: { value: null }, uPI: { value: cam.projectionMatrixInverse }, uW: { value: cam.matrixWorld }, uS: { value: new THREE.Vector2() }, uK: { value: 1 }, uUnder: U.uUnder, uHeight: U.uHeight }, fragmentShader: `
      varying vec2 vUv; uniform sampler2D tD; uniform mat4 uPI,uW; uniform vec2 uS; uniform float uK,uUnder; uniform sampler2D uHeight;
      // Always read the middle of one exact pixel. Halfway between two, rounding decides, and whole rows go dark at some screen sizes
      vec3 vp(vec2 u){ ivec2 s=textureSize(tD,0), i=clamp(ivec2(floor(u*vec2(s)+.25)),ivec2(0),s-1); vec4 p=uPI*vec4(vec3((vec2(i)+.5)/vec2(s),texelFetch(tD,i,0).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){
        vec3 p=vp(vUv); float z=-p.z; if(z>70.){ gl_FragColor=vec4(1.); return; }
        vec2 e=1./uS; vec3 l=p-vp(vUv-vec2(e.x,0.)), r=vp(vUv+vec2(e.x,0.))-p, d=p-vp(vUv-vec2(0.,e.y)), t=vp(vUv+vec2(0.,e.y))-p;
        if(vUv.x<e.x) l=r; if(vUv.x>1.-e.x) r=l; if(vUv.y<e.y) d=t; if(vUv.y>1.-e.y) t=d; // no neighbour past the edge of the screen
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
        float a0=6.2832*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584)))), o=0.; vec2 px=min(vec2(uK/z),vec2(.16,.22)); 
        for(int i=0;i<14;i++){ float f=(float(i)+.5)/14., a=a0+float(i)*2.39996; vec3 v=vp(vUv+vec2(cos(a),sin(a)*uS.x/uS.y)*px.x*f*f*1.0)-p; float q=dot(v,v); o+=max(0.,dot(v,n)-.004*z-.01)/(q+.015)*smoothstep(1.4,.2,q); }
        float k=clamp(1.-o*.17,0.,1.), wy; vec4 wp=uW*vec4(p,1.); wy=wp.y-1.3*smoothstep(-6.,0.,texture2D(uHeight,wp.xz/${SIZE}.+.5).g); /* not on the waves */ k=mix(k,1.,smoothstep(35.,70.,z)); if(uUnder<.5) k=mix(1.,k,smoothstep(.0,.25,wy));
        gl_FragColor=vec4(k,0.,0.,1.); }` });
    this.mix = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader, uniforms: { tDiffuse: { value: null }, tA: { value: this.rt.texture }, tD: { value: null }, uS: this.ao.uniforms.uS, uN: { value: cam.near } }, fragmentShader: `
      varying vec2 vUv; uniform sampler2D tDiffuse,tA,tD; uniform vec2 uS; uniform float uN;
      float lz(vec2 u){ ivec2 s=textureSize(tD,0); return uN/max(1.-texelFetch(tD,clamp(ivec2(floor(u*vec2(s)+.25)),ivec2(0),s-1),0).r,1e-6); }
      void main(){ vec4 c=min(texture2D(tDiffuse,vUv),40.); float z=lz(vUv), s=0., w=0.;
        for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+(vec2(float(x),float(y))+.5)/uS; float k=1./(1e-3+abs(lz(u)-z)/z*30.+.05); s+=texture2D(tA,u).r*k; w+=k; }
        float a=s/w; c.rgb*=mix(vec3(a),vec3(1.),vec3(.10,.05,.0)*(1.-a)); gl_FragColor=c; }` });
    this.quad = new FullScreenQuad(this.ao);
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.ao.uniforms.uS.value.set(Math.ceil(w / 2), Math.ceil(h / 2)); }
  render(renderer, write, read) {
    const A = this.ao.uniforms, M = this.mix.uniforms; A.tD.value = M.tD.value = read.depthTexture; A.uK.value = .62 * this.cam.projectionMatrix.elements[0] / 2; M.tDiffuse.value = read.texture;
    renderer.setRenderTarget(this.rt); this.quad.material = this.ao; this.quad.render(renderer);
    renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.material = this.mix; this.quad.render(renderer);
  }
}
