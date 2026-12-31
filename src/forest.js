import { Spring } from './spring.js'
import { nightGarden } from './borealis.js'
import { clearings, flowers, landmarks } from './hollows.js'
import * as T from 'three'
import { Solids, seeded, vec, TAU, SEA, clamp } from './core.js'

const river = z => 5 + Math.sin(z * 0.087) * 4 + Math.sin(z * 0.034) * 7
function height(x, z) {
  const bank = clamp((Math.abs(x - river(z)) - 2.5) * 0.26, 0, 1)
  const hills = clamp((Math.abs(x) - 11) / 32, 0, 1)
  let pad = 1
  for (let i = 5; i < clearings.length; i++) {
    const [, u, v, , , air] = clearings[i]
    if (!air) pad = Math.min(pad, clamp(((x - u) ** 2 + (z - v + 5) ** 2 - 59) / 100, 0, 1))
  }
  return (
    SEA +
    (1 - pad) * 1.65 +
    pad *
      bank *
      (1.47 +
        0.36 * Math.sin(0.22 * x + 0.11 * z) +
        0.42 * Math.cos(z * 0.25) +
        hills * (3.4 + 2.3 * Math.cos(x * 0.16) * Math.sin(z * 0.1)))
  )
}
class Roots extends Solids {
  floor(x, z, y, r) {
    return Math.max(height(x, z), super.floor(x, z, y, r))
  }
}
export function forestWorld(app) {
  const scene = new T.Scene(),
    solids = new Roots(),
    rand = seeded(8423)
  const clock = app.clock
  const night = 0x182b51
  scene.background = new T.Color(night)
  scene.fog = new T.FogExp2(night, 0.022)
  scene.add(new T.HemisphereLight(0xffe5fb, 0x4f3c9b, 1.82))
  const light = new T.DirectionalLight(0xffd18e, 2.58)
  light.position.set(22, 35, -19)
  scene.add(light)
  const spring = { value: 0 }
  nightGarden(scene, clock, spring)
  // One shared stone texture supplies pigment variation. Project it in world
  // space for moss, in trunk space for bark, and along the vein of each leaf.
  function surface(kind) {
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: kind === 'soil' })
    mat.customProgramCacheKey = () => kind
    mat.onBeforeCompile = shader => {
      shader.uniforms.grain = { value: app.mat.uniforms.stone.value }
      shader.uniforms.breeze = clock
      const vary = 'varying vec3 worldPt; varying vec3 localPt; uniform float breeze;\n'
      shader.vertexShader =
        vary +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        localPt=position;
        #ifdef USE_INSTANCING
          worldPt=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          worldPt=position;
        #endif
        ${kind === 'leaf' ? 'transformed.y+=.041*position.z*position.z*sin(breeze*1.11+worldPt.x*.4+worldPt.z*.6);' : ''}
      `
        )
      shader.fragmentShader =
        vary +
        'uniform sampler2D grain;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 wp=worldPt;vec3 loc=localPt;
        vec2 coords=wp.xz*.082+wp.y*vec2(.013,.056);
        float dap=texture2D(grain,coords).r;
        float fine=texture2D(grain,coords*3.27).r;
        float patches=smoothstep(.04,.53,dap*.82+fine*.65);
        float pattern=.52+.97*patches;
        ${
          kind === 'leaf'
            ? `
          float rib=abs(loc.x);
          float blade=loc.z-rib*.52;
          float veins=pow(.5+.5*cos(79.*blade),7.);
          pattern*=.6+.71*loc.z+.23*veins+.32*(1.-smoothstep(.0,.012,rib));
          diffuseColor.rgb+=vec3(.022,.032,.002)*(veins+.34)*loc.z;
        `
            : kind === 'trunk' || kind === 'stem'
              ? `
          vec2 b=vec2(atan(loc.x,loc.z)*.83,wp.y*.064);
          pattern*=.52+1.4*texture2D(grain,b).r;
          pattern+=.32*pow(.5+.5*sin(b.x*51.+b.y*6.+dap*7.),4.);
        `
              : kind === 'soil'
                ? `
          pattern*=.65+texture2D(grain,wp.xz*.69).r*1.27;
          float pool=smoothstep(.1,.94,sin(wp.x*.93+wp.z*.54+fine*4.)*.64+cos(wp.z*.91)*.45);
          pattern+=.65*pool;
        `
                : ''
        }
        diffuseColor.rgb*=pattern;
      `
        )
    }
    return mat
  }
  const ground = new T.PlaneGeometry(230, 230, 200, 200)
  ground.rotateX(-Math.PI / 2)
  const pos = ground.attributes.position,
    colors = [],
    color = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z)
    pos.setY(i, y)
    const trail = Math.abs(x + 1.7 * Math.sin(0.19 * z)) < 2.2 && z > -25
    color.set(trail ? 0x7a8761 : y < -0.3 ? 0x2e7171 : 0x154638).multiplyScalar(rand(0.54, 1.14))
    colors.push(color.r, color.g, color.b)
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  ground.computeVertexNormals()
  scene.add(new T.Mesh(ground, surface('soil')))
  const water = new T.Mesh(
    new T.PlaneGeometry(235, 235),
    new T.ShaderMaterial({
      uniforms: { clock },
      vertexShader: `varying vec3 p;void main(){ p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 p;uniform float clock;
    void main(){vec2 q=p.xz;float t=clock*.7;
    float n=sin(q.y*6.+1.6*sin(q.x*2.1+q.y+t)+t*1.3)+.6*sin(q.y*13.+q.x*2.-t)+.29*sin(q.y*29.+t);
    float l=exp(-.27*abs(q.x-5.-3.*sin(q.y*.31)+n));
    vec3 c=mix(vec3(.06,.065,.28),vec3(.04,.76,.79),l)+vec3(.56,.78,.52)*smoothstep(1.17,1.81,n)*l;
    gl_FragColor=vec4(mix(c,vec3(.095,.17,.32),smoothstep(9.,86.,distance(p,cameraPosition))),1.);}`
    })
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = -0.8
  scene.add(water)
  // Broad, arching leaves. Each side catches light separately along a raised midrib.
  const leaf = new T.BufferGeometry(),
    p = [],
    idx = []
  for (let i = 0; i <= 6; i++) {
    const t = i / 6,
      w = 0.012 + 0.49 * Math.sin(Math.PI * t) ** 0.66,
      y = 0.45 * t - 0.68 * t * t
    p.push(-w, y, t, 0, y + 0.14 * w, t, w, y, t)
    if (i) {
      const j = i * 3
      idx.push(j - 3, j, j + 1, j - 3, j + 1, j - 2, j - 2, j + 1, j + 2, j - 2, j + 2, j - 1)
    }
  }
  leaf.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  leaf.setIndex(idx)
  leaf.computeVertexNormals()
  const geo = {
    leaf,
    trunk: new T.CylinderGeometry(0.37, 0.54, 1, 8),
    rock: new T.DodecahedronGeometry(0.55, 0),
    ball: new T.SphereGeometry(0.5, 9, 6),
    cone: new T.ConeGeometry(0.55, 1, 7),
    stem: new T.CylinderGeometry(0.5, 0.5, 1, 5)
  }
  const groups = {},
    axis = vec(0, 1, 0),
    obj = new T.Object3D()
  function add(type, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, lit = false) {
    const key = type + (lit ? 'Lit' : '')
    const list = (groups[key] ??= { type, lit, items: [] })
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.updateMatrix()
    list.items.push([obj.matrix.clone(), c])
  }
  function branch(a, b, w, c, kind = 'trunk') {
    const diff = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5)
    const q = new T.Quaternion().setFromUnitVectors(axis, diff.clone().normalize())
    const e = new T.Euler().setFromQuaternion(q, 'YXZ')
    add(kind, mid.x, mid.y, mid.z, w, diff.length() + 0.06, w, c, e.x, e.y, e.z)
  }
  const pick = list => list[Math.floor(rand(0, list.length))]
  const greens = [0x078a82, 0x11446c, 0x25a882, 0x477944, 0x2c385f, 0x94c052, 0x0d929b, 0x5250a0, 0x118069]
  function fern(x, y, z, size, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + size,
        len = size * rand(0.65, 1.2)
      add('leaf', x, y, z, len * rand(0.16, 0.41), len, len, pick(greens), -rand(0.41, 1.67), a, 0.07)
    }
  }
  function blossom(x, y, z, s, c) {
    for (let j = 0; j < 13; j++) {
      const l = s * (j < 8 ? 1 : 0.73)
      add('leaf', x, y, z, l * 0.49, l, l, c, (j < 8 ? -0.57 : -1.22) + rand(-0.14, 0.14), j * 2.4, 0, true)
    }
    add('ball', x, y + 0.37 * s, z, 0.48 * s, 0.5 * s, 0.48 * s, 0xffdf69, 0, 0, 0, true)
  }
  function safe(x, z, r = 3) {
    return (
      Math.abs(x) < r + 1 ||
      Math.abs(x - river(z)) < r + 2 ||
      (z < -3 && z > -34 && Math.abs(x) < 12) ||
      [...clearings.map(q => [q[1], q[2]]), ...flowers].some(([u, v]) => Math.hypot(u - x, v - z) < r + 2)
    )
  }
  const crowns = []
  function tree(x, z, s) {
    const y = height(x, z),
      h = s * rand(7, 11),
      a = vec(x, y - 0.58, z)
    solids.add(x, y + h * 0.43, z, s * 1.07, h * 0.92, s * 1.07)
    const top = vec(x + s * rand(-1, 1), y + h, z + s * rand(-1, 1))
    branch(a, top, s * 1.51, 0x243930)
    for (let k = 0; k < 7; k++) {
      const dir = k * 2.399 + s,
        dx = Math.cos(dir),
        dz = Math.sin(dir)
      const foot = vec(x + dx * 2.2 * s, 0, z + dz * 2.2 * s)
      foot.y = height(foot.x, foot.z) - 0.38
      branch(a.clone().add(vec(0, s * 2.7, 0)), foot, 0.54 * s, k % 2 ? 0x345039 : 0x25332e)
      const start = a.clone().lerp(top, rand(0.47, 0.9)),
        end = start.clone().add(vec(dx * 3.1 * s, rand(1.1, 3.2) * s, dz * 3.1 * s))
      branch(start, end, 0.48 * s, 0x283427)
      if (!(end.z < 34 && end.z > -22 && Math.abs(end.x - 3) < s * 2.05 + 2.3))
        add(
          'rock',
          end.x,
          end.y,
          end.z,
          s * 5.3,
          s * 2.42,
          s * 4.5,
          pick([0x173754, 0x192d54, 0x205862, 0x343576]),
          0,
          dir,
          0.16
        )
      if (k === 1 || k === 5) crowns.push([end, s])
      if (k % 3 === 0) {
        const length = rand(0.9, 4.9) * s
        add('stem', end.x, end.y - length * 0.5, end.z, 0.055, length, 0.055, 0x6d8934)
        for (let j = 0; j < 7; j++)
          add(
            'leaf',
            end.x,
            end.y - (length * (j + 1)) / 8,
            end.z,
            0.25,
            0.52,
            0.42,
            0x5f9a47,
            0.6,
            dir + j * 2.79
          )
      }
      fern(start.x + 0.43 * s * dx, start.y, start.z + 0.43 * s * dz, 0.92 * s, 4)
    }
  }
  for (let i = 0; i < 340; i++) {
    const x = rand(-103, 103),
      z = rand(-102, 103)
    if (
      safe(x, z) ||
      (z < 34 && z > -40 && Math.abs(x) < 16) ||
      clearings.some(([, u, v, , , air]) => !air && Math.hypot(x - u, z - v + 5) < 14)
    )
      continue
    tree(x, z, rand(1.05, 2.7))
  }
  for (const [x, z, s] of [
    [-7, 27, 1.62],
    [8, 24, 1.41],
    [-13, 10, 2.1],
    [16, 4, 2.3],
    [-45, -29, 3.4],
    [-14, -24, 1.8]
  ])
    tree(x, z, s)
  for (let j = 0; j < 2750; j++) {
    const x = rand(-90, 90),
      z = rand(-92, 91)
    if (!safe(x, z, 1.28) && !clearings.some(([, u, v]) => Math.hypot(x - u, z - v + 5) < 5))
      fern(x, height(x, z) - 0.08, z, rand(0.48, 2.74), 7)
  }
  for (let j = 0; j < 290; j++) {
    const s = j % 2 ? 1 : -1,
      z = rand(-32, 47),
      x = s * rand(2.8, 11),
      y = height(x, z)
    if (y < -0.31) continue
    fern(x, y, z, rand(0.56, 2.22))
    if (j % 3 === 0)
      blossom(x, y + rand(0.44, 1.32), z, rand(0.24, 0.62), pick([0xff612f, 0xffaf34, 0xffb8a6, 0xd93d48]))
  }
  const sprites = []
  function glow(x, y, z, s, c, intensity) {
    sprites.push([x, y, z, s, c, intensity])
  }
  for (let j = 0; j < 365; j++) {
    const z = rand(-86, 90),
      x = river(z) + rand(-3.61, 3.61),
      s = rand(0.26, 1.29)
    add('ball', x, -0.784, z, s, 0.034, s * 0.89, pick(greens))
    if (j % 7 === 0) blossom(x, -0.77, z, 0.42, 0xf792b3)
  }
  // Walk-through geode cave, with roots over the mouth and crystal chimneys.
  for (let i = 0; i < 11; i++) {
    const z = -5 - i * 2.06
    for (let j = 0; j <= 12; j++) {
      const theta = (j * Math.PI) / 12,
        x = Math.cos(theta) * 8,
        y = Math.sin(theta) * 9
      add(
        'rock',
        x,
        y,
        z,
        rand(3.8, 6),
        rand(4.6, 6.2),
        4.4,
        pick([0x142f35, 0x263e44, 0x173539, 0x3d5345]),
        rand(-0.3, 0.3),
        rand(-0.4, 0.4),
        0.3
      )
      if (j < 3 || j > 9) {
        const len = rand(0.8, 3.2)
        add('cone', x * 0.74, y - 0.24, z, 0.45, len, 0.59, 0x38abac, 0.18, 0.07, x * 0.069, true)
        if (j === 1 && i % 3 === 1) glow(x * 0.74, y, z, 5, 0x42ffdf, 0.47)
      }
      if (j > 2 && j < 10 && rand() > 0.42)
        add('cone', x, y - 2.6, z, 0.71, rand(1.2, 3.4), 0.71, 0x29867f, Math.PI, 0, 0.09, true)
    }
    for (const side of [-1, 1]) solids.add(side * 7.86, 2, z, 4, 7, 2.1)
    solids.add(0, 8.7, z, 13, 3.7, 2.15)
    fern(rand(-6, 6), 11, z, 2.6)
  }
  for (let i = 0; i < 130; i++) {
    const z = rand(-27, 34),
      x = rand(2.5, 5.3) * (i % 2 ? 1 : -1),
      y = height(x, z),
      size = rand(0.24, 0.87)
    add('stem', x, y + size * 0.45, z, 0.11 * size, size, 0.11 * size, 0x9db99c)
    add(
      'ball',
      x,
      y + size * 0.89,
      z,
      0.81 * size,
      0.42 * size,
      0.81 * size,
      i % 3 ? 0x56ede9 : 0xf9c454,
      0,
      0,
      0,
      true
    )
    if (i % 4 === 0) glow(x, y + size, z, 1.7, 0x62fee5, 0.45)
  }
  const seeds = []
  for (const [x, z, c] of flowers) {
    const y = height(x, z)
    fern(x, y, z, 1.9)
    add('ball', x, y + 1.1, z, 0.68, 0.72, 0.68, 0xffda69, 0, 0, 0, true)
    glow(x, y + 1.1, z, 4.4, c, 0.46)
    seeds.push({ p: vec(x, y + 2.26, z), c })
  }
  // A doorway on the far end of the path leads back to the lake.
  const door = vec(0, height(0, 54) + 2.1, 54)
  for (let i = 0; i < 26; i++) {
    const t = (i * TAU) / 26
    add('rock', Math.sin(t) * 2.39, door.y + Math.cos(t) * 2.39, 54, 0.69, 0.79, 0.85, 0x435548, 0, 0, -t)
    add(
      'ball',
      Math.sin(t) * 2.06,
      door.y + Math.cos(t) * 2.06,
      53.72,
      0.18,
      0.18,
      0.18,
      0xffe59d,
      0,
      0,
      0,
      true
    )
  }
  glow(0, door.y, 54, 6.4, 0xffcc62, 0.66)
  // Moss-covered stepping stones, cross-grain fibres and banks of reed grass.
  const rnd = seeded(532)
  for (let i = 0; i < 340; i++) {
    const z = rnd(-26, 51),
      x = -1.69 * Math.sin(0.19 * z) + rnd(-2.68, 2.68)
    const y = height(x, z),
      w = rnd(0.13, 1.26)
    if (y > -0.58)
      add(
        'rock',
        x,
        y + 0.012,
        z,
        w,
        0.145,
        w * rnd(0.5, 0.87),
        pick([0x405c44, 0x809473, 0x46776a, 0x608663]),
        0.05,
        rnd(0, 3),
        0.05
      )
  }
  for (let i = 0; i < 2800; i++) {
    const z = rnd(-37, 56),
      x = rnd(-24, 24),
      y = height(x, z)
    if (y < -0.65 || Math.abs(x + 1.7 * Math.sin(0.19 * z)) < 1.55) continue
    for (let k = 0; k < 3; k++)
      add(
        'leaf',
        x,
        y - 0.04,
        z,
        0.08,
        rnd(0.21, 0.47),
        rnd(0.23, 0.7),
        pick(greens),
        rnd(-1.6, -0.8),
        k * 2.4 + z
      )
  }
  for (let i = 0; i < 96; i++) {
    const z = rnd(-32, 39),
      x = rnd(-6.8, 6.8),
      y = height(x, z)
    if (y < -0.5) continue
    add('leaf', x, y + 0.06, z, 0.19, 0.12, 0.32, pick([0x9e762c, 0xeda02a, 0xb1681a]), 0, rnd(0, TAU))
  }
  // Cascades of suspended fruit catch the light below the canopy.
  for (const [x, z] of [
    [-8, 18],
    [7, 13],
    [-5, 2],
    [11, 24],
    [-42, -23],
    [-35, -26],
    [6, 44],
    [-7, -31]
  ]) {
    for (let j = 0; j < 12; j++) {
      const a = rnd(0, TAU),
        r = rnd(0.5, 4.3),
        u = x + r * Math.cos(a),
        v = z + r * Math.sin(a),
        y = rnd(2.9, 11)
      add('stem', u, (y + 18) / 2, v, 0.037, 18 - y, 0.037, 0x517147)
      add('ball', u, y, v, 0.17, 0.48, 0.17, j % 3 ? 0xffcb55 : 0xff9646, 0, 0, 0, true)
      for (let i = 0; i < 9; i++)
        add('leaf', u, y + 0.27 + 0.34 * i, v, 0.18, 0.29, 0.36, pick(greens), 0.6, i * 2.4)
    }
  }
  // Above the mist, the same dream flowers open on the crown of each kapok.
  for (const [end, s] of crowns) {
    const { x, y, z } = end
    if (Math.hypot(x, z - 22) < 18 || Math.hypot(x, z) > 86) continue
    const top = y + s * 1.35
    const c = pick([0xff9360, 0xffa442, 0xf7563b, 0xffcf67, 0x57edc4])
    fern(x, top - 0.16, z, s * 1.18, 7)
    blossom(x, top, z, s * 0.83, c)
    glow(x, top + s * 0.61, z, s * 2.7, c, 0.72)
  }
  for (let i = 0; i < 820; i++) {
    const x = rand(-72, 72),
      z = rand(-72, 72)
    glow(x, rand(18, 50), z, rand(0.12, 0.38), pick([0xffce68, 0xfff597, 0x6efff9]), 1.2)
  }
  landmarks({ add, branch, glow, fern, blossom, height, solids })
  const glowMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide })
  // Group dense foliage spatially. Hidden cells cost neither vertex work nor
  // material changes. Share the material across all cells of the same species.
  const undergrowth = []
  for (const { type, lit, items: parts } of Object.values(groups)) {
    const material = lit ? glowMaterial : surface(type)
    const cells = new Map()
    for (const item of parts) {
      const m = item[0].elements
      const id =
        parts.length < 900 ? 'all' : Math.floor((m[12] + 111) / 44) + 8 * Math.floor((m[14] + 111) / 44)
      if (!cells.has(id)) cells.set(id, [])
      cells.get(id).push(item)
    }
    for (const [id, items] of cells) {
      const mesh = new T.InstancedMesh(geo[type], material, items.length)
      items.forEach(([matrix, c], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.set(c))
      })
      scene.add(mesh)
      if (id !== 'all') {
        mesh.computeBoundingSphere()
        undergrowth.push(mesh)
      }
    }
  }
  // Curved petals pivot independently in two rings when a bud is touched.
  const petals = new T.InstancedMesh(leaf, glowMaterial, seeds.length * 18)
  petals.frustumCulled = false
  for (let i = 0; i < petals.count; i++) {
    const s = seeds[Math.floor(i / 18)]
    petals.setColorAt(i, color.set(s.c).multiplyScalar(0.61 + (0.38 * (i % 3)) / 2))
  }
  scene.add(petals)
  const floats = new T.Group()
  const lit = new Set()
  try {
    for (const i of JSON.parse(localStorage.getItem('starfall.lilies') || '[]')) if (seeds[i]) lit.add(i)
  } catch {}
  for (const s of seeds) {
    s.mesh = new T.Mesh(
      new T.OctahedronGeometry(0.39),
      new T.MeshBasicMaterial({ color: s.c, wireframe: true })
    )
    floats.add(s.mesh)
    s.lamp = new T.PointLight(s.c, 15, 12, 1.4)
    s.lamp.position.copy(s.p)
    floats.add(s.lamp)
  }
  scene.add(floats)
  const points = [],
    palette = [],
    props = []
  for (let i = 0; i < 1300; i++) {
    const x = rand(-69, 69),
      z = rand(-65, 67)
    glow(x, height(x, z) + rand(0.35, 10), z, rand(0.05, 0.25), pick([0xffe977, 0x65ffda, 0xfaffc3]), 0.95)
  }
  for (const [x, y, z, size, c, a] of sprites) {
    points.push(x, y, z)
    palette.push(...color.set(c).toArray())
    props.push(size, a)
  }
  const dots = new T.BufferGeometry()
  for (const [key, data, size] of [
    ['position', points, 3],
    ['hue', palette, 3],
    ['params', props, 2]
  ])
    dots.setAttribute(key, new T.Float32BufferAttribute(data, size))
  const swarm = new T.Points(
    dots,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock, size: { value: 800 }, bloom: { value: 0 } },
      vertexShader: `attribute vec3 hue;attribute vec2 params;uniform float clock,size,bloom;varying vec3 col;
    void main(){
      float t=clock*.73+position.z;vec3 p=position;
      if(params.x<.5)p+=vec3(cos(t),sin(t*.78),sin(t*1.3))*(.8+bloom);
      vec4 view=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(params.x*size/max(1.,-view.z),1.,310.);
      col=hue*params.y*(.78+.21*sin(t*2.1))*(1.-smoothstep(18.,73.,-view.z));
    }`,
      fragmentShader: `varying vec3 col;void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(col,a*a);}`
    })
  )
  scene.add(swarm)
  const butterflies = new T.InstancedMesh(leaf, glowMaterial, 96)
  butterflies.frustumCulled = false
  for (let i = 0; i < 96; i++) butterflies.setColorAt(i, color.set(i % 4 < 2 ? 0xffaf43 : 0x5affd1))
  scene.add(butterflies)
  const forest = {
    scene,
    solids,
    seeds,
    lit,
    door,
    move(index) {
      const [, x, z, yaw, pitch, air] = clearings[index]
      app.player.warp({ x, z, y: air ?? height(x, z) + 0.03, yaw, pitch })
      app.player.flying = !!air
      app.player.grounded = !air
    },
    nearest() {
      const pos = app.player.pos
      if (pos.distanceTo(door) < 8) return 3
      return seeds.findIndex(s => pos.distanceTo(s.p) < 8.7)
    },
    activate(i) {
      if (i === 3) return app.game.journey.world(false)
      if (i < 0) return app.ui.notify('循着溪水寻找悬着晶石的花，按 M 查看地标')
      const s = seeds[i]
      const last = lit.size
      lit.add(i)
      try {
        localStorage.setItem('starfall.lilies', JSON.stringify([...lit]))
      } catch {}
      app.game.sound.ignite(['bird', 'wind', 'eagle'][i], 0, last === 2 && lit.size === 3)
      app.ui.notify(
        lit.size === 3 ? '三朵梦花已开，金蝶飞向月光' : flowers[i][3] + '绽放了  ·  梦花 ' + lit.size + ' / 3'
      )
      s.pulse = 1
      forest.quest.pollen(i)
    },
    update(dt) {
      forest.quest.update(dt)
      butterflies.visible = !forest.quest.game
      const t = clock.value
      scene.fog.density = 0.019 - 0.009 * clamp((app.camera.position.y - 12) / 20, 0, 1)
      for (const mesh of undergrowth)
        mesh.visible =
          app.camera.position.distanceTo(mesh.boundingSphere.center) - mesh.boundingSphere.radius <
          1.98 / scene.fog.density
      swarm.material.uniforms.size.value = app.canvas.height
      swarm.material.uniforms.bloom.value = lit.size === 3 ? 1 : 0
      seeds.forEach((s, i) => {
        s.pulse = Math.max(0, (s.pulse || 0) - dt * 0.6)
        const target = lit.has(i) ? 1 : 0
        s.open ??= target
        s.open += (target - s.open) * (1 - Math.exp(-dt * 3.15))
        obj.position.copy(s.p)
        obj.position.y -= 1.71
        for (let k = 0; k < 18; k++) {
          const outer = k < 10,
            l = (outer ? 1.5 : 1.08) * (1 + s.open * 0.38 + s.pulse * 0.06)
          const angle = outer ? -0.95 + 0.63 * s.open : -1.41 + 0.62 * s.open
          obj.rotation.set(angle + 0.05 * Math.cos(t + k), k * (outer ? TAU / 10 : TAU / 8) + i, 0, 'YXZ')
          obj.scale.set(l * 0.52, l, l)
          obj.updateMatrix()
          petals.setMatrixAt(i * 18 + k, obj.matrix)
        }
        s.mesh.rotation.y = t
        s.mesh.position.copy(s.p)
        s.mesh.position.y += 0.21 * Math.sin(t * 1.48 + i)
        s.mesh.scale.setScalar(1 + s.pulse)
        s.mesh.material.color.set(lit.has(i) ? 0xffeb87 : s.c)
        s.lamp.intensity = (lit.has(i) ? 38 : 15) + s.pulse * 36
      })
      petals.instanceMatrix.needsUpdate = true
      for (let i = 0; i < 48; i++) {
        const a = t * 0.42 + i * 2.4,
          r = 1.4 + (i % 7) * 0.55
        const anchor = lit.size === 3 && i < 18 ? app.player.pos : seeds[i % 3].p
        obj.position.set(
          anchor.x + r * Math.sin(a),
          anchor.y + 1.1 + Math.sin(a * 2.4) + (i % 4) * 0.33,
          anchor.z + Math.cos(a) * r
        )
        for (let j = 0; j < 2; j++) {
          obj.scale.set(0.33, 0.39, 0.4)
          obj.rotation.set(-0.81 + 0.61 * Math.cos(11 * t + i), a + (j ? 1 : -1) * 1.54, 0, 'YXZ')
          obj.updateMatrix()
          butterflies.setMatrixAt(i * 2 + j, obj.matrix)
        }
      }
      butterflies.instanceMatrix.needsUpdate = true
    }
  }
  forest.quest = new Spring(app, forest, height, spring)
  return forest
}
