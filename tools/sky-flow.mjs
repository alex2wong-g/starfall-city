// Derive a direction field from the unmodified sky. Work in top-left 980x408
// design coordinates; velocities in the result use WebGL's bottom-left origin.
import sharp from 'sharp'

const w = 980,
  h = 408
const image = await sharp('src/art/sky.webp').resize(w, h).removeAlpha().raw().toBuffer()
const n = w * h
const sample = i => image[3 * i] * 0.28 + image[3 * i + 1] * 0.57 + image[3 * i + 2] * 0.15
const xx = new Float32Array(n),
  xy = new Float32Array(n)
for (let y = 1; y < h - 1; y++)
  for (let x = 1; x < w - 1; x++) {
    const k = x + w * y
    const dx = sample(k + 1) - sample(k - 1),
      dy = sample(k + w) - sample(k - w)
    xx[k] = dy * dy - dx * dx
    xy[k] = -2 * dx * dy
  }
const clamp = x => Math.max(0, Math.min(1, x))
function smooth(a, b, x) {
  const f = clamp((x - a) / (b - a))
  return f * f * (3 - 2 * f)
}
// Position, inner and outer radii, spin, speed. Pin the crescent and star cores.
const eddies = [
  [352, 245, 6, 152, 1, 1],
  [592, 221, 3, 65, -1, 0.87],
  [724, 179, 51, 100, 1, 0.5],
  [90, 64, 12, 65, 1, 0.47],
  [377, 87, 8, 37, -1, 0.38],
  [527, 123, 9, 36, 1, 0.44],
  [892, 35, 10, 55, -1, 0.45],
  [848, 190, 8, 26, 1, 0.35],
  [902, 302, 12, 57, 1, 0.44],
  [595, 330, 8, 26, -1, 0.46],
  [154, 327, 9, 26, 1, 0.48],
  [56, 292, 10, 49, -1, 0.42]
]
const result = Buffer.alloc((n * 3) / 4)
for (let y = 0; y < h; y += 2)
  for (let x = 0; x < w; x += 2) {
    let a = 0,
      b = 0
    // A local structure tensor gives the undirected tangent of the brush ridges.
    for (let j = -10; j <= 10; j++)
      for (let i = -10; i <= 10; i++) {
        if (x + i < 0 || x + i >= w || y + j < 0 || y + j >= h) continue
        const k = x + i + (y + j) * w
        const wt = Math.exp(-(i * i + j * j) / 47)
        a += xx[k] * wt
        b += xy[k] * wt
      }
    const angle = 0.5 * Math.atan2(b, a)
    let u = Math.cos(angle),
      v = Math.sin(angle)
    let rx = 1,
      ry = 0,
      speed = 0.46,
      turn = 0
    for (const [cx, cy, inner, radius, spin, strength] of eddies) {
      const dx = x - cx,
        dy = y - cy,
        r = Math.max(0.1, Math.hypot(dx, dy))
      if (r >= radius) continue
      const weight = 1 - smooth(radius * 0.61, radius, r)
      rx = rx * (1 - weight) - (spin * weight * dy) / r
      ry = ry * (1 - weight) + (spin * weight * dx) / r
      speed = speed * (1 - weight) + strength * weight * smooth(inner, inner + radius * 0.24, r)
      turn = Math.max(turn, weight)
    }
    const dir = rx * u + ry * v
    const factor =
      Math.sign(dir) * speed * smooth(0, 0.46, Math.abs(dir)) * smooth(0, 8, Math.min(x, y, w - x, h - y))
    const k = 3 * ((y * w) / 4 + x / 2)
    result[k] = Math.round(127.5 + 127.5 * factor * u)
    result[k + 1] = Math.round(127.5 - 127.5 * factor * v)
    result[k + 2] = Math.round(255 * turn)
  }
const info = await sharp(result, { raw: { width: w / 2, height: h / 2, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile('src/art/current.webp')
console.log('Brush tangent field', info.width, info.height, info.size)
