import { seeded, TAU, vec } from './core.js'
export const clearings = [
  ['月照溪谷', 0, 34, 0, 0.18],
  ['红莲之岸', -4, 20, 0.42, 0.04],
  ['翡翠洞窟', 0, -11, 0, 0.06],
  ['蝶栖古树', -37, -17, 0.36, 0.04],
  ['画中之门', 0, 47, Math.PI, 0.06],
  ['琥珀蜂巢', 24, 29, 0, 0.19],
  ['白兔花园', -24, 33, 0, -0.065],
  ['朱霞果园', 37, 7, 0, 0.12],
  ['碧潮果园', 35, -27, 0, 0.12],
  ['金露果园', -51, 5, 0, 0.12],
  ['回声菇谷', -37, 56, 0, 0.02],
  ['观星台', 4, 54, 0, 0.23, 41.05],
  ['风铃航道', -8, 74, 0, 0, 43.82],
  ['岁轮神树', 0, -54, 0, 0.24]
]
export const flowers = [
  [-6.5, 14, 0xff6148, '绯红莲'],
  [0, -19, 0x4bfff0, '夜光兰'],
  [-39, -23, 0xffcd48, '金蝶花']
]

export const inks = [0xff4958, 0x44ffec, 0xffb328]
export const fruitNames = ['胭脂桃', '月光梨', '金灯果']
export const mushroomColors = [0xff5468, 0x3bfff2, 0xffbd36]

export function landmarks({ add, branch, glow, fern, blossom, height, solids }) {
  const rand = seeded(442)
  const ball = (x, y, z, w, h, d, c, lit = false) => add('ball', x, y, z, w, h, d, c, 0, 0, 0, lit)
  const vine = (x, y, z, length, c) => {
    add('stem', x, y - length / 2, z, 0.06, length, 0.06, 0x58baa3)
    for (let j = 0; j < length; j += 0.5)
      add('leaf', x, y - j, z, 0.31, 0.42, 0.46, c, 0.92, j * 4, 0, j % 2 === 0)
    ball(x, y - length, z, 0.25, 0.46, 0.25, c, true)
  }
  function bell(x, y, z, s, c) {
    add('trunk', x, y + s * 0.5, z, s * 0.135, s, s * 0.135, 0x8ff5ed)
    ball(x, y + s * 1.02, z, s * 0.89, s * 0.41, s * 0.89, c, true)
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4,
        r = k % 2 ? 0.31 : 0.4
      ball(
        x + s * r * Math.cos(a),
        y + s * (k % 2 ? 1.16 : 1.086),
        z + s * r * Math.sin(a),
        0.081 * s,
        0.05 * s,
        0.081 * s,
        0xffedbd,
        true
      )
    }
    ball(x, y + s * 0.886, z, s * 0.79, s * 0.12, s * 0.79, 0xffeba3, true)
    for (let k = 0; k < 8; k++)
      vine(
        x + Math.cos((k * TAU) / 8) * s * 0.37,
        y + s * 0.88,
        z + Math.sin((k * TAU) / 8) * s * 0.37,
        s * rand(0.2, 0.6),
        c
      )
    glow(x, y + s, z, 2 * s, c, 0.36)
  }
  // Articulated arch of suspended flowers around the entrance vista.
  for (let i = 0; i < 116; i++) {
    const z = rand(-4, 45),
      x = rand(3.6, 12) * (i % 2 ? 1 : -1),
      y = height(x, z)
    if (y < -0.5) continue
    const c = [0xff3b72, 0xff8652, 0x7752ff, 0xffca38][i % 4]
    // Leave a clear sightline from the river landing to the red lotus.
    const s = rand(0.49, 1.45)
    if (z >= 12 && z <= 21 && Math.abs(x + 4 + (20 - z) * 0.42) < 2.65) continue
    branch(vec(x, y, z), vec(x, y + s, z), 0.07, 0x61953e, 'stem')
    blossom(x, y + s, z, s * 0.61, c)
    if (i % 4 === 1) glow(x, y + s, z, s * 2, c, 0.42)
  }
  for (const [x, z, s, c] of [
    [-4.4, 23, 4.1, 0xff337a],
    [5, 22, 3.4, 0x6645ff],
    [-11, 15, 5.4, 0x4be7ef],
    [7, 14, 5.5, 0xff9d17]
  ])
    bell(x, height(x, z), z, s, c)
  // Hanging gardens, draped with luminous tendrils.
  for (const [x, y, z, r] of [
    [-29, 41, -33, 8],
    [36, 47, -55, 10],
    [-54, 48, 3, 6],
    [58, 44, 33, 7],
    [-16, 39, 13, 3.6],
    [26, 38, 6, 5],
    [4, 39.6, 54, 7],
    [-8, 42.6, 74, 6]
  ]) {
    add('rock', x, y - r * 0.47, z, 1.95 * r, r, 1.86 * r, 0x523b79)
    add('cone', x, y - r, z, 1.7 * r, 1.84 * r, 1.74 * r, 0x343464, Math.PI)
    ball(x, y, z, 1.95 * r, r * 0.33, 1.96 * r, 0x1e8375)
    for (let j = 0; j < 21; j++) {
      const a = j * 2.4,
        u = x + Math.cos(a) * r * 0.85,
        v = z + Math.sin(a) * r * 0.85
      vine(u, y, v, rand(1, 1.9) * r, j % 3 === 0 ? 0xffbf63 : 0x4ee9d6)
      fern(u, y + 0.02, v, r * 0.24, 6)
      if (z !== 54 && z !== 74) blossom(u, y + 0.45, v, r * 0.22, j % 2 ? 0xff4566 : 0xffc65a)
    }
    if (z !== 74 && z !== 54) {
      fern(x, y + r * 0.1, z, r * 0.8, 11)
      blossom(x, y + r * 0.15, z, r * 0.57, 0xff5a99)
      glow(x, y + r * 0.51, z, r * 1.81, 0xff7a85, 0.85)
    } else {
      solids.add(x, y - 0.33, z, r * 1.43, 1.5, r * 1.43)
      for (let k = 0; k < 24; k++) {
        let a = (k * TAU) / 24
        ball(
          x + Math.sin(a) * r * 0.71,
          y + r * 0.17,
          z + Math.cos(a) * r * 0.71,
          0.24,
          0.16,
          0.24,
          0xffe584,
          true
        )
      }
    }
  }
  for (const j of [5, 6, 7, 8, 9, 10, 13]) {
    const [, x, z0] = clearings[j],
      z = z0 - 6,
      y = height(x, z)
    const c = { 5: 0xffaf22, 6: 0xf384bc, 10: 0x9984ff, 13: 0xffd48c }[j] ?? inks[j - 7]
    for (let i = 0; i < 108; i++) {
      const a = i * 2.4,
        r = rand(4.9, 13),
        u = x + Math.cos(a) * r,
        v = z + Math.sin(a) * r
      if (Math.abs(x - u) < 2.7 && v > z) continue
      const h = height(u, v)
      fern(u, h, v, rand(0.42, 1.18), 4)
      if (j === 10 && i % 4 === 1) bell(u, h, v, rand(1.2, 5), mushroomColors[i % 3])
      else if (i % 2) blossom(u, h + 0.37, v, rand(0.42, 1.2), i % 3 ? c : 0xffdfa0)
      if (i % 7 === 1) glow(u, h + 1, v, 3, c, 0.6)
    }
    if (j === 5) {
      // Hexagonal wax cells stacked on the trunk.
      for (let u = -3; u <= 3; u++)
        for (let v = -3; v <= 3; v++) {
          if (u * u + v * v > 10) continue
          const cx = x + u * 1.05,
            cy = y + 4.15 + (v + 0.5 * (u & 1)) * 1.18
          for (let k = 0; k < 6; k++) {
            const a = (k * TAU) / 6
            add(
              'stem',
              cx + 0.57 * Math.sin(a),
              cy + 0.57 * Math.cos(a),
              z - 3,
              0.145,
              0.78,
              0.31,
              0xfb9c2a,
              0,
              0,
              -a + Math.PI / 2,
              true
            )
          }
          ball(cx, cy, z - 3.28, 1.17, 1.21, 0.6, (u + v) % 3 ? 0xaa4611 : 0xffbc32, (u + v) % 3 === 0)
        }
      glow(x, y + 4, z, 12, c, 0.53)
      for (let i = 0; i < 6; i++)
        branch(
          vec(x + (i % 2 ? 1 : -1) * 5, y, z - 3.7),
          vec(x + (i % 2 ? 1 : -1) * 3.65, y + 4 + i * 0.7, z - 4.5),
          1.02,
          0x673756
        )
    }
    if (j === 6) {
      for (let i = 0; i < 4; i++) {
        const u = x + (i % 2 ? 1 : -1) * (3.8 + i * 0.9),
          v = z - 2 + i * 0.78
        ball(u, y, v, 4, 4.2, 4, 0x52a079)
        ball(u, y + 0.74, v + 1.67, 1.65, 2.1, 0.53, 0x291436)
        bell(u, y + 1.87, v, 1.66, 0xff687b)
      }
    }
    if (j >= 7 && j <= 9) {
      for (let k = 0; k < 23; k++) {
        const a = (k * TAU) / 23
        ball(x + 3.64 * Math.sin(a), y + 2.5 + 3.64 * Math.cos(a), z - 1, 0.25, 0.25, 0.25, c, true)
      }
      fern(x, y, z, 2.33)
      for (let k = 0; k < 3; k++) {
        const a = (k * TAU) / 3
        branch(vec(x, y, z), vec(x + 1.7 * Math.cos(a), y + 1.85, z + 1.7 * Math.sin(a)), 0.24, 0x337634)
      }
      glow(x, y + 2.3, z, 4.9, c, 0.44)
    }
    if (j === 13) {
      const trunk = vec(x, y, z - 8)
      solids.add(x, y + 10, z - 8, 5.4, 25, 5.4)
      for (let i = 0; i < 39; i++) {
        const a = i * 2.399,
          h = rand(9, 28),
          r = rand(6, 17)
        const bend = trunk.clone().add(vec(3 * Math.cos(a + 1), h * 0.75, 3 * Math.sin(a + 1)))
        const tip = trunk.clone().add(vec(r * Math.cos(a), h, r * Math.sin(a)))
        branch(trunk, bend, rand(1.6, 3.3), 0x5d416b)
        branch(bend, tip, 1.03, 0x745372)
        branch(
          trunk.clone().add(vec(0, h * 0.4, 0)),
          trunk.clone().add(vec(6 * Math.sin(a), -1, 6 * Math.cos(a))),
          0.96,
          0x653964
        )
        fern(tip.x, tip.y, tip.z, 5.9, 9)
        blossom(tip.x, tip.y + 0.32, tip.z, 4.61, inks[i % 3])
        vine(tip.x, tip.y, tip.z, h * 0.65, 0xffbf67)
        glow(tip.x, tip.y, tip.z, 9, inks[i % 3], 0.72)
      }
      for (let i = 0; i < 53; i++) {
        const a = (i * TAU) / 53
        ball(x + 2 * Math.sin(a), y + 2.5 + 2 * Math.cos(a), z, 0.25, 0.25, 0.25, 0xffe286, true)
      }
      glow(x, y + 2.5, z, 7, 0xff9956, 0.65)
    }
  }
}
