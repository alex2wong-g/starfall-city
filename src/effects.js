import * as T from 'three'
import { createBatch, compose } from './paint.js'
import { TAU, vec, rgb, seeded } from './core.js'

// Camera-facing flames and soft light, anchored in 3D and occluded by stone.
function planes(material, count) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  g.instanceCount = count
  for (const [name, n] of [
    ['anchor', 3],
    ['params', 4],
    ['hue', 3]
  ]) {
    g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(count * n), n))
  }
  const m = new T.Mesh(g, material)
  m.frustumCulled = false
  return m
}
function makeGlows(scene, clock, city) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    attribute vec3 anchor,hue;
    attribute vec4 params;
    uniform float clock;
    varying vec2 st;
    varying vec3 c;
    void main(){
      st=position.xy*2.;
      vec4 p=viewMatrix*vec4(anchor,1.);
      float f=clock*6.+params.w;
      float wave=mix(1.+.13*sin(clock*1.3+params.w),.95+.08*sin(f)+.09*sin(f*2.15),params.z);
      p.xy+=position.xy*params.x*wave;
      p.z+=min(.41,params.x*.082);
      c=hue*params.y*wave*(1.-smoothstep(59.,145.,-p.z))*smoothstep(-.02,.6,-p.z);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec2 st;
    varying vec3 c;
    void main(){
      float r=length(st);
      float a=pow(max(0.,1.-r),3.)*.55+.23*exp(-r*r*30.);
      gl_FragColor=vec4(c*a,1.);
    }`
  })
  const glows = planes(mat, city.halos.length)
  glows.renderOrder = 17
  const { anchor, params, hue } = glows.geometry.attributes
  function refresh() {
    city.halos.forEach((h, i) => {
      anchor.setXYZ(i, h.p.x, h.p.y, h.p.z)
      params.setXYZW(i, h.visible ? h.size : 0, h.amount, h.type, i * 2.6)
      hue.setXYZ(i, ...rgb(h.color))
    })
    hue.needsUpdate = params.needsUpdate = anchor.needsUpdate = true
  }
  scene.add(glows)
  refresh()
  return refresh
}
function makeFlames(scene, clock, city, blocky) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock, blocky },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
    attribute vec3 anchor;
    attribute vec4 params;
    uniform float clock;
    varying vec2 st;
    varying float t;
    void main(){
      t=clock*3.7+params.w;
      vec4 p=viewMatrix*vec4(anchor+vec3(0.,params.x*.47,0.),1.);
      p.xy+=position.xy*params.x*vec2(1.21,1.62+.11*sin(t*3.1));
      st=vec2(uv.x*2.-1.,uv.y*1.25-.13);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec2 st;
    varying float t;
    uniform bool blocky;
    float lick(float x,float y,float k){
      float bend=.126*sin(y*7.-t*1.41+k)+.096*sin(y*13.-t*2.04+k);
      x-=bend*y*1.92;
      float w=(.56+.082*cos(y*14.-t*3.+k))*(1.-smoothstep(.12,1.03,y));
      return smoothstep(-.05,.07,w-abs(x)) * smoothstep(-.14,.048,y)*(1.-smoothstep(.85,1.02,y));
    }
    void main(){
      vec2 p=st;
      if(blocky) p=(floor(p*vec2(8.,15.))+.5)/vec2(8.,15.);
      float y=p.y*(1.11+.11*cos(t*2.1)+.066*sin(t*1.25));
      float a=lick(p.x,y,0.);
      a=max(a,.86*lick((p.x-.45)*1.75,y*1.44,1.4));
      a=max(a,.91*lick((p.x+.46)*1.83,y*1.71,3.8));
      float core=lick(p.x*1.59,y*1.51,.13);
      vec3 ink=mix(vec3(1.,.32,.004),vec3(1.,.86,.12),a*(1.-.65*y));
      ink=mix(ink,vec3(1.,1.,.67),core);
      if(blocky) ink=floor(ink*6.+.5)/6.;
      gl_FragColor=vec4(ink,clamp(a+core,0.,1.));
    }`
  })
  const flames = planes(mat, city.fires.length)
  flames.renderOrder = 14
  const { anchor, params } = flames.geometry.attributes
  city.fires.forEach(({ x, y, z, s, seed }, i) => {
    anchor.setXYZ(i, x, y, z)
    params.setXYZW(i, s, 0, 0, seed)
  })
  scene.add(flames)
}

function dust(scene, clock, city, festival) {
  const rand = seeded(613),
    pos = [],
    params = [],
    colors = []
  function add(x, y, z, scale, c, style = 0) {
    pos.push(x, y, z)
    params.push(scale, rand(0, 6.28), rand(0.3, 1), style)
    colors.push(...rgb(c))
  }
  for (let i = 0; i < 1750; i++) {
    const x = rand(-87, 87),
      z = rand(-80, 85)
    add(
      x,
      city.solids.floor(x, z, 40) + rand(0.25, 5.42),
      z,
      rand(0.026, 0.121),
      rand() > 0.23 ? 0xffd652 : 0x66f4ff
    )
  }
  for (let i = 0; i < 130; i++)
    add(rand(-8.5, 8.5), rand(0.26, 6.23), rand(0.3, 38), rand(0.017, 0.073), i % 4 ? 0xffcb4c : 0x50ffff)
  for (const { x, y, z, s } of city.fires)
    for (let i = 0; i < 19; i++) add(x, y + 0.3 * s, z, rand(0.017, 0.076) * s, 0xffb22c, 1)
  for (let i = 0; i < 1450; i++) {
    const a = rand(0, TAU),
      b = rand(0.046, 1.54),
      r = rand(136, 203)
    add(
      Math.sin(a) * r * Math.cos(b),
      r * Math.sin(b),
      Math.cos(a) * r * Math.cos(b),
      rand(0.099, 0.71),
      i % 3 ? 0xffdb7c : 0xd0ffff,
      2
    )
  }
  for (const altar of city.altars) {
    for (let j = 0; j < 28; j++)
      add(altar.center.x, altar.center.y, altar.center.z, rand(0.038, 0.135), altar.color, 3)
  }
  for (let i = 0; i < 760; i++) {
    const a = i * 0.3,
      r = rand(16, 82)
    add(Math.cos(a) * r, rand(0, 59), Math.sin(a) * r, rand(0.16, 0.51), i % 3 === 0 ? 0xffed9c : 0xffc442, 4)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('params', new T.Float32BufferAttribute(params, 4))
  g.setAttribute('hue', new T.Float32BufferAttribute(colors, 3))
  const size = { value: 740 }
  const particles = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { clock, size, festival },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
    attribute vec3 hue;
    attribute vec4 params;
    uniform float clock,size,festival;
    varying vec3 c;
    varying float star;
    void main(){
      vec3 p=position;
      float u=params.y,t=clock*params.z+u;
      float f=.6+.4*sin(t*2.46+u);
      star=0.;
      if(params.w<.5){
        p+=vec3(.38*sin(t*1.21),.47*cos(t),.45*sin(.94*t));
      }else if(params.w<1.5){
        float v=fract(t*.86);
        p+=vec3(sin(t*5.4)*(.42+.28*v),v*1.97,cos(u)*.48);
        f=1.-v*v;
      }else if(params.w<2.5){
        star=step(.51,params.x);
        p+=cameraPosition*.77;
      }else if(params.w<3.5){
        p+=vec3(1.86*cos(t),3.4*fract(.21*t)-1.51,1.86*sin(t));
      }else{
        float h=fract(t*.078);
        p.y=51.-h*45.;p.x+=h*12.;
        star=1.;f*=festival;
      }
      vec4 v=viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(size*params.x*3.58/(-v.z),1.4,43.);
      gl_Position=projectionMatrix*v;
      c=hue*f*smoothstep(.03,.61,-v.z);
    }`,
      fragmentShader: `
    varying vec3 c;
    varying float star;
    void main(){
      vec2 d=abs(gl_PointCoord-.5)*2.;
      float r=length(d);
      float a=pow(max(0.,1.-r),3.)+.97*(1.-smoothstep(.02,.31,r));
      if(star>.5)a+=pow(max(0.,1.-min(d.x,d.y)),14.)*(1.-max(d.x,d.y));
      gl_FragColor=vec4(c*a,1.);
    }`
    })
  )
  particles.frustumCulled = false
  particles.renderOrder = 18
  scene.add(particles)
  return size
}

const matrix = new T.Matrix4()
class Debris {
  constructor(scene, mat) {
    this.items = []
    this.count = 540
    this.mesh = createBatch('box', mat, this.count)
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
    this.random = seeded(9121)
  }
  burst(point, color, count = 23, power = 1, collect = false) {
    const rnd = this.random
    for (let i = 0; i < count; i++) {
      const a = rnd(0, TAU),
        v = power * rnd(1.01, 4.33),
        age = rnd(0.76, 1.68)
      const spark = i % 3 === 0 || collect
      const p = point.clone().add(vec(rnd(-0.24, 0.24), rnd(-0.21, 0.21), rnd(-0.24, 0.24)))
      this.items.push({
        pos: p,
        velocity: vec(Math.cos(a) * v, rnd(1.6, 7.1) * power, Math.sin(a) * v),
        size: rnd(0.067, 0.21) * (spark ? 0.43 : 1),
        color: spark ? [1, 0.78, 0.19] : rgb(color),
        spark,
        spin: rnd(-7.6, 7.6),
        age,
        life: age,
        collect: collect || i % 5 === 0
      })
    }
    if (this.items.length > this.count) this.items.splice(0, this.items.length - this.count)
  }
  update(dt, player, city) {
    const { mesh, items } = this,
      { finish, pigment } = mesh.geometry.attributes
    let n = 0
    for (const it of items) {
      it.life -= dt
      if (it.life <= 0) continue
      const { pos: p, velocity: v, spin, life, spark } = it
      if (it.collect && life < 0.66) {
        const target = player.pos.clone()
        target.y = player.eyeY - 0.22
        p.lerp(target, Math.min(1, (dt * 4) / life))
      } else {
        const floor = city.solids.floor(p.x, p.z, p.y + 0.11)
        v.y -= dt * (it.collect ? 6.7 : 14.4)
        p.addScaledVector(v, dt)
        if (p.y < floor + 0.03) {
          p.y = floor + 0.03
          v.y = Math.abs(v.y) * 0.38
          v.x *= 0.72
          v.z *= 0.72
        }
      }
      // Avoid blowing up a shard to fill the screen as it reaches the eye.
      const d = Math.hypot(p.x - player.pos.x, p.y - player.eyeY, p.z - player.pos.z)
      if (d < 0.32) continue
      const s = it.size * Math.min(1, life * 2.8, (d - 0.31) / 1.5),
        a = life * spin
      compose(matrix, p.x, p.y, p.z, s, s * (spark ? 1.85 : 1.24), s * 0.79, [a, a * 2, a * 0.69])
      mesh.setMatrixAt(n, matrix)
      pigment.setXYZ(n, ...it.color)
      finish.setXYZW(n, spark ? 1.18 : 0.34, 6, life, 0)
      items[n++] = it
    }
    items.length = n
    mesh.count = n
    if (n) {
      mesh.instanceMatrix.needsUpdate = finish.needsUpdate = pigment.needsUpdate = true
    }
  }
}
export function effects(app) {
  const { scene, city, clock, festival, mat } = app
  const refresh = makeGlows(scene, clock, city)
  makeFlames(scene, clock, city, app.blocky)
  const pixels = dust(scene, clock, city, festival)
  const debris = new Debris(scene, mat)
  function update(dt) {
    pixels.value = app.canvas.height * 0.81
    debris.update(dt, app.player, city)
  }
  return { update, refresh, debris }
}
