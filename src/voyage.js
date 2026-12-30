import { DEG, EYE, SPAWN, clamp, wrap } from './core.js'

// Time, eye position, heading east of north and elevation. The route uses the same player as manual flight.
// Nonuniform Hermite tangents keep each turn continuous while letting the camera linger at a shrine.
const keys = [
  [0, 0, EYE, 34, 0, SPAWN.pitch / DEG],
  [2.4, -0.27, 2.06, 27.8, 4, 10],
  [4.9, -0.56, 2.92, 21.72, 34, 5],
  [6.8, -1.25, 5.23, 16.9, 17, 14],
  [9.5, -5.4, 11.83, 12, 4, 13],
  [13, -17.68, 18.1, 5.1, 34, 3],
  [16.6, -21.51, 22.27, -12.25, 68, -5],
  [20.2, -14.7, 25.96, -32.8, 124, -11],
  [23.6, 4.5, 30.8, -41.91, 180, -20],
  [27.4, 26.41, 21.7, -30.1, 236, -9],
  [31, 35.7, 13.46, -9.34, 261, 5.8],
  [34.8, 26, 16.7, 16.23, 322, -0.4],
  [39, 11, 24.5, 37.56, 350, -10],
  [43, 1.69, 21.08, 51, 358, -9.5],
  [46, 0, 9, 48, 360, 1.5],
  [49, 0, 3.53, 39, 360, 11],
  [52, 0, EYE, 34, 360, SPAWN.pitch / DEG]
]
export const DURATION = keys.at(-1)[0]
const tangent = (i, j) => {
  if (i === 0 || i === keys.length - 1) return 0
  const a = keys[i - 1],
    b = keys[i],
    c = keys[i + 1]
  const prev = (b[j] - a[j]) / (b[0] - a[0]),
    next = (c[j] - b[j]) / (c[0] - b[0])
  return prev * next <= 0 ? 0 : (2 * prev * next) / (prev + next)
}
const slopes = keys.map((a, i) => a.map((_, j) => tangent(i, j)))
export function route(time) {
  let i = 0
  while (i < keys.length - 2 && time > keys[i + 1][0]) i++
  const start = keys[i],
    end = keys[i + 1],
    length = end[0] - start[0]
  const u = clamp((time - start[0]) / length, 0, 1),
    v = 1 - u
  function sample(j) {
    return (
      start[j] * v * v * (1 + 2 * u) +
      end[j] * u * u * (1 + 2 * v) +
      length * (slopes[i][j] * u * v * v - slopes[i + 1][j] * v * u * u)
    )
  }
  return { x: sample(1), y: sample(2) - EYE, z: sample(3), yaw: wrap(-sample(4) * DEG), pitch: sample(5) * DEG }
}
