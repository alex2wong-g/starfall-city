import * as T from 'three'
import { Builder } from './paint.js'
import { clockwork } from './clockwork.js'
import { City } from './city.js'
import { TAU, vec, clamp, seeded } from './core.js'

const up = vec(0, 1, 0),
  jade = 0x13b3a8,
  lapis = 0x105070,
  gold = 0xffb52c,
  pearl = 0xffebab
const m = new T.Matrix4(),
  local = new T.Matrix4(),
  body = new T.Matrix4(),
  unit = vec()

// Batches are static meshes in joint-local space. Repose them once per frame, including rigid jewelry.
function puppet(scene, mat, make) {
  const group = new T.Group(),
    builder = new Builder(group, mat, seeded(392))
  const joints = []
  function joint(draw) {
    const start = builder.parts.length
    draw(builder)
    joints.push(builder.parts.slice(start))
  }
  make(joint)
  builder.build()
  for (const mesh of group.children) mesh.frustumCulled = false
  group.visible = false
  scene.add(group)
  return {
    group,
    pose(i, world) {
      for (const part of joints[i]) part.mesh.setMatrixAt(part.i, local.multiplyMatrices(world, part.m))
    },
    commit() {
      for (const mesh of group.children) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
function featherSerpent(scene, mat, app) {
  const count = 41
  const snake = puppet(scene, mat, joint => {
    joint(b => {
      City.prototype.mask.call(b, 'wind', 0.94)
      for (const side of [-1, 1]) {
        b.put('blade', side * 1.06, 0.3, -0.82, 0.68, 3.6, 0.45, 0x41fbe0, [-1.21, 0, -side * 0.42], 0.56, 7)
        b.put('blade', side * 0.88, -0.21, -0.85, 0.51, 3.3, 0.56, 0xf16131, [-1.35, 0, -side * 0.41], 0.56, 7)
        b.put('blade', side * 1.17, -0.4, -1.07, 0.32, 4.11, 0.61, gold, [-1.51, 0, -side * 0.63], 0.63, 7)
        b.put('gem', side * 0.68, -0.8, 1.35, 0.17, 0.16, 1.37, 0xff6942, [0, side * 0.29, 0], 0.86)
      }
    })
    for (let i = 1; i < count; i++)
      joint(b => {
        b.put('rock', 0, 0, 0, 1.58, 1.54, 2.26, i % 2 ? jade : lapis, 0, 0.15)
        b.put('cylinder', 0, 0, 0, 1.62, 0.25, 1.62, i % 4 === 0 ? 0xde4c1c : gold, [Math.PI / 2, 0, 0], 0.5)
        b.put('gem', 0, -0.62, 0.02, 0.79, 0.52, 1.74, pearl, 0, 0.43)
        for (const side of [-1, 1]) {
          b.put('gem', 0.78 * side, 0.08, 0.16, 0.37, 0.71, 1.19, i % 2 ? 0x2efdd9 : gold, 0, 0.57)
          b.put(
            'blade',
            0.88 * side,
            0.52,
            -0.34,
            0.46,
            1.94,
            0.38,
            i % 4 === 0 ? gold : jade,
            [-0.67, 0, -side * 1.08],
            0.55,
            7
          )
        }
        b.put(
          'blade',
          0,
          0.99,
          -0.26,
          0.62,
          1.48,
          0.41,
          i % 3 === 0 ? 0xff9330 : 0x14a87e,
          [-0.87, 0, 0.1],
          0.52,
          7
        )
        if (i === count - 1)
          for (let j = -3; j <= 3; j++)
            b.put(
              'blade',
              j * 0.63,
              0.05,
              -2,
              0.89,
              7,
              0.87,
              j % 2 ? jade : gold,
              [-1.57, j * 0.22, 0.04],
              0.46,
              7
            )
      })
  })
  // The closed spline uses equal arc-length samples, so tail segments keep their spacing on tight turns.
  const spline = new T.CatmullRomCurve3(
    [
      vec(-37, 20, 19),
      vec(-15, 14, 9),
      vec(3, 18, 3),
      vec(25, 26, -2),
      vec(46, 17, -25),
      vec(29, 16, -46),
      vec(1, 23, -52),
      vec(-23, 16, -39),
      vec(-48, 26, -15),
      vec(-66, 18, 13),
      vec(-51, 11, 42)
    ],
    true,
    'catmullrom',
    0.48
  )
  spline.arcLengthDivisions = 900
  const length = spline.getLength(),
    p = vec(),
    next = vec(),
    dir = vec(),
    right = vec(),
    normal = vec()
  const dragon = (app.dragon = { group: snake.group, position: vec(), direction: vec() })
  let time = 0
  function path(s, v) {
    const phase = (((s / length) % 1) + 1) % 1
    spline.getPointAt(phase, v)
    if (app.game.forest) v.y += 18
    v.y += Math.sin(phase * TAU * 7 - time * 1.44) * 1.52
    v.x += Math.sin(phase * TAU * 6 - time * 1.04) * 1.46
    return v
  }
  return function update(dt, awake) {
    snake.group.visible = awake
    if (!awake) {
      time = 0
      return
    }
    if (app.game.mount === 'dragon' || app.game.intro) time = Math.max(3, time)
    time += dt
    let distance = time * 10.5
    for (let i = 0; i < count; i++) {
      const s = clamp((time - i * 0.046) * 1.24, 0.0001, 1)
      path(distance, p)
      path(distance + 0.23, next)
      dir.subVectors(next, p).normalize()
      if (i === 0) {
        dragon.position.copy(p)
        path(distance + 5, next)
        dragon.direction.subVectors(next, p).normalize()
      }
      right.crossVectors(up, dir).normalize()
      normal.crossVectors(dir, right)
      const scale = s * (i === 0 ? 1.28 : Math.max(0.16, 1.02 - (i / count) ** 1.65 * 0.93))
      body.makeBasis(right, normal, dir)
      body.multiply(m.makeRotationZ(0.18 * Math.sin(time * 1.68 - i * 0.17)))
      body.scale(unit.setScalar(scale)).setPosition(p)
      snake.pose(i, body)
      distance -= i === 0 ? 1.28 : scale * 1.14
    }
    snake.commit()
  }
}
function hummingbirds(scene, mat) {
  const flock = puppet(scene, mat, joint => {
    for (let i = 0; i < 12; i++) {
      joint(b => {
        b.put('bud', 0, 0, 0, 0.34, 0.35, 0.68, i % 2 ? 0x139b88 : 0x4cc488, [0.26, 0, 0], 0.33)
        b.put('rock', 0, 0.13, 0.23, 0.28, 0.29, 0.31, 0x2bcfbb, 0, 0.48)
        b.put('cone', 0, 0.12, 0.51, 0.066, 0.46, 0.066, 0xffc542, [1.68, 0, 0], 0.6)
        b.put('blade', 0, -0.16, -0.31, 0.23, 0.55, 0.14, 0x2ea0ff, [-1.94, 0, 0], 0.49, 7)
      })
      for (const side of [-1, 1])
        joint(b => {
          for (let i = 0; i < 3; i++)
            b.put(
              'blade',
              side * 0.27,
              0.059,
              -0.115 * i,
              0.18,
              0.78 - i * 0.05,
              0.127,
              i % 2 ? gold : 0x4af9d3,
              [-0.21 * i, 0, -side * 1.24],
              0.62,
              7
            )
        })
    }
  })
  let time = 0
  return function update(dt, on) {
    flock.group.visible = on
    if (!on) {
      time = 0
      return
    }
    time += dt
    for (let i = 0; i < 12; i++) {
      const t = i * 2.68 + time * (0.36 + (i % 5) * 0.08),
        r = 4.3 + 2.8 * Math.sin(i * 3.85 + time * 0.48)
      const pos = vec(-55 + Math.sin(t) * r, 2.69 + Math.sin(2.01 * t) * 1.17, -12.34 + Math.cos(t) * r)
      const s = clamp(time * 1.5, 0.001, 1)
      body
        .makeRotationY(t + 1.7)
        .scale(unit.setScalar(s))
        .setPosition(pos)
      flock.pose(i * 3, body)
      for (const side of [-1, 1]) {
        m.makeRotationZ(side * (Math.sin(i + time * 26) * 0.87 + 0.14)).premultiply(body)
        flock.pose(i * 3 + (side === -1 ? 1 : 2), m)
      }
    }
    flock.commit()
  }
}
export function legends(app) {
  const { scene, mat, city, game } = app
  app.hummingbird = clockwork(app, puppet)
  const serpent = featherSerpent(scene, mat, app)
  const birds = hummingbirds(scene, mat)
  let time = 0,
    solar = 0
  const wheel = city.wheel
  const rings = puppet(scene, mat, joint => {
    for (const a of city.altars)
      joint(b => {
        b.put('ring', 0, 0, 0, 4.32, 4.32, 1.29, a.color, 0, 0.94)
        b.put('ring', 0, 0, 0, 4.67, 4.67, 1.61, gold, 0, 0.86)
        for (let i = 0; i < 24; i++) {
          const u = (i * TAU) / 24
          b.put(
            'gem',
            Math.sin(u) * 2.35,
            Math.cos(u) * 2.35,
            0,
            0.145,
            i % 3 === 0 ? 0.85 : 0.36,
            0.21,
            i % 2 ? a.color : gold,
            [0, 0, -u],
            0.87
          )
        }
      })
  })
  const starGems = puppet(scene, mat, joint => {
    for (const a of city.altars)
      joint(b => {
        b.put('gem', 0, 0, 0, 0.46, 0.86, 0.46, gold, 0, 0.77)
        b.put('gem', 0, 0.01, 0.08, 0.24, 0.54, 0.43, a.color, 0, 1.09)
      })
  })
  rings.group.visible = starGems.group.visible = true
  return dt => {
    time += dt
    serpent(
      game.mount === 'dragon' ? dt * game.journey.speed : dt,
      game.woken.has('wind') || game.intro || game.mount === 'dragon'
    )
    birds(dt, game.woken.has('bird') || game.intro)
    app.hummingbird.update(dt)
    for (const [i, a] of city.altars.entries()) {
      const { x, y, z } = a.center
      a.t = a.awake ? clamp((a.t ?? 0) + dt, 0, 1) : 0
      const yaw = a.id === 'wind' ? -0.63 : 0
      m.makeRotationY(yaw)
        .multiply(body.makeRotationZ(time * 0.165))
        .scale(unit.setScalar(a.s * Math.max(0.0001, a.t)))
        .setPosition(x - Math.sin(yaw) * 0.695, y + 0.34 * a.s, z - Math.cos(yaw) * 0.695)
      rings.pose(i, m)
      m.makeRotationY(time * 1.87)
        .scale(unit.setScalar(a.awake ? 0.00001 : 0.9))
        .setPosition(x, y + 2.99 * a.s + 0.12 * Math.sin(time * 2), z)
      starGems.pose(i, m)
    }
    starGems.commit()
    rings.commit()
    const { x, y, z } = wheel.p
    if (game.woken.has('sun') || game.intro) solar += dt
    else solar = 0
    const lift = solar ? (0.65 + 0.31 * Math.sin(solar * 2)) * Math.min(1, solar) : 0
    for (const [i, part] of wheel.parts.entries()) {
      const angle = i > 3 ? time * 0.068 + solar * 0.21 : Math.sin(time * 0.83) * 0.013
      m.makeTranslation(x, y + lift, z).multiply(body.makeRotationZ(angle))
      m.multiply(body.makeTranslation(-x, -y, -z)).multiply(part.m)
      part.mesh.setMatrixAt(part.i, m)
      part.mesh.instanceMatrix.needsUpdate = true
    }
  }
}
