import * as T from 'three'
import { TAU, vec, seeded, rgb, damp } from './core.js'

// Ribbons of real light in the air. Each stroke is tapered in the direction of its trajectory.
export function starlight({ scene, city, clock, game, festival }) {
  const rnd = seeded(156),
    points = [],
    directions = [],
    stroke = [],
    pigment = []
  function add(p, dir, style, w, l, color, seed = rnd()) {
    points.push(...p.toArray())
    directions.push(...dir.toArray())
    stroke.push(style, w, l, seed)
    pigment.push(...rgb(color))
  }
  const amber = 0xffd458,
    jade = 0x84ffeb
  // A trail passing through the centres of all nine aerial gates.
  const curve = new T.CatmullRomCurve3(
    city.gates.map(g => g.p),
    true,
    'catmullrom',
    0.38
  )
  curve.arcLengthDivisions = 650
  for (let j = 0; j < 710; j++) {
    const t = j / 710,
      p = curve.getPointAt(t)
    p.x += rnd(-0.4, 0.4)
    p.y += rnd(-0.36, 0.36)
    p.z += rnd(-0.4, 0.4)
    add(p, curve.getTangentAt(t), 0, rnd(0.012, 0.063), rnd(0.1, 0.46), j % 3 ? amber : jade, t)
  }
  // Coils of fire and starlight over two of the shrines.
  for (const [type, x, y, z, r, c] of [
    [1, 55, 4.75, -13, 4.2, 0xff6c13],
    [2, 0, 22, -19.22, 4.25, 0xffcd47]
  ]) {
    for (let j = 0; j < 320; j++) {
      const a = (TAU * j) / 320,
        h = rnd(0.3, 1)
      add(vec(x, y, z), vec(a, h, r), type, rnd(0.018, 0.085), rnd(0.19, 0.71), j % 3 ? c : 0xffefa5)
    }
  }
  // The last guardian releases a meteor shower above the rim of mountains.
  for (let j = 0; j < 97; j++) {
    const a = rnd(0, TAU),
      d = rnd(78, 152)
    add(
      vec(d * Math.sin(a), rnd(50, 125), d * Math.cos(a)),
      vec(0.7, -0.9, 0.14 * Math.cos(a)).normalize(),
      3,
      rnd(0.04, 0.187),
      rnd(4, 16),
      j % 3 === 0 ? jade : 0xffde87
    )
  }
  // Golden shards trace two large, three-dimensional wind spirals, visible close to the cloud layer.
  for (let j = 0; j < 760; j++) {
    const theta = j * 0.025,
      side = j < 380 ? 1 : -1,
      r = 7 + (j % 380) * 0.115
    const p = vec(
      Math.sin(theta) * r + side * 20,
      48 + 0.24 * r + 3 * Math.sin(theta * 2.1),
      Math.cos(theta) * r + 7 * side
    )
    p.x += rnd(-1, 1)
    p.y += rnd(-0.65, 0.65)
    p.z += rnd(-1, 1)
    add(
      p,
      vec(Math.cos(theta), 0.25 * Math.cos(theta * 2.1), -Math.sin(theta)),
      4,
      rnd(0.024, 0.12),
      rnd(0.23, 1.7),
      j % 4 ? 0xffd069 : 0x85eeff
    )
  }
  const geom = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  geom.instanceCount = points.length / 3
  for (const [key, data, len] of [
    ['base', points, 3],
    ['dir', directions, 3],
    ['stroke', stroke, 4],
    ['pigment', pigment, 3]
  ])
    geom.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), len))
  const awaken = { value: vec() }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { clock, festival, awaken },
    vertexShader: `
    attribute vec3 base,dir,pigment;
    attribute vec4 stroke;
    uniform float clock,festival;
    uniform vec3 awaken;
    varying vec2 st;
    varying vec3 tint;
    varying float fade,kind;
    void main(){
      float t=clock;
      float u=stroke.w;
      vec3 p=base,v=dir;
      float a=0.;
      kind=stroke.x;
      if(kind<.5){
        p+=dir*2.8*fract(t*.75+u*16.);
        a=awaken.x*(.69+.23*sin(t*3.-u*185.));
      }else if(kind<2.5){
        float z=fract(u+t*(.103+.073*dir.y));
        float angle=dir.x+z*4.5+t*.5;
        float w=dir.z*(.38+.68*dir.y)*(.93+.16*sin(z*6.28));
        p+=vec3(sin(angle)*w,z*(kind>1.5?12.:8.),cos(angle)*w);
        v=normalize(vec3(cos(angle),.52,-sin(angle)));
        a=(kind>1.5?awaken.z:awaken.y)*sin(z*3.141593);
      }else if(kind<3.5){
        float r=fract(u+t*(.071+.08*u));
        p+=v*r*91.;
        a=festival*smoothstep(0.,.087,r)*(1.-smoothstep(.19,.39,r));
      }else{
        p+=v*2.63*sin(t*.43+u*5.);
        float d=length(cameraPosition-p);
        a=smoothstep(2.2,7.,d)*((1.-smoothstep(30.,74.,d))*(.46+.35*sin(t+u*22.))+.06*festival);
      }
      st=uv;
      tint=pigment;fade=a;
      vec3 side=normalize(cross(normalize(cameraPosition-p),v));
      vec3 world=p+side*position.y*stroke.y*3.27+v*position.x*stroke.z;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    varying vec2 st;
    varying vec3 tint;
    varying float fade,kind;
    void main(){
      float y=abs(st.y-.5)*2.;
      float x=kind>2.5&&kind<3.5?pow(st.x,2.4):pow(max(0.,sin(st.x*3.14159)),.62);
      float a=fade*max(0.,1.-y*y)*x;
      gl_FragColor=vec4(tint*a*1.28,1.);
    }`
  })
  const mesh = new T.Mesh(geom, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 16
  scene.add(mesh)
  return dt => {
    const u = awaken.value
    u.x = damp(u.x, +game.woken.has('eagle'), 2.3, dt)
    u.y = damp(u.y, +game.woken.has('cat'), 2.6, dt)
    u.z = damp(u.z, +game.woken.has('sun'), 1.9, dt)
  }
}
