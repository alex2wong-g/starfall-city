import * as T from 'three'

// Bake fine paint thickness once. Chroma stays in the original painting. The GPU
// needs one unsigned byte per high-resolution texel and no depth or history buffer.
export function paintRelief(renderer, tex) {
  const small = matchMedia('(pointer:coarse)').matches || renderer.capabilities.maxTextureSize < 4096
  const width = small ? 2048 : 4096
  const target = new T.WebGLRenderTarget(width, Math.round((width * 204) / 490), {
    format: T.RedFormat,
    type: T.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true
  })
  target.texture.name = 'Bristle relief'
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { pigment: { value: tex.sky }, currents: { value: tex.current } },
      vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D pigment,currents;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float grain(vec2 p) {
        vec2 q=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y)-.5;
      }
      float value(vec2 uv) {
        return dot(textureLod(pigment,uv,0.).rgb,vec3(.28,.57,.15));
      }
      void main(){
        vec2 texel=1./vec2(textureSize(pigment,0));
        vec2 v=textureLod(currents,coord,0.).rg*2.-1.;
        vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
        float l=value(coord-dx), r=value(coord+dx), d=value(coord-dy), u=value(coord+dy);
        vec2 n=vec2(r-l,u-d);
        vec2 tangent=length(v)>.045 ? normalize(v) : normalize(vec2(n.y,-n.x)+.0001);
        vec2 p=coord/texel*2.1;
        // Two scales of line integral noise: fine hairs and wider ribbons of
        // paint. Their raised edges catch oblique light, with a broken dry tip.
        float hair=0., ribbon=0.;
        for(int k=-5;k<=5;++k){
          float t=float(k);
          float weight=1.-.025*t*t;
          hair+=weight*grain(p*.79+tangent*t*.86);
          ribbon+=weight*grain(p*.295+tangent*t*.75);
        }
        float body=value(coord);
        float edge=body-(l+r+d+u)*.25;
        float rim=dot(n,vec2(-.48,.88));
        float bristle=(hair*.033+ribbon*.027)*(0.55+smoothstep(.05,.59,body));
        float relief=edge*.9+rim*.21+bristle;
        gl_FragColor=vec4(clamp(.5+relief,.04,.96),0.,0.,1.);
      }
    `
    })
  )
  pass.frustumCulled = false
  const camera = new T.Camera()
  function bake() {
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(pass, camera)
    renderer.setRenderTarget(previous)
  }
  bake()
  renderer.domElement.addEventListener('webglcontextrestored', bake)
  return target
}

// Midpoint integration follows curved brush strokes. Two staggered phases
// crossfade before either flow resets. Explicit gradients prevent seams at resets.
export const movingPaint = /* glsl */ `
  uniform sampler2D currents, relief;
  uniform float flowTime;
  const vec2 scale = 1./vec2(980.,408.);
  vec2 drift(vec2 uv) {
    vec2 v=textureLod(currents,uv,0.).rg*2.-1.;
    return v*smoothstep(.01,.095,length(v));
  }
  vec3 pigmentAt(vec2 p,vec2 gx,vec2 gy) {
    vec3 c=textureGrad(paint,p,gx,gy).rgb;
    float h=textureGrad(relief,p,gx,gy).r-.5;
    c+=h*(.82+.36*c);
    c+=vec3(.13,.1,.04)*max(h,0.);
    return clamp(c,0.,1.);
  }
  vec3 sampleSky(vec2 uv){
    vec2 gx=dFdx(uv),gy=dFdy(uv);
    vec3 field=textureLod(currents,uv,0.).rgb;
    vec2 wind=(field.rg*2.-1.);
    float force=length(wind);
    wind*=smoothstep(.01,.095,force);
    float phase=fract(flowTime*.20833+uv.y*.46+uv.x*.72+.13*field.b);
    float b=fract(phase+.5);
    vec2 hops=(vec2(phase,b)-.5)*(19.8+5.*field.b);
    vec2 p=uv-hops.x*scale*drift(uv-.5*hops.x*wind*scale);
    vec2 q=uv-hops.y*scale*drift(uv-.5*hops.y*wind*scale);
    float blend=smoothstep(0.,1.,abs(phase*2.-1.));
    if(blocky) return mix(textureLod(paint,p,1.97).rgb,textureLod(paint,q,1.97).rgb,blend);
    vec3 a=pigmentAt(p,gx,gy),c=pigmentAt(q,gx,gy);
    // Preserve the contrast of the two wet layers where they overlap.
    vec3 col=mix(a,c,blend);
    return col+abs(a-c)*(.25*blend*(1.-blend));
  }
`
