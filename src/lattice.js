import * as T from 'three'

// Each template is a little voxel volume in model space. Only its boundary is drawn.
// Greedy merging preserves the silhouette and planar UVs, even on the calendar's face.
export function surface(dims, filled, scale = [1, 1, 1]) {
  const [nx, ny, nz] = dims
  const cells = new Uint8Array(nx * ny * nz)
  const at = (x, y, z) => x + nx * (y + ny * z)
  const occupied = (x, y, z) =>
    x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && cells[at(x, y, z)] === 1
  let volume = 0
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        if (filled((x + 0.5) / nx - 0.5, (y + 0.5) / ny - 0.5, (z + 0.5) / nz - 0.5, x, y, z)) {
          cells[at(x, y, z)] = 1
          volume++
        }
      }
  const pos = [],
    normal = [],
    uv = [],
    idx = []
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3,
      v = (d + 2) % 3
    const w = dims[u],
      h = dims[v],
      mask = new Int8Array(w * h)
    const p = [0, 0, 0],
      n = [0, 0, 0]
    for (let cut = 0; cut <= dims[d]; cut++) {
      // Signed masks remove all interior faces, including boundaries between stacked voxels.
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          p[u] = x
          p[v] = y
          p[d] = cut - 1
          const a = occupied(...p)
          p[d] = cut
          mask[x + y * w] = Number(a) - Number(occupied(...p))
        }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const off = x + y * w
          const sign = mask[off]
          if (!sign) continue
          let a = 1,
            b = 1
          while (x + a < w && mask[off + a] === sign) a++
          nextRow: while (y + b < h) {
            for (let i = 0; i < a; i++) if (mask[off + b * w + i] !== sign) break nextRow
            b++
          }
          for (let j = 0; j < b; j++) mask.fill(0, off + j * w, off + j * w + a)
          n[d] = sign
          const k = pos.length / 3
          for (const [sx, sy] of [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1]
          ]) {
            p[d] = cut / dims[d]
            p[u] = (x + sx * a) / w
            p[v] = (y + sy * b) / h
            for (let i = 0; i < 3; i++) pos.push((p[i] - 0.5) * scale[i])
            normal.push(...n)
            uv.push(d === 0 ? p[2] : p[0], d === 1 ? p[2] : p[1])
          }
          if (sign > 0) idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
          else idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
          x += a - 1
        }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(idx)
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.userData.volume = volume
  return geometry
}
const templates = {
  enamel: () => surface([7, 7, 7], (x, y, z) => Math.hypot(x, y, z) < 0.51),
  gear: () =>
    surface([19, 19, 1], (x, y) => {
      const r = Math.hypot(x, y)
      return r > 0.268 && r < 0.461 + 0.052 * Math.cos(12 * Math.atan2(y, x))
    }),
  feather: () => surface([5, 9, 1], (x, y) => Math.abs(x) < 0.49 - 1.69 * y * y),
  ring: () => surface([36, 36, 1], (x, y) => Math.abs(Math.hypot(x, y) - 0.478) < 0.021, [1, 1, 0.033]),
  disc: () => surface([48, 48, 1], (x, y) => Math.hypot(x, y) < 0.5, [1, 1, 0.009]),
  gem: () => surface([5, 7, 5], (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) + Math.abs(y) < 0.535),
  cylinder: () => surface([5, 1, 5], (x, y, z) => Math.abs(x) + Math.abs(z) < 0.75),
  cone: () => surface([5, 5, 5], (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) < 0.54 * (0.53 - y)),
  bowl: () =>
    surface([6, 4, 6], (x, y, z, i, j) => {
      const r = Math.max(Math.abs(x), Math.abs(z))
      return j < 2 ? r < 0.4 : j === 2 || r > 0.34
    }),
  urn: () =>
    surface([8, 9, 8], (x, y, z, i, j) => {
      const r = Math.max(Math.abs(x), Math.abs(z))
      return r < [0.32, 0.4, 0.51, 0.51, 0.51, 0.48, 0.4, 0.26, 0.38][j] && (j < 7 || r > 0.18)
    }),
  blade: () =>
    surface(
      [3, 5, 3],
      (x, y, z, i, j, k) =>
        (j < 4 || i === 1) && (k === Math.floor(j / 2) || (j % 2 === 1 && k === Math.ceil(j / 2))),
      [1, 1, 0.68]
    ),
  rock: () => surface([3, 3, 3], (x, y, z, i, j, k) => j === 1 || (i === 1 && k === 1)),
  cut: () => surface([3, 6, 3], (x, y, z, i, j, k) => (j > 0 && j < 5) || (i === 1 && k === 1)),
  post: () => new T.BoxGeometry(0.93, 1, 0.93),
  cypress: () => surface([3, 7, 3], (x, y, z, i, j, k) => (i === 1 && k === 1) || (j > 0 && j < 5)),
  bud: () => new T.BoxGeometry(0.93, 0.92, 0.93)
}
const cache = {}
export function blockShape(kind) {
  if (!templates[kind]) return
  return (cache[kind] ??= templates[kind]())
}
// Preserve the dynamic attributes. Game actions, rings and animated creatures keep a single state.
export function alternateGeometry(mesh) {
  const base = blockShape(mesh.name)
  if (!base) return null
  const oil = mesh.geometry,
    voxels = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(base.attributes)) voxels.setAttribute(name, attribute)
  voxels.setIndex(base.index)
  for (const name of ['finish', 'pigment']) voxels.setAttribute(name, oil.attributes[name])
  voxels.userData.volume = base.userData.volume ?? 1
  return on => {
    mesh.geometry = on ? voxels : oil
  }
}
