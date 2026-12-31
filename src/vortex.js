import * as T from 'three'
import { vec, TAU, rgb, seeded, clamp } from './core.js'

// Raised paint with a tapered tip and a ridge down the centre. The blue and gold
// strokes have actual depth and can be viewed from above, from behind or from within.
function brush() {
  const p = [],
    indices = []
  const levels = [
    [-0.5, 0.052],
    [-0.29, 0.41],
    [0.09, 0.5],
    [0.38, 0.34],
    [0.5, 0.079]
  ]
  for (const [j, [x, w]] of levels.entries()) {
    const y = 0.18 * x * x
    p.push(x, y - w, -0.06, x, y - 0.067, w * 0.52, x, y + w, 0.05, x, y, -w * 0.56)
    if (j > 0)
      for (let i = 0; i < 4; i++) {
        const a = j * 4 + i,
          b = j * 4 + ((i + 1) % 4)
        indices.push(a - 4, a, b, b, b - 4, a - 4)
      }
  }
  indices.push(0, 1, 2, 2, 3, 0, 16, 18, 17, 18, 16, 19)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(indices)
  const body = g.toNonIndexed()
  body.computeVertexNormals()
  return body
}
const vertexShader = /* glsl */ `
attribute vec3 origin, pigment;
attribute vec4 polar, mark;
uniform float clock, altitude;
uniform vec2 resonance;
uniform bool blocky;
varying vec3 ink;
varying float gleam;
void main(){
  float r=polar.y,seed=mark.w;
  float east=step(0.,origin.x);
  float tone=mix(1.,-1.,east);
  float q=mix(resonance.x,resonance.y,east);
  float zone=r-21.*(1.-q);
  float pulse=q*exp(-.024*zone*zone);
  float a=polar.x+tone*(clock*polar.w+pulse*.68);
  float t=clock*.78+seed*6.28;
  vec3 radial=vec3(cos(a),sin(a),0.);
  vec3 axis=vec3(0.,0.,1.);
  vec3 path=vec3(-sin(a),cos(a),0.);
  vec3 p=radial*(r+2.7*pulse+.13*sin(t))+axis*(polar.z+.24*sin(a*2.+t*.81));
  // The orbital plane is tilted around two axes, not billboarded to the camera.
  float pitch=mix(-.38,.46,east);
  float yaw=mix(-.24,.34,east);
  mat3 tilt=mat3(cos(yaw),0.,-sin(yaw),0.,1.,0.,sin(yaw),0.,cos(yaw))*
            mat3(1.,0.,0.,0.,cos(pitch),sin(pitch),0.,-sin(pitch),cos(pitch));
  p=origin+tilt*p;
  vec3 diff=p-cameraPosition;
  float d=length(diff);
  float amount=smoothstep(31.5,46.,altitude)*(1.-smoothstep(73.,136.,d))*smoothstep(.48,3.1,d);
  vec3 scl=mark.xyz;
  mat3 rot=tilt*mat3(path,radial,axis);
  if(blocky){
    float s=max(.115,mark.y*1.53);
    scl=vec3(s);
    rot=mat3(1.);
    p+=vec3(seed*.06);
  }
  vec3 world=p+rot*(position*scl)*amount;
  if(amount<.005)world=vec3(0.,-1000.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  float ridge=abs(dot(normalize(rot*normal),normalize(vec3(.18,.75,.63))));
  ink=pigment*(.76+.39*ridge+.075*sin(t*1.12));
  ink+=vec3(.45,.39,.13)*pulse+.13*vec3(.0,.33,.69)*smoothstep(5.,15.,r);
  gleam=.35+.41*(1.-smoothstep(1.3,7.,r))+.1*pulse;
}`
const fragmentShader = /* glsl */ `
varying vec3 ink;
varying float gleam;
void main(){gl_FragColor=vec4(ink*(.91+.29*gleam),1.);}
`
export function stellarWinds({ scene, camera, clock, blocky, game, fx }) {
  const rnd = seeded(8241)
  const center = [vec(-13, 55, -6), vec(24, 59, -18)]
  const origin = [],
    pigment = [],
    polar = [],
    mark = []
  let i = 0
  const warm = [0xffad23, 0xffd649, 0xffea89, 0xfff5bd, 0xeeb030]
  const sea = [
    0x134099, 0x226ac2, 0x299aba, 0x4ccacb, 0x9af0dc, 0xffedb6, 0x93e3ea, 0x65b6d7, 0x2e7faa, 0x185994, 0x1d4082
  ]
  function add(a, r, z, speed, tint, len, w, d) {
    origin.push(...center[i].toArray())
    pigment.push(...rgb(tint))
    polar.push(a, r, z, speed)
    mark.push(len, w, d, rnd())
  }
  for (i = 0; i < 2; i++) {
    const scale = i ? 0.78 : 1
    for (let j = 0; j < 527; j++) {
      const a = rnd(0, TAU),
        r = scale * 3.34 * Math.sqrt(rnd()),
        z = rnd(-1.42, 1.42) * Math.sqrt(Math.max(0, 1 - (r / 3.34) ** 2))
      const c = r < 1.7 ? 0xfff6b9 : warm[Math.floor(rnd(0, warm.length))]
      add(a, r, z, 0.45 + 0.038 * Math.floor(r), c, rnd(0.52, 1.23), rnd(0.23, 0.59), rnd(0.21, 0.5))
    }
    // Two logarithmic arms. Gradient bands follow their tangents.
    for (let arm = 0; arm < 2; arm++)
      for (let j = 0; j < 1980; j++) {
        const f = Math.sqrt(rnd()),
          a = TAU * (0.8 * f - 0.03) + arm * Math.PI + Math.max(0, f - 0.89) * rnd(-0.42, 1.74)
        const layer = rnd(0, 1),
          r = (3.7 + 13.6 * f + (layer - 0.5) * 5.62) * scale
        const z = (2.3 * Math.sin(a + 0.5) + 0.92 * Math.cos(a * 2.5) + rnd(-1.03, 1.03)) * scale
        const k = Math.floor(layer * sea.length)
        let c = sea[k]
        if (k === 5 && rnd() > 0.5) c = 0xffdc5c
        if (rnd() < 0.09) c = sea[Math.floor(rnd(0, sea.length))]
        const size = scale * rnd(0.7, 1.19) * clamp((1.012 - f) * 7.6, 0.09, 1)
        add(
          a + rnd(-0.014, 0.014),
          r,
          z,
          0.071,
          c,
          size * rnd(1.08, 2.83),
          size * rnd(0.23, 0.63),
          size * rnd(0.18, 0.59)
        )
      }
    for (let j = 0; j < 557; j++) {
      const a = rnd(0, TAU),
        r = rnd(3.02, 5.75) * scale
      add(
        a,
        r,
        (1 - r / 6) * rnd(-2, 2),
        0.155,
        rnd() < 0.56 ? warm[j % 5] : sea[j % 7],
        rnd(0.58, 1.92),
        rnd(0.13, 0.35),
        0.25
      )
    }
  }
  const attrs = {}
  for (const [k, a, n] of [
    ['origin', origin, 3],
    ['pigment', pigment, 3],
    ['polar', polar, 4],
    ['mark', mark, 4]
  ])
    attrs[k] = new T.InstancedBufferAttribute(new Float32Array(a), n)
  const form = base => {
    const g = new T.InstancedBufferGeometry().copy(base)
    g.instanceCount = origin.length / 3
    for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a)
    return g
  }
  const impasto = form(brush()),
    blocks = form(new T.BoxGeometry())
  const resonance = { value: new T.Vector2() },
    altitude = { value: 0 }
  const mat = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
    uniforms: { clock, blocky, resonance, altitude }
  })
  const mesh = new T.Mesh(impasto, mat)
  mesh.name = 'Stellar winds'
  mesh.frustumCulled = false
  scene.add(mesh)
  const inside = [false, false]
  let shown = false
  return {
    center,
    mesh,
    resonance,
    reset() {
      shown = false
      inside.fill(false)
      resonance.value.set(0, 0)
    },
    update(dt) {
      altitude.value = camera.position.y
      mesh.visible = camera.position.y > 31.5
      mesh.geometry = blocky.value ? blocks : impasto
      if (mesh.visible && !game.touring && game.player.flying && camera.position.y > 40 && !shown) {
        shown = true
        game.ui.notify('飞向星涡中心，让光浪荡开', 3.15)
      }
      for (let j = 0; j < 2; j++) {
        let q = Math.max(0, resonance.value.getComponent(j) - dt * 0.36)
        const d = camera.position.distanceTo(center[j])
        if (d > 8) inside[j] = false
        if (!inside[j] && d < 3.2 && game.player.flying && !game.touring) {
          inside[j] = true
          q = 1
          game.sound.vortex(j)
          fx.debris.burst(center[j], 0xffdb62, 58, 2.05, true)
          game.ui.notify(j === 0 ? '西星涡 · 星光随你回旋' : '东星涡 · 金色的涟漪飘向远山', 2.32)
        }
        resonance.value.setComponent(j, q)
      }
    }
  }
}
