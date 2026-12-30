import * as T from 'three'

export const TAU = Math.PI * 2,
  DEG = Math.PI / 180,
  SEA = -1.12,
  EYE = 1.78,
  EDGE = 104,
  CEILING = 70
export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const damp = (v, goal, rate, dt) => v + (goal - v) * (1 - Math.exp(-rate * dt))
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function seeded(seed = 17) {
  return (lo = 0, hi = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return lo + (seed / 4294967296) * (hi - lo)
  }
}
export const rgb = c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
export const tint = (c, f) => rgb(c).map(x => Math.min(1, x * f))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const SPAWN = { x: 0, y: 0, z: 34, yaw: 0, pitch: 0.155 }
export const altitude = y => Math.max(0, Math.round(y - SEA))

// Match each map destination to a clear landing pad or a safe airborne approach.
export const PLACES = [
  { ...SPAWN, id: 'bridge', name: '星河长桥', info: '跨过湖面的石桥，通往太阳神殿。', mx: 0, mz: 34 },
  {
    id: 'wind',
    name: '风之门',
    guardian: '羽蛇',
    sign: '风',
    color: 0x41efdb,
    info: '羽蛇舒展尾羽，把夜风送入城中。',
    x: 0,
    y: 0,
    z: 23,
    yaw: -0.62,
    pitch: 0.04,
    mx: 4,
    mz: 17
  },
  {
    id: 'sun',
    name: '太阳神殿',
    guardian: '太阳',
    sign: '光',
    color: 0xffbc39,
    info: '太阳石缓缓转动，金色的星芒从神殿升起。',
    x: 0,
    y: 12.6,
    z: -12.54,
    yaw: 0,
    pitch: 0.24,
    mx: 0,
    mz: -20
  },
  {
    id: 'bird',
    name: '青羽花园',
    guardian: '蜂鸟',
    sign: '花',
    color: 0x5aef92,
    info: '机关蜂鸟振翅离开栖台，再次互动可以唤它回来。',
    x: -55,
    y: 0,
    z: -5.22,
    yaw: 0,
    pitch: 0.18,
    mx: -55,
    mz: -13
  },
  {
    id: 'cat',
    name: '黑曜祭台',
    guardian: '美洲豹',
    sign: '火',
    color: 0xff793e,
    info: '黑曜石下传来低吼，豹眼燃起琥珀色的火。',
    x: 55,
    y: 0,
    z: 1.36,
    yaw: 0,
    pitch: 0.263,
    mx: 55,
    mz: -13
  },
  {
    id: 'eagle',
    name: '星穹浮岛',
    guardian: '金雕',
    sign: '天',
    color: 0xffdf72,
    info: '金雕振翅，空中的星屑连成一条河。',
    x: -25,
    y: 27,
    z: 63.7,
    yaw: 0,
    pitch: 0.1,
    mx: -25,
    mz: 57
  },
  {
    id: 'arch',
    name: '月影之门',
    info: '从月门望去，群星落入湖心。',
    x: 0,
    y: 0,
    z: 69,
    yaw: 0,
    pitch: 0.11,
    mx: 0,
    mz: 62
  },
  {
    id: 'north',
    name: '静水遗迹',
    info: '越过神殿，湖水浸没了古老的石列。',
    x: 0,
    y: 0,
    z: -56,
    yaw: 0,
    pitch: 0.05,
    mx: 0,
    mz: -65
  },
  {
    id: 'vortex',
    name: '流星天穹',
    info: '穿过流动的油彩，飞向金色星核。',
    x: -15,
    y: 47,
    z: 38,
    yaw: -Math.atan2(2, 44),
    pitch: Math.atan2(55 - 47 - EYE, Math.hypot(2, 44)) / 0.8,
    mx: -16,
    mz: 38,
    fly: true
  }
]
export const GUARDIANS = PLACES.filter(p => p.guardian)
export function locationOf({ x, y, z }) {
  if (y > 18 && Math.hypot(x + 25, z - 57) < 18) return '星穹浮岛'
  if (y > 25) return '流星天穹'
  if (z > 49 && Math.abs(x) < 26) return '月影之门'
  if (x < -31 && z < 16 && z > -42) return '青羽花园'
  if (x > 31 && z < 16 && z > -42) return '黑曜祭台'
  if (z < -47 && Math.abs(x) < 28) return '静水遗迹'
  if (z < 9 && z > -47 && Math.abs(x) < 25) return '太阳神殿'
  if (z > 9 && z < 50 && Math.abs(x) < 7) return z < 22 && z > 12 ? '风之门' : '星河长桥'
  return y < 0 ? '星镜湖' : '星镜湖畔'
}

// Spatial hashing keeps ray and body queries independent of the number of decorative meshes.
const CELL = 4
const key = (x, z) => x + z * 1024
const cell = v => Math.floor(v / CELL)
export class Solids {
  constructor() {
    this.cells = new Map()
    this.blocks = []
    this.tick = 0
  }
  add(x, y, z, w, h, d, meta = {}) {
    const b = {
      x,
      y,
      z,
      w,
      h,
      d,
      x0: x - w / 2,
      x1: x + w / 2,
      y0: y - h / 2,
      y1: y + h / 2,
      z0: z - d / 2,
      z1: z + d / 2,
      disabled: false,
      stamp: -1,
      ...meta
    }
    this.blocks.push(b)
    for (let a = cell(b.x0); a <= cell(b.x1); a++)
      for (let c = cell(b.z0); c <= cell(b.z1); c++) {
        const k = key(a, c)
        if (!this.cells.has(k)) this.cells.set(k, [])
        this.cells.get(k).push(b)
      }
    return b
  }
  remove(b) {
    const index = this.blocks.indexOf(b)
    if (index < 0) return
    b.disabled = true
    this.blocks.splice(index, 1)
    for (let a = cell(b.x0); a <= cell(b.x1); a++)
      for (let c = cell(b.z0); c <= cell(b.z1); c++) {
        const k = key(a, c),
          list = this.cells.get(k)
        list.splice(list.indexOf(b), 1)
        if (!list.length) this.cells.delete(k)
      }
  }
  nearby(x, z, r, fn) {
    const stamp = ++this.tick
    for (let a = cell(x - r); a <= cell(x + r); a++)
      for (let c = cell(z - r); c <= cell(z + r); c++) {
        const bs = this.cells.get(key(a, c))
        if (!bs) continue
        for (const b of bs) {
          if (b.disabled || stamp === b.stamp) continue
          b.stamp = stamp
          const dx = Math.max(b.x0 - x, 0, x - b.x1),
            dz = Math.max(b.z0 - z, 0, z - b.z1)
          if (dx * dx + dz * dz <= r * r + 1e-9) fn(b)
        }
      }
  }
  floor(x, z, limit = 100, r = 0.001) {
    let y = SEA
    this.nearby(x, z, r, b => {
      if (b.y1 > y && b.y1 <= limit + 0.0001) y = b.y1
    })
    return y
  }
  blocked(x, y, z, r = 0.31, h = EYE + 0.13) {
    let hit = false
    this.nearby(x, z, r, b => {
      if (b.y1 > y + 0.002 && b.y0 < y + h - 0.002) hit = true
    })
    return hit
  }
  overhead(x, y, z, r = 0.31) {
    let ceiling = CEILING + EYE + 0.13
    this.nearby(x, z, r, b => {
      if (b.y0 >= y - 0.001) ceiling = Math.min(ceiling, b.y0)
    })
    return ceiling
  }
  // AABB intersections also keep actions from reaching through opaque walls.
  ray(origin, dir, max = 18, ignore = null) {
    const ray = new T.Ray(origin, dir),
      box = new T.Box3(),
      point = vec()
    let best = null
    this.nearby(origin.x, origin.z, max, b => {
      if (b === ignore || b.passRay) return
      box.min.set(b.x0, b.y0, b.z0)
      box.max.set(b.x1, b.y1, b.z1)
      if (!ray.intersectBox(box, point)) return
      const d = point.distanceTo(origin)
      if (d < max) {
        max = d
        best = { b, d, p: point.clone() }
      }
    })
    return best
  }
}
export class Walker {
  constructor(solids) {
    this.solids = solids
    this.velocity = vec()
    this.warp(SPAWN)
  }
  warp(place) {
    this.pos = vec(place.x, place.y, place.z)
    this.velocity.set(0, 0, 0)
    this.yaw = place.yaw
    this.pitch = place.pitch
    this.bob = 0
    this.step = 0
    this.eyeOffset = 0
    this.grounded = true
    this.flying = false
    this.boost = 0
    this.jumpBuffer = 0
    this.grace = 0.11
  }
  look(dx, dy) {
    if (dx) this.yaw = wrap(this.yaw - dx)
    if (dy) this.pitch = clamp(this.pitch - dy, -1.52, 1.5)
  }
  toggle() {
    this.flying = !this.flying
    this.grounded = false
    this.grace = 0
    this.jumpBuffer = 0
    this.velocity.y = this.flying ? 8.4 : Math.min(this.velocity.y, 0)
    this.boost = 0
  }
  jump() {
    if (!this.flying) this.jumpBuffer = 0.16
  }
  get water() {
    return !this.flying && this.pos.y <= SEA + 0.04
  }
  get eyeY() {
    return this.pos.y + EYE + this.eyeOffset + this.bob
  }
  update(dt, input, onStep = () => {}) {
    const { pos: p, velocity: v, solids: s, flying: fly } = this
    this.boost = Math.max(0, this.boost - dt)
    const speed = fly ? (this.boost > 0 ? 33 : input.fast ? 22 : 11.4) : this.water ? 3.4 : input.fast ? 8.6 : 5
    const f = input.forward || 0,
      r = input.right || 0,
      n = Math.max(1, Math.hypot(f, r))
    const yaw = this.yaw,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      k = fly ? 6 : 15
    const level = fly ? Math.cos(this.pitch * 0.8) : 1
    v.x = damp(v.x, (speed * (cos * r - sin * f * level)) / n, k, dt)
    v.z = damp(v.z, (speed * (-sin * r - cos * f * level)) / n, k, dt)
    if (fly) {
      const vertical = input.up || (f * Math.sin(this.pitch * 0.8)) / n
      v.y = damp(v.y, speed * vertical, 5, dt)
    } else {
      this.jumpBuffer -= dt
      this.grace -= dt
      if (this.grounded) this.grace = 0.105
      if (this.jumpBuffer > 0 && this.grace > 0) {
        v.y = this.water ? 8.5 : 7.3
        this.grounded = false
        this.jumpBuffer = 0
        this.grace = 0
      }
      v.y = Math.max(-24, v.y - 19.6 * dt)
    }
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(v.x), Math.abs(v.z), Math.abs(v.y)) * dt) / 0.14))
    const sub = dt / steps,
      radius = 0.31,
      height = EYE + 0.13
    let travel = 0
    for (let i = 0; i < steps; i++) {
      // Resolve one axis at a time so the player slides along stair rails.
      for (const axis of ['x', 'z']) {
        if (Math.abs(v[axis]) < 0.0001) continue
        const start = p[axis]
        p[axis] = clamp(p[axis] + v[axis] * sub, -EDGE, EDGE)
        const floor = s.floor(p.x, p.z, p.y + (!fly && this.grounded ? 0.435 : 0.002), radius)
        const target = Math.max(p.y, floor)
        if (s.blocked(p.x, target, p.z, radius, height)) {
          p[axis] = start
          v[axis] = 0
        } else {
          this.eyeOffset -= target - p.y
          p.y = target
          travel += Math.abs(p[axis] - start)
        }
      }
      const was = this.grounded
      const floor = s.floor(p.x, p.z, p.y + 0.002, radius)
      const roof = s.overhead(p.x, p.y + height, p.z, radius) - height
      p.y += v.y * sub
      if (p.y > roof) {
        p.y = roof
        v.y = Math.min(v.y, 0)
      }
      this.grounded = false
      if (p.y <= floor + 0.0001 || (!fly && was && v.y <= 0 && p.y - floor < 0.41)) {
        if (!fly && was) this.eyeOffset += Math.max(0, p.y - floor)
        if (!fly && !was && v.y < -5) onStep(true)
        p.y = floor
        v.y = Math.max(v.y, 0)
        this.grounded = !fly
      }
    }
    this.eyeOffset = damp(clamp(this.eyeOffset, -0.52, 0.52), this.water ? -0.45 : 0, 13, dt)
    if (this.grounded && travel > 0.0001) {
      const prev = Math.floor(this.step / Math.PI)
      this.step += travel * (input.fast ? 1.3 : 1.72)
      if (Math.floor(this.step / Math.PI) !== prev) onStep(false)
    }
    this.bob = damp(this.bob, this.grounded && travel > 0.0001 ? Math.sin(this.step * 2) * 0.034 : 0, 16, dt)
  }
}
