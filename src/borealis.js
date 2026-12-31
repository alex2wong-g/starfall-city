import * as T from 'three'
import { seeded } from './core.js'

// A tile of smooth noise, sampled in direction space so the pole and the back
// of the sky remain continuous. No history buffers or panorama downloads.
export function nightGarden(scene, clock, spring) {
  const random = seeded(70)
  const data = Uint8Array.from({ length: 65536 }, () => random(0, 256))
  const noise = new T.DataTexture(data, 256, 256, T.RedFormat)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.minFilter = noise.magFilter = T.LinearFilter
  noise.needsUpdate = true
  const sky = new T.Mesh(
    new T.SphereGeometry(310, 36, 18),
    new T.ShaderMaterial({
      uniforms: { clock, noiseMap: { value: noise }, spring },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
     void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
      fragmentShader: `varying vec3 ray;
   uniform sampler2D noiseMap;
   uniform float clock,spring;
   float n(vec2 p){return texture2D(noiseMap,p/256.).r;}
   float cloud(vec2 p){
     mat2 M=mat2(1.71,1.24,-1.24,1.71);
     float f=n(p)*.51;
     p=M*p; f+=n(p)*.26;
     p=M*p; f+=n(p)*.14;
     return f+n(M*p)*.09;
   }
   float star(vec2 uv,float size){
     vec2 q=floor(uv);
     float v=n(q+.5);
     vec2 p=fract(uv)-.22-.56*vec2(n(q+6.5),n(q-14.5));
     float d=length(p);
     float spikes=max(0.,1.-length(p*vec2(6.,1.))*4.)+max(0.,1.-length(p*vec2(1.,6.))*4.);
     return step(.84,v)*(.7+.3*sin(clock*1.6+v*197.))*(1.-smoothstep(0.,size,d)+step(.972,v)*spikes);
   }
   void main(){
     vec3 r=normalize(ray);
     float a=atan(r.x,-r.z),v=r.y,t=clock*.037;
     vec2 q=r.xz/(1.+max(v,0.));
     vec2 p=q*6.;
     float haze=cloud(p+t*.4);
     float veil=cloud(p*2.+haze*2.+vec2(t,.0));
     vec3 sky=mix(vec3(.95,.36,.45),vec3(.29,.085,.50),smoothstep(.02,.38,v));
     sky=mix(sky,vec3(.012,.024,.145),smoothstep(.17,.81,v));
     sky+=vec3(.38,.08,.42)*smoothstep(.37,.72,veil);
     float path=.51+.23*sin(a*3.+t)+.09*sin(a*6.-t*1.3);
     float y=v-path+.17*(haze-.5);
     float wave=(.42+.58*n(p*vec2(49.,5.)+t))*(.62+.38*sin(57.*a+t*4.));
     vec3 curtain=mix(vec3(.13,1.,.85),vec3(1.,.29,.68),.5+.5*sin(a*4.+t*2.));
     sky+=curtain*wave*exp(-abs(y)*(y>0.?6.:38.))*(1.1+.66*spring);
     sky+=vec3(.13,.37,.58)*exp(-abs(y)*59.);
     sky+=vec3(.32,.27,.53)*smoothstep(.52,.77,cloud(p*6.+t))*smoothstep(.06,.39,v);
     sky+=vec3(1.,.94,.71)*(star(q*52.,.069)+star(q*128.+41.,.111))*.93;
     // The ring has one limb in front of the gas giant and one behind it.
     vec3 axis=normalize(vec3(.047,.49,-1.));
     float d=distance(r,axis);
     sky+=vec3(1.,.54,.23)*.78*exp(-8.*abs(d-.139));
     if(d<.49){
       vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
       vec2 xy=vec2(dot(r,side),dot(r,cross(side,axis)))/.139;
       xy=mat2(.929,-.37,.37,.929)*xy;
       float rad=length(xy);
       if(rad<1.){
         float z=sqrt(max(0.,1.-rad*rad));
         vec2 uv=vec2(atan(xy.x,z),asin(clamp(xy.y,-1.,1.)));
         float m=cloud(uv*vec2(3.,8.)+t);
         float band=uv.y+.085*sin(uv.x*3.+uv.y*4.)+m*.21;
         float stripes=cloud(vec2(uv.x*3.+t,band*32.));
         vec3 col=mix(vec3(.93,.26,.24),vec3(1.,.95,.54),stripes*.88+.27*sin(band*8.));
         col=mix(col,vec3(1.,.99,.88),smoothstep(.59,.82,stripes));
         float day=clamp(dot(vec3(xy,z),normalize(vec3(-.58,.65,.56)))+.23,0.,1.);
         sky=mix(vec3(.32,.066,.34)+col*.33,col,day)+vec3(1.,.71,.32)*pow(1.-z,2.)+.07;
       }
       float h=length(xy*vec2(1.,4.4));
       if((rad>1.||xy.y<0.)&&h>1.29&&h<2.8){
         float rings=.36+.29*sin(h*31.)+.18*sin(h*79.)+.17*cos(h*137.);
         float dust=smoothstep(1.29,1.43,h)*(1.-smoothstep(2.,2.8,h));
         sky=mix(sky,vec3(1.,.88,.59),dust*(rings+.18));
         sky+=vec3(1.,.83,.55)*(.95*exp(-abs(h-1.52)*67.)+.7*exp(-abs(h-2.24)*84.));
       }
     }
     float satellite=distance(r,normalize(vec3(-.36,.65,-1.)));
     sky+=vec3(.45,.91,1.)*(exp(-32.*satellite)+1.-smoothstep(.034,.036,satellite));
     // Broken lines of receding foothills.
     for(int i=0;i<4;i++){
       float b=float(i),f=a+b*1.31;
       float h=.235-b*.049+.039*sin(8.*f)+.033*cos(19.*f)+.015*sin(51.*f)+.007*sin(190.*f);
       vec3 mountains=mix(vec3(.6,.29,.56),vec3(.085,.19,.33),b*.333);
       sky=mix(sky,mountains+vec3(.18,.16,.14)*exp(-18.*abs(h-v)),1.-smoothstep(h,h+.003,v));
     }
     gl_FragColor=vec4(mix(vec3(.095,.18,.32),sky,smoothstep(-.04,.1,v)),1.);
   }`
    })
  )
  sky.frustumCulled = false
  scene.add(sky)
}
