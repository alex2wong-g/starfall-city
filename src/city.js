import { Builder } from './paint.js'
import { Solids, vec, GUARDIANS, tint, TAU, seeded, SEA } from './core.js'

const gold = 0xe3a538,
  shine = 0xffcd56,
  sun = 0xffed8c,
  teal = 0x20989f,
  jade = 0x166576,
  red = 0x993d24,
  blue = 0x294877,
  lapis = 0x1b3459,
  dark = 0x12203a,
  basalt = 0x263c5a,
  slate = 0x50617c,
  white = 0xffffff,
  night = 0x0e1829
const S = [-1, 1]
const pitch90 = [Math.PI / 2, 0, 0]
export class City extends Builder {
  constructor(scene, mat, field) {
    super(scene, mat)
    this.field = field
    this.rand = seeded(8733)
    this.ruinRand = seeded(23171)
    this.solids = new Solids()
    this.breakables = []
    this.altars = []
    this.halos = []
    this.fires = []
    this.gates = []
    this.construct()
    this.aviary()
    // Keep the moving calendar in a separate batch so both render styles share the same joints.
    const animated = new Set(this.wheel.parts)
    this.build(this.parts.filter(p => !animated.has(p)))
    this.build(this.wheel.parts)
  }
  solid(x, y, z, w, h, d, color, glow = 0, style = 0) {
    this.solids.add(x, y, z, w, h, d)
    return this.box(x, y, z, w, h, d, color, 0, glow, style)
  }
  breakable(start, x, y, z, w, h, d, name, reward, color) {
    const b = this.solids.add(x, y, z, w, h, d, {
      name,
      reward,
      color,
      pieces: this.parts.slice(start),
      id: [name, x, y, z].map(k => (typeof k === 'number' ? k.toFixed(2) : k)).join('/')
    })
    this.breakables.push(b)
    return b
  }
  halo(x, y, z, size, color, amount = 1, type = 0) {
    const h = { p: vec(x, y, z), size, color, amount, type, visible: true }
    this.halos.push(h)
    return h
  }
  light(x, y, z, r, c, strength = 1) {
    return this.field.stamp(x, y, z, r, c, strength)
  }
  shade(x, y, z, r, strength = 1) {
    return this.field.stamp(x, y, z, r, 0, strength, Math.min(0.66, 2 / r))
  }
  pick(colors) {
    return colors[Math.floor(this.rand() * colors.length)]
  }
  band(x, y, z, w, h, d, n, glow = 0.17, col = white) {
    return this.box(x, y, z, w, h, d, col, 0, glow, n)
  }
  // A paved platform. The lower layer carries the player, the individual slabs give the edges relief.
  platform(x, y, z, w, d, pave = true) {
    this.solid(x, y - 1.65, z, w, 3.08, d, lapis)
    this.box(x, y - 0.56, z, w + 0.05, 0.105, d + 0.05, teal, 0, 0.19)
    this.box(x, y - 0.375, z, w + 0.12, 0.24, d + 0.12, slate)
    this.solids.add(x, y - 0.1, z, w, 0.2, d)
    if (!pave) {
      this.box(x, y - 0.127, z, w, 0.25, d, basalt)
      return
    }
    const nx = Math.ceil(w / 2.65),
      nz = Math.ceil(d / 2.37)
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        this.box(
          x - w / 2 + ((i + 0.5) * w) / nx,
          y - 0.13,
          z - d / 2 + ((j + 0.5) * d) / nz,
          w / nx - 0.012,
          0.258,
          d / nz - 0.012,
          tint(this.pick([0x394d6d, 0x3d5671, 0x495e78, 0x455973]), this.rand(0.83, 1.05))
        )
      }
  }
  bridge() {
    const near = 50,
      far = 8,
      n = 36,
      depth = (near - far) / n
    this.solid(0, -0.54, 29, 8.52, 0.6, 42, dark)
    this.solids.add(0, -0.12, 29, 8.5, 0.24, 42)
    for (let i = 0; i < n; i++) {
      const z = far + depth * (i + 0.5)
      for (let j = -2; j <= 2; j++) {
        this.box(
          j * 1.54,
          -0.14,
          z,
          1.53,
          0.278,
          depth - 0.013,
          tint(j === 0 ? 0x667995 : 0x526786, this.rand(0.8, 1.14))
        )
      }
      for (const a of S) {
        this.box(a * 2.26, 0.002, z, 0.265, 0.026, depth - 0.005, 0x193451)
        for (const w of [2.11, 2.41]) this.box(a * w, 0.02, z, 0.043, 0.035, depth - 0.004, gold, 0, 0.39)
        // Small angular gold and turquoise mosaic inlays along the path.
        this.box(a * 2.26, 0.03, z, 0.155, 0.035, 0.155, i % 3 === 0 ? shine : teal, Math.PI / 4, 0.52)
        this.box(a * 3.985, -0.04, z, 0.53, 0.5, depth - 0.01, basalt)
        if (i % 6 !== 1) {
          const st = this.parts.length
          this.box(a * 3.98, 0.352, z, 0.51, 0.33, depth - 0.016, slate)
          this.box(a * 3.98, 0.53, z, 0.59, 0.085, depth - 0.008, 0x6d838d)
          this.box(a * 3.98, 0.233, z, 0.55, 0.046, depth - 0.012, teal, 0, 0.41)
          this.breakable(st, a * 3.98, 0.39, z, 0.57, 0.38, depth, '桥栏石', 1, slate)
        }
      }
      if (i % 4 === 1)
        for (const a of S) {
          this.box(a * 3.7, -1.13, z, 1.1, 2.23, 1.4, basalt)
          this.band(a * 3.7, -0.63, z, 1.22, 0.46, 1.51, 1)
        }
    }
    for (const z of [11, 20, 28.9, 39, 47])
      for (const a of S) this.torch(a * 3.55, 0, z, z === 28.9 ? 1.02 : 0.85)
    for (const a of S) {
      this.platform(a * 5.45, 0, 16.8, 3.75, 5.4)
      this.platform(a * 5.2, 0, 23.8, 3, 3.2)
      this.column(a * 5.45, 0, 23.8, 4.45, 1.38, true)
      this.agave(a * 4.5, 0, 24.7, 1.38)
      this.flowers(a * 4.28, 0.02, 24.9, 0.93)
      this.agave(a * 3.45, 0.02, 30.4, 1.04)
      this.flowers(a * 3.29, 0, 30.5, 0.67)
      this.agave(a * 3.65, 0, 13.7, 0.71)
      this.flowers(a * 3.4, 0, 13.88, 0.53)
      this.agave(a * 3.48, 0.02, 43, 0.87)
    }
    const wind = this.guardian('wind', 4.96, 0, 16.8, -0.63, 1.15)
    const twin = this.idol(-4.98, 0, 16.85, 0.59, 1.15, 'wind', false)
    wind.twin = twin
    twin.altar = wind
    this.crystal(-2.73, 0, 26.65, 1.22)
    this.jar(2.89, 0, 26.9, 1.03)
    this.jar(2.36, 0, 26.57, 0.67)
    this.crystal(2.64, 0, 13.32, 0.87)
    this.jar(-2.82, 0, 12.5, 0.92)
    this.jar(-2.94, 0, 36.7, 0.76)
    this.crystal(2.86, 0, 42.2, 1.37)
  }
  torch(x, y, z, s = 1) {
    this.at(x, y, z, 0, s, () => {
      this.box(0, 0.17, 0, 1.12, 0.34, 1.12, basalt)
      this.box(0, 0.39, 0, 0.99, 0.15, 0.99, gold, 0, 0.23)
      this.box(0, 0.63, 0, 0.83, 0.49, 0.83, dark)
      this.band(0, 0.92, 0, 0.88, 0.72, 0.88, 1, 0.1)
      this.box(0, 1.35, 0, 1.02, 0.14, 1.02, gold, 0, 0.37)
      this.box(0, 1.5, 0, 0.92, 0.16, 0.92, night)
      this.put('bowl', 0, 1.79, 0, 1.26, 0.55, 1.26, 0x95501b, 0, 0.31)
      this.put('cylinder', 0, 1.97, 0, 1.29, 0.09, 1.29, shine, 0, 0.68)
      this.put('cylinder', 0, 2.05, 0, 1.03, 0.065, 1.03, 0xff9228, 0, 0.96)
      for (const a of S) for (const b of S) this.box(a * 0.32, 1.73, b * 0.32, 0.16, 0.36, 0.16, red)
    })
    this.solids.add(x, y + s, z, 1.04 * s, 2.02 * s, 1.04 * s)
    this.shade(x, y, z, 1.25 * s)
    this.flame(x, y + 2.03 * s, z, s)
  }
  flame(x, y, z, s) {
    this.fires.push({ x, y, z, s, seed: this.rand() * TAU })
    this.halo(x, y + 0.31 * s, z, 4.65 * s, 0xff7b17, 0.7, 1)
    this.halo(x, y + 0.33 * s, z, 2.12 * s, 0xffb92f, 0.92, 1)
    this.light(x, y + 0.24 * s, z, 6.4 * s, 0xff771a, 2.28 * s)
  }
  column(x, y, z, h, w, crowned = false) {
    this.solids.add(x, y + h * 0.5, z, w, h, w)
    this.box(x, y + h * 0.5, z, w * 0.87, h, w * 0.87, lapis)
    this.box(x, y + 0.16 * h, z, w, h * 0.32, w, basalt)
    for (const t of [0.07, 0.26, 0.31, 0.68, 0.86, 0.93]) {
      const e = t === 0.26 || t === 0.86 ? w * 1.13 : w
      this.box(x, y + t * h, z, e, h * 0.043, e, t === 0.26 || t === 0.86 ? teal : gold, 0, 0.26)
    }
    this.band(x, y + 0.48 * h, z, w * 0.94, 0.3 * h, w * 0.94, 2, 0.18)
    this.band(x, y + 0.762 * h, z, w * 0.99, 0.154 * h, w * 0.99, 4, 0.17)
    this.box(x, y + 0.97 * h, z, w * 1.25, 0.075 * h, w * 1.25, basalt)
    this.shade(x, y, z, w * 1.6)
    if (crowned) {
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.45
        this.put(
          'blade',
          x + Math.sin(a) * w * 0.75,
          y + h + Math.cos(a) * w * 0.72,
          z,
          w * 0.41,
          w * (i === 0 ? 1.96 : 1.48),
          w * 0.34,
          i === 0 ? gold : i % 2 === 0 ? teal : 0x2ebeb3,
          [0, 0, -a],
          0.26,
          7
        )
      }
      this.put('gem', x, y + h + 0.32, z + 0.36 * w, w * 0.53, w * 0.85, w * 0.53, 0x50fff6, 0, 0.86)
      this.halo(x, y + h + 0.32, z + 0.48 * w, w * 2, 0x32ffea, 0.55)
    }
  }
  crystal(x, y, z, s) {
    const start = this.parts.length
    this.at(x, y, z, this.rand() * TAU, s, () => {
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5
        this.put('rock', 0.32 * Math.sin(a), 0.13, 0.32 * Math.cos(a), 0.48, 0.35, 0.46, lapis, a)
      }
      this.put('cut', 0, 0.85, 0, 0.56, 1.65, 0.54, 0x20d3e2, [0.08, 0.4, 0.11], 0.7)
      this.put('cut', -0.32, 0.53, 0.04, 0.315, 1.17, 0.3, 0x5efde1, [0.08, 0.3, 0.62], 0.59)
      this.put('cut', 0.38, 0.51, 0.06, 0.32, 1.06, 0.39, 0x49a9ff, [-0.35, 0.9, -0.48], 0.52)
      this.put('cut', 0.06, 0.43, 0.32, 0.25, 0.85, 0.26, 0x89fdf0, [0.54, 1.2, 0.16], 0.9)
      this.put('gem', 0.03, 0.9, 0.08, 0.21, 0.69, 0.18, 0xe7ffe6, 0, 1.24)
    })
    const b = this.breakable(start, x, y + s * 0.84, z, s * 1.08, 1.68 * s, s * 1.08, '星晶', 5, 0x43eaf0)
    b.halo = this.halo(x, y + 0.82 * s, z, 2.64 * s, 0x1abeff, 0.48)
    b.brush = this.light(x, y + 0.47 * s, z, 2.88 * s, 0x0c9ecf, 0.94)
  }
  jar(x, y, z, s) {
    const start = this.parts.length
    this.at(x, y, z, 0.14, s, () => {
      this.put('urn', 0, 0.58, 0, 0.93, 1.16, 0.93, this.pick([0xab4b22, 0x138c97, 0x29609a]))
      for (const [yy, w, h, c] of [
        [0.19, 0.71, 0.06, teal],
        [0.43, 0.93, 0.062, gold],
        [0.618, 0.955, 0.144, jade],
        [0.742, 0.935, 0.056, shine],
        [1.1, 0.655, 0.115, gold]
      ])
        this.put('cylinder', 0, yy, 0, w, h, w, c, 0, 0.29)
      for (let j = 0; j < 10; j++) {
        const a = (j * TAU) / 10 + 0.28
        this.box(
          Math.sin(a) * 0.474,
          0.622,
          Math.cos(a) * 0.474,
          0.132,
          0.13,
          0.038,
          shine,
          [0, a, Math.PI / 4],
          0.32
        )
      }
    })
    const b = this.breakable(start, x, y + 0.58 * s, z, 0.98 * s, 1.16 * s, 0.98 * s, '彩陶罐', 3, 0xdd7731)
    b.brush = this.shade(x, y, z, s * 0.96)
  }
  brick(x, y, z, w = 1.18, h = 0.78, d = 1, t = 0) {
    const start = this.parts.length
    const c = this.pick([slate, basalt, 0x40567b, jade])
    if (t) this.band(x, y, z, w, h, d, t, 0.13)
    else this.box(x, y, z, w, h, d, c)
    return this.breakable(start, x, y, z, w, h, d, t ? '浮雕石' : '遗迹石块', t ? 3 : 1, t ? gold : c)
  }
  ruin(x, y, z, width, rows) {
    for (let i = 0; i < width; i++) {
      const h = Math.round(this.ruinRand(0.1, rows))
      let lower = null
      for (let j = 0; j < h; j++) {
        const b = this.brick(
          x + (i - width / 2 + 0.5) * 1.19,
          y + 0.39 + j * 0.79,
          z,
          1.18,
          0.78,
          1,
          h === j + 1 && i % 2 === 0 ? 1 : 0
        )
        if (lower) lower.above = b
        lower = b
      }
    }
  }
  agave(x, y, z, s) {
    const n = s > 0.9 ? 15 : 9
    for (let i = 0; i < n; i++) {
      const a = i * 2.3999,
        size = s * this.rand(0.65, 1.35),
        tilt = 0.11 + (0.91 * i) / n
      const r = 0.45 * size * Math.sin(tilt)
      this.put(
        'blade',
        x + Math.sin(a) * r,
        y + size * Math.cos(tilt) * 0.44,
        z + Math.cos(a) * r,
        size * 0.26,
        size,
        size * 0.56,
        this.pick([0x147779, 0x134e58, 0x128e89, 0x4baf82, 0x286a5d, 0x618848]),
        [tilt, a, 0],
        0.085,
        7
      )
    }
    this.shade(x, y, z, s * 0.97, 0.82)
  }
  flowers(x, y, z, s) {
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        r = s * this.rand(0.14, 1),
        h = this.rand(0.25, 0.72) * s,
        px = x + Math.sin(a) * r,
        pz = z + r * Math.cos(a)
      this.put('blade', px, y + h * 0.44, pz, 0.12, h, 0.15, 0x388161, [0.26, a, 0], 0.09, 7)
      const w = s * this.rand(0.12, 0.28)
      this.put(
        'bud',
        px,
        y + h,
        pz,
        w,
        w * 0.74,
        w,
        this.pick([0xff8d11, 0xf44515, 0xffc108, 0xff6e0b, 0xffb323]),
        a,
        0.64
      )
      if (i % 3 === 0) this.put('bud', px, y + h + w * 0.31, pz, w * 0.62, w * 0.36, w * 0.62, shine, a, 0.82)
    }
  }
  cypress(x, y, z, h) {
    const w = h * 0.155
    this.put('post', x, y + h * 0.25, z, w * 0.4, h * 0.5, w * 0.43, 0x332931)
    this.shade(x, y, z, Math.min(3, w * 1.76))
    if (h > 5) this.solids.add(x, y + 0.35 * h, z, w * 1.02, h * 0.7, w * 1.02)
    const n = h > 7 ? 13 : 8
    this.put('cypress', x, y + h * 0.49, z, w * 1.13, h, w * 1.06, 0x0c3944, 0, 0.12, 8)
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        t = i / n
      const r = (0.52 - t * 0.43) * w * this.rand(0.74, 1.04)
      const bx = x + Math.sin(a) * r + 0.108 * w * Math.sin(t * 6),
        bz = z + Math.cos(a) * r
      const dy = h * (0.012 + 0.53 * t),
        hh = h * (0.37 + 0.148 * Math.sin(t * 3)) * this.rand(0.79, 1.02)
      const c = this.pick([0x104340, 0x164643, 0x183638, 0x1c3634, 0x1e5348, 0x275342])
      this.put(
        'cypress',
        bx,
        y + dy + hh * 0.5,
        bz,
        w * (0.66 - 0.36 * t),
        hh,
        w * (0.74 - 0.37 * t),
        c,
        [0.077 * Math.cos(a), a, 0.06 * Math.sin(a)],
        0.125,
        8
      )
      if (i % 2 === 0)
        this.put(
          'blade',
          bx,
          y + dy + hh * 0.52,
          bz,
          w * 0.19,
          hh * 0.78,
          w * 0.78,
          this.pick([0x28706b, 0x36674f, 0x7a712c, 0x1d5547]),
          [0.08, a, 0.11],
          0.22,
          7
        )
    }
  }
  grove(x, y, z, s = 1) {
    this.cypress(x, y, z, s * this.rand(8, 14))
    this.cypress(x + 1.47 * s, y, z + 1 * s, s * this.rand(5, 8))
    this.cypress(x - 1.3 * s, y, z - 0.9 * s, s * this.rand(3, 7))
    for (let j = 0; j < 4; j++) {
      const px = x + this.rand(-2.35, 2.35) * s,
        pz = z + this.rand(-1.9, 2.06) * s
      this.put(
        'rock',
        px,
        y + 0.19 * s,
        pz,
        1.53 * s,
        0.96 * s,
        1.76 * s,
        this.pick([0x1a5555, 0x1f5668, basalt]),
        this.rand(0, TAU)
      )
      this.agave(px, y, pz, this.rand(0.65, 1.56) * s)
    }
    this.flowers(x, y + 0.02, z + 1.76 * s, 1.28 * s)
  }
  // Segmented head, eye sockets, ear spools, feather crown, fangs and projecting beak.
  mask(kind, scale = 1) {
    const serpent = kind === 'wind',
      cat = kind === 'cat',
      eagle = kind === 'eagle',
      bird = kind === 'bird'
    const skin = serpent ? teal : cat ? 0xc26926 : eagle ? 0x89725a : bird ? 0x289a7e : gold
    const enamel = cat ? night : bird ? 0x085678 : jade
    const base = cat ? 0x8c3817 : 0x114056
    this.at(0, 0, 0, 0, scale, () => {
      this.box(0, 0.06, 0, 1.76, 1.43, 1.42, base)
      this.box(0, -0.13, 0.61, 1.84, 0.89, 0.62, skin)
      this.box(0, -0.73, 0.55, 1.47, 0.25, 1.1, skin)
      this.box(0, -0.5, 0.97, 1.29, 0.355, 0.22, bird || eagle ? enamel : night)
      this.box(0, -0.84, 0.92, 1.24, 0.115, 0.36, gold, 0, 0.3)
      for (const a of S) {
        this.box(a * 0.88, 0.04, 0.42, 0.42, 1, 0.81, enamel)
        this.box(a * 0.46, 0.21, 0.93, 0.75, 0.53, 0.18, dark)
        this.put('cylinder', a * 0.47, 0.21, 1.075, 0.43, 0.14, 0.43, gold, pitch90, 0.53)
        this.put('cylinder', a * 0.47, 0.21, 1.155, 0.31, 0.065, 0.31, 0xffdf48, pitch90, 1.05)
        this.box(a * 0.47, 0.21, 1.193, 0.083, 0.27, 0.038, 0x401915)
        this.box(a * 0.485, 0.51, 1.05, 0.9, 0.208, 0.36, skin, [0, 0, a * 0.19], 0.21)
        this.box(a * 0.78, -0.14, 1.03, 0.33, 0.28, 0.24, gold, 0, 0.44)
        this.put('cylinder', a * 1.04, -0.05, 0.82, 0.59, 0.32, 0.59, gold, pitch90, 0.34)
        this.put('cylinder', a * 1.04, -0.05, 1.0, 0.4, 0.086, 0.4, teal, pitch90, 0.42)
        this.put('cylinder', a * 1.04, -0.05, 1.065, 0.24, 0.07, 0.24, shine, pitch90, 0.85)
        if (!bird && !eagle)
          this.put('cone', a * 0.48, -0.48, 1.12, 0.228, 0.56, 0.23, 0xffeda4, [Math.PI, 0, 0], 0.41)
        if (!bird && !eagle)
          for (let i = 0; i < 2; i++)
            this.box(a * (i * 0.146 + 0.09), -0.35, 1.097, 0.13, 0.18, 0.11, 0xffecac, 0, 0.29)
        if (cat) {
          for (let j = 0; j < 3; j++) {
            this.put('cylinder', a * (0.65 + j * 0.12), 0.67 - j * 0.22, 1.17, 0.13, 0.09, 0.13, night, pitch90)
            this.put('gem', a * (0.23 + j * 0.2), -0.61, 1.29, 0.115, 0.36, 0.18, 0xffdfa0, [0.29, 0, 0], 0.37)
          }
          this.put('cylinder', a * 0.84, 0.82, 0.08, 0.68, 0.49, 0.68, skin, pitch90)
          this.put('cylinder', a * 0.84, 0.84, 0.36, 0.49, 0.12, 0.49, night, pitch90)
          for (let j = 0; j < 3; j++)
            this.box(a * (0.75 + 0.24 * j), -0.4 + j * 0.37, 0.96, 0.15, 0.13, 0.1, night, 0.05)
        }
        for (let j = 0; j < 3; j++)
          this.put(
            'blade',
            a * (1.04 + j * 0.18),
            -0.63 + j * 0.19,
            0.16,
            0.32,
            1.39,
            0.24,
            j === 1 ? teal : gold,
            [0, 0, a * (2.78 - j * 0.24)],
            0.26,
            7
          )
      }
      this.box(0, 0.79, 0.29, 1.87, 0.26, 1.35, enamel)
      this.box(0, 0.865, 0.67, 1.97, 0.11, 0.77, gold, 0, 0.34)
      this.box(0, 0.54, 1.095, 0.42, 0.49, 0.23, gold, [0, 0, 0.785], 0.32)
      this.put('gem', 0, 0.59, 1.256, 0.4, 0.56, 0.31, 0x69f9e0, 0, 0.92)
      if (eagle || bird) {
        for (const side of S) {
          for (let j = 0; j < 8; j++) {
            const angle = 1.02 + j * 0.168
            const len = (eagle ? 3.44 : 2.6) - 0.159 * j
            const c = eagle
              ? [0x744532, 0xe9b45d, 0xa76b34, 0xffde94]
              : [0x1c8491, 0x31dec2, 0x3577a9, 0x69ce99]
            this.put(
              'blade',
              side * (1.06 + len * 0.46 * Math.sin(angle)),
              0.3 + len * 0.49 * Math.cos(angle),
              -0.42 - j * 0.06,
              0.61,
              len,
              0.23,
              c[j % 4],
              [-0.18, 0, -angle * side],
              0.29,
              7
            )
          }
          this.put('cylinder', side * 1.38, 0.18, 0.31, 0.69, 0.21, 0.69, gold, pitch90, 0.38)
          this.put('cylinder', side * 1.38, 0.18, 0.425, 0.44, 0.07, 0.44, jade, pitch90, 0.34)
        }
        this.put('cone', 0, 0.06, 1.49, 0.64, bird ? 2 : 1.36, 0.56, shine, [1.74, 0, 0], 0.33)
        if (eagle) this.put('cone', 0, -0.29, 1.94, 0.31, 0.68, 0.32, gold, [2.86, 0, 0], 0.36)
      } else {
        const l = serpent ? 1.1 : 0.61
        this.box(0, -0.037, 1.13, 0.86, 0.41, l, skin)
        for (const a of S) this.box(a * 0.218, -0.014, 1.147 + l / 2, 0.19, 0.14, 0.06, night)
        this.box(0, -0.572, 1.23, 0.31, 0.117, serpent ? 1.16 : 0.39, 0xce3720, [0.14, 0, 0], 0.42)
      }
      if (kind === 'sun') {
        for (let j = 0; j < 18; j++) {
          const a = (TAU * j) / 18
          this.put(
            'gem',
            Math.cos(a) * 1.6,
            Math.sin(a) * 1.57,
            -0.44,
            0.36,
            j % 3 ? 1.02 : 1.55,
            0.34,
            j % 2 ? 0xe48923 : shine,
            [0, 0, a - Math.PI / 2],
            0.4
          )
        }
        this.put('ring', 0, 0, -0.34, 3.31, 3.31, 3.56, gold, 0, 0.73)
      }
      if (!cat && kind !== 'sun')
        for (let i = -5; i <= 5; i++) {
          const a = i * 0.245,
            h = 1.24 + Math.cos(a * 2) * 0.37
          const c = i % 3 === 0 ? gold : eagle ? 0xbb7131 : i % 2 === 0 ? 0x2ba99c : 0x156481
          this.put(
            'blade',
            Math.sin(a) * 1.29,
            0.53 + Math.cos(a) * 0.98,
            0.015,
            0.49,
            h,
            0.43,
            c,
            [-0.14, 0, -a],
            0.27,
            7
          )
          this.put(
            'gem',
            Math.sin(a) * 1.72,
            0.57 + Math.cos(a) * 1.41,
            0.27,
            0.125,
            0.52,
            0.11,
            shine,
            [0, 0, -a],
            0.51
          )
        }
    })
  }
  idol(x, y, z, yaw, s, kind, active = true) {
    const start = this.parts.length
    this.at(x, y, z, yaw, s, () => {
      this.box(0, 0.17, 0, 2.78, 0.34, 2.53, basalt)
      this.box(0, 0.41, 0, 2.38, 0.145, 2.19, gold, 0, 0.21)
      this.band(0, 0.82, 0, 2.14, 0.76, 1.94, kind === 'wind' ? 3 : 1, 0.12)
      this.box(0, 1.29, 0, 2.37, 0.16, 2.16, teal, 0, 0.23)
      this.box(0, 1.44, 0, 2.49, 0.155, 2.28, shine, 0, 0.24)
      this.box(0, 1.62, 0, 2.04, 0.22, 1.9, night)
      this.at(0, 2.58, 0, 0, 1, () => this.mask(kind))
      if (kind === 'cat')
        for (const a of S) {
          this.box(a * 0.98, 1.47, 1.04, 0.67, 0.51, 0.65, 0xb56c25)
          for (let j = 0; j < 3; j++)
            this.put(
              'cone',
              a * (0.755 + 0.234 * j),
              1.34,
              1.47,
              0.164,
              0.48,
              0.184,
              0xfbe2a0,
              [2.16, 0, 0],
              0.42
            )
        }
    })
    const b = this.solids.add(x, y + 1.96 * s, z, 2.59 * s, s * 3.92, 2.54 * s, {
      pieces: this.parts.slice(start)
    })
    this.shade(x, y, z, 3.16 * s)
    if (!active) this.light(x, y + 2.23 * s, z + 1.25 * s, 3.5, 0x1e94b6, 0.51)
    return b
  }
  guardian(id, x, y, z, yaw = 0, s = 1) {
    const place = GUARDIANS.find(p => p.id === id)
    const body = this.idol(x, y, z, yaw, s, id)
    const p = vec(x, y + 2.6 * s, z)
    const halo = this.halo(x, y + 3.43 * s, z, s * 6.7, place.color, 0.28)
    this.light(x, y + 2.53 * s, z + 0.32, 4.8 * s, place.color, 0.43)
    const altar = { ...place, body, center: p, s, halo, awake: false }
    this.altars.push(altar)
    body.altar = altar
    return altar
  }
  // Splitting each course of the pyramid into three masses keeps the ascents unobstructed.
  pyramid(x, z, levels = 6, grand = false) {
    const s = grand ? 1 : 0.76,
      pitch = 2.1 * s,
      top = levels * pitch
    const cap = (grand ? 8 : 6.65) * s,
      shrink = 1.98 * s
    const run = levels * 7,
      rise = 0.3 * s,
      depth = 0.41 * s
    const start = z + cap + run * depth
    const width = (grand ? 5.8 : 4.71) * s
    for (let j = 0; j < levels; j++) {
      const r = cap + (levels - j - 1) * shrink,
        y = j * pitch
      this.solid(x, y + pitch / 2, z, 2 * r, pitch, 2 * r, j % 2 === 0 ? basalt : lapis)
      const bricks = Math.round((r * 2) / 2.05)
      for (let i = 0; i < bricks; i++) {
        const w = (2 * r) / bricks
        for (const a of S) {
          this.box(
            x - r + (i + 0.5) * w,
            y + pitch * 0.37,
            z + a * r,
            w - 0.02,
            pitch * 0.69,
            0.105,
            tint(0x405676, this.rand(0.69, 1))
          )
          this.box(
            x + a * r,
            y + pitch * 0.37,
            z - r + (i + 0.5) * w,
            0.105,
            pitch * 0.69,
            w - 0.02,
            tint(0x344e6d, this.rand(0.73, 1.07))
          )
        }
      }
      this.box(x, y + 0.095 * s, z, 2 * r + 0.18 * s, 0.175 * s, 2 * r + 0.18 * s, night)
      this.box(x, y + pitch * 0.634, z, 2 * r + 0.13 * s, 0.116 * s, 2 * r + 0.13 * s, teal, 0, 0.22)
      this.band(
        x,
        y + pitch * 0.792,
        z,
        2 * r + 0.18 * s,
        pitch * 0.255,
        2 * r + 0.18 * s,
        j % 2 === 0 ? 1 : 3,
        0.07,
        0xbbcad7
      )
      this.box(x, y + pitch * 0.94, z, 2 * r + 0.336 * s, pitch * 0.115, 2 * r + 0.336 * s, slate)
      this.box(x, y + pitch * 0.897, z, 2 * r + 0.376 * s, 0.052 * s, 2 * r + 0.376 * s, gold, 0, 0.26)
      for (const a of S)
        for (const b of S) {
          this.box(
            x + a * (r - 0.58 * s),
            y + 0.736 * s,
            z + b * (r - 0.58 * s),
            1.43 * s,
            1.43 * s,
            1.43 * s,
            lapis
          )
          this.band(
            x + a * (r - 0.58 * s),
            y + 0.783 * s,
            z + b * (r - 0.58 * s),
            1.46 * s,
            1.3 * s,
            1.46 * s,
            2,
            0.14
          )
        }
      if (grand && j % 2 === 1)
        for (const a of S) {
          this.torch(x + a * (r + 1) * 1.0, y, z + r + 1.016, 0.77)
          this.torch(x + a * (r + 1), y, z - r - 1, 0.75)
        }
    }
    for (let j = 0; j < run; j++) {
      const y = (j + 1) * rise,
        zz = start - (j + 0.5) * depth
      this.solid(x, y / 2, zz, width, y, depth + 0.0001, j % 7 === 6 ? slate : 0x657692)
      this.box(
        x,
        y - 0.05 * s,
        zz + 0.5 * depth,
        width,
        0.07 * s,
        0.04 * s,
        j % 7 === 6 ? gold : 0x93a3b2,
        0,
        j % 7 === 6 ? 0.38 : 0
      )
      for (const a of S) {
        const xx = x + a * (width * 0.5 + 0.49 * s)
        this.solid(xx, (y + 0.58 * s) * 0.5, zz, 0.975 * s, y + 0.58 * s, depth, lapis)
        this.box(xx, y + 0.54 * s, zz, 0.99 * s, 0.13 * s, depth + 0.008, 0xb48744, 0, 0.3)
        this.box(xx, y + 0.61 * s, zz, 0.42 * s, 0.06 * s, depth + 0.018, teal, 0, 0.37)
        this.box(xx, y + 0.667 * s, zz, 0.105 * s, 0.057 * s, depth + 0.032, shine, 0, 0.82)
        if (j % 7 === 6) this.band(xx, y + 0.146 * s, zz, 0.99 * s, 0.65 * s, depth + 0.07, 4)
      }
    }
    for (const a of S) {
      const xx = x + a * (width / 2 + 0.58 * s)
      this.solids.add(xx, 1.17 * s, start, 2.11 * s, 2.35 * s, 2.29 * s)
      this.box(xx, 0.39 * s, start, 2.21 * s, 0.78 * s, 2.22 * s, lapis)
      this.at(xx, 1.382 * s, start, 0, 0.86 * s, () => this.mask('wind'))
      this.shade(xx, 0, start, 2.5 * s)
      this.torch(x + a * (width / 2 + 2.41 * s), 0, start - 0.25 * s, s * 0.92)
      this.torch(x + a * (width / 2 + 0.9 * s), top, z + cap - 1.05 * s, s * 0.82)
      this.column(x + a * (cap - 1.1 * s), top, z - cap + 1.2 * s, 3.8 * s, 1.25 * s, true)
    }
    if (grand) {
      for (const a of S) {
        for (const dz of [-2.32, 2.37]) this.column(x + a * 4.31, top, z + dz, 5.04, 2.22)
        this.solid(x + a * 4.3, top + 2.32, z, 2.7, 4.64, 3.61, red)
        this.band(x + a * 4.28, top + 3.1, z, 2.83, 1.7, 3.81, 2)
        this.solid(x + a * 4.31, top + 5.41, z, 3.51, 1.01, 7.62, lapis)
        this.band(x + a * 4.31, top + 5.39, z, 3.57, 0.73, 7.66, 1, 0.22)
        this.box(x + a * 4.31, top + 5.99, z, 3.8, 0.22, 7.86, gold, 0, 0.29)
        for (let i = 0; i < 3; i++)
          this.box(
            x + a * 4.31,
            top + 6.31 + i * 0.41,
            z,
            3.49 - i * 0.82,
            0.414,
            5.47 - i * 0.92,
            [jade, lapis, gold][i],
            0,
            0.23
          )
        this.flame(x + a * 4.32, top + 7.31, z, 0.95)
      }
      this.solid(x, top + 5.4, z, 6.7, 1.22, 5.3, lapis)
      this.band(x, top + 5.37, z, 6.72, 0.86, 5.38, 3, 0.22)
      this.box(x, top + 6.1, z, 6.7, 0.18, 5.47, shine, 0, 0.56)
      this.guardian('sun', x, top, z + 0.61, 0, 1.02)
      this.sunWheel(x, top + 9.42, z + 0.8, 3.56)
      this.light(x, top + 4.62, z + 1.5, 7.8, 0xff9221, 1.23)
    }
    return top
  }
  sunWheel(x, y, z, r) {
    const start = this.parts.length
    this.put('cylinder', x, y, z, r * 2, r * 0.19, r * 2, 0xc78227, pitch90, 0.55)
    for (const a of S)
      this.put('disc', x, y, z + a * r * 0.103, r * 2, r * 2, 1, white, a === 1 ? 0 : Math.PI, 0.5, 5)
    this.put('ring', x, y, z, r * 2.06, r * 2.06, r * 2.1, sun, 0, 1.08)
    this.put('ring', x, y, z, r * 2.34, r * 2.34, r * 0.51, shine, 0, 0.88)
    for (let i = 0; i < 32; i++) {
      const a = (i * TAU) / 32,
        long = i % 4 === 0
      this.put(
        'gem',
        x + r * 1.147 * Math.sin(a),
        y + r * 1.147 * Math.cos(a),
        z,
        r * (long ? 0.174 : 0.09),
        r * (long ? 0.64 : 0.29),
        r * 0.13,
        i % 2 === 0 ? shine : gold,
        [0, 0, -a],
        0.82
      )
    }
    this.halo(x, y, z - 0.6, r * 5.06, 0xffa622, 0.83)
    this.light(x, y, z, 6.6, 0xff9611, 2.27)
    this.wheel = { p: vec(x, y, z), parts: this.parts.slice(start) }
    this.solids.add(x, y, z, r * 1.83, r * 1.89, r * 0.23)
  }
  aviary() {
    const a = this.altars.find(altar => altar.id === 'bird')
    const x = -53.06,
      z = -9.48,
      start = this.parts.length
    this.box(x, 0.105, z, 1.33, 0.21, 1.33, basalt)
    this.box(x, 0.26, z, 1.16, 0.12, 1.16, gold, 0, 0.38)
    this.box(x, 0.46, z, 0.938, 0.32, 0.938, jade)
    this.band(x, 0.762, z, 0.873, 0.68, 0.873, 3, 0.24)
    this.box(x, 1.122, z, 0.985, 0.136, 0.985, gold, 0, 0.4)
    this.box(x, 1.23, z, 1.142, 0.145, 1.141, lapis)
    this.put('cylinder', x, 1.35, z, 1.03, 0.1, 1.03, teal, 0, 0.51)
    this.put('ring', x, 1.408, z, 0.97, 0.97, 0.96, shine, pitch90, 0.69)
    a.perch = this.solids.add(x, 0.7, z, 1.18, 1.4, 1.18, { altar: a, pieces: this.parts.slice(start) })
    this.light(x, 2.97, z, 3.8, 0xffca82, 0.65)
    this.shade(x, 0, z, 1.28)
  }
  avenue() {
    this.platform(0, 0, -19, 49, 54)
    this.pyramid(0, -20, 6, true)
    for (const a of S) {
      this.grove(a * 20, 0, 3.71, this.rand(0.82, 1.19))
      this.grove(a * 20.8, 0, -40.1, 0.96)
      this.grove(a * 15.2, 0, -41, 0.6)
      this.grove(a * 22.6, 0, -25.6, 0.57)
      this.column(a * 12, 0, 3.5, 5.88, 2.28, true)
      this.ruin(a * 16, 0, 4.32, 4, 3)
      this.crystal(a * 8.4, 0, 4.91, 1.04)
      this.jar(a * 9.1, 0, 4.54, 0.76)
      for (let j = 0; j < 6; j++) {
        const z = -6 - j * 6.3
        if (j !== 1) this.torch(a * 22.7, 0, z, 0.87)
        if (j % 2 === 0) this.jar(a * 20.07, 0, z, 0.85)
        this.agave(a * 19.26, 0, z + 0.42, 1.45)
      }
      for (let i = 0; i < 4; i++) {
        this.flowers(a * (6.77 + 1.5 * i), 0, 1.71, 1)
        this.agave(a * (7 + 1.5 * i), 0, 0.94, 1.13)
      }
      this.jar(a * 6.58, 12.6, -15.8, 0.82)
      this.crystal(a * 5.96, 12.6, -25.8, 1.18)
    }
  }
  wings() {
    for (const a of S) {
      const x = a * 55,
        z = -13
      this.platform(a * 31.25, 0, z + 3, 13.55, 6.75)
      this.platform(x, 0, z, 34.02, 34)
      for (const b of S) {
        this.torch(31.25 * a, 0, z + 3 + b * 2.84, 0.78)
        this.column(x + b * 10, 0, z + 12, 3.2, 1.4, true)
        this.grove(x + b * 12.1, 0, z - 12, this.rand(1, 1.35))
        this.grove(x + b * 13.2, 0, z + 11, this.rand(0.65, 1.06))
        this.crystal(x + b * 8, 0, z + 12, 1.17)
        this.ruin(x + b * 9, 0, z - 10, 6, 4)
        this.jar(x + b * 6.7, 0, z + 13, 1.04)
      }
      if (a === 1) {
        const top = this.pyramid(x, z, 3)
        this.guardian('cat', x, top, z, 0.05, 1.29)
        for (const b of S) this.torch(x + 4.2 * b, top, z - 2.32, 0.71)
      } else {
        this.guardian('bird', x, 0, z, 0, 1.35)
        for (let i = 0; i < 16; i++) {
          const angle = (i * TAU) / 16
          const xx = x + Math.sin(angle) * 8,
            zz = z + Math.cos(angle) * 8
          if (i % 4 === 0) continue
          if (i % 2 === 0) this.column(xx, 0, zz, 4.1, 1.62, true)
          else this.cypress(xx, 0, zz, this.rand(6, 12))
          for (let j = 0; j < 3; j++) {
            this.agave(xx + this.rand(-1, 1), 0, zz + this.rand(-1, 1), this.rand(0.84, 1.78))
            this.flowers(xx + this.rand(-1.47, 1.47), 0, zz + this.rand(-1.47, 1.47), 1)
          }
        }
        for (const d of [3, -3]) this.torch(x + d, 0, z + 2, 0.94)
        for (let i = 0; i < 4; i++) {
          this.box(x, 0.012, z, 4 + i * 2, 0.023, 0.091, shine, i * 0.785, 0.23)
          this.put('ring', x, 0.02, z, 4.7 + i * 3.4, 4.7 + i * 3.4, 0.5, i % 2 ? gold : teal, pitch90, 0.56)
        }
      }
    }
    this.platform(0, 0, -51, 6.4, 10.1)
    this.platform(0, 0, -66, 32, 20.1)
    this.platform(0, 0, 62, 40, 24)
    for (const a of S) {
      for (let j = 0; j < 4; j++) {
        this.column(a * (4 + j * 2.7), 0, -68, 2.3 + j * 0.94, 1.34, true)
        this.crystal(a * (4 + j * 2.7), 0, -65, this.rand(0.6, 1.27))
        this.ruin(a * (3 + j * 3.1), 0, -61, 2, 3)
      }
      for (const z of [53, 63, 70]) this.grove(a * 15, 0, z, this.rand(0.85, 1.24))
      this.column(a * 5.07, 0, 60, 8.88, 2.52, true)
      this.column(a * 4.7, 0, -71, 7.1, 2.17)
      this.torch(a * 3.7, 0, 55)
      this.torch(a * 4.66, 0, 66)
      this.jar(a * 6.73, 0, 62, 0.86)
      this.ruin(a * 9, 0, 69, 5, 4)
      this.crystal(a * 10.4, 0, 56, 1.29)
    }
    this.solid(0, 7.7, 60, 10.47, 1.38, 2.24, lapis)
    this.band(0, 7.7, 60, 10.6, 1, 2.38, 3)
    this.solid(0, 8.53, 60, 13.4, 0.29, 2.58, gold, 0.37)
    this.solid(0, 6.98, -71, 11.08, 1.02, 2.53, basalt)
    this.band(0, 6.98, -71, 11.1, 0.86, 2.58, 1)
    for (let i = 0; i < 3; i++)
      this.put('ring', 0, 4.11, 60, 6.5 + i * 0.41, 6.5 + i * 0.41, 3.5, i === 1 ? teal : shine, 0, 0.7)
    this.light(0, 4, 60, 7.5, 0x37beff, 2.3)
  }
  floating() {
    // Suspended garden with an accessible top and a solid stepped underside.
    const x = -25,
      z = 57,
      y = 27
    this.platform(x, y, z, 19, 16)
    this.band(x, y - 1.37, z, 19.14, 1.15, 16.14, 3, 0.34)
    this.box(x, y - 2.22, z, 19.24, 0.27, 16.21, gold, 0, 0.65)
    for (let i = 0; i < 4; i++) {
      this.solid(x, y - 3.2 - i * 1.68, z, 17 - i * 3.81, 1.73, 14.1 - i * 3.05, i % 2 === 0 ? lapis : jade)
      this.box(x, y - 3.98 - i * 1.68, z, 17.23 - i * 3.81, 0.16, 14.21 - i * 3.05, shine, 0, 0.72)
    }
    for (const a of S) {
      this.grove(x + 6 * a, y, z - 3, 0.83)
      this.column(x + 6 * a, y, z + 4, 5, 1.55, true)
      this.torch(x + 2.86 * a, y, z + 2.7)
      this.jar(x + 4.12 * a, y, z + 2.14, 0.87)
      this.crystal(x + 5.2 * a, y, z + 6.2, 1.08)
    }
    this.guardian('eagle', x, y, z, 0, 1.31)
    for (const [px, py, pz, angle] of [
      [0, 9, 48, 0],
      [-8, 19, 68, -0.88],
      [-25, 29.5, 70, 0],
      [-47, 21, 40, 0.85],
      [-52, 15, 10, 0.14],
      [-32, 19, -31, -1.04],
      [0, 28, -47, Math.PI / 2],
      [36, 18, -31, 1.1],
      [48, 14, 15, 0.4]
    ]) {
      const r = 3.15
      const start = this.parts.length
      this.at(px, py, pz, angle, 1, () => {
        this.put('ring', 0, 0, 0, r * 2, r * 2, r * 1.6, shine, 0, 1)
        this.put('ring', 0, 0, 0, r * 2.25, r * 2.25, r * 2.2, teal, 0, 0.69)
        for (let i = 0; i < 16; i++) {
          const a = (i * TAU) / 16
          this.put(
            'gem',
            Math.sin(a) * r * 1.061,
            Math.cos(a) * r * 1.061,
            0,
            0.29,
            i % 4 === 0 ? 1.58 : 0.68,
            0.34,
            gold,
            [0, 0, -a],
            0.87
          )
        }
      })
      this.gates.push({ p: vec(px, py, pz), angle, r, parts: this.parts.slice(start), collected: false })
    }
  }
  lakeShore() {
    // Patchwork floating gardens, cisterns, a distant inhabited city and the cypress skyline.
    for (const a of S) {
      for (const [x, z, s, h] of [
        [15, 18, 6, 1.26],
        [26, 31, 6, 0.87],
        [38, 19, 7, 1.3],
        [44, 44, 8, 1],
        [15, -57, 6, 1.12],
        [57, -44, 6, 0.87],
        [69, 25, 8, 0.82],
        [74, -65, 7, 1]
      ]) {
        this.platform(a * x, -0.49, z, s, s, false)
        const height = this.rand(0.64, 1.16) * h
        this.grove(a * x, -0.49, z, x === 15 && z === 18 ? (a === -1 ? 1.19 : 0.74) : height)
        this.crystal(a * x + 2, -0.49, z + 2, 0.94)
      }
      for (const [x, z, s] of [
        [31, 9, 1.17],
        [30, -38, 1.27],
        [54, 30, 1.14],
        [16, -72, 0.96],
        [40, 68, 1.31],
        [85, 2, 1.3],
        [72, 51, 0.94]
      ]) {
        const xx = a * x
        this.platform(xx, -0.28, z, 11 * s, 11 * s, false)
        for (let i = 0; i < 4; i++) {
          const size = s * (9.5 - i * 1.49),
            y = (i * 1.29 - 0.28) * s
          this.solid(xx, y + 0.644 * s, z, size, 1.29 * s, size, basalt)
          this.band(xx, y + 0.92 * s, z, size + 0.05, 0.46 * s, size + 0.05, 1, 0.13)
        }
        const cap = 4.88 * s
        this.solid(xx, cap + s * 1.56, z, 3.78 * s, s * 3.15, 3.78 * s, lapis)
        this.band(xx, cap + 3.09 * s, z, 4.31 * s, s * 0.76, 4.31 * s, 3, 0.18)
        for (const b of S) {
          this.box(xx, cap + 1.22 * s, z + b * 1.9 * s, 1.21 * s, 2.46 * s, 0.16, gold, 0, 1.07)
          this.box(xx + b * 1.9 * s, cap + 1.22 * s, z, 0.16, 2.46 * s, 1.26 * s, gold, 0, 1.07)
          this.halo(xx, cap + s, z + b * 2.23 * s, 4.5 * s, 0xff950c, 0.47)
          this.column(xx + b * 1.87 * s, cap, z + 1.8 * s, s * 3.57, 0.7 * s)
        }
        this.flame(xx, cap + 3.48 * s, z, 1.24 * s)
      }
    }
    const village = seeded(672)
    for (let i = 0; i < 121; i++) {
      const a = i * 2.4,
        r = village(88, 126)
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        w = village(3.47, 6.93),
        h = village(2.07, 4.31)
      // Low courtyards on the far shore. A larger shrine punctuates the roofline every few houses.
      this.put('rock', x, -2, z, 2.25 * w, 5.3, w * 2.24, basalt, a)
      if (i % 4 === 0) {
        this.cypress(x, -0.31, z, village(6.31, 15.62))
        this.cypress(x + 1.6, -0.27, z - 0.83, village(4.8, 8.03))
        continue
      }
      const tiers = i % 5 === 0 ? 4 : i % 3 === 0 ? 2 : 1
      for (let j = 0; j < tiers; j++) {
        const ww = w + (tiers - 1 - j) * 1.23,
          y = (j + 1) * 1.05
        this.solid(x, y - 1.56, z, ww, 2.0, ww, j % 2 ? basalt : lapis)
        this.box(x, y - 0.56, z, ww + 0.21, 0.18, ww + 0.21, j % 2 ? teal : slate)
        if (j % 2) this.band(x, y - 0.93, z, ww + 0.14, 0.46, ww + 0.14, 1, 0.14)
      }
      const ground = tiers * 1.05 - 0.48,
        rise = ground + h
      this.solid(
        x,
        rise - h * 0.5,
        z,
        w - 0.5,
        h,
        w - 0.5,
        this.pick([0x6d3c28, basalt, 0x354c66, 0x2a5665, 0x576482])
      )
      this.band(x, rise - 0.16, z, w + 0.15, 0.59, w + 0.15, i % 2 === 0 ? 3 : 1, 0.14)
      this.box(x, rise + 0.21, z, w + 0.44, 0.25, w + 0.44, 0x526b7d)
      this.box(x, rise + 0.52, z, w - 0.53, 0.41, w - 0.47, i % 3 === 0 ? red : jade)
      this.box(x, rise + 0.89, z, w - 1.33, 0.32, w - 1.38, 0x284460)
      if (tiers === 4) {
        this.flame(x, rise + 1.08, z, 0.96)
        this.put('bowl', x, rise + 0.93, z, 1.61, 0.54, 1.6, gold)
      } else {
        this.box(x, rise + 1.14, z, w - 2.05, 0.22, w - 2.05, gold, 0, 0.19)
      }
      for (const b of S) {
        const d = w * 0.5 - 0.235,
          light = this.pick([0xffac39, 0xe7691b, 0xffeb79, 0xff9222])
        this.box(x, ground + h * 0.36, z + b * d, w * 0.31, h * 0.76, 0.1, light, 0, 1.14)
        this.box(x + b * d, ground + h * 0.36, z, 0.1, h * 0.76, w * 0.31, light, 0, 1.04)
        for (const c of S) this.box(x + b * d, ground + h * 0.47, z + c * d, 0.37, h, 0.37, 0x658199)
      }
      this.light(x, ground + 0.75, z, 5.34, 0xff992b, 1.21)
      this.halo(x, ground + 1.26, z, 6.89, 0xffab31, 0.4)
    }
    for (let i = 0; i < 112; i++) {
      const x = this.rand(-76, 76),
        z = this.rand(-70, 76)
      if (this.solids.floor(x, z, 15, 2) > SEA) continue
      for (let j = 0; j < 7; j++) {
        const w = this.rand(0.21, 0.92)
        this.put(
          'cylinder',
          x + this.rand(-1, 1),
          SEA + 0.029 + j * 0.003,
          z + this.rand(-1, 1),
          w,
          0.03,
          w,
          this.pick([0x13766e, 0x19565f, 0x267365])
        )
      }
      this.put('bud', x, SEA + 0.14, z, 0.42, 0.24, 0.42, this.pick([shine, 0xf69686, 0xffce74]), 0, 0.79)
    }
  }
  construct() {
    this.bridge()
    this.avenue()
    this.wings()
    this.floating()
    this.lakeShore()
  }
}
