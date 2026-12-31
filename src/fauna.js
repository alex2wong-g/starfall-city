import * as T from 'three'
import { vec, seeded, TAU, clamp } from './core.js'
import { inks, clearings, mushroomColors } from './hollows.js'

// Shared joint-local ellipsoids. Animated creatures, fruit and sparks take two
// draw calls regardless of how many different pieces are currently in view.
export function inhabitants(scene, height, app, quest) {
  const sphere = new T.SphereGeometry(0.5, 10, 7)
  const batches = [new T.MeshLambertMaterial(), new T.MeshBasicMaterial()].map(material => {
    const batch = new T.InstancedMesh(sphere, material, 2100)
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.frustumCulled = false
    batch.count = 0
    scene.add(batch)
    return batch
  })
  const frame = new T.Object3D(),
    local = new T.Object3D(),
    m = new T.Matrix4(),
    color = new T.Color()
  const root = (x, y, z, s = 1, yaw = 0, bank = 0) => {
    frame.position.set(x, y, z)
    frame.scale.setScalar(s)
    frame.rotation.set(0, yaw, bank, 'YXZ')
    frame.updateMatrix()
  }
  function ell(x, y, z, w, h, d, c, rx = 0, rz = 0, shine = false) {
    const b = batches[+shine]
    local.position.set(x, y, z)
    local.scale.set(w, h, d)
    local.rotation.set(rx, 0, rz)
    local.updateMatrix()
    b.setMatrixAt(b.count, m.multiplyMatrices(frame.matrix, local.matrix))
    b.setColorAt(b.count++, color.set(c))
  }
  const gold = 0xffb11b,
    ink = 0x25172f,
    cream = 0xffecd3
  let t = 0
  function bee(phase) {
    ell(0, 0, 0, 0.88, 0.82, 1.3, gold)
    for (let i = -1; i < 2; i++) ell(0, 0, 0.33 * i, 0.91 - 0.113 * i * i, 0.862 - 0.11 * i * i, 0.19, ink)
    ell(0, 0.09, 0.53, 0.86, 0.82, 0.8, 0xffb833)
    for (const d of [-1, 1]) {
      ell(d * 0.225, 0.15, 0.85, 0.21, 0.29, 0.14, ink)
      ell(d * 0.219 - 0.035, 0.212, 0.926, 0.064, 0.072, 0.052, 0xffffff, 0, 0, true)
      ell(d * 0.19, 0.51, 0.52, 0.039, 0.43, 0.044, ink, 0.2, -d * 0.41)
      ell(d * 0.28, 0.72, 0.57, 0.1, 0.1, 0.1, ink)
      const angle = 0.61 + 0.54 * Math.sin(phase * 28)
      ell(
        d * 0.61 * Math.cos(angle),
        0.31 + 0.61 * Math.sin(angle),
        -0.05,
        1.29,
        0.06,
        0.48,
        0xc7fff3,
        0.09,
        d * angle,
        true
      )
      ell(d * 0.29, -0.32, -0.19, 0.23, 0.22, 0.23, gold, 0, 0, true)
    }
  }
  function hare(phase, white) {
    const fur = white ? 0xfff4e8 : 0xe5a672,
      ear = 0xfa829d
    const lift = Math.max(0, Math.sin(phase * 3.7))
    ell(0, 0.49, 0, 0.87, 0.98, 1.14, fur)
    ell(0, 0.5, -0.59, 0.38, 0.38, 0.38, cream)
    ell(0, 1, 0.29, 1.06, 0.93, 0.89, fur)
    for (const d of [-1, 1]) {
      const a = d * (-0.19 + 0.084 * Math.sin(phase * 2.6 + d))
      ell(d * 0.274, 1.66, 0.19, 0.26, 1.02, 0.233, fur, -0.17, a)
      ell(d * 0.274, 1.66, 0.266, 0.14, 0.806, 0.154, ear, -0.17, a)
      ell(d * 0.256, 1.065, 0.662, 0.136, 0.189, 0.126, ink)
      ell(d * 0.252 - 0.014, 1.113, 0.72, 0.042, 0.051, 0.035, 0xffffff, 0, 0, true)
      ell(d * 0.196, 0.882, 0.69, 0.31, 0.22, 0.14, cream)
      ell(d * 0.34, 0.172, -0.09, 0.42, 0.36, 0.75, fur, 0.43 * lift)
      ell(d * 0.23, 0.29, 0.422, 0.24, 0.49, 0.27, cream, 0.6 + lift * 0.64)
    }
    ell(0, 0.937, 0.78, 0.131, 0.107, 0.09, 0xec5479)
    ell(0, 0.69, 0.33, 0.82, 0.149, 0.8, white ? 0x25dbcb : 0xe33362)
    ell(0, 0.65, 0.74, 0.17, 0.19, 0.15, gold, 0, 0, true)
  }
  function saucer(o) {
    const q = o.p
    root(q.x, q.y, q.z, o.size, 0, Math.sin(o.phase) * 0.22)
    ell(0, 0.35, 0, 1.58, 1.51, 1.6, 0x46fadc, 0, 0, true)
    ell(0, 0.51, 0.35, 0.86, 0.97, 0.94, 0xa9e542)
    for (const d of [-1, 1]) ell(0.19 * d, 0.56, 0.78, 0.2, 0.31, 0.14, ink, 0, -d * 0.45)
    ell(0, -0.12, 0, 3.61, 0.82, 3.67, 0x532567)
    ell(0, 0, 0, 3.86, 0.33, 3.82, 0xffbf37)
    ell(0, -0.31, 0, 2.71, 0.25, 2.7, 0xff4289, 0, 0, true)
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9 + t * 2
      ell(1.86 * Math.sin(a), 0, 1.86 * Math.cos(a), 0.21, 0.21, 0.21, 0xfffcab, 0, 0, true)
    }
  }
  const rand = seeded(77),
    specks = []
  function burst(p, c) {
    for (let i = 0; i < 36; i++)
      specks.push({ p: p.clone(), v: vec(rand(-4, 4), rand(0.7, 6.3), rand(-3, 3)), c, age: 0 })
    if (specks.length > 270) specks.splice(0, specks.length - 270)
  }
  // Each ripe fruit grows out of the flower's centre.
  function tree(i, k, s) {
    const [, x, z] = clearings[7 + i]
    root(x, height(x, z - 6), z - 6)
    ell(0, 1.14, 0, 0.65, 2.85, 0.54, 0x378551)
    const scale = 0.46 + 0.6 * k
    for (let j = 0; j < 12; j++) {
      const a = (j * TAU) / 12
      ell(
        1.24 * Math.sin(a) * scale,
        2.33 + (0.4 - k * 0.43) * Math.cos(a),
        1.24 * Math.cos(a) * scale,
        0.88 * scale,
        0.45 * scale,
        1.03 * scale,
        inks[i],
        0,
        0.45 * Math.sin(a),
        true
      )
    }
    if (s <= 0) {
      ell(0, 2.51, 0, 1, 1, 1, 0xffdc61, 0, 0, true)
      return
    }
    root(x, height(x, z - 6) + 2.51 + s * 0.88 + 0.11 * Math.sin(t * 2), z - 6, s, t * 0.47)
    ell(0, 0, 0, 1.36, 1.38, 1.42, inks[i])
    for (let h = 0; h < 6; h++) {
      const a = (h * TAU) / 6
      ell(0.4 * Math.cos(a), 0, 0.4 * Math.sin(a), 0.84, 1.56, 0.84, inks[i])
    }
    ell(0.07, 0.89, 0, 0.14, 0.68, 0.14, 0x53356e, 0, -0.21)
    ell(0.51, 1.1, 0, 0.91, 0.27, 0.58, 0x51cf63, 0, 0.34)
    ell(-0.33, 1.12, 0, 0.83, 0.22, 0.55, 0x77ffac, 0, -0.39)
    for (let j = 0; j < 19; j++)
      ell(
        0.98 * Math.sin(j * 2.4),
        0.7 * Math.cos(j * 6.94 + t),
        0.98 * Math.cos(j * 2.4),
        0.063,
        0.064,
        0.068,
        0xfffea4,
        0,
        0,
        true
      )
  }
  const pet = vec(-24, 0, 27)
  function draw(dt) {
    t += dt
    for (const b of batches) b.count = 0
    const p = app.player.pos,
      state = quest.state
    const close = (x, z) => Math.hypot(p.x - x, p.z - z) < 57
    for (let i = 0; i < 3; i++) {
      const [, x, z] = clearings[i + 7]
      if (close(x, z))
        tree(i, quest.growth[i], state.harvest.includes(i) ? 0 : clamp(quest.growth[i] * 1.5 - 0.5, 0, 1))
    }
    if (close(24, 23))
      for (let i = 0; i < 8; i++) {
        let u = t * 0.67 + i * 2.4
        root(
          24 + Math.sin(u) * (i ? 0.83 + i * 0.44 : 0.57),
          3.07 + Math.sin(u * 2.7) * 0.45 + (i % 3) * 0.6,
          23.2 + 0.67 * Math.cos(u),
          i ? 0.61 : 1.2,
          0.67 * Math.sin(u + 0.9),
          0.13 * Math.sin(u * 2.1)
        )
        bee(t + i)
      }
    for (let i = 0; i < 11; i++) {
      const home = i < 4 ? [-24, 27] : i < 7 ? [1, 25] : i < 9 ? [30, -36] : [-38, -16]
      if (!close(...home)) continue
      const u = t + i * 4.6
      if (!i) {
        root(-24, height(-24, 27) + 0.033 * Math.sin(3 * t), 27, 1.46, 0.24 * Math.sin(u))
        hare(t, true)
        continue
      }
      const cycle = t * 0.52 + i * 0.24,
        step = Math.floor(cycle),
        f = cycle - step,
        hop = Math.min(1, f * 2.1)
      const angle = (step + hop) * 0.92 + i,
        r = home[0] === 1 ? 1.32 : 2.42
      const x = home[0] + r * Math.sin(angle),
        z = home[1] + r * Math.cos(angle)
      const y = height(x, z)
      if (y < -0.57) continue
      root(x, y + Math.sin(hop * Math.PI) * 0.73, z, i === 4 ? 0.91 : 0.71, Math.PI * 0.5 - angle)
      hare(u, i % 2 === 0)
    }
    if (state.bunny && !app.player.flying && !app.game.mount) {
      const goal = p.clone().add(vec(1.45 * Math.cos(app.player.yaw), 0, -1.45 * Math.sin(app.player.yaw)))
      if (goal.distanceTo(pet) > 16) pet.copy(goal)
      pet.lerp(goal, 1 - Math.exp(-dt * 2.25))
      root(
        pet.x,
        Math.max(-0.79, height(pet.x, pet.z)) +
          Math.max(0, Math.sin(8 * t)) * 0.48 * clamp(pet.distanceTo(goal), 0, 1),
        pet.z,
        0.91,
        Math.atan2(p.x - pet.x, p.z - pet.z)
      )
      hare(t, true)
    }
    if (state.carry.length && !app.game.mount && !quest.game) {
      const i = state.carry[0],
        dest = clearings[7 + i]
      const a = Math.atan2(dest[1] - p.x, dest[2] - 6 - p.z)
      const y = p.y + 1.89 + 0.18 * Math.sin(t * 3)
      root(p.x + 3.1 * Math.sin(a), y, p.z + 3.1 * Math.cos(a), 0.49, a)
      bee(t)
      for (let k = 0; k < 17; k++) {
        const r = 1.5 + ((t * 0.83 + k * 0.147) % 2)
        ell(0, -0.49 + 0.31 * Math.cos(t * 3 + k), -r, 0.097, 0.091, 0.096, inks[i], 0, 0, true)
      }
    }
    for (const sau of quest.discs) if (sau.visible) saucer(sau)
    if (close(-37, 50))
      for (let j = 0; j < 3; j++) {
        const x = -37 + (j - 1) * 2.52,
          z = 50
        const hit = quest.lamp === j
        root(x, height(x, z), z, hit ? 1.17 : 1)
        ell(0, 0.95, 0, 0.85, 2.1, 0.84, cream)
        ell(0, 1.91, 0, 2.31, 1.38, 2.32, hit ? 0xfffbba : mushroomColors[j], 0, 0, true)
        ell(0, 1.64, 0, 2.22, 0.47, 2.23, 0xffcfac)
        for (const k of [-1, 1]) {
          ell(k * 0.176, 1.1, 0.373, 0.108, 0.21, 0.11, ink)
          ell(k * 0.52, 2.14, 0.92, 0.314, 0.26, 0.19, cream)
        }
        ell(0, 2.44, 0.68, 0.47, 0.29, 0.44, cream)
      }
    root(0, 0, 0)
    for (let i = specks.length - 1; i >= 0; i--) {
      const s = specks[i]
      s.v.y -= dt * 8
      s.p.addScaledVector(s.v, dt)
      s.age += dt
      const r = 0.19 * (1 - s.age)
      if (r <= 0) {
        specks.splice(i, 1)
        continue
      }
      ell(s.p.x, s.p.y, s.p.z, r, r, r, s.c, 0, 0, true)
    }
    if (close(0, -60)) {
      root(0, 3 + 0.16 * Math.sin(2 * t), -60, 1, t * 0.6)
      ell(0, 0, 0, 1.12, 1.12, 1.12, state.end ? 0xffeda4 : 0x9140bb, 0, 0, true)
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9
        ell(
          Math.sin(a) * 1.1,
          Math.cos(a) * 1.1,
          0,
          0.52,
          1.15,
          0.53,
          i < quest.seals ? inks[i % 3] : 0x704d84,
          0,
          -a,
          true
        )
      }
    }
    // The trail is a short arc anchored to the active destination. It points up
    // when the next stop is in the tree canopy, even on foot.
    if (!state.end && !quest.game && !app.game.mount) {
      const point = quest.points[quest.track()[1]]
      const dist = point.distanceTo(p)
      if (dist > 8) {
        for (let k = 0; k < 26; k++) {
          const r = ((k + t * 5) % 26) / 26
          const f = (2.4 + Math.min(14, dist - 3) * r) / dist
          const x = p.x + (point.x - p.x) * f,
            z = p.z + (point.z - p.z) * f
          const y = Math.max(height(x, z) + 0.37, p.y + 0.61 + (point.y - p.y) * f)
          const size = 0.055 + 0.085 * r
          ell(
            x + 0.24 * Math.sin(r * 13 + t),
            y + 0.13 * Math.sin(k + t * 3),
            z,
            size,
            size,
            size,
            0xffde63,
            0,
            0,
            true
          )
        }
      }
    }
    if (state.end)
      for (let k = 0; k < 290; k++) {
        const x = p.x + ((Math.sin(k * 1.83) * k) % 26),
          z = p.z + ((Math.sin(k * 3.45) * k) % 26)
        ell(
          x + Math.cos(t + k),
          p.y + 21 - ((t * 2 + k * 1.7) % 22),
          z,
          0.15,
          0.059,
          0.24,
          inks[k % 3],
          0,
          t + k,
          true
        )
      }
    for (const b of batches) {
      b.instanceMatrix.needsUpdate = true
      if (b.instanceColor) b.instanceColor.needsUpdate = true
    }
  }
  return { draw, burst }
}
