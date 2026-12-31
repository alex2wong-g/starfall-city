import * as T from 'three'
import { TAU, clamp, damp, vec, wrap } from './core.js'

// A hammered bronze hummingbird. Coordinates are joint-local, with +Z toward the bill.
const unitScale = vec(2.15, 2.15, 2.15)
const Cu = 0xbc6c3e,
  bronze = 0x88422c,
  gold = 0xffbd50,
  brass = 0xe29545
const oxide = 0x13635f,
  patina = 0x17a59a,
  lapis = 0x152e4e,
  navy = 0x0c1c30
const turquoise = 0x50f1d9,
  ruby = 0xd44624,
  light = 0xffde84
const LR = [-1, 1],
  half = Math.PI / 2
const Y = vec(0, 1, 0)
function span(b, kind, p, q, w, d, color, glow = 0.29) {
  const a = vec(...p),
    end = vec(...q),
    mid = a.clone().lerp(end, 0.5)
  const h = a.distanceTo(end),
    r = new T.Quaternion().setFromUnitVectors(Y, end.sub(a).normalize())
  b.put(kind, mid.x, mid.y, mid.z, w, h, d, color, r, glow)
}
function plate(b, side, x, y, z, d, h, ink, glow = 0.37) {
  b.put('cylinder', side * x, y, z, d, h, d, ink, [0, 0, -side * half], glow)
}
function chassis(b) {
  b.put('enamel', 0, 0, 0, 0.78, 0.81, 1.23, Cu, [-0.48, 0, 0], 0.29)
  b.put('enamel', 0, 0.064, -0.03, 0.798, 0.773, 1.13, oxide, [-0.48, 0, 0], 0.18)
  b.put('enamel', 0, -0.065, 0.09, 0.69, 0.664, 1.07, brass, [-0.6, 0, 0], 0.29)
  for (let i = -2; i <= 2; i++) {
    b.put(
      'ring',
      0,
      i * 0.077,
      i * 0.15,
      0.833 - 0.03 * i * i,
      0.825 - 0.029 * i * i,
      1.34,
      i === 0 ? gold : bronze,
      [-0.47, 0, 0],
      0.33
    )
    const at = i * 0.193
    b.put(
      'feather',
      at * 0.92,
      -0.043,
      0.437 - Math.abs(i) * 0.077,
      0.205,
      0.54 - 0.05 * Math.abs(i),
      0.083,
      i % 2 ? Cu : ruby,
      [0.42, at, at * 0.32],
      0.31
    )
  }
  b.put('gem', 0, 0.085, 0.56, 0.21, 0.343, 0.23, turquoise, [0.51, 0, 0], 0.81)
  for (const s of LR) {
    // Axle housing, collar, pierced plates and rivets.
    plate(b, s, 0.356, 0.064, -0.024, 0.548, 0.123, bronze)
    plate(b, s, 0.416, 0.064, -0.024, 0.486, 0.057, brass)
    plate(b, s, 0.45, 0.064, -0.024, 0.387, 0.036, navy)
    for (let j = 0; j < 12; j++) {
      const a = (TAU * j) / 12
      plate(b, s, 0.454, 0.064 + 0.209 * Math.sin(a), -0.024 + 0.209 * Math.cos(a), 0.039, 0.04, light, 0.62)
    }
    for (let j = 0; j < 4; j++) {
      const z = -0.521 + 0.104 * j
      span(
        b,
        'cylinder',
        [s * 0.083, 0.091 + 0.088 * j, z - 0.01],
        [s * 0.29, 0.062 + 0.025 * j, z + 0.074],
        0.043,
        0.043,
        brass
      )
    }
  }
}
function head(b) {
  b.put('enamel', 0, 0.028, 0, 0.68, 0.633, 0.69, patina, 0, 0.34)
  b.put('enamel', 0, -0.065, 0.064, 0.66, 0.493, 0.656, bronze, 0, 0.29)
  b.put('enamel', 0, 0.072, 0.084, 0.64, 0.524, 0.586, oxide, 0, 0.18)
  for (const s of LR) {
    for (const [x, r, h, c, glow] of [
      [0.248, 0.4, 0.157, brass],
      [0.331, 0.337, 0.047, lapis],
      [0.361, 0.264, 0.026, gold, 0.63],
      [0.384, 0.192, 0.026, navy],
      [0.4, 0.118, 0.016, turquoise, 1.14],
      [0.413, 0.056, 0.023, navy, 0.2]
    ]) {
      plate(b, s, x, 0.064, 0.132, r, h, c, glow)
    }
    b.put('gear', s * 0.367, 0.064, 0.132, 0.342, 0.342, 0.023, Cu, [0, s * half, 0], 0.47)
    b.put('bud', s * 0.431, 0.1, 0.158, 0.025, 0.032, 0.035, 0xfff7d8, 0, 1.19)
    // Tiny ear vanes sweep back behind the eye.
    for (let j = 0; j < 3; j++) {
      const y = 0.063 - j * 0.053
      span(
        b,
        'feather',
        [s * 0.263, y, 0.04],
        [s * (0.325 - 0.021 * j), y + 0.093 - 0.062 * j, -0.443 + j * 0.047],
        0.09,
        0.046,
        [gold, Cu, turquoise][j],
        0.51
      )
    }
    span(b, 'cylinder', [s * 0.214, 0.219, 0.134], [s * 0.063, 0.177, 0.332], 0.074, 0.074, brass, 0.48)
  }
  for (let j = -1; j <= 1; j++) {
    span(
      b,
      'feather',
      [j * 0.068, 0.272, 0.15],
      [j * 0.186, 0.427 - 0.06 * Math.abs(j), -0.501],
      0.128,
      0.067,
      j === 0 ? gold : patina,
      0.46
    )
  }
  const v = [1.66, 0, 0]
  b.put('cone', 0, -0.063, 0.9, 0.128, 1.38, 0.14, navy, v, 0.21)
  b.put('cone', 0, -0.035, 0.77, 0.091, 1.05, 0.141, brass, v, 0.59)
  for (let j = 0; j < 4; j++) {
    b.put(
      'cylinder',
      0,
      -0.014 - j * 0.006,
      0.34 + j * 0.064,
      0.194 - j * 0.025,
      0.047,
      0.173 - j * 0.022,
      j % 2 ? bronze : gold,
      v,
      0.39
    )
  }
  b.put('gem', 0, 0.194, 0.321, 0.14, 0.213, 0.093, light, [0.48, 0, 0], 0.78)
}
function bearing(b) {
  b.put('gear', 0, 0, 0, 0.389, 0.389, 0.052, gold, 0, 0.46)
  for (let j = 0; j < 5; j++) {
    const a = (TAU * j) / 5
    b.box(0.076 * Math.cos(a), 0.076 * Math.sin(a), 0.015, 0.146, 0.032, 0.048, brass, [0, 0, a], 0.29)
  }
  b.put('cylinder', 0, 0, 0.04, 0.156, 0.064, 0.156, bronze, [half, 0, 0], 0.33)
  b.put('cylinder', 0, 0, 0.084, 0.116, 0.039, 0.116, turquoise, [half, 0, 0], 0.78)
  b.put('gem', 0, 0, 0.114, 0.083, 0.083, 0.076, light, 0, 0.77)
}
function wing(b, s) {
  const shoulder = [0, 0, 0],
    elbow = [s * 0.61, 0.043, -0.12]
  span(b, 'cylinder', shoulder, elbow, 0.136, 0.136, patina)
  span(b, 'cylinder', [0, -0.045, -0.103], [s * 0.61, -0.007, -0.196], 0.072, 0.072, brass, 0.44)
  span(b, 'cylinder', [s * 0.51, 0.058, -0.12], [s * 1.404, 0.077, -0.28], 0.073, 0.073, gold, 0.45)
  b.put('cylinder', s * 0.61, 0.025, -0.136, 0.244, 0.18, 0.244, bronze, 0, 0.3)
  b.put('gear', s * 0.61, 0.129, -0.136, 0.233, 0.233, 0.035, gold, [half, 0, 0], 0.48)
  b.put('bud', s * 0.61, 0.147, -0.136, 0.093, 0.093, 0.093, turquoise, 0, 0.76)
  // Overlapping primaries are pinned to a double spar. The gold centre rib projects above each plate.
  for (let j = 0; j < 10; j++) {
    const ratio = j / 9
    const start = [s * (0.63 - 0.514 * ratio), 0.016 - j * 0.007, -0.147]
    const tip = [
      s * (1.95 - ratio * 1.66),
      0.118 - 0.24 * ratio,
      -0.266 - Math.sin(ratio * 1.78) * 0.77 + 0.18 * ratio
    ]
    const ink = [gold, patina, oxide, patina, brass, patina, oxide, patina, Cu, brass][j]
    span(b, 'feather', start, tip, 0.228 - 0.079 * ratio, 0.073, ink, 0.37)
    const a = vec(...start),
      c = vec(...tip)
    const rod = a.clone().lerp(c, 0.92)
    span(
      b,
      'cylinder',
      [start[0], start[1] + 0.034, start[2]],
      [rod.x, rod.y + 0.034, rod.z],
      0.022,
      0.022,
      j === 0 || j === 4 ? Cu : gold,
      0.51
    )
    const p = a.lerp(c, 0.74)
    b.put('bud', p.x, p.y + 0.034, p.z, 0.067, 0.039, 0.064, j % 2 ? turquoise : light, 0, 0.81)
  }
}
function tail(b) {
  for (let j = -3; j <= 3; j++) {
    const s = Math.abs(j) / 3
    const tip = [j * 0.119, -0.54 + s * 0.25, -1.23 + s * 0.38]
    span(b, 'feather', [j * 0.024, 0.031, 0], tip, 0.161, 0.06, s === 1 ? gold : j % 2 ? patina : lapis, 0.34)
    span(
      b,
      'cylinder',
      [j * 0.024, 0, -0.11],
      [tip[0] * 0.9, tip[1] * 0.9 - 0.03, tip[2] * 0.89],
      0.019,
      0.019,
      brass,
      0.49
    )
    b.put(
      'gem',
      tip[0] * 0.83,
      tip[1] * 0.83,
      tip[2] * 0.83,
      0.108,
      0.147,
      0.073,
      turquoise,
      [1.07, j * -0.08, 0],
      0.71
    )
  }
}
function talons(b) {
  for (const s of LR) {
    span(b, 'cylinder', [s * 0.139, -0.23, 0], [s * 0.146, -0.487, -0.067], 0.054, 0.054, bronze)
    plate(b, s, 0.148, -0.41, -0.041, 0.102, 0.073, light)
    for (let i = -1; i <= 1; i++)
      span(
        b,
        'cylinder',
        [s * 0.148, -0.479, -0.075],
        [s * 0.152 + i * 0.061, -0.495, i === 0 ? -0.21 : 0.063],
        0.032,
        0.032,
        brass,
        0.47
      )
  }
}

const ease = t => t * t * (3 - 2 * t)
export function clockwork({ scene, mat, city, game, camera }, puppet) {
  const machine = puppet(scene, mat, joint => {
    const metal = fn =>
      joint(b => {
        const start = b.parts.length
        fn(b)
        for (const p of b.parts.slice(start)) if (p.glow < 0.75) p.style = 9
      })
    metal(chassis)
    metal(head)
    metal(bearing)
    metal(bearing)
    for (const s of LR) metal(b => wing(b, s))
    metal(tail)
    metal(talons)
  })
  machine.group.name = '机关蜂鸟'
  const shrine = city.altars.find(a => a.id === 'bird')
  const { x, z } = shrine.body
  const r = Math.hypot(shrine.perch.x - x, shrine.perch.z - z)
  const start = Math.atan2(shrine.perch.x - x, shrine.perch.z - z)
  const state = { angle: start, position: vec(), lift: 0, hold: 0 }
  let time = 0,
    phase = 0
  const base = new T.Matrix4(),
    joint = new T.Matrix4(),
    e = new T.Euler()
  function pose(i, x, y, z, rx, ry, rz) {
    joint.makeRotationFromEuler(e.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
    machine.pose(i, joint.premultiply(base))
  }
  function update(dt) {
    time += dt
    state.hold = Math.max(0, state.hold - dt)
    if ((!shrine.awake && !game.intro) || game.forest) {
      state.angle = start
      state.lift = state.hold = 0
    } else if (state.hold > 0) {
      const distance = wrap(start - state.angle)
      state.angle += clamp(distance, -1.18 * dt, 1.18 * dt)
      state.lift = damp(state.lift, Math.abs(distance) > 0.41 ? 1 : 0, 5.4, dt)
    } else {
      state.lift = damp(state.lift, 1, 2.9, dt)
      state.angle = wrap(state.angle - dt * 0.508 * state.lift * state.lift)
    }
    const a = state.angle,
      L = ease(state.lift)
    const radius = r + L * (0.31 * Math.sin(3 * a) + 0.72)
    const p = state.position.set(
      x + Math.sin(a) * radius,
      1.91 + L * (1.36 + 0.69 * Math.sin(time * 2.21)),
      z + Math.cos(a) * radius
    )
    const riding = game.mount === 'bird'
    if (riding) p.copy(game.journey.bird)
    machine.group.visible = riding || game.intro || camera.position.distanceToSquared(p) < 77 * 77
    phase += dt * (1.39 + L * 25.2)
    if (!machine.group.visible) return
    const yaw = riding
      ? Math.atan2(game.journey.heading.x, game.journey.heading.z)
      : a - half - 0.48 * (1 - L) + 0.13 * Math.sin(time * 1.57)
    base
      .makeRotationFromEuler(e.set(-0.014 - 0.074 * Math.sin(time * 1.3), yaw, L * 0.17, 'YXZ'))
      .setPosition(p)
    if (riding) base.scale(unitScale)
    machine.pose(0, base)
    pose(
      1,
      0,
      0.407,
      0.439,
      0.083 + 0.152 * Math.sin(time * 2.31),
      0.24 * Math.sin(time * 1.84),
      -0.11 * Math.sin(time * 1.17)
    )
    const wave = riding ? Math.sin(game.journey.age * 8.3) * 0.83 : Math.sin(phase) * (0.12 + 0.79 * L)
    for (const [i, s] of LR.entries()) {
      pose(2 + i, s * 0.465, 0.064, -0.024, 0, s * half, s * time * (0.67 + L * 4.7))
      pose(4 + i, s * 0.334, 0.189, -0.084, 0.189 + wave * 0.36, s * (1.09 - L * 0.84), s * (0.638 + wave))
    }
    pose(
      6,
      0,
      -0.104,
      -0.34,
      -0.062 - 0.143 * Math.cos(time * 1.87),
      0.048 * Math.sin(time * 2.51),
      0.07 * Math.cos(phase)
    )
    pose(7, 0, L * 0.186, 0, L * 0.45, 0, 0)
    machine.commit()
  }
  const hitVolume = new T.Sphere(state.position, 0.746)
  function trace(ray, limit) {
    if (!machine.group.visible) return null
    const p = ray.intersectSphere(hitVolume, vec())
    if (!p) return null
    const d = ray.origin.distanceTo(p)
    return d < limit ? { b: shrine.perch, p, d } : null
  }
  return {
    group: machine.group,
    state,
    update,
    trace,
    recall() {
      state.hold = 7
    }
  }
}
