import * as T from 'three'
import { vec, rgb, seeded, TAU } from './core.js'
import skyURL from './art/sky.webp'
import flowURL from './art/current.webp'
import { paintRelief } from './impasto.js'
import slateURL from './art/slate.webp'
import friezeURL from './art/frieze.webp'
import sunURL from './art/sun.webp'

export async function loadPaint(renderer) {
  const loader = new T.TextureLoader()
  const [sky, slate, frieze, sun, current] = await Promise.all(
    [skyURL, slateURL, friezeURL, sunURL, flowURL].map(url => loader.loadAsync(url))
  )
  for (const tx of [sky, slate, frieze, sun]) {
    tx.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    tx.wrapS = T.RepeatWrapping
  }
  slate.wrapT = T.RepeatWrapping
  current.generateMipmaps = false
  current.minFilter = T.LinearFilter
  const relief = paintRelief(renderer, { sky, current })
  return { sky, slate, frieze, sun, current, relief }
}

// Static light in a small volume. Hundreds of fires and gems cost one sample per fragment.
export class LightField {
  constructor() {
    this.w = 256
    this.h = 56
    this.brushes = []
    this.dirty = false
    this.data = new Uint8Array(this.w * this.w * this.h * 4)
    const t = (this.texture = new T.Data3DTexture(this.data, this.w, this.w, this.h))
    t.format = T.RGBAFormat
    t.minFilter = t.magFilter = T.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
  }
  stamp(...args) {
    const brush = { args, enabled: true }
    this.brushes.push(brush)
    this.apply(...args)
    return brush
  }
  repaint() {
    this.data.fill(0)
    for (const b of this.brushes) if (b.enabled) this.apply(...b.args)
    this.texture.needsUpdate = true
    this.dirty = false
  }
  apply(x, y, z, radius, color, strength = 1, flat = 1) {
    const { w, h, data } = this,
      c = rgb(color)
    const px = x + w / 2 - 0.5,
      py = y + 5.5,
      pz = z + w / 2 - 0.5,
      ry = radius * flat
    for (let j = Math.max(0, Math.ceil(py - ry)); j <= Math.min(h - 1, py + ry); j++) {
      const dy = (j - py) / flat
      for (let i = Math.max(0, Math.ceil(pz - radius)); i <= Math.min(w - 1, pz + radius); i++) {
        const dz = i - pz
        for (let k = Math.max(0, Math.ceil(px - radius)); k <= Math.min(w - 1, px + radius); k++) {
          const d2 = (k - px) ** 2 + dy * dy + dz * dz
          if (d2 >= radius * radius) continue
          const index = ((j * w + i) * w + k) * 4,
            fall = 1 - Math.sqrt(d2) / radius
          if (color === 0) data[index + 3] = Math.max(data[index + 3], Math.min(235, fall * strength * 255))
          else {
            const a = (255 * strength * fall * fall) / (1 + 0.12 * d2)
            for (let ch = 0; ch < 3; ch++) data[index + ch] = Math.min(255, data[index + ch] + c[ch] * a)
          }
        }
      }
    }
  }
}
const vert = /* glsl */ `
attribute vec3 pigment;
attribute vec4 finish;
varying vec3 vP, vN, vC, vS;
varying vec2 vUV;
varying vec4 vMat;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  mat3 r=mat3(m);
  vec3 s=vec3(length(r[0]),length(r[1]),length(r[2]));
  vP=(m*vec4(position,1.)).xyz;
  vN=normalize(r*(normal/max(s*s,vec3(.00001))));
  vC=pigment;vMat=finish;
  vUV=uv;
  vec3 a=abs(normal);
  vS = a.y>.8?vec3(s.x,s.z,1.):vec3(a.x>.8?s.z:s.x,s.y,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
export const atmosphere = /* glsl */ `
vec3 air(vec3 col,vec3 world) {
  float d=distance(cameraPosition,world);
  float k=1.-exp(-.000082*pow(max(0.,d-12.),1.88));
  vec3 fog=mix(vec3(.095,.19,.40),vec3(.24,.48,.65),clamp((d-53.)/120.,0.,1.));
  fog+=vec3(.095,.16,.17)*exp(-.075*max(0.,world.y))*smoothstep(22.,95.,d);
  return mix(col,fog,k*.91);
}`
const frag = /* glsl */ `
precision highp sampler3D;
uniform sampler2D stone, ornaments, calendar, depthTex;
uniform sampler3D radiance;
uniform mat4 shadowM;
uniform float clock, festival;
uniform bool blocky;
varying vec3 vP, vN, vC, vS;
varying vec2 vUV;
varying vec4 vMat;
${atmosphere}
float occlusion(vec3 n){
  vec3 st=(shadowM*vec4(vP+n*.075,1.)).xyz*.5+.5;
  if(any(lessThan(st,vec3(.002)))||any(greaterThan(st,vec3(.998))))return 1.;
  float z=st.z-.00026;
  vec4 depths=vec4(texture2D(depthTex,st.xy+vec2(.00021,.00037)).x,texture2D(depthTex,st.xy+vec2(-.00037,.00021)).x,
  texture2D(depthTex,st.xy+vec2(.00037,-.00021)).x,texture2D(depthTex,st.xy+vec2(-.00021,-.00037)).x);
  return .46+.135*dot(step(vec4(z),depths),vec4(1.));
}
float dice(vec3 p){
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
// Square brush marks come from persistent world coordinates, never from screen pixels.
vec3 cubeInk(vec2 st,vec2 scale,vec3 n, float style, float rnd, inout float glow) {
  vec3 ink=vC;
  vec2 size=max(vec2(1.),floor(scale/.91+.5));
  vec2 uv=st*size;
  vec2 grid=max(vec2(3.),floor(scale*12./size+.5));
  vec2 tile=fract(uv);
  vec2 atlas=(floor(tile*grid)+.5)/grid;
  float dist=length(vP-cameraPosition);
  float fade=1.-smoothstep(23.,65.,dist);
  vec3 cell=floor((vP-n*.012)*12.);
  float pat=dice(cell);
  float base=dice(floor((vP-n*.025)*4.));
  float spot=floor(pat*5.)*.25-.5;
  float grain = 1.+fade*(.25*spot+.14*(base-.5));
  if(style==5.){
    vec2 pixel=(floor(st*52.)+.5)/52.;
    ink=textureLod(calendar,pixel,3.25).rgb*vC;
    ink=floor(ink*11.+.5)/11.;
    glow+=.21;
  }else if(style>.5 && style<4.5 && vS.z<.5) {
    float repeatX=max(1.,floor(scale.x/scale.y+.45));
    vec2 q=(floor(st*vec2(22.*repeatX,22.))+.5)/22.;
    vec2 coord=vec2((q.x+floor(rnd*4.))*.25,1.-.25*(floor(style)-.012-q.y*.964));
    ink=textureLod(ornaments,coord,2.56).rgb;
    ink=vC*floor(ink*9.+.5)/9.;
    glow+=max(.0,ink.r-ink.b)*.25;
  }else if(style>5.5){
    ink*=grain;
    if(style>8.5){
      ink*=1.06;
    }else if(style>7.5){
      ink*=1.28;
      ink+=vec3(.04,.13,.067)*step(.67,base)*fade;
    }else if(style>6.5){
      ink+=vec3(.12,.12,.04)*step(.801,pat)*fade;
    }else if(ink.g>ink.r*1.28&&glow>.4){
      ink+=vec3(.42,.32,.26)*step(.88,pat)*fade;
    }
    ink*=.91+.14*n.y+.11*n.z;
  }else{
    if(style>.5)ink*=vec3(.17,.27,.4);
    float brick=dice(vec3(floor(uv),rnd*193.));
    ink*=grain*(.90+.21*brick);
    ink+=fade*(step(.83,pat)*vec3(.069,.061,.052)-step(pat,.106)*vec3(.045,.04,.038));
    // Pixel chisel marks on the light-facing edge of the block, mortar in its joints.
    vec2 b=min(tile,1.-tile);
    vec2 px=max(fwidth(uv),vec2(.0001));
    float border=min(b.x/px.x,b.y/px.y);
    float joint=smoothstep(.04,.89,border);
    float lip=step(.93,atlas.y)+step(atlas.x,.069)-step(.93,atlas.x)-step(atlas.y,.069);
    ink*=1.+.107*lip*fade;
    ink*=1.-.35*(1.-joint)*(1.-smoothstep(.04,.2,max(px.x,px.y)));
  }
  return ink;
}
void main(){
  if(vP.y< -1.15)discard;
  vec3 n=normalize(vN);
  if(!gl_FrontFacing)n=-n;
  float glow=vMat.x,style=floor(vMat.y+.5),rnd=vMat.z;
  vec3 ink=vC;
  vec2 st=vUV;
  vec2 scale=max(vS.xy,vec2(.04));
  vec2 tc=(st-.5)*min(vec2(25.),scale*.38+.11)+vec2(rnd,rnd*.67);
  vec3 grain=texture2D(stone,tc).rgb;
  float bright=dot(grain,vec3(.43,.38,.19))*2.13;
  float goldness=max(0.,ink.r-ink.b);
  float edge=0.;
  if(blocky){
    ink=cubeInk(st,scale,n,style,rnd,glow);
    goldness=max(.0,ink.r-ink.b);
  }else if(style>4.5&&style<5.5){
    ink=texture2D(calendar,st).rgb*vC;
    glow+=.20;
  }else if(style>=.5&&style<4.5&&vS.z<.5){
    float count=max(1.,floor(scale.x/scale.y+.45));
    vec2 at=vec2((st.x*count+floor(rnd*4.))*.25,1.-.25*(floor(style)-.012-st.y*.964));
    ink=vC*texture2D(ornaments,at).rgb;
    goldness=max(.0,ink.r-ink.b);
    glow+=goldness*.22;
  }else if(style>5.5){
    ink*=mix(1.,bright,.43);
    if(style>8.5){
      ink=ink*(.84+.25*bright)+.04*(grain-.4);
    }else if(style>7.5){
      float flow=st.x+sin(st.y*9.+rnd*6.)*.052+.036*sin(st.y*19.8+rnd);
      vec3 marks=texture2D(stone,vec2(flow*3.14,st.y*.68+rnd)).rgb;
      float brush=smoothstep(.45,.6,marks.r+.086*sin(flow*129.));
      ink*=.65+.55*marks.g;
      ink+=vec3(.14,.24,.13)*brush*(.46+.54*st.y);
      ink+=vec3(.046,.092,.11)*smoothstep(.47,.78,marks.b);
    }else if(style>6.5){
      ink*=.82+.23*st.y;
      ink+=vec3(.12,.1,.035)*pow(1.-abs(st.x*2.-1.),13.);
    }
  }else{
    if(style>.5)ink*=vec3(.19,.29,.43);
    ink*=clamp(.22+bright*.78,.54,1.48);
    ink+=.15*(grain-grain.ggg);
    // A lit bevel and a dark joint on each block.
    vec2 border=min(st,1.-st)*scale;
    float cut=min(.044,min(scale.x,scale.y)*.095);
    float dist=min(border.x,border.y);
    float px=max(fwidth(dist),.0002);
    float k=1.-smoothstep(cut-px,cut+px,dist);
    float facing=border.x<border.y?1.-st.x:st.y;
    float inner=smoothstep(-px,px,dist-cut*.29);
    float weight=min(1.,cut/px);
    edge=k*(facing*.73-.26)*inner*weight;
    ink=ink*(1.-.45*k*(1.-inner)*weight)+edge*vec3(.45,.46,.42);
    if(vS.z<.5)ink*=.78+.22*smoothstep(0.,.25,st.y);
  }
  vec3 L=normalize(vec3(-.46,.82,.34));
  vec3 eye=normalize(cameraPosition-vP);
  float ndl=max(dot(n,L),0.);
  float light=occlusion(n);
  vec3 lc=(vP.xzy+vec3(128.,128.,6.))/vec3(256.,256.,56.);
  vec4 bounce=texture(radiance,clamp(lc,0.,1.));
  if(any(greaterThan(abs(lc-.5),vec3(.499))))bounce=vec4(0.);
  float flicker=.975+.038*sin(6.*clock+vP.x*.34+vP.z*.29)+.024*cos(clock*11.);
  vec3 local=bounce.rgb*flicker;
  float ao=1.-.63*bounce.a;
  float rim=pow(1.-max(0.,dot(n,eye)),3.);
  vec3 moon=vec3(.36,.45,.64)+n.y*vec3(.10,.095,.095)+n.z*vec3(.04,.03,.03);
  moon+=vec3(.39,.43,.53)*ndl*light;
  moon+=vec3(.0,.19,.22)*max(0.,dot(n,vec3(.83,.15,-.5)));
  moon+=vec3(.11,.11,.10)*festival;
  if(blocky) moon=moon*vec3(1.08,1.09,1.085)+n.y*vec3(.049,.054,.092);
  float spec=pow(max(0.,dot(n,normalize(eye+L))),11.)*light;
  vec3 c=ink*moon*ao*mix(.79,1.,light)+local*(.16+min(ink,vec3(.6))*.83)*(.54+.46*ao);
  c+=vec3(.39,.61,.8)*(rim*.075+spec*(.09+goldness*.6));
  if(blocky)c*=1.-.095*abs(n.x);
  c=mix(c,ink,clamp(glow,0.,1.))+ink*max(0.,glow-.84);
  if(style>8.5) {
    vec3 r=reflect(-eye,n);
    float band=pow(max(0.,1.-abs(r.y-.42)*1.3),6.);
    float bevel=pow(max(0.,dot(r,normalize(vec3(.34,.67,-.42)))),16.);
    float key=pow(max(0.,dot(r,L)),23.);
    c*=.85+.17*r.y;
    c+=vec3(.22,.26,.31)*band+vec3(.44,.35,.18)*key+vec3(.34,.42,.57)*bevel+vec3(.18,.21,.24)*rim;
  }
  if(vMat.w>.5)c+=vec3(.31,.26,.13)*(.9+.1*sin(clock*7.))+vec3(.45,.36,.1)*rim;
  c=mix(c,1.-.205*exp(-max(c-.795,vec3(0.))*5.),step(.795,c));
  gl_FragColor=vec4(air(max(c,vec3(.008,.018,.043)),vP),1.);
}`
export const paintMaterial = (tex, field, shadow, clock, festival, blocky) =>
  new T.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    side: T.DoubleSide,
    uniforms: {
      clock,
      festival,
      blocky,
      stone: { value: tex.slate },
      ornaments: { value: tex.frieze },
      calendar: { value: tex.sun },
      radiance: { value: field.texture },
      depthTex: { value: shadow.target.depthTexture },
      shadowM: { value: shadow.matrix }
    }
  })
export function makeShadow() {
  const size = 2048
  const target = new T.WebGLRenderTarget(size, size, {
    depthTexture: new T.DepthTexture(size, size),
    generateMipmaps: false
  })
  const cam = new T.OrthographicCamera(-105, 105, 105, -105, 0.1, 390)
  cam.position.copy(vec(-0.46, 0.82, 0.34).normalize().multiplyScalar(176))
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  const matrix = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
  return {
    target,
    matrix,
    draw(renderer, scene) {
      const previous = renderer.getRenderTarget()
      scene.overrideMaterial = depth
      renderer.setRenderTarget(target)
      renderer.render(scene, cam)
      renderer.setRenderTarget(previous)
      scene.overrideMaterial = null
    }
  }
}

// Reusable geometric brushes, all centered on the origin with unit height and width.
function lathe(profile, sides = 10) {
  return new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    sides
  )
}
function blade() {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    idx = []
  for (const [i, [y, w, z]] of [
    [-0.5, 0.1, 0],
    [-0.18, 0.49, 0.08],
    [0.23, 0.32, 0.21],
    [0.51, 0.008, 0.43]
  ].entries()) {
    pos.push(-w, y, z, 0, y + 0.024, z + 0.105, w, y, z)
    uv.push(0, y + 0.5, 0.5, y + 0.5, 1, y + 0.5)
    if (i > 0)
      for (let j = 0; j < 2; j++) {
        const a = (i - 1) * 3 + j
        idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
      }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// A cypress crown consists of flame-shaped, twisted strands with tapering tips.
function cypressBrush() {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    idx = []
  const levels = [
    [-0.5, 0.075],
    [-0.41, 0.36],
    [-0.18, 0.49],
    [0.0, 0.43],
    [0.18, 0.31],
    [0.34, 0.165],
    [0.43, 0.087],
    [0.5, 0.005]
  ]
  for (let j = 0; j < levels.length; j++) {
    const [y, w] = levels[j],
      t = y + 0.5
    for (let k = 0; k <= 7; k++) {
      const a = (k * TAU) / 7 + 1.2 * t
      const r = w * (0.93 + 0.13 * Math.sin(a * 3 + 5 * t))
      pos.push(
        Math.cos(a) * r + 0.16 * Math.sin(t * 5.6) + 0.42 * t * t,
        y,
        Math.sin(a) * r + 0.11 * Math.sin(t * 7)
      )
      uv.push(k / 7, t)
      if (j && k) {
        const i = j * 8 + k
        idx.push(i - 9, i - 1, i, i - 9, i, i - 8)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function cogwheel() {
  const shape = new T.Shape()
  const teeth = 14
  for (let i = 0; i < teeth; i++) {
    for (const [f, r] of [
      [0, 0.414],
      [0.14, 0.5],
      [0.56, 0.5],
      [0.68, 0.414]
    ]) {
      const a = (TAU * (i + f)) / teeth
      if (i === 0 && f === 0) shape.moveTo(r, 0)
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
  }
  shape.closePath()
  const hole = new T.Path()
  hole.absarc(0, 0, 0.273, 0, TAU, true)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape, {
    depth: 0.945,
    steps: 1,
    bevelSegments: 1,
    bevelSize: 0.012,
    bevelThickness: 0.027,
    curveSegments: 24
  }).translate(0, 0, -0.4725)
}
function flightFeather() {
  const outline = new T.Shape()
  outline.moveTo(-0.17, -0.5)
  outline.quadraticCurveTo(-0.69, -0.09, -0.29, 0.33)
  outline.lineTo(0.03, 0.5)
  outline.lineTo(0.28, 0.38)
  outline.quadraticCurveTo(0.7, -0.04, 0.17, -0.5)
  outline.closePath()
  return new T.ExtrudeGeometry(outline, {
    depth: 0.83,
    steps: 1,
    bevelSegments: 1,
    bevelSize: 0.016,
    bevelThickness: 0.08,
    curveSegments: 6
  }).translate(0, 0, -0.415)
}
const shapes = {
  gear: cogwheel,
  feather: flightFeather,
  enamel: () => new T.SphereGeometry(0.5, 18, 12),
  cypress: cypressBrush,
  box: () => new T.BoxGeometry(),
  rock: () => new T.DodecahedronGeometry(0.55, 0),
  bud: () => new T.IcosahedronGeometry(0.56, 0),
  gem: () => new T.OctahedronGeometry(0.5),
  cut: () =>
    lathe(
      [
        [0, -0.5],
        [0.48, -0.22],
        [0.45, 0.22],
        [0, 0.5]
      ],
      5
    ).toNonIndexed(),
  cylinder: () => new T.CylinderGeometry(0.5, 0.5, 1, 12),
  post: () => new T.CylinderGeometry(0.42, 0.5, 1, 8),
  cone: () => new T.CylinderGeometry(0.03, 0.5, 1, 7),
  disc: () => new T.CircleGeometry(0.5, 64),
  bowl: () =>
    lathe(
      [
        [0, -0.5],
        [0.26, -0.5],
        [0.32, -0.2],
        [0.5, 0.28],
        [0.5, 0.5],
        [0.43, 0.5],
        [0.38, 0.25],
        [0, 0.06]
      ],
      12
    ),
  urn: () =>
    lathe(
      [
        [0, -0.5],
        [0.32, -0.5],
        [0.36, -0.37],
        [0.49, -0.18],
        [0.5, 0.1],
        [0.44, 0.23],
        [0.28, 0.37],
        [0.34, 0.41],
        [0.34, 0.5],
        [0.25, 0.5],
        [0.23, 0.4],
        [0, 0.1]
      ],
      10
    ),
  ring: () => new T.TorusGeometry(0.49, 0.013, 5, 52),
  blade
}
export const geometry = {}
for (const [key, make] of Object.entries(shapes)) {
  const g = make()
  if (['cut', 'urn', 'bowl'].includes(key)) g.computeVertexNormals()
  geometry[key] = g
}
const tmpQ = new T.Quaternion(),
  tmpE = new T.Euler(),
  tmpV = vec(),
  tmpS = vec(),
  zero = new T.Matrix4().makeScale(0, 0, 0)
export function compose(m, x, y, z, w, h, d, rotation) {
  if (rotation?.isQuaternion) tmpQ.copy(rotation)
  else if (Array.isArray(rotation)) tmpQ.setFromEuler(tmpE.set(...rotation, 'YXZ'))
  else tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), rotation || 0)
  m.compose(tmpV.set(x, y, z), tmpQ, tmpS.set(w, h, d))
  return m
}
export class Builder {
  constructor(scene, mat, random = seeded(5)) {
    this.scene = scene
    this.mat = mat
    this.random = random
    this.parts = []
    this.parent = new T.Matrix4()
  }
  at(x, y, z, rotation, scale, fn) {
    const old = this.parent
    this.parent = compose(new T.Matrix4(), x, y, z, scale, scale, scale, rotation).premultiply(old)
    fn()
    this.parent = old
  }
  put(kind, x, y, z, w, h, d, color, rotation = 0, glow = 0, style = kind === 'box' ? 0 : 6) {
    const m = compose(new T.Matrix4(), x, y, z, w, h, d, rotation).premultiply(this.parent)
    const p = { m, kind, color, style, glow, seed: this.random(), visible: true }
    this.parts.push(p)
    return p
  }
  box(...args) {
    return this.put('box', ...args)
  }
  point(x, y, z) {
    return vec(x, y, z).applyMatrix4(this.parent)
  }
  build(parts = this.parts) {
    const batches = new Map()
    for (const part of parts) {
      const m = part.m.elements
      const cell =
        part.kind === 'box' || part.kind === 'blade' || part.kind === 'cypress' || part.kind === 'bud'
          ? Math.floor((m[12] + 25) / 50) + '/' + Math.floor((m[14] + 25) / 50)
          : 'all'
      const key = part.kind + cell
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key).push(part)
    }
    for (const batch of batches.values()) {
      const type = batch[0].kind
      const mesh = createBatch(type, this.mat, batch.length)
      batch.forEach((p, i) => {
        p.mesh = mesh
        p.i = i
        writePart(p)
      })
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += 4
      this.scene.add(mesh)
    }
  }
}
export function createBatch(kind, mat, count) {
  const g = geometry[kind].clone()
  g.setAttribute('pigment', new T.InstancedBufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('finish', new T.InstancedBufferAttribute(new Float32Array(count * 4), 4))
  const mesh = new T.InstancedMesh(g, mat, count)
  mesh.name = kind
  return mesh
}
export function writePart(p) {
  if (!p.mesh) return
  assignPart(p, p)
  if (p.cells) for (const cell of p.cells) assignPart(cell, p)
}
function assignPart(piece, p) {
  const { mesh, i } = piece
  mesh.setMatrixAt(i, p.visible ? piece.m : zero)
  mesh.instanceMatrix.needsUpdate = true
  const a = mesh.geometry.attributes
  a.pigment.setXYZ(i, ...(Array.isArray(p.color) ? p.color : rgb(p.color)))
  a.finish.setXYZW(i, p.glow, piece.style, piece.seed, p.selected ? 1 : 0)
  a.pigment.needsUpdate = true
  a.finish.needsUpdate = true
}
